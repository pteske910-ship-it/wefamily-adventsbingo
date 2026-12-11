create table if not exists public.internal_gift_lists (
  id uuid primary key default gen_random_uuid(),
  folder_id uuid not null references public.internal_folders(id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 160),
  description text not null default '',
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.internal_gift_list_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.internal_gift_lists(id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 240),
  url text not null default '',
  notes text not null default '',
  quantity integer not null default 1 check (quantity between 1 and 999),
  is_done boolean not null default false,
  sort_order integer not null default 0,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.internal_gift_lists enable row level security;
alter table public.internal_gift_list_items enable row level security;
grant select,insert,update,delete on public.internal_gift_lists to authenticated;
grant select,insert,update,delete on public.internal_gift_list_items to authenticated;
drop policy if exists internal_gift_lists_access on public.internal_gift_lists;
create policy internal_gift_lists_access on public.internal_gift_lists for all to authenticated
using (public.app_is_owner() or exists (select 1 from public.internal_folder_access a where a.folder_id=internal_gift_lists.folder_id and a.user_id=(select auth.uid())))
with check (public.app_is_owner() or exists (select 1 from public.internal_folder_access a where a.folder_id=internal_gift_lists.folder_id and a.user_id=(select auth.uid())));
drop policy if exists internal_gift_list_items_access on public.internal_gift_list_items;
create policy internal_gift_list_items_access on public.internal_gift_list_items for all to authenticated
using (public.app_is_owner() or exists (select 1 from public.internal_gift_lists l join public.internal_folder_access a on a.folder_id=l.folder_id where l.id=internal_gift_list_items.list_id and a.user_id=(select auth.uid())))
with check (public.app_is_owner() or exists (select 1 from public.internal_gift_lists l join public.internal_folder_access a on a.folder_id=l.folder_id where l.id=internal_gift_list_items.list_id and a.user_id=(select auth.uid())));
insert into storage.buckets (id,name,public,file_size_limit)
values ('wefamily-family-files','wefamily-family-files',false,20971520)
on conflict (id) do update set public=false,file_size_limit=20971520;
