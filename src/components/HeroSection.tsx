import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useSiteContent } from '../lib/SiteContentContext';
import { OrbitHub, SERVICE_NODES } from './OrbitHub';

interface HeroSectionProps {
  onOpenInquiry: (presetPackage?: string) => void;
}

/** Home hero: deep-space network grid, headline on the left, the estemsol orbit on the right */
export const HeroSection: React.FC<HeroSectionProps> = ({ onOpenInquiry }) => {
  const { settings, projects } = useSiteContent().content;
  const stats = settings.stats.filter((s) => s.value).slice(0, 3);
  const clients = new Set(projects.map((p) => p.client.trim()).filter(Boolean)).size;

  return (
    <section id="top" className="tech-surface relative isolate overflow-hidden pt-32 sm:pt-36 pb-16 sm:pb-24">
      <div className="relative z-10 max-w-6xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-6 items-center">
        {/* Text */}
        <div className="lg:col-span-6 hero-copy">
          <p className="inline-flex items-center gap-2.5 font-mono text-[12.5px] text-[#9CC9F0]">
            <span className="relative flex w-2 h-2">
              <span className="absolute inset-0 rounded-full bg-[#5CD6FF] animate-ping opacity-60 motion-reduce:hidden" />
              <span className="relative w-2 h-2 rounded-full bg-[#5CD6FF]" />
            </span>
            online · {settings.location || 'Malawi'}
          </p>

          <h1 className="mt-5 font-display font-bold text-[38px] sm:text-[48px] xl:text-[52px] leading-[1.06] text-balance tracking-[-0.025em] text-white">
            <span className="block lg:whitespace-nowrap">{settings.heroTitleLine1}</span>
            <span className="block lg:whitespace-nowrap">{settings.heroTitleLine2}</span>
          </h1>

          <p className="mt-6 text-[17px] leading-[1.65] text-[#B9CCE6] max-w-[34rem]">{settings.heroSubtitle}</p>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenInquiry()}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#0690CF] text-white text-[15px] font-semibold hover:bg-[#0aa3e6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5CD6FF] transition-colors cursor-pointer"
            >
              Start a project
              <ArrowRight className="w-4 h-4" />
            </button>
            <a
              href="portfolio.html"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-white/20 text-white text-[15px] font-semibold hover:border-[#5CD6FF]/70 hover:bg-white/5 transition-colors"
            >
              See our work
            </a>
          </div>

          {(stats.length > 0 || settings.reviewsCount || clients > 0) && (
            <dl className="mt-12 grid grid-cols-3 gap-6 max-w-md border-t border-white/10 pt-6">
              {(stats.length
                ? stats
                : [
                    settings.reviewsCount ? { value: settings.reviewsCount, label: settings.reviewsLabel } : null,
                    projects.length ? { value: String(projects.length), label: 'Projects delivered' } : null,
                    clients ? { value: String(clients), label: 'Clients served' } : null,
                  ].filter(Boolean)
              ).map((s) => (
                <div key={s!.label}>
                  <dt className="sr-only">{s!.label}</dt>
                  <dd className="font-display font-semibold text-[28px] text-white leading-none">{s!.value}</dd>
                  <dd className="mt-2 text-[13px] text-[#8FA9CB] leading-snug">{s!.label}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        {/* Orbit */}
        <div className="lg:col-span-6 flex justify-center">
          <div className="w-full max-w-[520px] hidden sm:block">
            <OrbitHub nodes={SERVICE_NODES} />
          </div>
          {/* Phones: a smaller orbit plus a plain list of services */}
          <div className="sm:hidden w-full">
            <div className="w-64 mx-auto">
              <OrbitHub nodes={SERVICE_NODES} compact />
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {SERVICE_NODES.map((n) => (
                <a
                  key={n.id}
                  href={n.href}
                  className="px-3 py-1.5 rounded-md text-[13px] text-white/90 bg-white/5 border border-white/10"
                >
                  {n.label}
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
