import React from 'react';
import { CheckCircle2, ArrowRight } from 'lucide-react';
import { useSiteContent } from '../lib/SiteContentContext';

interface ServicesSectionProps {
  onOpenInquiry: (presetPackage?: string) => void;
}

/** What we do: owner photo + services checklist. */
export const ServicesSection: React.FC<ServicesSectionProps> = ({ onOpenInquiry }) => {
  const { settings } = useSiteContent().content;

  return (
    <section className="py-16 sm:py-24 bg-white">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        {/* Row 2: Owner photo + services checklist */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 relative order-2 lg:order-1">
            <div className="relative rounded-3xl overflow-hidden aspect-[4/4] sm:aspect-[4/3.6] shadow-card border border-slate-100 bg-sky-50">
              <img
                src={settings.ownerImage}
                alt={settings.ownerName || settings.ownerRole}
                className="w-full h-full object-cover object-top"
              />
            </div>

            {settings.ownerName && (
              <div className="mt-4 sm:mt-0 sm:absolute sm:bottom-6 sm:left-6 bg-white rounded-2xl px-5 py-4 shadow-float border border-sky-100">
                <p className="font-display font-bold text-base text-[#0B1220]">{settings.ownerName}</p>
                <p className="text-xs text-[#1E88E5] font-semibold">{settings.ownerRole}</p>
              </div>
            )}
          </div>

          <div className="lg:col-span-6 order-1 lg:order-2">
            <span className="inline-block px-3.5 py-1 rounded-full bg-[#EBF4FF] text-[#1E88E5] text-xs font-semibold border border-[#CDE3FE]">
              What We Do
            </span>
            <h2 className="mt-3 font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#0B1220] leading-[1.15]">
              {settings.servicesTitle}
            </h2>
            <p className="mt-3 text-sm sm:text-[15px] text-slate-500 leading-relaxed">
              {settings.servicesText}
            </p>

            <ul className="mt-6 space-y-3.5">
              {settings.services.filter(Boolean).map((service) => (
                <li key={service} className="flex items-start gap-3 text-sm text-slate-700">
                  <CheckCircle2 className="w-5 h-5 text-[#1E88E5] shrink-0 mt-0.5" />
                  <span>{service}</span>
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={() => onOpenInquiry()}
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
