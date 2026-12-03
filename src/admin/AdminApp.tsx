import React, { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  BriefcaseBusiness,
  ExternalLink,
  Facebook,
  HelpCircle,
  Inbox,
  Loader2,
  LogOut,
  Megaphone,
  Settings,
  Tag,
} from 'lucide-react';
import { supabase, supabaseConfigured } from '../lib/supabase';
import { PROJECT_CATEGORIES } from '../lib/content';
import { CollectionEditor, Row } from './CollectionEditor';
import { SettingsEditor } from './SettingsEditor';
import { InquiriesPanel } from './InquiriesPanel';
import { postToFacebook } from './facebook';
import { btnGhost, btnPrimary, Field, inputCls, Notice } from './ui';

type Tab = 'settings' | 'portfolio' | 'posts' | 'pricing' | 'faqs' | 'inquiries';

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: 'portfolio', label: 'Portfolio', icon: BriefcaseBusiness },
  { id: 'posts', label: 'Updates & Facebook', icon: Megaphone },
  { id: 'inquiries', label: 'Inquiries', icon: Inbox },
  { id: 'pricing', label: 'Packages', icon: Tag },
  { id: 'faqs', label: 'FAQs', icon: HelpCircle },
  { id: 'settings', label: 'Site Settings', icon: Settings },
];

const siteUrl = () => window.location.href.replace(/admin\.html.*$/, '');

// ---------------------------------------------------------------------
// Login screen
// ---------------------------------------------------------------------
const Login: React.FC<{ recovery: boolean; onRecovered: () => void }> = ({ recovery, onRecovered }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    if (recovery) {
      const { error } = await supabase!.auth.updateUser({ password });
      setBusy(false);
      if (error) setMsg({ kind: 'error', text: error.message });
      else onRecovered();
      return;
    }
    const { error } = await supabase!.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setMsg({ kind: 'error', text: error.message });
  };

  const forgot = async () => {
    if (!email) {
      setMsg({ kind: 'error', text: 'Type your email first, then click “Forgot password”.' });
      return;
    }
    const { error } = await supabase!.auth.resetPasswordForEmail(email, { redirectTo: window.location.href.split('#')[0] });
    setMsg(error ? { kind: 'error', text: error.message } : { kind: 'ok', text: 'Check your email for a reset link.' });
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-sky-100 via-white to-sky-50">
      <form onSubmit={login} className="w-full max-w-sm bg-white rounded-3xl shadow-float border border-sky-100 p-7 space-y-4">
        <div>
          <div className="w-11 h-11 rounded-xl bg-[#1E88E5] text-white flex items-center justify-center font-display font-extrabold">
            E
          </div>
          <h1 className="mt-3 font-display font-extrabold text-2xl">{recovery ? 'Set a new password' : 'Esteemart Dashboard'}</h1>
          <p className="text-sm text-slate-500">{recovery ? 'Choose a new password.' : 'Sign in to manage your website.'}</p>
        </div>
        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
        {!recovery && (
          <Field label="Email">
            <input className={inputCls} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
        )}
        <Field label={recovery ? 'New password' : 'Password'}>
          <input
            className={inputCls}
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <button type="submit" className={btnPrimary + ' w-full'} disabled={busy}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          {recovery ? 'Save password' : 'Sign in'}
        </button>
        {!recovery && (
          <button type="button" onClick={forgot} className="w-full text-xs text-slate-500 hover:text-[#1E88E5] cursor-pointer">
            Forgot password?
          </button>
        )}
      </form>
    </div>
  );
};

