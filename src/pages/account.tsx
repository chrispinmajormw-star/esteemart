import React, { useEffect, useMemo, useState } from 'react';
import { Briefcase, CheckCircle2, GraduationCap, Loader2, Presentation, Search, UserRoundCheck } from 'lucide-react';
import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { supabase } from '../lib/supabase';
import { authError, fetchProfile, homeFor, rpcError, signOut, useAccount } from '../lib/auth';
import { Course, loadCourses } from '../lib/courses';
import { COURSE_CATEGORIES } from '../data/courses';
import { TermsCheckbox } from '../site/legal';

// =====================================================================
// account.html: sign in, create a student or instructor account,
// reset a password. ?claim=<student link token> saves a registration
// to the account. ?as=instructor opens instructor sign-up.
// =====================================================================

const params = new URLSearchParams(window.location.search);
const claimToken = params.get('claim') || '';
type Role = 'student' | 'instructor' | 'freelancer' | 'client';
const startAs: Role = (['instructor', 'freelancer', 'client'] as const).find((r) => r === params.get('as')) || 'student';
// return to the page the person came from (same site only)
const nextUrl = (() => {
  const n = params.get('next') || '';
  return n && !/^[a-z]+:|^\/\//i.test(n) && !n.includes('..') ? n : '';
})();

type Mode = 'signin' | 'signup' | 'forgot' | 'reset';

// which side of estemsol the visitor came from: learners and instructors see estemsol edu,
// freelancers and clients estemsol market
const asParam = params.get('as') || '';
const pageSide: 'main' | 'edu' | 'market' =
  claimToken || asParam === 'student' || asParam === 'instructor' || params.get('side') === 'edu'
    ? 'edu'
    : asParam === 'freelancer' || asParam === 'client' || params.get('side') === 'market'
      ? 'market'
      : 'main';

const input =
  'w-full px-3.5 py-3 rounded-xl border border-[#D6E4F3] bg-white text-[15px] text-[#071C41] placeholder:text-slate-400 focus:outline-none focus:border-[#0690CF] focus:ring-2 focus:ring-sky-100';
