import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export interface AccountInfo {
  signedIn: boolean;
  role: string;
  /** where "my area" lives for this role */
  href: string;
  label: string;
  /** the name given when the account was made (empty if not known yet) */
  name?: string;
  email?: string;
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

/** where "my area" is for this role, in the area the visitor is in */
export const forRole = (role: string, area: Area = 'main'): AccountInfo => {
  const admin = role === 'admin' || role === 'owner';
  if (area === 'gis') return { signedIn: true, role, href: '/estemgis/account/', label: 'My EstemGIS' };
  if (area === 'edu') {
    if (role === 'instructor') return { signedIn: true, role, href: 'teach.html', label: 'My classroom' };
    if (admin) return { signedIn: true, role, href: 'admin.html', label: 'Admin dashboard' };
    return { signedIn: true, role, href: 'learn.html', label: 'My learning' };
  }
  if (area === 'market') {
    if (admin) return { signedIn: true, role, href: 'admin.html', label: 'Admin dashboard' };
    return { signedIn: true, role, href: 'market.html', label: 'My marketplace' };
  }
  if (admin) return { signedIn: true, role, href: 'admin.html', label: 'Admin dashboard' };
  if (role === 'freelancer' || role === 'client') return { signedIn: true, role, href: 'market.html', label: 'My marketplace' };
  if (role === 'instructor') return { signedIn: true, role, href: 'teach.html', label: 'My classroom' };
  if (role === 'student') return { signedIn: true, role, href: 'learn.html', label: 'My learning' };
  return { signedIn: true, role, href: 'account.html', label: 'My account' };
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
      const { data } = await supabase!.from('profiles').select('role, full_name').eq('id', uid).maybeSingle();
      const row = data as { role?: string; full_name?: string } | null;
      if (alive) setInfo({ ...forRole(row?.role ?? '', area), ...extra, name: (row?.full_name || '').trim() });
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
