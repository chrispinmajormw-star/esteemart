import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, Briefcase, CheckCircle2, GraduationCap, Loader2, Lock, MailCheck, Presentation, Search, UserRoundCheck } from 'lucide-react';
import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { GisLayout } from '../estemgis/ui/GisLayout';
import { PageHeader } from '../site/PageHeader';
import { supabase } from '../lib/supabase';
import { authError, fetchProfile, homeFor, rpcError, signOut, useAccount } from '../lib/auth';
import { Course, loadCourses } from '../lib/courses';
import { COURSE_CATEGORIES } from '../data/courses';
import { TermsCheckbox } from '../site/legal';
import { EmailField, PasswordField } from '../site/authFields';

// =====================================================================
// account.html: sign in, create a student or instructor account,
// reset a password. ?claim=<student link token> saves a registration
// to the account. ?as=instructor opens instructor sign-up.
// =====================================================================

const params = new URLSearchParams(window.location.search);
const claimToken = params.get('claim') || '';
type Role = 'student' | 'instructor' | 'freelancer' | 'client';
// EstemGIS sign-in: ?side=gis, or coming back to an EstemGIS page
const gisSide = params.get('side') === 'gis' || (params.get('next') || '').startsWith('/estemgis/');
const startAs: Role = (['instructor', 'freelancer', 'client'] as const).find((r) => r === params.get('as')) || (gisSide ? 'client' : 'student');
// return to the page the person came from (same site only)
const nextUrl = (() => {
  const n = params.get('next') || '';
  return n && !/^[a-z]+:|^\/\//i.test(n) && !n.includes('..') ? n : '';
})();

type Mode = 'signin' | 'signup' | 'forgot' | 'reset';

// which side of estemsol the visitor came from: learners and instructors see estemsol edu,
// freelancers and clients estemsol market
const asParam = params.get('as') || '';
const pageSide: 'main' | 'edu' | 'market' | 'gis' =
  gisSide && !claimToken
    ? 'gis'
    : claimToken || asParam === 'student' || asParam === 'instructor' || params.get('side') === 'edu'
    ? 'edu'
    : asParam === 'freelancer' || asParam === 'client' || params.get('side') === 'market'
      ? 'market'
      : 'main';

const input =
  'w-full px-3.5 py-3 border border-[#D6E4F3] bg-white text-[15px] text-[#071C41] placeholder:text-slate-400 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25';
const label = 'block text-[13.5px] font-semibold text-[#071C41] mb-1.5';
const primary =
  'w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-accent text-on-accent text-[15.5px] font-semibold hover:bg-[#057bb1] transition-colors disabled:opacity-60 cursor-pointer';

/** after signing in: save the registration (if any), then go to the right dashboard.
 *  Runs once, even if both the form and the sign-in listener call it. */
let finishing = false;
async function finish() {
  if (finishing) return;
  finishing = true;
  let note = '';
  if (claimToken && supabase) {
    const { error } = await supabase.rpc('claim_enrollment', { p_token: claimToken });
    note = error
      ? `?claim_error=${encodeURIComponent(rpcError(error.message, 'We could not save that registration to your account.'))}`
      : '?saved=1';
  }
  const p = await fetchProfile();
  if (nextUrl && !claimToken) {
    window.location.href = nextUrl;
    return;
  }
  // stay in the area the person signed in from
  if (!claimToken && !p?.is_admin && p) {
    const area = pageSide === 'gis' ? '/estemgis/account/' : pageSide === 'market' ? 'market.html' : pageSide === 'edu' ? (p.role === 'instructor' ? 'teach.html' : 'learn.html') : '';
    if (area) {
      window.location.href = area;
      return;
    }
  }
  // a registration being saved always lands on My courses; admins otherwise get the choice page
  const home = claimToken ? 'learn.html' : p?.is_admin ? 'account.html' : homeFor(p);
  if (home === 'account.html') {
    finishing = false;
    window.location.reload();
    return;
  }
  window.location.href = home + (home === 'learn.html' ? note : '');
}

