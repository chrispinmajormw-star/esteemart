# Esteemart Graphics: Dashboard & Facebook Setup

## How to open your dashboard

| Where | Address |
|---|---|
| Live website | https://chrispinmajormw-star.github.io/esteemart/admin.html |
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
   - Site URL: `https://chrispinmajormw-star.github.io/esteemart/`
   - Redirect URLs, add: `https://chrispinmajormw-star.github.io/esteemart/admin.html` and `http://localhost:5173/admin.html`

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

Facebook only allows apps to post to a **Page**, not a personal profile. You must be an admin of the Esteemart Graphics Page.

### 1. Create a Facebook app (free)
1. Go to https://developers.facebook.com and log in with your Facebook account. Click **My Apps → Create App**.
2. Name it `Esteemart Website`. For the use case, choose **Manage everything on your Page** (or *Other → Business* if that option isn't shown).
3. Leave the app in **Development mode**. As the app's admin, you can post to your own Page without App Review.

### 2. Get a Page token that doesn't expire
1. Open **Tools → Graph API Explorer**: https://developers.facebook.com/tools/explorer
2. Select your app at the top right. Under **Permissions**, add `pages_show_list`, `pages_read_engagement` and `pages_manage_posts`.
3. Click **Generate Access Token**, approve, and select the **Esteemart Graphics** Page.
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
