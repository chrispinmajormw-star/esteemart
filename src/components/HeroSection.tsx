import React, { useState } from 'react';
import { Sparkles, ArrowRight, Layers, Palette, CheckCircle2, Star } from 'lucide-react';
import { assetUrl } from '../utils/assets';

interface HeroSectionProps {
  onOpenInquiry: (presetPackage?: string) => void;
}

const SHOWCASE_TABS = [
  {
    id: 'logos',
    label: 'Logo Design',
    client: 'Solaris Atelier',
    metric: '+64% Recall',
    subtitle: 'Custom Logo System & Stationery',
    image: assetUrl('images/work-branding.jpg'),
    palette: ['#0E2A5C', '#247BE5', '#93C5FD'],
  },
  {
    id: 'websites',
    label: 'Web Design',
    client: 'Lumina Digital',
    metric: '+48% Signups',
    subtitle: 'Responsive Website & UI System',
    image: assetUrl('images/studio-collab.jpg'),
    palette: ['#1E88E5', '#60A5FA', '#0B1220'],
  },
  {
    id: 'packaging',
    label: 'Packaging',
    client: 'Aether Pure',
    metric: '2.8x Retail Lift',
    subtitle: 'Frosted Vessels & Structural Die-Lines',
    image: assetUrl('images/work-packaging.jpg'),
    palette: ['#0B1F3B', '#3898EC', '#CBE6FF'],
  },
];

export const HeroSection: React.FC<HeroSectionProps> = ({ onOpenInquiry }) => {
  const [activeTab, setActiveTab] = useState(0);
  const current = SHOWCASE_TABS[activeTab];

  return (
    <section id="top" className="relative isolate overflow-hidden pt-28 sm:pt-32 pb-16 sm:pb-20">
      {/* Sky-blue atmospheric backdrop fading smoothly into crisp white (matches reference) */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <img
          src={assetUrl('images/hero-sky.jpg')}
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
            <span>Logo Creation, Website Design &amp; Visual Branding</span>
          </div>

          <h1 className="font-display font-extrabold text-4xl sm:text-5xl md:text-[54px] leading-[1.08] tracking-tight text-white drop-shadow-[0_2px_18px_rgba(12,62,130,0.28)]">
            Elevate Your Brand,
            <br />
            Amplify Your Vision
          </h1>

          <p className="mt-4 text-sm sm:text-base text-white/95 max-w-lg mx-auto leading-relaxed font-normal drop-shadow-[0_1px_10px_rgba(12,62,130,0.22)]">
            Custom logo creation, modern website designing, and visual brand identities crafted with
            clarity and character for ambitious businesses.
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
          {/* Left Trustpilot-style 5-star review badge */}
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
                <span className="font-display font-extrabold text-2xl text-[#0B1220]">500+</span>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 leading-tight">
                  5-Star Client
                  <br />
                  Reviews
                </span>
              </div>
            </div>
          </div>

          {/* Left Floating Glass Metric Card */}
          <div className="hidden md:block absolute left-2 lg:left-6 top-12 z-20 animate-float-slow">
            <div className="bg-white/95 backdrop-blur-md rounded-2xl p-4 shadow-float border border-sky-100 w-52">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
                <span>Brand Deliverables</span>
                <span className="px-2 py-0.5 rounded-full bg-sky-50 text-[#1E88E5] font-semibold">
                  Ready
                </span>
              </div>
              <div className="mt-2 font-display font-extrabold text-2xl text-[#0B1220]">
                48+ Assets
              </div>
              <div className="mt-1.5 flex items-center gap-1.5 text-xs text-emerald-600 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Print, SVG &amp; Figma Kit</span>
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
                    <p className="text-xs font-bold text-[#0B1220]">Esteemart Studio</p>
                    <p className="text-[10px] text-slate-400">Live Portfolio Showcase</p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 text-[10px] font-semibold">
                  2026 Reel
                </span>
              </div>

              {/* Interactive Category Switcher Pills */}
              <div className="mt-3 grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl">
                {SHOWCASE_TABS.map((tab, idx) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(idx)}
                    className={`py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                      activeTab === idx
                        ? 'bg-[#1E88E5] text-white shadow-sm'
                        : 'text-slate-600 hover:text-[#0B1220]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Featured Preview Image */}
              <div className="mt-3 relative rounded-2xl overflow-hidden aspect-[4/3] bg-slate-100">
                <img
                  src={current.image}
                  alt={current.client}
                  className="w-full h-full object-cover transition-all duration-300"
                />
                <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur text-[10px] font-bold text-[#0B1220] shadow-sm">
                  {current.metric}
                </div>
              </div>

              {/* Project Meta Footer */}
              <div className="mt-3 flex items-center justify-between">
                <div>
                  <p className="font-display font-bold text-sm text-[#0B1220]">{current.client}</p>
                  <p className="text-[11px] text-slate-500">{current.subtitle}</p>
                </div>
                <div className="flex items-center -space-x-1">
                  {current.palette.map((hex) => (
                    <span
                      key={hex}
                      style={{ backgroundColor: hex }}
                      className="w-4 h-4 rounded-full border border-white shadow-xs"
                      title={hex}
                    />
                  ))}
                </div>
              </div>

              {/* Mini Client Avatars Row (echoing reference "Recent recipients") */}
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                  Recent Clients
                </span>
                <div className="flex items-center -space-x-1.5">
                  {['SA', 'AP', 'NF', 'LT', 'KC'].map((initials, i) => (
                    <span
                      key={initials}
                      className="w-6 h-6 rounded-full border-2 border-white flex items-center justify-center text-[9px] font-bold text-white"
                      style={{
                        backgroundColor: ['#1E88E5', '#0E2A5C', '#38BDF8', '#4F46E5', '#0F172A'][
                          i
                        ],
                      }}
                    >
                      {initials}
                    </span>
                  ))}
                </div>
              </div>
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
                  <p className="text-xs font-bold text-[#0B1220]">7-Day Brand Sprint</p>
                  <p className="text-[11px] text-slate-500">First concepts in 72h</p>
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
