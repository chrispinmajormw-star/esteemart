// Supabase Edge Function: review-download
// Gives a client a short-lived download link for a final file — only when
// the database says downloads are unlocked (work approved + payment confirmed,
// or released by the admin). All checks happen in review_file_for_download().
//
// Deploy with JWT verification OFF (clients are not logged in):
//   Dashboard: Edge Functions → review-download → Details → turn off "Verify JWT"
//   CLI:       npx supabase functions deploy review-download --no-verify-jwt

import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const MESSAGES: Record<string, string> = {
  REVIEW_NOT_FOUND: 'This review link is not valid.',
  REVIEW_CLOSED: 'This review has been closed.',
  REVIEW_EXPIRED: 'This review link has expired.',
  REVIEW_PIN: 'Please enter your PIN again.',
  FILE_NOT_FOUND: 'File not found.',
  DOWNLOAD_NOT_APPROVED: 'Downloads open after you approve the work.',
  DOWNLOAD_NOT_PAID: 'Downloads open once payment is confirmed.',
  DOWNLOAD_LOCKED: 'Downloads are not available yet. Please contact us.',
};

// Service key: legacy SUPABASE_SERVICE_ROLE_KEY, or the newer SUPABASE_SECRET_KEYS
function serviceKey(): string {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) return legacy;
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
    const first = Object.values(keys)[0];
    if (typeof first === 'string') return first;
  } catch {
    /* ignore */
  }
  throw new Error('No service key available');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);

  let body: { token?: string; pin?: string; file_id?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Bad request' }, 400);
  }
  const { token, pin = '', file_id } = body;
  if (!token || !file_id || !/^[0-9a-f-]{36}$/i.test(file_id)) return json({ error: 'Bad request' }, 400);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey(), {
    auth: { persistSession: false },
  });

  // 1. Is this client allowed? (checks link, PIN, approval, payment; counts the download)
  const { data, error } = await admin.rpc('review_file_for_download', {
    p_token: token,
    p_pin: pin,
    p_file: file_id,
  });
  if (error || !data) {
    const code = Object.keys(MESSAGES).find((k) => error?.message?.includes(k));
    return json({ error: code ? MESSAGES[code] : 'Download not available.' }, 403);
  }

  // 2. Short-lived signed link (5 minutes), saved under the original file name
  const { data: signed, error: signErr } = await admin.storage
    .from('deliverables')
    .createSignedUrl(data.path as string, 300, { download: data.name as string });
  if (signErr || !signed) return json({ error: 'Could not prepare the download. Please try again.' }, 500);

  return json({ url: signed.signedUrl, name: data.name });
});
