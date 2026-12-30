// Supabase Edge Function: gis-ai
//
// The EstemGIS AI map maker. Someone describes the map they want; this
// function asks an AI to turn that into a MAP PLAN made only from the layers
// and basemaps EstemGIS really has (the list comes from Explorer). The plan
// is checked here again, so nothing outside that list can get through.
// Explorer then builds the map itself.
//
// Privacy: only the typed request (with email addresses and phone numbers
// removed) and the list of layer names are sent to the AI. No names, emails,
// accounts, client details or saved maps. The request text is not stored or
// logged; only a daily count per person is kept (supabase/gis-ai.sql).
//
// Secrets (Supabase → Edge Functions → Secrets). Never put these in the website:
//   GEMINI_API_KEY      Google AI Studio key (free tier)          ← used now
//   ANTHROPIC_API_KEY   Claude API key                            ← later
//   GROQ_API_KEY        Groq key (free tier, a backup)
//   AI_PROVIDER         optional: gemini | anthropic | groq (default: the first key present, in that order)
//   GEMINI_MODEL / ANTHROPIC_MODEL / GROQ_MODEL   optional model names
//
// Deploy with JWT verification off (the function checks the sign-in itself
// through the gis_ai_take database function):
//   npx supabase functions deploy gis-ai --no-verify-jwt

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const env = (k: string) => (Deno.env.get(k) || '').trim();
const SUPABASE_URL = env('SUPABASE_URL');
const ANON = env('SUPABASE_ANON_KEY');
const TIMEOUT_MS = 25_000;
const MAX_PROMPT = 400;
const MAX_LAYERS = 8;

interface CatalogueItem { id: string; title: string; category: string; nature?: string }
interface BasemapItem { id: string; label: string }
export interface MapPlan {
  title: string;
  place: string | null;
  basemap: string;
  layers: { id: string; why: string }[];
  explanation: string;
  unavailable: string[];
}

/** remove things that identify people before the text leaves our system */
export const redact = (s: string) =>
  s
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email removed]')
    .replace(/(?:\+?\d[\d\s().-]{6,}\d)/g, '[number removed]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_PROMPT);

const clean = (s: unknown, n: number) => String(s ?? '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);

// ---------- the database allowance, as the signed-in person ----------
const rpc = async (fn: string, auth: string) => {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: ANON, Authorization: auth, 'Content-Type': 'application/json' },
    body: '{}',
  });
  const body = await r.json().catch(() => null);
  return { ok: r.ok, body };
};

// ---------- what the AI is told ----------
const instructions = (cat: CatalogueItem[], bases: BasemapItem[]) => `You are the map assistant of EstemGIS, a geospatial service in Malawi.
A person describes a map. Reply with a map plan that uses ONLY the layers and basemaps listed below, by their exact id.

Rules:
- Never invent data, places, results or predictions. If the person asks for something none of the layers show (for example a forecast, a dataset that is not listed, or numbers we do not have), put it in "unavailable" in plain words and still make the most useful map you can from the list.
- Pick at most ${MAX_LAYERS} layers, most relevant first. Add an administrative boundary layer when it helps people find their way.
- "place" is the area to zoom to, as a place name in Malawi (district, town, traditional authority, lake...) or null for the whole country. Do not give coordinates.
- Layers marked "Model output" or "Derived in your browser" are screening aids, not validated hazard models; say so in the explanation when you use them.
- "why" is one short line saying what the layer shows for this request.
- "explanation" is 1–3 short sentences in plain language, in the same language as the request.
- "title" is a short map title.

Basemaps (id: name):
${bases.map((b) => `${b.id}: ${b.label}`).join('\n')}

Layers (id | name | category | kind of information):
${cat.map((c) => `${c.id} | ${c.title} | ${c.category} | ${c.nature || ''}`).join('\n')}`;

/** Gemini uses OpenAPI-style schemas (nullable), Claude standard JSON Schema */
const schema = (cat: CatalogueItem[], bases: BasemapItem[], style: 'openapi' | 'json' = 'openapi') => ({
  type: 'object',
  properties: {
    title: { type: 'string' },
    place: style === 'openapi' ? { type: 'string', nullable: true } : { type: ['string', 'null'] },
    basemap: { type: 'string', enum: bases.map((b) => b.id) },
    layers: {
      type: 'array',
      items: { type: 'object', properties: { id: { type: 'string', enum: cat.map((c) => c.id) }, why: { type: 'string' } }, required: ['id', 'why'] },
    },
    explanation: { type: 'string' },
    unavailable: { type: 'array', items: { type: 'string' } },
  },
  required: ['title', 'basemap', 'layers', 'explanation', 'unavailable'],
});

