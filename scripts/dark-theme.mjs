// =====================================================================
// Dark look for every estemsol page, worked out from the colour classes
// the code actually uses (Tailwind palette names and #hex values).
//
//  - light backgrounds and borders become dark (keeping their hue, so a
//    pale green badge becomes a deep green one);
//  - dark text becomes light;
//  - brand and accent colours, and backgrounds that are already dark, stay;
//  - text sitting on an accent button keeps its colour so it stays readable;
//  - see-through white overlays (bg-white/10 on a dark header) stay.
//
// The rules only apply under <html class="dark"> and only on screen, so
// printing and saved documents stay light. Run by the Vite build
// (vite.config.ts) and written to src/styles/dark-theme.css.
// =====================================================================

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// ---------- colours ----------
const PALETTE_NAMES = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';

function oklchToRgb(L, C, H) {
  const h = (H * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
  const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return lin.map((v) => {
    const c = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(Math.max(v, 0), 1 / 2.4) - 0.055;
    return Math.round(Math.min(1, Math.max(0, c)) * 255);
  });
}

function loadPalette(root) {
  const out = { white: [255, 255, 255], black: [0, 0, 0] };
  let css = '';
  try {
    css = readFileSync(join(root, 'node_modules/tailwindcss/theme.css'), 'utf8');
  } catch {
    return out;
  }
  const re = /--color-([a-z]+)-(\d+):\s*oklch\(([\d.]+)%?\s+([\d.]+)\s+([\d.]+)\)/g;
  let m;
  while ((m = re.exec(css))) {
    const L = m[3].includes('.') && Number(m[3]) <= 1 ? Number(m[3]) : Number(m[3]) / 100;
    out[`${m[1]}-${m[2]}`] = oklchToRgb(L, Number(m[4]), Number(m[5]));
  }
  return out;
}

function hexToRgb(h) {
  h = h.replace('#', '');
  if (h.length === 3 || h.length === 4) h = h.split('').map((c) => c + c).join('');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hslToRgb([h, s, l]) {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)].map((v) => Math.round(v * 255));
}
const css = ([r, g, b], alpha = 1) => (alpha >= 1 ? `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}` : `rgba(${r},${g},${b},${+alpha.toFixed(3)})`);

// how each kind of colour changes in the dark look (null = keep)
function darkSurface(rgb) {
  const [h, s, l] = rgbToHsl(rgb);
  const vivid = s > 0.55 && l < 0.8;
  if (vivid || l < 0.6) return null;
  // white cards stay a step lighter than the tinted page behind them, as in the light look
  if (l >= 0.995) return hslToRgb([220, 0.36, 0.135]);
  if (s < 0.15) return hslToRgb([218, 0.34, 0.085 + (1 - l) * 0.75]); // greys become the navy night
  return hslToRgb([h, Math.min(s, 0.6) * 0.75, 0.095 + (1 - l) * 0.6]);
}
function darkBorder(rgb) {
  const [h, s, l] = rgbToHsl(rgb);
  if (l < 0.68 || (s > 0.6 && l < 0.82)) return null;
  if (s < 0.15) return hslToRgb([218, 0.25, 0.14 + (1 - l) * 0.6]);
  return hslToRgb([h, Math.min(s, 0.6) * 0.6, 0.16 + (1 - l) * 0.6]);
}
function darkInk(rgb) {
  const [h, s, l] = rgbToHsl(rgb);
  if (l >= 0.62) return null;
  const nl = Math.min(0.93, Math.max(0.68, 1 - l * 0.85));
  return hslToRgb([h, Math.min(s, 0.85), nl]);
}

// ---------- utilities ----------
const KIND = {
  bg: 'surface', from: 'surface', via: 'surface', to: 'surface',
  text: 'ink', fill: 'ink', stroke: 'ink', placeholder: 'ink', decoration: 'ink', caret: 'ink',
  border: 'border', 'border-t': 'border', 'border-b': 'border', 'border-l': 'border', 'border-r': 'border', 'border-x': 'border', 'border-y': 'border', 'border-s': 'border', 'border-e': 'border',
  divide: 'border', ring: 'border', outline: 'border', accent: 'keep',
};
function decl(util, value) {
  switch (util) {
    case 'bg': return `background-color:${value}`;
    case 'text': return `color:${value}`;
    case 'fill': return `fill:${value}`;
    case 'stroke': return `stroke:${value}`;
    case 'placeholder': return `color:${value}`;
    case 'decoration': return `text-decoration-color:${value}`;
    case 'caret': return `caret-color:${value}`;
    case 'border': return `border-color:${value}`;
    case 'border-t': return `border-top-color:${value}`;
    case 'border-b': return `border-bottom-color:${value}`;
    case 'border-l': return `border-left-color:${value}`;
    case 'border-r': return `border-right-color:${value}`;
    case 'border-x': return `border-left-color:${value};border-right-color:${value}`;
    case 'border-y': return `border-top-color:${value};border-bottom-color:${value}`;
    case 'border-s': return `border-inline-start-color:${value}`;
    case 'border-e': return `border-inline-end-color:${value}`;
    case 'divide': return `border-color:${value}`;
    case 'ring': return `--tw-ring-color:${value}`;
    case 'outline': return `outline-color:${value}`;
    case 'from': return `--tw-gradient-from:${value}`;
    case 'via': return `--tw-gradient-via:${value}`;
    case 'to': return `--tw-gradient-to:${value}`;
    default: return '';
  }
}
const PSEUDO = { hover: ':hover', focus: ':focus', 'focus-visible': ':focus-visible', 'focus-within': ':focus-within', active: ':active', disabled: ':disabled', 'aria-selected': '[aria-selected="true"]', 'aria-checked': '[aria-checked="true"]', 'aria-pressed': '[aria-pressed="true"]' };
const MEDIA = { sm: '40rem', md: '48rem', lg: '64rem', xl: '80rem', '2xl': '96rem' };
const esc = (s) => s.replace(/[^a-zA-Z0-9_-]/g, (c) => `\\${c}`);

