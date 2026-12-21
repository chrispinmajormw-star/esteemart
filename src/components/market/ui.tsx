import React from 'react';
import { ShieldCheck } from 'lucide-react';

/** "TP" badge when a freelancer has no photo */
export const Initials: React.FC<{ name: string; className?: string }> = ({ name, className = '' }) => (
  <div className={`flex items-center justify-center bg-[#E3EEF9] text-[#0690CF] font-display font-bold ${className}`}>
    {name
      .split(/\s+/)
      .map((w) => w[0])
      .slice(0, 2)
      .join('')
      .toUpperCase()}
  </div>
);

export const field =
  'w-full px-3.5 py-2.5 rounded-xl border border-[#D6E4F3] bg-white text-[14.5px] text-[#071C41] placeholder:text-slate-400 focus:outline-none focus:border-[#0690CF] focus:ring-2 focus:ring-sky-100';
export const label = 'block text-[13px] font-semibold text-[#071C41] mb-1.5';
export const btn =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-[14px] font-semibold transition-colors cursor-pointer disabled:opacity-60';
export const btnBlue = `${btn} bg-[#0690CF] text-white hover:bg-[#057bb1]`;
export const btnLine = `${btn} border border-[#D6E4F3] text-[#071C41] hover:border-[#0690CF]`;

/** "Payment through estemsol" promise, shown wherever a client hires */
/** One-line version for forms that need to fit the screen */
export const ProtectionNoteShort: React.FC = () => (
  <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-[13px] text-emerald-800">
    <ShieldCheck className="w-4 h-4 shrink-0" />
    <span>
      <b>Protected payment:</b> you pay estemsol; the freelancer is paid when you approve the work.{' '}
      <a href="terms.html#13-freelancer-marketplace-how-it-works" target="_blank" rel="noopener" className="font-semibold underline whitespace-nowrap">
        How it works
      </a>
    </span>
  </p>
);

export const ProtectionNote: React.FC<{ className?: string }> = ({ className = '' }) => (
  <p className={`rounded-xl bg-emerald-50 p-4 text-[13.5px] leading-[1.6] text-emerald-800 ${className}`}>
    <b>Protected payment:</b> you pay estemsol, not the freelancer directly. We hold the payment while the work is done and
    release it to the freelancer when you approve the final work. Keep payments inside the platform to stay protected.{' '}
    <a href="terms.html#13-freelancer-marketplace-how-it-works" target="_blank" rel="noopener" className="font-semibold underline">
      How it works
    </a>
    {' · '}
    <a href="refund.html#4-freelancer-marketplace-projects" target="_blank" rel="noopener" className="font-semibold underline">
      Refunds
    </a>
  </p>
);
