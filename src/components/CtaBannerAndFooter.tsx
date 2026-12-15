import React from 'react';
import { ArrowRight, Mail, MapPin, Sparkles, Phone, MessageCircle, Facebook, Instagram } from 'lucide-react';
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
  const { settings, projects } = content;
  const previewImage = projects.find((p) => p.image)?.image || assetUrl('images/work-branding.jpg');
  const wa = whatsappLink(settings.whatsapp, `Hello ${settings.brandName}, I'd like to start a project.`);

  return (
    <>
      {/* Vibrant Sky-Blue Bottom Banner matching reference */}
      {!hideCta && (
      <section className="relative overflow-hidden bg-[#0690CF]">
        <img
          src={settings.heroImage}
          alt=""
          className="absolute inset-0 w-full h-full object-cover opacity-55 mix-blend-screen pointer-events-none"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(135deg, rgba(7,28,65,0.86) 0%, rgba(6,144,207,0.78) 55%, rgba(56,189,248,0.68) 100%)',
          }}
        />

        <div className="relative max-w-6xl mx-auto px-5 sm:px-8 pt-16 pb-0">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
            <div className="lg:col-span-7 pb-14 lg:pb-16 text-white">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/20 backdrop-blur border border-white/30 text-[11px] font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Now Booking New Projects</span>
              </span>
              <h2 className="mt-4 font-display font-extrabold text-3xl sm:text-4xl leading-tight tracking-tight">
                {settings.ctaTitle}
              </h2>
              <p className="mt-3 text-sm sm:text-[15px] text-white/90 max-w-md leading-relaxed">
                {settings.ctaText}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onOpenInquiry()}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white text-[#071C41] text-sm font-bold shadow-float hover:bg-sky-50 transition-all cursor-pointer"
                >
                  Start a Project
                  <ArrowRight className="w-4 h-4" />
                </button>
                {wa ? (
                  <a
                    href={wa}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white/15 backdrop-blur-md text-white border border-white/35 text-sm font-semibold hover:bg-white/25 transition-all"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Chat on WhatsApp
                  </a>
                ) : (
                  <a
                    href="portfolio.html"
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white/15 backdrop-blur-md text-white border border-white/35 text-sm font-semibold hover:bg-white/25 transition-all"
                  >
                    Browse Portfolio
                  </a>
                )}
              </div>
            </div>

            {/* Peeking Showcase Frame on Bottom Right (matching reference bottom-right phone) */}
            <div className="lg:col-span-5 flex justify-center lg:justify-end">
              <div className="w-full max-w-[300px] rounded-t-[36px] bg-[#071C41] p-3 pb-0 shadow-device border-x-[3px] border-t-[3px] border-slate-800">
                <div className="bg-white rounded-t-[26px] p-4 pb-6">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div>
                      <p className="text-xs font-bold text-[#071C41]">{settings.brandName}</p>
                      <p className="text-[10px] text-slate-400">Consultancy Delivery</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-sky-50 text-[#0690CF] text-[10px] font-bold">
                      Live
                    </span>
                  </div>
                  <div className="mt-3 rounded-2xl overflow-hidden aspect-[4/3] bg-slate-100">
                    <img
                      src={previewImage}
                      alt="Recent work preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="font-bold text-[#071C41]">System &amp; Design Kit</span>
                    <span className="text-emerald-600 font-semibold">Deployed &amp; Supported</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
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
