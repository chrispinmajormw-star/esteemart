import type React from 'react';
import {
  CalendarDays,
  Clapperboard,
  Gem,
  Megaphone,
  Package,
  PenTool,
  Printer,
} from 'lucide-react';

// The Graphics & Branding sub-services.
// "label" is also used as the Portfolio category, so a project saved with
// category "Flyers & Posters" appears under that tab automatically.
export interface GraphicsService {
  id: string;
  label: string;
  icon: React.ElementType;
  summary: string;
  examples: string[];
  /** words that identify older projects saved under the general "Graphics & Branding" category */
  keywords: string[];
}

export const GRAPHICS_SERVICES: GraphicsService[] = [
  {
    id: 'logos',
    label: 'Logos',
    icon: Gem,
    summary: 'Memorable logos and complete brand identities that make your business instantly recognisable.',
    examples: [
      'Custom logo design with several concepts and revisions',
      'Colour palette, typography and brand guidelines',
      'Logo variations: full, icon, stacked, black & white',
      'Business cards, letterheads and social media profile kits',
    ],
    keywords: ['logo', 'brand identity', 'identity', 'rebrand', 'brand guide'],
  },
  {
    id: 'flyers',
    label: 'Flyers & Posters',
    icon: Megaphone,
    summary: 'Eye-catching flyers and posters for promotions, campaigns, churches, schools and events.',
    examples: [
      'Promotional flyers (A5, A4, DL) for print and WhatsApp',
      'Posters and large-format banners',
      'Social media campaign graphics and status designs',
      'Print-ready files with correct bleed and colour settings',
    ],
    keywords: ['flyer', 'poster', 'banner', 'campaign', 'social media'],
  },
  {
    id: 'videos',
    label: 'Videos & Reels',
    icon: Clapperboard,
    summary: 'Short promotional videos, animated graphics and reels that stop the scroll on Facebook, Instagram and TikTok.',
    examples: [
      'Facebook, Instagram & TikTok reels and short promos',
      'Animated logos and motion graphics intros',
      'Product and service explainer videos',
      'Event highlight edits with music, captions and branding',
    ],
    keywords: ['video', 'reel', 'motion', 'animation', 'tiktok', 'promo'],
  },
  {
    id: 'infographics',
    label: 'Infographics & Illustrations',
    icon: PenTool,
    summary: 'Clear infographics and custom illustrations that turn data, reports and ideas into visuals people understand.',
    examples: [
      'Report, project and impact infographics for NGOs',
      'Custom illustrations and icon sets',
      'Process diagrams, timelines and data visuals',
      'Educational and awareness materials',
    ],
    keywords: ['infographic', 'illustration', 'icon', 'diagram', 'chart'],
  },
  {
    id: 'print',
    label: 'Print Design',
    icon: Printer,
    summary: 'Professional print materials, from business stationery to company profiles and annual reports.',
    examples: [
      'Company profiles, brochures and annual reports',
      'Business cards, letterheads and certificates',
      'Calendars, menus, magazines and booklets',
      'Print-ready PDFs prepared for your printer',
    ],
    keywords: ['print', 'brochure', 'profile', 'report', 'calendar', 'menu', 'magazine', 'stationery', 'certificate'],
  },
  {
    id: 'packaging',
    label: 'Packaging',
    icon: Package,
    summary: 'Product packaging and labels that stand out on the shelf and meet printing requirements.',
    examples: [
      'Product labels for bottles, jars and bags',
      'Box and carton packaging design with dielines',
      'Product range systems and flavour variations',
      '3D mock-ups for marketing and approval',
    ],
    keywords: ['packaging', 'label', 'box', 'carton', 'product'],
  },
  {
    id: 'events',
    label: 'Event Branding',
    icon: CalendarDays,
    summary: 'Complete visual identity for conferences, launches, weddings, graduations and community events.',
    examples: [
      'Event logos, themes and colour schemes',
      'Pull-up banners, backdrops and stage branding',
      'Invitations, tickets, name tags and programmes',
      'Social media countdowns and event-day graphics',
    ],
    keywords: ['event', 'conference', 'launch', 'wedding', 'graduation', 'invitation', 'backdrop'],
  },
];

/** The general category (older projects) plus every sub-service label */
export const GRAPHICS_GENERAL = 'Graphics & Branding';
export const GRAPHICS_CATEGORIES = [GRAPHICS_GENERAL, ...GRAPHICS_SERVICES.map((s) => s.label)];

export const isGraphicsCategory = (category: string) =>
  GRAPHICS_CATEGORIES.some((c) => c.toLowerCase() === category.trim().toLowerCase());

/** Does a portfolio project belong to this sub-service? */
export function projectMatchesGraphicsService(
  project: { category: string; title: string; tagline: string },
  service: GraphicsService
): boolean {
  const cat = project.category.trim().toLowerCase();
  if (cat === service.label.toLowerCase()) return true;
  // Older projects saved as "Graphics & Branding": match by words in the title / tagline
  if (cat === GRAPHICS_GENERAL.toLowerCase()) {
    const text = `${project.title} ${project.tagline}`.toLowerCase();
    return service.keywords.some((k) => text.includes(k));
  }
  return false;
}
