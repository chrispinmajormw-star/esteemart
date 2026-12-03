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
  aboutBadge: string;
  aboutTitle: string;
  aboutText: string;
  aboutImage: string;
  ownerName: string;
  ownerRole: string;
  ownerImage: string;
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
}

export interface Faq {
  id: string;
  question: string;
  answer: string;
}

export interface SiteContent {
  settings: SiteSettings;
  projects: Project[];
  posts: Post[];
  tiers: Tier[];
  faqs: Faq[];
}

export const PROJECT_CATEGORIES = [
  'Logo Creation',
  'Website Design',
  'Packaging',
  'Brand & Print',
  'Social Media',
  'Flyers & Posters',
];

// ---------------------------------------------------------------------
// Defaults — used until you change them in the dashboard
// ---------------------------------------------------------------------
export const DEFAULT_SETTINGS: SiteSettings = {
  brandName: 'Esteemart Graphics',
  heroEyebrow: 'Logo Creation, Website Design & Visual Branding',
  heroTitleLine1: 'Elevate Your Brand,',
  heroTitleLine2: 'Amplify Your Vision',
  heroSubtitle:
    'Custom logo creation, modern website designing, and visual brand identities crafted with clarity and character for ambitious businesses.',
  heroImage: assetUrl('images/hero-sky.jpg'),
  reviewsCount: '',
  reviewsLabel: 'Happy Clients',
  stats: [],
  clients: [],
  aboutBadge: 'About the Studio',
  aboutTitle: 'Design that builds trust',
  aboutText:
    'Great design isn’t just decoration—it builds instant trust, elevates perceived value, and turns first-time visitors into loyal customers.',
  aboutImage: assetUrl('images/studio-collab.jpg'),
  ownerName: '',
  ownerRole: 'Creative Director',
  ownerImage: assetUrl('images/studio-director.jpg'),
  servicesTitle: 'Smart Design Systems Built for Growth',
  servicesText:
    'Every logo, website, and visual system we craft is made to look crisp across mobile screens, websites, packaging, and print.',
  services: [
    'Custom logo creation with full vector master files (AI, SVG, PDF)',
    'Responsive website designing built for speed, clarity & conversions',
    'Print-ready packaging, flyers, social media kits & brand guidelines',
  ],
  ctaTitle: 'Ready to elevate your brand with Esteemart Graphics?',
  ctaText:
    'From bespoke logo creation and modern website designing to packaging and print—let’s craft something unmistakable together.',
  footerTagline: 'Logo creation, website designing, and visual branding studio based in Malawi.',
  email: '',
  phone: '',
  whatsapp: '',
  location: 'Malawi',
  facebookUrl: '',
  instagramUrl: '',
};

const FALLBACK_CONTENT: SiteContent = {
  settings: DEFAULT_SETTINGS,
  projects: [],
  posts: [],
  tiers: PRICING_TIERS.map((t) => ({ ...t, popular: Boolean(t.popular) })),
  faqs: FAQ_ITEMS.map((f, i) => ({ id: String(i), ...f })),
};

// ---------------------------------------------------------------------
// Row mappers (database snake_case → website camelCase)
// ---------------------------------------------------------------------
/* eslint-disable @typescript-eslint/no-explicit-any */
export const mapProject = (r: any): Project => ({
  id: r.id,
  title: r.title ?? '',
  client: r.client ?? '',
  category: r.category ?? '',
  year: r.year ?? '',
  tagline: r.tagline ?? '',
  description: r.description ?? '',
  deliverables: r.deliverables ?? [],
  palette: r.palette ?? [],
  metricLabel: r.metric_label ?? '',
  metricValue: r.metric_value ?? '',
  image: r.image_url ?? '',
  gallery: r.gallery ?? [],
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
      (merged as any)[key] = v;
    }
  }
  return merged;
};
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

  const firstError = [settings, projects, posts, tiers, faqs].find((r) => r.error)?.error;
  if (firstError) {
    console.warn('[Esteemart] Could not load content from Supabase:', firstError.message);
    return FALLBACK_CONTENT;
  }

  return {
    settings: mergeSettings(settings.data?.data),
    projects: (projects.data ?? []).map(mapProject),
    posts: (posts.data ?? []).map(mapPost),
    tiers: (tiers.data ?? []).map(mapTier),
    faqs: (faqs.data ?? []).map(mapFaq),
  };
}

export { FALLBACK_CONTENT };

/** Turns a phone number into a wa.me link, e.g. "+265 99 123 4567" → https://wa.me/265991234567 */
export const whatsappLink = (num: string, text?: string): string => {
  const digits = num.replace(/[^\d]/g, '');
  const q = text ? `?text=${encodeURIComponent(text)}` : '';
  return digits ? `https://wa.me/${digits}${q}` : '';
};
