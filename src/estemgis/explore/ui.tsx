import React from 'react';
import type { LayerStatus } from './engine';

// Small shared pieces for the explorer interface.

export type Result = { title: string; body: React.ReactNode; csv?: { name: string; rows: (string | number)[][] }; note?: string };

export const NATURE_STYLE: Record<string, string> = {
  Administrative: 'bg-[#E6EEE9] text-[#123B2A]',
  Reference: 'bg-[#EEF0EF] text-[#3B4642]',
  Observed: 'bg-[#E3EEF8] text-[#1D4E7E]',
  'Community-mapped': 'bg-[#F1ECDF] text-[#6B4E12]',
  'Model output': 'bg-[#F4E8F3] text-[#6B2A63]',
  'Derived in your browser': 'bg-[#FBEFD9] text-[#7A4D06]',
  'Published dataset': 'bg-[#EEF0EF] text-[#3B4642]',
};

export const Nature: React.FC<{ n: string }> = ({ n }) => <span className={`inline-block px-1.5 py-0.5 text-[11px] font-semibold ${NATURE_STYLE[n] || NATURE_STYLE.Reference}`}>{n}</span>;

const STATUS: Record<LayerStatus, [string, string]> = {
  idle: ['', ''],
  loading: ['Loading', 'text-[#5B6B65]'],
  ok: ['', ''],
  partial: ['Partly loaded', 'text-[#9A6400]'],
  error: ['Not available', 'text-[#B42318]'],
  'zoom-in': ['Zoom in', 'text-[#5B6B65]'],
  empty: ['Nothing here', 'text-[#5B6B65]'],
};
export const StatusText: React.FC<{ s: LayerStatus }> = ({ s }) => (STATUS[s][0] ? <span className={`text-[11.5px] font-semibold ${STATUS[s][1]}`}>{s === 'loading' && <span className="inline-block w-2 h-2 mr-1 bg-current animate-pulse align-middle" />}{STATUS[s][0]}</span> : null);

export const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="grid grid-cols-[110px_1fr] gap-2 py-1.5 border-b border-[#E3E9E5] text-[13px] last:border-0">
    <dt className="text-[#5B6B65]">{label}</dt>
    <dd className="text-[#182320] break-words min-w-0">{children}</dd>
  </div>
);

export const input = 'w-full border border-[#C9D4CE] bg-white px-2.5 py-2 text-[13.5px] text-[#182320] focus:outline-none focus:border-[#2E8B57] focus:ring-2 focus:ring-[#2E8B57]/25';
export const btn = 'inline-flex items-center justify-center gap-1.5 px-3 py-2 text-[13px] font-semibold border border-[#C9D4CE] bg-white text-[#182320] hover:border-[#2E8B57] hover:text-[#123B2A] disabled:opacity-50 disabled:cursor-not-allowed';
export const btnPrimary = 'inline-flex items-center justify-center gap-1.5 px-3 py-2 text-[13px] font-semibold bg-[#2E8B57] text-white hover:bg-[#22704A] disabled:opacity-50 disabled:cursor-not-allowed';
export const label = 'block text-[12px] font-semibold text-[#3B4642] mb-1';

export function downloadText(name: string, text: string, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export function toCsv(rows: (string | number)[][]) {
  return rows.map((r) => r.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : String(c))).join(',')).join('\n');
}

export const Msg: React.FC<{ tone?: 'info' | 'warn' | 'error' | 'ok'; children: React.ReactNode }> = ({ tone = 'info', children }) => {
  const c = { info: 'bg-[#EEF3F0] border-[#C9D4CE] text-[#2C3A35]', warn: 'bg-[#FBF3E2] border-[#E8C982] text-[#6B4A06]', error: 'bg-[#FDECEA] border-[#F1B0A8] text-[#8A1C12]', ok: 'bg-[#E7F3EC] border-[#A9D3B9] text-[#14532D]' }[tone];
  return <div role={tone === 'error' ? 'alert' : undefined} className={`border px-3 py-2 text-[12.5px] leading-snug ${c}`}>{children}</div>;
};

/** a small elevation profile chart */
export const Profile: React.FC<{ kms: number[]; hs: (number | null)[] }> = ({ kms, hs }) => {
  const pts = kms.map((k, i) => ({ k, h: hs[i] })).filter((p): p is { k: number; h: number } => p.h != null);
  if (pts.length < 2) return <Msg tone="warn">No elevation values could be read along this line.</Msg>;
  const W = 300, H = 140, P = { l: 40, r: 8, t: 8, b: 22 };
  const minH = Math.min(...pts.map((p) => p.h)), maxH = Math.max(...pts.map((p) => p.h));
  const span = Math.max(10, maxH - minH);
  const x = (k: number) => P.l + (k / kms[kms.length - 1]) * (W - P.l - P.r);
  const y = (h: number) => P.t + (1 - (h - minH) / span) * (H - P.t - P.b);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.k).toFixed(1)},${y(p.h).toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto bg-white border border-[#E3E9E5]" role="img" aria-label={`Elevation profile from ${Math.round(pts[0].h)} m to ${Math.round(pts[pts.length - 1].h)} m`}>
      <path d={`${d} L${x(pts[pts.length - 1].k)},${H - P.b} L${x(pts[0].k)},${H - P.b} Z`} fill="#2E8B57" fillOpacity="0.15" />
      <path d={d} fill="none" stroke="#123B2A" strokeWidth="1.6" />
      {[minH, minH + span / 2, minH + span].map((h) => (
        <g key={h}>
          <line x1={P.l} x2={W - P.r} y1={y(h)} y2={y(h)} stroke="#E3E9E5" />
          <text x={P.l - 4} y={y(h) + 3} textAnchor="end" fontSize="9" fill="#5B6B65">{Math.round(h)} m</text>
        </g>
      ))}
      <text x={P.l} y={H - 6} fontSize="9" fill="#5B6B65">0 km</text>
      <text x={W - P.r} y={H - 6} fontSize="9" fill="#5B6B65" textAnchor="end">{kms[kms.length - 1].toFixed(1)} km</text>
    </svg>
  );
};
