import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { TrainingTabs } from '../components/training/TrainingTabs';
import { TermsNotice } from '../site/legal';

mountPage(
  <Layout page="training" title="Training">
    <PageHeader
      title="Training"
      subtitle="Live online courses for individuals, and hands-on workshops for organisations. Practical skills in GIS, data, design and digital technology."
    />
    <TrainingTabs />
    <TermsNotice variant="training" />
  </Layout>
);
