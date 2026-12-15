import { ArrowRight } from 'lucide-react';
import { mountPage } from '../site/mount';
import { Layout, useInquiry } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { ServicesSection } from '../components/ServicesSection';
import { ConsultancyAreas } from '../components/ConsultancyAreas';
import { ProcessSection } from '../components/ProcessSection';
import { TermsNotice } from '../site/legal';

const Services = () => {
  const openInquiry = useInquiry();
  return (
    <>
      <PageHeader
        title="Consultancy Services"
        subtitle="Websites, mobile apps, GIS & map creation, management systems, dashboards, graphics design, and IT & AI training."
      />
      <ConsultancyAreas onOpenInquiry={openInquiry} />
      <ServicesSection onOpenInquiry={openInquiry} />
      <ProcessSection />
      <TermsNotice />
      <div className="pb-16 text-center">
        <a
          href="pricing.html"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#0B1220] text-white text-sm font-semibold hover:bg-[#1E88E5] transition-colors"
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
