import React, { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  ArrowLeft,
  ArrowRight,
  MailCheck,
  Menu,
  X,
  UserCheck,
  ShieldCheck,
  Store,
  MessageCircle,
  Star,
  Handshake,
  BookOpen,
  BriefcaseBusiness,
  ExternalLink,
  Eye,
  Facebook,
  FileText,
  Globe,
  GraduationCap,
  HelpCircle,
  Inbox,
  FileDown,
  Shapes,
  LayoutDashboard,
  Loader2,
  LogOut,
  Megaphone,
  Settings,
  Sparkles,
  Tag,
  Map as MapIcon,
  Users2,
  UserCog,
} from 'lucide-react';
import { supabase, supabaseConfigured } from '../lib/supabase';
import { PROJECT_CATEGORIES } from '../lib/content';
import { CollectionEditor, Row } from './CollectionEditor';
import { SettingsEditor, SettingsGroup } from './SettingsEditor';
import { InquiriesPanel } from './InquiriesPanel';
import { DocumentsPanel } from './DocumentsPanel';
import { LogoStripsPanel } from './LogoStripsPanel';
import { portfolioFields, portfolioFormNote } from './portfolioForm';
import { blankPost, PortfolioBadge, postFields, preparePostEdit, syncPostToPortfolio } from './postForm';
import { ReviewsPanel } from './ReviewsPanel';
import { EnrolmentsPanel } from './EnrolmentsPanel';
import { InstructorsPanel } from './InstructorsPanel';
import { AcademyPanel } from './AcademyPanel';
import { PeoplePanel } from './PeoplePanel';
import { MarketplacePanel } from './MarketplacePanel';
import { WhatsAppPanel } from './WhatsAppPanel';
import { RatingsPanel } from './RatingsPanel';
import { PartnersPanel } from './PartnersPanel';
import { EstemGisPanel } from './EstemGisPanel';
import { CHAT_SEEN_KEY, OpsPlusPanel } from './ops/OpsPlus';
import { useOnline } from './ops/data';
import { COURSE_CATEGORIES, COURSE_LEVELS } from '../data/courses';
import { PACKAGE_SERVICES } from '../components/PricingSection';
import { postToFacebook } from './facebook';
import { btnGhost, btnPrimary, Notice } from './ui';
import { authError } from '../lib/auth';
import { EmailField, PasswordField } from '../site/authFields';
import { AccountSettings } from '../site/AccountSettings';

type Tab =
  | 'overview'
  | 'opsplus'
  | 'portfolio'
  | 'logos'
  | 'posts'
  | 'inquiries'
  | 'enrolments'
  | 'instructors'
  | 'academy'
  | 'courses'
  | 'documents'
  | 'reviews'
  | 'pricing'
  | 'faqs'
  | 'people'
  | 'marketplace'
  | 'whatsapp'
  | 'ratings'
  | 'partners'
  | 'estemgis'
  | 'settings'
  | 'account';

/** only the owner (primary system admin) sees these */
const OWNER_TABS: Tab[] = ['people', 'settings', 'instructors', 'whatsapp'];

const TABS: { id: Tab; label: string; icon: React.ElementType; hint: string }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, hint: 'Summary & quick actions' },
  { id: 'opsplus', label: 'Operations Plus', icon: Users2, hint: 'The admin team workspace: tasks, goals and timeline, shared plans, key points and team chat' },
  { id: 'inquiries', label: 'Inquiries & Bookings', icon: Inbox, hint: 'Client messages & corporate training bookings' },
  { id: 'academy', label: 'Academy', icon: GraduationCap, hint: 'Analytics, payments to confirm, refunds, certificates, coupons, bundles, group enrolment, audit log' },
  { id: 'enrolments', label: 'Course Registrations', icon: GraduationCap, hint: 'Students, payments, training links & certificates' },
  { id: 'marketplace', label: 'Marketplace', icon: Store, hint: 'Freelancer approvals, job posts, requests and quotes' },
  { id: 'partners', label: 'Partnerships', icon: Handshake, hint: 'Applications from the Partner with us page' },
  { id: 'estemgis', label: 'GIS requests & data', icon: MapIcon, hint: 'EstemGIS project requests, saved maps and live data source status' },
  { id: 'ratings', label: 'Ratings & reviews', icon: Star, hint: 'Course and freelancer reviews; hide abusive ones' },
  { id: 'whatsapp', label: 'WhatsApp alerts', icon: MessageCircle, hint: 'Automatic WhatsApp messages to you, clients and freelancers (owner only)' },
  { id: 'people', label: 'People', icon: ShieldCheck, hint: 'Everyone in the system: last login, deactivate, delete, admins (owner only)' },
  { id: 'instructors', label: 'Instructors & Accounts', icon: UserCheck, hint: 'Approve instructors, assign courses, student accounts' },
  { id: 'documents', label: 'Quotes & Invoices', icon: FileText, hint: 'Quotations, invoices & receipts' },
  { id: 'reviews', label: 'Client Reviews', icon: Eye, hint: 'Watermarked previews & feedback' },
  { id: 'portfolio', label: 'Portfolio', icon: BriefcaseBusiness, hint: 'Case studies & projects' },
  { id: 'logos', label: 'Apps & Client Logos', icon: Shapes, hint: 'Scrolling logo strips' },
  { id: 'posts', label: 'Updates & Facebook', icon: Megaphone, hint: 'News & social posts' },
  { id: 'courses', label: 'Online Courses', icon: BookOpen, hint: 'Individual courses on the Training page' },
  { id: 'pricing', label: 'Packages', icon: Tag, hint: 'Consultancy pricing tiers' },
  { id: 'faqs', label: 'FAQs', icon: HelpCircle, hint: 'Common questions' },
  { id: 'settings', label: 'Site Settings', icon: Settings, hint: 'Live systems, training & copy' },
];

