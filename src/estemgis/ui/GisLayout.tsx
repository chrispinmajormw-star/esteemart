import React, { useEffect, useState } from 'react';
import { ChevronDown, ExternalLink, Menu, X } from 'lucide-react';
import { GisMark, GisWordmark } from './Logo';
import { TAGLINE } from '../brand';
import { useAccount } from '../../site/useAccount';

// =====================================================================
// EstemGIS site frame: its own header and footer, tied to estemsol by a
// division bar and the footer. All links are absolute because EstemGIS
// pages live in folders (/estemgis/explore/ ...).
// =====================================================================

export const SOLUTIONS = [
  { slug: 'disaster-risk', label: 'Disaster risk and resilience' },
  { slug: 'environment', label: 'Environment' },
  { slug: 'agriculture', label: 'Agriculture' },
  { slug: 'land-planning', label: 'Land and development planning' },
  { slug: 'infrastructure', label: 'Infrastructure' },
];

const NAV = [
  { href: '/estemgis/explore/', label: 'Explorer' },
  { href: '/estemgis/data/', label: 'Data' },
  { href: '#solutions', label: 'Solutions' },
  { href: '/estemgis/services/', label: 'Services' },
  { href: '/estemgis/projects/', label: 'Projects' },
  { href: '/estemgis/learn/', label: 'Learn' },
  { href: '/estemgis/about/', label: 'About' },
];

export type GisPage = 'home' | 'explore' | 'data' | 'services' | 'projects' | 'learn' | 'about' | 'contact' | 'platform' | 'solution';

export const DivisionBar: React.FC = () => (
  <div className="bg-[#0C2A1E] text-[12px] text-[#B8CABF]">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 h-8 flex items-center gap-4 overflow-x-auto whitespace-nowrap">
      <span className="hidden sm:inline">An estemsol division</span>
      <a href="/" className="hover:text-white">estemsol</a>
      <a href="/training.html" className="hover:text-white">estemsol edu</a>
      <a href="/freelancers.html" className="hover:text-white">estemart</a>
      <span className="text-white font-semibold">EstemGIS</span>
    </div>
  </div>
);

