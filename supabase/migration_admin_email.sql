-- Promotes the configured admin account and repairs its profile if signup happened
-- before the profile trigger was installed. Run once in Supabase -> SQL Editor.
-- Replace ADMIN_EMAIL@example.com below with your admin login email before running.
-- The account must already exist under Authentication -> Users.

-- Keep the signup trigger in sync so this account remains admin if it signs up later.

create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  first_user boolean;
begin
  select not exists (select 1 from profiles) into first_user;
  insert into profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    case
      when first_user or lower(new.email) = 'ADMIN_EMAIL@example.com' then 'admin'
      else 'pending'
    end
  );
  return new;
end;
$$;

-- Ensure the profile exists for this Auth user, then promote it.
insert into profiles (id, email, full_name, role)
select
  u.id,
  u.email,
  coalesce(u.raw_user_meta_data->>'full_name', split_part(u.email, '@', 1)),
  'admin'
from auth.users u
where lower(u.email) = 'ADMIN_EMAIL@example.com'
on conflict (id) do update
set email = excluded.email,
    full_name = coalesce(profiles.full_name, excluded.full_name),
    role = 'admin',
    hostel_id = null,
    student_id = null;
