import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, ExternalLink, FileText, Loader2, Pause, Trash2, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { freelancerUrl, HireRequest, JobPost, MarketQuote, mwk, MyFreelancer, requestBadge } from '../lib/market';
import { MarketProjectAdmin } from './MarketProjectAdmin';
import { btnDanger, btnGhost, btnPrimary, inputCls, Notice } from './ui';

// =====================================================================
// Marketplace oversight: approve freelancers (owner), moderate job posts,
// see every request and quote, and run the projects that follow an
// accepted quote (payments in, receipts, payouts).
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
  const [approvedRooms, setApprovedRooms] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<FStatus | 'all'>('pending');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');
  const [openReq, setOpenReq] = useState<string | null>(null);
  const [reqFilter, setReqFilter] = useState<'action' | 'projects' | 'all'>('action');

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
    const rooms = await supabase!.from('review_projects').select('market_request_id').eq('status', 'approved').not('market_request_id', 'is', null);
    setApprovedRooms(new Set(((rooms.data as { market_request_id: string }[]) || []).map((x) => x.market_request_id)));
    if (!list.some((x) => x.status === 'pending')) setFilter((cur) => (cur === 'pending' ? 'all' : cur));
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const pending = fl.filter((f) => f.status === 'pending').length;
  // a project needs you when: a payment was reported, a problem was reported, or the work is approved and ready to pay out
  const needsYou = useMemo(() => reqs.filter(
    (r) => (r.stage === 'awaiting_payment' && r.payment_report) || (r.issue && (r.stage === 'awaiting_payment' || r.stage === 'in_progress')) || (r.stage === 'in_progress' && approvedRooms.has(r.id))
  ), [reqs, approvedRooms]);
  useEffect(() => onCount?.(pending + needsYou.length), [pending, needsYou.length, onCount]);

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
          ['Projects needing you', needsYou.length],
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
            ['requests', `Projects & requests (${reqs.length})`],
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

      {view === 'requests' && (
        <>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['action', `Needs you ${needsYou.length}`],
                ['projects', `All projects ${reqs.filter((r) => r.stage).length}`],
                ['all', `Everything ${reqs.length}`],
              ] as const
            ).map(([id, l]) => (
              <button key={id} type="button" onClick={() => setReqFilter(id)} className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${reqFilter === id ? 'bg-[#0B1220] text-white' : 'bg-white border border-slate-200 text-slate-600'}`}>
                {l}
              </button>
            ))}
          </div>
          {(() => {
            const shown = reqFilter === 'action' ? needsYou : reqFilter === 'projects' ? reqs.filter((r) => r.stage) : reqs;
            if (shown.length === 0) {
              return (
                <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
                  {reqFilter === 'action' ? 'Nothing needs you right now.' : 'Nothing here yet.'}
                </div>
              );
            }
            return (
              <ul className="space-y-2.5">
                {shown.map((r) => {
                  const qs = quotes.filter((q) => q.request_id === r.id);
                  const acc = qs.find((q) => q.status === 'accepted');
                  const latest = qs[0];
                  const [bl, bc] = requestBadge(r);
                  const isOpen = openReq === r.id;
                  return (
                    <li key={r.id} className={`bg-white border rounded-2xl p-4 ${r.issue && r.stage !== 'completed' ? 'border-rose-300' : acc ? 'border-emerald-300' : 'border-slate-200'}`}>
                      <button type="button" disabled={!r.stage} onClick={() => setOpenReq(isOpen ? null : r.id)} className="w-full text-left flex flex-wrap items-center gap-3 enabled:cursor-pointer">
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-[#0B1220]">{r.title}</p>
                          <p className="text-xs text-slate-500">
                            {r.client_name} → {names[r.freelancer_id] || 'Freelancer'} • {date(r.created_at)}
                          </p>
                        </div>
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${bc}`}>{bl}</span>
                      </button>
                      {latest && !isOpen && (
                        <p className="mt-2 text-sm text-slate-600">
                          {acc ? <b className="text-emerald-700">Accepted quote: {mwk(acc.total)}</b> : `Latest quote: ${mwk(latest.total)} (${latest.status})`}
                          {acc?.delivery_days ? `, delivery ${acc.delivery_days} days` : ''}
                          {r.stage === 'awaiting_payment' && r.payment_report ? ' • client reported a payment' : ''}
                          {r.stage ? ' • open to manage' : ''}
                        </p>
                      )}
                      {isOpen && <MarketProjectAdmin r={r} freelancer={fl.find((f) => f.id === r.freelancer_id)} isOwner={isOwner} onChanged={load} />}
                    </li>
                  );
                })}
              </ul>
            );
          })()}
        </>
      )}
    </div>
  );
};
