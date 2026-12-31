import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Briefcase, Inbox, Loader2, LogOut, Send, Search, UserCircle2 } from 'lucide-react';
import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { supabase } from '../lib/supabase';
import { signOut, useAccount } from '../lib/auth';
import { hasRole } from '../lib/roles';
import { Freelancer, loadDirectory, MyFreelancer } from '../lib/market';
import { ProfileEditor } from '../components/market/ProfileEditor';
import { RequestsList } from '../components/market/Requests';
import { MyApplications, MyJobs } from '../components/market/Jobs';
import { btnLine } from '../components/market/ui';
import { WhatsAppOptIn } from '../components/market/WhatsAppOptIn';

// =====================================================================
// market.html: My marketplace
//   Hiring:      My requests (sent to freelancers), My job posts
//   Freelancing: Profile, Requests received, My applications
// Links: #requests #jobs #post-job #profile #incoming #applications #request-<id>
// =====================================================================

type Tab = 'requests' | 'jobs' | 'profile' | 'incoming' | 'applications';

const hashTab = (): { tab: Tab | null; request?: string; post?: boolean } => {
  const h = window.location.hash.slice(1);
  if (h.startsWith('request-')) return { tab: null, request: h.slice(8) };
  if (h === 'post-job') return { tab: 'jobs', post: true };
  return { tab: (['requests', 'jobs', 'profile', 'incoming', 'applications'] as Tab[]).includes(h as Tab) ? (h as Tab) : null };
};

