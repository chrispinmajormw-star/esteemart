import type React from 'react';
import {
  BadgeCheck,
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
/** An extra field shown only for one kind of work (stored in projects.details) */
export interface DetailField {
  key: string;
  label: string;
  hint?: string;
}

/** How the "Add new portfolio" form looks for one kind of work */
export interface PortfolioForm {
  imageLabel: string;
  imageRequired?: boolean;
  /** null = field hidden */
  galleryLabel: string | null;
  linkLabel: string | null;
  linkHint?: string;
  linkRequired?: boolean;
  taglineLabel: string;
  descriptionLabel: string;
  deliverablesLabel: string | null;
  deliverablesHint?: string;
  paletteLabel: string | null;
  metric: { valueLabel: string; valueHint: string; labelLabel: string; labelHint: string } | null;
  details: DetailField[];
  /** button text on the project page for the link */
  linkButton?: string;
}

export interface GraphicsService {
  id: string;
  label: string;
  icon: React.ElementType;
  summary: string;
  examples: string[];
  form: PortfolioForm;
}

export const GRAPHICS_SERVICES: GraphicsService[] = [
  {
    id: 'logos',
    label: 'Logos',
    icon: Gem,
    summary: 'Memorable, original logos that make your business instantly recognisable.',
    examples: [
      'Custom logo design with several concepts and revisions',
      'Logo variations: full, icon, stacked, black & white',
      'Logo colours and font pairing',
      'All file formats for print, web and social media',
    ],
    form: {
      imageLabel: 'Logo presentation (main picture)',
      imageRequired: true,
      galleryLabel: 'Logo variations (full colour, black & white, icon, on mock-ups)',
      linkLabel: null,
      taglineLabel: 'Short line (shown on the card)',
      descriptionLabel: 'Concept & meaning of the logo',
      deliverablesLabel: 'Files delivered',
      deliverablesHint: 'One per line, e.g. PNG, SVG, PDF, AI',
      paletteLabel: 'Logo colours',
      metric: null,
      details: [
        { key: 'industry', label: 'Client industry', hint: 'e.g. Bakery, NGO, Transport' },
        { key: 'typeface', label: 'Typeface(s) used', hint: 'e.g. Montserrat Bold' },
      ],
    },
  },
  {
    id: 'branding',
    label: 'Branding',
    icon: BadgeCheck,
    summary: 'Complete brand identities that make your business look consistent and trustworthy everywhere: from business cards and signage to uniforms and social media.',
    examples: [
      'Full brand identity: logo, colours, typography & brand voice',
      'Brand guidelines document for consistent use',
      'Stationery, signage, uniforms & vehicle branding',
      'Social media kits, templates and rebranding projects',
    ],
    form: {
      imageLabel: 'Main brand picture',
      imageRequired: true,
      galleryLabel: 'Brand applications (cards, signage, uniforms, social media…)',
      linkLabel: 'Brand guidelines or live link (optional)',
      linkHint: 'e.g. a link to the brand guide PDF or the client website',
      linkButton: 'Open brand link',
      taglineLabel: 'Short line (shown on the card)',
      descriptionLabel: 'Brand story & approach',
      deliverablesLabel: 'Brand items delivered',
      deliverablesHint: 'One per line, e.g. Logo suite, Brand guide, Business cards',
      paletteLabel: 'Brand colours',
      metric: { valueLabel: 'Result number (optional)', valueHint: 'e.g. +40%', labelLabel: 'Result label (optional)', labelHint: 'e.g. More walk-in customers' },
      details: [
        { key: 'industry', label: 'Client industry', hint: 'e.g. Hospitality, Agriculture' },
        { key: 'typeface', label: 'Typefaces', hint: 'e.g. Poppins & Inter' },
      ],
    },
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
    form: {
      imageLabel: 'Flyer / poster',
      imageRequired: true,
      galleryLabel: 'Other versions or sizes (optional)',
      linkLabel: null,
      taglineLabel: 'Short line (shown on the card)',
      descriptionLabel: 'What it was for (campaign, event, promotion)',
      deliverablesLabel: null,
      paletteLabel: null,
      metric: null,
      details: [
        { key: 'size', label: 'Size(s)', hint: 'e.g. A5 flyer, A2 poster, WhatsApp status' },
        { key: 'used_for', label: 'Used for', hint: 'e.g. Print, Facebook, notice boards' },
      ],
    },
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
    form: {
      imageLabel: 'Cover / thumbnail picture (optional for YouTube links)',
      galleryLabel: null,
      linkLabel: 'Video link',
      linkHint: 'YouTube, Facebook, Instagram or TikTok link',
      linkRequired: true,
      linkButton: 'Watch video',
      taglineLabel: 'Short line (shown on the card)',
      descriptionLabel: 'About the video',
      deliverablesLabel: null,
      paletteLabel: null,
      metric: { valueLabel: 'Views / reach (optional)', valueHint: 'e.g. 12K', labelLabel: 'Label (optional)', labelHint: 'e.g. views in 1 week' },
      details: [
        { key: 'platform', label: 'Platform', hint: 'e.g. Instagram Reel, TikTok, YouTube, Facebook' },
        { key: 'duration', label: 'Length', hint: 'e.g. 0:45' },
        { key: 'video_type', label: 'Type', hint: 'e.g. Promo, Motion graphics, Event highlights' },
      ],
    },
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
    form: {
      imageLabel: 'Infographic / illustration',
      imageRequired: true,
      galleryLabel: 'More pages or illustrations (optional)',
      linkLabel: 'Link to the report or post (optional)',
      linkButton: 'Open where it was used',
      taglineLabel: 'Short line (shown on the card)',
      descriptionLabel: 'What it explains / where it was used',
      deliverablesLabel: 'Formats delivered (optional)',
      deliverablesHint: 'One per line, e.g. PDF for print, PNG for social media',
      paletteLabel: null,
      metric: null,
      details: [
        { key: 'topic', label: 'Topic', hint: 'e.g. Flood preparedness, Annual results' },
        { key: 'used_in', label: 'Used in', hint: 'e.g. Annual report, poster, social media' },
      ],
    },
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
    form: {
      imageLabel: 'Cover or main picture',
      imageRequired: true,
      galleryLabel: 'Inside pages / other items (optional)',
      linkLabel: null,
      taglineLabel: 'Short line (shown on the card)',
      descriptionLabel: 'About this print job',
      deliverablesLabel: null,
      paletteLabel: null,
      metric: null,
      details: [
        { key: 'item', label: 'Item', hint: 'e.g. Company profile, Brochure, Business cards' },
        { key: 'size', label: 'Size', hint: 'e.g. A4, A5, DL' },
        { key: 'pages', label: 'Number of pages', hint: 'e.g. 16' },
        { key: 'finish', label: 'Paper & finish', hint: 'e.g. 170gsm gloss, matte lamination' },
      ],
    },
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
    form: {
      imageLabel: 'Product mock-up',
      imageRequired: true,
      galleryLabel: 'Labels, dielines and variants (optional)',
      linkLabel: null,
      taglineLabel: 'Short line (shown on the card)',
      descriptionLabel: 'About the product & design',
      deliverablesLabel: 'Print-ready files delivered (optional)',
      deliverablesHint: 'One per line, e.g. Label PDF with bleed, Dieline AI',
      paletteLabel: 'Packaging colours',
      metric: null,
      details: [
        { key: 'product', label: 'Product', hint: 'e.g. Peanut butter, Honey, Cooking oil' },
        { key: 'material', label: 'Container / material', hint: 'e.g. Glass jar, Kraft pouch, Carton box' },
        { key: 'dimensions', label: 'Label / box size', hint: 'e.g. 200 × 60 mm' },
      ],
    },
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
    form: {
      imageLabel: 'Main event picture',
      imageRequired: true,
      galleryLabel: 'Banners, backdrop, invitations, tickets… (optional)',
      linkLabel: 'Event page or photos link (optional)',
      linkButton: 'See the event',
      taglineLabel: 'Short line (shown on the card)',
      descriptionLabel: 'About the event',
      deliverablesLabel: 'Items designed',
      deliverablesHint: 'One per line, e.g. Pull-up banner, Backdrop, Name tags',
      paletteLabel: 'Event colours',
      metric: { valueLabel: 'Number (optional)', valueHint: 'e.g. 500', labelLabel: 'Label (optional)', labelHint: 'e.g. guests' },
      details: [
        { key: 'event', label: 'Event name', hint: 'e.g. MUST Graduation 2026' },
        { key: 'event_date', label: 'Event date', hint: 'e.g. 12 Dec 2026' },
        { key: 'venue', label: 'Venue', hint: 'e.g. Bingu International Convention Centre' },
      ],
    },
  },
];

/** Older projects were saved as "Graphics & Branding": they now count as Branding */
export const GRAPHICS_GENERAL = 'Graphics & Branding';
export const normaliseCategory = (category: string) =>
  category.trim().toLowerCase() === GRAPHICS_GENERAL.toLowerCase() ? 'Branding' : category;

export const GRAPHICS_CATEGORIES = GRAPHICS_SERVICES.map((s) => s.label);

export const isGraphicsCategory = (category: string) =>
  GRAPHICS_CATEGORIES.some((c) => c.toLowerCase() === normaliseCategory(category).trim().toLowerCase());

export const graphicsServiceFor = (category: string) =>
  GRAPHICS_SERVICES.find((s) => s.label.toLowerCase() === normaliseCategory(category).trim().toLowerCase());

/** Does a portfolio project belong to this sub-service? (by its category only) */
export function projectMatchesGraphicsService(project: { category: string }, service: GraphicsService): boolean {
  return normaliseCategory(project.category).trim().toLowerCase() === service.label.toLowerCase();
}

/** YouTube video id from any YouTube link, or null */
export const youtubeId = (url: string): string | null => {
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1]! : null;
};