// ---------------------------------------------------------------------
// Course picker for instructors
// ---------------------------------------------------------------------
const CoursePicker: React.FC<{ courses: Course[]; value: string[]; onChange: (v: string[]) => void }> = ({ courses, value, onChange }) => {
  const [q, setQ] = useState('');
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return courses.filter((c) => !t || `${c.title} ${c.category}`.toLowerCase().includes(t));
  }, [courses, q]);
  const groups = COURSE_CATEGORIES.map((cat) => ({ cat, items: shown.filter((c) => c.category === cat) })).filter((g) => g.items.length);
  const others = shown.filter((c) => !COURSE_CATEGORIES.includes(c.category));
  if (others.length) groups.push({ cat: 'Other courses', items: others });

  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : value.length >= 5 ? value : [...value, id]);

  return (
    <div className="border border-[#D6E4F3]">
      <div className="p-2.5 lg:p-2 border-b border-[#D6E4F3] relative">
        <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search courses" className="w-full pl-8 pr-3 py-2 bg-[#F2F6FB] text-[14px] focus:outline-none" />
      </div>
      <div className="max-h-64 lg:max-h-32 overflow-y-auto p-2">
        {groups.map((g) => (
          <div key={g.cat} className="mb-2">
            <p className="px-2 pt-1 pb-1 text-[12px] font-semibold text-accent-ink">{g.cat}</p>
            {g.items.map((c) => {
              const on = value.includes(c.id);
              return (
                <label key={c.id} className={`flex items-start gap-2.5 px-2 py-1.5 cursor-pointer ${on ? 'bg-sky-50' : 'hover:bg-slate-50'}`}>
                  <input type="checkbox" checked={on} onChange={() => toggle(c.id)} className="mt-1 accent-[var(--accent-ink)]" />
                  <span className="text-[14px] text-[#1F2E4A]">{c.title}</span>
                </label>
              );
            })}
          </div>
        ))}
        {groups.length === 0 && <p className="p-3 text-sm text-slate-500">No course matches.</p>}
      </div>
      <p className="px-3 py-2 lg:py-1.5 border-t border-[#D6E4F3] text-[12.5px] text-slate-500">
        {value.length === 0 ? 'Choose up to 5 courses.' : `${value.length} chosen${value.length >= 5 ? ' (maximum)' : ''}.`}
      </p>
    </div>
  );
};

// ---------------------------------------------------------------------
// Account types shown on each side of estemsol
// ---------------------------------------------------------------------
const ROLE_INFO: Record<Role, { title: string; desc: string; icon: React.ElementType }> = {
  student: { title: 'Student', desc: 'Take courses and earn certificates', icon: GraduationCap },
  instructor: { title: 'Instructor', desc: 'Teach a course (reviewed first)', icon: Presentation },
  client: { title: 'Client', desc: 'Hire reviewed freelancers', icon: Briefcase },
  freelancer: { title: 'Freelancer', desc: 'Sell your services', icon: UserRoundCheck },
};
const SIDE_ROLES: Record<typeof pageSide, Role[]> = {
  edu: ['student', 'instructor'],
  market: ['client', 'freelancer'],
  gis: ['client'],
  main: ['client', 'freelancer', 'student', 'instructor'],
};

