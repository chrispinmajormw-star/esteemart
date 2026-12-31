# Deployment and environment configuration

How the estemsol website is built, where each setting lives, and how to set it up from nothing. For day-to-day use, see the admin, instructor and student guides in this folder. EstemGIS has its own detailed guide, `ESTEMGIS-SETUP.md`, in the project folder.

The website serves four divisions from one code base and one database: **estemsol** (the main site), **estemsol edu** (training), **estemart** (marketplace) and **EstemGIS** (under `/estemgis/`). Each page is tagged with its division when the site is built, which sets its logo and accent colour.

## 1. How it fits together

| Part | Service | Notes |
|---|---|---|
| Website (all pages) | GitHub Pages, domain `estemsol.cc.cd` | Built by `.github/workflows/deploy.yml` on every push to `main` |
| Database, sign-in, files | Supabase project `lakxagvycgbnuyljhdys` (Free plan) | Every rule about who may see or change what is enforced in the database (row-level security and checked functions), not in the browser |
| Facebook posting, WhatsApp alerts, final-file downloads | Supabase Edge Functions | `facebook-post`, `whatsapp-notify`, `review-download` |
| EstemGIS: reading public map services, AI map maker | Supabase Edge Functions | `gis-proxy` (forwards only to an allowlist of public map hosts), `gis-ai` |
| AI for the map maker | Google Gemini (free tier) through `gis-ai` | Only the typed request (emails and phone numbers removed) and the layer list are sent; nothing is stored |
| Home page background videos | `public/estemgis/hero/hero-1.mp4`, `hero-2.mp4` … | Play in number order; not loaded on phones |
| Lesson videos | YouTube (unlisted) | |
| Nightly backup | GitHub Actions, `.github/workflows/backup.yml` | See `BACKUP-AND-RECOVERY.md` |

## 2. Where each setting goes

**The rule:** names go in the code, values go in Secrets. `.env` holds only the two public values.

| Setting | Where | Public? |
|---|---|---|
| `VITE_SUPABASE_URL` | `.env` (copy `.env.example`) | Yes |
| `VITE_SUPABASE_ANON_KEY` (anon / publishable key) | `.env` | Yes. It is built into the website. The data is protected by the database rules. |
| `FB_PAGE_ID`, `FB_PAGE_ACCESS_TOKEN` | Supabase → Edge Functions → Secrets | **No** |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `NOTIFY_SECRET` | Supabase → Edge Functions → Secrets | **No** |
| `GEMINI_API_KEY` (and optionally `AI_PROVIDER`, `ANTHROPIC_API_KEY`, `GROQ_API_KEY`) | Supabase → Edge Functions → Secrets | **No** |
| `SUPABASE_DB_URL`, `BACKUP_PASSPHRASE`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | GitHub → Settings → Secrets → Actions | **No** |
| `RESTORE_DB_URL`, `RESTORE_SUPABASE_URL`, `RESTORE_SERVICE_ROLE_KEY` | GitHub Secrets, only when restoring | **No** |
| Academy name, certificate signatory, payment instructions, refund window | Admin → Academy → Settings | Shown to students |
| Brand, contact details, payment numbers, WhatsApp number | Admin → Site Settings | Shown to visitors |

Never put the `service_role` key, any token or any password in `.env`, in a file in the repository, or in a chat message. A password typed into a chat should be treated as exposed and changed.

## 3. Database: files to run, in order

Run each file in **Supabase → SQL Editor → New query** (paste the whole file, then Run). Every file is safe to run again.

| # | File | Adds |
|---|---|---|
| 1 | `schema.sql` | Website content, packages, FAQ, images, inquiries |
| 2 | `billing-and-reviews.sql` | Quotes, invoices, receipts, review rooms |
| 3 | `final-files.sql` | Final files released through review rooms |
| 4 | `training-academy.sql` | Courses, registrations, certificates |
| 5 | `accounts-classroom.sql` | Student and instructor accounts, classroom |
| 6 | `admin-roles.sql` | Owner and secondary admin, People page |
| 7 | `packages-key-and-more.sql`, `packages-service.sql` | Key packages and service tabs |
| 8 | `marketplace.sql`, `marketplace-projects.sql` | Freelancers, Joboard, protected payments, project rooms |
| 9 | `whatsapp-alerts.sql` | WhatsApp alerts |
| 10 | `ratings.sql`, `partners.sql`, `faq-update.sql` | Ratings, partner applications, FAQ |
| 11 | `lms.sql` | Online courses: lessons, quizzes, assignments, progression, private files |
| 12 | `lms-curriculum-1.sql`, `-2.sql`, `-3.sql` | The 42 course outlines, as drafts |
| 13 | `lms-phase2.sql` | Live classes, notifications, announcements, discussions |
| 14 | `lms-phase3.sql` | Certificates, coupons, class groups, bundles, payments, refunds, audit log |
| 15 | `lms-starter-content.sql` | Starter lessons and quiz questions for every draft course, written from the curriculum |
| 16 | `estemgis.sql`, `memberships.sql`, `ops-plus.sql` | EstemGIS; one account with a role in each area; Operations Plus (the admin team workspace, including its private `ops-files` storage) |
| 17 | `gis-ai.sql`, `gis-mydata.sql` | AI map maker daily limits; My data and community data for EstemGIS |
| 18 | `estemgis-faqs.sql` | FAQ questions about the divisions, EstemGIS and the light/dark look |
| 19 | `lms-phase4.sql` | **Always last.** Locks internal functions, rate limits, error log, backup record, System health |

