# estemsol edu LMS

Phase 1 (courses, lessons, quizzes, assignments, progression) is described in sections 1–6. Phase 2 (live classes, notifications, announcements, discussions, student dashboard) is in section 8.

Phase 1 turns the training catalogue into real online courses: modules, lessons, videos, files, quizzes and examinations, assignments and final projects, strict step-by-step progression, a course builder, a marking centre and an approval workflow. All 42 courses from the Master Curriculum (v1.0, December 2026) are loaded as drafts.

## 1. Install

From `D:\esteemart\esteemart`:

```powershell
Expand-Archive "$HOME\Downloads\lms-phase1.zip" -DestinationPath . -Force
npm install          # adds the lesson editor (TipTap) and the HTML cleaner (DOMPurify)
npm run build
git add -A
git commit -m "estemsol edu LMS phase 1"
git push
```

Then, in **Supabase → SQL Editor → New query**, run these files in this order, one at a time:

| Order | File | What it does |
|---|---|---|
| 1 | `supabase/lms.sql` | Tables, security rules, progression engine, private `lms` file bucket |
| 2 | `supabase/lms-curriculum-1.sql` | Courses 1–14 as drafts |
| 3 | `supabase/lms-curriculum-2.sql` | Courses 15–28 as drafts |
| 4 | `supabase/lms-curriculum-3.sql` | Courses 29–42 as drafts |

Every file is safe to run again. It adds what is missing and never overwrites an instructor's edits or a student's records. Nothing new needs to go in `.env` or in Supabase Secrets.

## 2. How it works

| Page | Who | Purpose |
|---|---|---|
| `builder.html` | Instructors (their own courses), admins (all) | List of courses with status, writing progress, students and work to mark |
| `builder.html?c=<course>` | Same | Content, Course details, Question bank, Marking, Students, approval |
| `course.html?c=<course>` | Paid students; instructors in preview | The course player |
| `learn.html` | Students | Shows progress and a **Continue learning** button for each open course |
| `teach.html` | Instructors | **Course builder** button, plus a link on each course |
| Admin → Online Courses | Admin | **Open course builder** card |

**Course status:** Draft → Waiting for approval → Published (→ Archived).

- Instructors move a course between Draft and Waiting for approval. Only the admin can publish, unpublish, send back with a note, or archive.
- A course cannot go for approval or be published while a required quiz has no questions.
- The check also lists unfinished items, such as empty lessons or live classes with no link.

**Progression (enforced in the database, not in the page):**

- A student can open an item only if all of these hold:
  - they have paid for the course (enrolment status *paid* or *completed*);
  - the course is published;
  - every required item before it is done.
- "Done" means:

  | Item | Done when |
  |---|---|
  | Lesson | Marked complete. If a minimum watch % is set, the video must have been watched that far. |
  | Quiz / exam | Passed. The default pass mark is 70%. |
  | Assignment | Submitted. If "needs approval" is on: approved, or marked at or above its pass mark. |
  | Final project | Approved, or marked at or above its pass mark. |

- Changing the address, the page code or the requests cannot skip ahead. Lesson content, questions and answer keys are only sent by the database after these checks.
- Failed attempts are recorded. The next step stays locked, and the student sees their score, the pass mark, a **Review the lessons** button and **Try again** (within the attempt limit).

**Quizzes:**

- Question types: single choice, multiple select, true/false, matching, fill in the blank, short answer and essay.
- Any question can carry an image (a map, chart or screenshot), which covers image-based and data-interpretation questions.
- Settings: pass mark, time limit, attempt limit, shuffled questions, shuffled answers, random draw from the quiz and the course question bank, and when correct answers are shown (after each attempt, only after passing, or never).
- Marking: objective questions are marked by the database. Essays and open short answers go to the instructor's Marking tab. Answer keys never reach the student's browser before review is allowed.
- Time limits are enforced on the server: after the time runs out, only the answers autosaved before the deadline count.

**Assignments and projects:**

- Settings:
  - instructions and materials (text, files, links, video);
  - deadline, total marks and pass mark;
  - accepted formats and maximum file size;
  - which submission types are allowed (files, written answer, link);
  - late policy, resubmission policy and approval requirement;
  - a weighted marking rubric.
