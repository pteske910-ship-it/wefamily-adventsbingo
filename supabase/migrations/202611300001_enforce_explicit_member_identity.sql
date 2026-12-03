-- Stable identity is the member UUID, never a name/family text match.
-- Family remains an explicit discriminator shown as "Name (Family)" in the UI.
drop trigger if exists event_participants_link_member on public.event_participants;
drop function if exists public.link_event_participant_to_member();

-- Different people may share both a first name and a family label.
-- They remain distinct because each members row has its own UUID.
drop index if exists public.members_name_family_ci_uidx;

-- New event participation rows must explicitly identify the central member.
-- Historical rows may remain unlinked until deliberately reconciled.
create or replace function public.require_explicit_event_participant_member()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.member_id is null then
    raise exception 'member_id is required for new event participants'
      using errcode = '23502';
  end if;
  return new;
end;
$$;

drop trigger if exists event_participants_require_member_id on public.event_participants;
create trigger event_participants_require_member_id
before insert on public.event_participants
for each row execute function public.require_explicit_event_participant_member();

comment on column public.event_participants.member_id is
  'Stable central member UUID. New participation rows must supply it explicitly; display_name and family remain event-time snapshots.';
