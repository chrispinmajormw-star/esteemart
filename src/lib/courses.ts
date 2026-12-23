import { supabase } from './supabase';
import { Course, DEFAULT_COURSES } from '../data/courses';

export type { Course };

const normalise = (r: Partial<Course>): Course => ({
  id: String(r.id),
  category: r.category || '',
  title: r.title || '',
  summary: r.summary || '',
  outcomes: Array.isArray(r.outcomes) ? r.outcomes.filter(Boolean) : [],
  level: r.level || '',
  duration: r.duration || '',
  format: r.format || 'Live online',
  price: r.price || '',
  featured: Boolean(r.featured),
  published: r.published !== false,
  sort_order: r.sort_order ?? 0,
});

/**
 * Published courses from the dashboard. Falls back to the starting catalogue
 * if the database can't be reached (or the training SQL hasn't been run yet).
 */
export async function loadCourses(): Promise<{ courses: Course[]; live: boolean }> {
  if (!supabase) return { courses: DEFAULT_COURSES, live: false };
  try {
    const { data, error } = await supabase
      .from('courses')
      .select('*')
      .eq('published', true)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });
    if (error || !data) return { courses: DEFAULT_COURSES, live: false };
    return { courses: data.map(normalise), live: true };
  } catch {
    return { courses: DEFAULT_COURSES, live: false };
  }
}

export async function loadCourse(id: string): Promise<{ course: Course | null; live: boolean }> {
  const { courses, live } = await loadCourses();
  return { course: courses.find((c) => c.id === id) || null, live };
}

export const registerUrl = (id: string) => `register.html?course=${encodeURIComponent(id)}`;
export const studentUrl = (token: string) => `my-training.html?t=${encodeURIComponent(token)}`;
export const certificateUrl = (no: string) => `certificate.html?no=${encodeURIComponent(no)}`;

/** absolute link to another page of this site (works on GitHub Pages sub-folders) */
export const siteLink = (relative: string) => window.location.href.split(/[?#]/)[0]!.replace(/[^/]*$/, '') + relative;

export interface EnrollmentView {
  full_name: string;
  course_title: string;
  course_price: string;
  course_id: string | null;
  duration: string | null;
  format: string | null;
  status: 'registered' | 'paid' | 'completed' | 'cancelled';
  created_at: string;
  paid: boolean;
  training_link: string;
  session_info: string;
  certificate_no: string | null;
  certificate_issued_at: string | null;
  linked?: boolean;
  // estemsol edu phase 3
  amount_due?: number | null;
  discount?: number | null;
  coupon_code?: string | null;
  payment_status?: 'unpaid' | 'reported' | 'verified' | 'free' | 'waived';
  payment_method?: string;
  payment_ref?: string;
  payment_amount?: number | null;
  approval?: 'not_needed' | 'pending' | 'approved' | 'rejected';
  refund_status?: 'none' | 'requested' | 'refunded' | 'rejected';
  refund_note?: string;
  cancel_reason?: string;
  cohort?: { name: string; starts_on: string | null } | null;
  bundle?: { title: string; courses: string[] } | null;
  payment_instructions?: string;
  refund_window_days?: number;
}

export const STATUS_LABEL: Record<EnrollmentView['status'], string> = {
  registered: 'Registered',
  paid: 'Paid',
  completed: 'Completed',
  cancelled: 'Cancelled',
};