- Students upload files with a progress bar, see their status, marks and feedback, and resubmit when allowed.
- Instructors mark by rubric (each criterion out of its weight) or by score, then **Approve**, **Save mark** or **Ask for a revision**.

**Lesson content blocks:** rich text (headings, lists, tables, links, code), YouTube video, file (PDF, Word, PowerPoint, dataset, software), image or diagram, link, embed (Google Slides, StoryMaps, Forms), practical exercise and note box.

- Blocks can be added, edited, moved and removed.
- Modules and items can be dragged to reorder, moved between modules, duplicated (quizzes keep their questions) and removed.
- Removing something students have already used hides it instead, so their records stay.
- Every save keeps the earlier version, and **Earlier versions → Restore** brings one back.
- **Preview as student** opens the course player with everything unlocked.

## 3. Videos (YouTube unlisted links)

- Upload each lesson video to YouTube as **Unlisted**. In YouTube Studio, turn on captions (automatic captions are a good start).
- Paste the link into a **Video** block. The player resumes where the student stopped, and offers playback speed, captions and full screen.
- The progress bar only counts time that has actually played; jumping ahead with the slider does not count.
- **Limit:** anyone who has an unlisted link can watch it on YouTube, so treat the links as private. Moving to Bunny Stream later (protected playback, adaptive streaming) only changes the Video block, not the courses.

## 4. Files and storage

- Lesson files go to the private `lms` bucket at `course/<course>/<item>/…`. Students can open them only once that item is unlocked, through links that expire after 10 minutes.
- Student work goes to `submissions/<course>/<student>/…`. Only the student, that course's instructors and the admin can open it.
- **Limit:** the Supabase free plan allows **50 MB per file** and **1 GB in total**. Compress large PDFs and zip project folders. When the 1 GB fills up, the Supabase Pro plan raises it to 100 GB.

## 5. Guides

### Admin

1. Approve instructors and assign them to courses, as before, under **Admin → Instructors & Accounts**.
2. Students get access when you mark their registration **Paid** in **Course Registrations**.
3. Open **Admin → Online Courses → Open course builder**.
   - Courses waiting for you appear under the "Waiting for approval" filter.
   - Open one, use **Preview as student**, then choose **Approve and publish** or **Send back** with a note.
   - Use **Unpublish** to take a course offline (progress is kept) and **Archive** to close it.

### Instructor

1. Open **Classroom → Course builder** and pick a course. The curriculum's modules, lessons, knowledge checks, assignments, capstone project and final exam are already in place.
2. For each lesson, add teaching notes, the YouTube video, and slides or datasets. An amber dot in the list means the item has no content yet.
3. For each knowledge check and the final exam, add questions with correct answers and explanations. Use the **Question bank** for a larger exam pool, then set "Random questions per attempt".
4. Check each assignment's deadline and rubric, then press **Submit for approval**.
5. Mark work in the **Marking** tab. The **Students** tab shows each student's progress, who has been inactive for 14+ days, who failed a quiz and who has work waiting.

### Student

1. Sign in. In **My learning**, press **Start the course** or **Continue learning**.
2. Work through the course in order. Items open one after another; a lock means an earlier required step is unfinished.
3. Quizzes save your answers as you go. If you don't pass, review the lessons and try again.
4. Submit assignments as files, a written answer or a link. Your marks and feedback appear on the same page.

## 6. Tests run for this phase

**Database (72 checks, all passing), run as real signed-in users:**

- builder permissions per instructor and course;
- students cannot read lessons, questions or answer keys directly;
- draft and unpaid courses are closed;
- required quizzes block approval, and only the admin can publish;
- locked items, quizzes and files are refused by ID;
- lesson completion, and the minimum-watch rule (watched % never goes down);
- quiz fail → locked → retry → pass → unlocked; attempt limits; no retake after passing;
- essay marking holds the next step until it is marked;
- assignment checks: empty work, files in someone else's folder and bad links are refused; marking limits; resubmission;
- project revision → resubmit → approval → final exam → 100%;
- private file rules for students, the course instructor and other instructors;
- version history; archive-instead-of-delete when students have used an item; duplication with questions;
- student and instructor progress views.

**Browser (20 checks, all passing):**

