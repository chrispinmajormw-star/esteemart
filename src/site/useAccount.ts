import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export interface AccountInfo {
  signedIn: boolean;
  role: string;
  /** where "my area" lives for this role */
  href: string;
  label: string;
}

const SIGNED_OUT: AccountInfo = { signedIn: false, role: '', href: 'account.html', label: 'Sign in' };

const forRole = (role: string): AccountInfo => {
  if (role === 'admin' || role === 'owner') return { signedIn: true, role, href: 'admin.html', label: 'Admin dashboard' };
  if (role === 'freelancer' || role === 'client') return { signedIn: true, role, href: 'market.html', label: 'My marketplace' };
  if (role === 'instructor') return { signedIn: true, role, href: 'teach.html', label: 'My classroom' };
  if (role === 'student') return { signedIn: true, role, href: 'learn.html', label: 'My learning' };
  return { signedIn: true, role, href: 'account.html', label: 'My account' };
};

/** Who is signed in, and where their own area is. Shared by every header. */
export const useAccount = (): AccountInfo => {
  const [info, setInfo] = useState<AccountInfo>(SIGNED_OUT);
  useEffect(() => {
    let alive = true;
    const sync = async (uid?: string) => {
      if (!uid) return alive && setInfo(SIGNED_OUT);
      setInfo({ signedIn: true, role: '', href: 'account.html', label: 'My account' });
      const { data } = await supabase!.from('profiles').select('role').eq('id', uid).maybeSingle();
      if (alive) setInfo(forRole((data as { role?: string } | null)?.role ?? ''));
    };
    supabase?.auth.getSession().then(({ data }) => sync(data.session?.user.id));
    const sub = supabase?.auth.onAuthStateChange((_e, s) => sync(s?.user.id));
    return () => {
      alive = false;
      sub?.data.subscription.unsubscribe();
    };
  }, []);
  return info;
};

export const signOut = () => supabase?.auth.signOut();
