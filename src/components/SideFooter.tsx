import React from 'react';
import { ArrowRight, Mail, MessageCircle } from 'lucide-react';
import { useSiteContent } from '../lib/SiteContentContext';
import { whatsappLink } from '../lib/content';
import { LEGAL_PAGES } from '../data/legal';
import { termsHref } from '../site/legal';
import { COURSE_CATEGORIES } from '../data/courses';
import { useAccount } from '../site/useAccount';
import { ThemeChooser } from '../site/ThemeChooser';

// =====================================================================
// Footer for estemsol edu and estemart: only what people on that
// side need. The consultancy footer (with the logo strip and closing
// banner) stays on the main website.
// =====================================================================

type SubSide = 'edu' | 'market';
type Group = { title: string; links: { label: string; href: string }[] };

const GROUPS: Record<SubSide, Group[]> = {
  edu: [
    {
      title: 'Courses',
      links: [
        { label: 'All courses', href: 'training.html#courses' },
        ...COURSE_CATEGORIES.slice(0, 5).map((c) => ({ label: c.replace(' & ', ' and '), href: `training.html?cat=${encodeURIComponent(c)}#courses` })),
      ],
    },
    {
      title: 'Learning',
      links: [
        { label: 'Join for free', href: 'account.html?as=student' },
        { label: 'My courses', href: 'learn.html' },
        { label: 'Log in', href: 'account.html?side=edu' },
        { label: 'Check a certificate', href: 'certificate.html' },
      ],
    },
    {
      title: 'Teach and train',
      links: [
        { label: 'Teach on estemsol', href: 'account.html?as=instructor' },
        { label: 'Instructor classroom', href: 'teach.html' },
        { label: 'Training for organisations', href: 'training.html#corporate' },
      ],
    },
    {
      title: 'Help',
      links: [
        { label: 'Questions and answers', href: 'faq.html' },
        { label: 'Refunds and cancellations', href: 'refund.html' },
        { label: 'Contact us', href: 'contact.html' },
      ],
    },
  ],
  market: [
    {
      title: 'Hire',
      links: [
        { label: 'Find freelancers', href: 'freelancers.html' },
        { label: 'Post a job', href: 'market.html#post-job' },
        { label: 'Sign up to hire', href: 'account.html?as=client' },
      ],
    },
    {
      title: 'Work',
      links: [
        { label: 'Joboard', href: 'jobs.html' },
        { label: 'Join as a freelancer', href: 'account.html?as=freelancer' },
        { label: 'My marketplace', href: 'market.html' },
      ],
    },
    {
      title: 'Help',
      links: [
        { label: 'Questions and answers', href: 'faq.html' },
        { label: 'Refunds and cancellations', href: 'refund.html' },
        { label: 'Contact us', href: 'contact.html' },
      ],
    },
  ],
};

export const SideFooter: React.FC<{ side: SubSide }> = ({ side }) => {
  const { content } = useSiteContent();
  const { settings } = content;
  const account = useAccount();
  const name = side === 'market' ? 'estemart' : `${settings.brandName} ${side}`;
  const wa = whatsappLink(
    settings.whatsapp,
    side === 'edu' ? `Hello ${settings.brandName}, I have a question about a course.` : `Hello estemart, I have a question about the marketplace.`
  );
  const groups = GROUPS[side];

  return (
    <footer className="bg-[#071C41] text-slate-300 border-t border-white/10">
      {/* Sign-up band, only for visitors who are not signed in */}
      {!account.signedIn && (
        <div className="border-b border-white/10">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-7 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
            <div className="flex-1">
              <p className="font-display font-semibold text-[18px] text-white">
                {side === 'edu' ? 'Start learning with estemsol edu' : 'Hire or get hired on estemart'}
              </p>
              <p className="mt-1 text-[14px] text-slate-300">
                {side === 'edu'
                  ? 'Creating an account is free. Keep your courses, progress, marks and certificates in one place.'
                  : 'Creating an account is free. Payments are held by estemsol until the work is approved.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <a
                href={side === 'edu' ? 'account.html?as=student' : 'account.html?as=freelancer'}
                className="inline-flex items-center gap-2 px-5 py-3 bg-accent text-on-accent text-[14.5px] font-semibold hover:bg-[#0aa3e6] transition-colors"
              >
                {side === 'edu' ? 'Join for free' : 'Join as a freelancer'} <ArrowRight className="w-4 h-4" />
              </a>
              <a href={`account.html?side=${side}`} className="inline-flex items-center px-5 py-3 border border-white/25 text-white text-[14.5px] font-semibold hover:bg-white/5 transition-colors">
                Log in
              </a>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 flex flex-col lg:flex-row gap-10 lg:gap-16">
        <nav aria-label={`${name} footer`} className={`flex-1 grid grid-cols-2 gap-x-8 gap-y-8 ${groups.length === 4 ? 'md:grid-cols-4' : 'md:grid-cols-3'}`}>
          {groups.map((g) => (
            <div key={g.title}>
              <p className="text-[13px] font-semibold text-white">{g.title}</p>
              <ul className="mt-3 space-y-2">
                {g.links.map((l) => (
                  <li key={l.href}>
                    <a href={l.href} className="text-[13.5px] text-slate-300 hover:text-white transition-colors">
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="lg:w-56 shrink-0">
          <p className="text-[13px] font-semibold text-white">Need help?</p>
          <ul className="mt-3 space-y-2 text-[13.5px]">
            {wa && (
              <li>
                <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-slate-200 hover:text-white">
                  <MessageCircle className="w-4 h-4 text-[#38BDF8]" /> WhatsApp us
                </a>
              </li>
            )}
            {settings.email && (
              <li>
                <a href={`mailto:${settings.email}`} className="inline-flex items-center gap-2 text-slate-200 hover:text-white break-all">
                  <Mail className="w-4 h-4 text-[#38BDF8] shrink-0" /> {settings.email}
                </a>
              </li>
            )}
          </ul>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-5 border-t border-white/10 flex flex-col md:flex-row items-center justify-between gap-3 text-[12px] text-slate-400">
        <span className="flex items-center gap-3">
          &copy; {new Date().getFullYear()} {name}, part of {settings.brandName} <ThemeChooser variant="footer" />
        </span>
        <span className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          {LEGAL_PAGES.map((p) => (
            <a key={p.key} href={p.key === 'terms' ? termsHref(side) : p.href} className="hover:text-slate-200 transition-colors">
              {p.label}
            </a>
          ))}
        </span>
        <span className="flex items-center gap-4">
          <a href="./" className="hover:text-slate-200 transition-colors">
            {settings.brandName} consultancy
          </a>
          <a href={side === 'edu' ? 'freelancers.html' : 'training.html'} className="hover:text-slate-200 transition-colors">
            {side === 'edu' ? 'estemart' : `${settings.brandName} edu`}
          </a>
        </span>
      </div>
    </footer>
  );
};
