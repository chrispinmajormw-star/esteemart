import React from 'react';
import { useSiteContent } from '../lib/SiteContentContext';

/** Small label in the site's "network node" style */
export const NodeLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="inline-flex items-center gap-2.5 text-[14px] font-semibold text-[#0690CF]">
    <span className="relative flex w-2.5 h-2.5">
      <span className="absolute inset-0 rounded-full bg-[#0690CF]/25 scale-[1.8]" />
      <span className="relative w-2.5 h-2.5 rounded-full bg-[#0690CF]" />
    </span>
    {children}
  </p>
);

/** About page: vision, mission and what we stand for. All editable in the dashboard. */
export const VisionMission: React.FC = () => {
  const { settings } = useSiteContent().content;
  const values = (Array.isArray(settings.values) ? settings.values : []).filter((v) => v.title || v.text);
  if (!settings.visionText && !settings.missionText && values.length === 0) return null;

  return (
    <section className="relative bg-white pt-12 sm:pt-16 pb-16 sm:pb-24 overflow-hidden">
      {/* faint graticule, echoing the dark headers */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(rgba(6,144,207,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(6,144,207,0.06) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
          WebkitMaskImage: 'radial-gradient(ellipse 70% 60% at 20% 35%, #000 20%, transparent 75%)',
          maskImage: 'radial-gradient(ellipse 70% 60% at 20% 35%, #000 20%, transparent 75%)',
        }}
      />

      <div className="relative max-w-6xl mx-auto px-5 sm:px-8">
        <div className="border-t border-[#D6E4F3] mb-12 sm:mb-16" />
        {settings.visionText && (
          <div className="max-w-4xl">
            <NodeLabel>Our vision</NodeLabel>
            <p className="mt-5 font-display font-semibold text-[26px] sm:text-[36px] lg:text-[40px] leading-[1.22] tracking-[-0.02em] text-[#071C41] text-balance">
              {settings.visionText}
            </p>
          </div>
        )}

        {(settings.missionText || values.length > 0) && (
          <div className="mt-16 sm:mt-20 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
            {settings.missionText && (
              <div className="lg:col-span-5">
                <NodeLabel>Our mission</NodeLabel>
                <p className="mt-5 text-[19px] sm:text-[21px] leading-[1.6] text-[#1F2E4A]">{settings.missionText}</p>
              </div>
            )}

            {values.length > 0 && (
              <div className={settings.missionText ? 'lg:col-span-7' : 'lg:col-span-12'}>
                <NodeLabel>What we stand for</NodeLabel>
                <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-10">
                  {values.map((v) => (
                    <div key={v.title + v.text} className="border-t border-[#D6E4F3] py-6">
                      <dt className="font-display font-semibold text-[17px] text-[#071C41]">{v.title}</dt>
                      <dd className="mt-2 text-[15px] leading-[1.65] text-slate-600">{v.text}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
