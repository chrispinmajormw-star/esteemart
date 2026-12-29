// Supabase Edge Function: gis-proxy
//
// Many public geospatial services (MASDAP's GeoNode, HDX, Copernicus STAC,
// NASA CMR, World Bank, Overpass) either send no CORS headers or block
// browser requests, so EstemGIS cannot read their metadata directly. This
// function forwards a request ONLY to an allowlist of documented public
// hosts. It is not an open proxy, adds no credentials, never bypasses
// sign-ins or paywalls, and caps size, time and rate.
//
// Keep ALLOWED in step with PROXY_HOSTS in src/estemgis/lib/net.ts.
//
// Deploy with JWT verification OFF (visitors are not signed in; the anon
// key is still sent and checked by Supabase's gateway as the apikey header):
//   npx supabase functions deploy gis-proxy --no-verify-jwt
//   (Dashboard: Edge Functions → gis-proxy → Details → turn off "Verify JWT")

const ALLOWED = new Set([
  'masdap.gov.mw',
  'www.masdap.gov.mw',
  'data.humdata.org',
  'stac.dataspace.copernicus.eu',
  'services.terrascope.be',
  'gibs.earthdata.nasa.gov',
  'cmr.earthdata.nasa.gov',
  'api.worldbank.org',
  'overpass-api.de',
]);

const MAX_BYTES = 15 * 1024 * 1024; // 15 MB
const TIMEOUT_MS = 30_000;
const PER_MINUTE = 90; // requests per visitor IP per minute (per function instance)

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Expose-Headers': 'x-proxy-status, x-proxy-cache',
};
const fail = (status: number, message: string) =>
  new Response(JSON.stringify({ error: message }), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const hits = new Map<string, { n: number; at: number }>();
function limited(ip: string) {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.at > 60_000) {
    hits.set(ip, { n: 1, at: now });
    if (hits.size > 5000) hits.clear();
    return false;
  }
  h.n++;
  return h.n > PER_MINUTE;
}

// small in-memory cache for GET metadata (an instance lives for minutes)
const cache = new Map<string, { at: number; body: Uint8Array; type: string; status: number }>();
const CACHE_MS = 10 * 60_000;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'GET' && req.method !== 'POST') return fail(405, 'Only GET and POST are supported.');

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
  if (limited(ip)) return fail(429, 'Too many requests. Please wait a minute.');

  const target = new URL(req.url).searchParams.get('url') || '';
  let url: URL;
  try {
    url = new URL(target);
  } catch {
    return fail(400, 'Missing or invalid url parameter.');
  }
  if (url.protocol !== 'https:') return fail(400, 'Only https addresses are forwarded.');
  if (!ALLOWED.has(url.hostname)) return fail(403, `This host is not on the EstemGIS allowlist: ${url.hostname}`);
  if (url.username || url.password) return fail(400, 'Addresses with credentials are not forwarded.');
  // POST is only for STAC searches and Overpass queries
  if (req.method === 'POST' && !['stac.dataspace.copernicus.eu', 'overpass-api.de'].includes(url.hostname)) return fail(405, 'POST is only forwarded to STAC and Overpass.');

  const key = req.method === 'GET' ? url.toString() : '';
  const hit = key ? cache.get(key) : undefined;
  if (hit && Date.now() - hit.at < CACHE_MS) {
    return new Response(hit.body, { status: hit.status, headers: { ...cors, 'Content-Type': hit.type, 'Cache-Control': 'public, max-age=600', 'x-proxy-cache': 'hit' } });
  }

  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const init: RequestInit = {
      method: req.method,
      signal: ctl.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'EstemGIS/1.0 (+https://estemsol.cc.cd/estemgis/; geospatial explorer by estemsol)',
        Accept: req.headers.get('accept') || '*/*',
        ...(req.method === 'POST' ? { 'Content-Type': req.headers.get('content-type') || 'application/json' } : {}),
      },
    };
    if (req.method === 'POST') {
      const body = await req.text();
      if (body.length > 100_000) return fail(413, 'Request body too large.');
      init.body = body;
    }
    const upstream = await fetch(url.toString(), init);
    // a redirect must stay on https
    if (!upstream.url.startsWith('https://')) return fail(502, 'The service redirected to an insecure address.');
    const declared = Number(upstream.headers.get('content-length') || 0);
    if (declared > MAX_BYTES) return fail(413, `The response is larger than ${MAX_BYTES / 1048576} MB.`);

    // read with a hard size cap
    const reader = upstream.body?.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_BYTES) {
          ctl.abort();
          return fail(413, `The response is larger than ${MAX_BYTES / 1048576} MB.`);
        }
        chunks.push(value);
      }
    }
    const body = new Uint8Array(size);
    let o = 0;
    for (const c of chunks) {
      body.set(c, o);
      o += c.byteLength;
    }
    const type = upstream.headers.get('content-type') || 'application/octet-stream';
    if (key && upstream.ok && size < 3 * 1024 * 1024) {
      cache.set(key, { at: Date.now(), body, type, status: upstream.status });
      if (cache.size > 300) cache.delete(cache.keys().next().value!);
    }
    return new Response(body, {
      status: upstream.status,
      headers: { ...cors, 'Content-Type': type, 'Cache-Control': upstream.ok ? 'public, max-age=600' : 'no-store', 'x-proxy-status': String(upstream.status), 'x-proxy-cache': 'miss' },
    });
  } catch (e) {
    const aborted = e instanceof DOMException && e.name === 'AbortError';
    return fail(aborted ? 504 : 502, aborted ? 'The service took too long to answer.' : `The service could not be reached: ${e instanceof Error ? e.message : String(e)}`);
  } finally {
    clearTimeout(timer);
  }
});
