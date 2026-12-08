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
    id: 'training-advisory',
    name: 'IT, AI Training & Mentorship',
    subtitle: 'Hands-on staff upskilling, AI workflows & 1-on-1 technical mentorship',
    projectPrice: 'MWK 350,000+',
    retainerPrice: 'MWK 280,000',
    ctaLabel: 'Book Session',
    features: [
      'Practical IT & applied AI workshops for teams',
      '1-on-1 technical mentorship & architecture reviews',
      'Custom curriculum, templates & workflow guides',
      'Post-training Q&A and implementation check-ins',
    ],
  },
  {
    id: 'web-gis-dashboard',
    name: 'Websites, GIS & Dashboards',
    subtitle: 'Custom web platforms, interactive GIS maps & live analytics dashboards',
    projectPrice: 'MWK 1,200,000+',
    retainerPrice: 'MWK 960,000',
    popular: true,
    ctaLabel: 'Start Build',
    features: [
      'Responsive website, web portal, or interactive GIS map',
      'Real-time executive & operational KPI dashboards',
      'Spatial layers, database setup & clean deployment',
      'Documentation & team handover walkthrough',
    ],
  },
  {
    id: 'systems-mobile',
    name: 'Management Systems & Mobile Apps',
    subtitle: 'Custom organisation management systems, mobile apps & ongoing support',
    projectPrice: 'MWK 3,500,000+',
    retainerPrice: 'MWK 2,800,000',
    ctaLabel: 'Request Proposal',
    features: [
      'Bespoke organisation management system (HR, ops, records)',
      'Android / cross-platform mobile app with offline sync',
      'Role-based access, reporting & local API integrations',
      'Staff onboarding, training & maintenance SLA',
    ],
  },
];

export interface FaqItem {
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'What services does Esteemart offer?',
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
