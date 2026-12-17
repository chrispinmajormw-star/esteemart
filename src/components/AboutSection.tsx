import React from 'react';
import { ArrowRight, Facebook } from 'lucide-react';
import { useSiteContent } from '../lib/SiteContentContext';
import { NodeLabel } from './VisionMission';
import { ProcessFlow } from './ProcessFlow';

/** About us: who we are and what we do, the numbers, and the How-we-work flow beside it. */
export const AboutSection: React.FC = () => {
  const { content } = useSiteContent();
  const { settings } = content;
  const stats = settings.stats.filter((s) => s.value || s.label).slice(0, 3);

  return (
    <section className="pt-16 sm:pt-24 pb-4 bg-white">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        {/* About us: who we are and what we do */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
          <div className="lg:col-span-6">
            <NodeLabel>{settings.aboutBadge || 'About us'}</NodeLabel>
            <h2 className="mt-5 font-display font-bold text-[30px] sm:text-[40px] tracking-[-0.025em] text-[#071C41] leading-[1.15] text-balance">
              {settings.aboutTitle}
            </h2>
            <p className="mt-5 text-[17px] sm:text-[18px] text-[#1F2E4A] leading-[1.7] whitespace-pre-line max-w-[44rem]">
              {settings.aboutText}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="portfolio.html"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#071C41] text-white text-[14px] font-semibold hover:bg-[#0690CF] transition-colors"
              >
                See our work
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="services.html"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#D6E4F3] text-[#071C41] text-[14px] font-semibold hover:border-[#0690CF] transition-colors"
              >
                Our services
              </a>
              {settings.facebookUrl && (
                <a
                  href={settings.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-[#1877F2] text-[14px] font-semibold hover:bg-[#1877F2]/10 transition-colors"
                >
                  <Facebook className="w-4 h-4" />
                  Follow on Facebook
                </a>
              )}
            </div>
            {stats.length > 0 && (
              <dl className="mt-10 grid grid-cols-3 gap-x-6 max-w-xl">
                {stats.map((s) => (
                  <div key={s.label + s.value} className="border-t border-[#D6E4F3] pt-5 flex flex-col-reverse justify-end">
                    <dt className="mt-2 text-[14px] text-slate-600 leading-snug">{s.label}</dt>
                    <dd className="font-display font-bold text-[28px] sm:text-[34px] text-[#071C41] leading-none">{s.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>

          <div className="lg:col-span-6">
            <ProcessFlow />
          </div>
        </div>

      </div>
    </section>
  );
};


/** Founder / principal consultant card. Shown only when a name is set in the dashboard. */
export const FounderCard: React.FC = () => {
  const { settings } = useSiteContent().content;
  if (!settings.ownerName) return null;
  return (
    <section className="pb-16 sm:pb-24 bg-white">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center bg-[#F8FBFF] border border-sky-100 rounded-3xl p-6 sm:p-8">
            <div className="md:col-span-4">
              <div className="rounded-2xl overflow-hidden aspect-square bg-sky-50">
                <img
                  src={settings.ownerImage}
                  alt={settings.ownerName}
                  className="w-full h-full object-cover object-top"
                />
              </div>
            </div>
            <div className="md:col-span-8">
              <span className="text-xs font-semibold text-[#1E88E5]">{settings.ownerRole}</span>
              <h3 className="mt-1 font-display font-extrabold text-2xl sm:text-3xl text-[#0B1220]">
                {settings.ownerName}
              </h3>
              <p className="mt-3 text-sm sm:text-[15px] text-slate-500 leading-relaxed">
                {settings.servicesText}
              </p>
            </div>
          </div>
      </div>
    </section>
  );
};
