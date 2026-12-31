import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  CornerDownLeft,
  FileText,
  GraduationCap,
  LayoutGrid,
  Search,
  Shapes,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useSiteContent } from '../lib/SiteContentContext';
import { NAV_PAGES, projectUrl } from '../site/pages';
import { COURSE_CATEGORIES, Course, DEFAULT_COURSES } from '../data/courses';
import { loadCourses } from '../lib/courses';
import { MARKET_CATEGORIES } from '../lib/market';
import type { Side } from '../site/side';

// =====================================================================
// One search for the whole site. It opens as a small panel under the
// search button (or under the search box in the edu / market headers),
// never over the whole screen. What it searches depends on the side:
//   main → services, pages, courses, portfolio
//   edu → courses and course categories
//   market → freelancer categories, Joboard and marketplace pages
// =====================================================================

type Group = 'Search' | 'Courses' | 'Categories' | 'Services' | 'Pages' | 'Portfolio' | 'Marketplace' | 'EstemGIS';

interface Item {
  id: string;
  group: Group;
  title: string;
  subtitle: string;
  href: string;
  icon: React.ElementType;
}

const SERVICES: Omit<Item, 'group' | 'icon'>[] = [
  { id: 'svc-web', title: 'Websites & Web Platforms', subtitle: 'Business sites, portals & e-commerce', href: 'pricing.html?tab=websites' },
  { id: 'svc-mob', title: 'Mobile Applications', subtitle: 'Android & cross-platform apps', href: 'pricing.html?tab=mobile' },
  { id: 'svc-gis', title: 'Map Creation & GIS Systems', subtitle: 'Cartography & web GIS platforms', href: 'pricing.html?tab=gis' },
  { id: 'svc-sys', title: 'Management Systems', subtitle: 'HR, inventory & workflow software', href: 'pricing.html?tab=systems' },
  { id: 'svc-dash', title: 'Dashboards & Analytics', subtitle: 'KPI tracking & live reporting', href: 'pricing.html?tab=dashboards' },
  { id: 'svc-gfx', title: 'Graphics Designing & Branding', subtitle: 'Logos, brand kits, packaging & posters', href: 'pricing.html?tab=graphics' },
  { id: 'svc-trn', title: 'IT, AI & Mentorship Training', subtitle: 'Corporate workshops & coaching', href: 'pricing.html?tab=training' },
];

const EDU_PAGES: Omit<Item, 'group'>[] = [
  { id: 'edu-all', title: 'All courses', subtitle: 'Browse the full catalogue', href: 'training.html#courses', icon: GraduationCap },
  { id: 'edu-org', title: 'Training for organisations', subtitle: 'Workshops for teams of more than 10', href: 'training.html#corporate', icon: Users },
  { id: 'edu-learn', title: 'My learning', subtitle: 'Your courses, assignments and certificates', href: 'learn.html', icon: LayoutGrid },
  { id: 'edu-teach', title: 'Teach on estemsol', subtitle: 'Apply as an instructor', href: 'account.html?as=instructor', icon: Sparkles },
];

const MARKET_PAGES: Omit<Item, 'group'>[] = [
  { id: 'mk-find', title: 'Find freelancers', subtitle: 'Reviewed people you can hire', href: 'freelancers.html', icon: Users },
  { id: 'mk-jobs', title: 'Joboard', subtitle: 'Projects posted by clients', href: 'jobs.html', icon: Briefcase },
  { id: 'mk-post', title: 'Post a job', subtitle: 'Describe your project, get quotes', href: 'market.html#post-job', icon: FileText },
  { id: 'mk-join', title: 'Become a freelancer', subtitle: 'Create a profile and get hired', href: 'account.html?as=freelancer', icon: Sparkles },
  { id: 'mk-mine', title: 'My marketplace', subtitle: 'Requests, jobs, quotes and payments', href: 'market.html', icon: LayoutGrid },
];

