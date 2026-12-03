-- Distinguish actual WeFamily family members from people who have only participated in games.
-- Existing member UUIDs and event participant links remain unchanged.
alter table public.members
  add column if not exists is_family_member boolean not null default false;

comment on column public.members.is_family_member is
  'Whether this person belongs to the WeFamily family; independent of event participation and active status.';
