import { normaliseCategory, youtubeId } from '../data/graphicsServices';
import { supabase } from './supabase';
import { assetUrl } from '../utils/assets';
import { FAQ_ITEMS, PRICING_TIERS } from '../data/portfolioData';

// ---------------------------------------------------------------------
// Types used by the public website
// ---------------------------------------------------------------------
export interface Stat {
  value: string;
  label: string;
}

export interface LiveSystem {
  name: string;
  category: string;
  description: string;
  url: string;
  logo: string;
}

export interface TrainingProgram {
  title: string;
  track: string;
  duration: string;
  format: string;
  price: string;
  nextDate: string;
  summary: string;
}

export interface TeamMember {
  name: string;
  role: string;
  bio: string;
  /** photo URL (uploaded in the dashboard) */
  photo: string;
}

export interface ValueItem {
  title: string;
  text: string;
}

export interface SiteSettings {
  brandName: string;
  heroEyebrow: string;
  heroTitleLine1: string;
  heroTitleLine2: string;
  heroSubtitle: string;
  heroImage: string;
  reviewsCount: string;
  reviewsLabel: string;
  stats: Stat[];
  clients: string[];
  liveSystems: LiveSystem[];
  trainingPrograms: TrainingProgram[];
  aboutBadge: string;
  aboutTitle: string;
  aboutText: string;
  aboutImage: string;
  /** About page: why we exist */
  visionText: string;
  missionText: string;
  values: ValueItem[];
  /** About page: Our team */
  team: TeamMember[];
  ownerName: string;
  ownerRole: string;
  ownerImage: string;
  /** a picture of the signature printed on certificates (PNG with a clear background is best) */
  certificateSignature: string;
  servicesTitle: string;
  servicesText: string;
  services: string[];
  ctaTitle: string;
  ctaText: string;
  footerTagline: string;
  email: string;
  phone: string;
  whatsapp: string;
  location: string;
  facebookUrl: string;
  instagramUrl: string;
  /** Legal pages — empty means "use the built-in default text" */
  /** old single Terms text (before the Terms were split by division); no longer shown */
  termsText: string;
  /** Terms of Service parts: general, and one per division */
  termsGeneralText: string;
  termsWebText: string;
  termsEduText: string;
  termsMarketText: string;
  termsGisText: string;
  privacyText: string;
  refundText: string;
  legalUpdated: string;
  /** Quotes, invoices & receipts */
  businessAddress: string;
  registrationNo: string;
  paymentDetails: string;
  defaultTaxRate: string;
  quoteValidDays: string;
  invoiceDueDays: string;
  documentFooter: string;
}

export interface Project {
  id: string;
  title: string;
  client: string;
  category: string;
  year: string;
  tagline: string;
  description: string;
  deliverables: string[];
  palette: string[];
  metricLabel: string;
  metricValue: string;
  image: string;
  gallery: string[];
  linkUrl: string;
  /** Extra fields for some kinds of work, e.g. { size: 'A5', platform: 'TikTok' } */
  details: Record<string, string>;
  featured: boolean;
}

export interface Post {
  id: string;
  title: string;
  body: string;
  image: string;
  linkUrl: string;
  createdAt: string;
  facebookPostId: string | null;
}

export interface Tier {
  id: string;
  name: string;
  subtitle: string;
  projectPrice: string;
  retainerPrice: string;
  popular: boolean;
  ctaLabel: string;
  features: string[];
  /** key packages fill the top row of the Packages page; the rest go under "More packages" */
  isKey?: boolean;
  /** which service tab it belongs to on the Packages page, e.g. "Graphics Designing" ("All Services" = general) */
  service?: string;
}

export interface Faq {
  id: string;
  question: string;
  answer: string;
}

export interface LogoItem {
  id: string;
  name: string;
  logo: string;
  /** apps only: where a click takes the visitor */
  link: string;
  tagline: string;
}

export interface SiteContent {
  settings: SiteSettings;
  projects: Project[];
  posts: Post[];
  tiers: Tier[];
  faqs: Faq[];
  /** Scrolling logo strips (empty until logo-strips.sql is run and logos are added) */
  appLogos: LogoItem[];
  clientLogos: LogoItem[];
}

