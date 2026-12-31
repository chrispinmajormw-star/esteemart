import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Camera,
  ChevronDown,
  CircleUserRound,
  Code2,
  Globe2,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  Monitor,
  Palette,
  PenLine,
  Satellite,
  ShieldAlert,
  Smartphone,
  Sprout,
  Users,
  X,
 Settings } from 'lucide-react';
import { assetUrl } from '../utils/assets';
import { COURSE_CATEGORIES, DEFAULT_COURSES } from '../data/courses';
import { MARKET_CATEGORIES } from '../lib/market';
import { useAccount, signOut } from '../site/useAccount';
import { SIDE_HOME } from '../site/side';
import { SmartSearch } from './SmartSearch';
import { NotificationsBell } from './lms/NotificationsBell';
import { ThemeChooser } from '../site/ThemeChooser';

// =====================================================================
// Header for the two sub-brands: estemsol edu (training) and estemart
// (online marketplace for freelancers + Joboard). Same estemsol colours,
// solid white bar with search, and a thin strip on top to switch sides.
// =====================================================================

type SubSide = 'edu' | 'market';

export const COURSE_CATEGORY_ICONS: Record<string, React.ElementType> = {
  'GIS & Geospatial Technology': Map,
  'Remote Sensing & Earth Observation': Satellite,
  'Data Analysis & Research': BarChart3,
  'Disaster Risk & Environment': ShieldAlert,
  'Graphic Design & Visual Communication': Palette,
  'Web, Dashboards & Digital Technology': Monitor,
  'Professional Development': Sprout,
};

export const MARKET_ICONS: Record<string, React.ElementType> = {
  Websites: Globe2,
  'Mobile Apps': Smartphone,
  'GIS & Maps': Map,
  'Management Systems': LayoutDashboard,
  Dashboards: BarChart3,
  'Graphics Designing': Palette,
  'Video & Photography': Camera,
  'Writing & Translation': PenLine,
  'Data & Research': BarChart3,
  'IT, AI & Training': Code2,
};

const CONFIG: Record<
  SubSide,
  {
    tag: string;
    tagClass: string;
    links: { label: string; href: string }[];
    join: { label: string; href: string };
  }
> = {
  edu: {
    tag: 'edu',
    tagClass: 'bg-[#0690CF]',
    links: [
      { label: 'For organisations', href: 'training.html#corporate' },
      { label: 'Teach on estemsol', href: 'account.html?as=instructor' },
    ],
    join: { label: 'Join for free', href: 'account.html?as=student' },
  },
  market: {
    tag: 'estemart',
    tagClass: 'bg-[#0F9D76]',
    links: [
      { label: 'Joboard', href: 'jobs.html' },
      { label: 'Post a job', href: 'market.html#post-job' },
    ],
    join: { label: 'Join as freelancer', href: 'account.html?as=freelancer' },
  },
};

const SWITCH: { side: 'main' | SubSide | 'gis'; label: string; href: string }[] = [
  { side: 'main', label: 'estemsol', href: './' },
  { side: 'edu', label: 'estemsol edu', href: SIDE_HOME.edu.href },
  { side: 'market', label: 'estemart', href: SIDE_HOME.market.href },
  { side: 'gis', label: 'EstemGIS', href: 'estemgis/' },
];

const courseCount = (cat: string) => DEFAULT_COURSES.filter((c) => c.category === cat).length;

interface SideNavbarProps {
  side: SubSide;
  onOpenInquiry: () => void;
}

