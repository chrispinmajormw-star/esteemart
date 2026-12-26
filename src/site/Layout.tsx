import React, { createContext, useContext, useEffect, useState } from 'react';
import { Navbar } from '../components/Navbar';
import { CtaBannerAndFooter } from '../components/CtaBannerAndFooter';
import { ClientLogoStrip } from '../components/LogoMarquee';
import { InquiryModal } from '../components/Modals';
import { SideNavbar } from '../components/SideNavbar';
import { SideFooter } from '../components/SideFooter';
import { SiteContentProvider, useSiteContent } from '../lib/SiteContentContext';
import { PageKey } from './pages';
import { Side, SideContext, sideFor } from './side';

// Any component on any page can open the "Start a Project" pop-up with useInquiry()
const InquiryContext = createContext<(pkg?: string) => void>(() => {});
export const useInquiry = () => useContext(InquiryContext);

interface LayoutProps {
  page: PageKey;
  /** Browser-tab title, e.g. "Portfolio" → "Portfolio | estemsol" */
  title?: string;
  /** Hide the closing banner (forms and dashboards, where it would distract from the task) */
  hideCta?: boolean;
  /** which side of the site this page belongs to (estemsol, edu, market). Worked out from the page if left out */
  side?: Side;
  children: React.ReactNode;
}

const Inner: React.FC<LayoutProps> = ({ page, title, hideCta, side: sideProp, children }) => {
  const side = sideProp ?? sideFor(page);
  const { content } = useSiteContent();
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [presetPackage, setPresetPackage] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (page === 'project') return; // the project page sets its own title
    const brand = content.settings.brandName;
    const site = side === 'main' ? brand : side === 'market' ? 'estemart' : `${brand} ${side}`;
    document.title = title ? `${title} | ${site}` : `${brand} | Tech, GIS, Design & AI Consultancy`;
  }, [page, title, side, content.settings.brandName]);

  const openInquiry = (pkg?: string) => {
    setPresetPackage(pkg);
    setInquiryOpen(true);
  };

  return (
    <SideContext.Provider value={side}>
    <InquiryContext.Provider value={openInquiry}>
      <div className="min-h-screen bg-white text-[#071C41] overflow-x-clip">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[80] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#071C41] focus:text-white focus:text-sm focus:font-semibold focus:shadow-lg"
        >
          Skip to main content
        </a>
        {side === 'main' ? (
          <Navbar active={page} onOpenInquiry={openInquiry} />
        ) : (
          <SideNavbar side={side} onOpenInquiry={() => openInquiry()} />
        )}
        <main id="main-content">{children}</main>
        {side === 'main' ? (
          <>
            <ClientLogoStrip />
            <CtaBannerAndFooter onOpenInquiry={openInquiry} hideCta={hideCta} page={page} />
          </>
        ) : (
          <SideFooter side={side} />
        )}
        <InquiryModal open={inquiryOpen} presetPackage={presetPackage} onClose={() => setInquiryOpen(false)} />
      </div>
    </InquiryContext.Provider>
    </SideContext.Provider>
  );
};

export const Layout: React.FC<LayoutProps> = (props) => (
  <SiteContentProvider>
    <Inner {...props} />
  </SiteContentProvider>
);
