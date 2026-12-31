import React, { useEffect } from 'react';
import { Printer } from 'lucide-react';
import { PageHeader } from './PageHeader';
import { LegalText, legalHeadings, legalText, legalUpdated, termsHref } from './legal';
import { LEGAL_PAGES, TERMS_PARTS, type LegalKey, type TermsPart } from '../data/legal';

/** which part of the Terms the address asks for: terms.html?d=edu, … (General by default) */
const partFromUrl = (): TermsPart => {
  const d = new URLSearchParams(window.location.search).get('d');
  return TERMS_PARTS.some((p) => p.key === d) ? (d as TermsPart) : 'general';
};
import { useSiteContent } from '../lib/SiteContentContext';

const SUBTITLES: Record<LegalKey, string> = {
  terms: 'General terms for all of estemsol, and the terms for each division: projects, courses, the marketplace and EstemGIS.',
  privacy: 'What information we collect, who can see it, and how we keep it safe.',
  refund: 'What happens if you cancel a project, a course or a marketplace project.',
};

/** Shared layout for Terms, Privacy and Refund pages */
export const LegalPage: React.FC<{ doc: LegalKey }> = ({ doc }) => {
  const { settings } = useSiteContent().content;
  const part = doc === 'terms' ? partFromUrl() : 'general';
  const partInfo = TERMS_PARTS.find((p) => p.key === part)!;
  const text = legalText(doc, settings, part);
  const headings = legalHeadings(text);
  const current = LEGAL_PAGES.find((p) => p.key === doc)!;

  // jump to a section if the link has #section-name
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);

  return (
    <>
      <PageHeader title={doc === 'terms' && part !== 'general' ? `Terms of Service: ${partInfo.short}` : current.label} subtitle={SUBTITLES[doc]}>
        <p className="mt-4 text-xs font-semibold text-white/85">Last updated: {legalUpdated(settings)}</p>
      </PageHeader>

      <section className="py-12 sm:py-16 bg-white">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Side menu */}
          <aside className="lg:col-span-4 print:hidden">
            <div className="lg:sticky lg:top-28 space-y-6">
              <nav aria-label="Legal documents" className="flex lg:flex-col gap-2 overflow-x-auto">
                {LEGAL_PAGES.map((p) => (
                  <a
                    key={p.key}
                    href={p.href}
                    aria-current={p.key === doc && (doc !== 'terms' || part === 'general') ? 'page' : undefined}
                    className={`px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors ${
                      p.key === doc
                        ? 'bg-accent text-on-accent'
                        : 'bg-slate-50 text-slate-600 hover:bg-accent-soft hover:text-accent-ink'
                    }`}
                  >
                    {p.label}
                  </a>
                ))}
              </nav>

              {doc === 'terms' && (
                <nav aria-label="Parts of the Terms of Service">
                  <p className="text-[12px] font-semibold text-slate-500 mb-1.5">Parts of the Terms</p>
                  <ul className="flex lg:flex-col gap-1 overflow-x-auto">
                    {TERMS_PARTS.map((t) => (
                      <li key={t.key}>
                        <a
                          href={termsHref(t.key)}
                          aria-current={t.key === part ? 'page' : undefined}
                          className={`block px-3 py-2 text-[13.5px] whitespace-nowrap border-l-2 ${
                            t.key === part ? 'border-accent bg-accent-soft font-semibold text-[#0B1220]' : 'border-slate-200 text-slate-600 hover:text-accent-ink hover:border-accent'
                          }`}
                        >
                          {t.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </nav>
              )}

              {headings.length > 3 && (
                <div className="hidden lg:block">
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">On this page</p>
                  <ul className="mt-2 space-y-1.5 border-l border-slate-200">
                    {headings.map((h) => (
                      <li key={h.id}>
                        <a
                          href={`#${h.id}`}
                          className="block pl-3 -ml-px border-l-2 border-transparent text-xs text-slate-500 hover:text-accent-ink hover:border-accent"
                        >
                          {h.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 border border-slate-200 text-xs font-semibold text-slate-600 hover:border-accent hover:text-accent-ink cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Print / save as PDF
              </button>
            </div>
          </aside>

          {/* Document */}
          <article className="lg:col-span-8 max-w-3xl">
            {doc === 'terms' && (
              <div className="mb-8 border-l-4 border-accent bg-accent-soft px-5 py-4">
                <h2 className="font-display font-bold text-[19px] text-[#0B1220]">{partInfo.label}</h2>
                <p className="mt-1 text-[14px] text-slate-600">{partInfo.covers}</p>
                {part !== 'general' && (
                  <p className="mt-2 text-[13.5px] text-slate-600">
                    These terms add to the <a href={termsHref('general')} className="font-semibold text-accent-ink underline">General terms</a>, which apply to all of estemsol.
                  </p>
                )}
              </div>
            )}
            <LegalText text={text} />

            <div className="mt-12 p-5 bg-slate-50 border border-slate-200 text-sm text-slate-600 print:hidden">
              Have a question about this page? <a href="contact.html" className="font-semibold text-accent-ink hover:underline">Contact us</a> before you start. We&apos;re happy to explain anything.
            </div>
          </article>
        </div>
      </section>
    </>
  );
};
