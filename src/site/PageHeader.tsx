import React from 'react';
import { ChevronRight } from 'lucide-react';
import { useSiteContent } from '../lib/SiteContentContext';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  /** extra breadcrumb step between Home and this page, e.g. Portfolio on a project page */
  parent?: { label: string; href: string };
  children?: React.ReactNode;
}

/** Blue banner at the top of every inner page (keeps the white navbar text readable). */
export const PageHeader: React.FC<PageHeaderProps> = ({ title, subtitle, parent, children }) => {
  const { settings } = useSiteContent().content;
  return (
    <section className="relative isolate overflow-hidden pt-32 sm:pt-36 pb-14 sm:pb-16">
      <img
        src={settings.heroImage}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 -z-20 w-full h-full object-cover"
      />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#0E4FA3]/75 via-[#1E88E5]/65 to-[#1E88E5]/80" />

      <div className="max-w-6xl mx-auto px-5 sm:px-8 text-white">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-white/80">
          <a href="./" className="hover:text-white">
            Home
          </a>
          {parent && (
            <>
              <ChevronRight className="w-3.5 h-3.5" />
              <a href={parent.href} className="hover:text-white">
                {parent.label}
              </a>
            </>
          )}
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-white font-semibold truncate max-w-[60vw]">{title}</span>
        </nav>
        <h1 className="mt-3 font-display font-extrabold text-3xl sm:text-5xl tracking-tight leading-[1.1]">{title}</h1>
        {subtitle && <p className="mt-3 max-w-2xl text-sm sm:text-base text-white/90 leading-relaxed">{subtitle}</p>}
        {children}
      </div>
    </section>
  );
};
