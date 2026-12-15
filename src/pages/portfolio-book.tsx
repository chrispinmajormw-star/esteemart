import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Download, Loader2 } from 'lucide-react';
import { mountPage } from '../site/mount';
import { FALLBACK_CONTENT, loadSiteContent, PROJECT_CATEGORIES, Project, SiteContent } from '../lib/content';
import { assetUrl } from '../utils/assets';
import { graphicsServiceFor, GRAPHICS_CATEGORIES } from '../data/graphicsServices';

// =====================================================================
// Branded, print-ready portfolio book (A4). "Download PDF" uses the
// browser's Save as PDF, so the file is sharp and free to make.
// URL options: portfolio-book.html?year=2026&cats=Logos,Branding
// =====================================================================

const NAVY = '#071C41';
const BLUE = '#0690CF';

const params = new URLSearchParams(window.location.search);
const today = new Date();
const todayLong = today.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const todayISO = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
const siteUrl = window.location.href.split(/[?#]/)[0]!.replace(/[^/]*$/, '');
const siteLabel = siteUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');

const catOrder = (c: string) => {
  const i = PROJECT_CATEGORIES.indexOf(c);
  return i === -1 ? 99 : i;
};

// ---------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------
const Sheet: React.FC<{ children: React.ReactNode; className?: string; style?: React.CSSProperties }> = ({
  children,
  className = '',
  style,
}) => (
  <section className={`sheet relative bg-white overflow-hidden ${className}`} style={style}>
    {children}
  </section>
);

const PageFooter: React.FC<{ page: number; brand: string; dark?: boolean }> = ({ page, brand, dark }) => (
  <div
    className={`absolute left-[14mm] right-[14mm] bottom-[8mm] flex items-center justify-between text-[8pt] ${
      dark ? 'text-white/60' : 'text-slate-400'
    }`}
  >
    <span>
      {brand} · Portfolio · {siteLabel}
    </span>
    <span className="font-semibold">{page}</span>
  </div>
);

const PageHeader: React.FC<{ label: string }> = ({ label }) => (
  <div className="absolute top-0 left-0 right-0">
    <div className="h-[2.5mm]" style={{ background: `linear-gradient(90deg, ${NAVY}, ${BLUE})` }} />
    <div className="mx-[14mm] mt-[6mm] flex items-center justify-between">
      <img src={assetUrl('images/brand/logo-horizontal-color.png')} alt="" className="h-[7mm] w-auto" />
      <span className="text-[8pt] font-bold uppercase tracking-[0.2em]" style={{ color: BLUE }}>
        {label}
      </span>
    </div>
  </div>
);

// ---------------------------------------------------------------------
// One project per page
// ---------------------------------------------------------------------
const ProjectSheet: React.FC<{ p: Project; page: number; brand: string }> = ({ p, page, brand }) => {
  const svc = graphicsServiceFor(p.category);
  const form = svc?.form;
  const details = (form?.details ?? [])
    .map((d) => ({ label: d.label, value: (p.details?.[d.key] ?? '').trim() }))
    .filter((d) => d.value);
  const extra = p.gallery.filter((g) => g && g !== p.image).slice(0, 3);

  return (
    <Sheet>
      <PageHeader label={p.category} />
      <div className="absolute inset-x-[14mm] top-[22mm] bottom-[18mm] flex flex-col">
        {/* Main picture */}
        <div className="rounded-[4mm] overflow-hidden bg-slate-50 border border-slate-100 flex items-center justify-center h-[118mm]">
          {p.image ? (
            <img src={p.image} alt={p.title} className="max-w-full max-h-full object-contain" />
          ) : (
            <span className="text-slate-300 text-[10pt]">No picture</span>
          )}
        </div>
        {extra.length > 0 && (
          <div className="mt-[3mm] grid gap-[3mm]" style={{ gridTemplateColumns: `repeat(${extra.length}, 1fr)` }}>
            {extra.map((g) => (
              <div key={g} className="h-[30mm] rounded-[3mm] overflow-hidden bg-slate-50 border border-slate-100">
                <img src={g} alt="" className="w-full h-full object-cover" />
              </div>
            ))}
          </div>
        )}

        {/* Text */}
        <div className="mt-[6mm] grid grid-cols-12 gap-[6mm] flex-1 min-h-0">
          <div className="col-span-7 min-h-0 overflow-hidden">
            <p className="text-[8.5pt] font-semibold" style={{ color: BLUE }}>
              {[p.client, p.year].filter(Boolean).join(' • ')}
            </p>
            <h2 className="mt-[1mm] font-display font-extrabold text-[19pt] leading-tight" style={{ color: NAVY }}>
              {p.title}
            </h2>
            {p.tagline && <p className="mt-[1.5mm] text-[10pt] font-medium text-slate-600">{p.tagline}</p>}
            {p.description && (
              <p className="mt-[3mm] text-[9pt] leading-relaxed text-slate-600 whitespace-pre-line line-clamp-[12]">
                {p.description}
              </p>
            )}
            {p.linkUrl && (
              <p className="mt-[3mm] text-[8.5pt] text-slate-500 break-all">
                <span className="font-semibold" style={{ color: NAVY }}>
                  {form?.linkButton ?? 'Live link'}:
                </span>{' '}
                <a href={p.linkUrl} style={{ color: BLUE }}>
                  {p.linkUrl}
                </a>
              </p>
            )}
          </div>

          <div className="col-span-5 space-y-[4mm] min-h-0 overflow-hidden">
            {p.metricValue && (
              <div className="rounded-[3mm] px-[4mm] py-[3mm] text-white" style={{ background: `linear-gradient(135deg, ${NAVY}, ${BLUE})` }}>
                <p className="font-display font-extrabold text-[16pt] leading-none">{p.metricValue}</p>
                <p className="mt-[1mm] text-[8pt] opacity-90">{p.metricLabel}</p>
              </div>
            )}
            {details.length > 0 && (
              <dl className="rounded-[3mm] border border-slate-200 divide-y divide-slate-100 text-[8.5pt]">
                {details.map((d) => (
                  <div key={d.label} className="flex justify-between gap-[3mm] px-[3mm] py-[1.8mm]">
                    <dt className="text-slate-500">{d.label}</dt>
                    <dd className="font-semibold text-right" style={{ color: NAVY }}>
                      {d.value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {p.deliverables.length > 0 && (
              <div>
                <p className="text-[7.5pt] font-bold uppercase tracking-widest text-slate-400">
                  {form?.deliverablesLabel?.replace(/\s*\(optional\)/i, '') ?? 'Delivered'}
                </p>
                <ul className="mt-[1.5mm] space-y-[1mm] text-[8.5pt] text-slate-700">
                  {p.deliverables.slice(0, 8).map((d) => (
                    <li key={d} className="flex gap-[2mm]">
                      <span className="mt-[1.6mm] w-[1.3mm] h-[1.3mm] rounded-full shrink-0" style={{ background: BLUE }} />
                      {d}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {p.palette.length > 0 && (
              <div>
                <p className="text-[7.5pt] font-bold uppercase tracking-widest text-slate-400">
                  {form?.paletteLabel ?? 'Colours'}
                </p>
                <div className="mt-[1.5mm] flex flex-wrap gap-[2mm]">
                  {p.palette.slice(0, 6).map((hex) => (
                    <span key={hex} className="flex items-center gap-[1.5mm] text-[7.5pt] font-mono text-slate-600">
                      <span className="w-[5mm] h-[5mm] rounded-full border border-slate-200" style={{ background: hex }} />
                      {hex}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      <PageFooter page={page} brand={brand} />
    </Sheet>
  );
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
  const bookRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadSiteContent()
      .then(setContent)
      .finally(() => setLoading(false));
  }, []);

  // Fit the A4 pages to small screens (print is always full size)
  useEffect(() => {
    const fit = () => setZoom(Math.min(1, (window.innerWidth - 24) / 794));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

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
  const fileName = `${brand}-Portfolio-${yearLabel}-${todayISO}`;
  useEffect(() => {
    document.title = fileName; // the browser uses this as the PDF file name
  }, [fileName]);

  // Page numbers: 1 cover, 2.. contents, then about, then projects
  const CONTENTS_PER_PAGE = 24;
  const contentsPages = Math.max(1, Math.ceil(chosen.length / CONTENTS_PER_PAGE));
  const aboutPage = 2 + contentsPages;
  const firstProjectPage = aboutPage + 1;
  const backPage = firstProjectPage + chosen.length;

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

  const contact = [settings.email, settings.phone, settings.location].filter(Boolean);

  return (
    <div className="min-h-screen bg-slate-200 print:bg-white">
      <style>{`
        @page { size: A4; margin: 0; }
        .sheet { width: 210mm; height: 297mm; margin: 0 auto 24px; box-shadow: 0 10px 30px rgba(7,28,65,.15); }
        @media print {
          html, body { background: #fff !important; }
          .book { zoom: 1 !important; padding: 0 !important; }
          .sheet { margin: 0; box-shadow: none; break-after: page; page-break-after: always; }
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
          <span className="flex-1" />
          <span className="text-xs text-slate-500">
            {chosen.length} project{chosen.length === 1 ? '' : 's'} · {backPage} pages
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
        <p className="max-w-5xl mx-auto px-4 pb-2 text-[11px] text-slate-400">
          Tip: in the print window choose <b>Save as PDF</b>, paper <b>A4</b>, and turn on <b>Background graphics</b>.
        </p>
      </div>

      {/* ---------------- The book ---------------- */}
      <div ref={bookRef} className="book py-6 print:py-0" style={{ zoom }}>
        {/* Cover */}
        <Sheet style={{ background: `linear-gradient(160deg, ${NAVY} 0%, #0B3A72 55%, ${BLUE} 100%)` }}>
          <div className="absolute -right-[40mm] -top-[40mm] w-[150mm] h-[150mm] rounded-full opacity-10 bg-white" />
          <div className="absolute -left-[30mm] bottom-[30mm] w-[90mm] h-[90mm] rounded-full opacity-10 bg-white" />
          <div className="absolute inset-[18mm] flex flex-col text-white">
            <img src={assetUrl('images/brand/logo-horizontal-white.png')} alt={brand} className="h-[14mm] w-auto self-start" />
            <div className="mt-auto">
              <p className="text-[11pt] font-semibold uppercase tracking-[0.35em] text-white/70">Portfolio</p>
              <h1 className="mt-[3mm] font-display font-extrabold text-[64pt] leading-none">{yearLabel}</h1>
              <p className="mt-[6mm] max-w-[140mm] text-[13pt] leading-snug text-white/90">
                {settings.heroSubtitle || settings.footerTagline}
              </p>
              <div className="mt-[10mm] h-[1mm] w-[30mm] rounded-full bg-white/70" />
              <p className="mt-[6mm] text-[10pt] text-white/80">
                {chosen.length} selected project{chosen.length === 1 ? '' : 's'}
                {cats && cats.length < allCats.length && ` · ${activeCats.join(', ')}`}
              </p>
            </div>
            <div className="mt-[14mm] flex items-end justify-between text-[9pt] text-white/80">
              <span>
                Downloaded on <b className="text-white">{todayLong}</b>
              </span>
              <span>{siteLabel}</span>
            </div>
          </div>
        </Sheet>

        {/* Contents */}
        {Array.from({ length: contentsPages }).map((_, ci) => {
          const slice = chosen.slice(ci * CONTENTS_PER_PAGE, (ci + 1) * CONTENTS_PER_PAGE);
          let lastCat = ci > 0 ? chosen[ci * CONTENTS_PER_PAGE - 1]?.category : '';
          return (
            <Sheet key={`toc-${ci}`}>
              <PageHeader label="Contents" />
              <div className="absolute inset-x-[18mm] top-[26mm]">
                {ci === 0 && (
                  <>
                    <h2 className="font-display font-extrabold text-[26pt]" style={{ color: NAVY }}>
                      Contents
                    </h2>
                    <div className="mt-[6mm] flex justify-between text-[9.5pt] border-b border-slate-200 pb-[2mm]">
                      <span className="text-slate-600">About {brand}</span>
                      <span className="font-semibold" style={{ color: NAVY }}>
                        {aboutPage}
                      </span>
                    </div>
                  </>
                )}
                <div className="mt-[4mm]">
                  {slice.map((p, i) => {
                    const showCat = p.category !== lastCat;
                    lastCat = p.category;
                    return (
                      <React.Fragment key={p.id}>
                        {showCat && (
                          <p className="mt-[4mm] mb-[1mm] text-[8pt] font-bold uppercase tracking-widest" style={{ color: BLUE }}>
                            {p.category}
                          </p>
                        )}
                        <div className="flex items-baseline gap-[2mm] py-[1.2mm] text-[9.5pt]">
                          <span className="font-semibold" style={{ color: NAVY }}>
                            {p.title}
                          </span>
                          <span className="text-slate-400 text-[8.5pt]">{[p.client, p.year].filter(Boolean).join(' • ')}</span>
                          <span className="flex-1 border-b border-dotted border-slate-300 translate-y-[-1mm]" />
                          <span className="font-semibold" style={{ color: NAVY }}>
                            {firstProjectPage + ci * CONTENTS_PER_PAGE + i}
                          </span>
                        </div>
                      </React.Fragment>
                    );
                  })}
                  {chosen.length === 0 && <p className="text-slate-400 text-[10pt]">No projects match your selection.</p>}
                </div>
              </div>
              <PageFooter page={2 + ci} brand={brand} />
            </Sheet>
          );
        })}

        {/* About */}
        <Sheet>
          <PageHeader label={`About ${brand}`} />
          <div className="absolute inset-x-[18mm] top-[26mm] bottom-[20mm] flex flex-col">
            <h2 className="font-display font-extrabold text-[24pt] leading-tight" style={{ color: NAVY }}>
              {settings.aboutTitle}
            </h2>
            <p className="mt-[5mm] text-[10.5pt] leading-relaxed text-slate-600 whitespace-pre-line">{settings.aboutText}</p>

            {settings.stats.filter((s) => s.value).length > 0 && (
              <div className="mt-[8mm] grid grid-cols-3 gap-[4mm]">
                {settings.stats
                  .filter((s) => s.value)
                  .slice(0, 3)
                  .map((s) => (
                    <div key={s.label} className="rounded-[3mm] bg-slate-50 border border-slate-100 p-[4mm]">
                      <p className="font-display font-extrabold text-[20pt] leading-none" style={{ color: BLUE }}>
                        {s.value}
                      </p>
                      <p className="mt-[1.5mm] text-[8.5pt] text-slate-500">{s.label}</p>
                    </div>
                  ))}
              </div>
            )}

            <h3 className="mt-[10mm] font-display font-bold text-[14pt]" style={{ color: NAVY }}>
              {settings.servicesTitle}
            </h3>
            <ul className="mt-[3mm] grid grid-cols-2 gap-x-[6mm] gap-y-[2mm] text-[9.5pt] text-slate-700">
              {settings.services.filter(Boolean).map((s) => (
                <li key={s} className="flex gap-[2mm]">
                  <span className="mt-[1.8mm] w-[1.5mm] h-[1.5mm] rounded-full shrink-0" style={{ background: BLUE }} />
                  {s}
                </li>
              ))}
            </ul>

            {settings.ownerName && (
              <div className="mt-auto flex items-center gap-[5mm] rounded-[4mm] bg-slate-50 border border-slate-100 p-[5mm]">
                {settings.ownerImage && (
                  <img src={settings.ownerImage} alt="" className="w-[24mm] h-[24mm] rounded-full object-cover object-top" />
                )}
                <div>
                  <p className="font-display font-bold text-[13pt]" style={{ color: NAVY }}>
                    {settings.ownerName}
                  </p>
                  <p className="text-[9pt] font-semibold" style={{ color: BLUE }}>
                    {settings.ownerRole}
                  </p>
                  <p className="mt-[1mm] text-[8.5pt] text-slate-500">{contact.join(' · ')}</p>
                </div>
              </div>
            )}
          </div>
          <PageFooter page={aboutPage} brand={brand} />
        </Sheet>

        {/* Projects */}
        {chosen.map((p, i) => (
          <ProjectSheet key={p.id} p={p} page={firstProjectPage + i} brand={brand} />
        ))}

        {/* Back cover */}
        <Sheet style={{ background: NAVY }}>
          <div className="absolute inset-[18mm] flex flex-col items-center justify-center text-center text-white">
            <img src={assetUrl('images/brand/logo-horizontal-white.png')} alt={brand} className="h-[14mm] w-auto" />
            <h2 className="mt-[14mm] font-display font-extrabold text-[30pt]">Let&apos;s work together</h2>
            <p className="mt-[4mm] max-w-[130mm] text-[11pt] text-white/80">{settings.ctaText}</p>
            <div className="mt-[12mm] space-y-[2.5mm] text-[11pt]">
              {settings.email && <p>{settings.email}</p>}
              {settings.phone && <p>{settings.phone}</p>}
              {settings.whatsapp && settings.whatsapp !== settings.phone && <p>WhatsApp: {settings.whatsapp}</p>}
              {settings.location && <p className="text-white/70">{settings.location}</p>}
              <p className="font-semibold" style={{ color: '#7DD3FC' }}>
                {siteLabel}
              </p>
            </div>
            <p className="absolute bottom-0 text-[8pt] text-white/50">
              Portfolio {yearLabel} · downloaded {todayLong}
            </p>
          </div>
        </Sheet>
      </div>
    </div>
  );
};

mountPage(<PortfolioBook />);
