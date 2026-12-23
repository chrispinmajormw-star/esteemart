import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, ExternalLink, ImageIcon, Play, Search, Sparkles } from 'lucide-react';
import { useSiteContent } from '../lib/SiteContentContext';
import { projectUrl } from '../site/pages';

interface PortfolioSectionProps {
  /** Show only the first N projects (home page preview). Leave empty to show all. */
  limit?: number;
  /** Hide the category filter buttons */
  hideFilters?: boolean;
  /** Section heading (defaults to "Recent Work & Brand Transformations") */
  heading?: string;
}

export const PortfolioSection: React.FC<PortfolioSectionProps> = ({ limit, hideFilters, heading }) => {
  const { content } = useSiteContent();
  const projects = content.projects;

  const [activeCategory, setActiveCategory] = useState<string>(() => {
    if (hideFilters) return 'All Work';
    return new URLSearchParams(window.location.search).get('category') || 'All Work';
  });
  const [query, setQuery] = useState<string>(() => {
    if (hideFilters) return '';
    return new URLSearchParams(window.location.search).get('q') || '';
  });

  // Only show filter buttons for categories that actually have projects
  const categories = useMemo(
    () => ['All Work', ...Array.from(new Set(projects.map((p) => p.category).filter(Boolean)))],
    [projects]
  );

  // If URL category doesn't exist once Supabase projects load, fall back safely
  useEffect(() => {
    if (activeCategory !== 'All Work' && projects.length > 0 && !categories.includes(activeCategory)) {
      setActiveCategory('All Work');
    }
  }, [activeCategory, categories, projects.length]);

  useEffect(() => {
    if (hideFilters) return;
    const params = new URLSearchParams(window.location.search);
    if (activeCategory && activeCategory !== 'All Work') params.set('category', activeCategory);
    else params.delete('category');
    if (query.trim()) params.set('q', query.trim());
    else params.delete('q');
    const qs = params.toString();
    history.replaceState(null, '', qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
  }, [activeCategory, query, hideFilters]);

  const allFiltered = useMemo(() => {
    const t = query.trim().toLowerCase();
    return projects.filter((project) => {
      const catMatch = activeCategory === 'All Work' || project.category === activeCategory;
      if (!catMatch) return false;
      if (!t) return true;
      return `${project.title} ${project.tagline} ${project.client} ${project.category} ${project.deliverables.join(' ')}`
        .toLowerCase()
        .includes(t);
    });
  }, [projects, activeCategory, query]);

  const filtered = limit ? allFiltered.slice(0, limit) : allFiltered;

  return (
    <section id="work" className="py-16 sm:py-24 bg-[#F8FBFF] border-y border-[#D6E4F3]">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <span className="inline-block px-3.5 py-1 rounded-full bg-[#EBF4FF] text-[#0690CF] text-xs font-semibold border border-[#CDE3FE]">
              Selected Portfolio
            </span>
            <h2 className="mt-3 font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#071C41]">
              {heading ?? 'Recent Work & Brand Transformations'}
            </h2>
            <p className="mt-2 text-sm sm:text-[15px] text-slate-600 max-w-xl">
              Explore websites, systems, GIS maps, and graphics crafted by {content.settings.brandName}. Click any
              project to inspect deliverables.
            </p>
          </div>
          {!hideFilters && projects.length > 0 && (
            <p className="text-xs font-medium text-slate-500 shrink-0">
              Showing {filtered.length} of {projects.length} projects
            </p>
          )}
        </div>

        {/* Category Filters & Search Bar */}
        {!hideFilters && projects.length > 0 && (
          <div className="mt-8 flex flex-col lg:flex-row lg:items-center gap-3 border-y border-[#D6E4F3] py-4">
            <div className="flex gap-2 overflow-x-auto pb-1 lg:pb-0 lg:flex-wrap" role="tablist" aria-label="Project categories">
              {categories.map((category) => {
                const active = activeCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveCategory(category)}
                    className={`shrink-0 px-3.5 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#071C41] text-white'
                        : 'bg-white text-[#1F2E4A] border border-[#D6E4F3] hover:border-[#0690CF]/60 hover:text-[#0690CF]'
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>
            <label className="relative lg:ml-auto lg:w-72">
              <span className="sr-only">Search portfolio projects</span>
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search projects, clients, tools…"
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-white border border-[#D6E4F3] text-[14px] text-[#071C41] focus:outline-none focus:border-[#0690CF]"
              />
            </label>
          </div>
        )}

        {projects.length === 0 ? (
          <div className="mt-10 rounded-3xl border-2 border-dashed border-[#C9D7E8] bg-white p-12 text-center">
            <Sparkles className="w-8 h-8 text-[#0690CF] mx-auto" />
            <p className="mt-3 font-display font-bold text-lg text-[#071C41]">New portfolio pieces coming soon</p>
            <p className="mt-1 text-sm text-slate-500">We&apos;re uploading our latest work. Check back shortly.</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-10 rounded-3xl border border-dashed border-[#C9D7E8] bg-white p-10 text-center">
            <p className="font-display font-semibold text-lg text-[#071C41]">No matching projects found</p>
            <p className="mt-1 text-sm text-slate-500">Try a different search keyword or reset the category filter.</p>
            <button
              type="button"
              onClick={() => {
                setActiveCategory('All Work');
                setQuery('');
              }}
              className="mt-4 px-5 py-2.5 rounded-xl bg-[#071C41] text-white text-xs font-semibold hover:bg-[#0690CF] transition-colors cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {filtered.map((project) => (
              <a
                key={project.id}
                href={projectUrl(project.id)}
                className="group bg-white rounded-2xl overflow-hidden border border-[#D6E4F3] shadow-card hover:shadow-float hover:border-[#0690CF]/60 transition-all duration-300 flex flex-col focus-visible:outline-2 focus-visible:outline-[#0690CF]"
              >
                <span className="relative aspect-[4/3] overflow-hidden bg-slate-100 block">
                  {project.image ? (
                    <img
                      src={project.image}
                      alt=""
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
                    />
                  ) : (
                    <span className="w-full h-full flex items-center justify-center text-slate-300">
                      <ImageIcon className="w-9 h-9" />
                    </span>
                  )}
                  {project.category === 'Videos & Reels' && (
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="w-10 h-10 rounded-full bg-black/55 backdrop-blur text-white flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Play className="w-4 h-4 ml-0.5" fill="currentColor" />
                      </span>
                    </span>
                  )}
                  <span className="absolute top-2 left-2 max-w-[calc(100%-1rem)] truncate px-2 py-0.5 rounded-full bg-white/95 backdrop-blur text-[10.5px] font-semibold text-[#071C41] shadow-xs">
                    {project.category}
                  </span>
                </span>

                <span className="p-3 sm:p-4 flex-1 flex flex-col">
                  <span className="font-display font-semibold text-[14px] sm:text-[15px] leading-snug text-[#071C41] group-hover:text-[#0690CF] transition-colors line-clamp-2">
                    {project.title}
                  </span>
                  {project.tagline && (
                    <span className="hidden sm:block mt-1 text-[12.5px] text-slate-500 leading-snug line-clamp-1">
                      {project.tagline}
                    </span>
                  )}
                  <span className="mt-auto pt-2 flex items-center justify-between gap-2 text-[11.5px]">
                    <span className="min-w-0 truncate text-slate-400">
                      {[project.client, project.year].filter(Boolean).join(' • ')}
                    </span>
                    {project.linkUrl ? (
                      <span className="shrink-0 inline-flex items-center gap-0.5 font-semibold text-[#0690CF]">
                        {project.category === 'Videos & Reels' ? 'Watch' : 'Live'}
                        <ExternalLink className="w-3 h-3" />
                      </span>
                    ) : (
                      <ArrowUpRight className="shrink-0 w-3.5 h-3.5 text-slate-400 group-hover:text-[#0690CF]" />
                    )}
                  </span>
                </span>
              </a>
            ))}
          </div>
        )}

        {limit && projects.length > limit && (
          <div className="mt-10 text-center">
            <a
              href="portfolio.html"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#071C41] text-white text-sm font-semibold hover:bg-[#0690CF] transition-colors"
            >
              View all {projects.length} projects
              <ArrowUpRight className="w-4 h-4" />
            </a>
          </div>
        )}
      </div>
    </section>
  );
};
