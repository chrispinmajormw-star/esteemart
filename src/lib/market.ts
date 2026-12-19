import { supabase } from './supabase';
import { resizeImage } from '../admin/ui';

// =====================================================================
// Freelancer marketplace: shared types and helpers
// =====================================================================

export const MARKET_CATEGORIES = [
  'Websites',
  'Mobile Apps',
  'GIS & Maps',
  'Management Systems',
  'Dashboards',
  'Graphics Designing',
  'Video & Photography',
  'Writing & Translation',
  'Data & Research',
  'IT, AI & Training',
  'Other',
];

export interface FreelancerService {
  title: string;
  description: string;
  price: string;
}

export interface Freelancer {
  id: string;
  display_name: string;
  headline: string;
  category: string;
  skills: string[];
  services: FreelancerService[];
  bio: string;
  location: string;
  photo_url: string;
  portfolio_url: string;
  created_at: string;
  contacts_visible: boolean;
  phone: string;
  email: string;
  whatsapp: string;
  website: string;
}

export interface MyFreelancer extends Omit<Freelancer, 'contacts_visible'> {
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  review_note: string;
  updated_at: string;
}

export interface JobPost {
  id: string;
  client_id: string;
  client_name: string;
  title: string;
  category: string;
  description: string;
  budget: string;
  deadline: string | null;
  location: string;
  status: 'open' | 'closed';
  created_at: string;
}

export interface JobApplication {
  id: string;
  job_id: string;
  freelancer_id: string;
  message: string;
  proposed_price: string;
  status: 'pending' | 'shortlisted' | 'declined' | 'quote_requested';
  created_at: string;
}

export interface HireRequest {
  id: string;
  client_id: string;
  client_name: string;
  freelancer_id: string;
  title: string;
  details: string;
  budget: string;
  deadline: string | null;
  job_id: string | null;
  application_id: string | null;
  status: 'new' | 'quoted' | 'accepted' | 'declined' | 'cancelled';
  created_at: string;
  updated_at: string;
}

export interface QuoteItem {
  description: string;
  amount: number;
}

export interface MarketQuote {
  id: string;
  request_id: string;
  freelancer_id: string;
  client_id: string;
  items: QuoteItem[];
  total: number;
  currency: string;
  delivery_days: number | null;
  notes: string;
  valid_until: string | null;
  status: 'sent' | 'accepted' | 'declined' | 'withdrawn';
  created_at: string;
  responded_at: string | null;
}

export const REQUEST_STATUS: Record<HireRequest['status'], [string, string]> = {
  new: ['Waiting for quote', 'bg-amber-50 text-amber-700'],
  quoted: ['Quote sent', 'bg-sky-50 text-[#0690CF]'],
  accepted: ['Quote accepted', 'bg-emerald-50 text-emerald-700'],
  declined: ['Declined', 'bg-slate-100 text-slate-500'],
  cancelled: ['Cancelled', 'bg-slate-100 text-slate-500'],
};

export const mwk = (n: number | string) => `MWK ${Number(n || 0).toLocaleString('en-US')}`;

export const freelancerUrl = (id: string) => `freelancer.html?id=${encodeURIComponent(id)}`;
export const jobUrl = (id: string) => `jobs.html#job-${encodeURIComponent(id)}`;

export async function loadDirectory(id?: string): Promise<Freelancer[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('freelancer_directory', id ? { p_id: id } : {});
  if (error || !Array.isArray(data)) return [];
  return data as Freelancer[];
}

/**
 * Upload a profile photo or portfolio PDF to the marketplace bucket,
 * in the signed-in user's own folder. Returns the public URL.
 */
export async function uploadMarketFile(file: File, kind: 'photo' | 'portfolio'): Promise<string> {
  if (!supabase) throw new Error('Uploads are not available right now.');
  const { data } = await supabase.auth.getUser();
  const uid = data.user?.id;
  if (!uid) throw new Error('Please sign in first.');
  let body: Blob = file;
  let ext = 'pdf';
  if (kind === 'portfolio') {
    if (file.type !== 'application/pdf') throw new Error('Your portfolio must be a PDF file.');
    if (file.size > 10 * 1024 * 1024) throw new Error('The PDF is larger than 10 MB. Please compress it and try again.');
  } else {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Use a JPG, PNG or WebP photo.');
    body = await resizeImage(file, false);
    ext = body.type === 'image/webp' ? 'webp' : body.type === 'image/png' ? 'png' : 'jpg';
  }
  const path = `${uid}/${kind}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from('marketplace').upload(path, body, { contentType: body.type || file.type, upsert: false });
  if (error) throw new Error(/mime|type/i.test(error.message) ? 'That file type is not allowed.' : /size|large/i.test(error.message) ? 'That file is too large.' : error.message);
  return supabase.storage.from('marketplace').getPublicUrl(path).data.publicUrl;
}

/** our own error sentences pass through; technical ones are replaced */
export const marketError = (m: string, fallback = 'Something went wrong. Please try again.') =>
  /^[A-Z][^]*[.!]$/.test(m.trim()) && !/violates|permission denied|relation|function|syntax|column/i.test(m) ? m : fallback;
