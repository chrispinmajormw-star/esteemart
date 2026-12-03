import React, { useState } from 'react';
import { Sparkles, ArrowRight, Layers, Palette, CheckCircle2, Star, ImageIcon } from 'lucide-react';
import { useSiteContent } from '../lib/SiteContentContext';
import { Project } from '../lib/content';

interface HeroSectionProps {
  onOpenInquiry: (presetPackage?: string) => void;
  onSelectProject: (project: Project) => void;
}

const AVATAR_COLORS = ['#1E88E5', '#0E2A5C', '#38BDF8', '#4F46E5', '#0F172A'];

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

export const HeroSection: React.FC<HeroSectionProps> = ({ onOpenInquiry, onSelectProject }) => {
  const { content } = useSiteContent();
  const { settings, projects } = content;
  const [activeTab, setActiveTab] = useState(0);

  // Featured projects first; fall back to the newest three
  const featured = projects.filter((p) => p.featured);
  const showcase = (featured.length ? featured : projects).slice(0, 3);
  const current: Project | undefined = showcase[Math.min(activeTab, showcase.length - 1)];

  const recentClients = Array.from(
    new Set(projects.map((p) => p.client.trim()).filter(Boolean))
  ).slice(0, 5);
  const firstStat = settings.stats[0];

  return (
    <section id="top" className="relative isolate overflow-hidden pt-28 sm:pt-32 pb-16 sm:pb-20">
      {/* Sky-blue atmospheric backdrop fading smoothly into crisp white (matches reference) */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <img
          src={settings.heroImage}
          alt=""
          className="w-full h-full object-cover object-top scale-105"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(16,96,204,0.42) 0%, rgba(36,136,242,0.22) 44%, rgba(255,255,255,0.72) 76%, #FFFFFF 95%)',
          }}
        />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-5 sm:px-8">
        {/* Eyebrow Pill + Headline + Subtitle */}
        <div className="text-center max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/25 backdrop-blur-md border border-white/40 text-white text-xs font-medium tracking-wide shadow-sm mb-5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{settings.heroEyebrow}</span>
          </div>

          <h1 className="font-display font-extrabold text-4xl sm:text-5xl md:text-[54px] leading-[1.08] tracking-tight text-white drop-shadow-[0_2px_18px_rgba(12,62,130,0.28)]">
            {settings.heroTitleLine1}
            <br />
            {settings.heroTitleLine2}
          </h1>

          <p className="mt-4 text-sm sm:text-base text-white/95 max-w-lg mx-auto leading-relaxed font-normal drop-shadow-[0_1px_10px_rgba(12,62,130,0.22)]">
            {settings.heroSubtitle}
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenInquiry()}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white text-[#0B1220] text-sm font-semibold shadow-float hover:bg-sky-50 transition-all cursor-pointer"
            >
              Start a Project
              <ArrowRight className="w-4 h-4" />
            </button>
            <a
              href="#work"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#0B1F3B]/30 backdrop-blur-md text-white border border-white/35 text-sm font-semibold hover:bg-[#0B1F3B]/45 transition-all"
            >
              View Portfolio
            </a>
          </div>
        </div>

        {/* Centerpiece Interactive Device Frame + Floating Cards (matching reference hero layout) */}
        <div className="relative mt-12 sm:mt-14 max-w-4xl mx-auto flex flex-col md:flex-row items-center justify-center">
          {/* Left 5-star review badge (only shown when you set a reviews count) */}
          {settings.reviewsCount && (
          <div className="order-2 md:order-1 mt-6 md:mt-0 md:absolute md:left-0 lg:-left-4 md:bottom-12 z-20 flex flex-col items-center md:items-start">
            <div className="bg-white/95 backdrop-blur-md rounded-2xl px-4 py-3.5 shadow-float border border-sky-100">
              <div className="flex items-center gap-1 mb-1.5">
                {[0, 1, 2, 3, 4].map((idx) => (
                  <span
                    key={idx}
                    className="w-5 h-5 rounded-[4px] bg-[#00B67A] flex items-center justify-center text-white"
                  >
                    <Star className="w-3 h-3 fill-white" />
                  </span>
                ))}
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-display font-extrabold text-2xl text-[#0B1220]">
                  {settings.reviewsCount}
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 leading-tight">
                  {settings.reviewsLabel}
                </span>
              </div>
            </div>
          </div>
          )}

          {/* Left Floating Glass Metric Card */}
          <div className="hidden md:block absolute left-2 lg:left-6 top-12 z-20 animate-float-slow">
            <div className="bg-white/95 backdrop-blur-md rounded-2xl p-4 shadow-float border border-sky-100 w-52">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
                <span>{firstStat ? 'Studio Track Record' : 'Brand Deliverables'}</span>
                <span className="px-2 py-0.5 rounded-full bg-sky-50 text-[#1E88E5] font-semibold">
                  Ready
                </span>
              </div>
              <div className="mt-2 font-display font-extrabold text-2xl text-[#0B1220]">
                {firstStat ? `${firstStat.value} ${firstStat.label}` : 'Full File Kit'}
              </div>
              <div className="mt-1.5 flex items-center gap-1.5 text-xs text-emerald-600 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Print, SVG &amp; Web Files</span>
              </div>
            </div>
          </div>

          {/* Central Sleek Showcase Device Frame */}
          <div className="order-1 md:order-2 relative z-10 w-full max-w-[330px] sm:max-w-[360px] rounded-[40px] bg-[#0B1220] p-3 shadow-device border-[3px] border-slate-800/80">
            {/* Dynamic Island notch */}
            <div className="mx-auto w-24 h-5 rounded-full bg-[#050912] mb-2 flex items-center justify-end pr-2">
              <span className="w-2 h-2 rounded-full bg-sky-500/50" />
            </div>

            <div className="bg-white rounded-[30px] overflow-hidden p-4">
              {/* Studio Header inside device */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#1E88E5] to-[#60A5FA] text-white flex items-center justify-center font-display font-bold text-xs">
                    EG
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#0B1220]">{settings.brandName}</p>
                    <p className="text-[10px] text-slate-400">Live Portfolio Showcase</p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 text-[10px] font-semibold">
                  {new Date().getFullYear()} Work
                </span>
              </div>

              {current ? (
                <>
                  {/* Interactive Project Switcher Pills */}
                  {showcase.length > 1 && (
                    <div
                      className="mt-3 grid gap-1.5 bg-slate-100 p-1 rounded-xl"
                      style={{ gridTemplateColumns: `repeat(${showcase.length}, minmax(0, 1fr))` }}
                    >
                      {showcase.map((p, idx) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setActiveTab(idx)}
                          className={`py-1.5 px-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer truncate ${
                            activeTab === idx
                              ? 'bg-[#1E88E5] text-white shadow-sm'
                              : 'text-slate-600 hover:text-[#0B1220]'
                          }`}
                        >
                          {p.category}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Featured Preview Image */}
                  <button
                    type="button"
                    onClick={() => onSelectProject(current)}
                    className="mt-3 relative block w-full rounded-2xl overflow-hidden aspect-[4/3] bg-slate-100 cursor-pointer"
                  >
                    {current.image ? (
                      <img
                        src={current.image}
                        alt={current.title}
                        className="w-full h-full object-cover transition-all duration-300"
                      />
                    ) : (
                      <span className="w-full h-full flex items-center justify-center text-slate-300">
                        <ImageIcon className="w-10 h-10" />
                      </span>
                    )}
                    {current.metricValue && (
                      <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur text-[10px] font-bold text-[#0B1220] shadow-sm">
                        {current.metricValue} {current.metricLabel}
                      </span>
                    )}
                  </button>

                  {/* Project Meta Footer */}
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-display font-bold text-sm text-[#0B1220] truncate">
                        {current.client || current.title}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">{current.tagline || current.title}</p>
                    </div>
                    <div className="flex items-center -space-x-1 shrink-0">
                      {current.palette.slice(0, 4).map((hex) => (
                        <span
                          key={hex}
                          style={{ backgroundColor: hex }}
                          className="w-4 h-4 rounded-full border border-white shadow-xs"
                          title={hex}
                        />
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <div className="mt-3 rounded-2xl aspect-[4/3] bg-gradient-to-br from-sky-50 to-sky-100 flex flex-col items-center justify-center text-center p-6">
                  <Sparkles className="w-8 h-8 text-[#1E88E5]" />
                  <p className="mt-2 font-display font-bold text-sm text-[#0B1220]">New work coming soon</p>
                  <p className="text-[11px] text-slate-500">Our latest designs will appear here.</p>
                </div>
              )}

              {/* Recent client initials (from your portfolio) */}
              {recentClients.length > 0 && (
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                    Recent Clients
                  </span>
                  <div className="flex items-center -space-x-1.5">
                    {recentClients.map((client, i) => (
                      <span
                        key={client}
                        title={client}
                        className="w-6 h-6 rounded-full border-2 border-white flex items-center justify-center text-[9px] font-bold text-white"
                        style={{ backgroundColor: AVATAR_COLORS[i % AVATAR_COLORS.length] }}
                      >
                        {initialsOf(client)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Floating Glass Card */}
          <div className="hidden md:block absolute right-2 lg:right-6 bottom-16 z-20 animate-float-delayed">
            <div className="bg-white/95 backdrop-blur-md rounded-2xl p-4 shadow-float border border-sky-100 w-56">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-sky-50 text-[#1E88E5] flex items-center justify-center">
                  <Palette className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#0B1220]">Fast Turnaround</p>
                  <p className="text-[11px] text-slate-500">Logo projects in 5–7 days</p>
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px]">
                <span className="text-slate-500 flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5 text-[#1E88E5]" />
                  Vector + Guidelines
                </span>
                <span className="font-bold text-[#1E88E5]">100%</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
