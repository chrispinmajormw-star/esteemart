import React, { useEffect, useState } from 'react';
import { CheckCircle2, MessageCircle } from 'lucide-react';
import { whatsappLink } from '../lib/content';
import { supabase } from '../lib/supabase';
import { useSiteContent } from '../lib/SiteContentContext';
import { TermsCheckbox, agreementNote } from '../site/legal';

interface InquiryFormProps {
  presetPackage?: string;
  /** called when the visitor clicks the button on the "thank you" screen */
  onDone?: () => void;
  doneLabel?: string;
}

/** The "Start a Project" form — used in the pop-up and on the Contact page. */
export const InquiryForm: React.FC<InquiryFormProps> = ({ presetPackage, onDone, doneLabel = 'Send another message' }) => {
  const { content } = useSiteContent();
  const { tiers, settings } = content;
  const packageOptions = [
    ...tiers.map((t) => ({ value: t.name, label: t.projectPrice ? `${t.name} (${t.projectPrice})` : t.name })),
    { value: 'Websites & Web Platforms', label: 'Websites & Web Platforms' },
    { value: 'Mobile App Development', label: 'Mobile App Development' },
    { value: 'Map Creation & GIS Systems', label: 'Map Creation & GIS Systems' },
    { value: 'Organisation Management System', label: 'Organisation Management System' },
    { value: 'Dashboards & Analytics', label: 'Dashboards & Analytics' },
    { value: 'Graphics Designing', label: 'Graphics Designing' },
    { value: 'IT & AI Training', label: 'IT & AI Training' },
    { value: 'Mentorship & Advisory', label: 'Mentorship & Advisory' },
    { value: 'Other Consultancy', label: 'Other Consultancy' },
  ];

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  // no service is pre-selected: people choose, so inquiries arrive under the right service
  const [selectedPkg, setSelectedPkg] = useState(presetPackage || '');
  const [brief, setBrief] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [agreed, setAgreed] = useState(false);

  useEffect(() => {
    if (presetPackage) setSelectedPkg(presetPackage);
  }, [presetPackage]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!agreed) {
      setError('Please read and accept the Terms of Service and Privacy Policy first.');
      return;
    }
    if (!supabase) {
      // No database configured — fall back to WhatsApp / email
      const text = `Hello, I'm ${name} (${email} ${phone}).\nPackage: ${selectedPkg}\n${brief}`;
      const wa = whatsappLink(settings.whatsapp, text);
      if (wa) window.open(wa, '_blank');
      else if (settings.email)
        window.location.href = `mailto:${settings.email}?subject=${encodeURIComponent('Project inquiry')}&body=${encodeURIComponent(text)}`;
      setSubmitted(true);
      return;
    }
    setSending(true);
    const { error: err } = await supabase
      .from('inquiries')
      .insert({ name, email, phone, package: selectedPkg, brief: brief + agreementNote(settings) });
    setSending(false);
    if (err) {
      setError('Sorry, your message could not be sent. Please try WhatsApp or email instead.');
      return;
    }
    setSubmitted(true);
    setName('');
    setPhone('');
    setBrief('');
    setAgreed(false);
  };

  const waLink = whatsappLink(settings.whatsapp, `Hello ${settings.brandName}, I'd like to start a project.`);

  return (
    <div>
        {submitted ? (
          <div className="py-8 text-center">
            <div className="w-14 h-14 rounded-2xl bg-[#EBF4FF] text-[#1E88E5] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="mt-4 font-display font-extrabold text-2xl text-[#0B1220]">
              Consultation Request Received
            </h3>
            <p className="mt-2 text-sm text-slate-500 max-w-sm mx-auto leading-relaxed">
              Thank you! {settings.brandName} will review your{' '}
              <span className="font-semibold">{selectedPkg}</span> brief and follow up at{' '}
              <span className="font-semibold">{email}</span> within 24 hours.
            </p>
            <button
              type="button"
              onClick={() => {
                setSubmitted(false);
                onDone?.();
              }}
              className="mt-6 px-6 py-2.5 rounded-full bg-[#0B1220] text-white text-xs font-bold hover:bg-[#1E88E5] transition-colors cursor-pointer"
            >
              {doneLabel}
            </button>
          </div>
        ) : (
          <>
            <span className="inline-block px-3 py-1 rounded-full bg-[#EBF4FF] text-[#1E88E5] text-[11px] font-semibold">
              Book a Consultation
            </span>
            <h3 className="mt-2 font-display font-extrabold text-2xl text-[#0B1220]">
              Tell us what you want to build or learn
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Share your project, system, design, or training goals—we reply within one business day.
            </p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Your Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-sky-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-sky-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone / WhatsApp <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+265 ..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-sky-100"
                />
              </div>

              <div>
                <label htmlFor="inq-service" className="block text-xs font-semibold text-slate-700 mb-1">
                  What do you need?
                </label>
                <select
                  id="inq-service"
                  required
                  value={selectedPkg}
                  onChange={(e) => setSelectedPkg(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-sky-100"
                >
                  <option value="" disabled>
                    Choose a service or package
                  </option>
                  {packageOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                  <option value="Not sure yet">Not sure yet, I&apos;d like advice</option>
                  {presetPackage && !packageOptions.some((o) => o.value === presetPackage) && (
                    <option value={presetPackage}>{presetPackage}</option>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Project Brief
                </label>
                <textarea
                  rows={3}
                  required
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                  placeholder="Describe your brand, timeline, and what you want to create..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-sky-100 resize-none"
                />
              </div>

              <TermsCheckbox checked={agreed} onChange={setAgreed} />

              {error && <p className="text-xs text-red-600">{error}</p>}

              <button
                type="submit"
                disabled={sending || !agreed}
                className="w-full py-3 rounded-full bg-[#0B1220] text-white text-sm font-bold hover:bg-[#1E88E5] transition-colors cursor-pointer disabled:opacity-60"
              >
                {sending ? 'Sending…' : 'Send Inquiry'}
              </button>

              {waLink && (
                <a
                  href={waLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full border border-emerald-200 text-emerald-700 text-xs font-semibold hover:bg-emerald-50"
                >
                  <MessageCircle className="w-4 h-4" />
                  Or chat with us on WhatsApp
                </a>
              )}
            </form>
          </>
        )}
    </div>
  );
};
