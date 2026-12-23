import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Briefcase, FileText, GraduationCap, LayoutGrid, Search, Users, X } from 'lucide-react';
import { useSiteContent } from '../lib/SiteContentContext';
import { NAV_PAGES, projectUrl } from '../site/pages';

interface QuickSearchProps {
  open: boolean;
  onClose: () => void;
}

interface SearchItem {
  id: string;
  group: 'Pages' | 'Services & Packages' | 'Portfolio';
  title: string;
  subtitle: string;
  href: string;
}

const SERVICE_LINKS: SearchItem[] = [
  { id: 'svc-web', group: 'Services & Packages', title: 'Websites & Web Platforms', subtitle: 'Business sites, portals & e-commerce', href: 'pricing.html?tab=websites' },
  { id: 'svc-mob', group: 'Services & Packages', title: 'Mobile Applications', subtitle: 'Android & cross-platform offline-ready apps', href: 'pricing.html?tab=mobile' },
  { id: 'svc-gis', group: 'Services & Packages', title: 'Map Creation & GIS Systems', subtitle: 'Custom cartography & web GIS platforms', href: 'pricing.html?tab=gis' },
  { id: 'svc-sys', group: 'Services & Packages', title: 'Management Systems', subtitle: 'Custom HR, inventory & workflow software', href: 'pricing.html?tab=systems' },
  { id: 'svc-dash', group: 'Services & Packages', title: 'Dashboards & Analytics', subtitle: 'KPI tracking & live reporting', href: 'pricing.html?tab=dashboards' },
  { id: 'svc-gfx', group: 'Services & Packages', title: 'Graphics Designing & Branding', subtitle: 'Logos, brand kits, packaging & posters', href: 'pricing.html?tab=graphics' },
  { id: 'svc-trn', group: 'Services & Packages', title: 'IT, AI & Mentorship Training', subtitle: 'Courses, corporate workshops & coaching', href: 'pricing.html?tab=training' },
];

export const QuickSearch: React.FC<QuickSearchProps> = ({ open, onClose }) => {
  const { projects } = useSiteContent().content;
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setCursor(0);
      return;
    }
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 10);
    return () => {
      document.body.style.overflow = prev;
      window.clearTimeout(focusTimer);
    };
  }, [open]);

  const items = useMemo<SearchItem[]>(() => {
    const pages: SearchItem[] = NAV_PAGES.filter((p) => p.key !== 'project' && p.key !== 'market' && p.key !== 'legal').map((p) => ({
      id: `page-${p.key}`,
      group: 'Pages',
      title: p.label,
      subtitle: p.href === './' ? 'Home overview' : `Go to ${p.label}`,
      href: p.href,
    }));

    const portfolioItems: SearchItem[] = projects.map((p) => ({
      id: `proj-${p.id}`,
      group: 'Portfolio',
      title: p.title,
      subtitle: [p.category, p.client].filter(Boolean).join(' • '),
      href: projectUrl(p.id),
    }));

    return [...SERVICE_LINKS, ...pages, ...portfolioItems];
  }, [projects]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 10);
    return items
      .filter((item) => `${item.title} ${item.subtitle} ${item.group}`.toLowerCase().includes(q))
      .slice(0, 12);
  }, [items, query]);

  useEffect(() => {
    setCursor(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCursor((c) => (results.length ? (c + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCursor((c) => (results.length ? (c - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Enter' && results[cursor]) {
      e.preventDefault();
      window.location.href = results[cursor]!.href;
      onClose();
    }
  };

  const iconFor = (group: SearchItem['group'], href: string) => {
    if (group === 'Portfolio') return FileText;
    if (href.includes('training')) return GraduationCap;
    if (href.includes('freelancers')) return Users;
    if (href.includes('jobs')) return Briefcase;
    return LayoutGrid;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick site search"
      className="fixed inset-0 z-[70] flex items-start justify-center p-4 pt-16 sm:pt-24 bg-[#040E24]/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white rounded-2xl shadow-device border border-[#D6E4F3] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#D6E4F3]">
          <Search className="w-5 h-5 text-[#0690CF] shrink-0" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages, services, pricing tabs, or projects…"
            className="w-full text-sm text-[#071C41] placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#071C41] hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No pages, services, or projects match &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <ul role="listbox" aria-label="Search results" className="space-y-1">
              {results.map((item, idx) => {
                const Icon = iconFor(item.group, item.href);
                const selected = idx === cursor;
                return (
                  <li key={item.id}>
                    <a
                      href={item.href}
                      onMouseEnter={() => setCursor(idx)}
                      onClick={onClose}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors ${
                        selected ? 'bg-[#EBF4FF] text-[#071C41]' : 'hover:bg-slate-50 text-[#071C41]'
                      }`}
                    >
                      <span
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          selected ? 'bg-[#0690CF] text-white' : 'bg-[#F2F6FB] text-[#0690CF]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold truncate">{item.title}</span>
                        <span className="block text-xs text-slate-500 truncate">{item.subtitle}</span>
                      </span>
                      <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 shrink-0">
                        {item.group === 'Services & Packages' ? 'Service' : item.group}
                      </span>
                      <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${selected ? 'text-[#0690CF]' : 'text-slate-300'}`} />
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="px-4 py-2.5 bg-[#F8FBFF] border-t border-[#D6E4F3] flex items-center justify-between text-[11px] text-slate-500">
          <span>Use ↑ ↓ arrows and Enter to open</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
};
