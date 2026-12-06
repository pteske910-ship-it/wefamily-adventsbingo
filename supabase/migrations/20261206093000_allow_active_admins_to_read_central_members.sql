create policy members_active_admin_read
on public.members
for select
to authenticated
using (public.app_is_admin());