export const PROJECT_CATEGORIES = [
  'Websites & Web Apps',
  'Mobile Apps',
  'GIS & Mapping',
  'Management Systems',
  'Dashboards & Analytics',
  // Graphics sub-services (each has its own tab on the Services page)
  'Logos',
  'Branding',
  'Flyers & Posters',
  'Videos & Reels',
  'Infographics & Illustrations',
  'Print Design',
  'Packaging',
  'Event Branding',
  'IT & AI Training',
];

// ---------------------------------------------------------------------
// Defaults — used until you change them in the dashboard
// ---------------------------------------------------------------------
export const DEFAULT_SETTINGS: SiteSettings = {
  brandName: 'estemsol',
  heroEyebrow: 'Tech, GIS, Design & AI Consultancy',
  heroTitleLine1: 'Digital Systems, GIS',
  heroTitleLine2: '& Creative Consultancy',
  heroSubtitle:
    'We build websites, mobile apps, GIS maps, organisation management systems, and dashboards—alongside graphics design, IT & AI training, and mentorship.',
  heroImage: assetUrl('images/hero-sky.jpg'),
  reviewsCount: '',
  reviewsLabel: 'Happy Clients',
  stats: [],
  clients: [],
  liveSystems: [
    {
      name: 'Spatial & GIS Mapping Portal',
      category: 'GIS & Map Creation',
      description: 'Interactive web mapping and spatial data platform for field insights and planning.',
      url: '',
      logo: '',
    },
    {
      name: 'Organisation Management Suite',
      category: 'Management System',
      description: 'Custom web platform streamlining operations, records, workflows, and reporting.',
      url: '',
      logo: '',
    },
    {
      name: 'Live Analytics Dashboard',
      category: 'Dashboards & Data',
      description: 'Real-time KPI tracking and visual reporting built for fast executive decisions.',
      url: '',
      logo: '',
    },
  ],
  trainingPrograms: [
    {
      title: 'Applied AI & Automation for Teams',
      track: 'AI & Automation',
      duration: '2-Day Workshop',
      format: 'Online / In-Person',
      price: 'MWK 1,500,000 per group',
      nextDate: 'Flexible / On-Demand',
      summary: 'Hands-on training on AI productivity, prompt workflows, document automation, and practical AI tools for daily operations.',
    },
    {
      title: 'Team Technical Mentorship & Advisory',
      track: 'Mentorship',
      duration: 'Monthly programme',
      format: 'Online / In-Person',
      price: 'MWK 1,200,000 per month',
      nextDate: 'Weekly Slots Open',
      summary: 'Ongoing coaching for your developers, analysts and managers on web apps, GIS, system architecture and AI workflows.',
    },
    {
      title: 'Map Creation, QGIS & Web GIS Bootcamp',
      track: 'GIS & Mapping',
      duration: '3-Day Hands-On',
      format: 'Online / In-Person',
      price: 'MWK 2,200,000 per group',
      nextDate: 'Flexible / On-Demand',
      summary: 'Learn spatial data cleaning, thematic cartography, QGIS workflows, and publishing interactive web maps.',
    },
    {
      title: 'Web Systems, Dashboards & Data Workflows',
      track: 'Software & Web',
      duration: '3-Day Workshop',
      format: 'Online / In-Person',
      price: 'MWK 2,000,000 per group',
      nextDate: 'Flexible / On-Demand',
      summary: 'Build modern web interfaces, executive KPI dashboards, and structured data pipelines for your organisation.',
    },
  ],
  aboutBadge: 'About us',
  aboutTitle: 'We turn digital skills into solutions people can use',
  aboutText:
    'estemsol is a technology and design consultancy based in Blantyre, Malawi. We build websites, mobile apps, GIS maps, management systems and dashboards, we design brands and graphics, and we train people in IT and AI. Everything we make starts with a real problem: a community that needs to see where the risks are, a business that needs to be found online, an organisation still running on paper and spreadsheets.\n\nWorking with us is open from start to finish. You get a clear quote, follow your project in a private review room, comment directly on drafts, and receive your final files once you approve. When the work is done, we train your team to run it, so the skills stay with you.',
  aboutImage: assetUrl('images/studio-collab.jpg'),
  visionText:
    'A Malawi, and an Africa, where every person and organisation can use AI and digital skills to solve the problems that hold their lives and communities back.',
  missionText:
    'We put AI, digital systems, maps and design to work on real human problems: we build tools people actually use, and we train people to build and run their own.',
  values: [
    { title: 'People before technology', text: 'We start with the people and the problem in front of them, then choose the tools. Never the other way round.' },
    { title: 'Built for real conditions', text: 'What we make has to work on local networks, local budgets and the phones people already own.' },
    { title: 'Skills that stay', text: 'Every project leaves people more capable. We train, document and hand over, so you are never stuck with us.' },
    { title: 'AI used responsibly', text: 'We use AI honestly and safely: your data stays protected and people stay in control of every decision.' },
  ],
  ownerName: '',
  team: [
    {
      name: 'Chrispin Mejah',
      role: 'Managing Director',
      bio: 'Chrispin Mejah is a technology and business-oriented leader passionate about innovation, entrepreneurship, and the use of digital solutions to address real-world challenges. He is committed to driving organizational growth, building strategic partnerships, and developing sustainable solutions that create meaningful impact across communities and industries.',
      photo: assetUrl('images/team/chrispin-mejah.webp'),
    },
    {
      name: 'Alexander Kude',
      role: 'Director of Operations',
      bio: 'Alexander Kude is an operations-focused professional dedicated to effective management, project coordination, and organizational development. He plays a key role in overseeing company operations, ensuring efficient service delivery, coordinating projects, and supporting the implementation of strategic objectives to promote growth, efficiency, and excellence.',
      photo: assetUrl('images/team/alexander-kude.webp'),
    },
  ],
  ownerRole: 'Managing Director',
  ownerImage: assetUrl('images/studio-director.jpg'),
  certificateSignature: '',
  servicesTitle: 'End-to-End Digital, Spatial & Creative Solutions',
  servicesText:
    'Whether you need a live website, mobile app, GIS map, management system, brand graphics, or team training in IT & AI—we deliver practical, fee-based consultancy tailored to your goals.',
  services: [
    'Custom websites, web portals & cross-platform mobile applications',
    'Map creation, spatial analysis & interactive GIS systems',
    'Organisation management systems & real-time analytics dashboards',
    'Graphics design, logos, packaging & complete visual brand identities',
    'Practical IT & AI trainings, workshops & 1-on-1 technical mentorship',
  ],
  ctaTitle: 'Ready to build your next system, brand, or team skill?',
  ctaText:
    'Book a consultancy engagement for websites, mobile apps, GIS mapping, management systems, dashboards, graphics design, or IT & AI training.',
  footerTagline: 'Digital ideas. Practical solutions — Technology, GIS, management systems, graphics design, and IT & AI training consultancy based in Malawi.',
  email: 'estemsolmw@yahoo.com',
  phone: '',
  whatsapp: '',
  location: 'Malawi',
  facebookUrl: 'https://www.facebook.com/estemsol/',
  instagramUrl: '',
  termsText: '',
  termsGeneralText: '',
  termsWebText: '',
  termsEduText: '',
  termsMarketText: '',
  termsGisText: '',
  privacyText: '',
  refundText: '',
  legalUpdated: '',
  businessAddress: '',
  registrationNo: '',
  paymentDetails: '',
  defaultTaxRate: '0',
  quoteValidDays: '30',
  invoiceDueDays: '14',
  documentFooter: 'Thank you for your business.',
};

