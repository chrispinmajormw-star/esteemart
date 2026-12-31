import React, { useEffect, useRef, useState } from 'react';
import {
  Briefcase, CircleUserRound, ArrowUpRight, ChevronDown, CircleHelp, GraduationCap, Handshake, Images, Info, LayoutGrid, LogOut, Mail, Megaphone, Menu, ShieldCheck, Tag, Users, X, Settings, Globe2, Map as MapIcon, Database, Compass,
} from 'lucide-react';
import { useSiteContent } from '../lib/SiteContentContext';
import { NAV_MENU, NavChild, NavItem, PageKey } from '../site/pages';
import { supabase } from '../lib/supabase';
import { useAccount } from '../site/useAccount';
import { hasRole, teaches } from '../lib/roles';
import { SmartSearch } from './SmartSearch';
import { assetUrl } from '../utils/assets';
import { DIVISIONS } from '../site/DivisionLogo';

interface NavbarProps {
  active: PageKey;
  onOpenInquiry: (presetPackage?: string) => void;
}

const ICONS: Partial<Record<PageKey, React.ElementType>> = {
  services: LayoutGrid,
  training: GraduationCap,
  pricing: Tag,
  portfolio: Images,
  updates: Megaphone,
  about: Info,
  faq: CircleHelp,
  partner: Handshake,
  freelancers: Users,
  jobs: Briefcase,
  contact: Mail,
  estemgis: Globe2,
  'gis-explore': MapIcon,
  'gis-data': Database,
  'gis-services': Compass,
};

