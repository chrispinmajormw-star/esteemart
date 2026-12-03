import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { AboutSection } from '../components/AboutSection';
import { ClientLogos } from '../components/ClientLogos';
import { useSiteContent } from '../lib/SiteContentContext';

const About = () => {
  const { settings } = useSiteContent().content;
  return (
    <>
      <PageHeader title={`About ${settings.brandName}`} subtitle={settings.footerTagline} />
      <AboutSection />
      <ClientLogos />
    </>
  );
};

mountPage(
  <Layout page="about" title="About">
    <About />
  </Layout>
);