The remaining files (`logo-strips.sql`, `portfolio-details.sql`, `posts-to-portfolio.sql`, `move-flyers-and-rename.sql`, `update-contact-details.sql`) are one-time content updates. They are already applied to the live project.

**Whenever you re-run any file, run `lms-phase4.sql` again afterwards.** Supabase lets everyone call a new function by default, and Phase 4 takes the internal ones back. **Admin → Academy → System health** shows which files are installed, and warns if anything needs locking again.

## 4. Supabase settings

- **Authentication → Sign In / Providers:**
  - Keep **Allow new users to sign up** and **Email** on.
  - Keep **Confirm email off** until you set up your own email sending (custom SMTP). Because email is not confirmed, the website never links registrations to accounts by email address; private links are used instead.
- **Authentication → URL Configuration:** set the Site URL to `https://estemsol.cc.cd/`, and the redirect URL to `https://estemsol.cc.cd/**`.
- **Database → Extensions:**
  - `pg_net` on (WhatsApp alerts).
  - `pg_cron` is optional: without it, live-class reminders are sent when people use the site.
- **Storage:** the buckets are created by the SQL files. `lms` is private.
- **Edge Functions:**

  | Function | Verify JWT | Secrets |
  |---|---|---|
  | `facebook-post` | on | `FB_PAGE_ID`, `FB_PAGE_ACCESS_TOKEN` |
  | `whatsapp-notify` | **off** (the database calls it with `NOTIFY_SECRET`) | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `NOTIFY_SECRET` |
  | `review-download` | **off** (it checks the client's link itself) | none |
  | `gis-proxy` | **off** (visitors are not signed in; it only forwards to its allowlist) | none |
  | `gis-ai` | **off** (it checks the daily limit in the database) | `GEMINI_API_KEY` |

  Deploy from the Supabase website (Edge Functions → Deploy a new function → Via Editor), or with:

  ```
  npx supabase functions deploy <name> --project-ref lakxagvycgbnuyljhdys
  ```

  Add `--no-verify-jwt` for the functions marked off. `--remote=lakxagvycgbnuyljhdys` also works in place of `--project-ref`.

## 5. Website build and publish

On your computer (`D:\esteemart\esteemart`):

```powershell
npm install            # after package.json changes
npm run build          # must finish without errors
git add -A
git commit -m "what changed"
git push               # GitHub Pages publishes in 1–2 minutes
```

Each build also writes `src/styles/dark-theme.css` (the dark look, worked out from the colours the code uses). Commit it with your changes; `git add -A` does that.

`npx tsc -b` checks the TypeScript code without building. To try changes locally, run `npm run dev` and open the address it prints. Errors on your own computer are not sent to the error log.

## 6. Security built into the database

- **Who can do what:** every table has row-level security.
  - Students see only their own registrations, progress, attempts, submissions and marks.
  - Instructors see only the courses they are assigned to.
  - Quiz answers are never sent to students' browsers.
- **Checked functions:** every privileged action (marking, issuing certificates, confirming payments, refunds) is a database function that checks the caller's role first. Functions run with a fixed search path.
- **Internal helpers:** functions starting with `_` are internal and cannot be called from the website (enforced by `lms-phase4.sql`, checked by System health).
- **Private files:**
  - Lesson files can be opened only once the lesson is unlocked.
  - Submitted work can be opened only by the student, that course's instructors and the admin.
  - Download links expire after 10 minutes.
- **Rate limits** (per visitor IP address, or per account when signed in):

  | Action | Limit |
  |---|---|
  | Contact form | 6 per 10 minutes |
  | Partner applications | 4 per hour |
  | Course registrations | 12 per hour |
  | Hire requests | 10 per hour |
  | Job applications | 20 per hour |
  | Assignment submissions | 60 per hour |
  | Coupon checks | 20 per 10 minutes |
  | Payment reports | 10 per hour |
  | Refund requests | 10 per hour |
  | Discussion posts | 6 per 2 minutes |

  Admins are never limited.
- **Audit log:** registrations, payments, refunds, certificates, marks, course status, instructor assignments, accounts, coupons and course content (Admin → Academy → Audit log).
- **Error log:** unexpected errors in visitors' browsers are recorded without private link details (Admin → Academy → System health).

## 7. Limits of the Free plan

| | Free plan | Shown in |
|---|---|---|
| Database | 500 MB | System health |
| File storage | 1 GB in total, 50 MB per file | System health |
| Backups | none from Supabase (the GitHub backup replaces them) | System health |
| Inactivity | paused after a week without use (the nightly backup prevents this) | |

When the database or storage passes about 85%, System health warns you. The Supabase Pro plan then gives 8 GB of database, 100 GB of files and its own daily backups.