const Market: React.FC = () => {
  const { session, profile, loading } = useAccount();
  const [mine, setMine] = useState<MyFreelancer | null | undefined>(undefined);
  const [directory, setDirectory] = useState<Freelancer[]>([]);
  const [tab, setTab] = useState<Tab>('requests');
  const [openRequest, setOpenRequest] = useState<string | undefined>(undefined);
  const [post, setPost] = useState(false);
  const [counts, setCounts] = useState({ incoming: 0, quotes: 0 });

  const meId = session?.user.id || '';

  const loadMine = useCallback(async () => {
    if (!meId) return;
    const { data } = await supabase!.from('freelancers').select('*').eq('id', meId).maybeSingle();
    setMine((data as MyFreelancer) || null);
  }, [meId]);

  useEffect(() => {
    if (loading) return;
    if (!session) {
      window.location.href = `account.html?next=${encodeURIComponent('market.html' + window.location.hash)}`;
      return;
    }
    loadMine();
    loadDirectory().then(setDirectory);
    if (profile && !profile.memberships?.some((m) => m.area === 'market')) supabase?.rpc('join_area', { p_area: 'market', p_role: 'client' }).then(() => undefined, () => undefined);
  }, [loading, session, loadMine, profile]);

  // badges: new requests for freelancers, quotes waiting for clients
  const refreshCounts = useCallback(async () => {
    if (!meId) return;
    const [{ count: incoming }, { count: quotes }] = await Promise.all([
      supabase!.from('hire_requests').select('id', { count: 'exact', head: true }).eq('freelancer_id', meId).eq('status', 'new'),
      supabase!.from('market_quotes').select('id', { count: 'exact', head: true }).eq('client_id', meId).eq('status', 'sent'),
    ]);
    setCounts({ incoming: incoming ?? 0, quotes: quotes ?? 0 });
  }, [meId]);
  useEffect(() => {
    const t = window.setInterval(refreshCounts, 15000);
    return () => window.clearInterval(t);
  }, [refreshCounts]);

  // start on the right tab, and follow links to another part of this page
  const [hashTick, setHashTick] = useState(0);
  useEffect(() => {
    const on = () => setHashTick((n) => n + 1);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  useEffect(() => {
    if (mine === undefined || !meId) return;
    (async () => {
      const h = hashTab();
      refreshCounts();
      if (h.request) {
        const { data } = await supabase!.from('hire_requests').select('client_id').eq('id', h.request).maybeSingle();
        setTab(data && (data as { client_id: string }).client_id === meId ? 'requests' : 'incoming');
        setOpenRequest(h.request);
        return;
      }
      if (h.tab) {
        setTab(h.tab);
        setPost(Boolean(h.post));
        return;
      }
      // freelancers land on their requests, everyone else on what they hired
      setTab(mine ? (mine.status === 'approved' ? 'incoming' : 'profile') : profile?.role === 'freelancer' || hasRole(profile?.memberships, 'market', 'freelancer') ? 'profile' : 'requests');
    })();
  }, [mine, meId, profile?.role, profile?.memberships, hashTick, refreshCounts]);

  const names = useMemo(() => Object.fromEntries(directory.map((f) => [f.id, f.display_name])), [directory]);

  const choose = (t: Tab) => {
    refreshCounts();
    setTab(t);
    setPost(false);
    setOpenRequest(undefined);
    history.replaceState(null, '', `#${t}`);
  };

  if (loading || !session || mine === undefined) {
    return (
      <div className="py-24 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-accent-ink" />
      </div>
    );
  }

  const tabs: { id: Tab; label: string; icon: React.ElementType; badge?: number; group: 'Hiring' | 'Freelancing' }[] = [
    { id: 'requests', label: 'My requests', icon: Send, badge: counts.quotes, group: 'Hiring' },
    { id: 'jobs', label: 'My job posts', icon: Briefcase, group: 'Hiring' },
    { id: 'profile', label: mine ? 'Freelancer profile' : 'Become a freelancer', icon: UserCircle2, group: 'Freelancing' },
    ...(mine
      ? ([
          { id: 'incoming', label: 'Requests received', icon: Inbox, badge: counts.incoming, group: 'Freelancing' },
          { id: 'applications', label: 'My applications', icon: Search, group: 'Freelancing' },
        ] as const)
      : []),
  ];

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10 sm:py-14">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[14px] text-slate-500">Signed in as {session.user.email}</p>
          <h2 className="font-display font-bold text-[26px] text-[#071C41]">My marketplace</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="freelancers.html" className={btnLine}>
            Find freelancers
          </a>
          <a href="jobs.html" className={btnLine}>
            Joboard
          </a>
          <button type="button" onClick={() => signOut()} className="inline-flex items-center gap-2 px-3 py-2.5 text-[14px] font-semibold text-slate-500 hover:text-[#071C41] cursor-pointer">
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>
      </div>

      <div className="mt-6">
        <WhatsAppOptIn side={mine ? 'freelancer' : 'client'} />
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <nav className="lg:col-span-3 flex lg:flex-col gap-1 overflow-x-auto" aria-label="Marketplace">
          {(['Hiring', 'Freelancing'] as const).map((g) => (
            <div key={g} className="contents lg:block">
              <p className="hidden lg:block px-3 pt-3 pb-1 text-[12px] font-semibold text-slate-400">{g}</p>
              {tabs
                .filter((t) => t.group === g)
                .map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => choose(t.id)}
                      aria-current={tab === t.id}
                      className={`shrink-0 lg:w-full flex items-center gap-2.5 px-3 py-2.5 text-[14px] font-semibold text-left cursor-pointer ${
                        tab === t.id ? 'bg-[#071C41] text-white' : 'text-[#1F2E4A] hover:bg-[#F2F6FB]'
                      }`}
                    >
                      <Icon className="w-4 h-4" /> {t.label}
                      {!!t.badge && <span className={`ml-auto px-2 py-0.5 text-[11px] ${tab === t.id ? 'bg-white text-[#071C41]' : 'bg-rose-500 text-white'}`}>{t.badge}</span>}
                    </button>
                  );
                })}
            </div>
          ))}
        </nav>

        <div className="lg:col-span-9">
          {tab === 'requests' && (
            <RequestsList
              side="client"
              meId={meId}
              names={names}
              openId={openRequest}
              emptyText={
                <>
                  You haven't sent any requests.{' '}
                  <a href="freelancers.html" className="font-semibold text-accent-ink hover:underline">
                    Find a freelancer
                  </a>{' '}
                  or post a job.
                </>
              }
            />
          )}
          {tab === 'jobs' && (
            <MyJobs
              meId={meId}
              directory={directory}
              startPosting={post}
              onRequestMade={(id) => {
                setTab('requests');
                setOpenRequest(id);
                history.replaceState(null, '', `#request-${id}`);
              }}
            />
          )}
          {tab === 'profile' && (
            <ProfileEditor
              me={mine}
              defaults={{ name: profile?.full_name || '', email: session.user.email || '', phone: profile?.phone || '' }}
              onSaved={loadMine}
            />
          )}
          {tab === 'incoming' && mine && (
            <RequestsList
              side="freelancer"
              meId={meId}
              names={names}
              openId={openRequest}
              emptyText={mine.status === 'approved' ? 'No requests yet. Clients will find you in the directory; you can also apply to jobs.' : 'Requests arrive once your profile is approved.'}
            />
          )}
          {tab === 'applications' && mine && <MyApplications meId={meId} />}
        </div>
      </div>
    </div>
  );
};

mountPage(
  <Layout page="market" title="My marketplace" hideCta>
    <PageHeader compact title="My marketplace" subtitle="Hire freelancers, post jobs, or sell your own services." />
    <Market />
  </Layout>
);