/** the sidebar, grouped by area of the business */
const NAV_GROUPS: { title: string; tabs: Tab[] }[] = [
  { title: '', tabs: ['overview', 'opsplus'] },
  { title: 'Clients and projects', tabs: ['inquiries', 'documents', 'reviews', 'partners'] },
  { title: 'estemsol edu', tabs: ['academy', 'enrolments', 'courses', 'instructors'] },
  { title: 'estemart', tabs: ['marketplace', 'ratings'] },
  { title: 'EstemGIS', tabs: ['estemgis'] },
  { title: 'Website content', tabs: ['portfolio', 'posts', 'logos', 'pricing', 'faqs'] },
  { title: 'System', tabs: ['people', 'whatsapp', 'settings'] },
];

const siteUrl = () => window.location.href.replace(/admin\.html.*$/, '');

interface OverviewStats {
  newInquiries: number;
  totalInquiries: number;
  projects: number;
  posts: number;
  packages: number;
  recentInquiries: { id: string; name: string; package: string; status: string; created_at: string }[];
}

// ---------------------------------------------------------------------
// Login screen
// ---------------------------------------------------------------------
const loginInput =
  'w-full px-3.5 py-3 border border-slate-200 bg-white text-[15px] text-[#0B1220] placeholder:text-slate-400 transition-all focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25';

