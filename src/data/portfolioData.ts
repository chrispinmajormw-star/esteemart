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
    name: 'Design & Training Sprint',
    subtitle: 'For graphics design, IT/AI workshops, or 1-on-1 mentorship',
    projectPrice: 'MWK 150,000',
    retainerPrice: 'MWK 120,000',
    ctaLabel: 'Book Sprint',
    features: [
      'Custom logo, brand kit, or campaign graphics',
      'OR focused IT / AI training & mentorship session',
      'Practical hands-on resources & templates',
      'Editable source files or training materials',
    ],
  },
  {
    id: 'pro',
    name: 'Web, GIS & Dashboard Build',
    subtitle: 'Custom websites, interactive GIS maps & data dashboards',
    projectPrice: 'MWK 450,000',
    retainerPrice: 'MWK 360,000',
    popular: true,
    ctaLabel: 'Start Build',
    features: [
      'Responsive website, GIS map portal, or live dashboard',
      'Mobile-first UI, clean architecture & deployment',
      'Data integration, spatial layers & user guides',
      'Post-launch support & team handover session',
    ],
  },
  {
    id: 'custom',
    name: 'Full Systems & Consultancy',
    subtitle: 'Mobile apps, organisation management systems & ongoing advisory',
    projectPrice: 'MWK 850,000+',
    retainerPrice: 'MWK 680,000',
    ctaLabel: 'Book Consultation',
    features: [
      'Custom organisation management system or mobile app',
      'Integrated dashboards, GIS & brand design',
      'Staff IT & AI training + technical mentorship',
      'Dedicated consultancy & ongoing system updates',
    ],
  },
];

export interface FaqItem {
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'What services does Esteemart Consultancy offer?',
    answer:
      'We provide fee-based consultancy across Websites & Web Platforms, Mobile Apps, Map Creation & GIS Systems, Organisation Management Systems, Dashboards & Analytics, Graphics & Brand Design, IT & AI Trainings, and Technical Mentorship.',
  },
  {
    question: 'How long does a typical project or training take?',
    answer:
      'Graphics design sprints and focused IT/AI training workshops wrap up in 5–7 days. Websites, GIS mapping portals, and dashboards typically take 2–4 weeks, while full organisation management systems or mobile apps are scoped in clear milestone phases.',
  },
  {
    question: 'Do we receive full ownership, source files, and documentation?',
    answer:
      'Yes. Upon final handover, you receive full ownership of your website, app, system code/deployment, GIS map layers, or editable graphics source files, along with clear documentation and team walkthroughs.',
  },
  {
    question: 'Are fees quoted in Malawi Kwacha (MWK) and payable in milestones?',
    answer:
      'Yes—packages and consultancy engagements are quoted in Malawi Kwacha (MWK) or agreed custom terms. Most projects follow a 50% kickoff deposit and 50% upon delivery and handover.',
  },
  {
    question: 'How do we book a consultation or training session?',
    answer:
      'Click "Start a Project" anywhere on the site, pick the service or training area you need, and share a short brief. We respond within 24 hours with a tailored scope and fee proposal.',
  },
];
