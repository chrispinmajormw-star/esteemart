import { mountPage } from '../site/mount';
import { Layout, useInquiry } from '../site/Layout';
import { HeroSection } from '../components/HeroSection';
import { AppShowcase } from '../components/LogoMarquee';
import { ConsultancyAreas } from '../components/ConsultancyAreas';
import { LiveSystemsSection } from '../components/LiveSystemsSection';
import { ProcessSection } from '../components/ProcessSection';
import { PortfolioSection } from '../components/PortfolioSection';
import { UpdatesSection } from '../components/UpdatesSection';
import { WaysToWork } from '../components/WaysToWork';

const Home = () => {
  const openInquiry = useInquiry();
  return (
    <>
      <HeroSection onOpenInquiry={openInquiry} />
      <WaysToWork />
      <AppShowcase />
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
