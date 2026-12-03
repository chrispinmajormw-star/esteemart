import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useSiteContent } from '../lib/SiteContentContext';

export const FaqSection: React.FC = () => {
  const { content } = useSiteContent();
  const { faqs, settings } = content;
  const [openIndex, setOpenIndex] = useState<number>(0);
  if (faqs.length === 0) return null;

  return (
    <section id="faq" className="py-16 sm:py-24 bg-white">
      <div className="max-w-3xl mx-auto px-5 sm:px-8">
        <div className="text-center">
          <span className="inline-block px-3.5 py-1 rounded-full bg-[#EBF4FF] text-[#1E88E5] text-xs font-semibold border border-[#CDE3FE]">
            FAQ
          </span>
          <h2 className="mt-3 font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#0B1220]">
            Frequently asked questions
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Everything you need to know about working with {settings.brandName}.
          </p>
        </div>

        <div className="mt-10 space-y-3.5">
          {faqs.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={item.id}
                className={`rounded-2xl border transition-all duration-200 overflow-hidden ${
                  isOpen
                    ? 'bg-gradient-to-r from-[#87C5FA] to-[#B7DDFC] border-[#78BDF8] shadow-card'
                    : 'bg-white border-slate-200 hover:border-sky-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                  aria-expanded={isOpen}
                  className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <span className="font-display font-bold text-sm text-[#0B1220]">
                    {item.question}
                  </span>
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                      isOpen ? 'bg-white/70 text-[#0B1220]' : 'text-slate-400'
                    }`}
                  >
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </span>
                </button>

                {isOpen && (
                  <div className="px-6 pb-5 pt-0 text-xs sm:text-sm text-[#0B1F3B]/90 leading-relaxed">
                    <span className="whitespace-pre-line">{item.answer}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