const FALLBACK_CONTENT: SiteContent = {
  settings: DEFAULT_SETTINGS,
  projects: [],
  posts: [],
  tiers: PRICING_TIERS.map((t) => ({ ...t, popular: Boolean(t.popular), isKey: true })),
  faqs: FAQ_ITEMS.map((f, i) => ({ id: String(i), ...f })),
  appLogos: [],
  clientLogos: [],
};

// ---------------------------------------------------------------------
// Row mappers (database snake_case → website camelCase)
// ---------------------------------------------------------------------
/* eslint-disable @typescript-eslint/no-explicit-any */
export const mapProject = (r: any): Project => ({
  id: r.id,
  title: r.title ?? '',
  client: r.client ?? '',
  category: normaliseCategory(r.category ?? ''),
  year: r.year ?? '',
  tagline: r.tagline ?? '',
  description: r.description ?? '',
  deliverables: r.deliverables ?? [],
  palette: r.palette ?? [],
  metricLabel: r.metric_label ?? '',
  metricValue: r.metric_value ?? '',
  // Videos without a cover picture use the YouTube thumbnail
  image: r.image_url || (youtubeId(r.link_url ?? '') ? `https://img.youtube.com/vi/${youtubeId(r.link_url)}/hqdefault.jpg` : ''),
  gallery: r.gallery ?? [],
  linkUrl: r.link_url ?? '',
  details: r.details && typeof r.details === 'object' ? r.details : {},
  featured: Boolean(r.featured),
});

