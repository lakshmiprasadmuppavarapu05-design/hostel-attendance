# Hostel Attendance System

Web app (admin and warden) and a mobile app (warden) sharing one Supabase backend.

```
hostel-attendance/
  supabase/schema.sql   database tables, security rules, signup trigger
  web/                  React + Vite web app
  mobile/               Expo React Native app
```

## Features

- Login with email and password (Supabase Auth)
- Roles: **admin** and **warden**. The first account that signs up becomes admin. Later signups are "pending" until the admin approves them on the Users page.
- Admin: create hostels, add, edit, deactivate, delete students, attach admission copies, assign users to hostels and student records, view hostel-specific attendance dashboards and reports
- Warden: marks attendance for their own hostel only (enforced in the database, not just the UI)
- Attendance: present / absent / leave, with optional note, first and second study hour, any past date, edits allowed (saving again overwrites)
- Reports: per-student totals and percentage for a date range, absence list with guardian phone, CSV export
- Mobile: mark attendance with P / A / L buttons, all-present shortcut, tonight's summary

## Student role (read-only)

Students sign up with their own email, then the admin opens **Users**, sets the role to **student** and links the
account to the matching student record. A student sees only their own attendance (today's status for night and
morning, the last 60 days, and a percentage) in the web app and the mobile app. They cannot see other students and
cannot change anything. This is enforced by database rules, not just the screens.

**Already ran `schema.sql` earlier?** Run `supabase/migration_student_role.sql` once in the SQL Editor to add the
student role. New installs only need `schema.sql` (it already includes the migration).

## 1. Set up Supabase (backend)

1. Create a free project at https://supabase.com
2. Open **SQL Editor -> New query**, paste all of `supabase/schema.sql`, and run it.
3. Open **Authentication -> Providers -> Email**. For quick testing, turn off "Confirm email". For real use, keep it on.
4. Open **Project Settings -> API** and copy the **Project URL** and the **anon public key**.

## 2. Run the web app

```bash
cd web
cp .env.example .env      # then put your URL and anon key into .env
npm install
npm run dev               # opens http://localhost:5173
```

1. Sign up. This first account is the admin.
2. Go to **Hostels** and add a hostel.
3. Go to **Students** and add each student with their admission copy (PDF or image).
4. Wardens sign up themselves. Then go to **Users**, set their role to warden and pick their hostel.

For an existing installation, run `supabase/migration_admission_copies.sql` in the Supabase SQL Editor to add the private admission-copy storage bucket and student document field.

### Deploy the web app to GitHub Pages

This repository includes a GitHub Actions workflow that builds `web` and publishes it to GitHub Pages when changes are pushed to `main`. Add these Actions secrets in the repository settings:

- `VITE_SUPABASE_URL` — your Supabase project URL
- `VITE_SUPABASE_ANON_KEY` — your Supabase anon public key

Then set **Settings -> Pages -> Build and deployment -> Source** to **GitHub Actions**. Add the deployed Pages URL to the allowed redirect URLs in Supabase Authentication settings. The local `web/.env` file is ignored by Git; use `web/.env.example` as a template for local development.

### Delete users from the admin Users page

The **Delete user** action permanently removes the user's Supabase Auth login. Their profile is removed by the database cascade, and existing attendance records are kept with `marked_by` cleared. For an existing project, run `supabase/migration_user_deletion.sql` in the SQL Editor first.

Deploy the protected Edge Function from the project root after linking the Supabase CLI to your project:

```bash
supabase functions deploy admin-delete-user
```

The function uses the project's `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` Edge Function secrets. Supabase provides these automatically in hosted functions. Keep the service role key out of the web app.

### Admin account cannot access admin pages

Signing in checks the email and password; the `profiles.role` value controls admin access. If you see
“permission denied for table profiles,” run `supabase/migration_profile_permissions.sql` in the Supabase
SQL Editor. This grants signed-in users table access while the row security policies continue to limit
which records they can access. If your account then gets stuck waiting for approval, make sure it exists
under **Authentication -> Users**, replace `ADMIN_EMAIL@example.com` in `supabase/migration_admin_email.sql`
with your login email, and run that file too. It promotes the account and creates its profile if it is missing. Neither
file sets or resets your password.

Deploy with `npm run build` and upload the `dist` folder to Netlify, Vercel or any static host.

## 3. Run the mobile app

```bash
cd mobile
# edit src/supabase.js and put in your URL and anon key
npm install
npx expo start
```

Install **Expo Go** on your phone, scan the QR code, and log in with a warden account.
The warden must have a hostel assigned (done on the web Users page).

To build an installable APK/IPA later, use Expo EAS: `npm i -g eas-cli`, then `eas build -p android`.

## Notes

- The anon key is safe to ship in the apps. Data is protected by the row level security rules in `schema.sql`.
- Never put the Supabase `service_role` key in the web or mobile code.
- Ideas for next steps: SMS or WhatsApp alerts to guardians for absences, leave and outpass requests, student login to view own attendance, QR based check-in.
