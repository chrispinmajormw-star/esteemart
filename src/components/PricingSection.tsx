import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { useSiteContent } from '../lib/SiteContentContext';

interface PricingSectionProps {
  onOpenInquiry: (presetPackage?: string) => void;
}

export const PricingSection: React.FC<PricingSectionProps> = ({ onOpenInquiry }) => {
  const { content } = useSiteContent();
  const tiers = content.tiers;
  const hasRetainer = tiers.some((t) => t.retainerPrice);
  const [retainer, setRetainer] = useState(false);
  if (tiers.length === 0) return null;

  return (
    <section id="pricing" className="py-16 sm:py-24 bg-[#F8FBFF] border-t border-sky-100/70">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        {/* Header + Billing Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div>
            <span className="inline-block px-3.5 py-1 rounded-full bg-[#EBF4FF] text-[#1E88E5] text-xs font-semibold border border-[#CDE3FE]">
              Transparent Packages
            </span>
            <h2 className="mt-3 font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#0B1220]">
              Pick your best package
            </h2>
          </div>

          {hasRetainer && (
          <div className="flex items-center gap-3 self-start sm:self-auto shrink-0 whitespace-nowrap">
            <span
              className={`text-xs font-semibold whitespace-nowrap ${
                !retainer ? 'text-[#0B1220]' : 'text-slate-400'
              }`}
            >
              One-Time
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={retainer}
              onClick={() => setRetainer((prev) => !prev)}
              className="relative w-12 h-6 rounded-full bg-[#0B1220] transition-colors p-0.5 cursor-pointer shrink-0"
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                  retainer ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
            <span
              className={`text-xs font-semibold whitespace-nowrap ${
                retainer ? 'text-[#0B1220]' : 'text-slate-400'
              }`}
            >
              Retainer
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[#EBF4FF] text-[#1E88E5] text-[10px] font-bold whitespace-nowrap">
              20% OFF
            </span>
          </div>
          )}
        </div>

        {/* 3 Pricing Cards matching reference */}
        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {tiers.map((tier) => {
            const price = (retainer && tier.retainerPrice) || tier.projectPrice;
            return (
              <div
                key={tier.id}
                className={`bg-white rounded-3xl p-7 flex flex-col justify-between transition-all ${
                  tier.popular
                    ? 'border-2 border-[#60A5FA] shadow-float relative'
                    : 'border border-slate-200/90 shadow-card'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display font-bold text-lg text-[#0B1220]">{tier.name}</h3>
                    {tier.popular && (
                      <span className="px-3 py-0.5 rounded-full bg-[#EBF4FF] text-[#1E88E5] text-[11px] font-bold">
                        Popular
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{tier.subtitle}</p>

                  <div className="mt-5 flex items-baseline gap-1.5 flex-wrap">
                    <span className="font-display font-extrabold text-3xl sm:text-[32px] text-[#0B1220] tracking-tight">
                      {price}
                    </span>
                    <span className="text-xs text-slate-400 font-medium">
                      {retainer && tier.retainerPrice ? '/ month' : '/ project'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenInquiry(tier.name)}
                    className={`mt-6 w-full py-3 rounded-full text-xs font-bold transition-all cursor-pointer ${
                      tier.popular
                        ? 'bg-[#0B1220] text-white hover:bg-[#1E88E5] shadow-sm'
                        : 'bg-white text-[#0B1220] border border-slate-200 hover:border-[#1E88E5] hover:text-[#1E88E5]'
                    }`}
                  >
                    {tier.ctaLabel}
                  </button>

                  <ul className="mt-6 pt-5 border-t border-slate-100 space-y-3">
                    {tier.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5 text-xs text-slate-600">
                        <span className="w-4 h-4 rounded-full bg-[#EBF4FF] text-[#1E88E5] flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
