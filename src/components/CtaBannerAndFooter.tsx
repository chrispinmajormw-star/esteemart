import React from 'react';
import { ArrowRight, Mail, MapPin, Phone, MessageCircle, Facebook, Instagram } from 'lucide-react';
import { assetUrl } from '../utils/assets';
import { useSiteContent } from '../lib/SiteContentContext';
import { whatsappLink } from '../lib/content';
import { FOOTER_GROUPS, PageKey } from '../site/pages';
import { LEGAL_PAGES } from '../data/legal';

interface CtaBannerAndFooterProps {
  onOpenInquiry: (presetPackage?: string) => void;
  hideCta?: boolean;
  page?: PageKey;
}

const btnMain =
  'inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#0690CF] text-white text-[15px] font-semibold hover:bg-[#0aa3e6] transition-colors cursor-pointer';
const btnGhostDark =
  'inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-white/20 text-white text-[15px] font-semibold hover:border-[#5CD6FF]/70 hover:bg-white/5 transition-colors';

export const CtaBannerAndFooter: React.FC<CtaBannerAndFooterProps> = ({ onOpenInquiry, hideCta, page }) => {
  const { content } = useSiteContent();
  const { settings } = content;
  const wa = whatsappLink(settings.whatsapp, `Hello ${settings.brandName}, I'd like to start a project.`);

  // the closing banner speaks to the people on each page
  const variant = page === 'training' ? 'academy' : page === 'freelancers' || page === 'jobs' ? 'market' : 'consult';
  const waCourse = whatsappLink(settings.whatsapp, `Hello ${settings.brandName}, which course would suit me?`);
  const banner = {
    academy: {
      eyebrow: 'Training academy',
      title: 'Training a whole team?',
      text: 'Corporate workshops for groups of more than 10, planned around your own tools and data. Not sure which course fits you? Ask us on WhatsApp.',
      actions: (
        <>
          <button type="button" onClick={() => onOpenInquiry()} className={btnMain}>
            Plan corporate training <ArrowRight className="w-4 h-4" />
          </button>
          {waCourse && (
            <a href={waCourse} target="_blank" rel="noopener noreferrer" className={btnGhostDark}>
              <MessageCircle className="w-4 h-4" /> Ask which course fits
            </a>
          )}
        </>
      ),
    },
    market: {
      eyebrow: 'estemsol marketplace',
      title: 'Hire with protected payment, or get hired',
      text: 'Clients pay estemsol and the freelancer is paid when the work is approved. Freelancers get reviewed profiles and clients who have already paid.',
      actions: (
        <>
          <a href="freelancers.html" className={btnMain}>
            Find a freelancer <ArrowRight className="w-4 h-4" />
          </a>
          <a href="account.html?as=freelancer" className={btnGhostDark}>
            Join as a freelancer
          </a>
        </>
      ),
    },
    consult: null,
  }[variant];

  return (
    <>
      {/* Closing banner: deep-space surface with the logo orbit */}
      {!hideCta && (
      <section className="tech-surface relative isolate overflow-hidden">
        <div className="relative z-10 max-w-6xl mx-auto px-5 sm:px-8 pt-20 sm:pt-24 pb-0 lg:pb-24">
          <div className="max-w-xl text-white">
            <p className="inline-flex items-center gap-2.5 text-[13px] text-[#9CC9F0]">
              <span className="w-2 h-2 rounded-full bg-[#5CD6FF]" />
              {banner ? banner.eyebrow : 'Taking on new projects'}
            </p>
            <h2 className="mt-4 font-display font-bold text-[32px] sm:text-[42px] leading-[1.1] tracking-[-0.025em]">
              {banner ? banner.title : settings.ctaTitle}
            </h2>
            <p className="mt-4 text-[16.5px] text-[#B9CCE6] leading-[1.65]">{banner ? banner.text : settings.ctaText}</p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              {banner ? banner.actions : (
              <>
              <button
                type="button"
                onClick={() => onOpenInquiry()}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#0690CF] text-white text-[15px] font-semibold hover:bg-[#0aa3e6] transition-colors cursor-pointer"
              >
                Start a project
                <ArrowRight className="w-4 h-4" />
              </button>
              {wa ? (
                <a
                  href={wa}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-white/20 text-white text-[15px] font-semibold hover:border-[#5CD6FF]/70 hover:bg-white/5 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Chat on WhatsApp
                </a>
              ) : (
                <a
                  href="portfolio.html"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-white/20 text-white text-[15px] font-semibold hover:border-[#5CD6FF]/70 hover:bg-white/5 transition-colors"
                >
                  See our work
                </a>
              )}
              </>
              )}
            </div>
          </div>
        </div>

        {/* The top of the 3D logo mark, rising from the bottom edge (below the text on phones, to the right on large screens) */}
        <div
          aria-hidden="true"
          className="relative z-10 mt-6 sm:mt-8 pt-8 h-[188px] sm:h-[232px] overflow-hidden flex justify-center pointer-events-none lg:absolute lg:mt-0 lg:bottom-0 lg:right-[max(0rem,calc((100%-72rem)/2-2rem))] lg:h-[290px] lg:w-[540px]"
        >
          <img
            src={assetUrl('images/brand/logo-mark-3d.webp')}
            alt=""
            width={900}
            height={861}
            loading="lazy"
            className="w-[280px] sm:w-[360px] lg:w-[440px] h-auto self-start drop-shadow-[0_0_36px_rgba(6,144,207,0.6)]"
          />
        </div>
      </section>
      )}

      {/* Clean Minimal Footer */}
      <footer className="bg-[#071C41] text-slate-300 py-12 border-t border-white/10">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 flex flex-col lg:flex-row items-start justify-between gap-10">
          <div>
            <a href="./" className="inline-block" aria-label={settings.brandName}>
              <img
                src={assetUrl('images/brand/logo-horizontal-white.png')}
                alt={`${settings.brandName} — Digital ideas. practical solutions`}
                className="h-10 w-auto object-contain"
              />
            </a>
            <p className="mt-3 text-xs text-slate-300/80 max-w-xs leading-relaxed">
              {settings.footerTagline}
            </p>
          </div>

          <nav aria-label="Footer" className="grid grid-cols-2 sm:grid-cols-4 gap-x-8 gap-y-7">
            {FOOTER_GROUPS.map((g) => (
              <div key={g.title}>
                <p className="text-[12px] font-semibold text-white">{g.title}</p>
                <ul className="mt-3 space-y-2">
                  {g.links
                    .filter((l) => l.key !== 'updates' || content.posts.length > 0)
                    .map((l) => (
                      <li key={l.href}>
                        <a href={l.href} className="text-[13px] text-slate-300 hover:text-white transition-colors whitespace-nowrap">
                          {l.label}
                        </a>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </nav>

          <div className="flex flex-col gap-1.5 text-xs">
            {settings.email && (
              <a
                href={`mailto:${settings.email}`}
                className="inline-flex items-center gap-1.5 text-slate-200 hover:text-sky-300 transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-[#38BDF8]" />
                {settings.email}
              </a>
            )}
            {settings.phone && (
              <a
                href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-1.5 text-slate-200 hover:text-sky-300 transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-[#38BDF8]" />
                {settings.phone}
              </a>
            )}
            {wa && (
              <a
                href={wa}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-slate-200 hover:text-sky-300 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#38BDF8]" />
                WhatsApp
              </a>
            )}
            {settings.location && (
              <span className="inline-flex items-center gap-1.5 text-slate-500">
                <MapPin className="w-3.5 h-3.5" />
                {settings.location}
              </span>
            )}
            {(settings.facebookUrl || settings.instagramUrl) && (
              <div className="mt-1.5 flex items-center gap-2">
                {settings.facebookUrl && (
                  <a
                    href={settings.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Facebook"
                    className="w-8 h-8 rounded-full bg-slate-800 hover:bg-[#1877F2] text-white flex items-center justify-center transition-colors"
                  >
                    <Facebook className="w-4 h-4" />
                  </a>
                )}
                {settings.instagramUrl && (
                  <a
                    href={settings.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Instagram"
                    className="w-8 h-8 rounded-full bg-slate-800 hover:bg-pink-600 text-white flex items-center justify-center transition-colors"
                  >
                    <Instagram className="w-4 h-4" />
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-5 sm:px-8 mt-10 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>&copy; {new Date().getFullYear()} {settings.brandName}. All rights reserved.</span>
          <span className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            {LEGAL_PAGES.map((p) => (
              <a key={p.key} href={p.href} className="hover:text-slate-300 transition-colors">
                {p.label}
              </a>
            ))}
          </span>
          <span className="flex items-center gap-4">
            <span>{settings.location}</span>
            <a href="account.html" className="text-slate-400 hover:text-slate-200 transition-colors">
              Sign in
            </a>
            <a href="admin.html" className="text-slate-600 hover:text-slate-300 transition-colors">
              Admin
            </a>
          </span>
        </div>
      </footer>
    </>
  );
};
