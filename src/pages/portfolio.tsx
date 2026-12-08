import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { PortfolioSection } from '../components/PortfolioSection';
import { LiveSystemsSection } from '../components/LiveSystemsSection';

mountPage(
  <Layout page="portfolio" title="Portfolio">
    <PageHeader
      title="Portfolio & Live Systems"
      subtitle="Running platforms, GIS maps, management systems, websites, apps, and brand design work built for our clients."
    />
    <LiveSystemsSection />
    <PortfolioSection heading="All Projects" />
  </Layout>
);
