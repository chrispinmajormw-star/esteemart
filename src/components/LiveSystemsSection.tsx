import React from 'react';
import { ExternalLink, Globe, Sparkles } from 'lucide-react';
import { useSiteContent } from '../lib/SiteContentContext';

const BADGE_COLORS = ['#1E88E5', '#059669', '#7C3AED', '#0284C7', '#0D9488', '#2563EB'];

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || 'ES';

/**
 * Showcases running systems, platforms, and products created by Esteemart,
 * each with its own logo and live URL (editable from Dashboard -> Site Settings).
 */
export const LiveSystemsSection: React.FC = () => {
  const { content } = useSiteContent();
  const systems = (content.settings.liveSystems || []).filter((sys) => sys.name.trim());
  if (systems.length === 0) return null;

  return (
    <section id="live-systems" className="py-16 sm:py-24 bg-white">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold border border-emerald-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Currently Running
            </span>
            <h2 className="mt-3 font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#0B1220]">
              Live Systems &amp; Platforms
            </h2>
            <p className="mt-3 text-sm sm:text-[15px] text-slate-500 leading-relaxed">
              Explore websites, GIS portals, management systems, and dashboards we have built that are actively running today.
            </p>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {systems.map((sys, idx) => {
            const hasUrl = Boolean(sys.url && sys.url.trim());
            const href = hasUrl
              ? sys.url.startsWith('http://') || sys.url.startsWith('https://')
                ? sys.url
                : `https://${sys.url}`
              : undefined;

            return (
              <div
                key={`${sys.name}-${idx}`}
                className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-card hover:shadow-float hover:-translate-y-0.5 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    {/* System Logo */}
                    <div className="w-14 h-14 rounded-2xl border border-slate-100 bg-[#F8FBFF] flex items-center justify-center overflow-hidden shrink-0 shadow-xs">
                      {sys.logo ? (
                        <img
                          src={sys.logo}
                          alt={`${sys.name} logo`}
                          className="w-full h-full object-contain p-1.5"
                        />
                      ) : (
                        <span
                          className="w-full h-full flex items-center justify-center text-white font-display font-extrabold text-base"
                          style={{ backgroundColor: BADGE_COLORS[idx % BADGE_COLORS.length] }}
                        >
                          {initialsOf(sys.name)}
                        </span>
                      )}
                    </div>

                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold border border-emerald-100">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      Live
                    </span>
                  </div>

                  {sys.category && (
                    <p className="mt-4 text-[11px] font-bold uppercase tracking-wider text-[#1E88E5]">
                      {sys.category}
                    </p>
                  )}
                  <h3 className="mt-1 font-display font-bold text-lg text-[#0B1220] leading-snug">
                    {sys.name}
                  </h3>
                  {sys.description && (
                    <p className="mt-2 text-xs text-slate-500 leading-relaxed">{sys.description}</p>
                  )}
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                  {href ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#0B1220] text-white text-xs font-semibold hover:bg-[#1E88E5] transition-colors"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      Visit Live System
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  ) : (
                    <a href="contact.html" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0690CF] hover:underline">
                      <Sparkles className="w-3.5 h-3.5" />
                      Ask us for a demo
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
