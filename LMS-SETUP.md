# estemsol edu LMS — Phase 1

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

- **Phase 2:**
  - live classes (Google Meet or Brigether: link, date, time, duration, instructions, a Join button that opens at the right time, recordings and notes);
  - course announcements and discussions;
  - in-app notifications, plus WhatsApp and email alerts where already set up;
  - a richer student dashboard (deadlines, upcoming classes, quiz results, feedback, history).
- **Phase 3:**
  - certificates issued automatically from the completion rules, with QR code, PDF download and a verification page;
  - admin academy analytics, course performance and learning reports, audit log;
  - enrolment options: free courses, cohorts, group training, bundles and coupons, with manual payment verification and refunds.
- **Phase 4:** a full regression across the whole site, and backup and recovery procedures.
