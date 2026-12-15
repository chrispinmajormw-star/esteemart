import React, { useMemo } from 'react';
import { ArrowUpRight, CheckCircle2, ExternalLink, ImageIcon, Play } from 'lucide-react';
import type { Project } from '../lib/content';
import { projectUrl } from '../site/pages';
import { GRAPHICS_SERVICES, projectMatchesGraphicsService } from '../data/graphicsServices';

interface Props {
  projects: Project[];
  activeId: string;
  onChange: (id: string) => void;
  onRequest: (inquiryKey: string) => void;
}

/** Sub-tabs inside "Graphics & Brand Design" on the Services page */
export const GraphicsServiceTabs: React.FC<Props> = ({ projects, activeId, onChange, onRequest }) => {
  const active = GRAPHICS_SERVICES.find((s) => s.id === activeId) ?? GRAPHICS_SERVICES[0]!;

  const counts = useMemo(
    () =>
      Object.fromEntries(
        GRAPHICS_SERVICES.map((s) => [s.id, projects.filter((p) => projectMatchesGraphicsService(p, s)).length])
      ),
    [projects]
  );
  const work = useMemo(() => projects.filter((p) => projectMatchesGraphicsService(p, active)), [projects, active]);

  return (
    <div className="mt-6">
      {/* Tab bar */}
      <div role="tablist" aria-label="Graphics services" className="flex gap-2 overflow-x-auto md:flex-wrap md:overflow-visible pb-2 -mx-1 px-1">
        {GRAPHICS_SERVICES.map((s) => {
          const Icon = s.icon;
          const on = s.id === active.id;
          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              id={`graphics-tab-${s.id}`}
              aria-selected={on}
              aria-controls="graphics-panel"
              onClick={() => onChange(s.id)}
              className={`shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                on
                  ? 'bg-[#0690CF] text-white border-[#0690CF] shadow-sm'
                  : 'bg-[#F8FBFF] text-slate-600 border-sky-100 hover:border-sky-300 hover:text-[#071C41]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {s.label}
              {counts[s.id]! > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    on ? 'bg-white/25 text-white' : 'bg-white text-slate-500 border border-slate-200'
                  }`}
                >
                  {counts[s.id]}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Panel */}
      <div id="graphics-panel" role="tabpanel" aria-labelledby={`graphics-tab-${active.id}`} className="mt-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="flex items-start gap-3 max-w-2xl">
            <div className="w-10 h-10 rounded-xl bg-[#EBF4FF] text-[#0690CF] flex items-center justify-center shrink-0">
              <active.icon className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-display font-bold text-lg text-[#071C41]">{active.label}</h4>
              <p className="mt-1 text-sm text-slate-500 leading-relaxed">{active.summary}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onRequest(`Graphics & Brand Design: ${active.label}`)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#071C41] text-white text-xs sm:text-sm font-semibold hover:bg-[#0690CF] transition-colors shrink-0 self-start cursor-pointer"
          >
            Request {active.label}
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>

        <h5 className="mt-6 text-xs font-bold text-slate-400 uppercase tracking-wider">What we do</h5>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {active.examples.map((item) => (
            <div key={item} className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-[#F8FBFF] border border-sky-100/80">
              <CheckCircle2 className="w-4 h-4 text-[#0690CF] shrink-0 mt-0.5" />
              <span className="text-sm text-[#071C41] font-medium">{item}</span>
            </div>
          ))}
        </div>

        <div className="mt-8 flex items-center justify-between gap-4">
          <h5 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            {active.label} portfolio ({work.length})
          </h5>
          <a
            href="portfolio.html"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0690CF] hover:text-[#071C41] transition-colors"
          >
            All portfolio work
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>

        {work.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-dashed border-sky-200 bg-[#F8FBFF] p-6 text-center">
            <p className="text-sm font-semibold text-[#071C41]">New {active.label.toLowerCase()} samples coming soon.</p>
            <p className="mt-1 text-xs text-slate-500">
              Request a consultation and we&apos;ll share relevant samples during your briefing.
            </p>
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-2 md:grid-cols-3 gap-4">
            {work.map((p) => (
              <div key={p.id} className="group rounded-2xl border border-slate-200/80 bg-white overflow-hidden flex flex-col">
                <a href={projectUrl(p.id)} className="relative block aspect-[4/3] bg-slate-100 overflow-hidden">
                  {active.id === 'videos' && (
                    <span className="absolute inset-0 z-10 flex items-center justify-center">
                      <span className="w-11 h-11 rounded-full bg-black/55 text-white flex items-center justify-center">
                        <Play className="w-5 h-5 ml-0.5" fill="currentColor" />
                      </span>
                    </span>
                  )}
                  {p.image ? (
                    <img
                      src={p.image}
                      alt={p.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <span className="w-full h-full flex items-center justify-center text-slate-300">
                      <ImageIcon className="w-8 h-8" />
                    </span>
                  )}
                </a>
                <div className="p-3 flex-1 flex flex-col">
                  <p className="text-[11px] font-semibold text-[#0690CF] truncate">
                    {[p.client, p.year].filter(Boolean).join(' • ') || p.category}
                  </p>
                  <a href={projectUrl(p.id)} className="mt-0.5 font-display font-bold text-sm text-[#071C41] hover:text-[#0690CF] truncate">
                    {p.title}
                  </a>
                  <div className="mt-auto pt-2 flex items-center gap-3">
                    <a href={projectUrl(p.id)} className="inline-flex items-center gap-1 text-[11px] font-bold text-[#071C41] hover:text-[#0690CF]">
                      View <ArrowUpRight className="w-3 h-3" />
                    </a>
                    {p.linkUrl && (
                      <a
                        href={p.linkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0690CF] hover:text-[#071C41]"
                      >
                        {active.id === 'videos' ? 'Watch' : 'Open'} <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
