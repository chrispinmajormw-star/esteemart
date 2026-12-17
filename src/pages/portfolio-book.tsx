import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Download, Loader2 } from 'lucide-react';
import { mountPage } from '../site/mount';
import { supabase } from '../lib/supabase';
import { FALLBACK_CONTENT, loadSiteContent, PROJECT_CATEGORIES, SiteContent } from '../lib/content';
import { GRAPHICS_CATEGORIES } from '../data/graphicsServices';
import { NAVY, BLUE, today, todayISO } from './portfolio/shared';
import { A4Book, A4BookPages } from './portfolio/A4Book';
import { DeckBook, DeckBookPages } from './portfolio/DeckBook';

// =====================================================================
// Branded portfolio deck: 1920 × 1080 px landscape (16:9) pages.
// "Download PDF" uses the browser's Save as PDF, so the file is sharp
// and free to make.
// URL options: portfolio-book.html?year=2026&cats=Logos,Branding
// =====================================================================

const params = new URLSearchParams(window.location.search);
const catOrder = (c: string) => {
  const i = PROJECT_CATEGORIES.indexOf(c);
  return i === -1 ? 99 : i;
};

type Format = 'deck' | 'a4';
const FORMATS: Record<Format, { label: string; width: number; tip: string }> = {
  deck: {
    label: 'Presentation 16:9 (1920 × 1080)',
    width: 1920,
    tip: 'Pages are 1920 × 1080 (16:9). In the print window choose Save as PDF, margins None, and turn on Background graphics.',
  },
  a4: {
    label: 'A4 portrait (for printing)',
    width: 794,
    tip: 'Pages are A4 portrait. In the print window choose Save as PDF, paper A4, margins None, and turn on Background graphics.',
  },
};
const readFormat = (): Format => {
  const q = params.get('size');
  if (q === 'a4' || q === 'deck') return q;
  try {
    const saved = localStorage.getItem('portfolio-pdf-size');
    if (saved === 'a4' || saved === 'deck') return saved;
  } catch {
    /* ignore */
  }
  return 'deck';
};

