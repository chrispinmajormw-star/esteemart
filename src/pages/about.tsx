import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { AboutSection, TeamSection } from '../components/AboutSection';
import { VisionMission } from '../components/VisionMission';
import { DivisionsSection } from '../components/Divisions';
import { useSiteContent } from '../lib/SiteContentContext';

const About = () => {
  const { settings } = useSiteContent().content;
  return (
    <>
      <PageHeader title={`About ${settings.brandName}`} subtitle={settings.footerTagline} />
      <AboutSection />
      <DivisionsSection />
      <VisionMission />
      <TeamSection />
    </>
  );
};

mountPage(
  <Layout page="about" title="About">
    <About />
  </Layout>
);
