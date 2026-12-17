import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { AboutSection, FounderCard } from '../components/AboutSection';
import { VisionMission } from '../components/VisionMission';
import { useSiteContent } from '../lib/SiteContentContext';

const About = () => {
  const { settings } = useSiteContent().content;
  return (
    <>
      <PageHeader title={`About ${settings.brandName}`} subtitle={settings.footerTagline} />
      <AboutSection />
      <VisionMission />
      <FounderCard />
    </>
  );
};

mountPage(
  <Layout page="about" title="About">
    <About />
  </Layout>
);
