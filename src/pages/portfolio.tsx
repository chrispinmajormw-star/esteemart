import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { PortfolioSection } from '../components/PortfolioSection';

mountPage(
  <Layout page="portfolio" title="Portfolio">
    <PageHeader
      title="Portfolio"
      subtitle="Logos, websites, packaging and print work we have created for our clients. Click any project to see more."
    />
    <PortfolioSection heading="All Projects" />
  </Layout>
);