class Busy extends Error {}

const withTimeout = async (url: string, init: RequestInit) => {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: ctl.signal });
  } catch {
    throw new Busy('timeout');
  } finally {
    clearTimeout(t);
  }
};

// ---------- providers: each returns the plan as plain JSON ----------
/** Google's own reason for a refusal (never contains what was typed); keys are masked just in case */
const reasonOf = async (r: Response) => {
  const d = await r.json().catch(() => null);
  const m = String(d?.error?.message || d?.error?.status || '').replace(/AIza[\w-]{10,}/g, '[key]').replace(/\s+/g, ' ').trim();
  return m.slice(0, 220);
};

async function askGemini(prompt: string, cat: CatalogueItem[], bases: BasemapItem[]): Promise<unknown> {
  const base = env('GEMINI_API_BASE') || 'https://generativelanguage.googleapis.com';
  // several models: if one is overloaded, out of free allowance or retired, the next one is tried
  const models = Array.from(new Set([env('GEMINI_MODEL') || 'gemini-flash-latest', 'gemini-2.5-flash', 'gemini-flash-lite-latest']));
  const tried: string[] = [];
  let busy = true;
  for (const model of models) {
    let r: Response;
    try {
      r = await withTimeout(`${base}/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env('GEMINI_API_KEY') },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: instructions(cat, bases) }] },
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          // newer models "think" first and that counts towards the length, so leave plenty of room
          generationConfig: { temperature: 0.2, maxOutputTokens: 4096, responseMimeType: 'application/json', responseSchema: schema(cat, bases) },
        }),
      });
    } catch {
      tried.push(`${model}: no answer in time`);
      continue;
    }
    if (r.ok) {
      const d = await r.json();
      const text = d?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || '').join('') || '';
      try {
        return JSON.parse(text);
      } catch {
        tried.push(`${model}: answer not in the map format (${d?.candidates?.[0]?.finishReason || 'unknown'})`);
        busy = false;
        continue;
      }
    }
    const why = await reasonOf(r);
    tried.push(`${model}: ${r.status}${why ? ` ${why}` : ''}`);
    if (r.status === 404 || r.status === 429 || r.status >= 500) continue; // try the next model
    busy = false; // 400/401/403: a setup problem (key, project, region); another model will not help
    break;
  }
  const detail = `Gemini: ${tried.join(' | ')}`;
  throw busy ? new Busy(detail) : new Error(detail);
}

async function askAnthropic(prompt: string, cat: CatalogueItem[], bases: BasemapItem[]): Promise<unknown> {
  const r = await withTimeout(`${env('ANTHROPIC_API_BASE') || 'https://api.anthropic.com'}/v1/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': env('ANTHROPIC_API_KEY'), 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: env('ANTHROPIC_MODEL') || 'claude-haiku-5-5',
      max_tokens: 1200,
      temperature: 0.2,
      system: instructions(cat, bases),
      tools: [{ name: 'make_map', description: 'The map plan', input_schema: schema(cat, bases, 'json') }],
      tool_choice: { type: 'tool', name: 'make_map' },
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  if (r.status === 429 || r.status === 529 || r.status >= 500) throw new Busy(`anthropic ${r.status}`);
  if (!r.ok) throw new Error(`anthropic ${r.status}`);
  const d = await r.json();
  const use = (d?.content || []).find((c: { type: string }) => c.type === 'tool_use');
  return use?.input;
}

async function askGroq(prompt: string, cat: CatalogueItem[], bases: BasemapItem[]): Promise<unknown> {
  const r = await withTimeout(`${env('GROQ_API_BASE') || 'https://api.groq.com/openai'}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env('GROQ_API_KEY')}` },
    body: JSON.stringify({
      model: env('GROQ_MODEL') || 'llama-3.3-70b-versatile',
      temperature: 0.2,
      max_tokens: 1200,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: `${instructions(cat, bases)}\n\nReply with one JSON object only, with the keys: title, place, basemap, layers (array of {id, why}), explanation, unavailable (array of strings).` },
        { role: 'user', content: prompt },
      ],
    }),
  });
  if (r.status === 429 || r.status >= 500) throw new Busy(`groq ${r.status}`);
  if (!r.ok) throw new Error(`groq ${r.status}`);
  const d = await r.json();
  return JSON.parse(d?.choices?.[0]?.message?.content || '{}');
}