- an instructor edits a lesson (text, uploaded PDF, video) and it autosaves with version history, and adds a quiz question;
- a student opens the lesson and downloads the private file;
- a locked item opened by URL shows the lock;
- the quiz page holds no answer key; the student fails, the next step stays locked, then retries and passes;
- the student uploads an assignment;
- My learning shows real progress;
- the instructor marks the work; the Students tab shows the student;
- a signed-in visitor who hasn't paid is refused;
- the instructor sees no publish button;
- the phone layout works.

The database tests are in `tests/lms_db_test.py`. They need a local copy of the database and never touch the live site.

## 7. Coming in the next phases

- **Phase 3:**
  - certificates issued automatically from the completion rules, with QR code, PDF download and a verification page;
  - admin academy analytics, course performance and learning reports, audit log;
  - enrolment options: free courses, cohorts, group training, bundles and coupons, with manual payment verification and refunds.
- **Phase 4:** a full regression across the whole site, and backup and recovery procedures.

## 8. Phase 2: live classes, notifications, announcements, discussions, dashboard

### Install

```powershell
Expand-Archive "$HOME\Downloads\lms-phase2.zip" -DestinationPath . -Force
npm run build
git add -A
git commit -m "estemsol edu LMS phase 2"
git push
```

Then, in the Supabase SQL Editor:

1. Run `supabase/lms.sql` **again**. It now includes the live-class rules, and it is safe to re-run.
2. Run `supabase/lms-phase2.sql`.

No new npm packages are needed.

### Live classes (Google Meet or Brigether)

- **Add a class:** in the builder, use **Live classes → Schedule a live class**, or **Add to this module → Live class**. Set the platform, date and time, duration and meeting link.
- **Meeting links are pasted in by hand.** Neither Google Meet nor Brigether is connected through an official API, so the site does not create meetings by itself.
  - **Google Meet:** "Create a Google Meet link" opens meet.google.com/new. For a link that lasts until the day of the class, create the meeting in Google Calendar.
  - **Brigether:** create the meeting there and paste its link.
- **Joining:**
  - Students see the class whatever their course progress.
  - The **Join meeting** button opens 15 minutes before the start (you can change this). Only then does the database send the link to the student's browser.
  - Joining records attendance. **Add to my calendar** downloads a calendar file with a 15-minute alert.
- **Changes:** moving or cancelling a class notifies every student. Adding a recording link (an unlisted YouTube link plays inside the page) also notifies them. Add notes in the class's content blocks. For work after the class, add an Assignment right after it.
- **Required or optional:** live classes are optional by default, so they never block a student's progress. Tick "Required" to make attendance count.

### Notifications

The bell in the estemsol edu header and in the course player shows:

- course opened, new lessons, live classes scheduled, moved, cancelled or recorded;
- reminders the day before and an hour before a class;
- deadline reminders 48 hours before for students who haven't submitted;
- quiz results (passed / not passed yet);
- marks and feedback;
- announcements and discussion replies;
- certificate ready;
- for instructors: new work and new questions.

**Reminders:**

- Reminders run automatically, at most every 10 minutes, whenever anyone opens their dashboard or the bell.
- To send them even when nobody is online:
  1. Enable **Database → Extensions → pg_cron** in Supabase.
  2. Run once in the SQL Editor:

     ```sql
     select cron.schedule('lms-reminders', '*/15 * * * *', 'select public.lms_send_reminders()');
     ```

**WhatsApp:**

- Four student templates were added, switched **off**: `student_live_reminder`, `student_result`, `student_feedback` and `student_announcement`.
- To use them:
  1. Submit each one in Meta (WhatsApp Manager → Message templates) with exactly the text shown in **Admin → WhatsApp alerts**.
  2. When Meta approves a template, switch it on there.
- Students receive them only if they have turned on WhatsApp alerts with their number.

**Email:** email notifications need a custom SMTP sender in Supabase first, so they are not switched on. The in-app bell covers everything.

### Announcements and discussions

- **Announcements:** the builder's **Announcements** tab. Each new announcement notifies every enrolled student. Students read them under **Announcements** in the course player and on their dashboard.
- **Discussion:** the button in the course player. Students ask questions, optionally about one lesson, and anyone on the course can reply.
- **Instructor replies** carry an *Instructor* badge and mark the question answered.
- **Moderation** in the builder's **Discussion** tab: pin, lock, hide, mark answered and delete. Students can delete their own posts.
- **Posting limit:** at most 6 posts per person every 2 minutes.

