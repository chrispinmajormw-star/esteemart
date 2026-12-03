import { assetUrl } from '../utils/assets';

export type ProjectCategory =
  | 'All Work'
  | 'Logo Creation'
  | 'Website Design'
  | 'Packaging'
  | 'Brand & Print';

export interface PortfolioProject {
  id: string;
  title: string;
  client: string;
  category: Exclude<ProjectCategory, 'All Work'>;
  year: string;
  tagline: string;
  description: string;
  deliverables: string[];
  palette: string[];
  metricLabel: string;
  metricValue: string;
  image: string;
}

export const PORTFOLIO_CATEGORIES: ProjectCategory[] = [
  'All Work',
  'Logo Creation',
  'Website Design',
  'Packaging',
  'Brand & Print',
];

export const PORTFOLIO_PROJECTS: PortfolioProject[] = [
  {
    id: 'solaris-atelier',
    title: 'Solaris Atelier Logo & Identity',
    client: 'Solaris Studio',
    category: 'Logo Creation',
    year: '2026',
    tagline: 'Bespoke geometric monogram, embossed stationery & brand book.',
    description:
      'A signature logo creation and identity transformation for Solaris Atelier, uniting crisp architectural geometry with cobalt-blue stationery, foil-stamped packaging, and a 48-page brand book.',
    deliverables: ['Primary & Icon Logos', 'Stationery Suite', '48-Page Brand Guidelines', 'Social Launch Kit'],
    palette: ['#0E2A5C', '#247BE5', '#93C5FD', '#F8FAFC'],
    metricLabel: 'Brand Recall Lift',
    metricValue: '+64%',
    image: assetUrl('images/work-branding.jpg'),
  },
  {
    id: 'lumina-web-design',
    title: 'Lumina Fintech Website Design',
    client: 'Lumina Technologies',
    category: 'Website Design',
    year: '2026',
    tagline: 'Responsive marketing website, interactive UI system & custom icons.',
    description:
      'End-to-end website designing and visual direction for a modern digital platform—pairing luminous sky-blue gradients and crisp modular cards with a bespoke vector icon library and mobile-first UX.',
    deliverables: ['Responsive Web Design', 'Landing Page & UI Kit', 'Custom Iconography', 'Interactive Prototypes'],
    palette: ['#1E88E5', '#60A5FA', '#EBF5FF', '#0B1220'],
    metricLabel: 'Signup Conversion',
    metricValue: '+48%',
    image: assetUrl('images/studio-collab.jpg'),
  },
  {
    id: 'aether-botanicals',
    title: 'Aether Pure Botanical Packaging',
    client: 'Aether Skincare',
    category: 'Packaging',
    year: '2026',
    tagline: 'Minimalist frosted vessels, product logo & typographic labels.',
    description:
      'Clean coastal minimalism crafted for retail shelves and unboxing moments. We engineered custom die-lines, frosted glass finishes, and calm cerulean-navy typography.',
    deliverables: ['Structural Packaging', 'Print-Ready Die-Lines', '3D Mockup System', 'Retail Display'],
    palette: ['#0B1F3B', '#3898EC', '#CBE6FF', '#FFFFFF'],
    metricLabel: 'Shelf Conversion',
    metricValue: '2.8x',
    image: assetUrl('images/work-packaging.jpg'),
  },
  {
    id: 'nordic-form-exhibition',
    title: 'Nordic Form Editorial & Print',
    client: 'Kunsthaus Civic Forum',
    category: 'Brand & Print',
    year: '2025',
    tagline: 'Swiss-grid exhibition posters, wayfinding & collector catalog.',
    description:
      'High-contrast editorial design system built around modular typography, vivid cobalt ink tones, and crisp rhythm across 16 city-wide posters and a 120-page hardcover exhibition monograph.',
    deliverables: ['Poster Series (16x)', 'Hardcover Monograph', 'Wayfinding Signage', 'Event Passes'],
    palette: ['#111827', '#1D4ED8', '#60A5FA', '#F1F5F9'],
    metricLabel: 'Exhibition Attendance',
    metricValue: '42k+',
    image: assetUrl('images/work-editorial.jpg'),
  },
];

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
      'Direct senior creative director access',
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
