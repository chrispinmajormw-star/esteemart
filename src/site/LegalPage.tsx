import React, { useEffect } from 'react';
import { Printer } from 'lucide-react';
import { PageHeader } from './PageHeader';
import { LegalText, legalHeadings, legalText, legalUpdated } from './legal';
import { LEGAL_PAGES, LegalKey } from '../data/legal';
import { useSiteContent } from '../lib/SiteContentContext';

const SUBTITLES: Record<LegalKey, string> = {
  terms: 'How we work together on projects, courses, accounts and the freelancer marketplace.',
  privacy: 'What information we collect, who can see it, and how we keep it safe.',
  refund: 'What happens if you cancel a project, a course or a marketplace project.',
};

/** Shared layout for Terms, Privacy and Refund pages */
export const LegalPage: React.FC<{ doc: LegalKey }> = ({ doc }) => {
  const { settings } = useSiteContent().content;
  const text = legalText(doc, settings);
  const headings = legalHeadings(text);
  const current = LEGAL_PAGES.find((p) => p.key === doc)!;

  // jump to a section if the link has #section-name
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);

  return (
    <>
      <PageHeader title={current.label} subtitle={SUBTITLES[doc]}>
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
                    aria-current={p.key === doc ? 'page' : undefined}
                    className={`px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition-colors ${
                      p.key === doc
                        ? 'bg-[#1E88E5] text-white'
                        : 'bg-slate-50 text-slate-600 hover:bg-sky-50 hover:text-[#1E88E5]'
                    }`}
                  >
                    {p.label}
                  </a>
                ))}
              </nav>

              {headings.length > 3 && (
                <div className="hidden lg:block">
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">On this page</p>
                  <ul className="mt-2 space-y-1.5 border-l border-slate-200">
                    {headings.map((h) => (
                      <li key={h.id}>
                        <a
                          href={`#${h.id}`}
                          className="block pl-3 -ml-px border-l-2 border-transparent text-xs text-slate-500 hover:text-[#1E88E5] hover:border-[#1E88E5]"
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
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-slate-200 text-xs font-semibold text-slate-600 hover:border-[#1E88E5] hover:text-[#1E88E5] cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Print / save as PDF
              </button>
            </div>
          </aside>

          {/* Document */}
          <article className="lg:col-span-8 max-w-3xl">
            <LegalText text={text} />

            <div className="mt-12 p-5 rounded-2xl bg-[#F8FBFF] border border-sky-100 text-sm text-slate-600 print:hidden">
              Have a question about this page? <a href="contact.html" className="font-semibold text-[#1E88E5] hover:underline">Contact us</a> before you start. We&apos;re happy to explain anything.
            </div>
          </article>
        </div>
      </section>
    </>
  );
};
