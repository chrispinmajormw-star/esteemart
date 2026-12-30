import React, { useEffect, useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { LAYERS } from '../data/layers';
import { BASEMAPS } from './engine';
import { supabase } from '../../lib/supabase';
import { btnPrimary, Msg } from './ui';

// =====================================================================
// "Describe your map": the AI map maker. What the person types goes to
// our gis-ai function (emails and phone numbers are removed there) with
// the list of EstemGIS layers; it returns a map PLAN built only from that
// list, which Explorer then draws. When the AI is not available (not
// signed in, busy, over its free allowance) a simple word matcher here
// makes the same kind of plan, and says so.
// =====================================================================

export interface MapPlan {
  title: string;
  place: string | null;
  basemap: string;
  layers: { id: string; why: string }[];
  explanation: string;
  unavailable: string[];
}
export interface PlanResult { plan: MapPlan; by: 'ai' | 'words'; provider?: string; note?: string; detail?: string }

const FN_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, '') + '/functions/v1/gis-ai';
const ANON = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** what the AI may choose from: the curated EstemGIS layers and basemaps (names only, no personal data) */
export const catalogue = () => LAYERS.map((l) => ({ id: l.id, title: l.title, category: l.category, nature: l.nature }));
export const basemaps = () => BASEMAPS.map((b) => ({ id: b.id, label: b.label }));

// ---------- the backup: matching words to layers ----------
const WORDS: [RegExp, string, string][] = [
  [/\b(health|hospitals?|clinics?|dispensar(y|ies)|health cent(re|er)s?)\b/i, 'osm-health', 'Health facilities from OpenStreetMap'],
  [/\b(schools?|education|primary|secondary)\b/i, 'osm-schools', 'Schools from OpenStreetMap'],
  [/\b(roads?|streets?|access|transport|routes?)\b/i, 'osm-roads', 'Roads from OpenStreetMap'],
  [/\b(buildings?|houses?|settlements?|structures?)\b/i, 'osm-buildings', 'Buildings from OpenStreetMap'],
  [/\b(rivers?|streams?|drainage)\b/i, 'mwi-rivers', 'Rivers'],
  [/\b(lakes?|lake malawi|lake chilwa|water bod(y|ies))\b/i, 'mwi-lakes', 'Lakes'],
  [/\b(flood(s|ing|ed)?|surface water|inundation|wetlands?)\b/i, 'gsw-occurrence', 'Where surface water has been observed (1984–2021)'],
  [/\b(low[- ]?lying|lowland|low land)\b/i, 'terrain-lowland', 'Low-lying land (screening only, not a flood model)'],
  [/\b(land ?cover|forests?|cropland|crops?|vegetation cover|built[- ]up)\b/i, 'worldcover-2021', 'Land cover (ESA WorldCover 2021)'],
  [/\b(ndvi|greenness|vegetation (index|health|condition)|drought)\b/i, 'gibs-ndvi', 'Vegetation condition (NASA NDVI)'],
  [/\b(elevation|terrain|heights?|hills?|mountains?|slopes?|topograph(y|ic))\b/i, 'terrain-elevation', 'Elevation'],
  [/\b(traditional authorit(y|ies)|\bta\b|tas)\b/i, 'mwi-adm3', 'Traditional Authority boundaries'],
  [/\b(districts?|boundar(y|ies)|admin(istrative)?)\b/i, 'mwi-adm2', 'District boundaries'],
  [/\b(regions?)\b/i, 'mwi-adm1', 'Region boundaries'],
  [/\b(towns?|cit(y|ies)|trading cent(re|er)s?)\b/i, 'mwi-towns', 'Towns'],
];

export const planFromWords = (text: string, place: string | null): MapPlan => {
  const ids = new Set(LAYERS.map((l) => l.id));
  const layers = WORDS.filter(([re, id]) => re.test(text) && ids.has(id)).map(([, id, why]) => ({ id, why }));
  if (!layers.some((l) => l.id.startsWith('mwi-adm'))) layers.push({ id: place ? 'mwi-adm3' : 'mwi-adm2', why: 'Boundaries to find your way' });
  const basemap = /\b(satellite|imagery|aerial|photo)\b/i.test(text) ? 'imagery' : /\b(terrain|elevation|hills?|mountains?)\b/i.test(text) ? 'topo' : /\bhumanitarian\b/i.test(text) ? 'hot' : 'light';
  return {
    title: place ? `Map of ${place}` : 'Map of Malawi',
    place,
    basemap: BASEMAPS.some((b) => b.id === basemap) ? basemap : 'light',
    layers: layers.slice(0, 8),
    explanation: layers.length > 1 ? 'Made by matching the words you typed to EstemGIS layers.' : 'No layer names were recognised in your words, so this shows boundaries only. Try naming what you want to see, such as roads, schools, rivers or land cover.',
    unavailable: [],
  };
};

