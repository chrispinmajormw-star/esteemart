import React, { useState, useEffect } from 'react';
import { Menu, X, ArrowUpRight } from 'lucide-react';
import { useSiteContent } from '../lib/SiteContentContext';
import { NAV_PAGES, PageKey } from '../site/pages';

interface NavbarProps {
  active: PageKey;
  onOpenInquiry: (presetPackage?: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ active, onOpenInquiry }) => {
  const { content } = useSiteContent();
  const brandWord = content.settings.brandName.split(' ')[0] || 'Esteemart';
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
        <a href="./" className="flex items-center gap-2.5 group">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
              scrolled
                ? 'bg-[#1E88E5] text-white shadow-sm'
                : 'bg-white/20 backdrop-blur-md text-white border border-white/35'
            }`}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M5 6.5C5 5.67157 5.67157 5 6.5 5H17.5C18.3284 5 19 5.67157 19 6.5V9.5C19 10.3284 18.3284 11 17.5 11H10.5L19 19H6.5C5.67157 19 5 18.3284 5 17.5V6.5Z"
                fill="currentColor"
              />
              <circle cx="16.5" cy="14" r="2.2" fill="currentColor" fillOpacity="0.65" />
            </svg>
          </div>
          <span
            className={`font-display font-bold text-lg tracking-tight transition-colors ${
              scrolled ? 'text-[#0B1220]' : 'text-white'
            }`}
          >
            {brandWord}<span className={scrolled ? 'text-[#1E88E5]' : 'text-sky-100'}>.</span>
          </span>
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
                    ? 'text-[#1E88E5]'
                    : 'text-slate-600 hover:text-[#0B1220]'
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
                ? 'bg-[#0B1220] text-white hover:bg-[#1E88E5] shadow-sm'
                : 'bg-white text-[#0B1220] hover:bg-sky-50 shadow-md'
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
            scrolled ? 'text-[#0B1220] hover:bg-slate-100' : 'text-white hover:bg-white/15'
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
