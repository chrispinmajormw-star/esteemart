import React from 'react';
import { Check, Sparkles } from 'lucide-react';

export const ProcessSection: React.FC = () => {
  return (
    <section id="process" className="py-16 sm:py-24 bg-white">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        {/* Section Header matching reference */}
        <div className="text-center max-w-xl mx-auto">
          <span className="inline-block px-3.5 py-1 rounded-full bg-[#EBF4FF] text-[#1E88E5] text-xs font-semibold border border-[#CDE3FE]">
            Why Choose Us
          </span>
          <h2 className="mt-3 font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#0B1220]">
            Your Brand Success,
            <br />
            Our Creative Craft
          </h2>
          <p className="mt-3 text-sm sm:text-[15px] text-slate-500 leading-relaxed">
            Streamline your logo creation, website designing, and brand launch with a focused
            three-step creative workflow built for speed and clarity.
          </p>
        </div>

        {/* 3 Signature Sky-Blue Folder-Tab Cards */}
        <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-7 pt-4">
          {/* Card 1: Discovery & Brief */}
          <div className="folder-card bg-[#A7D3F8] p-5 sm:p-6 shadow-card flex flex-col justify-between">
            <div className="bg-white/95 rounded-2xl p-4 shadow-sm border border-white">
              <p className="text-xs font-bold text-[#0B1220] mb-3">Brand Brief</p>
              <div className="space-y-2">
                <div className="px-3 py-2 rounded-lg bg-[#F5F9FF] border border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
                  <span>Brand Vision</span>
                  <span className="w-2 h-2 rounded-full bg-[#1E88E5]" />
                </div>
                <div className="px-3 py-2 rounded-lg bg-[#F5F9FF] border border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
                  <span>Target Audience</span>
                  <span className="text-[10px] font-semibold text-[#1E88E5]">Defined</span>
                </div>
                <div className="px-3 py-2 rounded-lg bg-[#0B1220] text-white text-[11px] font-semibold text-center">
                  Kickoff Workshop
                </div>
              </div>
            </div>

            <div className="mt-4 bg-white rounded-2xl p-4 shadow-xs">
              <h3 className="font-display font-bold text-base text-[#0B1220]">
                Discovery Brief First
              </h3>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                Share your positioning, inspiration, and audience goals in a guided 15-minute
                creative intake.
              </p>
            </div>
          </div>

          {/* Card 2: Visual Identity System */}
          <div className="folder-card bg-[#98C8F5] p-5 sm:p-6 shadow-card flex flex-col justify-between">
            <div className="bg-white/95 rounded-2xl p-4 shadow-sm border border-white">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-bold text-[#0B1220]">Visual System</span>
                <span className="px-2 py-0.5 rounded-full bg-sky-50 text-[#1E88E5] text-[10px] font-bold">
                  v2.4
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-[#F5F9FF] p-2.5 border border-sky-100">
                  <span className="text-[10px] text-slate-400">Primary Type</span>
                  <p className="font-display font-extrabold text-sm text-[#0B1220] mt-0.5">
                    Aa Bb Cc
                  </p>
                </div>
                <div className="rounded-xl bg-[#F5F9FF] p-2.5 border border-sky-100">
                  <span className="text-[10px] text-slate-400">Palette</span>
                  <div className="flex items-center gap-1 mt-1.5">
                    <span className="w-4 h-4 rounded-full bg-[#0E2A5C]" />
                    <span className="w-4 h-4 rounded-full bg-[#1E88E5]" />
                    <span className="w-4 h-4 rounded-full bg-[#93C5FD]" />
                  </div>
                </div>
              </div>
              <div className="mt-2.5 px-3 py-2 rounded-xl bg-sky-50/80 flex items-center justify-between text-[11px]">
                <span className="text-slate-600 font-medium">Logo Grid &amp; Marks</span>
                <Sparkles className="w-3.5 h-3.5 text-[#1E88E5]" />
              </div>
            </div>

            <div className="mt-4 bg-white rounded-2xl p-4 shadow-xs">
              <h3 className="font-display font-bold text-base text-[#0B1220]">
                Craft Identity System
              </h3>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                Receive curated logo concepts, custom typography pairings, and real-world brand
                mockups.
              </p>
            </div>
          </div>

          {/* Card 3: Delivery Ready */}
          <div className="folder-card bg-[#A7D3F8] p-5 sm:p-6 shadow-card flex flex-col justify-between">
            <div className="bg-white/95 rounded-2xl p-4 shadow-sm border border-white flex flex-col justify-between min-h-[154px]">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-400">Brand Export Kit</span>
                <span className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                  <Check className="w-3 h-3" />
                </span>
              </div>
              <div className="my-2">
                <p className="font-display font-extrabold text-3xl text-[#0B1220] tracking-tight">
                  100%
                </p>
                <p className="text-xs font-semibold text-[#1E88E5]">Print &amp; Digital Ready</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['SVG', 'AI', 'Web', 'Figma'].map((fmt) => (
                  <span
                    key={fmt}
                    className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold"
                  >
                    {fmt}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-4 bg-white rounded-2xl p-4 shadow-xs">
              <h3 className="font-display font-bold text-base text-[#0B1220]">
                Launch in Days, Not Months
              </h3>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                Download neatly organized source files, brand guidelines, and social templates ready
                to deploy.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
