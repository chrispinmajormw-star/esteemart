import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { UpdatesSection } from '../components/UpdatesSection';

mountPage(
  <Layout page="updates" title="Updates">
    <PageHeader title="Updates" subtitle="News, new work and announcements from the studio." />
    <UpdatesSection full />
  </Layout>
);
