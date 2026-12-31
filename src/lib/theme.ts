// =====================================================================
// Light / dark / system look, shared by estemsol, estemsol edu, estemart
// and EstemGIS (one site address, so one setting per device). A small
// script added to every page's <head> applies it before the page draws
// (see vite.config.ts), so there is no white flash; this module is used
// by the settings controls to change it.
// =====================================================================

export type ThemeChoice = 'light' | 'dark' | 'system';
export const THEME_KEY = 'estemsol.theme';

export function getTheme(): ThemeChoice {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === 'dark' || t === 'system' ? t : 'light';
  } catch {
    return 'light';
  }
}

const systemDark = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;

/** pages that are documents to print or save (certificates, reports) always stay light */
const isDocument = () => document.documentElement.hasAttribute('data-no-theme');

export function applyTheme(t: ThemeChoice = getTheme()) {
  const dark = !isDocument() && (t === 'dark' || (t === 'system' && systemDark()));
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
}

export function setTheme(t: ThemeChoice) {
  try {
    localStorage.setItem(THEME_KEY, t);
  } catch {
    /* storage unavailable: applies to this page only */
  }
  applyTheme(t);
  window.dispatchEvent(new CustomEvent('estemsol-theme', { detail: t }));
}

/** the script put in every page's <head> (kept tiny; mirrors applyTheme) */
export const THEME_HEAD_SCRIPT = `(function(){try{var q=new URLSearchParams(location.search),sd={main:'web',general:'web',web:'web',edu:'edu',market:'market',gis:'gis'}[q.get('side')||q.get('d')||''];if(sd)document.documentElement.setAttribute('data-division',sd)}catch(e){}})();(function(){try{var k='${THEME_KEY}',d=document.documentElement,m=window.matchMedia&&matchMedia('(prefers-color-scheme: dark)');function a(){var t=localStorage.getItem(k)||'light';var on=t==='dark'||(t==='system'&&m&&m.matches);d.classList.toggle('dark',on);d.style.colorScheme=on?'dark':'light'}a();m&&m.addEventListener&&m.addEventListener('change',a);window.addEventListener('storage',function(e){if(e.key===k)a()})}catch(e){}})();`;
