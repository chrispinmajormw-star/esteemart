# Test results

## Latest regression run: 31 December 2026

After the Terms were split by division and the site was brought in line with EstemGIS and the division logos and colours. Same method as below: a local copy of the database, the real built website in Chromium, never the live project.

| Suite | Checks | Result |
|---|---|---|
| Legal pages by division, admin editor, footers, menu, search, home, About, FAQ, platform page, strips | 48 | **48 passed** |
| Light / dark / system look across all four divisions | 21 | **21 passed** |
| EstemGIS explorer (layers, search, tools, catalogue, accounts) | 56 | **56 passed** |
| EstemGIS analysis tab, home page map, snip export | 43 | **43 passed** |
| Export: typed scale, legend position, vertical tab bar | 17 | **17 passed** |
| Export: layers from refusing servers, areas, grids | 17 | **17 passed** |
| Map layout export (formats, papers, projections) | 11 | **11 passed** |
| Layers, drawing and shapefiles | 15 | **15 passed** |
| Interactive maps, AI map maker, My data, focus area | 10 + 23 + 29 + 12 | **All passed** |
| Every page (32 pages and views), desktop and phone | 64 page loads | **64 clean** |
| Contrast of the division accents (20 pages, light and dark) | 40 scans | **No problems** |
| TypeScript check and production build | | **No errors** |

Known item: the accessibility scan still flags a few older colours (Facebook blue, white on green status badges, and the certificate's print design), down from 56 to 40 page views.

---

# Earlier: estemsol edu LMS

Full regression run on 23 December 2026, after Phase 4.

Every test ran against a **local copy** of the database with all the `supabase/*.sql` files applied, never against the live project. The browser tests ran the real built website in Chromium, against a stand-in for Supabase that executes the real SQL. All the checks are automated and can be run again.

## Summary

| Suite | Checks | Result |
|---|---|---|
| Database, Phase 1: courses, progression, quizzes, assignments, permissions (`tests/lms_db_test.py`) | 72 | **72 passed** |
| Database, Phase 2: live classes, notifications, discussions, dashboard (`tests/lms_db_test2.py`) | 45 | **45 passed** |
| Database, Phase 3: certificates, coupons, class groups, bundles, payments, refunds, approval, analytics, audit (`tests/lms_db_test3.py`) | 50 | **50 passed** |
| Database, Phase 4: security regression, rate limits, error log, System health (`tests/lms_db_test4.py`) | 65 | **65 passed** |
| Browser, Phase 1: builder, player, quizzes, assignments, marking | 20 | **20 passed** |
| Browser, Phase 2: live class, announcements, discussion, dashboard, bell | 17 | **17 passed** |
| Browser, Phase 3: coupon, class group, payment, refund, group enrolment, certificate, QR, revoke | 17 | **17 passed** |
| Browser, Phase 4: error reporting, System health, backups, rate-limit message, phone | 14 | **14 passed** |
| Every page (32 pages and views), desktop and phone: loads, no script errors, no sideways scrolling, accessibility scan | 64 page loads | **64 clean** |
| Backup: encrypt, decrypt, wrong or short passphrase refused, restore into an empty database | 59 tables | **Row counts identical; security settings kept** |
| File backup and restore (1,206 files, 3 buckets, more than 1,000 files in one bucket, names with spaces and brackets, wrong key) | 1,206 files | **Byte-for-byte identical** |
| TypeScript check (`npx tsc -b`) and production build (`npm run build`) | | **No errors** |

## What the tests cover (the master brief's list)

| Required test | Where |
|---|---|
| Course creation and editing | Phase 1 database and browser tests (builder, versions kept, duplicate, reorder, approval workflow) |
| Instructor permissions | Phase 1 and Phase 4 database tests: an instructor cannot open, mark or see another course; students cannot use the builder |
| Student enrolment | Phase 3: free courses, coupons, class groups, capacity, bundles, approval, group enrolment |
| Lesson completion | Phase 1 database and browser tests (video watch percentage, mark complete) |
| Quiz attempts | Phase 1: scoring every question type, attempts limit, answers saved during the attempt |
| Failed assessment locking | Phase 1: the next step stays locked after a fail, and opening it by address shows the lock |
| Successful assessment unlocking | Phase 1: passing opens the next step |
| Assignment uploads | Phase 1 database and browser tests (file, text, link; private storage path) |
| Instructor grading and student feedback | Phase 1 and Phase 2 (marking, rubric, feedback, notification) |
| Course progress | Phases 1 and 2 (progress percentage, dashboard, "how far students get") |
| Certificate issuance | Phase 3: rules, automatic issue, manual issue with reason, revoke, verification page with QR |
| Unauthorised course access | Phases 1 and 4: unpaid, not enrolled, cancelled, refunded and unapproved students cannot open content |
| Private file protection | Phases 1 and 4: a classmate, a visitor or another course's instructor cannot open submitted work or locked lesson files |

## Security regression (Phase 4)

- **Database-wide rules:**
  - No internal function can be called from the website.
  - Every table has row-level security.
  - Every privileged function pins its search path.
- **A visitor** cannot read 17 sensitive tables (registrations, accounts, attempts, submissions, progress, questions and answers, versions, notifications, audit log, coupons, error log, backups, rate counters, classroom submissions and messages, WhatsApp outbox, notification settings), or draft courses. A visitor cannot change settings or call internal helpers.
- **A student** cannot:
  - read quiz answers;
  - read other students' registrations, attempts, submissions, progress, accounts or marks;
  - check a classmate's progress, read the audit log, or create coupons;
  - issue a certificate, mark their own work, or set themselves as paid.
- **Quiz questions** sent to students never contain the answers.
- **An instructor** cannot read another course's submissions, change academy settings or open System health.
- **Rate limits:**
  - They refuse the 21st coupon check and the 7th contact message within 10 minutes.
  - Other visitors are not affected.
  - Without an IP address, the limit falls back to the email typed.
  - Admins are never limited.

## Found and fixed during this regression

| Problem | Fix |
|---|---|
| Internal database helpers could be called directly from the website. One returned any student's marks when given their account ID. | `lms-phase4.sql` locks every internal function. System health re-checks this. |
| Student dashboard wider than a phone screen when a live class or assignment had a long name | Grid columns allowed to shrink |
| Buttons or links with no name for screen readers: pricing switch, remove lesson, sign out, view website, my learning | Labels added |
| Corporate training "Program / Topic" list not linked to its label | Linked |
| Scrollable tables and lists could not be reached with the keyboard | Made focusable, with a name |
| Certificate QR code not announced as an image | Marked as an image with a description |

## Known items (not fixed)

- **Brand colour contrast.** The brand blue `#0690CF` used as small text on white, or under white text on buttons, has a contrast of 3.56:1. The WCAG AA standard asks for 4.5:1. It appears on most pages, about 260 places in the code. A slightly darker blue such as `#0577AD` (4.94:1) would pass. This changes the brand's look, so it is left for the owner to decide.
- **Real GitHub runs not tested here.** The nightly backup and restore workflows can only run on GitHub once the secrets are added. Their steps (dump, encrypt, decrypt, restore, files) were each tested locally with the same scripts. Run the first backup by hand and check System health (`docs/BACKUP-AND-RECOVERY.md`).
- **Not tested end to end, because they need outside services:**
  - the WhatsApp and Facebook sending (they need live tokens);
  - email (needs custom SMTP).
