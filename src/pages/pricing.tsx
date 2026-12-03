import { mountPage } from '../site/mount';
import { Layout, useInquiry } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { PricingSection } from '../components/PricingSection';

const Pricing = () => {
  const openInquiry = useInquiry();
  return (
    <>
      <PageHeader
        title="Packages & Pricing"
        subtitle="Clear prices in Malawi Kwacha. Not sure which package fits? Contact us for a custom quote."
      />
      <PricingSection onOpenInquiry={openInquiry} />
      <p className="py-10 text-center text-sm text-slate-500">
        Questions about payment or timelines?{' '}
        <a href="faq.html" className="font-semibold text-[#1E88E5] hover:underline">
          Read the FAQ
        </a>
      </p>
    </>
  );
};

mountPage(
  <Layout page="pricing" title="Pricing">
    <Pricing />
  </Layout>
);
