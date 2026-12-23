# Administrator guide: estemsol edu

For the owner (Chrispin) and secondary admins (for example Alexander). Open the dashboard at `estemsol.cc.cd/admin.html`. Things only the owner can do are marked **(owner)**.

## Every day: Admin → Academy → To do

| You see | What to do |
|---|---|
| **Payments to confirm** | A student has reported a payment with its reference. Check it against your Airtel Money, Mpamba or bank statement, then press **Confirm payment**. The course opens for them at once. A bundle is confirmed in one step. |
| **Refund requests** (owner) | Read the reason. Either **Refund and cancel** (enter the amount and your refund reference), or **Decline** with a note. The student is told either way. |
| **Registrations waiting for approval** | Only for courses set to need approval. **Approve** or **Decline**. |

Also check **Online Courses → Course builder → Waiting for approval**. Open each course, press **Preview as student**, then **Approve and publish**, or **Send back** with a note to the instructor.

## Courses

- **The 42 courses** are loaded as drafts.
  1. Assign an instructor under **Instructors & Accounts**.
  2. They add the content and submit the course for approval.
  3. You publish it.
- **Unpublish** takes a course offline and keeps everyone's progress. **Archive** closes it.
- Each course's **Course details** tab holds:
  - the certificate rules (pass marks, weights, automatic issue, instructor sign-off);
  - whether registrations need approval.
- **Class groups** (a tab in the course builder) are intakes with start dates and a number of places. When a group is open, students must choose one when they register.

## Prices, coupons and bundles (Academy tab)

- **Coupons:** a percentage or an amount off, for some or all courses. You can also allow them on bundles, cap how many times they can be used, and give an end date. Switch one off at any time.
- **Bundles:** several courses for one price. Bundles appear on the Training page, and one payment covers them all.
- **Free courses:** set the course price to 0 or "Free". Students start straight away.

## Organisations: Academy → Group enrolment

1. Choose the course, type the organisation's name, and paste one person per line: `Full name, email, phone`.
2. Tick "The organisation has paid" if it has.
3. Press **Enrol**, then **Copy all links**.
4. Send each person **their own** link: they open it and press "Save to my account". The links are private; don't post them in a group chat.

## Certificates (Academy → Certificates)

- **Automatic issue:** when a student meets a course's rules, the certificate is issued and they are notified. Most of the time you do nothing.
- **Still studying** shows each rule a student has or hasn't met yet.
- **Issue anyway** (for example, someone who finished in person) asks for a written reason. The reason is kept in the audit log, and no online grade is printed.
- **Revoke** (owner): give a reason. The verification page then shows the certificate as **REVOKED** to anyone who checks it.
- **The certificate itself:**
  - It has a QR code that opens `certificate.html?no=…`, where anyone can check it.
  - Students can add it to LinkedIn, and download a PDF through the browser's print window ("Save as PDF").
- **Courses taught live** without online lessons still use **Course Registrations** as before.

## Reports

- **Academy → Overview:**
  - published courses, paying students, active learners;
  - certificates, confirmed income and refunds;
  - a monthly chart;
  - results per course;
  - the quizzes students find hardest.
- **Course builder → Results** (per course):
  - each student's marks per part, and certificate status;
  - a CSV download;
  - how far students get through the course;
  - quiz statistics.
- **Academy → Audit log:** who changed what and when. Nobody can edit or delete it from the website.

## Settings (Academy → Settings)

- Academy name, and the name and title of whoever signs certificates. Certificates already issued keep their signatory.
- The payment instructions students see next to "Report my payment". The mobile money and bank numbers themselves are in **Site Settings**.
- How many days after paying a student may ask for a refund (14 by default).

## System health (Academy → System health)

Check it once a week. It shows:

- **Needs attention / Everything looks fine**, with the reason. For example: a database file is missing, there has been no backup for two days, or storage is nearly full.
- **Database and file storage** against the Free-plan limits (500 MB and 1 GB).
- **The last backup**, and the list of recent backups (failed ones in red). Backups are set up and restored as described in `BACKUP-AND-RECOVERY.md`.
- **Website errors** from visitors' browsers. The same error is counted rather than repeated. Use **Details** to see the browser and the technical trace, which you can send to whoever maintains the site. Press **Resolved** once it has been fixed.
- **Which database files are installed.** If one is missing, run it in the Supabase SQL Editor, then run `lms-phase4.sql` again.

## People and access (owner)

- **Instructors & Accounts:** approve instructors and assign them to courses. An instructor can only see and change their own courses.
- **People:** every account with its sign-in history. You can deactivate, reactivate or delete accounts, and add a secondary admin.
- **Secondary admins** can do the daily work: confirm payments, approvals, inquiries and the marketplace. They cannot decide refunds, revoke certificates, change Site Settings or manage People.

## Good habits

- Confirm payments only against your statement, never against a screenshot alone.
- Keep the backup passphrase and the Facebook and WhatsApp tokens in a password manager, not in chats or files.
- Once a month, download the latest backup and keep it off GitHub (see `BACKUP-AND-RECOVERY.md`).
- Every three months, test a restore into a spare project.