export const Navbar: React.FC<NavbarProps> = ({ active, onOpenInquiry }) => {
  const { content } = useSiteContent();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  // "Sign in" for visitors; once signed in, a compact Account menu (and the center Marketplace dropdown hides)
  const account = useAccount();
  const signedIn = account.signedIn;
  const accountHref = account.href;
  const accountLabel = account.label;
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const closeTimer = useRef<number | undefined>(undefined);
  const navRef = useRef<HTMLElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const lastPointer = useRef<string>('');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close dropdowns on Escape or a click outside
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenGroup(null);
        setAccountMenuOpen(false);
      }
    };
    const onClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setOpenGroup(null);
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) setAccountMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, []);

  // "Updates" only appears once you have posted something; empty groups disappear.
  const fullMenu: NavItem[] = NAV_MENU.map((item) =>
    item.kind === 'group'
      ? { ...item, children: item.children.filter((c) => c.key !== 'updates' || content.posts.length > 0) }
      : item
  ).filter((item) => item.kind === 'link' || item.children.length > 0);
  // On desktop, hide the center "Marketplace" dropdown when signed in so the top bar stays uncrowded.
  const menu: NavItem[] = fullMenu.filter(
    (item) => !(signedIn && item.kind === 'group' && item.label === 'Marketplace')
  );

  const isActive = (key: PageKey) => key === active || (active === 'project' && key === 'portfolio');
  const groupActive = (children: NavChild[]) => children.some((c) => isActive(c.key));

  const openNow = (label: string) => {
    window.clearTimeout(closeTimer.current);
    setOpenGroup(label);
  };
  const closeSoon = () => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpenGroup(null), 150);
  };

  // links sit in one rounded group in the middle; the current page is a filled pill
  const topLinkCls = (on: boolean, open = false) =>
    `inline-flex items-center gap-1 h-8 px-3 xl:px-3.5 rounded-full text-[13.5px] font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 ${
      scrolled
        ? on
          ? 'bg-white text-[#071C41] shadow-sm ring-1 ring-slate-200'
          : `text-slate-600 hover:text-[#071C41] hover:bg-white ${open ? 'bg-white text-[#071C41]' : ''}`
        : on
          ? 'bg-white/15 text-white'
          : `text-white/75 hover:text-white hover:bg-white/10 ${open ? 'bg-white/10 text-white' : ''}`
    }`;

  return (
    <header
      className={`fixed top-0 inset-x-0 z-40 transition-all duration-300 ${
        scrolled ? 'bg-white/90 backdrop-blur-md border-b border-slate-200/70 shadow-sm' : 'bg-transparent'
      }`}
    >
      {/* The estemsol areas: the same strip as on estemsol edu, estemart and EstemGIS. It folds away on scroll. */}
      <div className={`bg-[#071C41] text-[12px] overflow-hidden transition-all duration-300 ${scrolled ? 'max-h-0' : 'max-h-8'}`}>
        <nav aria-label="estemsol sites" className="max-w-6xl mx-auto px-5 sm:px-8 h-8 flex items-center gap-1 overflow-x-auto whitespace-nowrap">
          <a href="./" aria-current="page" className="relative h-full inline-flex items-center px-2.5 font-semibold text-white bg-white/10">
            estemsol
            <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5" style={{ backgroundColor: DIVISIONS.web.color }} />
          </a>
          {(
            [
              ['training.html', 'estemsol edu', 'edu'],
              ['freelancers.html', 'estemart', 'market'],
              ['estemgis/', 'EstemGIS', 'gis'],
            ] as const
          ).map(([href, label]) => (
            <a key={href} href={href} className="h-full inline-flex items-center px-2.5 font-semibold text-[#9FB6D6] hover:text-white">
              {label}
            </a>
          ))}
        </nav>
      </div>
      <div className={`max-w-6xl mx-auto px-5 sm:px-8 flex items-center justify-between gap-3 xl:gap-5 transition-all duration-300 ${scrolled ? 'py-2.5' : 'py-4'}`}>
        {/* Brand Logo */}
        <a href="./" className="flex items-center group shrink-0" aria-label={content.settings.brandName}>
          <img
            src={assetUrl(scrolled ? 'images/brand/logo-horizontal-color.png' : 'images/brand/logo-horizontal-white.png')}
            alt={`${content.settings.brandName} — Digital ideas. practical solutions`}
            className={`h-8 sm:h-9 w-auto object-contain transition-all duration-300 ${
              scrolled ? 'logo-on-light' : 'drop-shadow-[0_2px_10px_rgba(7,28,65,0.25)]'
            }`}
          />
          {/* on the light (scrolled) header in the dark look, the white logo */}
          {scrolled && <img src={assetUrl('images/brand/logo-horizontal-white.png')} alt="" aria-hidden="true" className="logo-on-dark h-8 sm:h-9 w-auto object-contain" />}
        </a>

        {/* Desktop menu */}
        <nav ref={navRef} aria-label="Main" className={`hidden lg:flex items-center gap-0.5 p-1 rounded-full border transition-colors ${scrolled ? 'border-slate-200 bg-slate-100/80' : 'border-white/15 bg-white/[0.06]'}`}>
          {/* the logo links home, so desktop doesn't need a separate Home item (the phone menu keeps it) */}
          {menu.filter((item) => !(item.kind === 'link' && item.page.key === 'home')).map((item) =>
            item.kind === 'link' ? (
              <a
                key={item.page.key}
                href={item.page.href}
                aria-current={isActive(item.page.key) ? 'page' : undefined}
                className={topLinkCls(isActive(item.page.key))}
              >
                {item.page.label}
              </a>
            ) : (
              <div
                key={item.label}
                className="relative"
                // Hover only for a real mouse; touch screens use tap instead
                onPointerEnter={(e) => e.pointerType === 'mouse' && openNow(item.label)}
                onPointerLeave={(e) => e.pointerType === 'mouse' && closeSoon()}
              >
                <button
                  type="button"
                  aria-haspopup="true"
                  aria-expanded={openGroup === item.label}
                  onPointerDown={(e) => (lastPointer.current = e.pointerType)}
                  onClick={(e) => {
                    // A mouse already opened it on hover: keep it open
                    if (lastPointer.current === 'mouse' && e.detail > 0) return openNow(item.label);
                    // Tap or keyboard (Enter/Space): open / close
                    setOpenGroup((g) => (g === item.label ? null : item.label));
                  }}
                  className={topLinkCls(groupActive(item.children), openGroup === item.label)}
                >
                  {item.label}
                  <ChevronDown
                    className={`w-3.5 h-3.5 opacity-70 transition-transform ${openGroup === item.label ? 'rotate-180' : ''}`}
                  />
                </button>

                {openGroup === item.label && (
                  <div className="absolute left-1/2 -translate-x-1/2 top-full pt-3">
                    <div className="w-80 bg-white shadow-float border border-slate-100 p-2 rounded-2xl">
                      {item.children.map((c) => {
                        const Icon = ICONS[c.key] ?? LayoutGrid;
                        const on = isActive(c.key);
                        return (
                          <a
                            key={c.key}
                            href={c.href}
                            aria-current={on ? 'page' : undefined}
                            onClick={() => setOpenGroup(null)}
                            className={`flex items-start gap-3 p-3 rounded-xl transition-colors ${
                              on ? 'bg-sky-50' : 'hover:bg-slate-50'
                            }`}
                          >
                            <span
                              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                                on ? 'bg-accent text-on-accent' : 'bg-accent-soft text-accent-ink'
                              }`}
                            >
                              <Icon className="w-4.5 h-4.5" />
                            </span>
                            <span>
                              <span className={`block text-sm font-semibold ${on ? 'text-accent-ink' : 'text-[#071C41]'}`}>
                                {c.label}
                              </span>
                              <span className="block text-xs text-slate-500 leading-snug mt-0.5">{c.description}</span>
                            </span>
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )
          )}
        </nav>

        {/* Right CTA */}
        <div className="hidden lg:flex items-center gap-2 shrink-0">
          <SmartSearch side="main" variant="button" tone={scrolled ? 'dark' : 'light'} hotkey />
          {signedIn ? (
            <div ref={accountRef} className="relative">
              <button
                type="button"
                aria-haspopup="true"
                aria-expanded={accountMenuOpen}
                onClick={() => setAccountMenuOpen((o) => !o)}
                aria-label={`Your account${account.first ? `: ${account.first}` : ''}`}
                title={account.name || 'Your account'}
                className={`inline-flex items-center gap-1.5 h-9 pl-1 pr-2 xl:pr-2.5 rounded-full border text-[13.5px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  scrolled
                    ? 'border-slate-200 text-[#071C41] hover:bg-slate-100'
                    : 'border-white/20 text-white hover:bg-white/10'
                } ${accountMenuOpen ? (scrolled ? 'bg-slate-100' : 'bg-white/10') : ''}`}
              >
                <span className="w-7 h-7 rounded-full bg-accent text-on-accent flex items-center justify-center text-[12.5px] font-bold uppercase shrink-0" aria-hidden="true">
                  {(account.first || '?').slice(0, 1)}
                </span>
                <span className="hidden xl:inline max-w-[110px] truncate">{account.first || 'Account'}</span>
                <ChevronDown className={`w-3.5 h-3.5 opacity-70 transition-transform ${accountMenuOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
              {accountMenuOpen && (
                <div className="absolute right-0 top-full pt-3">
                  <div className="w-64 bg-white shadow-float border border-slate-100 p-2 rounded-2xl overflow-hidden">
                    <div className="px-3 py-2.5 -mx-2 -mt-2 mb-2 bg-[#071C41] text-white">
                      <p className="font-semibold text-[14.5px] truncate">{account.name || 'Your account'}</p>
                      {account.email && <p className="text-[12.5px] text-[#9FB6D6] truncate">{account.email}</p>}
                    </div>
                    <a
                      href={accountHref}
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2.5 text-sm font-semibold text-[#071C41] bg-accent-soft hover:bg-sky-100 transition-colors"
                    >
                      <ShieldCheck className="w-4 h-4 text-accent-ink" />
                      <span>{accountLabel}</span>
                    </a>
                    <a
                      href="settings.html"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-[#071C41]"
                    >
                      <Settings className="w-4 h-4 text-accent-ink" />
                      <span>Account settings</span>
                    </a>
                    <div className="my-1.5 border-t border-slate-100" />
                    <p className="px-3 pt-0.5 pb-1 text-[11.5px] font-semibold text-slate-500">Your areas</p>
                    {[
                      [account.role === 'instructor' || (teaches(account.roles) && !hasRole(account.roles, 'edu', 'student')) ? 'teach.html' : 'learn.html', 'estemsol edu'],
                      ['market.html', 'estemart'],
                      ['estemgis/account/', 'EstemGIS'],
                    ].map(([href, l]) => (
                      <a key={href} href={href} onClick={() => setAccountMenuOpen(false)} className="block px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-[#071C41]">
                        {l}
                      </a>
                    ))}
                    <div className="my-1.5 border-t border-slate-100" />
                    <a
                      href="freelancers.html"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-[#071C41]"
                    >
                      <Users className="w-4 h-4 text-accent-ink" />
                      <span>Find freelancers</span>
                    </a>
                    <a
                      href="jobs.html"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-[#071C41]"
                    >
                      <Briefcase className="w-4 h-4 text-accent-ink" />
                      <span>Joboard</span>
                    </a>
                    <div className="my-1.5 border-t border-slate-100" />
                    <button
                      type="button"
                      onClick={async () => {
                        setAccountMenuOpen(false);
                        await supabase?.auth.signOut();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <a
              href={accountHref}
              title={accountLabel}
              className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-full border text-[13.5px] font-semibold whitespace-nowrap transition-colors ${scrolled ? 'border-slate-200 text-[#071C41] hover:bg-slate-100' : 'border-white/20 text-white hover:bg-white/10'}`}
            >
              <CircleUserRound className="w-[18px] h-[18px]" aria-hidden="true" />
              <span className="sr-only xl:not-sr-only">{accountLabel}</span>
            </a>
          )}
          <button
            type="button"
            onClick={() => onOpenInquiry()}
            className="inline-flex items-center gap-1.5 h-9 pl-4 pr-3.5 rounded-full bg-accent text-on-accent text-[13.5px] font-semibold whitespace-nowrap transition-colors cursor-pointer hover:bg-accent-strong shadow-sm"
          >
            Start a project
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Mobile Controls */}
        <div className="lg:hidden flex items-center gap-2">
          <SmartSearch side="main" variant="button" tone={scrolled ? 'dark' : 'light'} />
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className={`w-9 h-9 flex items-center justify-center rounded-full border transition-colors cursor-pointer ${
              scrolled ? 'border-slate-200 text-[#071C41] hover:bg-slate-100' : 'border-white/20 text-white hover:bg-white/10'
            }`}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer: same groups, with small headings */}
      {mobileOpen && (
        <div className="lg:hidden mx-4 mt-2 bg-white shadow-float border border-slate-100 p-3 max-h-[80vh] overflow-y-auto">
          {fullMenu.map((item, i) =>
            item.kind === 'link' ? (
              <a
                key={item.page.key}
                href={item.page.href}
                onClick={() => setMobileOpen(false)}
                className={`block px-3 py-2.5 text-sm font-semibold hover:bg-sky-50 hover:text-accent-ink ${
                  i > 0 ? 'mt-2 border-t border-slate-100 pt-3' : ''
                } ${
                  isActive(item.page.key) ? 'bg-sky-50 text-accent-ink' : 'text-[#071C41]'
                }`}
              >
                {item.page.label}
              </a>
            ) : (
              <div key={item.label} className="mt-2 pt-2 border-t border-slate-100">
                <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">{item.label}</p>
                {item.children.map((c) => {
                  const Icon = ICONS[c.key] ?? LayoutGrid;
                  const on = isActive(c.key);
                  return (
                    <a
                      key={c.key}
                      href={c.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-3 px-3 py-2.5 text-sm font-medium hover:bg-sky-50 hover:text-accent-ink ${
                        on ? 'bg-sky-50 text-accent-ink' : 'text-slate-700'
                      }`}
                    >
                      <Icon className="w-4 h-4 text-accent-ink" />
                      {c.label}
                    </a>
                  );
                })}
              </div>
            )
          )}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenInquiry();
            }}
            className="mt-3 w-full py-2.5 bg-[#071C41] text-white text-sm font-semibold cursor-pointer"
          >
            Start a Project
          </button>
          <a href={accountHref} className="mt-2 block w-full py-2.5 border border-[#D6E4F3] text-center text-sm font-semibold text-[#071C41]">
            {accountLabel}
          </a>
          {signedIn && (
            <a href="settings.html" className="mt-2 block w-full py-2.5 border border-[#D6E4F3] text-center text-sm font-semibold text-[#071C41]">
              Account settings{account.name ? ` (${account.name})` : ''}
            </a>
          )}
          {signedIn && (
            <button
              type="button"
              onClick={async () => {
                setMobileOpen(false);
                await supabase?.auth.signOut();
              }}
              className="mt-2 w-full py-2.5 text-center text-sm font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
            >
              Sign out
            </button>
          )}
        </div>
      )}
    </header>
  );
};
