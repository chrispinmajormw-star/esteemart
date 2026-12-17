import React from 'react';
import { ArrowRight, Mail, MapPin, Phone, MessageCircle, Facebook, Instagram } from 'lucide-react';
import { assetUrl } from '../utils/assets';
import { useSiteContent } from '../lib/SiteContentContext';
import { whatsappLink } from '../lib/content';
import { NAV_PAGES } from '../site/pages';
import { LEGAL_PAGES } from '../data/legal';

interface CtaBannerAndFooterProps {
  onOpenInquiry: (presetPackage?: string) => void;
  hideCta?: boolean;
}

export const CtaBannerAndFooter: React.FC<CtaBannerAndFooterProps> = ({ onOpenInquiry, hideCta }) => {
  const { content } = useSiteContent();
  const { settings } = content;
  const wa = whatsappLink(settings.whatsapp, `Hello ${settings.brandName}, I'd like to start a project.`);

  return (
    <>
      {/* Closing banner: deep-space surface with the logo orbit */}
      {!hideCta && (
      <section className="tech-surface relative isolate overflow-hidden">
        {/* The logo's arcs, cropped by the right edge, with the mark as the hub */}
        <svg
          viewBox="0 0 600 600"
          aria-hidden="true"
          className="hidden lg:block absolute -right-16 top-1/2 -translate-y-1/2 w-[560px] h-[560px] pointer-events-none"
        >
          <circle cx="300" cy="300" r="128" fill="none" stroke="rgba(92,214,255,0.35)" strokeWidth="3" strokeLinecap="round" strokeDasharray="620 180" />
          <circle cx="300" cy="300" r="194" fill="none" stroke="#0690CF" strokeWidth="10" strokeLinecap="round" strokeDasharray="980 240" transform="rotate(70 300 300)" />
          <circle cx="300" cy="300" r="262" fill="none" stroke="rgba(92,214,255,0.3)" strokeWidth="3" strokeLinecap="round" strokeDasharray="1300 350" transform="rotate(105 300 300)" />
        </svg>
        <div className="hidden lg:flex absolute right-[132px] top-1/2 -translate-y-1/2 w-32 h-32 rounded-full bg-[#071C41] border border-[#0690CF]/50 shadow-[0_0_60px_rgba(6,144,207,0.45)] items-center justify-center pointer-events-none">
          <img src={assetUrl('images/brand/logo-mark-white.png')} alt="" className="w-[58%] h-auto" />
        </div>

        <div className="relative z-10 max-w-6xl mx-auto px-5 sm:px-8 pt-20 sm:pt-24 pb-0 lg:pb-24">
          <div className="max-w-xl text-white">
            <p className="inline-flex items-center gap-2.5 text-[13px] text-[#9CC9F0]">
              <span className="w-2 h-2 rounded-full bg-[#5CD6FF]" />
              Taking on new projects
            </p>
            <h2 className="mt-4 font-display font-bold text-[32px] sm:text-[42px] leading-[1.1] tracking-[-0.025em]">
              {settings.ctaTitle}
            </h2>
            <p className="mt-4 text-[16.5px] text-[#B9CCE6] leading-[1.65]">{settings.ctaText}</p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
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
            </div>
          </div>
        </div>

        {/* Phones and tablets: just the top of the logo mark, rising from the bottom edge */}
        <div aria-hidden="true" className="lg:hidden relative z-10 mt-6 sm:mt-8 pt-8 h-[144px] sm:h-[172px] overflow-hidden flex justify-center pointer-events-none">
          <img
            src={assetUrl('images/brand/logo-mark-white.png')}
            alt=""
            className="w-[230px] sm:w-[290px] h-auto self-start opacity-95 drop-shadow-[0_0_28px_rgba(6,144,207,0.55)]"
          />
        </div>
      </section>
      )}

      {/* Clean Minimal Footer */}
      <footer className="bg-[#071C41] text-slate-300 py-12 border-t border-white/10">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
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

          <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-xs font-medium text-slate-300">
            {NAV_PAGES.filter((p) => p.key !== 'updates' || content.posts.length > 0).map((p) => (
              <a key={p.key} href={p.href} className="hover:text-white transition-colors">
                {p.label}
              </a>
            ))}
          </div>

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
            <a href="admin.html" className="text-slate-600 hover:text-slate-300 transition-colors">
              Admin
            </a>
          </span>
        </div>
      </footer>
    </>
  );
};