### Student dashboard (My learning)

The top of `learn.html` shows:

- **Continue learning** cards with real progress and the next step;
- upcoming live classes with **Join now** when open;
- assignments due (overdue / today / tomorrow) and work waiting for marking;
- quizzes to review and retry;
- quiz results and instructor feedback;
- announcements, certificates and recent activity.

The existing course rooms (registration, class chat, private messages) stay below it.

### Tests run for Phase 2

- **Database, 45 checks.** All pass, and the 72 Phase 1 checks still pass.
  - Live classes:
    - scheduling notifies students; the instructor doesn't get the student notification;
    - live classes are open to students whatever their progress;
    - the link is hidden before joining opens; the instructor always sees it;
    - joining is refused 3 hours early and for people who haven't paid;
    - moving the class notifies students; the link appears 15 minutes before; joining records attendance;
    - cancelling notifies students and blocks joining; adding a recording notifies them.
  - Reminders: the class reminder the day before and the 48-hour deadline reminder are sent, and not twice.
  - Notifications for failed and passed quizzes, new work (to the instructor) and marks (to the student).
  - Announcements:
    - they notify students;
    - students can read them; people not enrolled cannot;
    - students cannot post them.
  - Discussions:
    - a question notifies the instructor; people not enrolled cannot post;
    - an instructor reply marks it answered and notifies everyone in the thread;
    - students cannot moderate; locked threads refuse student replies;
    - hidden posts disappear for others but not for their author;
    - posting is rate-limited.
  - Dashboard: every section, mark all read, privacy of notifications, the instructor live schedule.
- **Browser, 17 checks, all passing:**
  - the instructor schedules a Google Meet class and posts an announcement;
  - the student's dashboard shows progress, the class with **Join now** and the announcement;
  - the bell lists both;
  - **Join** opens the Meet link and records attendance;
  - the student asks a question; the instructor answers from the builder; the student sees the answer with the badge and is notified;
  - a cancelled class shows as cancelled with no Join button;
  - phone layout.

The database tests are `tests/lms_db_test.py` and `tests/lms_db_test2.py`. Run them only against a local copy of the database.

## 9. Phase 3: certificates, enrolment options, academy admin, audit log

### Install

1. Run `npm install` once. Phase 3 adds the `qrcode` package for the QR code on certificates.
2. In the Supabase SQL Editor, run these files in this order:
   1. `supabase/lms.sql` again. It is safe to re-run, and it now checks registration approval.
   2. `supabase/lms-phase2.sql`, but only if you have not run it yet.
   3. `supabase/lms-phase3.sql`. It is also safe to re-run.
3. Existing paid registrations are marked as "payment confirmed", so nobody loses access.

### Certificates

- **Rules:** each course has rules under Course builder → Course details → Certificate rules. The defaults are:
  - overall grade 70%;
  - module quiz average 70%;
  - each assignment 60%;
  - final project 60%;
  - weights: quizzes 15, assignments 35, project 40, exam 10.

  Only the parts a course actually has are counted, and their weights are scaled to 100%. Every required step must also be finished. An optional "Also needs my sign-off" setting adds instructor sign-off as a requirement.
- **Automatic issue:** when a student meets every rule, the certificate is issued automatically and the student is notified. You can turn this off for a course and issue certificates by hand instead.
- **Issuing by hand:**
  - Instructors can issue only to students who meet the rules (Course builder → Results).
  - The admin can also issue to someone who has not met the rules, for example a person who finished in person. A written reason is required, and it is kept in the audit log. A certificate issued this way does not print an online grade the student never earned.
- **Revoking:** only the owner can revoke a certificate, and a reason is required. The verification page then shows "REVOKED" with the date and the reason.
- **The certificate itself:**
  - It shows the academy name, the grade, the instructor, the signatory and a QR code that opens the verification page.
  - It has a "Copy verification link" button and an "Add to LinkedIn" button.
  - **PDF:** "Download PDF" opens the browser's print window. Choose "Save as PDF", landscape. This keeps the certificate sharp, and nothing heavy is added to the website.
- **Old courses:** courses that are taught live without online lessons still use the old Course Registrations panel as before.

### Registration options