const Login: React.FC<{ recovery: boolean; onRecovered: () => void }> = ({ recovery, onRecovered }) => {
  const [mode, setMode] = useState<'signin' | 'forgot'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      if (recovery) {
        if (password.length < 8) throw new Error('Choose a password of at least 8 characters.');
        if (password !== confirm) throw new Error('The two passwords do not match.');
        const { error } = await supabase!.auth.updateUser({ password });
        if (error) throw error;
        onRecovered();
        return;
      }
      if (mode === 'forgot') {
        const { error } = await supabase!.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.href.split('#')[0].split('?')[0] });
        if (error) throw error;
        setSent(true);
        return;
      }
      const { error } = await supabase!.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
    } catch (err) {
      setMsg({ kind: 'error', text: authError((err as Error).message) });
    } finally {
      setBusy(false);
    }
  };

  const heading = recovery ? 'Choose a new password' : mode === 'forgot' ? 'Reset your password' : 'Sign in to the admin console';
  const lead = recovery
    ? 'Use at least 8 characters. You will stay signed in afterwards.'
    : mode === 'forgot'
      ? 'Type your admin email and we will send a link to set a new password.'
      : 'For estemsol staff with admin access.';

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white">
      {/* Brand panel */}
      <section className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#071C41] text-white p-12">
        <div aria-hidden="true" className="absolute -right-32 -top-32 w-[30rem] h-[30rem] rounded-full border border-white/10" />
        <div aria-hidden="true" className="absolute -right-12 -top-12 w-[20rem] h-[20rem] rounded-full border border-white/10" />
        <div aria-hidden="true" className="absolute -left-40 bottom-[-10rem] w-[28rem] h-[28rem] rounded-full bg-accent/20 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <span className="w-11 h-11 bg-white/10 border border-white/15 p-2 flex items-center justify-center">
            <img src={`${import.meta.env.BASE_URL}images/brand/logo-mark-white.png`} alt="" className="w-full h-full object-contain" />
          </span>
          <span>
            <span className="block font-display font-bold text-[17px] leading-tight">estemsol</span>
            <span className="block text-[12.5px] text-slate-300">Admin console</span>
          </span>
        </div>
        <div className="relative max-w-md">
          <h2 className="font-display font-bold text-[34px] leading-[1.15]">Run the consultancy, the academy and estemart from one place.</h2>
          <ul className="mt-8 space-y-4 text-[15px] text-slate-200">
            {[
              [Inbox, 'Inquiries, bookings, quotes and invoices'],
              [GraduationCap, 'Courses, registrations, payments and certificates'],
              [Store, 'Freelancer approvals, jobs and protected payments'],
              [Globe, 'Website content, portfolio and updates'],
            ].map(([Icon, t]) => {
              const I = Icon as React.ElementType;
              return (
                <li key={t as string} className="flex items-center gap-3">
                  <span className="w-9 h-9 bg-white/10 flex items-center justify-center shrink-0">
                    <I className="w-[18px] h-[18px] text-[#7DD3FC]" />
                  </span>
                  {t as string}
                </li>
              );
            })}
          </ul>
        </div>
        <p className="relative flex items-center gap-2 text-[13px] text-slate-400">
          <ShieldCheck className="w-4 h-4" /> Every action here is checked by the database and recorded in the audit log.
        </p>
      </section>

      {/* Form */}
      <section className="flex flex-col justify-center px-5 py-10 sm:px-12 bg-slate-50 lg:bg-white">
        <div className="w-full max-w-md mx-auto">
          <div className="flex items-center gap-3 lg:hidden mb-8">
            <span className="w-11 h-11 bg-[#071C41] p-2 flex items-center justify-center">
              <img src={`${import.meta.env.BASE_URL}images/brand/logo-mark-white.png`} alt="" className="w-full h-full object-contain" />
            </span>
            <span>
              <span className="block font-display font-bold text-[17px] leading-tight text-[#071C41]">estemsol</span>
              <span className="block text-[12.5px] text-slate-500">Admin console</span>
            </span>
          </div>

          <div className="bg-white border border-slate-200 lg:border-0 shadow-sm lg:shadow-none p-6 sm:p-8 lg:p-0">
            {mode === 'forgot' && !recovery && (
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setSent(false);
                  setMsg(null);
                }}
                className="mb-5 inline-flex items-center gap-1.5 text-[14px] font-semibold text-accent-ink hover:text-[#071C41] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> Back to sign in
              </button>
            )}
            <h1 className="font-display font-extrabold text-[26px] leading-tight text-[#071C41]">{heading}</h1>
            <p className="mt-1.5 text-[14.5px] text-slate-500">{lead}</p>

            {mode === 'forgot' && sent ? (
              <div className="mt-6 bg-sky-50 border border-sky-100 p-5" role="status">
                <MailCheck className="w-8 h-8 text-accent-ink" />
                <p className="mt-3 font-semibold text-[#071C41]">Check your email</p>
                <p className="mt-1 text-[14px] text-slate-600">
                  If <b>{email.trim()}</b> belongs to an account, a reset link is on its way. Open it on this device to set a new password.
                </p>
              </div>
            ) : (
              <form onSubmit={submit} className="mt-7 space-y-5">
                {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
                {!recovery && (
                  <div>
                    <label htmlFor="admin-email" className="block text-[13.5px] font-semibold text-slate-700 mb-1.5">
                      Email address
                    </label>
                    <EmailField id="admin-email" value={email} onChange={setEmail} className={loginInput} placeholder="you@estemsol.cc.cd" autoFocus />
                  </div>
                )}
                {(recovery || mode === 'signin') && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="admin-password" className="block text-[13.5px] font-semibold text-slate-700">
                        {recovery ? 'New password' : 'Password'}
                      </label>
                      {!recovery && (
                        <button
                          type="button"
                          onClick={() => {
                            setMode('forgot');
                            setMsg(null);
                          }}
                          className="text-[13.5px] font-medium text-accent-ink hover:underline cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <PasswordField
                      id="admin-password"
                      value={password}
                      onChange={setPassword}
                      className={loginInput}
                      autoComplete={recovery ? 'new-password' : 'current-password'}
                      minLength={recovery ? 8 : 1}
                      placeholder={recovery ? 'At least 8 characters' : 'Your password'}
                      showStrength={recovery}
                      autoFocus={recovery}
                    />
                  </div>
                )}
                {recovery && (
                  <div>
                    <label htmlFor="admin-confirm" className="block text-[13.5px] font-semibold text-slate-700 mb-1.5">
                      Type it again
                    </label>
                    <input id="admin-confirm" type="password" required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={loginInput} />
                  </div>
                )}
                <button type="submit" className={btnPrimary + ' w-full py-3.5 text-[15px]'} disabled={busy}>
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  {recovery ? 'Save new password' : mode === 'forgot' ? 'Send reset link' : 'Sign in'}
                </button>
              </form>
            )}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 text-[13.5px] text-slate-500">
            <a href={siteUrl()} className="inline-flex items-center gap-1.5 hover:text-[#071C41]">
              <ArrowLeft className="w-4 h-4" /> Back to the website
            </a>
            <a href="account.html" className="hover:text-[#071C41]">
              Student, instructor or estemart account? Sign in here
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};

// ---------------------------------------------------------------------
// Overview Panel
// ---------------------------------------------------------------------
const OverviewPanel: React.FC<{
  stats: OverviewStats | null;
  onNavigate: (tab: Tab, settingsGroup?: SettingsGroup) => void;
}> = ({ stats, onNavigate }) => {
  const metricCards = [
    {
      label: 'New Inquiries & Bookings',
      value: stats ? stats.newInquiries : '—',
      sub: stats ? `${stats.totalInquiries} total received` : 'Loading…',
      icon: Inbox,
      accent: 'bg-sky-50 text-accent-ink',
      onClick: () => onNavigate('inquiries'),
    },
    {
      label: 'Portfolio Projects',
      value: stats ? stats.projects : '—',
      sub: 'Published case studies',
      icon: BriefcaseBusiness,
      accent: 'bg-indigo-50 text-indigo-600',
      onClick: () => onNavigate('portfolio'),
    },
    {
      label: 'Updates & News',
      value: stats ? stats.posts : '—',
      sub: 'Website & Facebook posts',
      icon: Megaphone,
      accent: 'bg-emerald-50 text-emerald-600',
      onClick: () => onNavigate('posts'),
    },
    {
      label: 'Pricing Packages',
      value: stats ? stats.packages : '—',
      sub: 'Active consultancy tiers',
      icon: Tag,
      accent: 'bg-amber-50 text-amber-600',
      onClick: () => onNavigate('pricing'),
    },
  ];

  const quickActions: { title: string; desc: string; icon: React.ElementType; tab: Tab; group?: SettingsGroup }[] = [
    {
      title: 'Manage Live Systems',
      desc: 'Add logos & live URLs for your running apps, websites & GIS portals',
      icon: Globe,
      tab: 'settings',
      group: 'systems',
    },
    {
      title: 'Edit Training Programs',
      desc: 'Update workshops, bootcamps & 1-on-1 mentorship offerings',
      icon: GraduationCap,
      tab: 'settings',
      group: 'training',
    },
    {
      title: 'Add Portfolio Project',
      desc: 'Publish new web, mobile, GIS, dashboard, or graphics work',
      icon: BriefcaseBusiness,
      tab: 'portfolio',
    },
    {
      title: 'Post Update & Facebook',
      desc: 'Share news to your website and Facebook Page in one click',
      icon: Megaphone,
      tab: 'posts',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden bg-gradient-to-r from-[#071C41] via-[#0B2D63] to-accent p-6 sm:p-8 text-white shadow-lg">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/15 backdrop-blur text-[11px] font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              estemsol Control Center
            </span>
            <h2 className="mt-3 font-display font-extrabold text-2xl sm:text-3xl tracking-tight">
              Welcome back to your Dashboard
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-white/80 max-w-xl">
              Manage your live systems, training &amp; mentorship calendar, portfolio projects, pricing, and client inquiries from one place.
            </p>
          </div>
          <a
            href={siteUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-[#0B1220] text-xs font-bold hover:bg-sky-50 transition-colors shrink-0 self-start sm:self-auto"
          >
            Open Live Website
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metricCards.map((m) => {
          const Icon = m.icon;
          return (
            <button
              key={m.label}
              type="button"
              onClick={m.onClick}
              className="text-left bg-white border border-slate-200/80 p-5 shadow-xs hover:shadow-md hover:border-accent/50 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className={`w-10 h-10 flex items-center justify-center ${m.accent}`}>
                  <Icon className="w-5 h-5" />
                </span>
                <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-accent-ink group-hover:translate-x-0.5 transition-all" />
              </div>
              <p className="mt-4 font-display font-extrabold text-3xl text-[#0B1220]">{m.value}</p>
              <p className="mt-1 text-xs font-semibold text-slate-700">{m.label}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">{m.sub}</p>
            </button>
          );
        })}
      </div>

      {/* Quick Actions + Recent Inquiries */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200/80 p-6 shadow-xs">
          <h3 className="font-display font-bold text-base text-[#0B1220]">Quick Actions</h3>
          <p className="text-xs text-slate-500 mt-0.5">Jump straight to common updates.</p>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {quickActions.map((qa) => {
              const Icon = qa.icon;
              return (
                <button
                  key={qa.title}
                  type="button"
                  onClick={() => onNavigate(qa.tab, qa.group)}
                  className="text-left border border-slate-200/80 p-4 hover:border-accent hover:bg-sky-50/40 transition-all cursor-pointer group"
                >
                  <div className="w-9 h-9 bg-accent-soft text-accent-ink flex items-center justify-center group-hover:bg-accent group-hover:text-on-accent transition-colors">
                    <Icon className="w-4 h-4" />
                  </div>
                  <p className="mt-3 font-display font-bold text-sm text-[#0B1220]">{qa.title}</p>
                  <p className="mt-1 text-[11px] text-slate-500 leading-relaxed">{qa.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200/80 p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-[#0B1220]">Recent Inquiries &amp; Bookings</h3>
              <button
                type="button"
                onClick={() => onNavigate('inquiries')}
                className="text-xs font-semibold text-accent-ink hover:underline cursor-pointer"
              >
                View all
              </button>
            </div>
            <div className="mt-4 space-y-2.5">
              {!stats && <p className="text-xs text-slate-400">Loading recent activity…</p>}
              {stats && stats.recentInquiries.length === 0 && (
                <p className="text-xs text-slate-400 py-6 text-center bg-slate-50">
                  No inquiries or bookings yet.
                </p>
              )}
              {stats?.recentInquiries.map((inq) => (
                <button
                  key={inq.id}
                  type="button"
                  onClick={() => onNavigate('inquiries')}
                  className="w-full text-left p-3 border border-slate-100 hover:border-sky-200 hover:bg-sky-50/30 transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-xs text-[#0B1220] truncate">{inq.name}</span>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-bold ${
                        inq.status === 'new'
                          ? 'bg-sky-100 text-accent-ink'
                          : inq.status === 'done'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {inq.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-accent-ink font-medium truncate mt-0.5">
                    {inq.package || 'General Inquiry'}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {new Date(inq.created_at).toLocaleDateString()}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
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
  // why there is no access: not on the admins list, or on it but switched off
  const [noAccessWhy, setNoAccessWhy] = useState<'missing' | 'off'>('missing');
  const [sqlCopied, setSqlCopied] = useState(false);
  const [adminRole, setAdminRole] = useState<'owner' | 'admin'>('admin');
  const isOwner = adminRole === 'owner';
  const [recovery, setRecovery] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [tab, setTab] = useState<Tab>(() => (TABS.some((t) => t.id === window.location.hash.slice(1)) ? (window.location.hash.slice(1) as Tab) : 'overview'));
  const [settingsGroup, setSettingsGroup] = useState<SettingsGroup>('general');
  const [openDocId, setOpenDocId] = useState<string | null>(null);
  const [openReviewId, setOpenReviewId] = useState<string | null>(null);
  const [newInquiries, setNewInquiries] = useState(0);
  const [newEnrolments, setNewEnrolments] = useState(0);
  const [pendingInstructors, setPendingInstructors] = useState(0);
  const [pendingFreelancers, setPendingFreelancers] = useState(0);
  const [newPartners, setNewPartners] = useState(0);
  const [newGis, setNewGis] = useState(0);
  const [opsUnread, setOpsUnread] = useState(0);
  // admins with the dashboard open (shown in Operations Plus)
  const opsOnline = useOnline(session?.user.id ?? null, !!isAdmin);
  const [overviewStats, setOverviewStats] = useState<OverviewStats | null>(null);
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
    (async () => {
      const { data } = await supabase.from('admins').select('user_id').eq('user_id', session.user.id).maybeSingle();
      if (!data) {
        setNoAccessWhy('missing');
        return setIsAdmin(false);
      }
      // owner or secondary admin (before admin-roles.sql is run, every admin counts as owner)
      const { data: role, error } = await supabase.rpc('my_admin_role');
      if (error) {
        setAdminRole('owner');
        return setIsAdmin(true);
      }
      setAdminRole(role === 'owner' ? 'owner' : 'admin');
      if (role !== 'owner' && role !== 'admin') setNoAccessWhy('off');
      setIsAdmin(role === 'owner' || role === 'admin');
    })();
  }, [session]);

  // phone menu: close with Escape, and stop the page behind it scrolling
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [menuOpen]);

  // Operations Plus: unread team-chat messages, for the sidebar badge
  useEffect(() => {
    if (!supabase || !isAdmin || !session || tab === 'opsplus') return;
    const me = session.user.id;
    const check = async () => {
      let seen = '';
      try {
        seen = localStorage.getItem(CHAT_SEEN_KEY(me)) || '';
      } catch {
        /* private mode */
      }
      let q = supabase!.from('ops_messages').select('id', { count: 'exact', head: true }).eq('ref_type', '').neq('author_id', me);
      if (seen) q = q.gt('created_at', seen);
      const { count, error } = await q;
      setOpsUnread(error ? 0 : count || 0);
    };
    check();
    const t = window.setInterval(check, 60_000);
    return () => window.clearInterval(t);
  }, [isAdmin, session, tab]);

  // a secondary admin never lands on an owner-only tab
  useEffect(() => {
    if (isAdmin && !isOwner && OWNER_TABS.includes(tab)) setTab('overview');
  }, [isAdmin, isOwner, tab]);

  const loadOverview = useCallback(async () => {
    if (!supabase || !isAdmin) return;
    const [newInq, allInq, proj, posts, pkgs, recent] = await Promise.all([
      supabase.from('inquiries').select('id', { count: 'exact', head: true }).eq('status', 'new'),
      supabase.from('inquiries').select('id', { count: 'exact', head: true }),
      supabase.from('projects').select('id', { count: 'exact', head: true }),
      supabase.from('posts').select('id', { count: 'exact', head: true }),
      supabase.from('pricing_tiers').select('id', { count: 'exact', head: true }),
      supabase
        .from('inquiries')
        .select('id, name, package, status, created_at')
        .order('created_at', { ascending: false })
        .limit(4),
    ]);
    const newCount = newInq.count ?? 0;
    setNewInquiries(newCount);
    // new course registrations + students ready for a certificate
    // (tables may not exist until the training SQL files are run)
    Promise.all([
      supabase.from('enrollments').select('id', { count: 'exact', head: true }).eq('status', 'registered'),
      supabase
        .from('enrollments')
        .select('id', { count: 'exact', head: true })
        .eq('instructor_completed', true)
        .is('certificate_no', null),
    ]).then(([a, b]) => setNewEnrolments((a.count ?? 0) + (b.error ? 0 : b.count ?? 0)));
    supabase
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'instructor')
      .eq('instructor_status', 'pending')
      .then(({ count }) => setPendingInstructors(count ?? 0));
    supabase
      .from('freelancers')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending')
      .then(async ({ count, error }) => {
        if (error) return;
        // plus projects waiting on estemsol: a reported payment or a reported problem
        const { count: projects } = await supabase!
          .from('hire_requests')
          .select('id', { count: 'exact', head: true })
          .in('stage', ['awaiting_payment', 'in_progress'])
          .or('issue.not.is.null,and(stage.eq.awaiting_payment,payment_report.not.is.null)');
        setPendingFreelancers((count ?? 0) + (projects ?? 0));
      });
    supabase
      .from('partner_applications')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'new')
      .then(({ count, error }) => !error && setNewPartners(count ?? 0));
    supabase
      .from('gis_inquiries')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'new')
      .then(({ count, error }) => !error && setNewGis(count ?? 0));
    setOverviewStats({
      newInquiries: newCount,
      totalInquiries: allInq.count ?? 0,
      projects: proj.count ?? 0,
      posts: posts.count ?? 0,
      packages: pkgs.count ?? 0,
      recentInquiries: recent.data ?? [],
    });
  }, [isAdmin]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const navigate = (nextTab: Tab, group?: SettingsGroup) => {
    if (group) setSettingsGroup(group);
    if (nextTab === 'documents') setOpenDocId(null);
    if (nextTab === 'reviews') setOpenReviewId(null);
    setTab(nextTab);
    if (nextTab === 'overview') loadOverview();
  };

  /** `before` = a message to show first (e.g. "Added to your Portfolio too.") */
  const sendToFacebook = useCallback(async (r: Row, reload?: () => void, before = '') => {
    setFbBusy(r.id);
    setFbMsg(null);
    try {
      await postToFacebook(r.id);
      setFbMsg({ kind: 'ok', text: `${before ? `${before} ` : ''}Posted to your Facebook Page ✔` });
      reload?.();
    } catch (e) {
      setFbMsg({ kind: 'error', text: `${before ? `${before} ` : ''}Facebook: ${(e as Error).message}` });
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
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-6 h-6 animate-spin text-accent-ink" />
      </div>
    );
  }

  if (!session || recovery) {
    return <Login recovery={recovery} onRecovered={() => setRecovery(false)} />;
  }

  if (isAdmin === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-6 h-6 animate-spin text-accent-ink" />
      </div>
    );
  }

  if (!isAdmin) {
    const uid = session.user.id;
    const em = (session.user.email || '').replace(/'/g, "''");
    const ownerSql = `-- make this account the owner\ninsert into public.admins (user_id, email, role)\nvalues ('${uid}', '${em}', 'owner')\non conflict (user_id) do update set role = 'owner', email = excluded.email;\n\n-- switch the account back on, if it was deactivated\nupdate auth.users set banned_until = null where id = '${uid}';`;
    return (
      <div className="min-h-screen flex items-center justify-center p-5 bg-slate-50">
        <div className="w-full max-w-lg bg-white border border-slate-200 p-7 sm:p-8 shadow-sm">
          <span className="w-12 h-12 bg-amber-50 text-amber-600 flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </span>
          <h1 className="mt-4 font-display font-extrabold text-[22px] text-[#071C41]">This account has no admin access</h1>
          <p className="mt-2 text-[14.5px] text-slate-600">
            You are signed in as <b>{session.user.email}</b>. If you are a student, instructor, client or freelancer, your dashboard is on your
            account page. If you should have admin access, ask the owner to add you under People.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <a href="account.html" className={btnPrimary}>
              Go to my account <ArrowRight className="w-4 h-4" />
            </a>
            <button type="button" className={btnGhost} onClick={() => supabase!.auth.signOut()}>
              Sign in with another account
            </button>
          </div>
          <details className="mt-6 border border-slate-200 p-4 text-[13.5px] text-slate-600" open={noAccessWhy === 'off' || undefined}>
            <summary className="cursor-pointer font-semibold text-[#071C41]">Are you the owner of this website?</summary>
            <p className="mt-2">
              {noAccessWhy === 'off'
                ? 'This account is on the admins list, but it is switched off (deactivated).'
                : 'This account is not on the admins list. This happens the first time, or if the account was deleted and made again (a new account gets a new ID, and the old admin entry goes with the old account).'}{' '}
              To restore owner access, open Supabase → SQL Editor, paste this, press Run, then reload this page. It only works on this account's ID.
            </p>
            <pre className="mt-2 text-xs bg-slate-900 text-sky-200 p-3 overflow-x-auto whitespace-pre">{ownerSql}</pre>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className={btnGhost}
                onClick={() => {
                  navigator.clipboard?.writeText(ownerSql).then(() => {
                    setSqlCopied(true);
                    setTimeout(() => setSqlCopied(false), 2000);
                  });
                }}
              >
                {sqlCopied ? 'Copied' : 'Copy the SQL'}
              </button>
              <button type="button" className={btnGhost} onClick={() => window.location.reload()}>
                Reload
              </button>
            </div>
          </details>
        </div>
      </div>
    );
  }

  const activeMeta = TABS.find((t) => t.id === tab) || { id: 'account' as Tab, label: 'Account settings', icon: UserCog, hint: 'Your profile, password and look' };
  const visible = (id: Tab) => isOwner || !OWNER_TABS.includes(id);
  const badge = (id: Tab) =>
    ({ inquiries: newInquiries, enrolments: newEnrolments, instructors: pendingInstructors, marketplace: pendingFreelancers, partners: newPartners, estemgis: newGis, opsplus: opsUnread } as Partial<Record<Tab, number>>)[id] || 0;
  const navList = (
    <div className="space-y-5">
      {NAV_GROUPS.map((g) => {
        const tabs = g.tabs.filter(visible).map((id) => TABS.find((t) => t.id === id)!);
        if (!tabs.length) return null;
        return (
          <div key={g.title || 'top'}>
            {g.title && <p className="px-3.5 pb-1.5 text-[11.5px] font-semibold text-slate-400">{g.title}</p>}
            <ul className="space-y-0.5">
              {tabs.map((t) => {
                const Icon = t.icon;
                const active = tab === t.id;
                const n = badge(t.id);
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => {
                        navigate(t.id);
                        setMenuOpen(false);
                      }}
                      aria-current={active ? 'page' : undefined}
                      title={t.hint}
                      className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-[13.5px] font-medium transition-colors cursor-pointer ${
                        active ? 'bg-accent text-on-accent shadow-lg shadow-sky-500/20' : 'text-slate-300 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate text-left">{t.label}</span>
                      {n > 0 && (
                        <span className={`ml-auto px-2 py-0.5 text-[10.5px] font-bold ${active ? 'bg-white text-accent-ink' : 'bg-rose-500 text-white'}`} aria-label={`${n} waiting`}>
                          {n}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
  const waiting = NAV_GROUPS.flatMap((g) => g.tabs).filter(visible).reduce((a, id) => a + badge(id), 0);

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50">
      {/* Sidebar */}
      <aside className="hidden md:flex md:w-64 md:h-screen md:sticky md:top-0 bg-gradient-to-b from-[#071C41] via-[#0A224D] to-[#071C41] text-slate-300 flex-col shrink-0">
        <div className="hidden md:flex items-center gap-3 px-5 py-6 text-white border-b border-white/10">
          <span className="w-9 h-9 bg-white/10 border border-white/15 p-1.5 flex items-center justify-center shadow-md">
            <img
              src={`${import.meta.env.BASE_URL}images/brand/logo-mark-white.png`}
              alt="estemsol"
              className="w-full h-full object-contain"
            />
          </span>
          <div>
            <p className="font-display font-bold text-sm leading-tight">estemsol</p>
            <p className="text-[11px] text-slate-400">Admin Console</p>
          </div>
        </div>

        <nav aria-label="Admin sections" className="relative hidden md:block flex-1 overflow-y-auto px-3 py-3">
          {navList}
        </nav>

        <div className="hidden md:flex flex-col gap-1 px-3 py-4 border-t border-white/10 text-sm">
          <a
            href={siteUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-3 py-2 hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
          >
            <ExternalLink className="w-4 h-4" /> View website
          </a>
          <button
            type="button"
            onClick={() => navigate('account')}
            aria-current={tab === 'account' ? 'page' : undefined}
            className={`flex items-center gap-2 px-3 py-2 hover:bg-white/10 transition-colors cursor-pointer text-left ${tab === 'account' ? 'bg-white/10 text-white' : 'text-slate-300 hover:text-white'}`}
          >
            <UserCog className="w-4 h-4" /> Account settings
          </button>
          <button
            type="button"
            onClick={() => supabase!.auth.signOut()}
            className="flex items-center gap-2 px-3 py-2 hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer text-left"
          >
            <LogOut className="w-4 h-4" /> Sign out
          </button>
          <span className="px-3 pt-2 text-[11px] text-slate-400 truncate">
            {session.user.email}
            <span className="block text-[10px] font-semibold text-slate-400">{isOwner ? 'Owner' : 'Admin'}</span>
          </span>
        </div>
      </aside>

      {/* Phone menu */}
      {menuOpen && (
        <div className="md:hidden fixed inset-0 z-40" id="admin-mobile-menu" role="dialog" aria-modal="true" aria-label="Admin menu">
          <button type="button" className="absolute inset-0 bg-slate-900/50 cursor-default" aria-label="Close the menu" onClick={() => setMenuOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[85%] max-w-xs bg-[#071C41] text-slate-300 flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-4 py-4 border-b border-white/10">
              <span className="font-display font-bold text-white">estemsol admin</span>
              <button type="button" onClick={() => setMenuOpen(false)} className="w-10 h-10 flex items-center justify-center hover:bg-white/10 text-white cursor-pointer" aria-label="Close the menu">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="relative flex-1 overflow-y-auto px-3 py-3">{navList}</div>
            <div className="px-3 py-3 border-t border-white/10 text-[13.5px]">
              <p className="px-3 pb-2 text-[12px] text-slate-400 truncate">
                {session.user.email} · {isOwner ? 'Owner' : 'Admin'}
              </p>
              <button type="button" onClick={() => { navigate('account'); setMenuOpen(false); }} className="w-full flex items-center gap-2 px-3 py-2 hover:bg-white/10 hover:text-white cursor-pointer">
                <UserCog className="w-4 h-4" /> Account settings
              </button>
              <button type="button" onClick={() => supabase!.auth.signOut()} className="w-full flex items-center gap-2 px-3 py-2 hover:bg-white/10 hover:text-white cursor-pointer">
                <LogOut className="w-4 h-4" /> Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="md:hidden relative -ml-1 w-10 h-10 shrink-0 flex items-center justify-center border border-slate-200 text-[#071C41] cursor-pointer"
            aria-label="Open the admin menu"
            aria-expanded={menuOpen}
            aria-controls="admin-mobile-menu"
          >
            <Menu className="w-5 h-5" />
            {waiting > 0 && <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">{waiting}</span>}
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="font-display font-extrabold text-lg sm:text-xl text-[#0B1220] truncate">
              {activeMeta.label}
            </h1>
            <p className="text-xs text-slate-400 hidden sm:block">{activeMeta.hint}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a href={siteUrl()} target="_blank" rel="noopener noreferrer" className={btnGhost} aria-label="View website">
              <ExternalLink className="w-4 h-4" />
              <span className="hidden sm:inline">View Website</span>
            </a>
            <button type="button" className={btnGhost + ' md:hidden'} onClick={() => supabase!.auth.signOut()} aria-label="Sign out">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className={`flex-1 p-4 sm:p-8 w-full mx-auto ${tab === 'opsplus' ? 'max-w-[1480px]' : 'max-w-6xl'}`}>
          {tab === 'account' && (
            <div className="max-w-4xl space-y-4">
              <p className="text-sm text-slate-500">Your own estemsol account. The website's settings are under Site Settings.</p>
              <AccountSettings area="admin" onSignOut={() => supabase!.auth.signOut()} />
            </div>
          )}
          {tab === 'overview' && <OverviewPanel stats={overviewStats} onNavigate={navigate} />}
          {tab === 'opsplus' && <OpsPlusPanel me={session.user.id} isOwner={isOwner} onUnread={setOpsUnread} online={opsOnline} />}

          {tab === 'settings' && isOwner && (
            <SettingsEditor initialGroup={settingsGroup} onGroupChange={setSettingsGroup} />
          )}

          {tab === 'logos' && <LogoStripsPanel />}

          {tab === 'portfolio' && (
            <>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border border-sky-200 bg-sky-50/70 p-4">
              <p className="text-sm text-slate-700">
                <b>PDF portfolio:</b> a branded A4 book of all your work, dated today. Choose the year and categories on the
                next page, then click <b>Download PDF</b>.
              </p>
              <a
                href="portfolio-book.html"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#071C41] text-white text-sm font-semibold hover:bg-accent hover:text-on-accent"
              >
                <FileDown className="w-4 h-4" /> Download portfolio PDF
              </a>
              <a
                href="company-profile.html"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 border border-[#071C41] text-[#071C41] bg-white text-sm font-semibold hover:border-accent hover:text-accent-ink"
              >
                <FileDown className="w-4 h-4" /> Company profile PDF
              </a>
            </div>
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
                link_url: '',
                details: {},
                featured: false,
                published: true,
              }}
              fields={portfolioFields}
              formNote={portfolioFormNote}
              rowTitle={(r) => r.title}
              rowSubtitle={(r) => [r.client, r.category, r.year].filter(Boolean).join(' • ')}
              rowImage={(r) => r.image_url}
              rowActions={(r) =>
                r.link_url ? (
                  <a
                    href={r.link_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-sky-50 text-accent-ink text-xs font-semibold hover:bg-sky-100 transition-colors"
                    title={r.link_url}
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Live link
                  </a>
                ) : null
              }
            />
            </>
          )}

          {tab === 'posts' && (
            <div className="space-y-4">
              {fbMsg && <Notice kind={fbMsg.kind}>{fbMsg.text}</Notice>}
              <CollectionEditor
                table="posts"
                title="Updates & Facebook"
                description="Write it once: it appears in the website's “Latest Updates”, can be posted to your Facebook Page, and is added to your Portfolio (switch that off for simple news)."
                imageFolder="posts"
                orderByCreated
                blank={blankPost()}
                fields={postFields}
                prepareEdit={preparePostEdit}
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
                afterSave={async (r, isNew, draft) => {
                  let note = '';
                  try {
                    note = await syncPostToPortfolio(r, draft);
                  } catch (e) {
                    setFbMsg({ kind: 'error', text: (e as Error).message });
                    return;
                  }
                  if (isNew && alsoFacebook) await sendToFacebook(r, undefined, note);
                  else if (note) setFbMsg({ kind: 'ok', text: note });
                }}
                rowActions={(r, reload) => (
                  <>
                  <PortfolioBadge projectId={r.project_id} />
                  {r.facebook_post_id ? (
                    <a
                      href={`https://www.facebook.com/${r.facebook_post_id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#1877F2]/10 text-[#1877F2] text-xs font-semibold"
                    >
                      <Facebook className="w-3.5 h-3.5" /> On Facebook
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled={fbBusy === r.id}
                      onClick={() => sendToFacebook(r, reload)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#1877F2]/30 text-[#1877F2] text-xs font-semibold hover:bg-[#1877F2]/10 cursor-pointer disabled:opacity-60"
                    >
                      {fbBusy === r.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Facebook className="w-3.5 h-3.5" />}
                      Post to Facebook
                    </button>
                  )}
                  </>
                )}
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
                is_key: false,
                service: 'All Services',
                published: true,
              }}
              fields={[
                { key: 'name', label: 'Package name', type: 'text', required: true },
                {
                  key: 'service',
                  label: 'Service',
                  type: 'select',
                  options: PACKAGE_SERVICES,
                  hint: 'The tab it appears on, under "More packages" (it also shows on All Services)',
                },
                { key: 'subtitle', label: 'Short description', type: 'text' },
                { key: 'project_price', label: 'One-time price', type: 'text', hint: 'e.g. MWK 650,000' },
                { key: 'retainer_price', label: 'Monthly price (optional)', type: 'text', hint: 'Leave empty if not offered' },
                { key: 'cta_label', label: 'Button text', type: 'text' },
                { key: 'features', label: 'What is included', type: 'lines' },
                { key: 'popular', label: 'Popular', type: 'bool', hint: 'Highlight this package' },
                { key: 'is_key', label: 'Key package', type: 'bool', hint: 'Show in the top row (keep it to 3). Others appear under "More packages".' },
                { key: 'published', label: 'Visible', type: 'bool', hint: 'Show on the website' },
              ]}
              rowTitle={(r) => r.name}
              rowSubtitle={(r) =>
                [r.is_key ? 'Key package' : `More packages: ${r.service || 'All Services'}`, r.project_price, r.retainer_price && `${r.retainer_price}/month`, !r.published && 'Hidden']
                  .filter(Boolean)
                  .join(' • ')
              }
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

          {tab === 'inquiries' && (
            <InquiriesPanel
              onCount={setNewInquiries}
              onOpenDoc={(id) => {
                setOpenDocId(id);
                setTab('documents');
              }}
              onOpenReview={(id) => {
                setOpenReviewId(id);
                setTab('reviews');
              }}
            />
          )}
          {tab === 'enrolments' && <EnrolmentsPanel onCount={setNewEnrolments} isOwner={isOwner} />}

          {tab === 'people' && isOwner && <PeoplePanel meId={session.user.id} />}

          {tab === 'whatsapp' && isOwner && <WhatsAppPanel />}

          {tab === 'ratings' && <RatingsPanel />}

          {tab === 'partners' && <PartnersPanel isOwner={isOwner} onCount={setNewPartners} />}
          {tab === 'estemgis' && <EstemGisPanel isOwner={isOwner} onCount={setNewGis} />}

          {tab === 'marketplace' && <MarketplacePanel isOwner={isOwner} onCount={setPendingFreelancers} />}

          {tab === 'instructors' && isOwner && <InstructorsPanel onCount={setPendingInstructors} />}

          {tab === 'academy' && <AcademyPanel isOwner={isOwner} />}

          {tab === 'courses' && (
            <a
              href="builder.html"
              className="mb-6 flex flex-wrap items-center justify-between gap-3 border border-[#BFE0F7] bg-accent-soft p-5 hover:border-accent transition-colors"
            >
              <span>
                <span className="block font-display font-semibold text-[16px] text-[#071C41]">Course content and approvals (estemsol edu)</span>
                <span className="block text-[13.5px] text-slate-600">
                  Lessons, videos, quizzes, assignments and marking for each course. Approve, publish, unpublish or archive courses here.
                </span>
              </span>
              <span className="px-4 py-2.5 bg-accent text-on-accent text-[14px] font-semibold">Open course builder</span>
            </a>
          )}
          {tab === 'courses' && (
            <CollectionEditor
              table="courses"
              title="Online Courses (Individual)"
              description="Courses shown on Training → Individual. Visitors can view each course and register. Registrations arrive in Course Registrations."
              imageFolder="misc"
              blank={{
                category: COURSE_CATEGORIES[0],
                title: '',
                summary: '',
                outcomes: [],
                level: 'Beginner',
                duration: '4 weeks',
                format: 'Live online',
                price: 'MWK 200,000',
                featured: false,
                published: true,
              }}
              fields={[
                { key: 'title', label: 'Course name', type: 'text', required: true, wide: true },
                { key: 'category', label: 'Category', type: 'select', options: COURSE_CATEGORIES },
                { key: 'level', label: 'Level', type: 'select', options: COURSE_LEVELS },
                { key: 'duration', label: 'Duration', type: 'text', hint: 'e.g. 4 weeks' },
                { key: 'format', label: 'Format', type: 'text', hint: 'e.g. Live online' },
                { key: 'price', label: 'Price per person', type: 'text', required: true, hint: 'e.g. MWK 200,000 (individual courses: MWK 180,000 to 250,000)' },
                { key: 'summary', label: 'Description', type: 'textarea', required: true },
                { key: 'outcomes', label: "What you'll learn (optional)", type: 'lines', hint: 'One point per line' },
                { key: 'featured', label: 'Recommended', type: 'bool', hint: 'Show under "Recommended" on the Training page' },
                { key: 'published', label: 'Visible', type: 'bool', hint: 'Show on the website and open for registration' },
              ]}
              rowTitle={(r) => r.title}
              rowSubtitle={(r) => [r.category, r.level, r.price, r.featured && 'Recommended', !r.published && 'Hidden'].filter(Boolean).join(' • ')}
            />
          )}

          {tab === 'documents' && <DocumentsPanel openDocId={openDocId} onOpenDoc={setOpenDocId} />}
          {tab === 'reviews' && (
            <ReviewsPanel
              openProjectId={openReviewId}
              onOpenProject={setOpenReviewId}
              onOpenDoc={(id) => {
                setOpenDocId(id);
                setTab('documents');
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
};
