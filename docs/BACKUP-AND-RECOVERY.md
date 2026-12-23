# Backup and recovery

The Supabase **Free plan has no backups you can download**, and a Free project that nobody uses for a week is paused. So the website backs itself up every night through GitHub, and the same job keeps the project awake.

## What is backed up

| Part | Where it lives | How it is backed up |
|---|---|---|
| The code and the database files (`supabase/*.sql`) | GitHub | Every push. GitHub keeps the full history. |
| All data (accounts, courses, lessons, quizzes, marks, registrations, payments, certificates, marketplace, inquiries, audit log) | Supabase database | Nightly dump: `roles.sql`, `schema.sql`, `data.sql` |
| Uploaded files (assignment uploads, course files, review files, pictures) | Supabase Storage | Nightly copy of every bucket, with a `manifest.json` |
| Secrets (Facebook, WhatsApp, service keys) | Supabase Secrets and GitHub Secrets | **Not** backed up, on purpose. Keep a copy offline (see below). |
| Lesson videos | YouTube (unlisted) | YouTube keeps them. Keep your original video files on your computer or a drive. |

Each night's backup is one encrypted file, `estemsol-backup-YYYY-MM-DD.tgz.gpg` (AES-256). It is kept for **30 days** under **GitHub → Actions → Nightly database and file backup → (a run) → Artifacts**. The repository is public, so the file is protected only by your passphrase: without it, the file is useless to anyone, including you.

**Admin → Academy → System health** shows the last backup, and warns you if there has been no backup for two days.

## One-time setup (about 15 minutes)

1. **Choose a backup passphrase.** Use at least 16 characters, for example four random words and a number. Write it on paper, or in a password manager, and keep it somewhere other than this computer. **If you lose it, the backups cannot be opened.**
2. **Get the database connection string.**
   1. Go to Supabase → your project → **Connect** (at the top).
   2. Choose **Session pooler**, and copy the URI. It looks like `postgresql://postgres.lakxagvycgbnuyljhdys:[YOUR-PASSWORD]@aws-0-xx.pooler.supabase.com:5432/postgres`.
   3. Replace `[YOUR-PASSWORD]` with the database password. If you don't know it, reset it under **Project Settings → Database**.
   4. If the password contains `@ : / ? #` or `%`, reset it to letters and numbers only.
3. **Get the file-backup key.** Go to Supabase → **Project Settings → API keys** and copy the `service_role` (secret) key. It is a master key: it goes **only** into GitHub Secrets. Never put it in a file, in `.env` or in the website code.
4. **Add the secrets in GitHub.** Go to **github.com/chrispinmajormw-star/esteemart → Settings → Secrets and variables → Actions → New repository secret**, and add four secrets:

   | Name | Value |
   |---|---|
   | `SUPABASE_DB_URL` | the session pooler string from step 2 |
   | `BACKUP_PASSPHRASE` | your passphrase from step 1 |
   | `SUPABASE_URL` | `https://lakxagvycgbnuyljhdys.supabase.co` |
   | `SUPABASE_SERVICE_ROLE_KEY` | the key from step 3 |

5. **Run the first backup.**
   1. Go to **Actions → Nightly database and file backup → Run workflow**.
   2. After 2–5 minutes it should show a green tick, and **System health** shows the backup.
   3. From then on, it runs every night at 01:17 Malawi time.

If a run fails, GitHub emails you, and System health shows the failure. The run's log says what went wrong. Usually it is a wrong `SUPABASE_DB_URL` (wrong password, or the direct connection string used instead of the Session pooler one).

## Keep a copy off GitHub (monthly)

GitHub keeps each backup for 30 days. Once a month, download the latest one and keep it on an external drive or in Google Drive:

1. Go to **Actions → Nightly database and file backup**, open the newest green run, and download the file under **Artifacts**. GitHub gives it to you as a `.zip`; unzip it to get the `.tgz.gpg` file.
2. Store it next to a note of the date. It stays encrypted, so it is safe to keep in cloud storage.

## Opening a backup on your computer

You need **Git Bash**, which you already have from Git for Windows. It includes `gpg` and `tar`. In your project folder, right-click and choose **Open Git Bash here**, then run:

