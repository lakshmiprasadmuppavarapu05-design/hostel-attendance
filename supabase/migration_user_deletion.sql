-- Allows an auth account and its profile to be deleted even if that user
-- previously marked attendance. The attendance records remain; marked_by is cleared.
alter table attendance drop constraint if exists attendance_marked_by_fkey;
alter table attendance
  add constraint attendance_marked_by_fkey
  foreign key (marked_by) references profiles(id) on delete set null;
