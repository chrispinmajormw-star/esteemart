import React from 'react';
import { ArrowRight, ArrowUpRight, Check, Images, MessageSquareText, Tag } from 'lucide-react';
import { useInquiry } from '../site/Layout';

// =====================================================================
// "How we work": the three steps. Every piece inside the cards does
// something: start a brief, see prices, open a service, see our work,
// or book team training.
// =====================================================================

const row =
  'group w-full flex items-center justify-between gap-2 px-3 py-2 bg-[#F5F9FF] border border-slate-100 text-[12px] text-slate-600 text-left transition-colors hover:border-accent hover:bg-white hover:text-[#071C41] focus-visible:outline-2 focus-visible:outline-offset-2 cursor-pointer';
const tile =
  'block bg-[#F5F9FF] p-2.5 border border-sky-100 transition-colors hover:border-accent hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2';
const cta = 'mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent-ink hover:underline underline-offset-2 cursor-pointer';

export const ProcessSection: React.FC = () => {
  const openInquiry = useInquiry();
  return (
    <section id="process" className="py-16 sm:py-24 bg-white" aria-labelledby="process-h">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <div className="text-center max-w-xl mx-auto">
          <span className="inline-block px-3.5 py-1 bg-accent-soft text-accent-ink text-xs font-semibold border border-[#CDE3FE]">How We Work</span>
          <h2 id="process-h" className="mt-3 font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#0B1220]">
            Your Goals,
            <br />
            Built Into Working Solutions
          </h2>
          <p className="mt-3 text-sm sm:text-[15px] text-slate-500 leading-relaxed">
            Whether you need a web platform, mobile app, GIS map, management system, graphics, or IT &amp; AI training, we follow a clear three-step consultancy workflow. Start at any step below.
          </p>
        </div>

        <ol className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-7 pt-4">
          {/* 1. Discovery */}
          <li className="folder-card bg-[#A7D3F8] p-5 sm:p-6 shadow-card flex flex-col justify-between">
            <div className="bg-white/95 p-4 shadow-sm border border-white">
              <p className="text-xs font-bold text-[#0B1220] mb-3">Consultancy brief</p>
              <div className="space-y-2">
                <button type="button" className={row} onClick={() => openInquiry()}>
                  <span className="flex items-center gap-2"><MessageSquareText className="w-3.5 h-3.5 text-accent-ink" aria-hidden="true" /> Tell us your system or training goal</span>
                  <ArrowRight className="w-3.5 h-3.5 opacity-50 group-hover:opacity-100" aria-hidden="true" />
                </button>
                <a className={row} href="pricing.html">
                  <span className="flex items-center gap-2"><Tag className="w-3.5 h-3.5 text-accent-ink" aria-hidden="true" /> See packages and prices</span>
                  <span className="text-[10.5px] font-semibold text-accent-ink">MWK</span>
                </a>
                <button type="button" onClick={() => openInquiry('Not sure yet')} className="w-full px-3 py-2.5 bg-[#0B1220] text-white text-[12px] font-semibold text-center hover:bg-accent hover:text-on-accent transition-colors cursor-pointer">
                  Book a discovery session
                </button>
              </div>
            </div>
            <div className="mt-4 bg-white p-4 shadow-xs">
              <h3 className="font-display font-bold text-base text-[#0B1220]">1. Discovery &amp; Scoping</h3>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed">Share your requirements, data, or training goals and receive a clear timeline and fee proposal.</p>
              <button type="button" className={cta} onClick={() => openInquiry()}>Start a brief <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" /></button>
            </div>
          </li>

          {/* 2. Build */}
          <li className="folder-card bg-[#98C8F5] p-5 sm:p-6 shadow-card flex flex-col justify-between">
            <div className="bg-white/95 p-4 shadow-sm border border-white">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-bold text-[#0B1220]">What we build</span>
                <span className="px-2 py-0.5 bg-sky-50 text-accent-ink text-[10px] font-bold">Milestone reviews</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <a className={tile} href="services.html#view-websites">
                  <span className="text-[10px] text-slate-400">Websites &amp; apps</span>
                  <span className="block font-display font-extrabold text-sm text-[#0B1220] mt-0.5">Web / Apps</span>
                </a>
                <a className={tile} href="services.html#view-gis">
                  <span className="text-[10px] text-slate-400">Maps &amp; GIS</span>
                  <span className="block font-display font-extrabold text-sm text-[#0B1220] mt-0.5">GIS / Maps</span>
                </a>
                <a className={tile} href="services.html#view-dashboards">
                  <span className="text-[10px] text-slate-400">Data</span>
                  <span className="block font-display font-extrabold text-sm text-[#0B1220] mt-0.5">Dashboards</span>
                </a>
                <a className={tile} href="services.html#graphics">
                  <span className="text-[10px] text-slate-400">Visual &amp; UI</span>
                  <span className="flex items-center gap-1 mt-1.5" aria-label="Graphics design">
                    <span className="w-4 h-4 rounded-full bg-[#0E2A5C]" />
                    <span className="w-4 h-4 rounded-full bg-accent" />
                    <span className="w-4 h-4 rounded-full bg-[#93C5FD]" />
                  </span>
                </a>
              </div>
              <a href="portfolio.html" className={`mt-2.5 ${row}`}>
                <span className="flex items-center gap-2"><Images className="w-3.5 h-3.5 text-accent-ink" aria-hidden="true" /> See projects we have delivered</span>
                <ArrowUpRight className="w-3.5 h-3.5 opacity-50 group-hover:opacity-100" aria-hidden="true" />
              </a>
            </div>
            <div className="mt-4 bg-white p-4 shadow-xs">
              <h3 className="font-display font-bold text-base text-[#0B1220]">2. Architecture &amp; Build</h3>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed">We build your website, app, GIS map, dashboard, or graphics with regular milestone reviews.</p>
              <a className={cta} href="services.html">All services <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" /></a>
            </div>
          </li>

          {/* 3. Launch */}
          <li className="folder-card bg-[#A7D3F8] p-5 sm:p-6 shadow-card flex flex-col justify-between">
            <div className="bg-white/95 p-4 shadow-sm border border-white flex flex-col justify-between min-h-[154px]">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500">Launch &amp; handover</span>
                <span className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center" aria-hidden="true"><Check className="w-3 h-3" /></span>
              </div>
              <ul className="my-2 space-y-1 text-[12px] text-slate-600">
                {['Deployed and live', 'Source files and documentation', 'Your team trained to run it'].map((t) => (
                  <li key={t} className="flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" /> {t}</li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-1.5" aria-label="Explore by area">
                {([
                  ['Web', 'services.html#view-websites'],
                  ['Apps', 'services.html#view-mobile'],
                  ['GIS', 'estemgis/'],
                  ['AI training', 'training.html'],
                ] as const).map(([t, href]) => (
                  <a key={t} href={href} className="px-2.5 py-1 bg-slate-100 text-slate-700 text-[11px] font-semibold hover:bg-accent hover:text-on-accent transition-colors">
                    {t}
                  </a>
                ))}
              </div>
            </div>
            <div className="mt-4 bg-white p-4 shadow-xs">
              <h3 className="font-display font-bold text-base text-[#0B1220]">3. Launch &amp; Training</h3>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed">Deploy live with full source files, documentation, and hands-on team training or mentorship.</p>
              <a className={cta} href="training.html#corporate">Training for your team <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" /></a>
            </div>
          </li>
        </ol>
      </div>
    </section>
  );
};