// ---------------------------------------------------------------------
// The book
// ---------------------------------------------------------------------
const PortfolioBook: React.FC = () => {
  const [content, setContent] = useState<SiteContent>(FALLBACK_CONTENT);
  const [loading, setLoading] = useState(true);
  const [year, setYear] = useState(params.get('year') ?? 'all');
  const [cats, setCats] = useState<string[] | null>(
    params.get('cats') ? params.get('cats')!.split(',').map((c) => c.trim()) : null
  );
  const [preparing, setPreparing] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [format, setFormat] = useState<Format>(readFormat);
  const bookRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadSiteContent()
      .then(setContent)
      .finally(() => setLoading(false));
  }, []);

  // Fit the A4 pages to small screens (print is always full size)
  useEffect(() => {
    const fit = () => setZoom(Math.min(1, (window.innerWidth - 32) / FORMATS[format].width));
    fit();
    window.addEventListener('resize', fit);
    try {
      localStorage.setItem('portfolio-pdf-size', format);
    } catch {
      /* ignore */
    }
    return () => window.removeEventListener('resize', fit);
  }, [format]);

  const { settings, projects } = content;
  const brand = settings.brandName;
  const years = useMemo(
    () => Array.from(new Set(projects.map((p) => p.year.trim()).filter(Boolean))).sort((a, b) => b.localeCompare(a)),
    [projects]
  );
  const allCats = useMemo(
    () => Array.from(new Set(projects.map((p) => p.category))).sort((a, b) => catOrder(a) - catOrder(b)),
    [projects]
  );
  const activeCats = cats ?? allCats;

  const chosen = useMemo(
    () =>
      projects
        .filter((p) => (year === 'all' || p.year.trim() === year) && activeCats.includes(p.category))
        .sort((a, b) => catOrder(a.category) - catOrder(b.category) || b.year.localeCompare(a.year)),
    [projects, year, activeCats]
  );

  const yearLabel = year === 'all' ? String(today.getFullYear()) : year;
  const fileName = `${brand}-Portfolio-${yearLabel}-${format === 'a4' ? 'A4' : '16x9'}-${todayISO}`;
  useEffect(() => {
    document.title = fileName; // the browser uses this as the PDF file name
  }, [fileName]);

  const bookProps = { settings, brand, chosen, cats, allCats, activeCats, yearLabel };
  const totalPages = format === 'a4' ? A4BookPages(chosen.length) : DeckBookPages(chosen.length);

  const download = async () => {
    setPreparing(true);
    // wait for every picture to finish loading, so none are blank in the PDF
    const imgs = Array.from(bookRef.current?.querySelectorAll('img') ?? []);
    await Promise.all(
      imgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise<void>((res) => {
              img.addEventListener('load', () => res(), { once: true });
              img.addEventListener('error', () => res(), { once: true });
            })
      )
    );
    setPreparing(false);
    setTimeout(() => window.print(), 50);
  };

  const toggleCat = (c: string) => {
    const next = activeCats.includes(c) ? activeCats.filter((x) => x !== c) : [...activeCats, c];
    setCats(next);
  };
  const graphicsOnly = () => setCats(allCats.filter((c) => GRAPHICS_CATEGORIES.includes(c)));
  const techOnly = () => setCats(allCats.filter((c) => !GRAPHICS_CATEGORIES.includes(c)));

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin" style={{ color: BLUE }} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-200 print:bg-white">
      <style>{`
        @media print {
          html, body { background: #fff !important; }
          .book { zoom: 1 !important; padding: 0 !important; }
          .sheet { margin: 0 !important; box-shadow: none !important; break-after: page; page-break-after: always; }
          .sheet:last-child { break-after: auto; page-break-after: auto; }
          * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>

      {/* ---------------- Controls (not printed) ---------------- */}
      <div className="print:hidden sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center gap-3">
          <a href="portfolio.html" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-[#0690CF]">
            <ArrowLeft className="w-4 h-4" /> Website
          </a>
          <span className="font-display font-bold text-[#071C41]">PDF Portfolio</span>
          <select
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
            aria-label="Year"
          >
            <option value="all">All years</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y} only
              </option>
            ))}
          </select>
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value as Format)}
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-semibold text-[#071C41]"
            aria-label="Page size"
          >
            {(Object.keys(FORMATS) as Format[]).map((f) => (
              <option key={f} value={f}>
                {FORMATS[f].label}
              </option>
            ))}
          </select>
          <span className="flex-1" />
          <span className="text-xs text-slate-500">
            {chosen.length} project{chosen.length === 1 ? '' : 's'} · {totalPages} pages
          </span>
          <button
            type="button"
            onClick={download}
            disabled={preparing || chosen.length === 0}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
            style={{ background: NAVY }}
          >
            {preparing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            Download PDF
          </button>
        </div>
        <div className="max-w-5xl mx-auto px-4 pb-3 flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-slate-500 mr-1">Include:</span>
          {allCats.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => toggleCat(c)}
              className={`px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer ${
                activeCats.includes(c) ? 'bg-[#0690CF] border-[#0690CF] text-white' : 'bg-white border-slate-200 text-slate-500'
              }`}
            >
              {c}
            </button>
          ))}
          <span className="mx-1 text-slate-300">|</span>
          <button type="button" onClick={() => setCats(null)} className="text-xs font-semibold text-[#0690CF] hover:underline cursor-pointer">
            All
          </button>
          <button type="button" onClick={graphicsOnly} className="text-xs font-semibold text-[#0690CF] hover:underline cursor-pointer">
            Graphics only
          </button>
          <button type="button" onClick={techOnly} className="text-xs font-semibold text-[#0690CF] hover:underline cursor-pointer">
            Tech only
          </button>
        </div>
        <p className="max-w-5xl mx-auto px-4 pb-2 text-[11px] text-slate-400">{FORMATS[format].tip}</p>
      </div>

      {/* ---------------- The book ---------------- */}
      <div ref={bookRef} className="book py-6 print:py-0" style={{ zoom }}>
        {format === 'a4' ? <A4Book {...bookProps} /> : <DeckBook {...bookProps} />}
      </div>
    </div>
  );
};

/** The PDF portfolio is for the admin only: it opens from the dashboard (Portfolio tab). */
const AdminOnly: React.FC = () => {
  const [state, setState] = useState<'checking' | 'ok' | 'denied'>('checking');
  useEffect(() => {
    (async () => {
      if (!supabase) return setState('denied');
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user.id;
      if (!uid) return setState('denied');
      const { data: row } = await supabase.from('admins').select('user_id').eq('user_id', uid).maybeSingle();
      setState(row ? 'ok' : 'denied');
    })();
  }, []);

  if (state === 'ok') return <PortfolioBook />;
  if (state === 'checking') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin" style={{ color: BLUE }} />
      </div>
    );
  }
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 p-6">
      <div className="max-w-md bg-white rounded-3xl p-8 text-center border border-slate-200">
        <h1 className="font-display font-bold text-[22px]" style={{ color: NAVY }}>
          Portfolio PDF
        </h1>
        <p className="mt-3 text-slate-600">
          The downloadable portfolio is available from the admin dashboard. To see our work, visit the portfolio page.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <a href="portfolio.html" className="px-5 py-3 rounded-xl text-white font-semibold" style={{ background: BLUE }}>
            View portfolio
          </a>
          <a href="admin.html" className="px-5 py-3 rounded-xl border border-slate-200 font-semibold" style={{ color: NAVY }}>
            Admin sign in
          </a>
        </div>
      </div>
    </div>
  );
};

mountPage(<AdminOnly />);
