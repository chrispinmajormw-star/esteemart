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
  | 'partner'
  | 'legal'
  | 'estemgis'
  | 'gis-explore'
  | 'gis-data'
  | 'gis-services';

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
  { key: 'jobs', label: 'Joboard', href: 'jobs.html' },
  { key: 'partner', label: 'Partner with us', href: 'partner.html' },
  { key: 'contact', label: 'Contact', href: 'contact.html' },
  { key: 'estemgis', label: 'EstemGIS', href: 'estemgis/' },
  { key: 'gis-explore', label: 'Map explorer', href: 'estemgis/explore/' },
  { key: 'gis-data', label: 'Data catalogue', href: 'estemgis/data/' },
  { key: 'gis-services', label: 'GIS services', href: 'estemgis/services/' },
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
      child('pricing', 'Packages and prices in Malawi Kwacha'),
    ],
  },
  { kind: 'link', page: page('training') },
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
    label: 'EstemGIS',
    children: [
      child('estemgis', 'Our geospatial division: maps and data for Malawi', 'About EstemGIS'),
      child('gis-explore', 'Free map explorer with AI maps and analysis tools'),
      child('gis-data', 'Open datasets for Malawi, with source and licence'),
      child('gis-services', 'Maps, analysis, field data and web maps made for you'),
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
    label: 'About',
    children: [
      child('about', 'Who we are and how we work', 'About Us'),
      child('partner', 'Universities, NGOs, companies and communities'),
      child('faq', 'Answers to common questions'),
      child('contact', 'WhatsApp, email, phone and our office in Blantyre'),
    ],
  },
];

// ---------------------------------------------------------------------
// Footer: links grouped by who they are for
// ---------------------------------------------------------------------
export const FOOTER_GROUPS: { title: string; links: { label: string; href: string; key?: PageKey }[] }[] = [
  {
    title: 'Services',
    links: [
      { label: 'All services', href: 'services.html' },
      { label: 'Pricing', href: 'pricing.html' },
      { label: 'Portfolio', href: 'portfolio.html' },
      { label: 'Updates', href: 'updates.html', key: 'updates' },
      { label: 'EstemGIS: Malawi maps', href: 'estemgis/' },
    ],
  },
  {
    title: 'Academy',
    links: [
      { label: 'Courses', href: 'training.html' },
      { label: 'My courses', href: 'learn.html' },
      { label: 'Teach with us', href: 'account.html?as=instructor' },
    ],
  },
  {
    title: 'Marketplace',
    links: [
      { label: 'Find freelancers', href: 'freelancers.html' },
      { label: 'Joboard', href: 'jobs.html' },
      { label: 'Become a freelancer', href: 'account.html?as=freelancer' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'About us', href: 'about.html' },
      { label: 'Partner with us', href: 'partner.html' },
      { label: 'FAQ', href: 'faq.html' },
      { label: 'Contact', href: 'contact.html' },
    ],
  },
];
