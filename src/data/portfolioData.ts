export type ProjectCategory =
  | 'All Work'
  | 'Brand Identity'
  | 'Packaging'
  | 'Editorial & Print'
  | 'UI & Digital';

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
  'Brand Identity',
  'Packaging',
  'Editorial & Print',
  'UI & Digital',
];

export const PORTFOLIO_PROJECTS: PortfolioProject[] = [
  {
    id: 'solaris-atelier',
    title: 'Solaris Atelier Identity System',
    client: 'Solaris Studio',
    category: 'Brand Identity',
    year: '2026',
    tagline: 'Bespoke monogram, embossed stationery & tactile brand architecture.',
    description:
      'A complete visual identity transformation for Solaris Atelier, uniting architectural geometry with cobalt-blue stationery, foil-stamped packaging, and an exhaustive 48-page brand book.',
    deliverables: ['Primary & Secondary Marks', 'Stationery Suite', '48-Page Brand Guidelines', 'Social Kit'],
    palette: ['#0E2A5C', '#247BE5', '#93C5FD', '#F8FAFC'],
    metricLabel: 'Brand Recall Lift',
    metricValue: '+64%',
    image: '/images/work-branding.jpg',
  },
  {
    id: 'aether-botanicals',
    title: 'Aether Pure Botanical Packaging',
    client: 'Aether Skincare',
    category: 'Packaging',
    year: '2026',
    tagline: 'Minimalist frosted vessels & crisp typographic label hierarchy.',
    description:
      'Clean coastal minimalism crafted for retail shelves and unboxing moments. We engineered custom die-lines, frosted glass finishes, and calm cerulean-navy typography.',
    deliverables: ['Structural Packaging', 'Print-Ready Die-Lines', '3D Mockup System', 'Retail Display'],
    palette: ['#0B1F3B', '#3898EC', '#CBE6FF', '#FFFFFF'],
    metricLabel: 'Shelf Conversion',
    metricValue: '2.8x',
    image: '/images/work-packaging.jpg',
  },
  {
    id: 'nordic-form-exhibition',
    title: 'Nordic Form Editorial & Poster Series',
    client: 'Kunsthaus Civic Forum',
    category: 'Editorial & Print',
    year: '2025',
    tagline: 'Swiss-grid exhibition posters, wayfinding & collector catalog.',
    description:
      'High-contrast editorial design system built around modular typography, vivid cobalt ink tones, and crisp rhythm across 16 city-wide posters and a 120-page hardcover exhibition monograph.',
    deliverables: ['Poster Series (16x)', 'Hardcover Monograph', 'Wayfinding Signage', 'Event Passes'],
    palette: ['#111827', '#1D4ED8', '#60A5FA', '#F1F5F9'],
    metricLabel: 'Exhibition Attendance',
    metricValue: '42k+',
    image: '/images/work-editorial.jpg',
  },
  {
    id: 'lumina-pay-brand',
    title: 'Lumina Fintech Visual & App UI',
    client: 'Lumina Technologies',
    category: 'UI & Digital',
    year: '2026',
    tagline: 'Airy sky-blue product design, icon language & web launch.',
    description:
      'End-to-end visual direction for a modern financial platform—pairing luminous sky gradients and crisp white modular cards with a bespoke 120-icon vector library and responsive marketing site.',
    deliverables: ['Design System', 'Mobile & Web UI', 'Custom Iconography', 'Launch Visuals'],
    palette: ['#1E88E5', '#60A5FA', '#EBF5FF', '#0B1220'],
    metricLabel: 'Signup Conversion',
    metricValue: '+48%',
    image: '/images/studio-collab.jpg',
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
    name: 'Brand Starter',
    subtitle: 'For emerging founders & fresh launches',
    projectPrice: '$490',
    retainerPrice: '$390',
    ctaLabel: 'Select Starter',
    features: [
      '2 primary logo concepts & variations',
      'Curated color & typography system',
      'Business card & social launch kit',
      'Vector source files (SVG, AI, PDF)',
    ],
  },
  {
    id: 'pro',
    name: 'Identity Pro',
    subtitle: 'For growing brands ready to stand out',
    projectPrice: '$1,290',
    retainerPrice: '$990',
    popular: true,
    ctaLabel: 'Start Pro Package',
    features: [
      'Full brand identity & custom iconography',
      'Comprehensive 30+ page brand guidelines',
      'Packaging or digital UI hero templates',
      'Priority 7-day sprint & unlimited revisions',
    ],
  },
  {
    id: 'custom',
    name: 'Studio Partner',
    subtitle: 'Dedicated creative direction & full campaigns',
    projectPrice: '$2,490+',
    retainerPrice: '$1,950',
    ctaLabel: 'Book Discovery',
    features: [
      'End-to-end brand, print & web design',
      'Bespoke 3D mockups & campaign visuals',
      'Direct senior creative director access',
      'Ongoing monthly asset production',
    ],
  },
];

export interface FaqItem {
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'What does a typical Esteemart Graphics branding sprint include?',
    answer:
      'Every branding engagement includes discovery workshops, strategic visual direction, primary and secondary logo marks, color and typography specifications, real-world brand mockups, and clean source files (AI, SVG, PDF, PNG) ready for print and digital.',
  },
  {
    question: 'How long does it take to complete a full brand identity or website design?',
    answer:
      'Brand Starter packages wrap up within 5–7 business days. Full Identity Pro engagements typically run 2–3 weeks from discovery call to final handoff, with clear milestone check-ins at each stage.',
  },
  {
    question: 'Do I receive full commercial rights and editable source files?',
    answer:
      'Yes. Upon final approval, 100% commercial ownership transfers directly to you along with neatly organized master vector files, font licensing guidance, and print-ready exports.',
  },
  {
    question: 'Can Esteemart Graphics handle both print packaging and digital UI design?',
    answer:
      'Absolutely. Our studio bridges physical and digital craft—we design CMYK print-ready packaging die-lines, editorial catalogs, and signage alongside Figma web interfaces and social systems.',
  },
  {
    question: 'How do we kick off a project together?',
    answer:
      'Click "Start a Project" anywhere on the page to share your goals, timeline, and preferred package. We reply within 24 hours with a tailored creative roadmap and kickoff slot.',
  },
];
