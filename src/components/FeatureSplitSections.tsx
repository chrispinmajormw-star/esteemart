import React from 'react';
import { CheckCircle2, ArrowRight, Facebook } from 'lucide-react';
import { useSiteContent } from '../lib/SiteContentContext';

interface FeatureSplitSectionsProps {
  onOpenInquiry: (presetPackage?: string) => void;
}

export const FeatureSplitSections: React.FC<FeatureSplitSectionsProps> = ({ onOpenInquiry }) => {
  const { content } = useSiteContent();
  const { settings, projects } = content;
  const stats = settings.stats.filter((s) => s.value || s.label).slice(0, 3);

  return (
    <section id="services" className="py-16 sm:py-24 bg-white">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 space-y-20 sm:space-y-28">
        {/* Row 1: About text + photo with stats card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-5">
            <span className="inline-block px-3.5 py-1 rounded-full bg-[#EBF4FF] text-[#1E88E5] text-xs font-semibold border border-[#CDE3FE]">
              {settings.aboutBadge}
            </span>
            <h2 className="mt-3 font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#0B1220] leading-[1.15]">
              {settings.aboutTitle}
            </h2>
            <p className="mt-3 text-sm sm:text-[15px] text-slate-500 leading-relaxed whitespace-pre-line">
              {settings.aboutText}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href="#work"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#0B1220] text-white text-xs font-semibold hover:bg-[#1E88E5] transition-colors"
              >
                Explore {projects.length > 0 ? `${projects.length} Projects` : 'Our Work'}
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
              {settings.facebookUrl && (
                <a
                  href={settings.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#1877F2]/10 text-[#1877F2] text-xs font-semibold hover:bg-[#1877F2]/20 transition-colors"
                >
                  <Facebook className="w-3.5 h-3.5" />
                  Follow on Facebook
                </a>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 relative">
            <div className="relative rounded-3xl overflow-hidden aspect-[4/3] shadow-card border border-slate-100 bg-sky-50">
              <img
                src={settings.aboutImage}
                alt={`${settings.brandName} studio`}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/20 via-transparent to-transparent" />
            </div>

            {stats.length > 0 && (
              <div className="mt-4 sm:mt-0 sm:absolute sm:bottom-6 sm:left-6 bg-white rounded-2xl p-5 shadow-float border border-sky-100">
                <div
                  className="grid gap-6"
                  style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}
                >
                  {stats.map((s) => (
                    <div key={s.label + s.value}>
                      <p className="font-display font-extrabold text-2xl text-[#0B1220]">{s.value}</p>
                      <p className="text-[11px] font-medium text-slate-500 leading-tight">{s.label}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Row 2: Owner photo + services checklist */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 relative order-2 lg:order-1">
            <div className="relative rounded-3xl overflow-hidden aspect-[4/4] sm:aspect-[4/3.6] shadow-card border border-slate-100 bg-sky-50">
              <img
                src={settings.ownerImage}
                alt={settings.ownerName || settings.ownerRole}
                className="w-full h-full object-cover object-top"
              />
            </div>

            {settings.ownerName && (
              <div className="mt-4 sm:mt-0 sm:absolute sm:bottom-6 sm:left-6 bg-white rounded-2xl px-5 py-4 shadow-float border border-sky-100">
                <p className="font-display font-bold text-base text-[#0B1220]">{settings.ownerName}</p>
                <p className="text-xs text-[#1E88E5] font-semibold">{settings.ownerRole}</p>
              </div>
            )}
          </div>

          <div className="lg:col-span-6 order-1 lg:order-2">
            <span className="inline-block px-3.5 py-1 rounded-full bg-[#EBF4FF] text-[#1E88E5] text-xs font-semibold border border-[#CDE3FE]">
              What We Do
            </span>
            <h2 className="mt-3 font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#0B1220] leading-[1.15]">
              {settings.servicesTitle}
            </h2>
            <p className="mt-3 text-sm sm:text-[15px] text-slate-500 leading-relaxed">
              {settings.servicesText}
            </p>

            <ul className="mt-6 space-y-3.5">
              {settings.services.filter(Boolean).map((service) => (
                <li key={service} className="flex items-start gap-3 text-sm text-slate-700">
                  <CheckCircle2 className="w-5 h-5 text-[#1E88E5] shrink-0 mt-0.5" />
                  <span>{service}</span>
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={() => onOpenInquiry()}
              className="mt-7 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#0B1220] text-white text-sm font-semibold hover:bg-[#1E88E5] transition-colors cursor-pointer"
            >
              Book a Creative Call
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
