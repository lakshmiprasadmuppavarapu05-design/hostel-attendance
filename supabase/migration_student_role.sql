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
