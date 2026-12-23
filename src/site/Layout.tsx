import React, { createContext, useContext, useEffect, useState } from 'react';
import { Navbar } from '../components/Navbar';
import { CtaBannerAndFooter } from '../components/CtaBannerAndFooter';
import { ClientLogoStrip } from '../components/LogoMarquee';
import { InquiryModal } from '../components/Modals';
import { QuickSearch } from '../components/QuickSearch';
import { SiteContentProvider, useSiteContent } from '../lib/SiteContentContext';
import { PageKey } from './pages';

// Any component on any page can open the "Start a Project" pop-up with useInquiry()
const InquiryContext = createContext<(pkg?: string) => void>(() => {});
export const useInquiry = () => useContext(InquiryContext);

interface LayoutProps {
  page: PageKey;
  /** Browser-tab title, e.g. "Portfolio" → "Portfolio | estemsol" */
  title?: string;
  /** Hide the closing banner (forms and dashboards, where it would distract from the task) */
  hideCta?: boolean;
  children: React.ReactNode;
}

const Inner: React.FC<LayoutProps> = ({ page, title, hideCta, children }) => {
  const { content } = useSiteContent();
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [presetPackage, setPresetPackage] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (page === 'project') return; // the project page sets its own title
    const brand = content.settings.brandName;
    document.title = title ? `${title} | ${brand}` : `${brand} | Tech, GIS, Design & AI Consultancy`;
  }, [page, title, content.settings.brandName]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const openInquiry = (pkg?: string) => {
    setPresetPackage(pkg);
    setInquiryOpen(true);
  };

  return (
    <InquiryContext.Provider value={openInquiry}>
      <div className="min-h-screen bg-white text-[#071C41]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[80] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#071C41] focus:text-white focus:text-sm focus:font-semibold focus:shadow-lg"
        >
          Skip to main content
        </a>
        <Navbar active={page} onOpenInquiry={openInquiry} onOpenSearch={() => setSearchOpen(true)} />
        <main id="main-content">{children}</main>
        <ClientLogoStrip />
        <CtaBannerAndFooter onOpenInquiry={openInquiry} hideCta={hideCta} page={page} />
        <InquiryModal open={inquiryOpen} presetPackage={presetPackage} onClose={() => setInquiryOpen(false)} />
        <QuickSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
      </div>
    </InquiryContext.Provider>
  );
};

export const Layout: React.FC<LayoutProps> = (props) => (
  <SiteContentProvider>
    <Inner {...props} />
  </SiteContentProvider>
);