export const mapPost = (r: any): Post => ({
  id: r.id,
  title: r.title ?? '',
  body: r.body ?? '',
  image: r.image_url ?? '',
  linkUrl: r.link_url ?? '',
  createdAt: r.created_at,
  facebookPostId: r.facebook_post_id ?? null,
});

export const mapTier = (r: any): Tier => ({
  id: r.id,
  name: r.name ?? '',
  subtitle: r.subtitle ?? '',
  projectPrice: r.project_price ?? '',
  retainerPrice: r.retainer_price ?? '',
  popular: Boolean(r.popular),
  ctaLabel: r.cta_label || 'Get Started',
  features: r.features ?? [],
  isKey: Boolean(r.is_key),
  service: r.service || 'All Services',
});

export const mapFaq = (r: any): Faq => ({
  id: r.id,
  question: r.question ?? '',
  answer: r.answer ?? '',
});

export const mergeSettings = (data: any): SiteSettings => {
  const merged = { ...DEFAULT_SETTINGS };
  if (data && typeof data === 'object') {
    for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof SiteSettings)[]) {
      const v = data[key];
      // empty image fields fall back to the default picture
      if (v === undefined || v === null) continue;
      if (typeof v === 'string' && v === '' && key.toLowerCase().includes('image')) continue;
      if (key === 'brandName' && (v === 'Esteemart' || v === 'Esteemart Graphics' || v === 'Esteemart Consultancy')) continue;
      // Ignore legacy graphics-only defaults if they were previously saved in Supabase
      if (
        typeof v === 'string' &&
        (v.includes('Esteemart Graphics') ||
          v === 'Logo Creation, Website Design & Visual Branding' ||
          v === 'Elevate Your Brand,' ||
          v === 'Amplify Your Vision' ||
          v.startsWith('Custom logo creation, modern website designing') ||
          v === 'Smart Design Systems Built for Growth' ||
          v.startsWith('Every logo, website, and visual system we craft') ||
          v === 'Creative Director' ||
          v === 'About the Studio' ||
          v === 'About the Consultancy' ||
          v === 'Principal Consultant & Creative Technologist' ||
          v.includes('We started with maps and grew into software') ||
          v === 'Technology, mapping & design built to solve real problems' ||
          v.startsWith('From custom websites, mobile apps, GIS mapping, and organisation management systems') ||
          v === 'Design that builds trust' ||
          v.startsWith('Great design isn’t just decoration') ||
          v.startsWith('Logo creation, website designing, and visual branding studio'))
      ) {
        continue;
      }
      (merged as any)[key] = v;
    }
  }
  merged.trainingPrograms = upgradeWorkshops(merged.trainingPrograms);
  // team members without a photo: the Managing Director uses the founder photo from Settings
  merged.team = (Array.isArray(merged.team) ? merged.team : DEFAULT_SETTINGS.team).map((m, i) => ({
    ...m,
    photo: m.photo || (i === 0 || m.name === merged.ownerName ? merged.ownerImage : ''),
  }));
  return merged;
};

/**
 * Workshops are now corporate (groups of more than 10). Old individual-level
 * prices saved in the dashboard are replaced with the new group prices.
 * Prices you have typed yourself are left alone.
 */