const TOKEN = new RegExp(
  String.raw`(?<![\w\-\[#/:.])((?:[a-z0-9-]+:)*)(bg|text|border(?:-[tblrxyse])?|divide|ring|outline|from|via|to|fill|stroke|placeholder|decoration|caret|accent)-(\[#[0-9a-fA-F]{3,8}\]|white|black|(?:${PALETTE_NAMES})-(?:50|100|200|300|400|500|600|700|800|900|950))(?:\/(\d{1,3}))?(?![\w\-\]])`,
  'g'
);

function walk(dir, out = []) {
  for (const n of readdirSync(dir)) {
    const f = join(dir, n);
    if (statSync(f).isDirectory()) walk(f, out);
    else if (/\.(tsx?|jsx?)$/.test(n)) out.push(f);
  }
  return out;
}

export function darkThemeCss(root) {
  const pal = loadPalette(root);
  const colorOf = (c) => (c.startsWith('[#') ? hexToRgb(c.slice(1, -1)) : pal[c]);
  const tokens = new Map(); // full class -> parsed
  const combos = new Set(); // "bgClass|textClass" pairs on one element whose text must stay

  const parse = (m) => {
    const [full, variants, util, colorName, alphaRaw] = m;
    const rgb = colorOf(colorName);
    if (!rgb) return null;
    const alpha = alphaRaw ? Number(alphaRaw) / 100 : 1;
    const kind = KIND[util];
    let dark = null;
    // see-through white or black is drawn over something else: leave it
    const seeThrough = (colorName === 'white' || colorName === 'black') && alpha <= 0.4;
    if (!seeThrough) dark = kind === 'surface' ? darkSurface(rgb) : kind === 'ink' ? darkInk(rgb) : kind === 'border' ? darkBorder(rgb) : null;
    return { full, variants: variants ? variants.slice(0, -1).split(':') : [], util, rgb, alpha, dark };
  };

  for (const file of walk(join(root, 'src'))) {
    const src = readFileSync(file, 'utf8');
    let m;
    TOKEN.lastIndex = 0;
    while ((m = TOKEN.exec(src))) {
      if (!tokens.has(m[0])) {
        const t = parse(m);
        if (t) tokens.set(m[0], t);
      }
    }
    // text on a kept (accent or dark) background in the same class list keeps its colour
    const lit = /(["'`])((?:(?!\1)[^\\\n]|\\.){0,600})\1/g;
    while ((m = lit.exec(src))) {
      const inner = m[2];
      if (!inner.includes('bg-')) continue;
      const found = [...inner.matchAll(TOKEN)].map((x) => tokens.get(x[0]) || parse(x)).filter(Boolean);
      const keptBg = found.filter((t) => t.util === 'bg' && !t.variants.length && !t.dark && !(t.alpha <= 0.4));
      const inks = found.filter((t) => t.util === 'text' && !t.variants.length && t.dark);
      for (const b of keptBg) for (const t of inks) combos.add(`${b.full}|${t.full}`);
    }
  }

  const rules = [];
  const media = {};
  for (const t of tokens.values()) {
    const value = t.dark ? css(t.dark, t.alpha) : t.variants.length ? css(t.rgb, t.alpha) : null;
    if (!value) continue; // a kept colour with no variant needs no rule
    if (t.util === 'accent') continue;
    let sel = `.dark .${esc(t.full)}`;
    let mq = '';
    let ok = true;
    for (const v of t.variants) {
      if (PSEUDO[v]) sel += PSEUDO[v];
      else if (v === 'group-hover') sel = `.dark .group:hover .${esc(t.full)}`;
      else if (MEDIA[v]) mq = MEDIA[v];
      else ok = false; // print:, peer-*, etc.: leave to Tailwind
    }
    if (!ok) continue;
    if (t.util === 'divide') sel += ' > :not(:last-child)';
    if (t.util === 'placeholder') sel += '::placeholder';
    const rule = `${sel}{${decl(t.util, value)}}`;
    if (mq) (media[mq] ||= []).push(rule);
    else rules.push(rule);
  }
  for (const c of combos) {
    const [b, tx] = c.split('|');
    const t = tokens.get(tx);
    if (t) rules.push(`.dark .${esc(b)}.${esc(tx)}{color:${css(t.rgb, t.alpha)}}`);
  }

  const base = [
    '.dark{color-scheme:dark}',
    '.dark body{background-color:#0A1120;color:#E2E8F0}',
    // the map itself and pictures keep their real colours
    '.dark .ol-viewport canvas,.dark img,.dark video{color-scheme:light}',
    // logos come as images in two versions: the white one shows in the dark look
    '.dark .logo-on-light{display:none}',
    '.dark .logo-on-dark{display:block}',
  ];
  const mediaCss = Object.entries(media)
    .sort((a, b) => parseFloat(a[0]) - parseFloat(b[0]))
    .map(([w, rs]) => `@media (min-width:${w}){${rs.sort().join('\n')}}`)
    .join('\n');
  return `/* Generated by scripts/dark-theme.mjs from the colour classes in src/. Do not edit by hand. */\n.logo-on-dark{display:none}\n@media screen{\n${base.join('\n')}\n${rules.sort().join('\n')}\n${mediaCss}\n}\n`;
}