const PROVIDERS: Record<string, { key: string; ask: typeof askGemini }> = {
  gemini: { key: 'GEMINI_API_KEY', ask: askGemini },
  anthropic: { key: 'ANTHROPIC_API_KEY', ask: askAnthropic },
  groq: { key: 'GROQ_API_KEY', ask: askGroq },
};
const pickProvider = () => {
  const want = env('AI_PROVIDER').toLowerCase();
  if (want && PROVIDERS[want] && env(PROVIDERS[want].key)) return want;
  return Object.keys(PROVIDERS).find((p) => env(PROVIDERS[p].key)) || null;
};

/** keep only what is on the lists, in the right shape */
export const checkPlan = (raw: unknown, cat: CatalogueItem[], bases: BasemapItem[]): MapPlan => {
  const p = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const ids = new Set(cat.map((c) => c.id));
  const seen = new Set<string>();
  const layers = (Array.isArray(p.layers) ? p.layers : [])
    .map((l) => (typeof l === 'string' ? { id: l, why: '' } : (l as { id?: unknown; why?: unknown })))
    .filter((l) => typeof l?.id === 'string' && ids.has(l.id as string) && !seen.has(l.id as string) && seen.add(l.id as string))
    .slice(0, MAX_LAYERS)
    .map((l) => ({ id: l.id as string, why: clean(l.why, 160) }));
  const basemap = bases.some((b) => b.id === p.basemap) ? (p.basemap as string) : bases[0]?.id || 'osm';
  const place = clean(p.place, 80);
  return {
    title: clean(p.title, 90) || 'Map',
    place: place && !/^(null|none|malawi)$/i.test(place) ? place : null,
    basemap,
    layers,
    explanation: clean(p.explanation, 500),
    unavailable: (Array.isArray(p.unavailable) ? p.unavailable : []).map((u) => clean(u, 160)).filter(Boolean).slice(0, 5),
  };
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'Use POST.' });

  const auth = req.headers.get('Authorization') || '';
  let body: { prompt?: unknown; catalogue?: unknown; basemaps?: unknown };
  try {
    body = await req.json();
  } catch {
    return json(400, { error: 'Send JSON.' });
  }
  const prompt = redact(String(body.prompt ?? ''));
  if (prompt.length < 3) return json(400, { error: 'Describe the map you want, for example "health facilities and roads in Zomba".' });
  const cat = (Array.isArray(body.catalogue) ? body.catalogue : [])
    .filter((c): c is CatalogueItem => !!c && typeof c.id === 'string' && typeof c.title === 'string')
    .slice(0, 160)
    .map((c) => ({ id: clean(c.id, 120), title: clean(c.title, 120), category: clean(c.category, 40), nature: clean(c.nature, 40) }));
  const bases = (Array.isArray(body.basemaps) ? body.basemaps : [])
    .filter((b): b is BasemapItem => !!b && typeof b.id === 'string')
    .slice(0, 12)
    .map((b) => ({ id: clean(b.id, 40), label: clean(b.label, 80) }));
  if (!cat.length || !bases.length) return json(400, { error: 'The layer list is missing.' });

  const provider = pickProvider();
  if (!provider) return json(503, { error: 'The AI map maker is not switched on yet.', fallback: true });

  // one from today's allowance (this also checks the person is signed in)
  const take = await rpc('gis_ai_take', auth);
  if (!take.ok) return json(401, { error: 'Sign in to use the AI map maker.' });
  if (!take.body?.allowed) return json(429, { error: `You have used today's ${take.body?.limit ?? ''} AI maps. You can still build maps by hand, and the AI is back tomorrow.`, remaining: 0, limit: take.body?.limit });

  try {
    const raw = await PROVIDERS[provider].ask(prompt, cat, bases);
    const plan = checkPlan(raw, cat, bases);
    if (!plan.layers.length && !plan.unavailable.length) throw new Error('empty plan');
    return json(200, { plan, provider, remaining: take.body.remaining, limit: take.body.limit });
  } catch (e) {
    await rpc('gis_ai_refund', auth); // it did not work, so it does not count
    // the request text is deliberately not logged
    const detail = e instanceof Error ? e.message.slice(0, 900) : 'error';
    console.error('gis-ai', provider, detail);
    return json(503, {
      error: e instanceof Busy ? 'The AI assistant is busy right now (its free allowance may be used up for the moment).' : 'The AI assistant could not make that map.',
      fallback: true,
      // admins (50 a day) see Google's reason, to help fix the setup; it never contains what was typed
      ...(take.body?.limit >= 50 ? { detail } : {}),
    });
  }
});
