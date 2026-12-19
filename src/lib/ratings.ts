import { supabase } from './supabase';

export interface RatingSummary {
  avg: number;
  count: number;
  score: number;
}

export interface PublicReview {
  author: string;
  rating: number;
  comment: string;
  date: string;
  project?: string;
}

/** Ratings for every published course; empty when ratings aren't set up yet */
export async function loadCourseRatings(): Promise<Record<string, RatingSummary>> {
  if (!supabase) return {};
  const { data, error } = await supabase.rpc('course_ratings');
  if (error || !data) return {};
  return data as Record<string, RatingSummary>;
}

export async function loadCourseReviews(courseId: string): Promise<PublicReview[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('course_reviews_public', { p_course: courseId, p_limit: 20 });
  if (error || !data) return [];
  return data as PublicReview[];
}

/** Best rated first; items with equal scores keep their original order */
export function byRating<T>(items: T[], score: (x: T) => number | undefined, count: (x: T) => number | undefined): T[] {
  return items
    .map((x, i) => ({ x, i, s: score(x) ?? 0, n: count(x) ?? 0 }))
    .sort((a, b) => b.s - a.s || b.n - a.n || a.i - b.i)
    .map((r) => r.x);
}

export const reviewDate = (d: string) => new Date(d).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });

export const ratingError = (m: string) => (/function|schema cache|does not exist/i.test(m) ? 'Ratings are not switched on yet. Please try again later.' : m);
