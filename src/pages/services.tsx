import { ArrowRight } from 'lucide-react';
import { mountPage } from '../site/mount';
import { Layout, useInquiry } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { ConsultancyAreas } from '../components/ConsultancyAreas';
import { ProcessSection } from '../components/ProcessSection';
import { TermsNotice } from '../site/legal';

const Services = () => {
  const openInquiry = useInquiry();
  return (
    <>
      <PageHeader
        title="Services"
        subtitle="Websites, mobile apps, GIS and maps, management systems, dashboards, graphics design, and IT & AI training: what's included, typical prices, and work we have delivered."
      />
      <ConsultancyAreas onOpenInquiry={openInquiry} mode="detail" />
      <ProcessSection />
      <TermsNotice />
      <div className="pb-16 text-center">
        <a
          href="pricing.html"
          className="inline-flex items-center gap-2 px-6 py-3 bg-[#071C41] text-white text-sm font-semibold hover:bg-accent hover:text-on-accent transition-colors"
        >
          See packages &amp; prices
          <ArrowRight className="w-4 h-4" />
        </a>
      </div>
    </>
  );
};

mountPage(
  <Layout page="services" title="Services">
    <Services />
  </Layout>
);
