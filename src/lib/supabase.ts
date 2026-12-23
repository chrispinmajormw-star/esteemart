import { createClient, SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** True when the Supabase keys are present in .env */
export const supabaseConfigured = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = supabaseConfigured
  ? createClient(url!, anonKey!)
  : null;

export const MEDIA_BUCKET = 'media';

// ---------------------------------------------------------------------
// Error reporting: unexpected errors in visitors' browsers are sent to
// the error log (Admin → Academy → System health). The page address is
// sent without its query string, so private links (?t=…) never leave the
// browser. At most 5 reports per page visit; noise is ignored.
// ---------------------------------------------------------------------
const IGNORE = [
  /ResizeObserver loop/i,
  /^Script error\.?$/i,
  /Failed to fetch|NetworkError|Load failed|network request failed/i,
  /AbortError|The user aborted/i,
  /chrome-extension:|moz-extension:|safari-extension:/i,
  /Loading chunk .* failed|Importing a module script failed|error loading dynamically imported module/i,
];
let reported = 0;
const seen = new Set<string>();

export function reportError(message: string, detail = '') {
  if (!supabase || typeof window === 'undefined') return;
  const msg = String(message || '').replace(/^Uncaught\s+/, '').slice(0, 500);
  if (!msg || IGNORE.some((r) => r.test(msg) || r.test(detail)) || seen.has(msg) || reported >= 5) return;
  // not while developing on your own computer (unless switched on for testing)
  let local = /^(localhost|127\.)/.test(window.location.hostname);
  try {
    if (localStorage.getItem('est-report-errors') === '1') local = false;
  } catch {
    /* storage blocked */
  }
  if (local) return;
  seen.add(msg);
  reported += 1;
  supabase
    .rpc('log_client_error', {
      p_page: window.location.pathname,
      p_message: msg,
      p_detail: String(detail || '').slice(0, 4000),
      p_agent: navigator.userAgent.slice(0, 300),
    })
    .then(
      () => undefined,
      () => undefined,
    );
}

if (typeof window !== 'undefined' && supabase && !(window as unknown as { __estErr?: boolean }).__estErr) {
  (window as unknown as { __estErr?: boolean }).__estErr = true;
  window.addEventListener('error', (e) => {
    // only our own scripts
    if (e.filename && !e.filename.startsWith(window.location.origin)) return;
    reportError(e.message, e.error?.stack || `${e.filename}:${e.lineno}:${e.colno}`);
  });
  window.addEventListener('unhandledrejection', (e) => {
    const r = e.reason as { message?: string; stack?: string } | string | undefined;
    reportError(typeof r === 'string' ? r : r?.message || 'Unhandled promise rejection', typeof r === 'string' ? '' : r?.stack || '');
  });
}
