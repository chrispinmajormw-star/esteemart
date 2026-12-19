import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, ExternalLink, FileText, Loader2, Pause, Trash2, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { freelancerUrl, HireRequest, JobPost, MarketQuote, mwk, MyFreelancer, REQUEST_STATUS } from '../lib/market';
import { btnDanger, btnGhost, btnPrimary, inputCls, Notice } from './ui';

// =====================================================================
// Marketplace oversight: approve freelancers (owner), moderate job posts,
// see every request and quote. Stage 2 (payments) will start from the
// accepted quotes listed here.
// =====================================================================

type View = 'freelancers' | 'jobs' | 'requests';
type FStatus = MyFreelancer['status'];

const F_STYLE: Record<FStatus, string> = {
  pending: 'bg-amber-100 text-amber-700',
  approved: 'bg-emerald-100 text-emerald-700',
  rejected: 'bg-rose-100 text-rose-600',
  suspended: 'bg-slate-200 text-slate-600',
};
const date = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export const MarketplacePanel: React.FC<{ isOwner: boolean; onCount?: (n: number) => void }> = ({ isOwner, onCount }) => {
  const [view, setView] = useState<View>('freelancers');
  const [fl, setFl] = useState<MyFreelancer[]>([]);
  const [jobs, setJobs] = useState<JobPost[]>([]);
  const [reqs, setReqs] = useState<HireRequest[]>([]);
  const [quotes, setQuotes] = useState<MarketQuote[]>([]);
  const [filter, setFilter] = useState<FStatus | 'all'>('pending');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    const [f, j, r, q] = await Promise.all([
      supabase!.from('freelancers').select('*').order('created_at', { ascending: false }),
      supabase!.from('job_posts').select('*').order('created_at', { ascending: false }),
      supabase!.from('hire_requests').select('*').order('updated_at', { ascending: false }),
      supabase!.from('market_quotes').select('*').order('created_at', { ascending: false }),
    ]);
    if (f.error) {
      setError(
        /relation|does not exist|schema cache/i.test(f.error.message)
          ? 'The marketplace is not set up yet. Run supabase/marketplace.sql in Supabase → SQL Editor, then reload.'
          : f.error.message
      );
    } else setError('');
    const list = (f.data as MyFreelancer[]) || [];
    setFl(list);
    setJobs((j.data as JobPost[]) || []);
    setReqs((r.data as HireRequest[]) || []);
    setQuotes((q.data as MarketQuote[]) || []);
    if (!list.some((x) => x.status === 'pending')) setFilter((cur) => (cur === 'pending' ? 'all' : cur));
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const pending = fl.filter((f) => f.status === 'pending').length;
  useEffect(() => onCount?.(pending), [pending, onCount]);

  const names = useMemo(() => Object.fromEntries(fl.map((f) => [f.id, f.display_name])), [fl]);

  const setStatus = async (f: MyFreelancer, status: FStatus) => {
    setBusy(f.id);
    const { error: err } = await supabase!.rpc('set_freelancer_status', { p_freelancer: f.id, p_status: status, p_note: notes[f.id] || '' });
    setBusy('');
    if (err) setError(err.message);
    else load();
  };

  const jobAction = async (j: JobPost, del: boolean) => {
    if (del && !window.confirm(`Delete the job post "${j.title}"?`)) return;
    const q = del ? supabase!.from('job_posts').delete().eq('id', j.id) : supabase!.from('job_posts').update({ status: j.status === 'open' ? 'closed' : 'open' }).eq('id', j.id);
    const { error: err } = await q;
    if (err) setError(err.message);
    else load();
  };

  if (loading) {
    return (
      <div className="py-16 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#1E88E5]" />
      </div>
    );
  }

  const shownF = fl.filter((f) => filter === 'all' || f.status === filter);
  const accepted = quotes.filter((q) => q.status === 'accepted');

  return (
    <div className="space-y-5">
      <Notice kind="info">
        Freelancers appear in the public directory only after {isOwner ? 'you approve' : 'the owner approves'} them. Accepted quotes are
        where the payment process starts: the client pays estemsol, and the freelancer is paid when the client approves the work.
      </Notice>
      {error && <Notice kind="error">{error}</Notice>}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          ['Freelancers approved', fl.filter((f) => f.status === 'approved').length],
          ['Waiting for review', pending],
          ['Open jobs', jobs.filter((j) => j.status === 'open').length],
          ['Accepted quotes', accepted.length],
        ].map(([l, n]) => (
          <div key={l} className="rounded-2xl bg-white border border-slate-200 p-4">
            <p className="text-2xl font-extrabold text-[#0B1220]">{n}</p>
            <p className="text-xs text-slate-500">{l}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['freelancers', `Freelancers`],
            ['jobs', `Job posts (${jobs.length})`],
            ['requests', `Requests & quotes (${reqs.length})`],
          ] as [View, string][]
        ).map(([id, l]) => (
          <button key={id} type="button" onClick={() => setView(id)} className={`px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer ${view === id ? 'bg-[#0B1220] text-white' : 'bg-white border border-slate-200 text-slate-600'}`}>
            {l}
          </button>
        ))}
      </div>

      {view === 'freelancers' && (
        <>
          <div className="flex flex-wrap gap-2">
            {(['pending', 'approved', 'rejected', 'suspended', 'all'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setFilter(s)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${filter === s ? 'bg-[#0B1220] text-white' : 'bg-white border border-slate-200 text-slate-600'}`}
              >
                {s === 'pending' ? 'Waiting for review' : s[0]!.toUpperCase() + s.slice(1)} <span className="opacity-60">{s === 'all' ? fl.length : fl.filter((f) => f.status === s).length}</span>
              </button>
            ))}
          </div>
          {shownF.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">Nothing here.</div>
          ) : (
            <ul className="space-y-3">
              {shownF.map((f) => (
                <li key={f.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                  <div className="flex flex-wrap items-start gap-4">
                    {f.photo_url ? <img src={f.photo_url} alt="" className="w-14 h-14 rounded-xl object-cover object-top" /> : <div className="w-14 h-14 rounded-xl bg-slate-100" />}
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-[#0B1220]">{f.display_name}</p>
                      <p className="text-xs text-slate-500">
                        {f.headline} • {f.category} • {f.location || 'no location'} • joined {date(f.created_at)}
                      </p>
                      <p className="text-xs text-slate-500">
                        {[f.phone, f.email, f.whatsapp && `WhatsApp ${f.whatsapp}`].filter(Boolean).join(' • ')}
                      </p>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${F_STYLE[f.status]}`}>{f.status}</span>
                  </div>
                  <p className="text-sm text-slate-600 whitespace-pre-line">{f.bio}</p>
                  <ul className="text-sm text-slate-600 list-disc pl-5">
                    {f.services.map((s, i) => (
                      <li key={i}>
                        <b>{s.title}</b>
                        {s.price ? ` (${s.price})` : ''}
                        {s.description ? `: ${s.description}` : ''}
                      </li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap gap-2">
                    {f.portfolio_url ? (
                      <a href={f.portfolio_url} target="_blank" rel="noopener noreferrer" className={btnGhost}>
                        <FileText className="w-4 h-4" /> Open portfolio PDF
                      </a>
                    ) : (
                      <span className="text-xs text-rose-600 self-center">No portfolio uploaded</span>
                    )}
                    {f.status === 'approved' && (
                      <a href={freelancerUrl(f.id)} target="_blank" rel="noopener noreferrer" className={btnGhost}>
                        <ExternalLink className="w-4 h-4" /> Public profile
                      </a>
                    )}
                  </div>
                  {isOwner ? (
                    <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-100">
                      <input className={inputCls} placeholder="Note to the freelancer (optional, shown on their profile page)" value={notes[f.id] ?? f.review_note ?? ''} onChange={(e) => setNotes((n) => ({ ...n, [f.id]: e.target.value }))} />
                      <div className="flex gap-2 shrink-0">
                        {f.status !== 'approved' && (
                          <button type="button" className={btnPrimary} disabled={busy === f.id} onClick={() => setStatus(f, 'approved')}>
                            <Check className="w-4 h-4" /> Approve
                          </button>
                        )}
                        {f.status === 'pending' && (
                          <button type="button" className={btnDanger} disabled={busy === f.id} onClick={() => setStatus(f, 'rejected')}>
                            <X className="w-4 h-4" /> Reject
                          </button>
                        )}
                        {f.status === 'approved' && (
                          <button type="button" className={btnDanger} disabled={busy === f.id} onClick={() => window.confirm(`Suspend ${f.display_name}? Their profile is hidden.`) && setStatus(f, 'suspended')}>
                            <Pause className="w-4 h-4" /> Suspend
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">Only the owner can approve freelancers.</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {view === 'jobs' &&
        (jobs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">No job posts yet.</div>
        ) : (
          <ul className="space-y-2.5">
            {jobs.map((j) => (
              <li key={j.id} className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-[#0B1220]">{j.title}</p>
                  <p className="text-xs text-slate-500">
                    {j.client_name} • {j.category} • {j.budget || 'no budget'} • {date(j.created_at)}
                  </p>
                </div>
                <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${j.status === 'open' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{j.status}</span>
                <button type="button" className={btnGhost} onClick={() => jobAction(j, false)}>
                  {j.status === 'open' ? 'Close' : 'Reopen'}
                </button>
                <button type="button" className={btnDanger} onClick={() => jobAction(j, true)}>
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        ))}

      {view === 'requests' &&
        (reqs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">No requests yet.</div>
        ) : (
          <ul className="space-y-2.5">
            {reqs.map((r) => {
              const qs = quotes.filter((q) => q.request_id === r.id);
              const acc = qs.find((q) => q.status === 'accepted');
              const latest = qs[0];
              return (
                <li key={r.id} className={`bg-white border rounded-2xl p-4 ${acc ? 'border-emerald-300' : 'border-slate-200'}`}>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-[#0B1220]">{r.title}</p>
                      <p className="text-xs text-slate-500">
                        {r.client_name} → {names[r.freelancer_id] || 'Freelancer'} • {date(r.created_at)}
                      </p>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${REQUEST_STATUS[r.status][1]}`}>{REQUEST_STATUS[r.status][0]}</span>
                  </div>
                  {latest && (
                    <p className="mt-2 text-sm text-slate-600">
                      {acc ? <b className="text-emerald-700">Accepted quote: {mwk(acc.total)}</b> : `Latest quote: ${mwk(latest.total)} (${latest.status})`}
                      {acc?.delivery_days ? `, delivery ${acc.delivery_days} days` : ''}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        ))}
    </div>
  );
};
