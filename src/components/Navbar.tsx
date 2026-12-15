import React, { useState, useEffect } from 'react';
import { Menu, X, ArrowUpRight } from 'lucide-react';
import { useSiteContent } from '../lib/SiteContentContext';
import { NAV_PAGES, PageKey } from '../site/pages';
import { assetUrl } from '../utils/assets';

interface NavbarProps {
  active: PageKey;
  onOpenInquiry: (presetPackage?: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ active, onOpenInquiry }) => {
  const { content } = useSiteContent();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // "Updates" only appears once you have posted something
  const navLinks = NAV_PAGES.filter((p) => p.key !== 'updates' || content.posts.length > 0);
  const isActive = (key: PageKey) => key === active || (active === 'project' && key === 'portfolio');

  return (
    <header
      className={`fixed top-0 inset-x-0 z-40 transition-all duration-300 ${
        scrolled
          ? 'bg-white/90 backdrop-blur-md border-b border-slate-200/70 shadow-sm py-3'
          : 'bg-transparent py-5'
      }`}
    >
      <div className="max-w-6xl mx-auto px-5 sm:px-8 flex items-center justify-between">
        {/* Brand Logo */}
        <a href="./" className="flex items-center group" aria-label={content.settings.brandName}>
          <img
            src={assetUrl(scrolled ? 'images/brand/logo-horizontal-color.png' : 'images/brand/logo-horizontal-white.png')}
            alt={`${content.settings.brandName} — Digital ideas. practical solutions`}
            className={`h-9 sm:h-10 w-auto object-contain transition-all duration-300 ${
              scrolled ? '' : 'drop-shadow-[0_2px_10px_rgba(7,28,65,0.25)]'
            }`}
          />
        </a>

        {/* Desktop Nav Links */}
        <nav className="hidden lg:flex items-center gap-6">
          {navLinks.map((link) => (
            <a
              key={link.key}
              href={link.href}
              aria-current={isActive(link.key) ? 'page' : undefined}
              className={`relative text-sm font-medium transition-colors ${
                scrolled
                  ? isActive(link.key)
                    ? 'text-[#0690CF]'
                    : 'text-slate-600 hover:text-[#071C41]'
                  : isActive(link.key)
                    ? 'text-white'
                    : 'text-white/80 hover:text-white'
              } ${isActive(link.key) ? "after:content-[''] after:absolute after:-bottom-1.5 after:left-0 after:right-0 after:h-0.5 after:rounded-full after:bg-current" : ''}`}
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Right CTA */}
        <div className="hidden lg:flex items-center gap-3">
          <button
            type="button"
            onClick={() => onOpenInquiry()}
            className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-sm font-semibold transition-all cursor-pointer ${
              scrolled
                ? 'bg-[#071C41] text-white hover:bg-[#0690CF] shadow-sm'
                : 'bg-white text-[#071C41] hover:bg-sky-50 shadow-md'
            }`}
          >
            Start a Project
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          className={`lg:hidden p-2 rounded-xl transition-colors cursor-pointer ${
            scrolled ? 'text-[#071C41] hover:bg-slate-100' : 'text-white hover:bg-white/15'
          }`}
        >
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden mx-4 mt-2 rounded-2xl bg-white shadow-float border border-slate-100 p-4 flex flex-col gap-2">
          {navLinks.map((link) => (
            <a
              key={link.key}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className={`px-3 py-2.5 rounded-xl text-sm font-medium hover:bg-sky-50 hover:text-[#1E88E5] ${
                isActive(link.key) ? 'bg-sky-50 text-[#1E88E5]' : 'text-slate-700'
              }`}
            >
              {link.label}
            </a>
          ))}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenInquiry();
            }}
            className="mt-2 w-full py-2.5 rounded-full bg-[#0B1220] text-white text-sm font-semibold cursor-pointer"
          >
            Start a Project
          </button>
        </div>
      )}
    </header>
  );
};
