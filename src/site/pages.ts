// Every page of the website. The navbar and footer are built from this list.
// "href" is relative, so it works both locally and on the live site (https://estemsol.cc.cd/).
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
  | 'account'
  | 'freelancers'
  | 'jobs'
  | 'market'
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
  { key: 'freelancers', label: 'Freelancers', href: 'freelancers.html' },
  { key: 'jobs', label: 'Job board', href: 'jobs.html' },
  { key: 'contact', label: 'Contact', href: 'contact.html' },
];

export const projectUrl = (id: string) => `project.html?id=${encodeURIComponent(id)}`;
export const contactUrl = (pkg?: string) =>
  pkg ? `contact.html?package=${encodeURIComponent(pkg)}` : 'contact.html';

// ---------------------------------------------------------------------
// Header menu: related pages grouped under dropdowns
// ---------------------------------------------------------------------
export interface NavChild extends PageInfo {
  description: string;
}

export type NavItem =
  | { kind: 'link'; page: PageInfo }
  | { kind: 'group'; label: string; children: NavChild[] };

const page = (key: PageKey) => NAV_PAGES.find((p) => p.key === key)!;
const child = (key: PageKey, description: string, label?: string): NavChild => ({
  ...page(key),
  ...(label ? { label } : {}),
  description,
});

export const NAV_MENU: NavItem[] = [
  { kind: 'link', page: page('home') },
  {
    kind: 'group',
    label: 'Services',
    children: [
      child('services', 'Websites, apps, GIS, systems, dashboards & graphics', 'All Services'),
      child('training', 'IT & AI trainings, workshops and mentorship'),
      child('pricing', 'Packages and prices in Malawi Kwacha'),
    ],
  },
  {
    kind: 'group',
    label: 'Our Work',
    children: [
      child('portfolio', 'Projects we have delivered for clients'),
      child('updates', 'News and latest work from the studio'),
    ],
  },
  {
    kind: 'group',
    label: 'Marketplace',
    children: [
      child('freelancers', 'Reviewed freelancers you can hire', 'Find freelancers'),
      child('jobs', 'Projects posted by clients'),
    ],
  },
  {
    kind: 'group',
    label: 'About',
    children: [
      child('about', 'Who we are and how we work', 'About Us'),
      child('faq', 'Answers to common questions'),
    ],
  },
  { kind: 'link', page: page('contact') },
];
