-- Hostel Attendance: run this whole file in Supabase -> SQL Editor -> New query

create extension if not exists "pgcrypto";

-- ---------- Tables ----------
create table if not exists hostels (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz default now()
);

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  role text not null default 'pending' check (role in ('admin','warden','student','pending')),
  hostel_id uuid references hostels(id) on delete set null,
  created_at timestamptz default now()
);

create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  hostel_id uuid not null references hostels(id) on delete cascade,
  roll_no text not null unique,
  name text not null,
  room_no text,
  phone text,
  guardian_phone text,
  admission_copy_path text,
  active boolean not null default true,
  created_at timestamptz default now()
);

create table if not exists attendance (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  date date not null default current_date,
  session text not null default 'night' check (session in ('morning','night')),
  status text not null check (status in ('present','absent','leave')),
  note text,
  marked_by uuid references profiles(id) on delete set null,
  updated_at timestamptz default now(),
  unique (student_id, date, session)
);

alter table profiles add column if not exists student_id uuid references students(id) on delete set null;
create unique index if not exists profiles_student_unique on profiles(student_id) where student_id is not null;
create index if not exists idx_students_hostel on students(hostel_id);
create index if not exists idx_attendance_date on attendance(date);

-- ---------- Helper functions ----------
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function is_warden() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'warden');
$$;

create or replace function my_hostel() returns uuid
language sql stable security definer set search_path = public as $$
  select hostel_id from profiles where id = auth.uid();
$$;

create or replace function my_student() returns uuid
language sql stable security definer set search_path = public as $$
  select student_id from profiles where id = auth.uid() and role = 'student';
$$;

-- ---------- Auto-create profile on signup (first user becomes admin) ----------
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
    case when first_user then 'admin' else 'pending' end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ---------- Row Level Security ----------
alter table hostels   enable row level security;
alter table profiles  enable row level security;
alter table students  enable row level security;
alter table attendance enable row level security;

-- Table privileges are required in addition to RLS policies. These grants let
-- signed-in users issue requests; the policies below still decide which rows
-- they can read or change.
grant usage on schema public to authenticated;
grant select, insert, update, delete on hostels, profiles, students, attendance to authenticated;

-- Private storage for student admission copies (admin access only).
insert into storage.buckets (id, name, public)
values ('admission-copies', 'admission-copies', false)
on conflict (id) do update set public = false;


-- profiles
drop policy if exists "profiles read own or admin" on profiles;
create policy "profiles read own or admin" on profiles
  for select using (id = auth.uid() or is_admin());

drop policy if exists "profiles admin update" on profiles;
create policy "profiles admin update" on profiles
  for update using (is_admin()) with check (is_admin());

drop policy if exists "profiles admin delete" on profiles;
create policy "profiles admin delete" on profiles
  for delete using (is_admin() and id <> auth.uid());

-- hostels
drop policy if exists "hostels read" on hostels;
create policy "hostels read" on hostels
  for select using (is_admin() or id = my_hostel());

drop policy if exists "hostels admin write" on hostels;
create policy "hostels admin write" on hostels
  for all using (is_admin()) with check (is_admin());

-- students
drop policy if exists "students read" on students;
create policy "students read" on students
  for select using (
    is_admin()
    or (is_warden() and hostel_id = my_hostel())
    or id = my_student()
  );

drop policy if exists "students admin write" on students;
create policy "students admin write" on students
  for all using (is_admin()) with check (is_admin());

-- attendance
drop policy if exists "attendance read" on attendance;
create policy "attendance read" on attendance
  for select using (
    is_admin() or (
      student_id = my_student()
    ) or (
      is_warden() and exists (
        select 1 from students s where s.id = attendance.student_id and s.hostel_id = my_hostel()
      )
    )
  );

drop policy if exists "attendance insert" on attendance;
create policy "attendance insert" on attendance
  for insert with check (
    is_admin() or (
      is_warden() and exists (
        select 1 from students s where s.id = attendance.student_id and s.hostel_id = my_hostel()
      )
    )
  );

drop policy if exists "attendance update" on attendance;
create policy "attendance update" on attendance
  for update using (
    is_admin() or (
      is_warden() and exists (
        select 1 from students s where s.id = attendance.student_id and s.hostel_id = my_hostel()
      )
    )
  );

drop policy if exists "attendance admin delete" on attendance;
create policy "attendance admin delete" on attendance
  for delete using (is_admin());
-- Adds the "student" role. Run this in Supabase -> SQL Editor (safe to run more than once).

alter table profiles drop constraint if exists profiles_role_check;
alter table profiles add constraint profiles_role_check
  check (role in ('admin','warden','student','pending'));

alter table profiles add column if not exists student_id uuid references students(id) on delete set null;
create unique index if not exists profiles_student_unique on profiles(student_id) where student_id is not null;

create or replace function my_student() returns uuid
language sql stable security definer set search_path = public as $$
  select student_id from profiles where id = auth.uid() and role = 'student';
$$;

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

-- Students can read only their own student row
drop policy if exists "students read" on students;
create policy "students read" on students
  for select using (
    is_admin()
    or (is_warden() and hostel_id = my_hostel())
    or id = my_student()
  );

-- Students can read only their own attendance (read-only: no insert/update/delete policy for them)
drop policy if exists "attendance read" on attendance;
create policy "attendance read" on attendance
  for select using (
    is_admin()
    or student_id = my_student()
    or (
      is_warden() and exists (
        select 1 from students s where s.id = attendance.student_id and s.hostel_id = my_hostel()
      )
    )
  );
-- Makes ADMIN_EMAIL@example.com an admin. Replace the placeholder before running.
-- No password is stored here: you set it yourself when you sign up in the app.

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

-- If this email already signed up before running this file, promote it now
update profiles set role = 'admin', hostel_id = null, student_id = null
where lower(email) = 'ADMIN_EMAIL@example.com';
