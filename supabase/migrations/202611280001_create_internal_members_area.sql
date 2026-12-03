-- Private WeFamily member area. The folder row is created by the owner at first use,
-- so folder metadata is not hard-coded into the application source.
create table if not exists public.internal_folders (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null check (length(btrim(title)) between 1 and 120),
  description text not null default '',
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.internal_folder_access (
  folder_id uuid not null references public.internal_folders(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  granted_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (folder_id, user_id)
);

alter table public.internal_folders enable row level security;
alter table public.internal_folder_access enable row level security;

revoke all on table public.internal_folders from anon, public;
revoke all on table public.internal_folder_access from anon, public;
grant select, insert on table public.internal_folders to authenticated;
grant select, insert, delete on table public.internal_folder_access to authenticated;

drop policy if exists internal_folders_select_authorized on public.internal_folders;
create policy internal_folders_select_authorized
  on public.internal_folders for select to authenticated
  using (
    (select public.app_is_owner())
    or exists (
      select 1 from public.internal_folder_access a
      where a.folder_id = id and a.user_id = (select auth.uid())
    )
  );

drop policy if exists internal_folders_insert_owner on public.internal_folders;
create policy internal_folders_insert_owner
  on public.internal_folders for insert to authenticated
  with check ((select public.app_is_owner()) and created_by = (select auth.uid()));

drop policy if exists internal_folder_access_select_self_or_owner on public.internal_folder_access;
create policy internal_folder_access_select_self_or_owner
  on public.internal_folder_access for select to authenticated
  using ((select public.app_is_owner()) or user_id = (select auth.uid()));

drop policy if exists internal_folder_access_insert_owner on public.internal_folder_access;
create policy internal_folder_access_insert_owner
  on public.internal_folder_access for insert to authenticated
  with check (
    (select public.app_is_owner())
    and granted_by = (select auth.uid())
    and exists (select 1 from public.internal_folders f where f.id = folder_id)
  );

drop policy if exists internal_folder_access_delete_owner on public.internal_folder_access;
create policy internal_folder_access_delete_owner
  on public.internal_folder_access for delete to authenticated
  using ((select public.app_is_owner()));