// ---------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------
export const AdminApp: React.FC = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [recovery, setRecovery] = useState(false);
  const [tab, setTab] = useState<Tab>('portfolio');
  const [newInquiries, setNewInquiries] = useState(0);
  const [alsoFacebook, setAlsoFacebook] = useState(true);
  const [fbMsg, setFbMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [fbBusy, setFbBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      setSession(s);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!supabase || !session) {
      setIsAdmin(null);
      return;
    }
    supabase
      .from('admins')
      .select('user_id')
      .eq('user_id', session.user.id)
      .maybeSingle()
      .then(({ data }) => setIsAdmin(Boolean(data)));
  }, [session]);

  // Count new inquiries for the badge
  useEffect(() => {
    if (!supabase || !isAdmin) return;
    supabase
      .from('inquiries')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'new')
      .then(({ count }) => setNewInquiries(count ?? 0));
  }, [isAdmin]);

  const sendToFacebook = useCallback(async (r: Row, reload?: () => void) => {
    setFbBusy(r.id);
    setFbMsg(null);
    try {
      await postToFacebook(r.id);
      setFbMsg({ kind: 'ok', text: 'Posted to your Facebook Page ✔' });
      reload?.();
    } catch (e) {
      setFbMsg({ kind: 'error', text: `Facebook: ${(e as Error).message}` });
    } finally {
      setFbBusy(null);
    }
  }, []);

  if (!supabaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md">
          <Notice kind="error">
            Supabase is not connected yet. Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to the{' '}
            <code>.env</code> file, then rebuild. See SETUP-DASHBOARD.md.
          </Notice>
        </div>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#1E88E5]" />
      </div>
    );
  }

  if (!session || recovery) {
    return <Login recovery={recovery} onRecovered={() => setRecovery(false)} />;
  }

  if (isAdmin === null) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#1E88E5]" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-lg bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <h1 className="font-display font-extrabold text-xl">Almost there</h1>
          <p className="text-sm text-slate-600">
            You are signed in as <b>{session.user.email}</b>, but this account is not an admin yet. Run this once in Supabase → SQL
            Editor:
          </p>
          <pre className="text-xs bg-slate-900 text-sky-200 rounded-lg p-3 overflow-x-auto">
            {`insert into public.admins (user_id, email)\nvalues ('${session.user.id}', '${session.user.email}');`}
          </pre>
          <div className="flex gap-2">
            <button type="button" className={btnPrimary} onClick={() => window.location.reload()}>
              I did it — reload
            </button>
            <button type="button" className={btnGhost} onClick={() => supabase!.auth.signOut()}>
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="md:w-60 md:min-h-screen bg-[#0B1220] text-slate-300 flex md:flex-col">
        <div className="hidden md:flex items-center gap-2.5 px-5 py-5 text-white">
          <span className="w-8 h-8 rounded-lg bg-[#1E88E5] flex items-center justify-center font-display font-extrabold text-sm">
            E
          </span>
          <span className="font-display font-bold">Dashboard</span>
        </div>
        <nav className="flex md:flex-col overflow-x-auto md:overflow-visible px-2 md:px-3 py-2 gap-1 flex-1">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap cursor-pointer ${
                  tab === t.id ? 'bg-[#1E88E5] text-white' : 'hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
                {t.id === 'inquiries' && newInquiries > 0 && (
                  <span className="ml-auto px-1.5 rounded-full bg-red-500 text-white text-[10px] font-bold">{newInquiries}</span>
                )}
              </button>
            );
          })}
        </nav>
        <div className="hidden md:flex flex-col gap-1 px-3 py-4 border-t border-white/10 text-sm">
          <a href={siteUrl()} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/10">
            <ExternalLink className="w-4 h-4" /> View website
          </a>
          <button
            type="button"
            onClick={() => supabase!.auth.signOut()}
            className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/10 cursor-pointer text-left"
          >
            <LogOut className="w-4 h-4" /> Sign out
          </button>
          <span className="px-3 pt-2 text-[11px] text-slate-500 truncate">{session.user.email}</span>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 p-4 sm:p-8 max-w-5xl">
        <div className="md:hidden flex justify-end gap-2 mb-4">
          <a href={siteUrl()} target="_blank" rel="noopener noreferrer" className={btnGhost}>
            <ExternalLink className="w-4 h-4" /> Website
          </a>
          <button type="button" className={btnGhost} onClick={() => supabase!.auth.signOut()}>
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        {tab === 'settings' && <SettingsEditor />}

        {tab === 'portfolio' && (
          <CollectionEditor
            table="projects"
            title="Portfolio"
            description="Your real work. Mark up to 3 as “Featured” to show them in the phone preview at the top of the website."
            imageFolder="projects"
            blank={{
              title: '',
              client: '',
              category: PROJECT_CATEGORIES[0],
              year: String(new Date().getFullYear()),
              tagline: '',
              description: '',
              deliverables: [],
              palette: [],
              metric_label: '',
              metric_value: '',
              image_url: '',
              gallery: [],
              featured: false,
              published: true,
            }}
            fields={[
              { key: 'title', label: 'Project title', type: 'text', required: true },
              { key: 'client', label: 'Client name', type: 'text' },
              { key: 'category', label: 'Category', type: 'select', options: PROJECT_CATEGORIES },
              { key: 'year', label: 'Year', type: 'text' },
              { key: 'image_url', label: 'Main picture', type: 'image' },
              { key: 'gallery', label: 'More pictures (optional)', type: 'gallery' },
              { key: 'tagline', label: 'Short line (shown on the card)', type: 'text', wide: true },
              { key: 'description', label: 'Full description', type: 'textarea' },
              { key: 'deliverables', label: 'What was delivered', type: 'lines' },
              { key: 'palette', label: 'Brand colours (optional)', type: 'colors' },
              { key: 'metric_value', label: 'Result number (optional)', type: 'text', hint: 'e.g. +40%' },
              { key: 'metric_label', label: 'Result label (optional)', type: 'text', hint: 'e.g. More sales' },
              { key: 'featured', label: 'Featured', type: 'bool', hint: 'Show at the top of the website' },
              { key: 'published', label: 'Visible', type: 'bool', hint: 'Show on the website' },
            ]}
            rowTitle={(r) => r.title}
            rowSubtitle={(r) => [r.client, r.category, r.year].filter(Boolean).join(' • ')}
            rowImage={(r) => r.image_url}
          />
        )}

        {tab === 'posts' && (
          <div className="space-y-4">
            {fbMsg && <Notice kind={fbMsg.kind}>{fbMsg.text}</Notice>}
            <CollectionEditor
              table="posts"
              title="Updates & Facebook"
              description="Write an update once — it appears in the “Latest Updates” section of your website and can be posted to your Facebook Page at the same time."
              imageFolder="posts"
              orderByCreated
              blank={{ title: '', body: '', image_url: '', link_url: '', published: true }}
              fields={[
                { key: 'title', label: 'Title (website only, optional)', type: 'text', wide: true },
                { key: 'body', label: 'Message', type: 'textarea', required: true },
                { key: 'image_url', label: 'Picture (optional)', type: 'image' },
                { key: 'link_url', label: 'Link (optional)', type: 'url', wide: true },
                { key: 'published', label: 'Visible', type: 'bool', hint: 'Show on the website' },
              ]}
              rowTitle={(r) => r.title || r.body?.slice(0, 60)}
              rowSubtitle={(r) => new Date(r.created_at).toLocaleString()}
              rowImage={(r) => r.image_url}
              formExtra={(_r, isNew) =>
                isNew ? (
                  <label className="mt-4 flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={alsoFacebook}
                      onChange={(e) => setAlsoFacebook(e.target.checked)}
                      className="w-4 h-4 accent-[#1877F2]"
                    />
                    <Facebook className="w-4 h-4 text-[#1877F2]" />
                    Also post this to my Facebook Page
                  </label>
                ) : null
              }
              afterSave={async (r, isNew) => {
                if (isNew && alsoFacebook) await sendToFacebook(r);
              }}
              rowActions={(r, reload) =>
                r.facebook_post_id ? (
                  <a
                    href={`https://www.facebook.com/${r.facebook_post_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1877F2]/10 text-[#1877F2] text-xs font-semibold"
                  >
                    <Facebook className="w-3.5 h-3.5" /> On Facebook
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled={fbBusy === r.id}
                    onClick={() => sendToFacebook(r, reload)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#1877F2]/30 text-[#1877F2] text-xs font-semibold hover:bg-[#1877F2]/10 cursor-pointer disabled:opacity-60"
                  >
                    {fbBusy === r.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Facebook className="w-3.5 h-3.5" />}
                    Post to Facebook
                  </button>
                )
              }
            />
          </div>
        )}

        {tab === 'pricing' && (
          <CollectionEditor
            table="pricing_tiers"
            title="Packages & Prices"
            imageFolder="misc"
            blank={{
              name: '',
              subtitle: '',
              project_price: '',
              retainer_price: '',
              popular: false,
              cta_label: 'Get Started',
              features: [],
              published: true,
            }}
            fields={[
              { key: 'name', label: 'Package name', type: 'text', required: true },
              { key: 'subtitle', label: 'Short description', type: 'text' },
              { key: 'project_price', label: 'One-time price', type: 'text', hint: 'e.g. MWK 150,000' },
              { key: 'retainer_price', label: 'Monthly price (optional)', type: 'text', hint: 'Leave empty if not offered' },
              { key: 'cta_label', label: 'Button text', type: 'text' },
              { key: 'features', label: 'What is included', type: 'lines' },
              { key: 'popular', label: 'Popular', type: 'bool', hint: 'Highlight this package' },
              { key: 'published', label: 'Visible', type: 'bool', hint: 'Show on the website' },
            ]}
            rowTitle={(r) => r.name}
            rowSubtitle={(r) => [r.project_price, r.retainer_price && `${r.retainer_price}/month`].filter(Boolean).join(' • ')}
          />
        )}

        {tab === 'faqs' && (
          <CollectionEditor
            table="faqs"
            title="Frequently Asked Questions"
            imageFolder="misc"
            blank={{ question: '', answer: '', published: true }}
            fields={[
              { key: 'question', label: 'Question', type: 'text', required: true, wide: true },
              { key: 'answer', label: 'Answer', type: 'textarea', required: true },
              { key: 'published', label: 'Visible', type: 'bool', hint: 'Show on the website' },
            ]}
            rowTitle={(r) => r.question}
            rowSubtitle={(r) => r.answer}
          />
        )}

        {tab === 'inquiries' && <InquiriesPanel onCount={setNewInquiries} />}
      </main>
    </div>
  );
};