const OLD_WORKSHOP_PRICES: Record<string, string> = {
  'MWK 650,000': 'MWK 1,500,000 per group',
  'MWK 850,000': 'MWK 2,200,000 per group',
  'MWK 750,000': 'MWK 2,000,000 per group',
};
function upgradeWorkshops(list: TrainingProgram[]): TrainingProgram[] {
  if (!Array.isArray(list)) return DEFAULT_SETTINGS.trainingPrograms;
  return list.map((p) => {
    if (p.title === '1-on-1 Technical Mentorship & Advisory' && p.price === 'MWK 150,000') {
      return DEFAULT_SETTINGS.trainingPrograms.find((d) => d.track === 'Mentorship') || p;
    }
    const price = OLD_WORKSHOP_PRICES[p.price];
    return price ? { ...p, price } : p;
  });
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// ---------------------------------------------------------------------
// Load everything the public site needs
// ---------------------------------------------------------------------
export async function loadSiteContent(): Promise<SiteContent> {
  if (!supabase) return FALLBACK_CONTENT;

  const order = { ascending: true };
  const [settings, projects, posts, tiers, faqs] = await Promise.all([
    supabase.from('site_settings').select('data').eq('id', 1).maybeSingle(),
    supabase
      .from('projects')
      .select('*')
      .eq('published', true)
      .order('sort_order', order)
      .order('created_at', { ascending: false }),
    supabase
      .from('posts')
      .select('*')
      .eq('published', true)
      .order('created_at', { ascending: false })
      .limit(12),
    supabase.from('pricing_tiers').select('*').eq('published', true).order('sort_order', order),
    supabase.from('faqs').select('*').eq('published', true).order('sort_order', order),
  ]);

  // Logo strips are loaded separately: if their tables don't exist yet, the rest of the site still works
  const [apps, clients] = await Promise.all([
    supabase.from('app_logos').select('*').eq('published', true).order('sort_order', order),
    supabase.from('client_logos').select('*').eq('published', true).order('sort_order', order),
  ]);
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const mapLogo = (r: any): LogoItem => ({
    id: r.id,
    name: r.name ?? '',
    logo: r.logo_url ?? '',
    link: r.link_url ?? '',
    tagline: r.tagline ?? '',
  });
  /* eslint-enable @typescript-eslint/no-explicit-any */
  const appLogos = apps.error ? [] : (apps.data ?? []).map(mapLogo).filter((l) => l.logo);
  const clientLogos = clients.error ? [] : (clients.data ?? []).map(mapLogo).filter((l) => l.logo);

  const firstError = [settings, projects, posts, tiers, faqs].find((r) => r.error)?.error;
  if (firstError) {
    console.warn('[estemsol] Could not load content from Supabase:', firstError.message);
    return FALLBACK_CONTENT;
  }

  // The three graphics packages from the very first setup are no longer offered: skip them.
  const LEGACY = ['Logo & Starter Kit', 'Website & Brand Pro', 'Full Studio Partner'];
  const loadedTiers = (tiers.data ?? []).map(mapTier).filter((t) => !LEGACY.includes(t.name));
  // Key packages: the ones marked "Key package" in the dashboard, or the built-in three until some are marked.
  const keyTiers = loadedTiers.some((t) => t.isKey) ? loadedTiers.filter((t) => t.isKey) : FALLBACK_CONTENT.tiers;
  const moreTiers = loadedTiers.filter((t) => !t.isKey);

  return {
    settings: mergeSettings(settings.data?.data),
    projects: (projects.data ?? []).map(mapProject),
    posts: (posts.data ?? []).map(mapPost),
    tiers: [...keyTiers, ...moreTiers],
    faqs: (faqs.data ?? []).map(mapFaq),
    appLogos,
    clientLogos,
  };
}

export { FALLBACK_CONTENT };

/** Turns a phone number into a wa.me link, e.g. "+265 99 123 4567" → https://wa.me/265991234567 */
export const whatsappLink = (num: string, text?: string): string => {
  const digits = num.replace(/[^\d]/g, '');
  const q = text ? `?text=${encodeURIComponent(text)}` : '';
  return digits ? `https://wa.me/${digits}${q}` : '';
};
