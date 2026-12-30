import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { hasRole, teaches, type Membership } from './roles';

// =====================================================================
// Student & instructor accounts (Supabase Auth + public.profiles)
// =====================================================================

export interface CourseLink {
  id: string;
  title: string;
  status: 'pending' | 'approved';
}

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  bio: string;
  role: 'student' | 'instructor' | 'freelancer' | 'client';
  instructor_status: 'pending' | 'approved' | 'rejected' | null;
  is_admin: boolean;
  courses: CourseLink[];
  /** the roles this account has in each area */
  memberships?: Membership[];
}

/** where each kind of account lands after signing in */
export const homeFor = (p: Profile | null) => {
  if (!p) return 'account.html';
  if (p.is_admin) return 'admin.html';
  const ms = p.memberships;
  // the type chosen at sign-up first, then whatever roles the account has
  if (p.role === 'instructor' && p.instructor_status !== 'rejected') return 'teach.html';
  if (p.role === 'freelancer' || p.role === 'client') return 'market.html';
  if (p.role === 'student' && (!ms?.length || hasRole(ms, 'edu', 'student'))) return 'learn.html';
  if (teaches(ms)) return 'teach.html';
  if (hasRole(ms, 'market', 'client') || hasRole(ms, 'market', 'freelancer')) return 'market.html';
  if (hasRole(ms, 'gis', 'member')) return '/estemgis/account/';
  return 'learn.html';
};

export async function fetchProfile(): Promise<Profile | null> {
  if (!supabase) return null;
  await supabase.rpc('ensure_profile');
  const { data, error } = await supabase.rpc('my_profile');
  if (error || !data) return null;
  return data as Profile;
}

/** current session + profile, kept in sync with sign-in / sign-out */
export function useAccount() {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    const { data } = await supabase.auth.getSession();
    setSession(data.session);
    setProfile(data.session ? await fetchProfile() : null);
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') refresh();
    });
    return () => data.subscription.unsubscribe();
  }, [refresh]);

  return { session, profile, loading, refresh };
}

export async function signOut(to = 'account.html') {
  await supabase?.auth.signOut();
  window.location.href = to;
}

/** turn Supabase's English errors into plain sentences */
export function authError(message: string) {
  const m = message.toLowerCase();
  if (m.includes('invalid login')) return 'Wrong email or password.';
  if (m.includes('already registered') || m.includes('already been registered')) return 'An account with this email already exists. Sign in instead.';
  if (m.includes('email not confirmed')) return 'Please confirm your email first: open the link we sent you, then sign in.';
  if (m.includes('password') && m.includes('6')) return 'Your password must be at least 6 characters.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Too many attempts. Please wait a few minutes and try again.';
  if (m.includes('signups not allowed') || m.includes('signup is disabled')) return 'New accounts are switched off at the moment. Please contact us.';
  if (m.includes('failed to fetch') || m.includes('network')) return 'Could not connect. Check your internet and try again.';
  return message;
}

/** a few RPC errors are our own plain sentences; show those, hide the rest */
export function rpcError(message: string, fallback = 'Something went wrong. Please try again.') {
  return /^[A-Z][^.]*(\.|!)/.test(message) && !/violates|permission denied|relation|function/i.test(message) ? message : fallback;
}

export const fmtDate = (d: string | null | undefined, withTime = false) =>
  d
    ? new Date(d).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
      })
    : '';
