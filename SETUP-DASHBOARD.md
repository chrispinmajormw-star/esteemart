# estemsol: Dashboard Guide & Setup

## How to open your dashboard

| Where | Address |
|---|---|
| Live website | https://estemsol.cc.cd/admin.html |
| On your PC (while `npm run dev` is running) | http://localhost:5173/admin.html |

You can also scroll to the bottom of any page on the website and click the small **Admin** link in the footer.

Sign in with the **email and password you created in Supabase** (Authentication → Users). Tip: bookmark the page on your phone, so you can post updates from anywhere.

### Uploading pictures
- **Portfolio:** Add new → *Main picture* → **Upload**. Use *More pictures* for extra images. Click **Save**.
- **Site pictures** (top banner, about photo, your photo): Site Settings → **Upload** next to each picture → **Save settings**.
- **Updates:** Add new → write the message → *Picture* → **Upload** → **Save**. This also posts to Facebook if that box is ticked.

Pictures are shrunk automatically before upload. Changes show on the website when the page is refreshed.

---

## One-time setup (already done)

---

## Part A: Supabase (database, image storage, login)

1. Go to https://supabase.com/dashboard and click **New project**. Name it `esteemart` and pick the region closest to Malawi (e.g. *Frankfurt* or *Cape Town* if listed).
2. Open **SQL Editor → New query**. Paste the whole contents of `supabase/schema.sql` and click **Run**. This creates the tables, the security rules, the `media` image bucket, and your current packages and FAQs.
3. Open **Project Settings → API** (or the **Connect** button). Copy the **Project URL** and the **anon / publishable key**.
4. In VS Code, copy `.env.example` to a new file named `.env` in the project root and paste the two values in.
5. **Create your login:** go to **Authentication → Users → Add user → Create new user**. Enter your email and a strong password, and tick **Auto confirm user**.
6. **Make yourself admin:** go to **SQL Editor** and run this, with your email:
   ```sql
   insert into public.admins (user_id, email)
   select id, email from auth.users where email = 'YOUR-EMAIL@example.com';
   ```
7. **Block strangers from signing up:** go to **Authentication → Sign In / Providers** and turn **off** "Allow new users to sign up".
8. **Make password-reset links work:** go to **Authentication → URL Configuration**:
   - Site URL: `https://estemsol.cc.cd/`
   - Redirect URLs, add: `https://estemsol.cc.cd/admin.html` and `http://localhost:5173/admin.html`

### Test locally
```powershell
npm install
npm run dev
```
- Website: http://localhost:5173/
- Dashboard: http://localhost:5173/admin.html

### Publish
The `.env` keys must be present when GitHub builds the site. The simplest way is to commit the `.env` file. The anon key is meant to be public, and your data is protected by the security rules. Then:
```powershell
git add -A
git commit -m "Add Supabase dashboard"
git push
```

---

## Part B: Facebook Page posting

Facebook only allows apps to post to a **Page**, not a personal profile. You must be an admin of the estemsol Page.

