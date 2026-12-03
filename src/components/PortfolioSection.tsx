import React, { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import {
  PORTFOLIO_CATEGORIES,
  PORTFOLIO_PROJECTS,
  PortfolioProject,
  ProjectCategory,
} from '../data/portfolioData';

interface PortfolioSectionProps {
  onSelectProject: (project: PortfolioProject) => void;
}

export const PortfolioSection: React.FC<PortfolioSectionProps> = ({ onSelectProject }) => {
  const [activeCategory, setActiveCategory] = useState<ProjectCategory>('All Work');

  const filtered =
    activeCategory === 'All Work'
      ? PORTFOLIO_PROJECTS
      : PORTFOLIO_PROJECTS.filter((project) => project.category === activeCategory);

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
              Recent Work &amp; Brand Transformations
            </h2>
            <p className="mt-2 text-sm sm:text-[15px] text-slate-500 max-w-xl">
              Explore logo creation, website designing, packaging, and editorial work crafted by
              Esteemart Graphics. Click any project to inspect deliverables and palettes.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {PORTFOLIO_CATEGORIES.map((category) => {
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
        </div>

        {/* Portfolio Grid */}
        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-7">
          {filtered.map((project) => (
            <article
              key={project.id}
              onClick={() => onSelectProject(project)}
              className="group bg-white rounded-3xl overflow-hidden border border-slate-200/80 shadow-card hover:shadow-float hover:border-sky-200 transition-all duration-300 cursor-pointer flex flex-col"
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
                <img
                  src={project.image}
                  alt={project.title}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                />
                <div className="absolute top-4 left-4 flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-white/95 backdrop-blur text-[11px] font-semibold text-[#0B1220] shadow-xs">
                    {project.category}
                  </span>
                </div>
                <div className="absolute top-4 right-4 px-3 py-1 rounded-full bg-[#0B1220]/85 backdrop-blur text-[11px] font-bold text-white">
                  {project.metricValue} {project.metricLabel}
                </div>
              </div>

              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1E88E5]">
                      {project.client} &bull; {project.year}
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
                  <h3 className="mt-2 font-display font-bold text-xl text-[#0B1220] group-hover:text-[#1E88E5] transition-colors">
                    {project.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">{project.tagline}</p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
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
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0B1220] group-hover:text-[#1E88E5] transition-colors">
                    Case Study
                    <ArrowUpRight className="w-4 h-4" />
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
