import React from 'react';
import { ShieldCheck } from 'lucide-react';

// =====================================================================
// Marketplace pages: how protected hiring works, in four steps
// =====================================================================

const STEPS = [
  ['Request or post a job', 'Describe what you need to a freelancer, or post a job and let reviewed freelancers apply.'],
  ['Accept a clear quote', 'The freelancer sends an itemised quote with a price and delivery time. Nothing is paid until you accept.'],
  ['Pay estemsol', 'You pay estemsol, not the freelancer. We hold the payment and the freelancer starts work.'],
  ['Approve, then they’re paid', 'Comment on previews in your review room. Once you approve, your files unlock and the freelancer is paid.'],
];

export const HowHiringWorks: React.FC = () => (
  <section aria-labelledby="how-hiring" className="py-14 sm:py-16 bg-[#F7FAFD] border-t border-[#E3ECF6]">
    <div className="max-w-6xl mx-auto px-5 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id="how-hiring" className="font-display font-bold text-[24px] sm:text-[28px] tracking-[-0.02em] text-[#071C41]">
          How hiring works
        </h2>
        <p className="inline-flex items-center gap-2 text-[14px] font-semibold text-emerald-700">
          <ShieldCheck className="w-4 h-4" /> Payment protected by estemsol
        </p>
      </div>
      <ol className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {STEPS.map(([t, d], i) => (
          <li key={t} className="relative">
            <span className="w-9 h-9 rounded-full bg-[#071C41] text-white grid place-items-center font-display font-bold text-[15px]">{i + 1}</span>
            <p className="mt-3 font-semibold text-[16px] text-[#071C41]">{t}</p>
            <p className="mt-1 text-[14.5px] text-slate-600 leading-[1.65]">{d}</p>
          </li>
        ))}
      </ol>
      <p className="mt-8 text-[13.5px] text-slate-500">
        Something wrong? Report a problem and the payment stays on hold while we sort it out.{' '}
        <a href="refund.html#4-freelancer-marketplace-projects" className="font-semibold text-[#0690CF] hover:underline">
          Refunds for marketplace projects
        </a>
      </p>
    </div>
  </section>
);
