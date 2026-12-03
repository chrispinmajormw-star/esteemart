// Portfolio projects now come from the dashboard (Supabase table: projects).
// Pricing & FAQs below are only used as a fallback if Supabase is not reachable.

export interface PricingTier {
  id: string;
  name: string;
  subtitle: string;
  projectPrice: string;
  retainerPrice: string;
  popular?: boolean;
  ctaLabel: string;
  features: string[];
}

export const PRICING_TIERS: PricingTier[] = [
  {
    id: 'starter',
    name: 'Logo & Starter Kit',
    subtitle: 'For emerging founders & fresh brand launches',
    projectPrice: 'MWK 150,000',
    retainerPrice: 'MWK 120,000',
    ctaLabel: 'Select Starter',
    features: [
      '3 custom logo concepts & revisions',
      'Curated color & typography system',
      'Business card & social profile kit',
      'Vector source files (SVG, AI, PDF, PNG)',
    ],
  },
  {
    id: 'pro',
    name: 'Website & Brand Pro',
    subtitle: 'Complete logo identity + custom website design',
    projectPrice: 'MWK 450,000',
    retainerPrice: 'MWK 360,000',
    popular: true,
    ctaLabel: 'Start Pro Package',
    features: [
      'Full logo suite & brand guidelines',
      'Custom responsive website design (up to 5 pages)',
      'Mobile-first UI, SEO setup & contact forms',
      'Priority 7-day sprint & launch support',
    ],
  },
  {
    id: 'custom',
    name: 'Full Studio Partner',
    subtitle: 'End-to-end web, logo, packaging & ongoing design',
    projectPrice: 'MWK 850,000+',
    retainerPrice: 'MWK 680,000',
    ctaLabel: 'Book Discovery',
    features: [
      'Bespoke website design & full brand system',
      'Product packaging, flyers & campaign visuals',
      'Direct creative director access',
      'Ongoing monthly design & website updates',
    ],
  },
];

export interface FaqItem {
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'What does a typical Esteemart Graphics logo or website project include?',
    answer:
      'Logo creation includes creative discovery, custom vector concepts, color & typography pairings, real-world mockups, and master files (AI, SVG, PDF, PNG). Website design packages include responsive UI/UX layouts, mobile optimization, clean modern code or CMS setup, and launch support.',
  },
  {
    question: 'How long does it take to complete a custom logo or website design?',
    answer:
      'Logo & Starter Kit sprints wrap up within 5–7 business days. Website & Brand Pro engagements typically take 2–3 weeks from discovery call to live launch, with clear milestone previews at every stage.',
  },
  {
    question: 'Do I receive full commercial rights and editable source files?',
    answer:
      'Yes. Upon final approval, 100% commercial ownership transfers directly to you along with neatly organized logo vector files, website assets, font guidance, and print-ready exports.',
  },
  {
    question: 'Are prices quoted in Malawi Kwacha (MWK) and can I pay in milestones?',
    answer:
      'Yes—all packages are billed in Malawi Kwacha (MWK). Most projects follow a simple 50% kickoff deposit and 50% upon final approval and file/website handover.',
  },
  {
    question: 'How do we kick off a project together?',
    answer:
      'Click "Start a Project" anywhere on the page to share your goals, whether you need logo creation, website designing, or full branding. We reply within 24 hours with a tailored roadmap.',
  },
];