```bash
bash scripts/backup/unpack.sh ~/Downloads/estemsol-backup-2026-12-23.tgz.gpg ~/estemsol-restore
```

It asks for the passphrase, then shows:

- `roles.sql`, `schema.sql` and `data.sql`: the database;
- `storage/`: every uploaded file, in a folder per bucket.

To find one lost file, just look in `storage/`.

## Recovery: what to do when…

### A record was deleted or changed by mistake (one course, one registration, some marks)

1. **Check the audit log first** (Admin → Academy → Audit log). It shows the old values of registrations, payments, certificates, marks, course status, accounts, coupons and course content. Often you can retype them.
2. Otherwise, open last night's backup (above) and search `data.sql` for the record. Open it in VS Code or Notepad++ and search for the student's email or the course name. Each table's rows are in a `COPY public.<table> … FROM stdin;` block, one row per line, separated by tabs.
3. Retype the values in the dashboard. Or send the line to whoever maintains the website, and they can write the SQL to put it back.

Do **not** restore the whole backup over the live database to fix one record. Everything that happened since the backup would be lost.

### A file disappeared

Open the backup and copy the file from `storage/<bucket>/…`. Upload it again from the page it belongs to (for example, the lesson in the course builder). Students can upload their own work again.

### The whole project is broken or deleted (full recovery)

This builds a new Supabase project from a backup. Allow about an hour.

1. **Create a new Supabase project** (the Free plan allows two). Choose the same region, and note its database password.
2. In the new project, copy its **Session pooler** string (Connect → Session pooler) and its `service_role` key.
3. In GitHub → Settings → Secrets → Actions, add three secrets for the **new** project:
   - `RESTORE_DB_URL`: the new project's session pooler string;
   - `RESTORE_SUPABASE_URL`: `https://<new-ref>.supabase.co`;
   - `RESTORE_SERVICE_ROLE_KEY`: the new project's `service_role` key.

   These are separate from the backup secrets on purpose, so a restore can never overwrite the live project by accident.
4. **Run the restore.**
   1. Find the backup run you want under Actions → Nightly database and file backup. Its number is in the page address: `…/actions/runs/1234567890`.
   2. Go to **Actions → Restore a backup (manual) → Run workflow**.
   3. Paste the run number, and type `RESTORE`.
   4. The job decrypts the backup, restores the database in one transaction (if anything fails, nothing is changed), uploads every file, and prints counts of accounts, registrations, courses and certificates. Compare them with what you expect.
5. **Point the website at the new project.**
   1. In `.env`, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to the new project's values (Project Settings → API keys: the `anon` / publishable key).
   2. Run `npm run build`, then commit and push. GitHub Pages redeploys the site.
6. **Redo the settings that are not in the database.** Follow `docs/DEPLOYMENT.md` sections 3–5:
   - Authentication settings and URLs;
   - Edge Functions with their Secrets (Facebook, WhatsApp);
   - Verify JWT off for `review-download` and `whatsapp-notify`;
   - pg_net and (optionally) pg_cron;
   - the WhatsApp `NOTIFY_SECRET`.
7. **Update the backup secrets:** set `SUPABASE_DB_URL`, `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to the new project, so the nightly backups continue from it.
8. **Check everything works.**
   1. Sign in as the owner. In **System health**, every database file should show as installed.
   2. Open a course as a student, open a certificate verification link, and send a test inquiry.

Accounts keep their passwords, because password hashes are part of the backup. People may need to sign in again.

### Test it before you need it (every 3 months)

Do steps 1–4 of the full recovery into a spare Free project. Check the counts and sign in to the copy. Then delete the spare project, so it doesn't count against your free projects. A backup that has never been restored is only a hope.

## What the backup does not cover

- **Supabase Secrets and GitHub Secrets.** Keep these in a password manager:
  - the Facebook Page token;
  - the WhatsApp token and phone number ID;
  - `NOTIFY_SECRET`;
  - the backup passphrase.
- **YouTube videos.** Keep the original video files.
- **Anything after the last backup.** At most about one day of changes can be lost in a full recovery. Payments that were reported but not yet confirmed can be checked against your mobile money and bank statements.
