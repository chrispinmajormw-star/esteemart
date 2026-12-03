import { useState } from 'react';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { ClientLogos } from './components/ClientLogos';
import { ProcessSection } from './components/ProcessSection';
import { PortfolioSection } from './components/PortfolioSection';
import { FeatureSplitSections } from './components/FeatureSplitSections';
import { PricingSection } from './components/PricingSection';
import { FaqSection } from './components/FaqSection';
import { CtaBannerAndFooter } from './components/CtaBannerAndFooter';
import { ProjectModal, InquiryModal } from './components/Modals';
import { PortfolioProject } from './data/portfolioData';

export function App() {
  const [selectedProject, setSelectedProject] = useState<PortfolioProject | null>(null);
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [presetPackage, setPresetPackage] = useState<string | undefined>(undefined);

  const handleOpenInquiry = (pkg?: string) => {
    setPresetPackage(pkg);
    setInquiryOpen(true);
  };

  return (
    <div className="min-h-screen bg-white text-[#0B1220]">
      <Navbar onOpenInquiry={handleOpenInquiry} />
      <main>
        <HeroSection onOpenInquiry={handleOpenInquiry} />
        <ClientLogos />
        <ProcessSection />
        <PortfolioSection onSelectProject={setSelectedProject} />
        <FeatureSplitSections onOpenInquiry={handleOpenInquiry} />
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

export default App;
