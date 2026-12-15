import React, { useState } from 'react';
import { ArrowUpRight, Download, ExternalLink, ImageIcon, Play, Sparkles } from 'lucide-react';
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
  const [activeCategory, setActiveCategory] = useState<string>('All Work');

  // Only show filter buttons for categories that actually have projects
  const categories = ['All Work', ...Array.from(new Set(projects.map((p) => p.category).filter(Boolean)))];

  const allFiltered =
    activeCategory === 'All Work'
      ? projects
      : projects.filter((project) => project.category === activeCategory);
  const filtered = limit ? allFiltered.slice(0, limit) : allFiltered;

  return (
    <section id="work" className="py-16 sm:py-24 bg-[#F8FBFF] border-y border-sky-100/70">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        {/* Header & Category Filters */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <span className="inline-block px-3.5 py-1 rounded-full bg-[#EBF4FF] text-[#1E88E5] text-xs font-semibold border border-[#CDE3FE]">
              Selected Portfolio
            </span>
            <h2 className="mt-3 font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#0B1220]">
              {heading ?? 'Recent Work & Brand Transformations'}
            </h2>
            <p className="mt-2 text-sm sm:text-[15px] text-slate-500 max-w-xl">
              Explore logo creation, website designing, packaging, and print work crafted by{' '}
              {content.settings.brandName}. Click any project to see more.
            </p>
            {!limit && projects.length > 0 && (
              <a
                href={activeCategory === 'All Work' ? 'portfolio-book.html' : `portfolio-book.html?cats=${encodeURIComponent(activeCategory)}`}
                className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#071C41] text-white text-xs font-semibold hover:bg-[#0690CF] transition-colors"
              >
                <Download className="w-4 h-4" />
                Download Portfolio (PDF){activeCategory !== 'All Work' && ` — ${activeCategory}`}
              </a>
            )}
          </div>

          {!hideFilters && categories.length > 2 && (
          <div className="flex flex-wrap gap-2">
            {categories.map((category) => {
              const active = activeCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setActiveCategory(category)}
                  className={`px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#0B1220] text-white shadow-sm'
                      : 'bg-white text-slate-600 border border-slate-200 hover:border-sky-300 hover:text-[#1E88E5]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
          )}
        </div>

        {projects.length === 0 && (
          <div className="mt-10 rounded-3xl border-2 border-dashed border-sky-200 bg-white p-12 text-center">
            <Sparkles className="w-8 h-8 text-[#1E88E5] mx-auto" />
            <p className="mt-3 font-display font-bold text-lg text-[#0B1220]">New portfolio pieces coming soon</p>
            <p className="mt-1 text-sm text-slate-500">We&apos;re uploading our latest work. Check back shortly.</p>
          </div>
        )}

        {/* Portfolio Grid */}
        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-7">
          {filtered.map((project) => (
            <div
              key={project.id}
              className="group bg-white rounded-3xl overflow-hidden border border-slate-200/80 shadow-card hover:shadow-float hover:border-sky-200 transition-all duration-300 flex flex-col"
            >
              <a href={projectUrl(project.id)} className="relative aspect-[4/3] overflow-hidden bg-slate-100 block">
                {project.image ? (
                  <img
                    src={project.image}
                    alt={project.title}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                  />
                ) : (
                  <span className="w-full h-full flex items-center justify-center text-slate-300">
                    <ImageIcon className="w-12 h-12" />
                  </span>
                )}
                {project.category === 'Videos & Reels' && (
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="w-14 h-14 rounded-full bg-black/55 backdrop-blur text-white flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Play className="w-6 h-6 ml-0.5" fill="currentColor" />
                    </span>
                  </span>
                )}
                <div className="absolute top-4 left-4 flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-white/95 backdrop-blur text-[11px] font-semibold text-[#071C41] shadow-xs">
                    {project.category}
                  </span>
                </div>
                {project.metricValue && (
                  <div className="absolute top-4 right-4 px-3 py-1 rounded-full bg-[#071C41]/85 backdrop-blur text-[11px] font-bold text-white">
                    {project.metricValue} {project.metricLabel}
                  </div>
                )}
              </a>

              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0690CF]">
                      {[project.client, project.year].filter(Boolean).join(' • ')}
                    </span>
                    <div className="flex items-center -space-x-1">
                      {project.palette.map((hex) => (
                        <span
                          key={hex}
                          style={{ backgroundColor: hex }}
                          className="w-4 h-4 rounded-full border border-slate-200"
                          title={hex}
                        />
                      ))}
                    </div>
                  </div>
                  <a href={projectUrl(project.id)} className="block">
                    <h3 className="mt-2 font-display font-bold text-xl text-[#071C41] group-hover:text-[#0690CF] transition-colors">
                      {project.title}
                    </h3>
                  </a>
                  <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">{project.tagline}</p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {project.deliverables.slice(0, 2).map((item) => (
                      <span
                        key={item}
                        className="px-2.5 py-1 rounded-full bg-[#F5F9FF] text-slate-600 text-[11px] font-medium"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 ml-auto">
                    {project.linkUrl && (
                      <a
                        href={project.linkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EBF4FF] text-[#0690CF] text-xs font-bold border border-[#CDE3FE] hover:bg-[#0690CF] hover:text-white transition-colors"
                      >
                        {project.category === 'Videos & Reels' ? 'Watch' : 'Visit Live'}
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <a
                      href={projectUrl(project.id)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#071C41] hover:text-[#0690CF] transition-colors"
                    >
                      {project.linkUrl ? 'Details' : 'View Project'}
                      <ArrowUpRight className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {limit && projects.length > limit && (
          <div className="mt-10 text-center">
            <a
              href="portfolio.html"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#0B1220] text-white text-sm font-semibold hover:bg-[#1E88E5] transition-colors"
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
