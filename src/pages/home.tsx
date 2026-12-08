import { mountPage } from '../site/mount';
import { Layout, useInquiry } from '../site/Layout';
import { HeroSection } from '../components/HeroSection';
import { ClientLogos } from '../components/ClientLogos';
import { ConsultancyAreas } from '../components/ConsultancyAreas';
import { LiveSystemsSection } from '../components/LiveSystemsSection';
import { ProcessSection } from '../components/ProcessSection';
import { PortfolioSection } from '../components/PortfolioSection';
import { UpdatesSection } from '../components/UpdatesSection';

const Home = () => {
  const openInquiry = useInquiry();
  return (
    <>
      <HeroSection onOpenInquiry={openInquiry} />
      <ClientLogos />
      <ConsultancyAreas onOpenInquiry={openInquiry} />
      <LiveSystemsSection />
      <PortfolioSection limit={4} hideFilters heading="Featured Work" />
      <ProcessSection />
      <UpdatesSection limit={3} />
    </>
  );
};

mountPage(
  <Layout page="home">
    <Home />
  </Layout>
);