export const GisHeader: React.FC<{ page: GisPage }> = ({ page }) => {
  const [open, setOpen] = useState(false);
  const [sol, setSol] = useState(false);
  const account = useAccount();
  useEffect(() => {
    const close = (e: KeyboardEvent) => e.key === 'Escape' && (setOpen(false), setSol(false));
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, []);
  const current = (href: string) => (page !== 'home' && href.includes(`/${page}/`)) || (page === 'solution' && href === '#solutions');
  return (
    <header className="sticky top-0 z-40 bg-white border-b border-[#D5DED8]">
      <DivisionBar />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-6">
        <a href="/estemgis/" aria-label="EstemGIS home">
          <GisWordmark />
        </a>
        <nav aria-label="EstemGIS" className="hidden lg:flex items-center gap-1 ml-2">
          {NAV.map((n) =>
            n.href === '#solutions' ? (
              <div key={n.label} className="relative" onMouseLeave={() => setSol(false)}>
                <button
                  type="button"
                  onClick={() => setSol((s) => !s)}
                  onMouseEnter={() => setSol(true)}
                  aria-expanded={sol}
                  className={`flex items-center gap-1 px-3 py-2 text-[14px] font-medium cursor-pointer ${current(n.href) ? 'text-[#123B2A]' : 'text-[#33433B] hover:text-[#123B2A]'}`}
                >
                  Solutions <ChevronDown className="w-3.5 h-3.5" />
                </button>
                {sol && (
                  <div className="absolute left-0 top-full pt-1 w-72">
                    <ul className="bg-white border border-[#D5DED8] shadow-xl py-2">
                      {SOLUTIONS.map((s) => (
                        <li key={s.slug}>
                          <a href={`/estemgis/solutions/${s.slug}/`} className="block px-4 py-2.5 text-[14px] text-[#182320] hover:bg-[#E9EFEB]">
                            {s.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <a
                key={n.href}
                href={n.href}
                aria-current={current(n.href) ? 'page' : undefined}
                className={`px-3 py-2 text-[14px] font-medium border-b-2 ${current(n.href) ? 'text-[#123B2A] border-[#2E8B57]' : 'text-[#33433B] border-transparent hover:text-[#123B2A]'}`}
              >
                {n.label}
              </a>
            )
          )}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <a href="/estemgis/contact/" className="hidden md:inline-flex px-4 py-2.5 text-[14px] font-semibold text-[#123B2A] border border-[#123B2A] hover:bg-[#123B2A] hover:text-white transition-colors">
            Start a project
          </a>
          <a href="/estemgis/explore/" className="hidden sm:inline-flex px-4 py-2.5 text-[14px] font-semibold bg-[#2E8B57] text-white hover:bg-[#22704A] transition-colors">
            Open the explorer
          </a>
          {!account.signedIn && (
            <a href="/account.html?next=/estemgis/explore/" className="hidden xl:inline px-2 text-[14px] text-[#33433B] hover:text-[#123B2A]">
              Sign in
            </a>
          )}
          <button type="button" onClick={() => setOpen(true)} className="lg:hidden w-10 h-10 flex items-center justify-center border border-[#D5DED8] cursor-pointer" aria-label="Open the menu" aria-expanded={open}>
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </div>
      {open && (
        <div className="lg:hidden fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="EstemGIS menu">
          <button type="button" className="absolute inset-0 bg-black/40 cursor-default" aria-label="Close the menu" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 right-0 w-[86%] max-w-sm bg-white flex flex-col">
            <div className="flex items-center justify-between px-4 h-16 border-b border-[#D5DED8]">
              <GisWordmark sub={false} />
              <button type="button" onClick={() => setOpen(false)} className="w-10 h-10 flex items-center justify-center cursor-pointer" aria-label="Close the menu">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav aria-label="EstemGIS" className="flex-1 overflow-y-auto p-3">
              {NAV.filter((n) => n.href !== '#solutions').map((n) => (
                <a key={n.href} href={n.href} className="block px-3 py-3 text-[15px] font-medium text-[#182320] border-b border-[#EEF2EF]">
                  {n.label}
                </a>
              ))}
              <p className="px-3 pt-5 pb-1 text-[12px] font-semibold text-[#55635C]">Solutions</p>
              {SOLUTIONS.map((s) => (
                <a key={s.slug} href={`/estemgis/solutions/${s.slug}/`} className="block px-3 py-2.5 text-[15px] text-[#182320]">
                  {s.label}
                </a>
              ))}
              <a href="/estemgis/contact/" className="block mt-5 mx-3 px-4 py-3 text-center text-[15px] font-semibold bg-[#123B2A] text-white">
                Start a project
              </a>
            </nav>
          </div>
        </div>
      )}
    </header>
  );
};

export const GisFooter: React.FC = () => (
  <footer className="bg-[#123B2A] text-[#B8CABF]">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid gap-10 md:grid-cols-[1.3fr_1fr_1fr_1fr]">
      <div>
        <GisWordmark dark />
        <p className="mt-4 text-[14px] text-[#DCE7E0] max-w-xs">{TAGLINE}</p>
        <p className="mt-2 text-[13px] max-w-xs">The Estemsol Geospatial Intelligence and Spatial Solutions Division, Blantyre, Malawi.</p>
      </div>
      {[
        ['Platform', [['/estemgis/explore/', 'Malawi GIS Explorer'], ['/estemgis/data/', 'Data catalogue'], ['/estemgis/platform/', 'Capabilities and status'], ['/estemgis/solutions/disaster-risk/', 'Disaster risk']]],
        ['Work with us', [['/estemgis/services/', 'GIS services'], ['/estemgis/projects/', 'Demonstrations'], ['/estemgis/contact/', 'Project inquiry'], ['/estemgis/learn/', 'Learn GIS']]],
        ['estemsol', [['/', 'estemsol consultancy'], ['/training.html', 'estemsol edu'], ['/freelancers.html', 'estemart'], ['/estemgis/about/', 'About EstemGIS']]],
      ].map(([title, links]) => (
        <div key={title as string}>
          <p className="text-[13px] font-semibold text-white">{title as string}</p>
          <ul className="mt-3 space-y-2 text-[14px]">
            {(links as string[][]).map(([href, label]) => (
              <li key={href}>
                <a href={href} className="hover:text-white">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
    <div className="border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col md:flex-row gap-3 md:items-center justify-between text-[12px]">
        <span className="flex items-center gap-2">
          <GisMark className="w-4 h-4" /> © {new Date().getFullYear()} estemsol. EstemGIS maps use open data; each layer shows its source and licence.
        </span>
        <span className="flex flex-wrap gap-4">
          <a href="/terms.html" className="hover:text-white">Terms</a>
          <a href="/privacy.html" className="hover:text-white">Privacy</a>
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-white">
            OpenStreetMap copyright <ExternalLink className="w-3 h-3" />
          </a>
        </span>
      </div>
    </div>
  </footer>
);

export const GisLayout: React.FC<{ page: GisPage; children: React.ReactNode }> = ({ page, children }) => (
  <div className="min-h-screen flex flex-col bg-[#F7F9F6]">
    <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-2 focus:px-4 focus:py-2 focus:bg-white">
      Skip to content
    </a>
    <GisHeader page={page} />
    <main id="main" className="flex-1">
      {children}
    </main>
    <GisFooter />
  </div>
);

/** section title used across EstemGIS pages */
export const SectionHead: React.FC<{ kicker?: string; title: string; lead?: string; dark?: boolean }> = ({ kicker, title, lead, dark }) => (
  <div className="max-w-3xl">
    {kicker && <p className={`text-[13px] font-semibold ${dark ? 'text-[#D6A44D]' : 'text-[#2E8B57]'}`}>{kicker}</p>}
    <h2 className={`mt-2 font-display font-bold text-[28px] sm:text-[34px] leading-[1.15] ${dark ? 'text-white' : 'text-[#123B2A]'}`}>{title}</h2>
    {lead && <p className={`mt-3 text-[16px] leading-relaxed ${dark ? 'text-[#C7D6CD]' : 'text-[#55635C]'}`}>{lead}</p>}
  </div>
);

export const btnGreen = 'inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#2E8B57] text-white text-[15px] font-semibold hover:bg-[#22704A] transition-colors';
export const btnGold = 'inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#D6A44D] text-[#182320] text-[15px] font-semibold hover:bg-[#E2B562] transition-colors';
export const btnLine = 'inline-flex items-center justify-center gap-2 px-5 py-3 border border-current text-[15px] font-semibold transition-colors';
