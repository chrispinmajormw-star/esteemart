// =====================================================================
// Network layer for EstemGIS connectors.
//
// Many public geospatial services do not send CORS headers, so a browser
// cannot read their JSON or XML directly. Requests therefore try the
// service directly first and, when the browser blocks it, go through the
// estemsol "gis-proxy" edge function, which only forwards to an allowlist
// of documented public hosts (supabase/functions/gis-proxy). Results are
// cached for a short time to respect providers' usage policies.
// =====================================================================

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || '';
const ANON = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || '';
export const PROXY_URL = SUPABASE_URL ? `${SUPABASE_URL.replace(/\/$/, '')}/functions/v1/gis-proxy` : '';

/** hosts the proxy will forward to (keep in step with the edge function) */
export const PROXY_HOSTS = [
  'masdap.gov.mw',
  'www.masdap.gov.mw',
  'data.humdata.org',
  'stac.dataspace.copernicus.eu',
  'services.terrascope.be',
  'gibs.earthdata.nasa.gov',
  'cmr.earthdata.nasa.gov',
  'api.worldbank.org',
  'overpass-api.de',
];

export type Via = 'direct' | 'proxy' | 'cache';
export interface Fetched<T> {
  data: T;
  via: Via;
  ms: number;
}

const memory = new Map<string, { at: number; value: unknown; via: Via }>();

export function proxied(url: string) {
  return `${PROXY_URL}?url=${encodeURIComponent(url)}`;
}

function hostAllowed(url: string) {
  try {
    return PROXY_HOSTS.includes(new URL(url).hostname);
  } catch {
    return false;
  }
}

async function timed(url: string, init: RequestInit, timeoutMs: number) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { ...init, signal: ctl.signal });
    if (!r.ok) throw new HttpError(r.status, `${r.status} ${r.statusText}`.trim());
    return r;
  } finally {
    clearTimeout(t);
  }
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

/**
 * Fetch text from a public service.
 * mode "auto": direct, then the proxy if the browser blocked it (CORS) and the host is allowed.
 */
export async function fetchText(
  url: string,
  opts: { mode?: 'auto' | 'direct' | 'proxy'; ttlMs?: number; timeoutMs?: number; init?: RequestInit } = {}
): Promise<Fetched<string>> {
  const { mode = 'auto', ttlMs = 10 * 60_000, timeoutMs = 20_000, init = {} } = opts;
  const key = `${init.method || 'GET'} ${url} ${typeof init.body === 'string' ? init.body : ''}`;
  const hit = memory.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return { data: hit.value as string, via: 'cache', ms: 0 };
  const t0 = performance.now();
  let via: Via = 'direct';
  let text: string;
  const viaProxy = async () => {
    if (!PROXY_URL) throw new Error('The EstemGIS proxy is not configured (VITE_SUPABASE_URL missing).');
    if (!hostAllowed(url)) throw new Error('This service does not allow browser access and is not on the EstemGIS proxy list.');
    const r = await timed(proxied(url), { ...init, headers: { ...(init.headers || {}), apikey: ANON } }, timeoutMs + 5000);
    via = 'proxy';
    return r.text();
  };
  if (mode === 'proxy') text = await viaProxy();
  else {
    try {
      text = await (await timed(url, init, timeoutMs)).text();
    } catch (e) {
      // HTTP errors are real answers from the service: do not hide them behind the proxy
      if (e instanceof HttpError || mode === 'direct') throw e;
      text = await viaProxy();
    }
  }
  memory.set(key, { at: Date.now(), value: text, via });
  return { data: text, via, ms: Math.round(performance.now() - t0) };
}

export async function fetchJson<T = unknown>(url: string, opts: Parameters<typeof fetchText>[1] = {}): Promise<Fetched<T>> {
  const r = await fetchText(url, opts);
  try {
    return { ...r, data: JSON.parse(r.data) as T };
  } catch {
    throw new Error('The service did not return JSON (it may be down or have changed its address).');
  }
}

/** load an image (works without CORS): used for tile-service health checks */
export function probeImage(url: string, timeoutMs = 12_000): Promise<number> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const t0 = performance.now();
    const timer = setTimeout(() => {
      img.src = '';
      reject(new Error('No answer within 12 seconds'));
    }, timeoutMs);
    img.onload = () => {
      clearTimeout(timer);
      if (img.naturalWidth > 0) resolve(Math.round(performance.now() - t0));
      else reject(new Error('Empty image'));
    };
    img.onerror = () => {
      clearTimeout(timer);
      reject(new Error('The tile could not be loaded'));
    };
    img.src = url;
  });
}

/** a short readable message for errors shown to users */
export function netError(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  if (/abort/i.test(m)) return 'The service took too long to answer.';
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'The service could not be reached (offline, blocked or down).';
  return m;
}

/**
 * Fetch an image for saving into an exported map. The browser only lets a
 * picture be saved when the server allows it (CORS), so: try the server
 * directly, and if the browser blocks it and the host is on the proxy
 * allowlist, go through the proxy. Returns null when neither works or the
 * server sent something that is not an image (e.g. a WMS error message).
 */
export async function fetchImage(url: string, timeoutMs = 25_000): Promise<Blob | null> {
  const asImage = async (r: Response) => {
    const b = await r.blob();
    return b.type.startsWith('image/') ? b : null;
  };
  try {
    const r = await timed(url, { mode: 'cors', credentials: 'omit' }, timeoutMs);
    return await asImage(r);
  } catch (e) {
    if (e instanceof HttpError) return null; // the server answered with an error: the proxy would not help
  }
  if (!PROXY_URL || !hostAllowed(url)) return null;
  try {
    const r = await timed(proxied(url), { headers: { apikey: ANON } }, timeoutMs + 5000);
    return await asImage(r);
  } catch {
    return null;
  }
}
