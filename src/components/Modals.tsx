import React, { useEffect } from 'react';
import { CalendarCheck, Clock, MessageSquareText, X } from 'lucide-react';
import { InquiryForm } from './InquiryForm';

interface InquiryModalProps {
  open: boolean;
  presetPackage?: string;
  onClose: () => void;
}

/** "Book a consultation": a wide pop-up with the form side by side, so it all fits the window. */
export const InquiryModal: React.FC<InquiryModalProps> = ({ open, presetPackage, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#0B1220]/60 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="inq-title"
        className="relative w-full max-w-5xl max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] grid md:grid-cols-[280px_1fr] bg-white shadow-device rounded-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <aside className="hidden md:flex flex-col justify-between bg-[#071C41] text-white p-7 relative overflow-hidden">
          <div aria-hidden="true" className="absolute -right-20 -top-20 w-64 h-64 rounded-full border border-white/10" />
          <div aria-hidden="true" className="absolute -left-24 -bottom-24 w-64 h-64 rounded-full bg-accent/20 blur-3xl" />
          <div className="relative">
            <p className="text-[12px] font-semibold text-accent-bright">Book a consultation</p>
            <p className="mt-2 font-display font-bold text-[22px] leading-snug">A short brief is all we need to start.</p>
          </div>
          <ul className="relative space-y-4 text-[13.5px] text-[#C9D7E8]">
            {[
              [MessageSquareText, 'Tell us the idea', 'A few lines about what you want to build, design or learn.'],
              [Clock, 'We reply in a day', 'Within one business day, by email or WhatsApp.'],
              [CalendarCheck, 'Agree the plan', 'A clear scope and price before any work starts.'],
            ].map(([Icon, t, d]) => {
              const I = Icon as React.ElementType;
              return (
                <li key={t as string} className="flex gap-3">
                  <span className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0"><I className="w-4 h-4 text-accent-bright" aria-hidden="true" /></span>
                  <span><b className="block text-white font-semibold">{t as string}</b>{d as string}</span>
                </li>
              );
            })}
          </ul>
        </aside>
        <div className="overflow-y-auto p-5 sm:p-7">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inquiry form"
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center hover:bg-sky-50 hover:text-accent-ink cursor-pointer z-10"
          >
            <X className="w-4 h-4" />
          </button>
          <InquiryForm presetPackage={presetPackage} onDone={onClose} doneLabel="Close" layout="wide" />
        </div>
      </div>
    </div>
  );
};