const AccountPage: React.FC = () => {
  const { session, profile, loading } = useAccount();
  const [mode, setMode] = useState<Mode>(params.get('reset') ? 'reset' : claimToken || params.get('as') ? 'signup' : 'signin');
  const [showAllRoles, setShowAllRoles] = useState(!SIDE_ROLES[pageSide].includes(startAs));
  const [role, setRole] = useState<Role>(startAs);
  const [courses, setCourses] = useState<Course[]>([]);

  const [f, setF] = useState({ full_name: '', email: '', phone: '', password: '', confirm: '', bio: '' });
  const [picked, setPicked] = useState<string[]>([]);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const errorRef = useRef<HTMLParagraphElement>(null);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const setVal = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const roles = showAllRoles ? SIDE_ROLES.main : SIDE_ROLES[pageSide];

  useEffect(() => {
    loadCourses().then(({ courses: c }) => setCourses(c));
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setMode('reset');
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // resend countdown for the reset link
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  // move screen readers and the view to a new error
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  // already signed in: go straight on (but not while setting a new password)
  useEffect(() => {
    if (!loading && session && profile && mode !== 'reset' && !(profile.is_admin && !claimToken && !nextUrl)) finish();
  }, [loading, session, profile, mode]);

  const go = (m: Mode) => {
    setMode(m);
    setError('');
    setNotice('');
    setSentTo('');
    setF((x) => ({ ...x, password: '', confirm: '' }));
  };

  const sendReset = async () => {
    const { error: err } = await supabase!.auth.resetPasswordForEmail(f.email.trim(), {
      redirectTo: window.location.href.split('?')[0] + '?reset=1',
    });
    if (err) throw err;
    setSentTo(f.email.trim());
    setCooldown(60);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return setError('Accounts are not available right now.');
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (mode === 'signin') {
        const { error: err } = await supabase.auth.signInWithPassword({ email: f.email.trim(), password: f.password });
        if (err) throw err;
        await finish();
        return;
      }
      if (mode === 'signup') {
        if (f.full_name.trim().length < 2) throw new Error('Please enter your full name.');
        if (f.password.length < 8) throw new Error('Choose a password of at least 8 characters.');
        if (role === 'instructor' && picked.length === 0) throw new Error('Choose at least one course you want to teach.');
        if (role === 'instructor' && f.bio.trim().length < 20) throw new Error('Tell us a little about your experience (a sentence or two).');
        if (!agreed) throw new Error('Please agree to the terms to create your account.');
        const { data, error: err } = await supabase.auth.signUp({
          email: f.email.trim(),
          password: f.password,
          options: {
            emailRedirectTo: window.location.href.split('?')[0] + (claimToken ? `?claim=${claimToken}` : ''),
            data: { role, area: pageSide, full_name: f.full_name.trim(), phone: f.phone.trim(), bio: f.bio.trim(), courses: role === 'instructor' ? picked : [] },
          },
        });
        if (err) throw err;
        if (data.session) {
          await finish();
          return;
        }
        setMode('signin');
        setF((x) => ({ ...x, password: '' }));
        setNotice('Account created. We sent a confirmation link to your email: open it, then sign in here.');
        return;
      }
      if (mode === 'forgot') {
        await sendReset();
        return;
      }
      if (mode === 'reset') {
        if (f.password.length < 8) throw new Error('Choose a password of at least 8 characters.');
        if (f.password !== f.confirm) throw new Error('The two passwords do not match.');
        const { error: err } = await supabase.auth.updateUser({ password: f.password });
        if (err) throw err;
        await finish();
      }
    } catch (err) {
      setError(authError((err as Error).message));
    } finally {
      setBusy(false);
    }
  };

  // signed in as admin: choose where to go
  if (!loading && session && profile?.is_admin && !claimToken && !nextUrl && mode !== 'reset') {
    const choices = [
      ['admin.html', 'Admin dashboard', 'Registrations, instructors, courses, website content and billing.'],
      ['teach.html', 'Instructor classroom', 'Open any course as its teacher: students, assignments, grades and chat.'],
      ['learn.html', 'My courses (student view)', 'Courses registered to your own account.'],
      ['market.html', 'My marketplace', 'Hire freelancers, post jobs, or try the freelancer side.'],
      ['/estemgis/account/', 'My EstemGIS', 'Saved maps and GIS project requests.'],
      ['admin.html#estemgis', 'EstemGIS requests (admin)', 'GIS project requests and live data source status.'],
    ];
    return (
      <div className="max-w-3xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
        <p className="text-[14px] text-slate-500">Signed in as {profile.email}</p>
        <h2 className="mt-1 font-display font-bold text-[28px] text-[#071C41]">Where would you like to go?</h2>
        <ul className="mt-7 grid sm:grid-cols-2 gap-3">
          {choices.map(([href, t, d]) => (
            <li key={href}>
              <a href={href} className="group flex h-full items-start gap-3 border border-[#D6E4F3] bg-white p-5 hover:border-accent hover:bg-sky-50/40 transition-colors">
                <span className="flex-1">
                  <span className="block font-display font-semibold text-[17px] text-[#071C41]">{t}</span>
                  <span className="mt-1 block text-[14px] text-slate-600">{d}</span>
                </span>
                <ArrowRight className="w-5 h-5 mt-0.5 text-slate-300 group-hover:text-accent-ink transition-colors" />
              </a>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => signOut()} className="mt-6 text-[14px] font-semibold text-slate-500 hover:text-[#071C41] cursor-pointer">
          Sign out
        </button>
      </div>
    );
  }

  if (loading || (session && profile && mode !== 'reset')) {
    return (
      <div className="py-24 flex flex-col items-center gap-3 text-[14px] text-slate-500" role="status">
        <Loader2 className="w-6 h-6 animate-spin text-accent-ink" />
        {session ? 'Opening your account…' : 'Loading…'}
      </div>
    );
  }

  const title = {
    signin: 'Welcome back',
    signup: pageSide === 'edu' ? 'Create your free learner account' : pageSide === 'gis' ? 'Create your free EstemGIS account' : 'Create your free account',
    forgot: 'Reset your password',
    reset: 'Choose a new password',
  }[mode];
  const lead = {
    signin: 'Sign in with the email and password you used to create your account.',
    signup: 'It takes about a minute. You can add more details later.',
    forgot: 'Type the email address of your account and we will send you a link to set a new password.',
    reset: 'Use at least 8 characters. A short sentence of four or more words is easy to remember and hard to guess.',
  }[mode];
  const submitLabel = {
    signin: 'Sign in',
    signup: pageSide === 'gis' && !showAllRoles ? 'Create EstemGIS account' : { instructor: 'Apply as instructor', student: 'Create student account', freelancer: 'Create freelancer account', client: 'Create client account' }[role],
    forgot: 'Send reset link',
    reset: 'Save new password',
  }[mode];

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10 sm:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
      {/* Form */}
      <div className="lg:col-span-7 lg:order-2">
        <div className="border border-[#DCE6F2] bg-white shadow-[0_18px_50px_-30px_rgba(7,28,65,0.35)] p-6 sm:p-8">
          {(mode === 'signin' || mode === 'signup') && (
            <div role="tablist" aria-label="Sign in or create an account" className="grid grid-cols-2 gap-1 p-1 bg-[#F2F6FB]">
              {(['signin', 'signup'] as Mode[]).map((m) => (
                <button
                  key={m}
                  id={`tab-${m}`}
                  type="button"
                  role="tab"
                  aria-selected={mode === m}
                  aria-controls="account-form"
                  onClick={() => go(m)}
                  className={`py-2.5 text-[14.5px] font-semibold cursor-pointer transition-colors ${mode === m ? 'bg-white text-[#071C41] shadow-sm' : 'text-slate-500 hover:text-[#071C41]'}`}
                >
                  {m === 'signin' ? 'Sign in' : 'Create account'}
                </button>
              ))}
            </div>
          )}

          {(mode === 'forgot' || mode === 'reset') && (
            <button type="button" onClick={() => go('signin')} className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-accent-ink hover:text-[#071C41] cursor-pointer">
              <ArrowLeft className="w-4 h-4" /> Back to sign in
            </button>
          )}

          <h2 className="mt-6 font-display font-bold text-[26px] sm:text-[28px] leading-tight text-[#071C41]">{title}</h2>
          <p className="mt-1.5 text-[14.5px] text-slate-600">{lead}</p>

          {claimToken && (mode === 'signin' || mode === 'signup') && (
            <p className="mt-4 flex gap-2 bg-sky-50 border border-sky-100 p-3.5 text-[14px] text-[#0B3A6B]">
              <GraduationCap className="w-5 h-5 shrink-0 text-accent-ink" />
              Your course registration will be saved to this account.
            </p>
          )}

          {notice && (
            <p className="mt-4 flex gap-2 bg-emerald-50 border border-emerald-100 p-3.5 text-[14.5px] text-emerald-800" role="status">
              <CheckCircle2 className="w-5 h-5 shrink-0" /> {notice}
            </p>
          )}

          {mode === 'forgot' && sentTo ? (
            <div className="mt-6 bg-[#F7FAFD] border border-[#DCE6F2] p-5" role="status">
              <MailCheck className="w-8 h-8 text-accent-ink" />
              <p className="mt-3 font-semibold text-[16px] text-[#071C41]">Check your email</p>
              <p className="mt-1 text-[14.5px] text-slate-600">
                If an account exists for <b>{sentTo}</b>, a link to set a new password is on its way. It can take a few minutes; check your spam folder
                too. The link works once.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={cooldown > 0 || busy}
                  onClick={async () => {
                    setBusy(true);
                    setError('');
                    try {
                      await sendReset();
                    } catch (err) {
                      setError(authError((err as Error).message));
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="px-4 py-2.5 border border-[#D6E4F3] bg-white text-[14px] font-semibold text-[#071C41] hover:border-accent disabled:opacity-60 cursor-pointer"
                >
                  {cooldown > 0 ? `Send again in ${cooldown}s` : 'Send the link again'}
                </button>
                <button type="button" onClick={() => setSentTo('')} className="px-4 py-2.5 text-[14px] font-semibold text-accent-ink cursor-pointer">
                  Use a different email
                </button>
              </div>
              {error && (
                <p ref={errorRef} tabIndex={-1} role="alert" className="mt-3 text-[14px] text-rose-600 font-medium outline-none">
                  {error}
                </p>
              )}
            </div>
          ) : (
            <form id="account-form" role={mode === 'signin' || mode === 'signup' ? 'tabpanel' : undefined} aria-labelledby={mode === 'signin' || mode === 'signup' ? `tab-${mode}` : undefined} onSubmit={submit} className="mt-6 space-y-5">
              {mode === 'signup' && pageSide === 'gis' && !showAllRoles && (
                <p className="text-[13.5px] text-slate-600 bg-[#F2F6FB] px-3.5 py-3">
                  Your EstemGIS account is a free estemsol account. It keeps your saved maps and project requests in one place.{' '}
                  <button type="button" onClick={() => setShowAllRoles(true)} className="font-medium text-accent-ink hover:underline cursor-pointer">
                    Joining to learn, teach or freelance? Choose an account type
                  </button>
                </p>
              )}
              {mode === 'signup' && !(pageSide === 'gis' && !showAllRoles) && (
                <fieldset>
                  <legend className={label}>I am joining as</legend>
                  <div className="grid grid-cols-2 gap-2.5">
                    {roles.map((id) => {
                      const { title: t, desc, icon: Icon } = ROLE_INFO[id];
                      const on = role === id;
                      return (
                        <label
                          key={id}
                          className={`relative flex flex-col p-3.5 border-2 transition-colors cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sky-300 ${
                            on ? 'border-accent bg-sky-50/60' : 'border-[#D6E4F3] hover:border-[#9CC9F0]'
                          }`}
                        >
                          <input type="radio" name="role" value={id} checked={on} onChange={() => setRole(id)} className="sr-only" />
                          <span className="flex items-center gap-2">
                            <Icon className="w-5 h-5 text-accent-ink shrink-0" />
                            <span className="font-semibold text-[15px] text-[#071C41]">{t}</span>
                            {on && <CheckCircle2 className="ml-auto w-4 h-4 text-accent-ink" aria-hidden="true" />}
                          </span>
                          <span className="mt-1 text-[12.5px] leading-snug text-slate-500">{desc}</span>
                        </label>
                      );
                    })}
                  </div>
                  {!showAllRoles && (
                    <button type="button" onClick={() => setShowAllRoles(true)} className="mt-2 text-[13px] font-medium text-accent-ink hover:underline cursor-pointer">
                      {pageSide === 'edu' ? 'Want to hire or sell services instead?' : 'Want to learn or teach instead?'} Show all account types
                    </button>
                  )}
                </fieldset>
              )}

              {mode === 'signup' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="full_name" className={label}>Full name</label>
                    <input id="full_name" required autoComplete="name" value={f.full_name} onChange={set('full_name')} className={input} placeholder={role === 'student' ? 'As it should appear on your certificate' : 'Your full name'} />
                  </div>
                  <div>
                    <label htmlFor="phone" className={label}>
                      Phone / WhatsApp <span className="font-normal text-slate-500">(optional)</span>
                    </label>
                    <input id="phone" type="tel" autoComplete="tel" inputMode="tel" value={f.phone} onChange={set('phone')} className={input} placeholder="+265 ..." />
                  </div>
                </div>
              )}

              {mode !== 'reset' && (
                <div>
                  <label htmlFor="email" className={label}>Email address</label>
                  <EmailField id="email" value={f.email} onChange={setVal('email')} className={input} autoFocus={mode === 'forgot'} />
                </div>
              )}

              {mode !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="password" className={label}>{mode === 'reset' ? 'New password' : mode === 'signup' ? 'Create a password' : 'Password'}</label>
                    {mode === 'signin' && (
                      <button type="button" onClick={() => go('forgot')} className="mb-1.5 text-[13.5px] font-medium text-accent-ink hover:underline cursor-pointer">
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <PasswordField
                    id="password"
                    value={f.password}
                    onChange={setVal('password')}
                    className={input}
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    minLength={mode === 'signin' ? 1 : 8}
                    placeholder={mode === 'signin' ? 'Your password' : 'At least 8 characters'}
                    showStrength={mode === 'signup' || mode === 'reset'}
                    autoFocus={mode === 'reset'}
                  />
                </div>
              )}

              {mode === 'reset' && (
                <div>
                  <label htmlFor="confirm" className={label}>Type the new password again</label>
                  <input id="confirm" type="password" required autoComplete="new-password" value={f.confirm} onChange={set('confirm')} className={input} aria-invalid={!!f.confirm && f.confirm !== f.password} />
                  {f.confirm && f.confirm !== f.password && <p className="mt-1.5 text-[13px] text-rose-600">The passwords do not match yet.</p>}
                </div>
              )}

              {mode === 'signup' && role === 'instructor' && (
                <div className="space-y-5 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-4">
                  <div>
                    <p className={label}>Which courses do you want to teach?</p>
                    <CoursePicker courses={courses} value={picked} onChange={setPicked} />
                  </div>
                  <div className="flex flex-col">
                    <label htmlFor="bio" className={label}>Your experience</label>
                    <textarea id="bio" rows={4} value={f.bio} onChange={set('bio')} className={`${input} resize-none lg:flex-1 lg:min-h-0`} placeholder="Your qualifications, the tools you use and any teaching experience." />
                    <p className="mt-2 bg-amber-50 px-3 py-2 text-[13px] text-amber-800">Instructor accounts are reviewed before they open.</p>
                  </div>
                </div>
              )}

              {mode === 'signup' && <TermsCheckbox checked={agreed} onChange={setAgreed} variant={role === 'student' ? 'training' : 'project'} />}

              {error && (
                <p ref={errorRef} tabIndex={-1} role="alert" className="flex gap-2 bg-rose-50 border border-rose-100 p-3.5 text-[14px] text-rose-700 font-medium outline-none">
                  <AlertCircle className="w-5 h-5 shrink-0" /> {error}
                </p>
              )}

              <button type="submit" disabled={busy} className={primary}>
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                {submitLabel}
              </button>

              {mode === 'signin' && (
                <p className="text-center text-[14px] text-slate-600">
                  New here?{' '}
                  <button type="button" onClick={() => go('signup')} className="font-semibold text-accent-ink hover:underline cursor-pointer">
                    Create a free account
                  </button>
                </p>
              )}
              {mode === 'signup' && (
                <p className="text-center text-[14px] text-slate-600">
                  Already have an account?{' '}
                  <button type="button" onClick={() => go('signin')} className="font-semibold text-accent-ink hover:underline cursor-pointer">
                    Sign in
                  </button>
                </p>
              )}
            </form>
          )}
        </div>
        <p className="mt-4 flex items-center justify-center gap-1.5 text-[12.5px] text-slate-500">
          <Lock className="w-3.5 h-3.5" /> Your connection is encrypted. estemsol never asks for your password by phone, SMS or WhatsApp.
        </p>
      </div>

      {/* Why an account */}
      <aside className="lg:col-span-5 lg:order-1">
        <div className="tech-surface relative isolate overflow-hidden p-7 text-white">
          <div className="relative z-10">
            <h2 className="font-display font-bold text-[22px] leading-snug">
              {pageSide === 'edu' ? 'Join estemsol edu for free' : pageSide === 'market' ? 'Join estemart for free' : pageSide === 'gis' ? 'Your EstemGIS account' : 'One account for everything you do with us'}
            </h2>
            <ul className="mt-5 space-y-4 text-[14.5px] text-[#C9DAEE]">
              {(pageSide === 'edu'
                ? [
                    ['Learn step by step', 'Video lessons, notes, quizzes and assignments, opening in order as you progress. Pick up where you stopped, on your phone or computer.'],
                    ['Get feedback', 'Your instructor marks your work and answers your questions. Join live classes with reminders.'],
                    ['Earn a certificate', 'Finish the course to get a certificate anyone can check by its QR code, and add it to LinkedIn.'],
                    ['Teach with us', 'Instructors build and run their courses from the same account once approved.'],
                  ]
                : pageSide === 'gis'
                  ? [
                      ['Keep your maps', 'Save explorer views with their layers and open them again on any device.'],
                      ['Follow your projects', 'See the GIS project requests you have sent and where each one stands.'],
                      ['One estemsol account', 'The same sign-in works for estemsol edu courses and estemart, whenever you need them.'],
                    ]
                : pageSide === 'market'
                  ? [
                      ['Hire with confidence', 'Every freelancer is reviewed. You agree a clear quote before anything is paid.'],
                      ['Payment held safely', 'You pay estemsol, not the freelancer. The money is released only when you approve the work.'],
                      ['Sell your services', 'Freelancers get a reviewed profile and portfolio, and apply to jobs on the Joboard.'],
                    ]
                  : [
                      ['Students', 'All your courses, training links, assignments, grades and certificates in one place, and a chat with your instructor.'],
                      ['Instructors', 'Teach the courses you are approved for: see your students, set assignments, grade work and chat with your class.'],
                      ['Freelancers & clients', 'Sell your services with a reviewed profile and portfolio, or hire freelancers and post jobs, with payment held by estemsol until the work is approved.'],
                    ]
              ).map(([t, d]) => (
                <li key={t} className="flex gap-3">
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-[#38BDF8]" aria-hidden="true" />
                  <span>
                    <span className="block font-semibold text-white">{t}</span>
                    <span className="mt-1 block leading-[1.6]">{d}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </aside>
    </div>
  );
};

if (pageSide === 'gis') document.title = 'Sign in | EstemGIS';
mountPage(
  pageSide === 'gis' ? (
    <GisLayout page="account">
      <section className="bg-[#071C41] text-white">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10">
          <h1 className="font-display font-extrabold text-[30px] sm:text-[38px] leading-tight">Sign in to EstemGIS</h1>
          <p className="mt-2 text-[16px] text-[#C9D7E8] max-w-2xl">Sign in or create a free account to save your maps and follow your GIS project requests.</p>
        </div>
      </section>
      <AccountPage />
    </GisLayout>
  ) : (
    <Layout page="account" side={pageSide} title={pageSide === 'edu' || pageSide === 'market' ? 'Join or log in' : 'Sign in'} hideCta>
      {pageSide === 'edu' ? (
        <PageHeader compact title="Your estemsol edu account" subtitle="Create a free account to start learning, or log in to continue your courses." />
      ) : pageSide === 'market' ? (
        <PageHeader compact title="Your estemart account" subtitle="Sign in, or create a free account to hire reviewed freelancers or sell your services on estemart." />
      ) : (
        <PageHeader compact title="Your estemsol account" subtitle="Sign in, or create an account to learn, teach, hire or sell your services." />
      )}
      <AccountPage />
    </Layout>
  )
);
