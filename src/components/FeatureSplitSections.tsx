import React, { useState } from 'react';
import { CheckCircle2, ArrowRight } from 'lucide-react';
import { assetUrl } from '../utils/assets';

interface FeatureSplitSectionsProps {
  onOpenInquiry: (presetPackage?: string) => void;
}

const CHART_SERIES: Record<string, { label: string; value: string; points: string }> = {
  '30D': {
    label: 'Brand Reach Lift',
    value: '2,568+ Impressions',
    points: 'M 10 68 L 55 56 L 100 60 L 145 34 L 190 42 L 235 20',
  },
  '90D': {
    label: 'Campaign Engagement',
    value: '8,420+ Interactions',
    points: 'M 10 72 L 55 62 L 100 44 L 145 48 L 190 26 L 235 14',
  },
  '1Y': {
    label: 'Client Revenue Impact',
    value: '+148% Growth',
    points: 'M 10 76 L 55 64 L 100 50 L 145 38 L 190 24 L 235 10',
  },
};

export const FeatureSplitSections: React.FC<FeatureSplitSectionsProps> = ({ onOpenInquiry }) => {
  const [timeframe, setTimeframe] = useState<'30D' | '90D' | '1Y'>('30D');
  const activeSeries = CHART_SERIES[timeframe];

  return (
    <section id="services" className="py-16 sm:py-24 bg-white">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 space-y-20 sm:space-y-28">
        {/* Split Row 1: Text Left + Photo & Floating Chart Card Right (matches reference) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-5">
            <span className="inline-block px-3.5 py-1 rounded-full bg-[#EBF4FF] text-[#1E88E5] text-xs font-semibold border border-[#CDE3FE]">
              Proven Results
            </span>
            <h2 className="mt-3 font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#0B1220] leading-[1.15]">
              Don&apos;t just take our word for it
            </h2>
            <p className="mt-3 text-sm sm:text-[15px] text-slate-500 leading-relaxed">
              Great design isn&apos;t just decoration—it builds instant trust, elevates perceived
              value, and turns first-time visitors into loyal brand advocates.
            </p>

            {/* Floating soft-blue social card matching reference "150+ active clients in 2024" */}
            <div className="mt-6 inline-block rounded-2xl bg-[#F2F8FF] border border-sky-100 p-4 shadow-xs">
              <p className="text-xs font-semibold text-[#0B1220]">
                150+ active brands in 2026
              </p>
              <div className="mt-3 flex items-center gap-3">
                <div className="flex items-center -space-x-2">
                  {['EM', 'SK', 'JD', 'AR', 'TL'].map((initials, idx) => (
                    <span
                      key={initials}
                      className="w-8 h-8 rounded-full border-2 border-white flex items-center justify-center text-[10px] font-bold text-white shadow-xs"
                      style={{
                        backgroundColor: ['#1E88E5', '#0E2A5C', '#38BDF8', '#4F46E5', '#0F172A'][
                          idx
                        ],
                      }}
                    >
                      {initials}
                    </span>
                  ))}
                </div>
                <a
                  href="#work"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0B1220] text-white text-xs font-semibold hover:bg-[#1E88E5] transition-colors"
                >
                  Explore Work
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 relative">
            <div className="relative rounded-3xl overflow-hidden aspect-[4/3] shadow-card border border-slate-100">
              <img
                src={assetUrl('images/studio-collab.jpg')}
                alt="Esteemart Graphics creative team reviewing color swatches and print layouts"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/20 via-transparent to-transparent" />
            </div>

            {/* Overlapping White Analytics Card (mirroring reference "Recent transaction 2,568 USD") */}
            <div className="mt-4 sm:mt-0 sm:absolute sm:bottom-6 sm:left-6 sm:right-auto sm:w-[310px] bg-white rounded-2xl p-5 shadow-float border border-sky-100">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 font-medium">{activeSeries.label}</span>
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-semibold">
                  Verified
                </span>
              </div>
              <p className="mt-1 font-display font-extrabold text-xl text-[#0B1220]">
                {activeSeries.value}
              </p>

              {/* Clean SVG Sparkline */}
              <div className="mt-3">
                <svg viewBox="0 0 245 84" className="w-full h-20 overflow-visible">
                  <defs>
                    <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6366F1" stopOpacity="0.22" />
                      <stop offset="100%" stopColor="#6366F1" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>
                  <path
                    d={`${activeSeries.points} L 235 80 L 10 80 Z`}
                    fill="url(#sparkFill)"
                  />
                  <path
                    d={activeSeries.points}
                    fill="none"
                    stroke="#6366F1"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                {(['30D', '90D', '1Y'] as const).map((period) => (
                  <button
                    key={period}
                    type="button"
                    onClick={() => setTimeframe(period)}
                    className={`px-2.5 py-1 rounded-full font-semibold transition-colors cursor-pointer ${
                      timeframe === period
                        ? 'bg-sky-50 text-[#1E88E5]'
                        : 'text-slate-400 hover:text-slate-700'
                    }`}
                  >
                    {period === '30D' ? 'Last 30 Days' : period === '90D' ? 'Quarter' : 'Full Year'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Split Row 2: Photo & Floating Donut Card Left + Checklist Right (matches reference) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 relative order-2 lg:order-1">
            <div className="relative rounded-3xl overflow-hidden aspect-[4/4] sm:aspect-[4/3.6] shadow-card border border-slate-100 bg-sky-50">
              <img
                src={assetUrl('images/studio-director.jpg')}
                alt="Creative Director at Esteemart Graphics reviewing brand assets on tablet"
                className="w-full h-full object-cover object-top"
              />
            </div>

            {/* Overlapping White Donut Card (mirroring reference purple ring card) */}
            <div className="mt-4 sm:mt-0 sm:absolute sm:bottom-6 sm:left-6 bg-white rounded-2xl p-4 shadow-float border border-sky-100 w-full sm:w-64">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-[#0B1220]">Deliverable Mix</span>
                <span className="text-[10px] font-semibold text-[#1E88E5] bg-sky-50 px-2 py-0.5 rounded-full">
                  Included
                </span>
              </div>
              <div className="flex items-center gap-4">
                <div className="relative w-20 h-20 shrink-0">
                  <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                    <circle
                      cx="18"
                      cy="18"
                      r="14"
                      fill="none"
                      stroke="#EBF4FF"
                      strokeWidth="4.5"
                    />
                    <circle
                      cx="18"
                      cy="18"
                      r="14"
                      fill="none"
                      stroke="#5B4DF7"
                      strokeWidth="4.5"
                      strokeDasharray="62 100"
                      strokeLinecap="round"
                    />
                    <circle
                      cx="18"
                      cy="18"
                      r="14"
                      fill="none"
                      stroke="#38BDF8"
                      strokeWidth="4.5"
                      strokeDasharray="24 100"
                      strokeDashoffset="-64"
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-display font-extrabold text-xs text-[#0B1220]">100%</span>
                  </div>
                </div>

                <div className="space-y-1.5 text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#5B4DF7]" />
                    <span className="text-slate-600 font-medium">Logo &amp; Brand (50%)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#38BDF8]" />
                    <span className="text-slate-600 font-medium">Website Design (35%)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#CBE6FF]" />
                    <span className="text-slate-600 font-medium">Packaging &amp; Print (15%)</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 order-1 lg:order-2">
            <span className="inline-block px-3.5 py-1 rounded-full bg-[#EBF4FF] text-[#1E88E5] text-xs font-semibold border border-[#CDE3FE]">
              Crafted for Scale
            </span>
            <h2 className="mt-3 font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#0B1220] leading-[1.15]">
              Smart Design Systems Built for Growth
            </h2>
            <p className="mt-3 text-sm sm:text-[15px] text-slate-500 leading-relaxed">
              Every logo, website, and visual system we craft at Esteemart Graphics is engineered to
              look crisp across mobile screens, corporate websites, packaging, and print media.
            </p>

            <ul className="mt-6 space-y-3.5">
              {[
                'Custom logo creation with full vector master files (AI, SVG, PDF)',
                'Responsive website designing built for speed, clarity & conversions',
                'Print-ready packaging, social kits & cohesive brand guidelines',
              ].map((benefit) => (
                <li key={benefit} className="flex items-start gap-3 text-sm text-slate-700">
                  <CheckCircle2 className="w-5 h-5 text-[#1E88E5] shrink-0 mt-0.5" />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={() => onOpenInquiry('Website & Brand Pro')}
              className="mt-7 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#0B1220] text-white text-sm font-semibold hover:bg-[#1E88E5] transition-colors cursor-pointer"
            >
              Book a Creative Call
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
