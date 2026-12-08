import React, { createContext, useContext, useEffect, useState } from 'react';
import { Navbar } from '../components/Navbar';
import { CtaBannerAndFooter } from '../components/CtaBannerAndFooter';
import { InquiryModal } from '../components/Modals';
import { SiteContentProvider, useSiteContent } from '../lib/SiteContentContext';
import { PageKey } from './pages';

// Any component on any page can open the "Start a Project" pop-up with useInquiry()
const InquiryContext = createContext<(pkg?: string) => void>(() => {});
export const useInquiry = () => useContext(InquiryContext);

interface LayoutProps {
  page: PageKey;
  /** Browser-tab title, e.g. "Portfolio" → "Portfolio | Esteemart Graphics" */
  title?: string;
  /** Hide the big blue "Ready to elevate your brand" banner (e.g. on the Contact page) */
  hideCta?: boolean;
  children: React.ReactNode;
}

const Inner: React.FC<LayoutProps> = ({ page, title, hideCta, children }) => {
  const { loading, content } = useSiteContent();
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [presetPackage, setPresetPackage] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (page === 'project') return; // the project page sets its own title
    const brand = content.settings.brandName;
    document.title = title ? `${title} | ${brand}` : `${brand} | Tech, GIS, Design & AI Consultancy`;
  }, [page, title, content.settings.brandName]);

  const openInquiry = (pkg?: string) => {
    setPresetPackage(pkg);
    setInquiryOpen(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-4 border-sky-100 border-t-[#1E88E5] animate-spin" />
          <span className="text-xs font-semibold text-slate-400 tracking-wide">Esteemart Graphics</span>
        </div>
      </div>
    );
  }

  return (
    <InquiryContext.Provider value={openInquiry}>
      <div className="min-h-screen bg-white text-[#0B1220]">
        <Navbar active={page} onOpenInquiry={openInquiry} />
        <main>{children}</main>
        <CtaBannerAndFooter onOpenInquiry={openInquiry} hideCta={hideCta} />
        <InquiryModal open={inquiryOpen} presetPackage={presetPackage} onClose={() => setInquiryOpen(false)} />
      </div>
    </InquiryContext.Provider>
  );
};

export const Layout: React.FC<LayoutProps> = (props) => (
  <SiteContentProvider>
    <Inner {...props} />
  </SiteContentProvider>
);
