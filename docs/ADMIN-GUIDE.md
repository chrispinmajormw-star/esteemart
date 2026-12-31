# Administrator guide: estemsol edu

For the owner (Chrispin) and secondary admins (for example Alexander). Open the dashboard at `estemsol.cc.cd/admin.html`. Things only the owner can do are marked **(owner)**.

## Operations Plus: working together as admins

**Admin → Operations Plus** (second in the sidebar) is one shared workspace for every admin. The owner and secondary admins see and edit the same things; nobody outside the admin team can open it.

- **Overview:** your open tasks, late tasks, goals and their progress, pinned points, the team chat and a feed of what each admin changed.
- **Tasks:** a board with four columns (To do, In progress, Review, Done). Type in the box at the top of To do and press Enter to add a task. Drag cards between columns (on a phone, use the menu under each card). Open a card to assign it, set a due date, priority, area and goal, and to comment. Late tasks turn red.
- **Goals & timeline:** goals with a start and target date, a lead, a status (on track, at risk…) and progress. Progress is worked out from the goal's tasks unless you set it by hand. The timeline shows one year in four quarters (Q1 January–March, Q2 April–June, Q3 July–September, Q4 October–December), with each goal as a bar, task due dates as diamonds and today as a red line; the current quarter is shaded. Use the arrows to change the year; ◀ ▶ on a bar mean the goal carries on into another year.
- **Plans:** shared documents everyone writes in, such as the operations plan, a budget note or a launch checklist. They save by themselves as you type (Ctrl+S saves at once). If another admin saved the same plan while you were writing, you are asked whether to load their version or keep yours; nothing is lost either way, because every save is kept under **History**, where any earlier version can be viewed, copied or brought back. Pin the plans you use most; archive old ones.
- **Files:** share PDFs, Word, PowerPoint, Excel files and pictures (up to 50 MB each) with every admin. Click **Upload files** or drag files onto the page. PDFs and pictures open in the page; Word, PowerPoint and Excel files can be downloaded or previewed with Microsoft's free viewer (that gives Microsoft a link to the file which stops working after an hour).
  - **Editing a file, one person at a time:** click **I'm editing this**. That downloads the file and shows everyone else that you are working on it. Edit it in Word or PowerPoint, then **upload the new version** (add a note on what changed); that releases the file for the others. Every version is kept, so an older one can be downloaded at any time. A lock older than 24 hours stops blocking, and the owner can unlock a file or upload over a lock if someone forgets.
  - **Editing live together:** put the file in Google Drive (Google Docs, Sheets and Slides open Word, Excel and PowerPoint files), share it with the other admins in Drive, then use **Add Google Drive link** so it sits with the other files.
  - Only admins can see these files; they are kept in private storage in your Supabase project.
- **Start team call** (top right) asks for a meeting link: create the meeting in Bringether (or click **Use our estemsol room** for https://brigether.cc.cd/r/?c=ESTEMSOL), paste the link, add what it is about if you like, and post it. It goes into team chat with a **Join the call** button, and a green bar shows everyone the call for 90 minutes. Any https meeting link works, so you can use another app if Bringether has a problem.
- **Points:** decisions, ideas, issues and announcements. Pin the important ones so they show on the Overview; mark issues resolved when they are fixed.
- **Team chat:** one conversation for all admins, laid out like WhatsApp: your messages on the right in blue, other admins' on the left with their name and colour. Enter sends, Shift+Enter starts a new line. The chat opens on the newest message; if you scroll up to read, new messages show a **new** button instead of moving you. The sidebar shows how many messages you have not read.
- **Who is online:** a green dot on an admin's picture means they have the admin dashboard open right now (top right shows how many; the chat shows their names). This needs Supabase Realtime, the same thing that makes changes appear instantly.

**Branded PDFs** (Operations Plus → **Download PDF**, top right):
- **Operations Plus report:** a cover with the date and who prepared it, then the summary, goals with a timeline, tasks, plans, points and the files list. Choose what to include at the top (finished items, activity and team chat are off unless you turn them on). Marked confidential, for admins.
- **Company profile:** made from the website's own content (Site Settings, Portfolio, Apps & Client Logos, Courses), so updating those updates the profile: about, vision, mission and values, the four divisions, services, systems, selected work, training, clients, team and a contact page. Training prices are off unless you turn them on. Also available from the Portfolio tab.
- Click **Download PDF**, then in the print window choose **Save as PDF**, paper **A4**, and turn on **Background graphics**. The file is named with today's date.

Who can remove what: anyone can add and edit; you can delete what you added, and the owner can delete anything. Activity older than 180 days is cleared automatically. Changes from other admins appear instantly when Supabase Realtime is on, otherwise within 15 seconds (the top right says **Live** or **Auto refresh**).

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

## Legal pages (owner): Site Settings → Legal pages

The Terms of Service are in parts: **General terms** for all of estemsol, and one part for each division: **estemsol** (projects and consultancy), **estemsol edu** (courses and training), **estemart** (the marketplace) and **EstemGIS** (maps, data and tools). Edit each part in its own box, together with the Privacy Policy and the Cancellation & Refund Policy. **View page** opens that part on the website. Update the **Last updated** date whenever you change something important.

## EstemGIS

- **Admin → EstemGIS → Community data:** hide public layers that break the EstemGIS terms; unhide them later if needed.
- **Admin → EstemGIS → Requests:** GIS project requests from the EstemGIS contact and services pages, with their status (new, in discussion, quoted…).
- **Admin → EstemGIS → Source status:** whether each connected open-data service is responding.

## Look and divisions

Each division keeps its own logo and accent colour; the dashboard uses the estemsol cyan. You can switch the dashboard (and the whole site, on that device) between **Light**, **Dark** and **System** in **Account settings → Look**: click **Account settings** at the bottom of the admin menu; it opens inside the dashboard (Profile, Password, Look, Sign out).

## Good habits

- Confirm payments only against your statement, never against a screenshot alone.
- Keep the backup passphrase and the Facebook and WhatsApp tokens in a password manager, not in chats or files.
- Once a month, download the latest backup and keep it off GitHub (see `BACKUP-AND-RECOVERY.md`).
- Every three months, test a restore into a spare project.
