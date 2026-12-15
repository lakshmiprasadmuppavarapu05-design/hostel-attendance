-- Adds private admission-copy uploads for existing installations.
alter table students add column if not exists admission_copy_path text;

insert into storage.buckets (id, name, public)
values ('admission-copies', 'admission-copies', false)
on conflict (id) do update set public = false;

drop policy if exists "admin read admission copies" on storage.objects;
create policy "admin read admission copies" on storage.objects
  for select to authenticated using (bucket_id = 'admission-copies' and is_admin());
drop policy if exists "admin insert admission copies" on storage.objects;
create policy "admin insert admission copies" on storage.objects
  for insert to authenticated with check (bucket_id = 'admission-copies' and is_admin());
drop policy if exists "admin update admission copies" on storage.objects;
create policy "admin update admission copies" on storage.objects
  for update to authenticated using (bucket_id = 'admission-copies' and is_admin())
  with check (bucket_id = 'admission-copies' and is_admin());
drop policy if exists "admin delete admission copies" on storage.objects;
create policy "admin delete admission copies" on storage.objects
  for delete to authenticated using (bucket_id = 'admission-copies' and is_admin());
