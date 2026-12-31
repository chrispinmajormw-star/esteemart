import React from 'react';
import { FileText, ShieldCheck, RotateCcw, ArrowRight } from 'lucide-react';
import { SiteSettings } from '../lib/content';
import { DEFAULT_PRIVACY, DEFAULT_REFUND, DEFAULT_TERMS_PARTS, LEGAL_LAST_UPDATED, type LegalKey, type TermsPart } from '../data/legal';

// ---------------------------------------------------------------------
// Text helpers
// ---------------------------------------------------------------------
/** where each Terms part is kept in Site Settings (empty = the built-in text) */
export const TERMS_FIELD: Record<TermsPart, 'termsGeneralText' | 'termsWebText' | 'termsEduText' | 'termsMarketText' | 'termsGisText'> = {
  general: 'termsGeneralText',
  web: 'termsWebText',
  edu: 'termsEduText',
  market: 'termsMarketText',
  gis: 'termsGisText',
};

const RAW: Record<Exclude<LegalKey, 'terms'>, (s: SiteSettings) => string> = {
  privacy: (s) => s.privacyText?.trim() || DEFAULT_PRIVACY,
  refund: (s) => s.refundText?.trim() || DEFAULT_REFUND,
};

/** the address of one part of the Terms of Service (general, or a division) */
export const termsHref = (part: TermsPart = 'general', section = '') => `terms.html${part === 'general' ? '' : `?d=${part}`}${section ? `#${section}` : ''}`;

/** The document text with {{brand}}, {{email}} … filled in from Site Settings */
export const legalText = (key: LegalKey, s: SiteSettings, part: TermsPart = 'general'): string =>
  (key === 'terms' ? s[TERMS_FIELD[part]]?.trim() || DEFAULT_TERMS_PARTS[part] : RAW[key](s))
    .replace(/\{\{\s*brand\s*\}\}/g, s.brandName)
    .replace(/\{\{\s*email\s*\}\}/g, s.email || 'the email address on our Contact page')
    .replace(/\{\{\s*phone\s*\}\}/g, s.phone || 'the phone number on our Contact page')
    .replace(/\{\{\s*whatsapp\s*\}\}/g, s.whatsapp || s.phone || 'the number on our Contact page')
    .replace(/\{\{\s*location\s*\}\}/g, s.location || 'Malawi');

export const legalUpdated = (s: SiteSettings) => s.legalUpdated?.trim() || LEGAL_LAST_UPDATED;

export const slug = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** **bold** → <strong> */
const inline = (text: string): React.ReactNode[] =>
  text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={i} className="font-semibold text-[#0B1220]">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  );

/** Headings of a document (for the "On this page" list) */
export const legalHeadings = (text: string) =>
  text
    .split('\n')
    .filter((l) => l.startsWith('## '))
    .map((l) => ({ title: l.slice(3).trim(), id: slug(l.slice(3)) }));

/** Renders the simple "## heading / - bullet / paragraph" format */
export const LegalText: React.FC<{ text: string }> = ({ text }) => {
  const blocks: React.ReactNode[] = [];
  let para: string[] = [];
  let list: string[] = [];

  const flushPara = () => {
    if (para.length) {
      blocks.push(
        <p key={blocks.length} className="mt-3 text-[15px] text-slate-600 leading-relaxed">
          {inline(para.join(' '))}
        </p>
      );
      para = [];
    }
  };
  const flushList = () => {
    if (list.length) {
      blocks.push(
        <ul key={blocks.length} className="mt-3 space-y-2 pl-5 list-disc marker:text-accent-ink">
          {list.map((item, i) => (
            <li key={i} className="text-[15px] text-slate-600 leading-relaxed pl-1">
              {inline(item)}
            </li>
          ))}
        </ul>
      );
      list = [];
    }
  };

  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (line.startsWith('## ')) {
      flushPara();
      flushList();
      const title = line.slice(3).trim();
      blocks.push(
        <h2
          key={blocks.length}
          id={slug(title)}
          className="mt-10 first:mt-0 scroll-mt-28 font-display font-bold text-xl text-[#0B1220]"
        >
          {title}
        </h2>
      );
    } else if (line.startsWith('- ')) {
      flushPara();
      list.push(line.slice(2));
    } else if (line === '') {
      flushPara();
      flushList();
    } else {
      flushList();
      para.push(line);
    }
  }
  flushPara();
  flushList();
  return <>{blocks}</>;
};

