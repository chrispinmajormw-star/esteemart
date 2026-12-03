// Supabase Edge Function: facebook-post
// Publishes a row from the "posts" table to your Facebook Page.
//
// Secrets needed (set once with the Supabase CLI):
//   supabase secrets set FB_PAGE_ID=1234567890 FB_PAGE_ACCESS_TOKEN=EAAG...
// Optional:
//   supabase secrets set FB_GRAPH_VERSION=v24.0
//
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided automatically.

import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);

  const PAGE_ID = Deno.env.get('FB_PAGE_ID');
  const PAGE_TOKEN = Deno.env.get('FB_PAGE_ACCESS_TOKEN');
  const VERSION = Deno.env.get('FB_GRAPH_VERSION') || 'v24.0';
  if (!PAGE_ID || !PAGE_TOKEN) {
    return json({ error: 'Facebook is not set up yet: FB_PAGE_ID / FB_PAGE_ACCESS_TOKEN secrets are missing.' }, 500);
  }

  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  // 1. Who is calling? Must be a signed-in admin.
  const authHeader = req.headers.get('Authorization') ?? '';
  const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData.user) return json({ error: 'Please sign in again.' }, 401);

  const admin = createClient(url, service);
  const { data: isAdmin } = await admin.from('admins').select('user_id').eq('user_id', userData.user.id).maybeSingle();
  if (!isAdmin) return json({ error: 'Only admins can post to Facebook.' }, 403);

  // 2. Load the post
  let postId: string | undefined;
  try {
    postId = (await req.json())?.post_id;
  } catch {
    /* empty body */
  }
  if (!postId) return json({ error: 'post_id is required' }, 400);

  const { data: post, error: postErr } = await admin.from('posts').select('*').eq('id', postId).single();
  if (postErr || !post) return json({ error: 'Post not found' }, 404);
  if (post.facebook_post_id) return json({ facebook_post_id: post.facebook_post_id, already: true });

  // 3. Build the Facebook message
  const parts = [post.title, post.body].filter((p: string) => p && p.trim());
  let message = parts.join('\n\n');
  if (post.link_url && post.image_url) message += `\n\n${post.link_url}`;

  const graph = `https://graph.facebook.com/${VERSION}/${PAGE_ID}`;
  const form = new URLSearchParams({ access_token: PAGE_TOKEN });
  let endpoint: string;
  if (post.image_url) {
    endpoint = `${graph}/photos`; // photo post with caption
    form.set('url', post.image_url);
    form.set('caption', message);
    form.set('published', 'true');
  } else {
    endpoint = `${graph}/feed`; // text (and link) post
    form.set('message', message);
    if (post.link_url) form.set('link', post.link_url);
  }

  const fbRes = await fetch(endpoint, { method: 'POST', body: form });
  const fb = await fbRes.json();
  if (!fbRes.ok || fb.error) {
    const m = fb?.error?.message ?? `Facebook returned ${fbRes.status}`;
    return json({ error: m }, 502);
  }

  const fbPostId: string = fb.post_id ?? fb.id;

  // 4. Remember it, so the website can link to the Facebook post
  await admin
    .from('posts')
    .update({ facebook_post_id: fbPostId, facebook_posted_at: new Date().toISOString() })
    .eq('id', postId);

  return json({ facebook_post_id: fbPostId });
});