const GIS_PAGES: Omit<Item, 'group'>[] = [
  { id: 'gis-home', title: 'EstemGIS', subtitle: 'Our geospatial division: Malawi maps and data', href: 'estemgis/', icon: LayoutGrid },
  { id: 'gis-explore', title: 'Map explorer', subtitle: 'Districts, TAs, land cover, water, imagery and more', href: 'estemgis/explore/', icon: LayoutGrid },
  { id: 'gis-ai', title: 'AI map maker', subtitle: 'Describe a map and EstemGIS makes it', href: 'estemgis/explore/?tab=ai', icon: Sparkles },
  { id: 'gis-analysis', title: 'Map analysis tools', subtitle: 'Nearest distance, catchments, density, overlays, terrain', href: 'estemgis/explore/?tab=analysis', icon: LayoutGrid },
  { id: 'gis-data', title: 'GIS data catalogue', subtitle: 'MASDAP, HDX and open data for Malawi', href: 'estemgis/data/', icon: FileText },
  { id: 'gis-flood', title: 'Flood and disaster risk maps', subtitle: 'Observed surface water and exposure, labelled honestly', href: 'estemgis/solutions/disaster-risk/', icon: LayoutGrid },
  { id: 'gis-services', title: 'GIS services', subtitle: 'Maps, analysis, field data and web maps made for you', href: 'estemgis/services/', icon: Briefcase },
  { id: 'gis-mine', title: 'My EstemGIS', subtitle: 'Your saved maps, data and requests', href: 'estemgis/account/', icon: LayoutGrid },
];

const words = (q: string) => q.toLowerCase().split(/\s+/).filter(Boolean);

/** every word must appear somewhere; titles that start with the query rank first */
const score = (item: Item, ws: string[], raw: string) => {
  const title = item.title.toLowerCase();
  const hay = `${title} ${item.subtitle.toLowerCase()}`;
  if (!ws.every((w) => hay.includes(w))) return -1;
  let s = 0;
  if (title.startsWith(raw)) s += 6;
  else if (title.includes(raw)) s += 4;
  s += ws.filter((w) => title.includes(w)).length * 2;
  return s;
};