export const SideNavbar: React.FC<SideNavbarProps> = ({ side, onOpenInquiry }) => {
  const cfg = CONFIG[side];
  const account = useAccount(side);
  const [scrolled, setScrolled] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const exploreRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExploreOpen(false);
        setAccountOpen(false);
      }
    };
    const onDown = (e: MouseEvent) => {
      if (exploreRef.current && !exploreRef.current.contains(e.target as Node)) setExploreOpen(false);
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) setAccountOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, []);

  const explore =
    side === 'edu'
      ? COURSE_CATEGORIES.map((c) => ({
          label: c,
          note: `${courseCount(c)} courses`,
          href: `training.html?cat=${encodeURIComponent(c)}#courses`,
          icon: COURSE_CATEGORY_ICONS[c] ?? GraduationCap,
        }))
      : MARKET_CATEGORIES.filter((c) => c !== 'Other').map((c) => ({
          label: c,
          note: 'Find freelancers',
          href: `freelancers.html?category=${encodeURIComponent(c)}`,
          icon: MARKET_ICONS[c] ?? Users,
        }));
  const exploreFooter =
    side === 'edu'
      ? [
          { label: `Browse all ${DEFAULT_COURSES.length} courses`, href: 'training.html#courses' },
          { label: 'Training for organisations', href: 'training.html#corporate' },
        ]
      : [
          { label: 'All freelancers', href: 'freelancers.html' },
          { label: 'Open jobs on the Joboard', href: 'jobs.html' },
        ];

  const here = window.location.pathname.split('/').pop() || '';
  const linkOn = (href: string) => href.split('#')[0] === here && !href.includes('#');

  return (
    <header className="fixed top-0 inset-x-0 z-40">
      {/* Side switcher strip */}
      <div className="bg-[#071C41] text-[12px] sm:text-[12.5px]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-9 flex items-center justify-between gap-3">
          <nav aria-label="estemsol sites" className="flex items-center gap-1 h-full overflow-x-auto whitespace-nowrap">
            {SWITCH.map((s) => {
              const on = s.side === side;
              return (
                <a
                  key={s.side}
                  href={s.href}
                  aria-current={on ? 'page' : undefined}
                  className={`relative h-full inline-flex items-center px-2.5 font-semibold shrink-0 transition-colors ${
                    on ? 'text-white bg-white/10' : 'text-[#9FB6D6] hover:text-white'
                  }`}
                >
                  {s.label}
                </a>
              );
            })}
          </nav>
          <button
            type="button"
            onClick={onOpenInquiry}
            className="hidden sm:inline-flex items-center gap-1 text-[#9FB6D6] hover:text-white font-medium shrink-0 cursor-pointer"
          >
            Need custom work? Start a project
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main bar */}
      <div className={`bg-white border-b border-[#E3EBF5] transition-shadow ${scrolled ? 'shadow-[0_6px_20px_-12px_rgba(7,28,65,0.35)]' : ''}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center gap-2.5 sm:gap-4 lg:gap-5">
          <a href={SIDE_HOME[side].href} className="flex items-center gap-1.5 sm:gap-2 shrink-0" aria-label={SIDE_HOME[side].label}>
            <img src={assetUrl('images/brand/logo-horizontal-color.png')} alt="estemsol" className="logo-on-light h-7 sm:h-9 w-auto" />
            <img src={assetUrl('images/brand/logo-horizontal-white.png')} alt="estemsol" className="logo-on-dark h-7 sm:h-9 w-auto" />
            <span className={`${cfg.tagClass} text-white text-[11px] sm:text-[13px] font-bold leading-none px-2 py-1 sm:py-1.5 `}>{cfg.tag}</span>
          </a>

          {/* Explore */}
          <div ref={exploreRef} className="relative hidden lg:block">
            <button
              type="button"
              aria-haspopup="true"
              aria-expanded={exploreOpen}
              onClick={() => setExploreOpen((o) => !o)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-[14px] font-semibold transition-colors cursor-pointer ${
                exploreOpen ? 'bg-[#071C41] text-white' : 'text-[#071C41] hover:bg-[#F2F6FB]'
              }`}
            >
              Explore
              <ChevronDown className={`w-4 h-4 transition-transform ${exploreOpen ? 'rotate-180' : ''}`} />
            </button>
            {exploreOpen && (
              <div className="absolute left-0 top-full mt-3 w-[36rem] bg-white border border-[#D6E4F3] shadow-[0_24px_60px_-24px_rgba(7,28,65,0.45)] p-3">
                <p className="px-3 pt-1 pb-2 text-[12px] font-semibold text-slate-400">
                  {side === 'edu' ? 'Course categories' : 'Hire by skill'}
                </p>
                <div className="grid grid-cols-2 gap-1">
                  {explore.map((e) => {
                    const Icon = e.icon;
                    return (
                      <a key={e.label} href={e.href} className="flex items-center gap-3 px-3 py-2.5 hover:bg-[#F2F6FB] group">
                        <span className="w-9 h-9 bg-[#EBF4FF] text-[#0690CF] flex items-center justify-center shrink-0 group-hover:bg-[#0690CF] group-hover:text-white transition-colors">
                          <Icon className="w-4.5 h-4.5" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[13.5px] font-semibold text-[#071C41] leading-snug">{e.label}</span>
                          <span className="block text-[12px] text-slate-500">{e.note}</span>
                        </span>
                      </a>
                    );
                  })}
                </div>
                <div className="mt-2 pt-2 border-t border-[#E6EEF7] flex gap-2">
                  {exploreFooter.map((f) => (
                    <a key={f.href} href={f.href} className="px-3 py-2 text-[13px] font-semibold text-[#0690CF] hover:bg-[#EBF4FF]">
                      {f.label}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          <SmartSearch side={side} variant="inline" hotkey className="hidden lg:block flex-1 max-w-[26rem]" />

          <nav aria-label={side === 'edu' ? 'estemsol edu' : 'estemart'} className="hidden lg:flex items-center gap-5 ml-auto">
            {cfg.links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                aria-current={linkOn(l.href) ? 'page' : undefined}
                className={`text-[14px] font-medium whitespace-nowrap transition-colors ${
                  linkOn(l.href) ? 'text-[#0690CF]' : 'text-slate-600 hover:text-[#071C41]'
                }`}
              >
                {l.label}
              </a>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-3 shrink-0">
            {account.signedIn && side === 'edu' && <NotificationsBell />}
            {account.signedIn ? (
              <div ref={accountRef} className="relative">
                <button
                  type="button"
                  aria-haspopup="true"
                  aria-expanded={accountOpen}
                  onClick={() => setAccountOpen((o) => !o)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-[14px] font-semibold text-[#071C41] hover:bg-[#F2F6FB] cursor-pointer"
                >
                  <CircleUserRound className="w-5 h-5 text-[#0690CF] shrink-0" />
                  <span className="max-w-[180px] truncate">{account.name || account.label}</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${accountOpen ? 'rotate-180' : ''}`} />
                </button>
                {accountOpen && (
                  <div className="absolute right-0 top-full mt-2 w-64 bg-white border border-[#D6E4F3] shadow-[0_24px_60px_-24px_rgba(7,28,65,0.45)] p-2">
                    <div className="px-3 py-2.5 -mx-2 -mt-2 mb-2 bg-[#071C41] text-white">
                      <p className="font-semibold text-[14.5px] truncate">{account.name || 'Your account'}</p>
                      {account.email && <p className="text-[12.5px] text-[#9FB6D6] truncate">{account.email}</p>}
                    </div>
                    <a href={account.href} className="block px-3 py-2.5 text-[14px] font-semibold text-[#071C41] bg-[#EBF4FF]">
                      {account.label}
                    </a>
                    <a href={account.settingsHref || `settings.html?side=${side}`} className="mt-1 flex items-center gap-2 px-3 py-2 text-[14px] text-slate-700 hover:bg-slate-50">
                      <Settings className="w-4 h-4 text-[#0690CF]" />
                      Account settings
                    </a>
                    <div className="my-1.5 border-t border-slate-100" />
                    {[
                      ['edu', 'estemsol edu', SIDE_HOME.edu.href],
                      ['market', 'estemart', SIDE_HOME.market.href],
                      ['gis', 'EstemGIS', 'estemgis/'],
                      ['main', 'estemsol', './'],
                    ]
                      .filter(([k]) => k !== side)
                      .map(([k, l, href]) => (
                        <a key={k} href={href} className="mt-1 block px-3 py-2 text-[14px] text-slate-700 hover:bg-slate-50">
                          Go to {l}
                        </a>
                      ))}
                    <div className="my-1.5 border-t border-slate-100" />
                    <ThemeChooser />
                    <button
                      type="button"
                      onClick={() => {
                        setAccountOpen(false);
                        signOut();
                      }}
                      className="mt-1 w-full flex items-center gap-2 px-3 py-2 text-[14px] text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <a href={`account.html?side=${side}`} className="text-[14px] font-semibold text-[#071C41] hover:text-[#0690CF] whitespace-nowrap">
                  Log in
                </a>
                <a
                  href={cfg.join.href}
                  className="px-4 py-2.5 bg-[#0690CF] text-white text-[14px] font-semibold hover:bg-[#057bb1] transition-colors whitespace-nowrap"
                >
                  {cfg.join.label}
                </a>
              </>
            )}
          </div>

          {/* Phone */}
          <div className="lg:hidden ml-auto flex items-center gap-1">
            <SmartSearch side={side} variant="button" />
            {account.signedIn && side === 'edu' && <NotificationsBell />}
            {!account.signedIn && (
              <a href={cfg.join.href} className="px-3 py-2 bg-[#0690CF] text-white text-[13.5px] font-semibold whitespace-nowrap">
                {side === 'edu' ? 'Join free' : 'Join'}
              </a>
            )}
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label="Toggle menu"
              aria-expanded={mobileOpen}
              className="p-2 text-[#071C41] hover:bg-slate-100 cursor-pointer"
            >
              {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden mx-3 mt-2 bg-white shadow-float border border-slate-100 p-3 max-h-[75vh] overflow-y-auto">
          <p className="px-3 pb-1 text-[12px] font-semibold text-slate-400">{side === 'edu' ? 'Course categories' : 'Hire by skill'}</p>
          {explore.map((e) => {
            const Icon = e.icon;
            return (
              <a key={e.label} href={e.href} className="flex items-center gap-3 px-3 py-2 text-[14px] text-slate-700 hover:bg-sky-50">
                <Icon className="w-4 h-4 text-[#0690CF]" />
                {e.label}
              </a>
            );
          })}
          <div className="mt-2 pt-2 border-t border-slate-100">
            {[...exploreFooter.slice(0, 1), ...cfg.links].map((l) => (
              <a key={l.href} href={l.href} className="block px-3 py-2.5 text-[14px] font-semibold text-[#071C41] hover:bg-sky-50">
                {l.label}
              </a>
            ))}
          </div>
          <div className="mt-2 pt-3 border-t border-slate-100 grid gap-2">
            {account.signedIn ? (
              <>
                <p className="text-center text-[13px] text-slate-500 truncate">{account.name || account.email}</p>
                <a href={account.href} className="block py-2.5 bg-[#071C41] text-white text-center text-[14px] font-semibold">
                  {account.label}
                </a>
                <a href={account.settingsHref || `settings.html?side=${side}`} className="block py-2.5 border border-[#D6E4F3] text-center text-[14px] font-semibold text-[#071C41]">
                  Account settings
                </a>
                <ThemeChooser />
                <button type="button" onClick={() => signOut()} className="py-2.5 text-rose-600 text-[14px] font-semibold hover:bg-rose-50 cursor-pointer">
                  Sign out
                </button>
              </>
            ) : (
              <>
                <a href={cfg.join.href} className="block py-2.5 bg-[#0690CF] text-white text-center text-[14px] font-semibold">
                  {cfg.join.label}
                </a>
                <a href={`account.html?side=${side}`} className="block py-2.5 border border-[#D6E4F3] text-center text-[14px] font-semibold text-[#071C41]">
                  Log in
                </a>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenInquiry();
              }}
              className="py-2.5 text-[14px] font-semibold text-[#0690CF] cursor-pointer"
            >
              Need custom work? Start a project
            </button>
          </div>
        </div>
      )}
    </header>
  );
};