/** the first Malawi place named in the text (district, town or traditional authority), using our own place list */
export const findPlaceIn = async (text: string, local: (q: string, limit?: number) => Promise<{ name: string; kind: string }[]>) => {
  const words = text.replace(/[^\p{L}\s'-]/gu, ' ').split(/\s+/).filter(Boolean);
  const STOP = /^(show|map|me|the|of|in|and|with|around|near|for|a|an|all|from|to|at|on|where|which|what|areas?|district|city|town)$/i;
  for (let n = 3; n >= 1; n--) {
    for (let i = 0; i + n <= words.length; i++) {
      const phrase = words.slice(i, i + n);
      if (phrase.every((w) => STOP.test(w)) || phrase.join(' ').length < 4) continue;
      const hits = await local(phrase.join(' '), 3);
      const exact = hits.find((h) => h.name.toLowerCase() === phrase.join(' ').toLowerCase());
      if (exact) return exact.name;
    }
  }
  return null;
};

// ---------- asking our gis-ai function ----------
type Ask = { ok: true; plan: MapPlan; provider: string; remaining?: number; limit?: number } | { ok: false; fallback: boolean; message: string; remaining?: number; detail?: string };

const askAi = async (prompt: string): Promise<Ask> => {
  if (!supabase || !ANON) return { ok: false, fallback: true, message: 'The AI map maker is not set up on this site.' };
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return { ok: false, fallback: true, message: 'Sign in to use the AI. Your words were matched to layers instead.' };
  let r: Response;
  try {
    const ctl = new AbortController();
    const t = window.setTimeout(() => ctl.abort(), 35_000);
    r = await fetch(FN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: ANON, Authorization: `Bearer ${token}` },
      body: JSON.stringify({ prompt, catalogue: catalogue(), basemaps: basemaps() }),
      signal: ctl.signal,
    });
    window.clearTimeout(t);
  } catch {
    return { ok: false, fallback: true, message: 'The AI could not be reached, so your words were matched to layers instead.' };
  }
  const b = await r.json().catch(() => ({}));
  if (r.ok && b.plan) return { ok: true, plan: b.plan, provider: b.provider, remaining: b.remaining, limit: b.limit };
  if (r.status === 429) return { ok: false, fallback: true, message: b.error || 'You have used today’s AI maps.', remaining: 0 };
  if (r.status === 400) return { ok: false, fallback: false, message: b.error || 'Describe the map you want.' };
  return { ok: false, fallback: true, message: `${b.error || 'The AI assistant is not available right now.'} Your words were matched to layers instead.`, detail: typeof b.detail === 'string' ? b.detail : undefined };
};

// ---------- the panel ----------
const EXAMPLES = [
  'Health facilities and roads in Zomba',
  'Where flooding has been seen in Chikwawa and Nsanje',
  'Land cover around Lake Chilwa',
  'Schools and roads in Lilongwe',
  'Terrain and rivers around Blantyre',
];

export const AiMapPanel: React.FC<{
  signedIn: boolean;
  onPlan: (r: PlanResult) => Promise<void>;
  findPlace: (text: string) => Promise<string | null>;
}> = ({ signedIn, onPlan, findPlace }) => {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ m: string; tone: 'info' | 'error' } | null>(null);
  const [left, setLeft] = useState<{ remaining: number; limit: number } | null>(null);

  useEffect(() => {
    if (!signedIn || !supabase) return;
    supabase.rpc('gis_ai_status').then(({ data }) => data && setLeft({ remaining: data.remaining, limit: data.limit }), () => undefined);
  }, [signedIn]);

  const make = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const t = text.trim();
    if (t.length < 3) return setMsg({ m: 'Describe the map you want, for example “health facilities and roads in Zomba”.', tone: 'error' });
    setBusy(true);
    setMsg(null);
    try {
      const a = await askAi(t);
      if (a.ok) {
        if (a.remaining !== undefined && a.limit !== undefined) setLeft({ remaining: a.remaining, limit: a.limit });
        await onPlan({ plan: a.plan, by: 'ai', provider: a.provider });
      } else if (a.fallback) {
        if (a.remaining === 0 && left) setLeft({ ...left, remaining: 0 });
        const place = await findPlace(t);
        await onPlan({ plan: planFromWords(t, place), by: 'words', note: a.message, detail: a.detail });
      } else setMsg({ m: a.message, tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-4 space-y-3">
      <div>
        <h2 className="flex items-center gap-1.5 text-[14px] font-bold text-[#071C41]"><Sparkles className="w-4 h-4 text-[#0690CF]" /> Describe your map</h2>
        <p className="mt-1 text-[12.5px] leading-relaxed text-[#5A6B85]">Say what you want to see and where. EstemGIS builds the map from its own layers, and tells you what it does not have.</p>
      </div>
      <form onSubmit={make} className="space-y-2">
        <label htmlFor="ai-text" className="sr-only">Describe your map</label>
        <textarea
          id="ai-text"
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) make(); }}
          maxLength={400}
          placeholder="e.g. Health facilities and roads in Zomba"
          className="w-full border border-[#C9D8EA] bg-white px-3 py-2 text-[13.5px] focus:outline-none focus:border-[#0690CF]"
        />
        <button type="submit" className={`${btnPrimary} w-full justify-center`} disabled={busy}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} {busy ? 'Making your map…' : 'Make the map'}
        </button>
      </form>
      {msg && <Msg tone={msg.tone}>{msg.m}</Msg>}
      <p className="text-[11.5px] text-[#5A6B85]">
        {signedIn
          ? left ? `${left.remaining} of ${left.limit} AI maps left today.` : 'Signed in: the AI is available.'
          : <>Not signed in: your words are matched to layers without AI. <a href="/account.html?side=gis" className="font-semibold text-[#0577AD] underline">Sign in</a> to use the AI.</>}
      </p>
      <div>
        <p className="text-[12px] font-semibold text-[#071C41] mb-1.5">Try one of these</p>
        <ul className="space-y-1">
          {EXAMPLES.map((x) => (
            <li key={x}>
              <button type="button" onClick={() => setText(x)} className="w-full text-left text-[12.5px] px-2.5 py-1.5 bg-white border border-[#D6E4F3] hover:border-[#0690CF]">{x}</button>
            </li>
          ))}
        </ul>
      </div>
      <p className="text-[11px] leading-relaxed text-[#7A8AA3] border-t border-[#E3EBF5] pt-3">
        Only what you type is sent to the AI (Google Gemini), with email addresses and phone numbers removed; nothing about your account. Please don’t type personal details. The AI can only choose EstemGIS layers, and each layer keeps its source, date and limitations.
      </p>
    </div>
  );
};
