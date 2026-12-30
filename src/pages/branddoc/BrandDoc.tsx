import React, { useEffect, useState } from 'react';
import { ArrowLeft, Download, Loader2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { assetUrl } from '../../utils/assets';
import { BLUE, NAVY, siteLabel, todayLong } from '../portfolio/shared';

// =====================================================================
// Branded A4 documents (Operations Plus report, company profile).
// The text flows over as many A4 pages as it needs; "Download PDF" uses
// the browser's Save as PDF, so the file is sharp, small and free.
// =====================================================================

export { BLUE, NAVY, siteLabel, todayLong };

/** print rules: A4, the cover bleeds to the edge, footer with page numbers */
export const PrintStyles: React.FC<{ footer: string }> = ({ footer }) => (
  <style>{`
    @page { size: A4; margin: 18mm 15mm 17mm 15mm;
      @bottom-left { content: "${footer.replace(/"/g, "'")}"; font: 8pt 'IBM Plex Sans', sans-serif; color: #94a3b8; }
      @bottom-right { content: counter(page) " / " counter(pages); font: 600 8pt 'IBM Plex Sans', sans-serif; color: #94a3b8; }
    }
    @page cover { margin: 0; @bottom-left { content: none; } @bottom-right { content: none; } }
    @media print {
      html, body { background: #fff !important; }
      .paper { width: auto !important; margin: 0 !important; padding: 0 !important; box-shadow: none !important; }
      .cover { page: cover; break-after: page; margin: 0 !important; box-shadow: none !important; }
      .back { page: cover; break-before: page; margin: 0 !important; box-shadow: none !important; }
      .new-page { break-before: page; }
      .keep { break-inside: avoid; }
      h2, h3 { break-after: avoid; }
      thead { display: table-header-group; }
      tr { break-inside: avoid; }
      * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  `}</style>
);

/** a full-page navy cover */
export const Cover: React.FC<{ kicker: string; title: string; subtitle?: string; lines?: (string | false | undefined)[]; className?: string }> = ({ kicker, title, subtitle, lines = [], className = 'cover' }) => (
  <section className={`${className} relative mx-auto bg-white shadow-xl overflow-hidden`} style={{ width: '210mm', height: '297mm', background: NAVY }}>
    <div className="absolute inset-x-0 top-0 h-[3mm]" style={{ background: `linear-gradient(90deg, ${BLUE}, #7cc8ec)` }} />
    <div className="absolute -right-[40mm] -top-[30mm] w-[150mm] h-[150mm] rounded-full opacity-[0.07]" style={{ background: BLUE }} />
    <div className="absolute -right-[10mm] top-[60mm] w-[90mm] h-[90mm] rounded-full opacity-[0.06] bg-white" />
    <img src={assetUrl('images/brand/logo-horizontal-white.png')} alt="estemsol" className="absolute left-[20mm] top-[24mm] h-[13mm] w-auto" />
    <div className="absolute left-[20mm] right-[20mm] top-[105mm]">
      <p className="text-[11pt] font-semibold tracking-wide" style={{ color: '#7cc8ec' }}>{kicker}</p>
      <h1 className="mt-[4mm] font-display font-extrabold text-white leading-[1.05] text-[38pt]">{title}</h1>
      {subtitle && <p className="mt-[7mm] text-[12.5pt] leading-relaxed text-white/80 max-w-[150mm]">{subtitle}</p>}
    </div>
    <div className="absolute left-[20mm] right-[20mm] bottom-[20mm] border-t border-white/20 pt-[5mm] flex flex-wrap justify-between gap-y-1 text-[9.5pt] text-white/70">
      {lines.filter(Boolean).map((l, i) => <span key={i}>{l}</span>)}
    </div>
  </section>
);

/** the flowing pages */
export const Paper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="paper mx-auto my-6 bg-white shadow-xl text-[10pt] leading-relaxed text-slate-700" style={{ width: '210mm', padding: '18mm 15mm' }}>
    {children}
  </div>
);

