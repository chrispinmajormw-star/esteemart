import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { LegalPage } from '../site/LegalPage';

mountPage(
  <Layout page="legal" title="Privacy Policy">
    <LegalPage doc="privacy" />
  </Layout>
);