- **Free courses:** a course priced at 0 (or "Free") opens straight away.
- **Coupons** (Admin → Academy → Coupons):
  - a percentage or an amount off;
  - limited to some courses or open to all;
  - optional: also valid on bundles, a usage limit and an end date.
- **Class groups (intakes):** set these up under Course builder → Class groups. When a group is open, students must choose one when they register, and a full group stops taking registrations.
- **Bundles** (Admin → Academy → Bundles): several courses for one price. A bundle is paid once, and the price is split across the courses for your records. Bundles appear on the Training page.
- **Group enrolment** (Admin → Academy → Group enrolment): for organisations paying for their staff.
  - Paste the list of names, emails and phone numbers. Each person gets their own private link.
  - Send each person their own link. They press "Save to my account" to start.
  - The links are private by design. They are used instead of matching email addresses because "Confirm email" is off, so anyone could sign up with someone else's address.
- **Approval:** turn on "Registrations need approval" in Course details for courses with entry requirements. Students cannot open lessons until you approve them, under Results or Academy → To do.

### Payments and refunds (manual)

1. The student pays by mobile money or bank. On their student page they press **"I have paid: report my payment"** and enter the amount and transaction reference.
2. The payment appears in Admin → Academy → To do. Check it against your statement, then press **Confirm payment**. A bundle is confirmed in one step.
3. **Cancelling and refunds:**
   - Before paying, a student can cancel the registration themselves.
   - After paying, they can request a refund within the refund window (14 days by default, set in Academy → Settings), as long as no certificate has been issued.
   - Only the owner decides refunds: Refund and cancel, or Decline with a note.
4. Students are notified at each step.

### Academy admin (Admin → Academy)

- **Overview:** published courses, paying students, active learners, certificates, confirmed income and refunds, a monthly chart, performance per course, and the hardest quizzes.
- **To do:** payments to confirm, refund requests and registrations waiting for approval.
- **Certificates:** who is ready, who is still studying (with each rule they have or have not met), and issued certificates with revoke.
- **Settings:** the academy name and certificate signatory, the payment instructions shown to students, and the refund window. Certificates already issued keep their signatory.
- **Audit log:** a record of who changed what and when, for registrations, payments, refunds, certificates, marks, course status, instructor assignments, accounts, coupons and course content. Entries cannot be edited or deleted from the website.
- **Instructors:** Course builder → Results shows each student's marks per part, certificate status, approve/decline and sign-off, a CSV download, how far students get through the course, and quiz statistics.

### Not included yet

- **Email:** messages go to the in-app bell and to WhatsApp (when enabled). Email needs custom SMTP first.
- **Online card or mobile-money payments:** payments are verified by hand, as agreed.

### Tests run for this phase

- **Database tests (local copy only):** `tests/lms_db_test3.py`, 50 of 50 passed. Run `tests/lms_db_test.py` first. Phase 1 (72/72) and Phase 2 (45/45) were re-run and still pass.
- **Browser test:** 17 of 17 passed. It covered:
  - the instructor adds a class group;
  - the admin creates a coupon and a bundle, and the bundle shows on the Training page;
  - a student registers with a class group and a coupon, then reports a payment;
  - the admin confirms the payment;
  - the student requests a refund, and the owner refunds it;
  - a group enrolment gives each person a private link;
  - the admin issues a certificate with a reason; the verification page shows the QR code; the owner revokes the certificate and the page shows it as revoked;
  - the instructor's Results tab, the audit log and settings;
  - phone layouts, with no page errors.

  The Phase 2 browser test (17/17) still passes.

## 10. Phase 4: security hardening, error log, backups, final documentation

### Install

1. In the Supabase SQL Editor, run `supabase/lms-phase3.sql` again, then `supabase/lms-phase4.sql`. **From now on, `lms-phase4.sql` always runs last**, after any other file.
2. Set up the nightly backup: `docs/BACKUP-AND-RECOVERY.md`, "One-time setup".
3. Open **Admin → Academy → System health**. It should say "Everything looks fine" once the first backup has run.

### What changed

- **Internal database functions are locked.**
  - Before this, Supabase let anyone call the database's internal helper functions directly. One of them could return another student's marks if given their account ID.
  - They can now only be used by the database itself.
  - System health checks this every time it opens.
