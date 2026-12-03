import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { FaqSection } from '../components/FaqSection';

mountPage(
  <Layout page="faq" title="FAQ">
    <PageHeader title="Frequently Asked Questions" subtitle="Quick answers about our process, timelines and payments." />
    <FaqSection />
  </Layout>
);
