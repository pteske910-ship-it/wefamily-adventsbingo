-- Applied to the WeFamily production Supabase project on 2026-12-03.
-- Identity is the immutable members.id UUID. Display names and family labels
-- are not unique and must never be used for automatic identity matching.

begin;

drop trigger if exists event_participants_link_member on public.event_participants;
drop function if exists public.link_event_participant_to_member();

drop index if exists public.members_name_family_ci_uidx;
drop index if exists public.members_name_family_unique;

create or replace function public.require_explicit_event_participant_member()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.member_id is null then
    raise exception 'member_id is required; select a member by ID before adding an event participant'
      using errcode = '23502';
  end if;
  return new;
end;
$$;

drop trigger if exists event_participants_require_member on public.event_participants;
create trigger event_participants_require_member
before insert on public.event_participants
for each row execute function public.require_explicit_event_participant_member();

commit;
