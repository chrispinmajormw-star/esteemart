// Shared values for the PDF portfolio layouts
import type { SiteSettings, Project } from '../../lib/content';

export const NAVY = '#071C41';
export const BLUE = '#0690CF';

export const today = new Date();
export const todayLong = today.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
export const todayISO = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
  today.getDate()
).padStart(2, '0')}`;
export const siteUrl = window.location.href.split(/[?#]/)[0]!.replace(/[^/]*$/, '');
export const siteLabel = siteUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');

/** Everything a layout needs to draw the book */
export interface BookProps {
  settings: SiteSettings;
  brand: string;
  chosen: Project[];
  cats: string[] | null;
  allCats: string[];
  activeCats: string[];
  yearLabel: string;
}
