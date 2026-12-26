import React from 'react';
import { ShieldCheck } from 'lucide-react';

// =====================================================================
// estemart marketplace: how protected hiring works, in four steps
// =====================================================================

const STEPS = [
  ['Request or post a job', 'Message a freelancer directly, or post a job on Joboard and let reviewed pros apply.'],
  ['Accept a clear quote', 'Receive an itemised MWK quote with price and delivery time. Nothing is paid until you accept.'],
  ['Pay estemart escrow', 'You pay estemart, not the freelancer directly. Funds stay protected while work is completed.'],
  ['Approve, then they’re paid', 'Inspect previews in your review room. Once approved, your files unlock and the freelancer is paid.'],
];

export const HowHiringWorks: React.FC = () => (
  <section id="how-it-works" aria-labelledby="how-hiring" className="py-14 sm:py-16 bg-[#F7FAFD] border-t border-[#E3ECF6]">
    <div className="max-w-7xl mx-auto px-5 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="how-hiring" className="font-display font-bold text-[24px] sm:text-[28px] tracking-[-0.02em] text-[#071C41]">
            How buying &amp; hiring works on estemart
          </h2>
          <p className="mt-1 text-[14px] text-slate-600">Built-in escrow protection on every order and custom quote.</p>
        </div>
        <p className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#ECF7F4] border border-[#CDE6DE] text-[13px] font-semibold text-[#0B6E53]">
          <ShieldCheck className="w-4 h-4 text-[#0F9D76]" /> Payment protected by estemart
        </p>
      </div>
      <ol className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {STEPS.map(([t, d], i) => (
          <li key={t} className="rounded-2xl border border-[#DCE6F2] bg-white p-5">
            <span className="w-9 h-9 rounded-xl bg-[#071C41] text-white grid place-items-center font-display font-bold text-[15px]">
              {i + 1}
            </span>
            <p className="mt-3.5 font-display font-semibold text-[16px] text-[#071C41]">{t}</p>
            <p className="mt-1.5 text-[14px] text-slate-600 leading-[1.6]">{d}</p>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-[13.5px] text-slate-500">
        Something wrong? Report a problem and the payment stays on hold while we sort it out.{' '}
        <a href="refund.html#4-freelancer-marketplace-projects" className="font-semibold text-[#0690CF] hover:underline">
          Refunds for marketplace projects
        </a>
      </p>
    </div>
  </section>
);