/** bold the words that matched */
const Highlight: React.FC<{ text: string; ws: string[] }> = ({ text, ws }) => {
  if (!ws.length) return <>{text}</>;
  const re = new RegExp(`(${ws.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'ig');
  return (
    <>
      {text.split(re).map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="bg-transparent text-accent-ink font-bold">
            {part}
          </mark>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        )
      )}
    </>
  );
};

const PLACEHOLDER: Record<Side, string> = {
  main: 'Search services, courses, projects…',
  edu: 'What do you want to learn?',
  market: 'Search freelancers, skills or jobs on estemart',
};

interface SmartSearchProps {
  side: Side;
  /** button: an icon that opens a small panel. inline: a search box in the header with suggestions under it */
  variant: 'button' | 'inline';
  /** colour of the icon button when the header is transparent over a dark hero */
  tone?: 'light' | 'dark';
  /** listen for Ctrl/⌘+K (give it to one search per page) */
  hotkey?: boolean;
  className?: string;
}

export const SmartSearch: React.FC<SmartSearchProps> = ({ side, variant, tone = 'dark', hotkey, className = '' }) => {
  const { projects } = useSiteContent().content;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const [courses, setCourses] = useState<Course[]>(DEFAULT_COURSES);
  const loaded = useRef(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // live course list, fetched once the first time search opens
  useEffect(() => {
    if (!open || loaded.current || side === 'market') return;
    loaded.current = true;
    loadCourses().then(({ courses: c }) => c.length && setCourses(c));
  }, [open, side]);

  const close = useCallback(() => {
    setOpen(false);
    if (variant === 'button') setQuery('');
  }, [variant]);

  // click outside or Escape closes; nothing else on the page is blocked
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) close();
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open, close]);

  useEffect(() => {
    if (!hotkey) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(true);
        window.setTimeout(() => inputRef.current?.focus(), 10);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hotkey]);

  useEffect(() => {
    if (open && variant === 'button') window.setTimeout(() => inputRef.current?.focus(), 10);
  }, [open, variant]);

  const all = useMemo<Item[]>(() => {
    const courseItems: Item[] = courses.map((c) => ({
      id: `course-${c.id}`,
      group: 'Courses',
      title: c.title,
      subtitle: [c.category, c.level].filter(Boolean).join(' · '),
      href: `training.html#course-${encodeURIComponent(c.id)}`,
      icon: GraduationCap,
    }));
    if (side === 'edu') {
      const cats: Item[] = COURSE_CATEGORIES.map((c) => ({
        id: `cat-${c}`,
        group: 'Categories',
        title: c,
        subtitle: `${courses.filter((x) => x.category === c).length} courses`,
        href: `training.html?cat=${encodeURIComponent(c)}#courses`,
        icon: Shapes,
      }));
      return [...courseItems, ...cats, ...EDU_PAGES.map((p) => ({ ...p, group: 'Pages' as Group }))];
    }
    if (side === 'market') {
      const cats: Item[] = MARKET_CATEGORIES.filter((c) => c !== 'Other').map((c) => ({
        id: `mcat-${c}`,
        group: 'Categories',
        title: c,
        subtitle: 'Freelancers in this category',
        href: `freelancers.html?category=${encodeURIComponent(c)}`,
        icon: Shapes,
      }));
      return [...cats, ...MARKET_PAGES.map((p) => ({ ...p, group: 'Marketplace' as Group }))];
    }
    const pages: Item[] = NAV_PAGES.filter((p) => !['project', 'market', 'legal', 'account', 'estemgis', 'gis-explore', 'gis-data', 'gis-services'].includes(p.key)).map((p) => ({
      id: `page-${p.key}`,
      group: 'Pages',
      title: p.label,
      subtitle: p.href === './' ? 'Home overview' : `Go to ${p.label}`,
      href: p.href,
      icon: LayoutGrid,
    }));
    const services: Item[] = SERVICES.map((s) => ({ ...s, group: 'Services', icon: LayoutGrid }));
    const work: Item[] = projects.map((p) => ({
      id: `proj-${p.id}`,
      group: 'Portfolio',
      title: p.title,
      subtitle: [p.category, p.client].filter(Boolean).join(' · '),
      href: projectUrl(p.id),
      icon: FileText,
    }));
    const gis: Item[] = GIS_PAGES.map((p) => ({ ...p, group: 'EstemGIS' }));
    return [...services, ...pages, ...gis, ...courseItems, ...work];
  }, [side, courses, projects]);

  const ws = words(query);
  const raw = query.trim().toLowerCase();

  const results = useMemo<Item[]>(() => {
    if (!raw) {
      // suggestions before typing
      if (side === 'edu') {
        const featured = courses.filter((c) => c.featured).slice(0, 4);
        return [
          ...all.filter((i) => featured.some((c) => i.id === `course-${c.id}`)),
          ...all.filter((i) => i.group === 'Categories').slice(0, 4),
        ];
      }
      if (side === 'market') return [...all.filter((i) => i.group === 'Categories').slice(0, 5), ...all.filter((i) => i.group === 'Marketplace').slice(0, 3)];
      return all.filter((i) => ['svc-web', 'svc-gis', 'page-training', 'page-freelancers', 'page-pricing', 'page-portfolio'].includes(i.id));
    }
    const ranked = all
      .map((i) => ({ i, s: score(i, ws, raw) }))
      .filter((x) => x.s >= 0)
      .sort((a, b) => b.s - a.s)
      .map((x) => x.i);
    // a few per group so one long list can't push the rest away
    const per: Record<string, number> = {};
    const limited = ranked.filter((i) => (per[i.group] = (per[i.group] ?? 0) + 1) <= (i.group === 'Courses' ? 5 : 4));
    // "search everything for …" actions
    const actions: Item[] = [];
    const enc = encodeURIComponent(query.trim());
    if (side !== 'market')
      actions.push({ id: 'act-courses', group: 'Search', title: `Courses matching “${query.trim()}”`, subtitle: 'See every result on estemsol edu', href: `training.html?q=${enc}#courses`, icon: Search });
    if (side !== 'edu') {
      actions.push({ id: 'act-free', group: 'Search', title: `Freelancers matching “${query.trim()}”`, subtitle: 'Search estemart', href: `freelancers.html?q=${enc}`, icon: Search });
      actions.push({ id: 'act-jobs', group: 'Search', title: `Jobs matching “${query.trim()}”`, subtitle: 'Search the Joboard', href: `jobs.html?q=${enc}`, icon: Search });
    }
    return [...limited, ...actions];
  }, [all, raw, query, side, courses]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => setCursor(0), [query]);

  const go = (item: Item) => {
    close();
    // same page, different hash (e.g. opening a course while on the training page)
    window.location.href = item.href;
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      inputRef.current?.blur();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setCursor((c) => (results.length ? (c + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCursor((c) => (results.length ? (c - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const pick = results[cursor];
      if (pick) go(pick);
    }
  };

  // group headings in order of first appearance
  const grouped: { group: Group; items: { item: Item; idx: number }[] }[] = [];
  results.forEach((item, idx) => {
    let g = grouped.find((x) => x.group === item.group);
    if (!g) grouped.push((g = { group: item.group, items: [] }));
    g.items.push({ item, idx });
  });

  const panel = (
    <div
      className={`z-50 bg-white border border-[#D6E4F3] shadow-[0_24px_60px_-24px_rgba(7,28,65,0.45)] overflow-hidden ${
        variant === 'button'
          ? `fixed left-3 right-3 ${side === 'main' ? 'top-[4.5rem]' : 'top-[6.75rem]'} sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-3 sm:w-[30rem]`
          : 'absolute left-0 top-full mt-2 w-full max-w-[calc(100vw-1.5rem)] lg:w-[34rem]'
      }`}
      role="dialog"
      aria-label="Search"
    >
      {variant === 'button' && (
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#E6EEF7]">
          <Search className="w-4.5 h-4.5 text-accent-ink shrink-0" />
          <input
            ref={inputRef}
            type="text"
            enterKeyHint="search"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={PLACEHOLDER[side]}
            aria-label="Search"
            className="w-full text-[15px] text-[#071C41] placeholder:text-slate-400 focus:outline-none"
          />
          <button type="button" onClick={close} aria-label="Close search" className="p-1 text-slate-400 hover:text-[#071C41] hover:bg-slate-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      <div className="max-h-[min(62vh,30rem)] overflow-y-auto p-2" role="listbox" aria-label="Search results">
        {!raw && <p className="px-3 pt-1.5 pb-1 text-[12px] font-semibold text-slate-400">Suggestions</p>}
        {results.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">Nothing matches “{query}”. Try another word.</p>
        ) : (
          grouped.map((g) => (
            <div key={g.group} className="py-1">
              {raw && <p className="px-3 pt-1.5 pb-1 text-[12px] font-semibold text-slate-400">{g.group}</p>}
              {g.items.map(({ item, idx }) => {
                const Icon = item.icon;
                const on = idx === cursor;
                return (
                  <a
                    key={item.id}
                    href={item.href}
                    role="option"
                    aria-selected={on}
                    onMouseEnter={() => setCursor(idx)}
                    onClick={(e) => {
                      e.preventDefault();
                      go(item);
                    }}
                    className={`flex items-center gap-3 px-3 py-2 transition-colors ${on ? 'bg-accent-soft' : 'hover:bg-slate-50'}`}
                  >
                    <span className={`w-8 h-8 flex items-center justify-center shrink-0 ${on ? 'bg-accent text-on-accent' : 'bg-[#F2F6FB] text-accent-ink'}`}>
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-medium text-[#071C41] truncate">
                        <Highlight text={item.title} ws={item.group === 'Search' ? [] : ws} />
                      </span>
                      <span className="block text-[12px] text-slate-500 truncate">{item.subtitle}</span>
                    </span>
                    {on ? <CornerDownLeft className="w-3.5 h-3.5 text-accent-ink shrink-0" /> : <ArrowRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />}
                  </a>
                );
              })}
            </div>
          ))
        )}
      </div>
      <div className="hidden sm:flex px-4 py-2 bg-[#F8FBFF] border-t border-[#E6EEF7] items-center justify-between text-[11.5px] text-slate-500">
        <span>↑ ↓ to move, Enter to open</span>
        <span>Esc to close{hotkey ? ' · Ctrl K to search' : ''}</span>
      </div>
    </div>
  );

  if (variant === 'inline') {
    return (
      <div ref={wrapRef} className={`relative ${className}`}>
        <label className="relative block">
          <span className="sr-only">Search</span>
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            enterKeyHint="search"
            autoComplete="off"
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onKeyDown={onKeyDown}
            placeholder={PLACEHOLDER[side]}
            className="w-full pl-10 pr-4 py-2.5 border border-[#C9D7E8] bg-white text-[14px] text-[#071C41] placeholder:text-slate-500 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          />
        </label>
        {open && panel}
      </div>
    );
  }

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        aria-expanded={open}
        aria-label="Search (Ctrl+K)"
        title="Search (Ctrl+K)"
        className={`w-9 h-9 flex items-center justify-center rounded-full border transition-colors cursor-pointer ${
          tone === 'light' ? 'border-white/20 text-white/85 hover:text-white hover:bg-white/10' : 'border-slate-200 text-slate-600 hover:text-[#071C41] hover:bg-slate-100'
        } ${open ? (tone === 'light' ? 'bg-white/10 text-white' : 'bg-slate-100 text-[#071C41]') : ''}`}
      >
        <Search className="w-[18px] h-[18px]" />
      </button>
      {open && panel}
    </div>
  );
};
