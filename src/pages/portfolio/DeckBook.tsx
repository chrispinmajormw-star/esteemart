import React from 'react';
import type { Project } from '../../lib/content';
import { assetUrl } from '../../utils/assets';
import { graphicsServiceFor } from '../../data/graphicsServices';
import { BLUE, BookProps, NAVY, siteLabel, todayLong } from './shared';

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
    className={`absolute left-[96px] right-[96px] bottom-[40px] flex items-center justify-between text-[18px] ${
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
    <div className="h-[10px]" style={{ background: `linear-gradient(90deg, ${NAVY}, ${BLUE})` }} />
    <div className="mx-[96px] mt-[40px] flex items-center justify-between">
      <img src={assetUrl('images/brand/logo-horizontal-color.png')} alt="" className="h-[46px] w-auto" />
      <span className="text-[18px] font-bold uppercase tracking-[0.25em]" style={{ color: BLUE }}>
        {label}
      </span>
    </div>
  </div>
);

// ---------------------------------------------------------------------
// One project per slide: big picture left, text right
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
      <div className="absolute left-[96px] right-[96px] top-[140px] bottom-[100px] flex gap-[64px]">
        {/* Pictures */}
        <div className="w-[1060px] shrink-0 flex flex-col gap-[20px]">
          <div className="flex-1 min-h-0 rounded-[28px] overflow-hidden bg-slate-50 border border-slate-100 flex items-center justify-center">
            {p.image ? (
              <img src={p.image} alt={p.title} className="max-w-full max-h-full object-contain" />
            ) : (
              <span className="text-slate-300 text-[24px]">No picture</span>
            )}
          </div>
          {extra.length > 0 && (
            <div className="h-[170px] grid gap-[20px]" style={{ gridTemplateColumns: `repeat(${extra.length}, 1fr)` }}>
              {extra.map((g) => (
                <div key={g} className="rounded-[20px] overflow-hidden bg-slate-50 border border-slate-100">
                  <img src={g} alt="" className="w-full h-full object-cover" />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Text */}
        <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
          <p className="text-[20px] font-semibold" style={{ color: BLUE }}>
            {[p.client, p.year].filter(Boolean).join(' • ')}
          </p>
          <h2 className="mt-[8px] font-display font-extrabold text-[46px] leading-[1.1]" style={{ color: NAVY }}>
            {p.title}
          </h2>
          {p.tagline && <p className="mt-[14px] text-[23px] font-medium text-slate-600 leading-snug">{p.tagline}</p>}
          {p.description && (
            <p className="mt-[20px] text-[19px] leading-[1.6] text-slate-600 whitespace-pre-line line-clamp-[8]">
              {p.description}
            </p>
          )}

          {p.metricValue && (
            <div
              className="mt-[24px] self-start rounded-[18px] px-[26px] py-[16px] text-white"
              style={{ background: `linear-gradient(135deg, ${NAVY}, ${BLUE})` }}
            >
              <p className="font-display font-extrabold text-[36px] leading-none">{p.metricValue}</p>
              <p className="mt-[6px] text-[17px] opacity-90">{p.metricLabel}</p>
            </div>
          )}

          {details.length > 0 && (
            <dl className="mt-[24px] rounded-[18px] border border-slate-200 divide-y divide-slate-100 text-[18px]">
              {details.map((d) => (
                <div key={d.label} className="flex justify-between gap-[16px] px-[20px] py-[10px]">
                  <dt className="text-slate-500">{d.label}</dt>
                  <dd className="font-semibold text-right" style={{ color: NAVY }}>
                    {d.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          <div className="mt-[24px] flex gap-[40px]">
            {p.deliverables.length > 0 && (
              <div className="min-w-0">
                <p className="text-[15px] font-bold uppercase tracking-widest text-slate-400">
                  {form?.deliverablesLabel?.replace(/\s*\(optional\)/i, '') ?? 'Delivered'}
                </p>
                <ul className="mt-[8px] space-y-[6px] text-[18px] text-slate-700">
                  {p.deliverables.slice(0, 6).map((d) => (
                    <li key={d} className="flex gap-[10px]">
                      <span className="mt-[10px] w-[7px] h-[7px] rounded-full shrink-0" style={{ background: BLUE }} />
                      {d}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {p.palette.length > 0 && (
              <div className="shrink-0">
                <p className="text-[15px] font-bold uppercase tracking-widest text-slate-400">
                  {form?.paletteLabel ?? 'Colours'}
                </p>
                <div className="mt-[10px] flex flex-col gap-[8px]">
                  {p.palette.slice(0, 5).map((hex) => (
                    <span key={hex} className="flex items-center gap-[10px] text-[16px] font-mono text-slate-600">
                      <span className="w-[28px] h-[28px] rounded-full border border-slate-200" style={{ background: hex }} />
                      {hex}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {p.linkUrl && (
            <p className="mt-auto pt-[20px] text-[17px] text-slate-500 break-all">
              <span className="font-semibold" style={{ color: NAVY }}>
                {form?.linkButton ?? 'Live link'}:
              </span>{' '}
              <a href={p.linkUrl} style={{ color: BLUE }}>
                {p.linkUrl}
              </a>
            </p>
          )}
        </div>
      </div>
      <PageFooter page={page} brand={brand} />
    </Sheet>
  );
};


// ---------------------------------------------------------------------
// The book
// ---------------------------------------------------------------------
const CONTENTS_PER_PAGE = 20;

/** Total number of pages for n projects */
export const DeckBookPages = (n: number) => 1 + Math.max(1, Math.ceil(n / CONTENTS_PER_PAGE)) + 1 + n + 1;

export const DeckBook: React.FC<BookProps> = ({ settings, brand, chosen, cats, allCats, activeCats, yearLabel }) => {
  const contentsPages = Math.max(1, Math.ceil(chosen.length / CONTENTS_PER_PAGE));
  const aboutPage = 2 + contentsPages;
  const firstProjectPage = aboutPage + 1;
  const contact = [settings.email, settings.phone, settings.location].filter(Boolean);

  return (
    <>
      <style>{`
        @page { size: 1920px 1080px; margin: 0; }
        .sheet { width: 1920px; height: 1080px; margin: 0 auto 40px; box-shadow: 0 16px 40px rgba(7,28,65,.18); }
      `}</style>
        {/* Cover */}
        <Sheet style={{ background: `linear-gradient(120deg, ${NAVY} 0%, #0B3A72 55%, ${BLUE} 100%)` }}>
          <div className="absolute -right-[180px] -top-[220px] w-[760px] h-[760px] rounded-full opacity-10 bg-white" />
          <div className="absolute right-[260px] -bottom-[260px] w-[520px] h-[520px] rounded-full opacity-10 bg-white" />
          <div className="absolute inset-[96px] flex flex-col text-white">
            <img src={assetUrl('images/brand/logo-horizontal-white.png')} alt={brand} className="h-[78px] w-auto self-start" />
            <div className="mt-auto flex items-end justify-between gap-[80px]">
              <div>
                <p className="text-[26px] font-semibold uppercase tracking-[0.4em] text-white/70">Portfolio</p>
                <h1 className="mt-[10px] font-display font-extrabold text-[220px] leading-[0.9]">{yearLabel}</h1>
              </div>
              <div className="max-w-[640px] pb-[24px]">
                <p className="text-[28px] leading-snug text-white/90">{settings.heroSubtitle || settings.footerTagline}</p>
                <div className="mt-[28px] h-[5px] w-[120px] rounded-full bg-white/70" />
                <p className="mt-[24px] text-[22px] text-white/80">
                  {chosen.length} selected project{chosen.length === 1 ? '' : 's'}
                  {cats && cats.length < allCats.length && ` · ${activeCats.join(', ')}`}
                </p>
              </div>
            </div>
            <div className="mt-[56px] flex items-end justify-between text-[20px] text-white/80">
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
          const half = Math.ceil(slice.length / 2);
          const column = (rows: Project[], offset: number) => {
            let lastCat = offset > 0 ? slice[offset - 1]?.category : ci > 0 ? chosen[ci * CONTENTS_PER_PAGE - 1]?.category : '';
            return rows.map((p, i) => {
              const showCat = p.category !== lastCat;
              lastCat = p.category;
              return (
                <React.Fragment key={p.id}>
                  {showCat && (
                    <p className="mt-[22px] mb-[4px] text-[16px] font-bold uppercase tracking-widest" style={{ color: BLUE }}>
                      {p.category}
                    </p>
                  )}
                  <div className="flex items-baseline gap-[12px] py-[7px] text-[21px]">
                    <span className="font-semibold truncate max-w-[520px]" style={{ color: NAVY }}>
                      {p.title}
                    </span>
                    <span className="text-slate-400 text-[17px] whitespace-nowrap">{p.year}</span>
                    <span className="flex-1 border-b-2 border-dotted border-slate-300 -translate-y-[5px]" />
                    <span className="font-semibold" style={{ color: NAVY }}>
                      {firstProjectPage + ci * CONTENTS_PER_PAGE + offset + i}
                    </span>
                  </div>
                </React.Fragment>
              );
            });
          };
          return (
            <Sheet key={`toc-${ci}`}>
              <PageHeader label="Contents" />
              <div className="absolute left-[96px] right-[96px] top-[150px] bottom-[110px] flex gap-[96px]">
                <div className="w-[420px] shrink-0">
                  <h2 className="font-display font-extrabold text-[72px] leading-none" style={{ color: NAVY }}>
                    Contents
                  </h2>
                  {ci === 0 && (
                    <div className="mt-[40px] flex justify-between text-[22px] border-b border-slate-200 pb-[10px]">
                      <span className="text-slate-600">About {brand}</span>
                      <span className="font-semibold" style={{ color: NAVY }}>
                        {aboutPage}
                      </span>
                    </div>
                  )}
                  <p className="mt-[24px] text-[18px] text-slate-400">
                    {chosen.length} project{chosen.length === 1 ? '' : 's'} · Portfolio {yearLabel}
                  </p>
                </div>
                <div className="flex-1 grid grid-cols-2 gap-x-[64px] content-start">
                  <div>{column(slice.slice(0, half), 0)}</div>
                  <div>{column(slice.slice(half), half)}</div>
                  {chosen.length === 0 && <p className="text-slate-400 text-[22px]">No projects match your selection.</p>}
                </div>
              </div>
              <PageFooter page={2 + ci} brand={brand} />
            </Sheet>
          );
        })}

        {/* About */}
        <Sheet>
          <PageHeader label={`About ${brand}`} />
          <div className="absolute left-[96px] right-[96px] top-[150px] bottom-[110px] flex gap-[96px]">
            <div className="w-[860px] shrink-0 flex flex-col">
              <h2 className="font-display font-extrabold text-[56px] leading-[1.08]" style={{ color: NAVY }}>
                {settings.aboutTitle}
              </h2>
              <p className="mt-[28px] text-[22px] leading-[1.6] text-slate-600 whitespace-pre-line line-clamp-[9]">
                {settings.aboutText}
              </p>
              {settings.stats.filter((s) => s.value).length > 0 && (
                <div className="mt-auto grid grid-cols-3 gap-[20px]">
                  {settings.stats
                    .filter((s) => s.value)
                    .slice(0, 3)
                    .map((s) => (
                      <div key={s.label} className="rounded-[20px] bg-slate-50 border border-slate-100 p-[24px]">
                        <p className="font-display font-extrabold text-[52px] leading-none" style={{ color: BLUE }}>
                          {s.value}
                        </p>
                        <p className="mt-[8px] text-[18px] text-slate-500">{s.label}</p>
                      </div>
                    ))}
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0 flex flex-col">
              <h3 className="font-display font-bold text-[30px]" style={{ color: NAVY }}>
                {settings.servicesTitle}
              </h3>
              <ul className="mt-[20px] space-y-[14px] text-[20px] text-slate-700">
                {settings.services
                  .filter(Boolean)
                  .slice(0, 7)
                  .map((s) => (
                    <li key={s} className="flex gap-[12px]">
                      <span className="mt-[11px] w-[8px] h-[8px] rounded-full shrink-0" style={{ background: BLUE }} />
                      {s}
                    </li>
                  ))}
              </ul>
              {settings.ownerName && (
                <div className="mt-auto flex items-center gap-[24px] rounded-[24px] bg-slate-50 border border-slate-100 p-[24px]">
                  {settings.ownerImage && (
                    <img src={settings.ownerImage} alt="" className="w-[110px] h-[110px] rounded-full object-cover object-top" />
                  )}
                  <div className="min-w-0">
                    <p className="font-display font-bold text-[28px]" style={{ color: NAVY }}>
                      {settings.ownerName}
                    </p>
                    <p className="text-[19px] font-semibold" style={{ color: BLUE }}>
                      {settings.ownerRole}
                    </p>
                    <p className="mt-[4px] text-[17px] text-slate-500">{contact.join(' · ')}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
          <PageFooter page={aboutPage} brand={brand} />
        </Sheet>

        {/* Projects */}
        {chosen.map((p, i) => (
          <ProjectSheet key={p.id} p={p} page={firstProjectPage + i} brand={brand} />
        ))}

        {/* Back cover */}
        <Sheet style={{ background: `linear-gradient(120deg, ${NAVY} 0%, #0B3A72 100%)` }}>
          <div className="absolute inset-[96px] flex items-center gap-[120px] text-white">
            <div className="flex-1">
              <img src={assetUrl('images/brand/logo-horizontal-white.png')} alt={brand} className="h-[70px] w-auto" />
              <h2 className="mt-[60px] font-display font-extrabold text-[96px] leading-[1]">Let&apos;s work together</h2>
              <p className="mt-[28px] max-w-[760px] text-[26px] leading-snug text-white/80">{settings.ctaText}</p>
            </div>
            <div className="w-[560px] shrink-0 rounded-[32px] bg-white/10 border border-white/20 p-[48px] space-y-[18px] text-[26px]">
              {settings.email && <p>{settings.email}</p>}
              {settings.phone && <p>{settings.phone}</p>}
              {settings.whatsapp && settings.whatsapp !== settings.phone && <p>WhatsApp: {settings.whatsapp}</p>}
              {settings.location && <p className="text-white/70">{settings.location}</p>}
              <p className="pt-[10px] font-semibold" style={{ color: '#7DD3FC' }}>
                {siteLabel}
              </p>
            </div>
          </div>
          <p className="absolute left-0 right-0 bottom-[40px] text-center text-[18px] text-white/50">
            Portfolio {yearLabel} · downloaded {todayLong}
          </p>
        </Sheet>
    </>
  );
};
