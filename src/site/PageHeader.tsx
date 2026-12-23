import React from 'react';
import { ChevronRight } from 'lucide-react';
import { assetUrl } from '../utils/assets';
import { SIDE_HOME, useSide } from './side';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  /** extra breadcrumb step between Home and this page, e.g. Portfolio on a project page */
  parent?: { label: string; href: string };
  /** shorter header for task pages (dashboards, forms), so the work starts higher up the screen */
  compact?: boolean;
  children?: React.ReactNode;
}

/** Deep-space header at the top of every inner page, with a quiet partial orbit from the logo. */
export const PageHeader: React.FC<PageHeaderProps> = ({ title, subtitle, parent, compact, children }) => {
  // on estemsol edu / market the header is taller (side strip + white bar) and the breadcrumb starts at that side
  const side = useSide();
  const root = SIDE_HOME[side];
  const top =
    side === 'main'
      ? compact ? 'pt-28 sm:pt-28 pb-8 sm:pb-9' : 'pt-32 sm:pt-36 pb-14 sm:pb-16'
      : compact ? 'pt-[8.5rem] pb-8 sm:pb-9' : 'pt-[9.5rem] sm:pt-40 pb-14 sm:pb-16';
  const showParent = parent && parent.href !== root.href;
  return (
  <section className={`tech-surface relative isolate overflow-hidden ${top}`}>
    {/* Partial orbit: the logo's arcs, cropped by the right edge */}
    <svg
      viewBox="0 0 600 600"
      aria-hidden="true"
      className="absolute -right-24 top-[58%] -translate-y-1/2 w-[440px] h-[440px] opacity-[0.18] pointer-events-none hidden md:block"
    >
      <circle cx="300" cy="300" r="128" fill="none" stroke="rgba(92,214,255,0.35)" strokeWidth="3" strokeLinecap="round" strokeDasharray="620 180" />
      <circle cx="300" cy="300" r="194" fill="none" stroke="#0690CF" strokeWidth="10" strokeLinecap="round" strokeDasharray="980 240" transform="rotate(70 300 300)" />
      <circle cx="300" cy="300" r="262" fill="none" stroke="rgba(92,214,255,0.3)" strokeWidth="3" strokeLinecap="round" strokeDasharray="1300 350" transform="rotate(105 300 300)" />
    </svg>
    <div className="hidden md:flex absolute right-[76px] top-[58%] -translate-y-1/2 w-24 h-24 rounded-full border border-[#0690CF]/40 items-center justify-center pointer-events-none opacity-[0.2]">
      <img src={assetUrl('images/brand/logo-mark-white.png')} alt="" aria-hidden="true" className="w-[58%] h-auto" />
    </div>

    <div className="relative z-10 max-w-6xl mx-auto px-5 sm:px-8 text-white">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13px] text-[#8FA9CB]">
        <a href={root.href} className="hover:text-white">
          {root.label}
        </a>
        {showParent && (
          <>
            <ChevronRight className="w-3.5 h-3.5" />
            <a href={parent!.href} className="hover:text-white">
              {parent!.label}
            </a>
          </>
        )}
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-white/90 font-medium truncate max-w-[60vw]">{title}</span>
      </nav>
      <h1 className={`mt-4 font-display font-bold tracking-[-0.025em] leading-[1.08] max-w-3xl ${compact ? 'text-[28px] sm:text-[34px]' : 'text-[34px] sm:text-[48px]'}`}>
        {title}
      </h1>
      {subtitle && <p className={`max-w-2xl text-[#B9CCE6] leading-[1.65] ${compact ? 'mt-2 text-[15px]' : 'mt-4 text-[16.5px]'}`}>{subtitle}</p>}
      {children}
    </div>
  </section>
);
};
