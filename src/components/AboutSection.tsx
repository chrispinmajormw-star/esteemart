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


/** About page: Our team. Edited in the dashboard (Settings → Hero & About → Our team). */
export const TeamSection: React.FC = () => {
  const { settings } = useSiteContent().content;
  const team = (settings.team || []).filter((m) => m.name.trim());
  if (team.length === 0) return null;
  const cols = team.length >= 3 ? 'md:grid-cols-2 lg:grid-cols-3' : team.length === 2 ? 'md:grid-cols-2' : 'max-w-md';

  return (
    <section className="bg-white pb-16 sm:pb-24">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <div className="border-t border-[#D6E4F3] mb-12 sm:mb-16" />
        <NodeLabel>Our team</NodeLabel>
        <h2 className="mt-4 font-display font-bold text-[28px] sm:text-[36px] leading-[1.15] tracking-[-0.02em] text-[#071C41]">
          The people behind {settings.brandName}
        </h2>

        <div className={`mt-10 grid grid-cols-1 ${cols} gap-8 lg:gap-10`}>
          {team.map((m) => (
            <article key={m.name} className="group flex flex-col">
              <div className="relative rounded-3xl overflow-hidden aspect-[4/5] md:aspect-square bg-[#E8F0F9]">
                {m.photo ? (
                  <img
                    src={m.photo}
                    alt={`${m.name}, ${m.role}`}
                    loading="lazy"
                    className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center font-display font-bold text-[64px] text-[#9CC9F0]">
                    {m.name
                      .split(/\s+/)
                      .map((w) => w[0])
                      .slice(0, 2)
                      .join('')}
                  </div>
                )}
                {/* name plate on the photo */}
                <div className="absolute inset-x-0 bottom-0 p-5 pt-16 bg-gradient-to-t from-[#040E24]/90 via-[#040E24]/50 to-transparent">
                  <p className="text-[13px] font-semibold text-[#5CD6FF]">{m.role}</p>
                  <h3 className="mt-0.5 font-display font-bold text-[22px] leading-tight text-white">{m.name}</h3>
                </div>
              </div>
              {m.bio && <p className="mt-5 text-[15px] leading-[1.7] text-[#1F2E4A]">{m.bio}</p>}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
