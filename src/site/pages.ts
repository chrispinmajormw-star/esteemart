// Every page of the website. The navbar and footer are built from this list.
// "href" is relative, so it works both locally and on GitHub Pages (/esteemart/).
export type PageKey =
  | 'home'
  | 'portfolio'
  | 'about'
  | 'services'
  | 'training'
  | 'updates'
  | 'pricing'
  | 'faq'
  | 'contact'
  | 'project'
  | 'legal';

export interface PageInfo {
  key: PageKey;
  label: string;
  href: string;
}

export const NAV_PAGES: PageInfo[] = [
  { key: 'home', label: 'Home', href: './' },
  { key: 'portfolio', label: 'Portfolio', href: 'portfolio.html' },
  { key: 'about', label: 'About', href: 'about.html' },
  { key: 'services', label: 'Services', href: 'services.html' },
  { key: 'training', label: 'Training', href: 'training.html' },
  { key: 'updates', label: 'Updates', href: 'updates.html' },
  { key: 'pricing', label: 'Pricing', href: 'pricing.html' },
  { key: 'faq', label: 'FAQ', href: 'faq.html' },
  { key: 'contact', label: 'Contact', href: 'contact.html' },
];

export const projectUrl = (id: string) => `project.html?id=${encodeURIComponent(id)}`;
export const contactUrl = (pkg?: string) =>
  pkg ? `contact.html?package=${encodeURIComponent(pkg)}` : 'contact.html';
