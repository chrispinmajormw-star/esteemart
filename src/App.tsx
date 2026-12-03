import { useState } from 'react';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { ClientLogos } from './components/ClientLogos';
import { ProcessSection } from './components/ProcessSection';
import { PortfolioSection } from './components/PortfolioSection';
import { FeatureSplitSections } from './components/FeatureSplitSections';
import { UpdatesSection } from './components/UpdatesSection';
import { PricingSection } from './components/PricingSection';
import { FaqSection } from './components/FaqSection';
import { CtaBannerAndFooter } from './components/CtaBannerAndFooter';
import { ProjectModal, InquiryModal } from './components/Modals';
import { Project } from './lib/content';
import { SiteContentProvider, useSiteContent } from './lib/SiteContentContext';

function Site() {
  const { loading } = useSiteContent();
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [presetPackage, setPresetPackage] = useState<string | undefined>(undefined);

  const handleOpenInquiry = (pkg?: string) => {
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
    <div className="min-h-screen bg-white text-[#0B1220]">
      <Navbar onOpenInquiry={handleOpenInquiry} />
      <main>
        <HeroSection onOpenInquiry={handleOpenInquiry} onSelectProject={setSelectedProject} />
        <ClientLogos />
        <ProcessSection />
        <PortfolioSection onSelectProject={setSelectedProject} />
        <FeatureSplitSections onOpenInquiry={handleOpenInquiry} />
        <UpdatesSection />
        <PricingSection onOpenInquiry={handleOpenInquiry} />
        <FaqSection />
        <CtaBannerAndFooter onOpenInquiry={handleOpenInquiry} />
      </main>

      <ProjectModal
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
        onRequestSimilar={(title) => {
          setSelectedProject(null);
          handleOpenInquiry(`Similar to ${title}`);
        }}
      />

      <InquiryModal
        open={inquiryOpen}
        presetPackage={presetPackage}
        onClose={() => setInquiryOpen(false)}
      />
    </div>
  );
}

export function App() {
  return (
    <SiteContentProvider>
      <Site />
    </SiteContentProvider>
  );
}

export default App;
