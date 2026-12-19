import React, { createContext, useContext, useEffect, useState } from 'react';
import { Navbar } from '../components/Navbar';
import { CtaBannerAndFooter } from '../components/CtaBannerAndFooter';
import { ClientLogoStrip } from '../components/LogoMarquee';
import { InquiryModal } from '../components/Modals';
import { SiteContentProvider, useSiteContent } from '../lib/SiteContentContext';
import { PageKey } from './pages';
import { assetUrl } from '../utils/assets';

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
          <div className="relative w-12 h-12 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full border-4 border-sky-100 border-t-[#0690CF] animate-spin" />
            <img
              src={assetUrl('images/brand/logo-mark-blue.png')}
              alt="estemsol"
              className="w-6 h-6 object-contain"
            />
          </div>
          <span className="text-xs font-semibold text-[#071C41]/70 tracking-wide">estemsol</span>
        </div>
      </div>
    );
  }

  return (
    <InquiryContext.Provider value={openInquiry}>
      <div className="min-h-screen bg-white text-[#071C41]">
        <Navbar active={page} onOpenInquiry={openInquiry} />
        <main>{children}</main>
        <ClientLogoStrip />
        <CtaBannerAndFooter onOpenInquiry={openInquiry} hideCta={hideCta} page={page} />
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
