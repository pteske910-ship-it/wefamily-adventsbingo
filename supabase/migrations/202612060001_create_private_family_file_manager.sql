-- Private file and subfolder management for the existing family folder.
create table if not exists public.family_folders (
  id uuid primary key default gen_random_uuid(),
  root_folder_id uuid not null references public.internal_folders(id) on delete cascade,
  parent_folder_id uuid references public.family_folders(id) on delete restrict,
  name text not null check (length(btrim(name)) between 1 and 120),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (id, root_folder_id)
);
create index if not exists family_folders_root_parent_idx on public.family_folders(root_folder_id,parent_folder_id);
create table if not exists public.family_files (
  id uuid primary key default gen_random_uuid(),
  root_folder_id uuid not null references public.internal_folders(id) on delete cascade,
  folder_id uuid references public.family_folders(id) on delete restrict,
  file_name text not null check (length(btrim(file_name)) between 1 and 255),
  storage_path text not null unique,
  mime_type text,
  size_bytes bigint not null check (size_bytes >= 0),
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);
create index if not exists family_files_folder_created_idx on public.family_files(root_folder_id,folder_id,created_at desc);

alter table public.family_folders enable row level security;
alter table public.family_files enable row level security;
revoke all on public.family_folders, public.family_files from anon, public;
grant select,insert,update,delete on public.family_folders, public.family_files to authenticated;

drop policy if exists family_folders_select_authorized on public.family_folders;
create policy family_folders_select_authorized on public.family_folders for select to authenticated
using (public.app_is_owner() or exists(select 1 from public.internal_folder_access a where a.folder_id=root_folder_id and a.user_id=auth.uid()));
drop policy if exists family_folders_insert_authorized on public.family_folders;
create policy family_folders_insert_authorized on public.family_folders for insert to authenticated
with check ((public.app_is_owner() or exists(select 1 from public.internal_folder_access a where a.folder_id=root_folder_id and a.user_id=auth.uid())) and created_by=auth.uid());
drop policy if exists family_folders_update_authorized on public.family_folders;
create policy family_folders_update_authorized on public.family_folders for update to authenticated
using (public.app_is_owner() or exists(select 1 from public.internal_folder_access a where a.folder_id=root_folder_id and a.user_id=auth.uid()))
with check (public.app_is_owner() or exists(select 1 from public.internal_folder_access a where a.folder_id=root_folder_id and a.user_id=auth.uid()));
drop policy if exists family_folders_delete_authorized on public.family_folders;
create policy family_folders_delete_authorized on public.family_folders for delete to authenticated
using (public.app_is_owner() or exists(select 1 from public.internal_folder_access a where a.folder_id=root_folder_id and a.user_id=auth.uid()));

drop policy if exists family_files_select_authorized on public.family_files;
create policy family_files_select_authorized on public.family_files for select to authenticated
using (public.app_is_owner() or exists(select 1 from public.internal_folder_access a where a.folder_id=root_folder_id and a.user_id=auth.uid()));
drop policy if exists family_files_insert_authorized on public.family_files;
create policy family_files_insert_authorized on public.family_files for insert to authenticated
with check ((public.app_is_owner() or exists(select 1 from public.internal_folder_access a where a.folder_id=root_folder_id and a.user_id=auth.uid())) and uploaded_by=auth.uid());
drop policy if exists family_files_update_authorized on public.family_files;
create policy family_files_update_authorized on public.family_files for update to authenticated
using (public.app_is_owner() or uploaded_by=auth.uid())
with check (public.app_is_owner() or uploaded_by=auth.uid());
drop policy if exists family_files_delete_authorized on public.family_files;
create policy family_files_delete_authorized on public.family_files for delete to authenticated
using (public.app_is_owner() or uploaded_by=auth.uid());

drop policy if exists family_files_delete_owner on storage.objects;
drop policy if exists family_files_delete_authorized on storage.objects;
create policy family_files_delete_authorized on storage.objects for delete to authenticated
using (bucket_id='wefamily-family-files' and (public.app_is_owner() or exists(
 select 1 from public.internal_folder_access a
 where a.user_id=auth.uid() and a.folder_id::text=split_part(storage.objects.name,'/',1)
)));
