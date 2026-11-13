# EEE Laboratory Equipment Management App

Web app for the Electrical and Electronic Engineering department, University of Jaffna.
One database of lab equipment. Students look items up without logging in; technical
officers (TOs), instructors and lecturers sign in with their university email.
Every item has its own QR code that opens its page.

Works on phones and computers. Built with Next.js 15 (TypeScript, Tailwind) and
Supabase (PostgreSQL, email sign-in, file storage).

## What it does

| Who | Can do |
|---|---|
| **Student / visitor** (no login) | Search and filter the catalogue, scan a QR code (camera or by typing the asset ID), see status, location, photos, usage video and last inspection, report a problem or a damaged label |
| **TO / instructor** | Everything above, plus add and edit equipment **in assigned labs only**, upload photos and videos, record monthly inspections, see change history, print QR labels, handle problem reports |
| **Lecturer** | View all six labs, inspection history, a "needs attention" list, download a CSV for Excel. Read only unless an admin turns lecturer editing on |
| **Admin** | Approve accounts, assign labs to TOs, change settings (allowed email domain, inspection interval, lecturer editing), add labs and categories, delete items |

Rules the **database itself** enforces (not just the screens):

* Anonymous visitors can read only a public view with the published fields. Staff notes, staff names, history and accounts are never exposed.
* A new account has **no role** until an admin approves it.
* Sign-up is limited to the university email domain(s), checked in the app and again in the database.
* A TO can change only equipment in labs assigned to them. Inspections are add-only, so monthly history is never overwritten.
* Every insert, update and delete is written to an audit log with who and when.
* Photos and videos can only be uploaded to items the person may edit, and only as JPG, PNG, WebP, MP4 or WebM (evidence files also PDF), within size limits.

## What was tested here, and what was not

**Tested:** the TypeScript type-check passes, the production build succeeds, and
**114 database checks pass** on a real PostgreSQL 16 server (`npm run test:db`):
constraints, the sign-up domain rule, every role's read and write rights, audit
log, history, storage rules, and the public view's column list.

**Not tested, because it needs your Supabase project:** the browser screens against live data, the real email
sign-in, and real file uploads. The database test uses a small stand-in for Supabase's
login and storage tables, so it checks *your rules*, not Supabase itself. The
`Dockerfile` and the GitHub CI file were also not run here (no Docker or GitHub
available). Follow "Setup" below and click through every role once before the pilot.

## Setup

### 1. Create the Supabase project

1. Create a project at [supabase.com](https://supabase.com) (or ask the ICT centre whether the university hosts Supabase). Choose a region near Sri Lanka, for example Singapore.
2. **Project Settings → API**: copy the project URL and the `anon` (or "publishable") key.

### 2. Create the database

Open **SQL Editor** and run these files **in this order**, each as one script:

1. `supabase/migrations/20261105000001_schema.sql`
2. `supabase/migrations/20261105000002_rls.sql`
3. `supabase/migrations/20261105000003_storage.sql`
4. `supabase/seed.sql` (the six labs and the categories)
5. *Optional, development only:* `supabase/seed_demo.sql` (five fake instruments to try the app)

Or with the Supabase CLI: `supabase link --project-ref YOUR-REF` then `supabase db push`, and run `seed.sql` yourself.

### 3. Configure sign-in (important)

Sign-in is passwordless: the person gets an email with a link **and** a 6-digit code.

**Authentication → URL Configuration**

* *Site URL*: your final address, e.g. `https://equipment.eee.example.ac.lk`
* *Redirect URLs*: add `https://equipment.eee.example.ac.lk/auth/callback` (and `http://localhost:3000/auth/callback` for development)

**Authentication → Email Templates**: edit **both** the *Magic Link* and the *Confirm signup* templates (a first-time user receives *Confirm signup*) and include the code, for example:

```html
<h2>Sign in to EEE Lab Equipment</h2>
<p>Your code: <strong>{{ .Token }}</strong></p>
<p>Or <a href="{{ .ConfirmationURL }}">open this link</a> in the same browser.</p>
```

The code matters on phones: the email app often opens links in a different browser, which breaks the link but not the code.

**Authentication → SMTP Settings**: set up a real SMTP server (the university's, or a service such as Brevo or Resend). Supabase's built-in mail is limited to a few emails per hour and is only for testing.

### 4. Run the app

```bash
cp .env.example .env.local      # then fill in the three values
npm install
npm run dev                     # http://localhost:3000
```

### 5. Make the first admin

1. Open the app and sign in with your university email (this creates your account).
2. In Supabase **SQL Editor** run, with your own address:

```sql
update public.profiles set role = 'admin', approved_at = now()
where email = 'your.name@university-domain';
```

3. Reload the app. You land on **Admin**. Open **Settings** and enter the university email domain (for example `jfn.ac.lk`). **Until you do, anyone with any email can request an account** (they still get no role).

### 6. Set up the department

* Staff sign in and fill in the request form (name and role). You approve them under **Admin → Pending** and tick the labs each TO may edit.
* Under **Settings**, check the lab and category codes. They appear in asset IDs, such as `EEE-ELX-DSO-001`. **Confirm them before printing any labels.**

## Using it

* **Add equipment**: Staff → Add equipment. The next free asset ID is suggested. Save, then add at least two photos, one showing the serial number, on the next screen. Photos are shrunk in the browser before upload.
* **QR labels**: Staff → Print QR labels. Print at 100% scale. The label shows the asset ID beside the code, so an item can still be found if the code is damaged. A QR code holds the item's permanent ID, so it survives a rename or a move to another lab.
* **Monthly inspection**: open an item → Record inspection. Each test is a new record. Choosing a "status after" also updates the item.
* **Needs attention**: items that are out of service, under maintenance, never inspected, or past the inspection interval (default 31 days).
* **Reports**: students send problems from any equipment page. Staff handle them under Problem reports.

## Going live

* **Hosting**: any Node 20+ host. Vercel works. For a university server use the Docker image: see the top of `Dockerfile` for the build command. `NEXT_PUBLIC_*` values are baked in at build time, so rebuild if the address changes.
* **HTTPS** is required (the QR scanner uses the phone camera, which browsers allow only on HTTPS).
* **Backups**: enable Supabase daily backups (paid plan) or schedule `pg_dump`. Also copy the `equipment-media` storage bucket regularly. Test restoring one backup before go-live.
* **Spam**: the public problem-report form has a hidden bot trap but no rate limit. If it gets abused, put the site behind the university firewall or Cloudflare rate limiting.
* **Updates**: run `npm audit` and update dependencies each semester.

## Project layout

```
src/app/(public)/   catalogue, equipment page, scan, report, login, account
src/app/(app)/      staff, lecturer, admin pages (need an approved account)
src/app/actions/    server actions: save equipment, inspections, media, admin
src/app/export/     CSV download
src/components/     forms, gallery, QR, shell
src/lib/            Supabase clients, queries, filters, helpers
supabase/migrations database schema, access rules, storage rules
supabase/tests/     SQL tests for the rules (npm run test:db)
```

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run typecheck` | TypeScript check |
| `npm run test:db` | Runs the migrations and rule tests on a temporary local PostgreSQL (needs PostgreSQL server programs installed, see the script header) |

## Known limits

* Sign-in link and code both depend on the email arriving. Without working SMTP, nobody can sign in.
* Staff and lecturer lists load up to 1000 equipment records per page view, far above a lab's size. Beyond that, add paging.
* Borrowing, reservations and fault tickets are not included (planned for a later version).
