// Supabase Edge Function: whatsapp-notify
// Sends the queued WhatsApp alerts (public.wa_outbox) through the WhatsApp Cloud API.
//
// It is called by the database (pg_net) each time alerts are queued, with the
// x-notify-secret header. Deploy it with "Verify JWT" switched OFF.
//
// Secrets needed (Supabase → Edge Functions → Secrets):
//   WHATSAPP_TOKEN            permanent access token (System User token from Meta Business)
//   WHATSAPP_PHONE_NUMBER_ID  the Phone number ID shown in WhatsApp → API Setup (not the phone number)
//   NOTIFY_SECRET             the secret shown in the dashboard → WhatsApp alerts
// Optional:
//   WHATSAPP_GRAPH_VERSION    e.g. v24.0
//
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically.

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

// Finds a secret even if its name was typed with extra spaces or lowercase letters
const norm = (k: string) => k.trim().toUpperCase().replace(/[\s-]+/g, '_');
const findSecret = (...names: string[]): string | undefined => {
  const wanted = names.map(norm);
  for (const [k, v] of Object.entries(Deno.env.toObject())) {
    if (wanted.includes(norm(k)) && v && v.trim()) return v.trim().replace(/^["']|["']$/g, '');
  }
  return undefined;
};

interface Job {
  id: string;
  to: string;
  template: string;
  lang: string;
  params: string[];
}

// Plain-English reasons for the errors Meta returns most often
const explain = (code: number | undefined, msg: string): string => {
  switch (code) {
    case 132001:
      return `Template not found or not approved yet in Meta (or its language is not "en"). ${msg}`;
    case 132000:
      return `The number of values does not match the template in Meta. ${msg}`;
    case 131026:
      return `This number cannot receive WhatsApp messages (not on WhatsApp, or an old app version). ${msg}`;
    case 131030:
      return `Meta is still in test mode: add this number to the allowed recipients in WhatsApp → API Setup, or finish business verification. ${msg}`;
    case 190:
      return `The WhatsApp access token has expired or is wrong. Create a permanent System User token and update WHATSAPP_TOKEN. ${msg}`;
    case 131031:
      return `The WhatsApp Business account is locked or restricted. Check Meta Business Suite. ${msg}`;
    case 130429:
    case 131048:
    case 131056:
      return `Sending too fast; it will need to be sent again. ${msg}`;
    default:
      return msg;
  }
};

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const rpc = async (fn: string, args: Record<string, unknown>) => {
    const r = await fetch(`${url}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey: service, Authorization: `Bearer ${service}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    });
    const text = await r.text();
    if (!r.ok) throw new Error(`${fn}: ${text}`);
    return text ? JSON.parse(text) : null;
  };

  // 1. Only the database (or someone holding the same secret) may call this
  const given = req.headers.get('x-notify-secret') ?? '';
  const envSecret = findSecret('NOTIFY_SECRET', 'WHATSAPP_NOTIFY_SECRET');
  let allowed = false;
  try {
    allowed = given.length > 0 && (given === envSecret || (await rpc('wa_check_secret', { p_secret: given })) === true);
  } catch (e) {
    return json({ error: `Could not check the secret: ${(e as Error).message}` }, 500);
  }
  if (!allowed) return json({ error: 'Not allowed' }, 401);

  const TOKEN = findSecret('WHATSAPP_TOKEN', 'WHATSAPP_ACCESS_TOKEN', 'WA_TOKEN');
  const PHONE_ID = findSecret('WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_PHONE_ID', 'WA_PHONE_NUMBER_ID');
  const VERSION = findSecret('WHATSAPP_GRAPH_VERSION') || 'v24.0';
  const GRAPH = (findSecret('WHATSAPP_GRAPH_BASE') || 'https://graph.facebook.com').replace(/\/$/, '');

  let sent = 0;
  let failed = 0;
  // 2. Up to 3 rounds of 20 messages per call
  for (let round = 0; round < 3; round++) {
    const jobs = ((await rpc('wa_claim', { p_limit: 20 })) || []) as Job[];
    if (!jobs.length) break;

    for (const job of jobs) {
      if (!TOKEN || !PHONE_ID) {
        const missing = [!TOKEN && 'WHATSAPP_TOKEN', !PHONE_ID && 'WHATSAPP_PHONE_NUMBER_ID'].filter(Boolean).join(' and ');
        await rpc('wa_mark', { p_id: job.id, p_ok: false, p_error: `${missing} not set in Supabase → Edge Functions → Secrets.` });
        failed++;
        continue;
      }
      const template: Record<string, unknown> = { name: job.template, language: { code: job.lang || 'en' } };
      if (job.params?.length) {
        template.components = [{ type: 'body', parameters: job.params.map((t) => ({ type: 'text', text: t })) }];
      }
      try {
        const r = await fetch(`${GRAPH}/${VERSION}/${PHONE_ID}/messages`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to: job.to, type: 'template', template }),
        });
        const data = await r.json().catch(() => ({}));
        const id = data?.messages?.[0]?.id as string | undefined;
        if (r.ok && id) {
          await rpc('wa_mark', { p_id: job.id, p_ok: true, p_message_id: id });
          sent++;
        } else {
          const err = data?.error || {};
          const detail = [err.message, err.error_data?.details].filter(Boolean).join(' — ') || `HTTP ${r.status}`;
          await rpc('wa_mark', { p_id: job.id, p_ok: false, p_error: `${explain(err.code, detail)}${err.code ? ` (code ${err.code})` : ''}` });
          failed++;
        }
      } catch (e) {
        await rpc('wa_mark', { p_id: job.id, p_ok: false, p_error: `Could not reach WhatsApp: ${(e as Error).message}` });
        failed++;
      }
    }
  }
  return json({ sent, failed });
});