const label = 'block text-[13.5px] font-semibold text-[#071C41] mb-1.5';
const primary =
  'w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#0690CF] text-white text-[15.5px] font-semibold hover:bg-[#057bb1] transition-colors disabled:opacity-60 cursor-pointer';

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
    <div className="rounded-xl border border-[#D6E4F3]">
      <div className="p-2.5 lg:p-2 border-b border-[#D6E4F3] relative">
        <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search courses" className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#F2F6FB] text-[14px] focus:outline-none" />
      </div>
      <div className="max-h-64 lg:max-h-32 overflow-y-auto p-2">
        {groups.map((g) => (
          <div key={g.cat} className="mb-2">
            <p className="px-2 pt-1 pb-1 text-[12px] font-semibold text-[#0690CF]">{g.cat}</p>
            {g.items.map((c) => {
              const on = value.includes(c.id);
              return (
                <label key={c.id} className={`flex items-start gap-2.5 px-2 py-1.5 rounded-lg cursor-pointer ${on ? 'bg-sky-50' : 'hover:bg-slate-50'}`}>
                  <input type="checkbox" checked={on} onChange={() => toggle(c.id)} className="mt-1 accent-[#0690CF]" />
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
const AccountPage: React.FC = () => {
  const { session, profile, loading } = useAccount();
  const [mode, setMode] = useState<Mode>(params.get('reset') ? 'reset' : claimToken || params.get('as') ? 'signup' : 'signin');
  const [role, setRole] = useState<Role>(startAs);
  const [courses, setCourses] = useState<Course[]>([]);

  const [f, setF] = useState({ full_name: '', email: '', phone: '', password: '', bio: '' });
  const [picked, setPicked] = useState<string[]>([]);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  useEffect(() => {
    loadCourses().then(({ courses: c }) => setCourses(c));
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setMode('reset');
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // already signed in: go straight on (but not while setting a new password)
  useEffect(() => {
    if (!loading && session && profile && mode !== 'reset' && !(profile.is_admin && !claimToken && !nextUrl)) finish();
  }, [loading, session, profile, mode]);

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
        const { data, error: err } = await supabase.auth.signUp({
          email: f.email.trim(),
          password: f.password,
          options: {
            emailRedirectTo: window.location.href.split('?')[0] + (claimToken ? `?claim=${claimToken}` : ''),
            data: { role, full_name: f.full_name.trim(), phone: f.phone.trim(), bio: f.bio.trim(), courses: role === 'instructor' ? picked : [] },
          },
        });
        if (err) throw err;
        if (data.session) {
          await finish();
          return;
        }
        setNotice('Account created. We sent a confirmation link to your email: open it, then sign in here.');
        setMode('signin');
        return;
      }
      if (mode === 'forgot') {
        const { error: err } = await supabase.auth.resetPasswordForEmail(f.email.trim(), {
          redirectTo: window.location.href.split('?')[0] + '?reset=1',
        });
        if (err) throw err;
        setNotice('If an account exists for that email, we sent a link to set a new password.');
        return;
      }
      if (mode === 'reset') {
        if (f.password.length < 8) throw new Error('Choose a password of at least 8 characters.');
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
    ];
    return (
      <div className="max-w-3xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
        <p className="text-[14px] text-slate-500">Signed in as {profile.email}</p>
        <h2 className="mt-1 font-display font-bold text-[28px] text-[#071C41]">Where would you like to go?</h2>
        <ul className="mt-7 space-y-3">
          {choices.map(([href, t, d]) => (
            <li key={href}>
              <a href={href} className="block rounded-2xl border border-[#D6E4F3] bg-white p-5 hover:border-[#0690CF] hover:bg-sky-50/40 transition-colors">
                <p className="font-display font-semibold text-[17px] text-[#071C41]">{t}</p>
                <p className="mt-1 text-[14px] text-slate-600">{d}</p>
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
      <div className="py-24 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#0690CF]" />
      </div>
    );
  }

  const title = { signin: 'Sign in', signup: 'Create your account', forgot: 'Reset your password', reset: 'Set a new password' }[mode];

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
      {/* Why an account */}
      <aside className="lg:col-span-5 order-2 lg:order-1">
        <div className="rounded-3xl tech-surface relative isolate overflow-hidden p-7 text-white">
          <div className="relative z-10">
            <h2 className="font-display font-bold text-[22px] leading-snug">
              {pageSide === 'edu'
                ? 'Join estemsol edu for free'
                : pageSide === 'market'
                  ? 'Join estemart for free'
                  : 'One account for everything you do with us'}
            </h2>
            <ul className="mt-5 space-y-4 text-[14.5px] text-[#C9DAEE]">
              {(pageSide === 'edu'
                ? [
                    ['Learn step by step', 'Video lessons, notes, quizzes and assignments, opening in order as you progress. Pick up where you stopped, on your phone or computer.'],
                    ['Get feedback', 'Your instructor marks your work and answers your questions. Join live classes with reminders.'],
                    ['Earn a certificate', 'Finish the course to get a certificate anyone can check by its QR code, and add it to LinkedIn.'],
                    ['Teach with us', 'Instructors build and run their courses from the same account once approved.'],
                  ]
                : [
                    ['Students', 'All your courses, training links, assignments, grades and certificates in one place, and a chat with your instructor.'],
                    ['Instructors', 'Teach the courses you are approved for: see your students, set assignments, grade work and chat with your class.'],
                    ['Freelancers & clients', 'Sell your services with a reviewed profile and portfolio, or hire freelancers and post jobs, with payment held by estemsol until the work is approved.'],
                  ]
              ).map(([t, d]) => (
                <li key={t}>
                  <p className="font-semibold text-white">{t}</p>
                  <p className="mt-1 leading-[1.6]">{d}</p>
                </li>
              ))}
            </ul>
            {claimToken && (
              <p className="mt-6 rounded-xl bg-white/10 p-4 text-[14px] text-white">
                After you sign in or create your account, your course registration will be saved to it.
              </p>
            )}
          </div>
        </div>
      </aside>

      {/* Form */}
      <div className="lg:col-span-7 order-1 lg:order-2">
        {(mode === 'signin' || mode === 'signup') && (
          <div role="tablist" className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F2F6FB] max-w-sm">
            {(['signin', 'signup'] as Mode[]).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => {
                  setMode(m);
                  setError('');
                }}
                className={`py-2.5 rounded-lg text-[14px] font-semibold cursor-pointer ${mode === m ? 'bg-white text-[#071C41] shadow-sm' : 'text-slate-500'}`}
              >
                {m === 'signin' ? 'Sign in' : 'Create account'}
              </button>
            ))}
          </div>
        )}

        <h2 className="mt-7 lg:mt-5 font-display font-bold text-[28px] lg:text-[24px] text-[#071C41]">{title}</h2>

        {notice && (
          <p className="mt-4 flex gap-2 rounded-xl bg-emerald-50 p-4 text-[14.5px] text-emerald-800">
            <CheckCircle2 className="w-5 h-5 shrink-0" /> {notice}
          </p>
        )}

        <form onSubmit={submit} className="mt-6 lg:mt-4 space-y-5 lg:space-y-3 form-compact">
          {mode === 'signup' && (
            <div>
              <p className={label}>I am joining as</p>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-2">
                {(
                  [
                    ['client', 'Client', 'I want to hire freelancers', Briefcase],
                    ['freelancer', 'Freelancer', 'I want to sell my services', UserRoundCheck],
                    ['student', 'Student', 'I want to take courses', GraduationCap],
                    ['instructor', 'Instructor', 'I want to teach a course', Presentation],
                  ] as const
                ).map(([id, t, d, Icon]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={role === id}
                    onClick={() => setRole(id)}
                    title={d}
                    className={`text-left p-4 lg:px-3 lg:py-2.5 rounded-xl border-2 transition-colors cursor-pointer ${
                      role === id ? 'border-[#0690CF] bg-sky-50/60' : 'border-[#D6E4F3] hover:border-[#9CC9F0]'
                    }`}
                  >
                    <span className="lg:flex lg:items-center lg:gap-2">
                      <Icon className="w-5 h-5 text-[#0690CF] shrink-0" />
                      <span className="block mt-2 lg:mt-0 font-semibold text-[15px] lg:text-[14px] text-[#071C41]">{t}</span>
                    </span>
                    <p className="text-[13px] text-slate-500 lg:hidden">{d}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {mode === 'signup' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 lg:gap-4">
              <div>
                <label htmlFor="full_name" className={label}>Full name</label>
                <input id="full_name" required autoComplete="name" value={f.full_name} onChange={set('full_name')} className={input} placeholder="As on your certificate" />
              </div>
              <div>
                <label htmlFor="phone" className={label}>Phone / WhatsApp</label>
                <input id="phone" type="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} className={input} placeholder="+265 ..." />
              </div>
            </div>
          )}

          <div className={mode === 'signup' ? 'grid grid-cols-1 lg:grid-cols-2 gap-5 lg:gap-4' : 'space-y-5 lg:space-y-3.5'}>
          {mode !== 'reset' && (
            <div>
              <label htmlFor="email" className={label}>Email address</label>
              <input id="email" type="email" required autoComplete="email" value={f.email} onChange={set('email')} className={input} placeholder="you@example.com" />
            </div>
          )}

          {mode !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="password" className={label}>{mode === 'reset' ? 'New password' : 'Password'}</label>
                {mode === 'signin' && (
                  <button type="button" onClick={() => { setMode('forgot'); setError(''); }} className="text-[13px] font-medium text-[#0690CF] hover:underline cursor-pointer">
                    Forgot password?
                  </button>
                )}
              </div>
              <input
                id="password"
                type="password"
                required
                minLength={mode === 'signin' ? 1 : 8}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                value={f.password}
                onChange={set('password')}
                className={input}
                placeholder={mode === 'signin' ? '' : 'At least 8 characters'}
              />
            </div>
          )}
          </div>

          {mode === 'signup' && role === 'instructor' && (
            <div className="space-y-5 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-4">
              <div>
                <p className={label}>Which courses do you want to teach?</p>
                <CoursePicker courses={courses} value={picked} onChange={setPicked} />
              </div>
              {/* desktop: beside the course list, same height */}
              <div className="flex flex-col">
                <label htmlFor="bio" className={label}>Your experience</label>
                <textarea id="bio" rows={4} value={f.bio} onChange={set('bio')} className={`${input} resize-none lg:flex-1 lg:min-h-0`} placeholder="Your qualifications, the tools you use and any teaching experience." />
                <p className="mt-3 lg:mt-2 rounded-xl bg-amber-50 p-4 lg:px-3 lg:py-2 text-[13.5px] lg:text-[12.5px] text-amber-800">
                  Instructor accounts are reviewed before they open.
                </p>
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="text-[14px] text-rose-600 font-medium">
              {error}
            </p>
          )}

          <div className={mode === 'signup' ? 'space-y-5 lg:space-y-0 lg:flex lg:items-center lg:gap-3' : ''}>
            {mode === 'signup' && (
              <div className="lg:flex-1 lg:min-w-0">
                <TermsCheckbox checked={agreed} onChange={setAgreed} variant={role === 'student' ? 'training' : 'project'} />
              </div>
            )}
            <button type="submit" disabled={busy} className={`${primary} ${mode === 'signup' ? 'lg:w-auto lg:shrink-0 lg:px-5' : ''}`}>
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {{ signin: 'Sign in', signup: { instructor: 'Apply as instructor', student: 'Create student account', freelancer: 'Create freelancer account', client: 'Create client account' }[role], forgot: 'Send reset link', reset: 'Save new password' }[mode]}
          </button>
          </div>

          {mode === 'forgot' && (
            <button type="button" onClick={() => setMode('signin')} className="w-full text-[14px] font-medium text-[#0690CF] cursor-pointer">
              Back to sign in
            </button>
          )}
        </form>
      </div>
    </div>
  );
};

mountPage(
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
);
