# WhatsApp alerts: setup

Automatic WhatsApp messages for the marketplace go to you, and to clients and freelancers who turn on "WhatsApp updates" in My marketplace. They're sent through Meta's **WhatsApp Cloud API** by the Supabase Edge Function `whatsapp-notify`.

Nothing is sent until you switch alerts on in the dashboard (step 8), so you can do these steps at your own pace.

---

## 1. Run the SQL

Supabase → **SQL Editor** → paste and run `supabase/whatsapp-alerts.sql`.

Then go to **Database → Extensions** and make sure **pg_net** is on. The SQL tries to switch it on itself.

## 2. Get a WhatsApp Business number in Meta

You need a phone number that is **not** registered on the WhatsApp or WhatsApp Business app. Use a new SIM, or delete WhatsApp from that number first. It must be able to receive an SMS or call for the code.

1. Go to **developers.facebook.com → My Apps**. Open the app you use for Facebook posting, or create a new app with the type **Business**.
2. **Add product → WhatsApp → Set up**, and connect it to your **estemsol** business portfolio.
3. Under **WhatsApp → API Setup → Add phone number**, enter the display name **estemsol** and verify the number.
4. In **WhatsApp Manager → Payment settings**, add a payment method. Meta charges per message.
5. Optional but recommended: **Business settings → Security Centre → Start verification**. Verification raises how many people you can message per day.

Until the number is added and approved, Meta only lets you message the few numbers you add as test recipients on the API Setup page.

## 3. Make a permanent access token

1. Go to **business.facebook.com → Settings → Users → System users → Add**, with the role **Admin**.
2. Click **Assign assets**. Give it your app and your WhatsApp account, with full control.
3. Click **Generate new token**, choose your app, set expiry to **Never**, and tick **whatsapp_business_messaging** and **whatsapp_business_management**.
4. Copy the token. It's shown once only. Keep it private and **never** put it in the website code.

Also copy the **Phone number ID** from WhatsApp → API Setup. It's a long number and is **not** your phone number.

## 4. Create the message templates

Go to **WhatsApp Manager → Message templates → Create template**. Create each template below with:
- **Category:** Utility
- **Language:** English
- **Name:** exactly as written
- **Body:** exactly the text shown

The dashboard (**WhatsApp alerts → Messages**) has a **Copy text** button for each body. Meta asks for sample values; you can use the ones given here.

| Name | Sample values |
|---|---|
| owner_freelancer_pending | Grace Banda · Graphics Designing |
| owner_payment_reported | John Phiri · 200,000 · Bakery logo · AM-55821 |
| owner_issue_reported | Bakery logo · client · The sign file is missing |
| owner_payout_due | John Phiri · Bakery logo · 200,000 · Grace Banda |
| client_quote_received | John · Grace Banda · 200,000 · Bakery logo |
| client_payment_confirmed | John · 200,000 · Bakery logo · RCT-2026-012 |
| client_previews_ready | John · Bakery logo |
| client_project_complete | John · Bakery logo |
| freelancer_profile_approved | Grace |
| freelancer_new_request | Grace · John Phiri · Bakery logo |
| freelancer_quote_accepted | Grace · 200,000 · Bakery logo |
| freelancer_payment_secured | Grace · Bakery logo · 200,000 |
| freelancer_changes_requested | Grace · Bakery logo · Make the bread rounder |
| freelancer_work_approved | Grace · Bakery logo · 200,000 |
| freelancer_paid | Grace · 200,000 · Bakery logo · PAY-778 |

Approval usually takes minutes to a day. If Meta rejects one or files it as Marketing, edit the wording slightly and resubmit. **Change the text in the dashboard to match**, or the message will fail. While a template is waiting, switch it **Off** in the dashboard.

## 5. Deploy the Edge Function

**Supabase Dashboard:**
1. Go to **Edge Functions → Deploy a new function → Via editor**.
2. Name it **whatsapp-notify**, paste the contents of `supabase/functions/whatsapp-notify/index.ts`, and click **Deploy**.
3. Open the function's **Settings** and switch **Verify JWT** **off**. The database calls it with its own secret instead.

**Or with the CLI:**
```
supabase functions deploy whatsapp-notify --no-verify-jwt --project-ref lakxagvycgbnuyljhdys
```

## 6. Add the secrets

Supabase → **Edge Functions → Secrets** → add:

| Name | Value |
|---|---|
| WHATSAPP_TOKEN | the permanent token from step 3 |
| WHATSAPP_PHONE_NUMBER_ID | the Phone number ID from step 3 |
| NOTIFY_SECRET | dashboard → **WhatsApp alerts** → **Copy secret** |

Names go in the code; values go only in Secrets.

## 7. Send a test

Dashboard → **WhatsApp alerts** → **Send a test message** to your own number. This uses Meta's ready-made *hello_world* template, so it works before your own templates are approved. The **Delivery log** shows **sent**, or **failed** with the reason.

## 8. Switch on

Enter **your alert numbers** (yours and Alexander's, separated by commas), save, then click **Switch on**.

---

## If something fails

The **Delivery log** gives the reason in plain words, and **Send again** retries a message.

| Message in the log | What to do |
|---|---|
| Template not found or not approved yet | The template's name or language doesn't match Meta, or it isn't approved yet. |
| Meta is still in test mode | Add that number as a test recipient in API Setup, or finish step 2. |
| Access token has expired or is wrong | Make a new permanent token (step 3) and update WHATSAPP_TOKEN. |
| …not set in Supabase → Edge Functions → Secrets | Add the missing secret (step 6). |
| Messages stay **queued** | The function isn't reachable. Check it's deployed with Verify JWT off, that NOTIFY_SECRET matches the dashboard, and that pg_net is on. |
