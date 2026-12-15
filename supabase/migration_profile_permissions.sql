-- Allows signed-in app users to access the application tables.
-- Row Level Security policies in schema.sql still restrict which rows each user can access.

grant usage on schema public to authenticated;
grant select, insert, update, delete on hostels, profiles, students, attendance to authenticated;