- **Rate limits** on the contact form, partner applications, registrations, hire requests, job applications, submissions, coupon checks, payment reports and refund requests (`docs/DEPLOYMENT.md` §6). They count per IP address, or per account when signed in, and admins are never limited. People who hit a limit see "Please wait a few minutes and try again".
- **Error log:**
  - Unexpected errors in visitors' browsers are recorded without the private part of the page address.
  - Repeats of the same error are counted rather than stored again.
  - The log is capped at 2,000 entries.
- **System health page** (Admin → Academy → System health):
  - database and file usage against the Free-plan limits;
  - the last backup and recent backups;
  - website errors;
  - which database files are installed;
  - security checks.
- **Nightly encrypted backup** of the database and every uploaded file, through GitHub Actions (kept for 30 days), plus a manual restore workflow. Both are tested.
- **Fixes found by the full re-test:**
  - The student dashboard was wider than a phone screen when a live class or assignment had a long name.
  - Several buttons and links had no name for screen readers (pricing switch, remove lesson, sign out, view website, my learning).
  - A form list had no label.
  - Scrollable tables could not be reached with the keyboard.
  - The certificate QR code is now announced as an image.

### Documentation (folder `docs/`)

| File | For |
|---|---|
| `DEPLOYMENT.md` | Environment configuration, secrets, SQL order, Supabase settings, publishing, security, Free-plan limits |
| `BACKUP-AND-RECOVERY.md` | Backup setup, opening a backup, recovering a record, a file or the whole project |
| `ADMIN-GUIDE.md` | Owner and secondary admins |
| `INSTRUCTOR-GUIDE.md` | Instructors |
| `STUDENT-GUIDE.md` | Students |
| `TEST-RESULTS.md` | Every automated test and its result |

## 11. Starter content, academy and market footers, easier sign-up

### Install

In the Supabase SQL Editor, run these files in order:

1. `supabase/lms.sql`. It adds the "unreviewed starter draft" check.
2. `supabase/lms-starter-content.sql`. It is about 420 KB; paste it whole and press Run. At the end it shows a table of what it filled.
3. `supabase/lms-phase4.sql` (always last).

### Starter content

- **What it fills:** every empty lesson in the 41 draft courses gets a starter draft written from the Master Curriculum. Each draft has five parts:
  - what you will learn;
  - key ideas;
  - an example (mostly set in Malawi);
  - a practice task;
  - self-check questions.
- **Quizzes:** every module quiz gets 5 marked questions with explanations. Every final examination gets 15 objective questions and one scenario question that the instructor marks.
- **Matching each course:** the drafts name each course's own software, for example SPSS, QGIS, Google Earth Engine, Adobe Illustrator or Figma.
- **For instructors:** they review and adapt each draft, add their video, then press **Mark as reviewed**. A blue dot in the course builder marks anything not yet reviewed, and the course check lists it.
- **What it never changes:**
  - published courses;
  - lessons that already have content;
  - quizzes that already have questions.

  Running the file again changes nothing.
- **Not filled:** *Advanced Microsoft Excel and Dashboard Development*. The curriculum gives it the GIS outline (coordinate systems, digitising and so on), so GIS lessons would not fit. Its outline should be rewritten for Excel first.
- **Where the content lives:** in `scripts/starter-content/`, one file per family of courses. To rebuild the SQL after editing them, run:

  ```
  python3 scripts/starter-content/build.py supabase/lms-starter-content.sql
  ```

### Footers and sign-up

- **Separate footers:**
  - estemsol edu pages (training, course registration, My courses, classroom, builder) and estemsol market pages (freelancers, Joboard, My marketplace) now have their own footers, with only the links each side needs.
  - They have no client logo strip, no closing banner with the 3D logo, and no logo and tagline block.
  - The consultancy footer stays on the main website.
- **Sign-up for visitors who are not signed in:**
  - The edu header has a solid **Join for free** button, and on phones a **Join free** button sits in the header bar.
  - The training page shows "New to estemsol edu? Create your free account or log in".
  - The edu footer starts with a sign-up band.
- **Sign-up page:** opening the account page from the academy (`account.html?as=student`, or `?side=edu` to log in) shows it as estemsol edu, with the benefits for learners.
- **Certificate check:** `certificate.html` without a number now shows a form to type a certificate number. The footer links to it as "Check a certificate".
