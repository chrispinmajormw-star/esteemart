import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { hasRole, teaches, type Membership } from '../lib/roles';

export interface AccountInfo {
  signedIn: boolean;
  role: string;
  /** where "my area" lives for this role */
  href: string;
  label: string;
  /** the name given when the account was made (empty if not known yet) */
  name?: string;
  email?: string;
  /** roles in each area (estemsol edu, estemart, EstemGIS) */
  roles?: Membership[];
  /** account settings in this area */
  settingsHref?: string;
}

/** the areas of estemsol: each has its own sign-in page and "my" area */
export type Area = 'main' | 'edu' | 'market' | 'gis';

const SIGN_IN: Record<Area, string> = {
  main: 'account.html',
  edu: 'account.html?side=edu',
  market: 'account.html?side=market',
  gis: '/account.html?side=gis&next=/estemgis/account/',
};
const signedOut = (area: Area): AccountInfo => ({ signedIn: false, role: '', href: SIGN_IN[area], label: area === 'edu' || area === 'market' ? 'Log in' : 'Sign in' });

/** where "my area" is, in the area the visitor is in, from their roles */
export const forRole = (role: string, area: Area = 'main', roles: Membership[] = []): AccountInfo => {
  const admin = role === 'admin' || role === 'owner';
  const base = { signedIn: true, role, roles };
  if (area === 'gis') return { ...base, href: '/estemgis/account/', label: 'My EstemGIS' };
  if (area === 'edu') {
    if (teaches(roles) && !hasRole(roles, 'edu', 'student')) return { ...base, href: 'teach.html', label: 'My classroom' };
    if (admin) return { ...base, href: 'admin.html', label: 'Admin dashboard' };
    return { ...base, href: 'learn.html', label: 'My learning' };
  }
  if (area === 'market') {
    if (admin) return { ...base, href: 'admin.html', label: 'Admin dashboard' };
    return { ...base, href: 'market.html', label: 'My marketplace' };
  }
  if (admin) return { ...base, href: 'admin.html', label: 'Admin dashboard' };
  if (role === 'freelancer' || role === 'client') return { ...base, href: 'market.html', label: 'My marketplace' };
  if (role === 'instructor' || (teaches(roles) && !hasRole(roles, 'edu', 'student'))) return { ...base, href: 'teach.html', label: 'My classroom' };
  if (role === 'student' || hasRole(roles, 'edu', 'student')) return { ...base, href: 'learn.html', label: 'My learning' };
  if (hasRole(roles, 'market', 'client') || hasRole(roles, 'market', 'freelancer')) return { ...base, href: 'market.html', label: 'My marketplace' };
  if (hasRole(roles, 'gis', 'member')) return { ...base, href: '/estemgis/account/', label: 'My EstemGIS' };
  return { ...base, href: 'settings.html', label: 'My account' };
};

export const ACCOUNT_CHANGED = 'estemsol:account-changed';
/** account settings for each area, in that area's look */
export const SETTINGS: Record<Area, string> = {
  main: 'settings.html',
  edu: 'settings.html?side=edu',
  market: 'settings.html?side=market',
  gis: '/estemgis/account/#settings',
};

/** Who is signed in, and where their own area is. Shared by every header. */
export const useAccount = (area: Area = 'main'): AccountInfo => {
  const [info, setInfo] = useState<AccountInfo>(signedOut(area));
  useEffect(() => {
    let alive = true;
    const sync = async (uid?: string, email?: string) => {
      if (!uid) return alive && setInfo(signedOut(area));
      const extra = { email: email || '', settingsHref: SETTINGS[area] };
      setInfo({ ...forRole('', area), ...extra });
      const [{ data }, ms] = await Promise.all([
        supabase!.from('profiles').select('role, full_name').eq('id', uid).maybeSingle(),
        supabase!.from('memberships').select('area, role, status').eq('user_id', uid),
      ]);
      const row = data as { role?: string; full_name?: string } | null;
      const roles = ms.error ? [] : ((ms.data as Membership[]) || []); // empty until memberships.sql is run
      if (alive) setInfo({ ...forRole(row?.role ?? '', area, roles), ...extra, name: (row?.full_name || '').trim() });
    };
    const refresh = () => supabase?.auth.getSession().then(({ data }) => sync(data.session?.user.id, data.session?.user.email));
    refresh();
    const sub = supabase?.auth.onAuthStateChange((_e, s) => sync(s?.user.id, s?.user.email));
    // the settings page announces a changed name so every header updates
    window.addEventListener(ACCOUNT_CHANGED, refresh);
    return () => {
      alive = false;
      window.removeEventListener(ACCOUNT_CHANGED, refresh);
      sub?.data.subscription.unsubscribe();
    };
  }, [area]);
  return info;
};

export const signOut = () => supabase?.auth.signOut();