// ---------------------------------------------------------------------
// "Before you start" box for the Services / Pricing / Training pages
// ---------------------------------------------------------------------
export const TermsNotice: React.FC<{ variant?: 'project' | 'training' }> = ({ variant = 'project' }) => {
  const points =
    variant === 'training'
      ? [
          'Your place is confirmed once we confirm your payment; class links then appear in My courses.',
          'Cancel 48 hours or more before the first class for a full refund.',
          'Before half the course has run: 50% back, or move to a later intake.',
          'Certificates are issued once your instructor confirms you completed the course.',
        ]
      : [
          'Work starts after you accept a written quote and pay a 50% deposit.',
          'The balance is due on completion, before final files or system handover.',
          'You own the final deliverables once the project is fully paid.',
          'Third-party costs (domains, hosting, data, licences) are paid by the client.',
        ];

  const links = [
    { href: termsHref(variant === 'training' ? 'edu' : 'web'), label: 'Terms of Service', icon: FileText },
    { href: 'refund.html', label: 'Cancellation & Refunds', icon: RotateCcw },
    { href: 'privacy.html', label: 'Privacy Policy', icon: ShieldCheck },
  ];

  return (
    <section className="py-10 sm:py-14">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <div className="border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-100 text-amber-800 text-xs font-semibold">
              <FileText className="w-3.5 h-3.5" />
              Before you {variant === 'training' ? 'book' : 'request a service'}
            </span>
            <h2 className="mt-3 font-display font-extrabold text-2xl text-[#0B1220]">
              Please read our terms first
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Our terms explain how payments, revisions, ownership, cancellations and your data are handled.
              Reading them before you start means no surprises for either of us. Here are the key points:
            </p>
            <ul className="mt-4 space-y-2">
              {points.map((p) => (
                <li key={p} className="flex items-start gap-2 text-sm text-slate-700">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:col-span-5 flex flex-col justify-center gap-2.5">
            {links.map(({ href, label, icon: Icon }) => (
              <a
                key={href}
                href={href}
                className="group flex items-center gap-3 bg-white border border-slate-200 px-4 py-3.5 hover:border-accent transition-colors"
              >
                <span className="w-9 h-9 bg-accent-soft text-accent-ink flex items-center justify-center shrink-0">
                  <Icon className="w-4.5 h-4.5" />
                </span>
                <span className="flex-1 text-sm font-semibold text-[#0B1220]">{label}</span>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-accent-ink group-hover:translate-x-0.5 transition-transform" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

// ---------------------------------------------------------------------
// Required "I agree" tick box for the inquiry and booking forms
// ---------------------------------------------------------------------
export const TermsCheckbox: React.FC<{
  checked: boolean;
  onChange: (v: boolean) => void;
  variant?: 'project' | 'training';
}> = ({ checked, onChange, variant = 'project' }) => (
  <label className="flex items-start gap-2.5 p-3 lg:px-3 lg:py-2 bg-slate-50 border border-slate-200 cursor-pointer">
    <input
      type="checkbox"
      required
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="mt-0.5 w-4 h-4 accent-[var(--accent-ink)] shrink-0 cursor-pointer"
    />
    <span className="text-xs text-slate-600 leading-relaxed">
      I have read and agree to the{' '}
      <a href={termsHref(variant === 'training' ? 'edu' : 'web')} target="_blank" rel="noopener" className="font-semibold text-accent-ink hover:underline">
        Terms of Service
      </a>
      ,{' '}
      <a href="refund.html" target="_blank" rel="noopener" className="font-semibold text-accent-ink hover:underline">
        {variant === 'training' ? 'Cancellation Policy' : 'Refund Policy'}
      </a>{' '}
      and{' '}
      <a href="privacy.html" target="_blank" rel="noopener" className="font-semibold text-accent-ink hover:underline">
        Privacy Policy
      </a>
      .
    </span>
  </label>
);

/** Line added to the inquiry so you can see in the dashboard that they agreed */
export const agreementNote = (s: SiteSettings) =>
  `\n\n✔ Agreed to Terms of Service, Refund Policy & Privacy Policy (version ${legalUpdated(s)}) on ${new Date().toLocaleString()}`;

