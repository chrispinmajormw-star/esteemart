import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { TrainingSection } from '../components/TrainingSection';
import { TermsNotice } from '../site/legal';

mountPage(
  <Layout page="training" title="Training & Mentorship">
    <PageHeader
      title="Training & Mentorship"
      subtitle="Book practical IT & AI team workshops, GIS & web bootcamps, or 1-on-1 technical mentorship sessions."
    />
    <TrainingSection />
    <TermsNotice variant="training" />
  </Layout>
);