### 1. Create a Facebook app (free)
1. Go to https://developers.facebook.com and log in with your Facebook account. Click **My Apps → Create App**.
2. Name it `Esteemart Website`. For the use case, choose **Manage everything on your Page** (or *Other → Business* if that option isn't shown).
3. Leave the app in **Development mode**. As the app's admin, you can post to your own Page without App Review.

### 2. Get a Page token that doesn't expire
1. Open **Tools → Graph API Explorer**: https://developers.facebook.com/tools/explorer
2. Select your app at the top right. Under **Permissions**, add `pages_show_list`, `pages_read_engagement` and `pages_manage_posts`.
3. Click **Generate Access Token**, approve, and select the **estemsol** Page.
4. Copy that token, open the **Access Token Debugger** (https://developers.facebook.com/tools/debug/accesstoken), paste it, click **Debug**, then **Extend Access Token**. Copy the new long-lived token.
5. Back in the Graph API Explorer, paste the long-lived token into the token box and run this query:
   ```
   me/accounts
   ```
   The result lists your Page with its `id` (this is your **Page ID**) and an `access_token` (this is your **Page token**, and it does not expire).

### 3. Give the secrets to Supabase
In your Supabase project, open **Edge Functions → Secrets** (or **Project Settings → Edge Functions**) and add:
| Name | Value |
|---|---|
| `FB_PAGE_ID` | the Page `id` |
| `FB_PAGE_ACCESS_TOKEN` | the Page `access_token` |

### 4. Deploy the function
**Option 1: in the Supabase website (no install needed)**
**Edge Functions → Deploy a new function → Via Editor**. Name it exactly `facebook-post`, paste the contents of `supabase/functions/facebook-post/index.ts`, and click **Deploy**.

**Option 2: from the VS Code terminal**
```powershell
npx supabase login
npx supabase link --project-ref YOUR-PROJECT-ID
npx supabase functions deploy facebook-post
```

### 5. Use it
Go to **Dashboard → Updates & Facebook → Add new**, write your message, add a picture, and keep **"Also post this to my Facebook Page"** ticked. Click **Save**. The post appears on your website and on Facebook. Older posts have a **Post to Facebook** button.

**Never** put the Facebook token in the website code or in `.env`. It lives only in Supabase secrets.

---

## Part C: Quotes, Invoices, Receipts & Client Reviews

### One-time setup
In Supabase, go to **SQL Editor → New query**. Paste the whole of `supabase/billing-and-reviews.sql` and click **Run**. It's safe to run again later.

Then go to **Dashboard → Site Settings → Invoices & Billing** and fill in your address, payment details (bank, Airtel Money, TNM Mpamba), tax rate and due-date defaults.

### Quote → Invoice → Receipt
1. In **Inquiries & Bookings**, each inquiry has three tabs: **Quotation**, **Invoice** and **Receipt**.
2. **Quotation:** click *Create quotation*, add your prices, and save. Send it with *Copy link*, *WhatsApp* or *Email*. The client can **accept it online**.
3. **Invoice:** click *Create invoice from Q-…*, or *Convert to invoice* inside the quote.
4. **Receipt:** when money arrives, open the invoice and click *Record payment*. A receipt is created and the invoice balance updates. Part payments are fine (for example, a 50% deposit).
5. To get a PDF, click *View / Print PDF*, then *Print / Save as PDF*.

Numbers are automatic: Q-2026-001, INV-2026-001, RCT-2026-001.

### Client review rooms
1. Click **Create review room** on an inquiry, or go to **Client Reviews → New review room**.
2. Upload images. They are resized and watermarked **on your computer**, and only the watermarked preview is uploaded. Add a link for websites and apps.
3. Click *Copy link + PIN* or *WhatsApp* to send it to the client.
4. The client comments by clicking on the image, then clicks **Approve** or **Request changes**.
5. To upload a new version, click **v2** on an item. Old comments are marked resolved.

**About protection:** right-click, dragging, saving and printing are blocked, but no website can stop a screenshot. That's why previews are always watermarked and lower resolution. Release the final files only after full payment.

---

## Part D: Delivering final files (only through the review room)

### One-time setup
1. In **Supabase → SQL Editor**, run `supabase/final-files.sql`.
2. Deploy the download function:
   - **On the Supabase website:** go to **Edge Functions → Deploy a new function → Via Editor**. Name it exactly `review-download`, paste the contents of `supabase/functions/review-download/index.ts`, and click **Deploy**. Then open the function's **Details** (or Settings) and turn **OFF** "Verify JWT" / "Enforce JWT verification". Clients aren't logged in, and the function does its own checks.
   - **Or from the terminal:** `npx supabase functions deploy review-download --no-verify-jwt`

### Each project
1. Open the review room. Under **Final files**, click **Upload final files** and add PDFs, print-ready images, AI/PSD, Word documents or ZIPs.
2. The client sees the files with a **locked** Download button, and a checklist:
   - ✔ Work approved (the client clicks *Approve*)
   - ✔ Payment confirmed (the linked invoice is fully paid, **or** you tick *I confirm payment was received*)
3. When both are ticked, the Download buttons **turn on automatically**. Use *Tell client on WhatsApp* to let them know.
4. **Overrides:** *Release now* unlocks immediately, and *Keep locked* blocks downloads even if paid.
5. You can see how many times each file was downloaded, and when.

**Never send the files any other way.** Each download link is created on request, works for 5 minutes, and only after the checks pass.

**File size:** the Supabase Free plan has an upload limit per file (50 MB as of 2026). For bigger files, compress them or split them into several ZIP parts.

---

## Part E: Database files: what to run, in order

Every file is safe to run again. If a feature says it "is not set up yet", run its file in **Supabase → SQL Editor**.

| # | File | Adds |
|---|---|---|
| 1 | `schema.sql` | Website content, packages, FAQ, images |
| 2 | `billing-and-reviews.sql` | Quotes, invoices, receipts, review rooms |
| 3 | `final-files.sql` | Final files released through review rooms |
| 4 | `training-academy.sql` | Courses, registrations, certificates |
| 5 | `accounts-classroom.sql` | Student and instructor accounts, classroom |
| 6 | `admin-roles.sql` | Owner and secondary admin, People page |
| 7 | `packages-key-and-more.sql`, `packages-service.sql` | Key packages and the service tabs |
| 8 | `marketplace.sql` | Freelancers, Joboard, requests, quotes |
| 9 | `marketplace-projects.sql` | Protected payments, project rooms, payouts |
| 10 | `whatsapp-alerts.sql` | WhatsApp alerts (see `WHATSAPP-SETUP.md`) |
| 11 | `ratings.sql` | Course and freelancer ratings |
| 12 | `faq-update.sql` | Updated and new FAQ questions |
| 13 | `lms.sql` … `lms-phase3.sql`, `lms-starter-content.sql` | Online courses (see `LMS-SETUP.md`) |
| 14 | `estemgis.sql`, `memberships.sql`, `ops-plus.sql` | EstemGIS, one account with a role in each area, Operations Plus |
| 15 | `gis-ai.sql`, `gis-mydata.sql` | EstemGIS AI map maker limits, My data and community data |
| 16 | `estemgis-faqs.sql` | FAQ questions about the divisions, EstemGIS and the light/dark look |
| 17 | `lms-phase4.sql` | **Always last**, and again after re-running any other file |

The full, current list with explanations is in `docs/DEPLOYMENT.md`.

In **Authentication → Sign In / Providers**, keep **Allow new users to sign up** and **Email** on, and **Confirm email** off until you set up your own email sending (SMTP). In **Authentication → URL Configuration**, the Site URL is `https://estemsol.cc.cd/` and the redirect URL is `https://estemsol.cc.cd/**`.

---

## Part F: Owner and secondary admin

- **You (owner)** see every tab. Only you can see **People**, **Site Settings**, **Instructors** and **WhatsApp alerts**, approve freelancers, release payouts to freelancers, and close marketplace projects.
- **Secondary admins** (for example Alexander) can handle inquiries, registrations, the marketplace day to day, payment confirmations and reviews.
- **To add a secondary admin:** create their login in Supabase → Authentication → Users → **Add user** (tick *Auto Confirm*), with a password you share privately. Then go to **People → Add a secondary admin**.
- **People** lists every account with its last sign-in and sign-in history. From there you can deactivate, reactivate or delete an account.

---

## Part G: Training academy

- **Online Courses:** add, edit, hide or reorder courses and prices (Individual and Corporate).
- **Course Registrations:** new registrations arrive here. Click **Mark as paid** when the money arrives, add the class links, and issue the **certificate** once the instructor marks the student as completed.
- **Instructors:** approve instructor accounts and choose which courses each one teaches. Instructors set assignments, grade work and chat with their class at `teach.html`. Students see everything at `learn.html`.

---

## Part H: Freelancer marketplace

Open **Dashboard → Marketplace**.

1. **Freelancers → Waiting for review:** open the portfolio PDF, then **Approve** or **Reject** with a note. Only approved freelancers appear on the website. Use **Suspend** to hide one later.
2. **Job posts (Joboard):** close or delete posts that break the rules.
3. **Projects & requests → Needs you** shows what to act on:
   - **Client reported a payment:** check your Airtel Money, Mpamba or bank statement for the reference, then **Confirm & issue receipt**. The client gets a receipt (RCT-…), and the freelancer sees "Payment secured".
   - **Work approved:** pay the freelancer (their phone and WhatsApp are shown), then **Record payout** with the transaction reference. Owner only. Aim to pay within **7 working days**, as promised in the Terms.
   - **Problem reported:** the payout is on hold. Read the project messages and the review room, talk to both sides, then **Mark resolved**, or use **Refund or cancel this project…** (owner only). Send the refund yourself first; this only records it.
4. **If a client goes silent:** the Terms allow you to approve finished work for them after 14 days and a reminder. Open the **Review room (client view)** from the project and approve it there, typing your own name.

The marketplace currently charges no fee. If you introduce one, update the estemart part of the Terms (section 1, Fees) at least 30 days before.

---

## Part I: Ratings, WhatsApp, legal pages and FAQ

- **Ratings & reviews:** every course and freelancer review appears here. Hide only abusive reviews (insults, personal information, spam). Hidden reviews stop counting towards the ranking.
- **WhatsApp alerts** (owner only): set up once by following `WHATSAPP-SETUP.md`, then use the tab to switch alerts on or off, set your alert numbers, send a test and check the delivery log.
- **Legal pages** (Terms, Cancellation & Refunds, Privacy) use the built-in text unless you edit them in **Site Settings → Legal pages**. The **Terms of Service are in parts**: General terms that apply everywhere, and one part each for estemsol (projects), estemsol edu (courses), estemart (the marketplace) and EstemGIS (maps, data and tools). Each part has its own box; the Terms page shows each part on its own tab (`terms.html?d=edu`, `?d=market`, `?d=gis`, `?d=web`), and each division's footer links to its part. If you edited the old single Terms text, the editor shows it once so you can copy what you need into the right part, then remove it. Clear the **Last updated** box to show the date of the latest built-in version; when you change a policy, update that date. Have a Malawian lawyer review the texts before relying on them.
- **FAQ:** edit, hide or reorder questions in **Dashboard → FAQ**. `faq-update.sql` adds the questions about the academy, marketplace, ratings and WhatsApp; `estemgis-faqs.sql` adds the questions about the divisions, EstemGIS and the light/dark look.

---

## Part J: EstemGIS

- **Admin → EstemGIS** has three views. **Requests**: GIS project requests from the EstemGIS pages, with their status. **Community data**: layers people and organisations have made public; hide anything that breaks the EstemGIS terms (for example private individuals' details), and **Unhide** to restore it. **Source status**: whether each connected open-data service is responding.
- The AI map maker needs `GEMINI_API_KEY` in Supabase → Edge Functions → Secrets (never in the website code). Each person gets 10 AI maps a day, admins 50.
- Everything else about EstemGIS (data sources, exports, the explorer) is in `ESTEMGIS-SETUP.md`.

---

## Part K: Divisions, logos and the light/dark look

- Each division has its own logo and accent colour: estemsol #3BCBF2, estemsol edu #7C63D6, estemart #E5A323, EstemGIS #159B83. The rest of the design is shared. See section 22 of `ESTEMGIS-SETUP.md`.
- Everyone can choose **Light**, **Dark** or **System** in **Account settings → Look** (only there: not in menus or footers). Printed documents and map exports always stay light.