export const H2: React.FC<{ children: React.ReactNode; first?: boolean; label?: string }> = ({ children, first, label }) => (
  <div className={first ? '' : 'new-page mt-[12mm] print:mt-0'}>
    <div className="flex items-center justify-between mb-[2mm]">
      <img src={assetUrl('images/brand/logo-horizontal-color.png')} alt="" className="h-[6mm] w-auto" />
      {label && <span className="text-[8pt] font-semibold" style={{ color: BLUE }}>{label}</span>}
    </div>
    <div className="h-[1.2mm] mb-[7mm]" style={{ background: `linear-gradient(90deg, ${NAVY}, ${BLUE})` }} />
    <h2 className="font-display font-bold text-[20pt] leading-tight mb-[5mm]" style={{ color: NAVY }}>{children}</h2>
  </div>
);
export const H3: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <h3 className={`font-display font-bold text-[12.5pt] mt-[7mm] mb-[2.5mm] ${className}`} style={{ color: NAVY }}>{children}</h3>
);
export const Bar: React.FC<{ pct: number; tone?: string }> = ({ pct, tone = BLUE }) => (
  <div className="h-[2.2mm] bg-slate-100 w-full"><div className="h-full" style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: tone }} /></div>
);
export const Stat: React.FC<{ value: React.ReactNode; label: string; tone?: string }> = ({ value, label, tone = NAVY }) => (
  <div className="border border-slate-200 px-[4mm] py-[3.5mm] keep">
    <div className="font-display font-bold text-[20pt] leading-none" style={{ color: tone }}>{value}</div>
    <div className="mt-[1.5mm] text-[8.5pt] text-slate-500">{label}</div>
  </div>
);
export const Empty: React.FC<{ children: React.ReactNode }> = ({ children }) => <p className="text-slate-400 italic">{children}</p>;

/** controls above the document (not printed) */
export const Toolbar: React.FC<{
  back: { href: string; label: string };
  title: string;
  fileName: string;
  options: { key: string; label: string }[];
  on: Record<string, boolean>;
  setOn: (o: Record<string, boolean>) => void;
  extra?: React.ReactNode;
}> = ({ back, title, fileName, options, on, setOn, extra }) => {
  const [preparing, setPreparing] = useState(false);
  useEffect(() => {
    document.title = fileName; // the browser uses this as the PDF file name
  }, [fileName]);
  const download = async () => {
    setPreparing(true);
    // wait for every picture, so none are blank in the PDF
    const imgs = Array.from(document.querySelectorAll<HTMLImageElement>('.doc img'));
    await Promise.all(imgs.map((img) => (img.complete ? Promise.resolve() : new Promise<void>((res) => { img.addEventListener('load', () => res(), { once: true }); img.addEventListener('error', () => res(), { once: true }); }))));
    setPreparing(false);
    setTimeout(() => window.print(), 50);
  };
  return (
    <div className="print:hidden sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center gap-3">
        <a href={back.href} className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-[#0690CF]"><ArrowLeft className="w-4 h-4" /> {back.label}</a>
        <span className="font-display font-bold text-[#071C41]">{title}</span>
        <span className="flex-1" />
        {extra}
        <button type="button" onClick={download} disabled={preparing} className="inline-flex items-center gap-2 px-5 py-2.5 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer" style={{ background: NAVY }}>
          {preparing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Download PDF
        </button>
      </div>
      <div className="max-w-5xl mx-auto px-4 pb-3 flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-semibold text-slate-500 mr-1">Include:</span>
        {options.map((o) => (
          <button key={o.key} type="button" aria-pressed={!!on[o.key]} onClick={() => setOn({ ...on, [o.key]: !on[o.key] })}
            className={`px-3 py-1 text-xs font-semibold border cursor-pointer ${on[o.key] ? 'bg-[#0690CF] border-[#0690CF] text-white' : 'bg-white border-slate-200 text-slate-500'}`}>
            {o.label}
          </button>
        ))}
      </div>
      <p className="max-w-5xl mx-auto px-4 pb-2 text-[11px] text-slate-400">In the print window choose <b>Save as PDF</b>, paper <b>A4</b>, and turn on <b>Background graphics</b>. Page numbers show in recent Chrome and Edge.</p>
    </div>
  );
};

export const Spinner: React.FC = () => (
  <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin" style={{ color: BLUE }} /></div>
);

/** admin-only pages: checks the signed-in person is in the admins table */
export const useAdminGate = () => {
  const [state, setState] = useState<{ status: 'checking' | 'ok' | 'denied'; uid?: string }>({ status: 'checking' });
  useEffect(() => {
    (async () => {
      if (!supabase) return setState({ status: 'denied' });
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user.id;
      if (!uid) return setState({ status: 'denied' });
      const { data: row } = await supabase.from('admins').select('user_id').eq('user_id', uid).maybeSingle();
      setState(row ? { status: 'ok', uid } : { status: 'denied' });
    })();
  }, []);
  return state;
};

export const Denied: React.FC<{ title: string }> = ({ title }) => (
  <div className="min-h-screen flex items-center justify-center bg-slate-100 p-6">
    <div className="max-w-md bg-white p-8 text-center border border-slate-200">
      <h1 className="font-display font-bold text-[22px]" style={{ color: NAVY }}>{title}</h1>
      <p className="mt-3 text-slate-600">This download is for estemsol admins. Sign in to the admin dashboard first, then open it from there.</p>
      <a href="admin.html" className="inline-block mt-6 px-5 py-3 text-white font-semibold" style={{ background: BLUE }}>Admin sign in</a>
    </div>
  </div>
);
