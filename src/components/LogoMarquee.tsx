import React from 'react';
import { ExternalLink } from 'lucide-react';
import type { LogoItem } from '../lib/content';
import { useSiteContent } from '../lib/SiteContentContext';

// Every logo sits in the same 160 × 64 px box (scaled to fit, never stretched).
// Recommended upload: 400 × 160 px transparent PNG (or SVG), logo centred.
const BOX = 'h-16 w-40';

/** Repeats the list so one copy is wide enough to fill the screen, then doubles it for a seamless loop */
function loopItems<T>(items: T[], minPerCopy = 8): T[] {
  if (items.length === 0) return [];
  const copy: T[] = [];
  while (copy.length < minPerCopy) copy.push(...items);
  return copy;
}

const Marquee: React.FC<{
  direction: 'left' | 'right';
  seconds: number;
  label: string;
  children: (copy: 0 | 1) => React.ReactNode;
}> = ({ direction, seconds, label, children }) => (
  <div className="marquee" role="region" aria-label={label}>
    <div
      className={`marquee-track ${direction === 'right' ? 'to-right' : ''}`}
      style={{ ['--marquee-duration' as string]: `${seconds}s` }}
    >
      <div className="flex items-stretch shrink-0">{children(0)}</div>
      {/* second identical copy makes the loop seamless; hidden from screen readers */}
      <div className="flex items-stretch shrink-0" aria-hidden="true">
        {children(1)}
      </div>
    </div>
  </div>
);

// ---------------------------------------------------------------------
// Apps & platforms (clickable) — under the hero
// ---------------------------------------------------------------------
export const AppShowcase: React.FC = () => {
  const apps = useSiteContent().content.appLogos ?? [];
  if (apps.length === 0) return null;
  const items = loopItems(apps);

  const card = (app: LogoItem, i: number, hidden: boolean) => (
    <a
      key={`${app.id}-${i}`}
      href={app.link || undefined}
      target="_blank"
      rel="noopener noreferrer"
      tabIndex={hidden ? -1 : undefined}
      title={app.tagline ? `${app.name}: ${app.tagline}` : `Open ${app.name}`}
      className="group mx-3 flex flex-col items-center justify-center gap-2 rounded-2xl bg-white border border-slate-200/80 px-6 py-4 shadow-card hover:shadow-float hover:border-sky-300 hover:-translate-y-0.5 transition-all"
    >
      <span className={`${BOX} flex items-center justify-center`}>
        <img src={app.logo} alt={hidden ? '' : `${app.name} logo`} loading="lazy" className="max-h-full max-w-full object-contain" />
      </span>
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#071C41] group-hover:text-[#0690CF]">
        {app.name}
        <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
      </span>
    </a>
  );

  return (
    <section className="py-12 sm:py-14 bg-white">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 text-center">
        <span className="inline-block px-3.5 py-1 rounded-full bg-[#EBF4FF] text-[#0690CF] text-xs font-semibold border border-[#CDE3FE]">
          Built by us
        </span>
        <h2 className="mt-3 font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-[#071C41]">
          Apps &amp; platforms we have created
        </h2>
        <p className="mt-2 text-sm text-slate-500">Click any logo to open the app.</p>
      </div>
      <div className="mt-8 max-w-6xl mx-auto px-5 sm:px-8">
        <Marquee direction="right" seconds={Math.max(25, items.length * 5)} label="Apps and platforms we have created">
          {(copy) => items.map((a, i) => card(a, i, copy === 1))}
        </Marquee>
      </div>
    </section>
  );
};

// ---------------------------------------------------------------------
// Client logos (no links) — on every page, above the footer banner
// ---------------------------------------------------------------------
export const ClientLogoStrip: React.FC = () => {
  const { clientLogos = [], settings } = useSiteContent().content;
  // Until logos are uploaded, fall back to the client names from Site Settings
  const names = settings.clients.filter((c) => c.trim());
  if (clientLogos.length === 0 && names.length === 0) return null;

  const usingLogos = clientLogos.length > 0;
  const items = usingLogos ? loopItems(clientLogos) : loopItems(names);

  return (
    <section className="py-12 sm:py-14 bg-white border-t border-slate-100">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 text-center">
        <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Our clients</p>
        <h2 className="mt-2 font-display font-extrabold text-xl sm:text-2xl tracking-tight text-[#071C41]">
          Trusted by businesses &amp; organisations
        </h2>
      </div>
      <div className="mt-8 max-w-6xl mx-auto px-5 sm:px-8">
        <Marquee direction="left" seconds={Math.max(25, items.length * 4)} label="Our clients">
          {(copy) =>
            usingLogos
              ? (items as LogoItem[]).map((c, i) => (
                  <div key={`${c.id}-${i}`} className={`mx-6 sm:mx-8 ${BOX} flex items-center justify-center`} title={c.name}>
                    <img
                      src={c.logo}
                      alt={copy === 1 ? '' : c.name}
                      loading="lazy"
                      className="max-h-full max-w-full object-contain grayscale opacity-70 hover:grayscale-0 hover:opacity-100 transition-all duration-300"
                    />
                  </div>
                ))
              : (items as string[]).map((name, i) => (
                  <span
                    key={`${name}-${i}`}
                    className="mx-3 px-5 py-2.5 rounded-full bg-[#F8FBFF] border border-sky-100 font-display font-bold text-sm text-[#071C41] whitespace-nowrap"
                  >
                    {name}
                  </span>
                ))
          }
        </Marquee>
      </div>
    </section>
  );
};
