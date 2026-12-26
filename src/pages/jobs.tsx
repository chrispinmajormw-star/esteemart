import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Briefcase, CalendarClock, CheckCircle2, Loader2, MapPin, Plus, Search, ShieldCheck, Wallet, X } from 'lucide-react';
import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { supabase } from '../lib/supabase';
import { fmtDate, useAccount } from '../lib/auth';
import { JobPost, marketError, MARKET_CATEGORIES } from '../lib/market';
import { btnBlue, btnLine, field, label } from '../components/market/ui';
import { HowHiringWorks } from '../components/market/HowItWorks';

const ALL = 'All categories';

// ---------------------------------------------------------------------
// Job details + apply
// ---------------------------------------------------------------------
const JobDialog: React.FC<{ job: JobPost; onClose: () => void }> = ({ job, onClose }) => {
  const { session, loading } = useAccount();
  const [me, setMe] = useState<{ status: string } | null | undefined>(undefined);
  const [applied, setApplied] = useState(false);
  const [msg, setMsg] = useState('');
  const [price, setPrice] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  useEffect(() => {
    if (loading) return;
    if (!session) return setMe(null);
    (async () => {
      const [{ data: f }, { data: a }] = await Promise.all([
        supabase!.from('freelancers').select('status').eq('id', session.user.id).maybeSingle(),
        supabase!.from('job_applications').select('id').eq('job_id', job.id).eq('freelancer_id', session.user.id).maybeSingle(),
      ]);
      setMe((f as { status: string }) || null);
      setApplied(Boolean(a));
    })();
  }, [loading, session, job.id]);

  const apply = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error: err } = await supabase!.rpc('apply_to_job', { p_job: job.id, p_message: msg, p_price: price });
    setBusy(false);
    if (err) return setError(marketError(err.message, 'Your application was not sent. Please try again.'));
    setApplied(true);
  };

  const mine = session?.user.id === job.client_id;
  const next = encodeURIComponent(`jobs.html#job-${job.id}`);

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-6">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-[#040E24]/60 backdrop-blur-sm cursor-default" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-labelledby="job-title" className="relative w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl">
        <div className="tech-surface relative isolate px-6 sm:px-8 py-7 text-white rounded-t-3xl">
          <button type="button" onClick={onClose} aria-label="Close" className="absolute right-4 top-4 z-10 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
          <div className="relative z-10 pr-10">
            <p className="text-[13px] text-[#9CC9F0]">{job.category || 'Job'}</p>
            <h2 id="job-title" className="mt-2 font-display font-bold text-[24px] leading-[1.2]">{job.title}</h2>
            <p className="mt-2 text-[13.5px] text-[#B9CCE6]">
              Posted by {job.client_name || 'a client'} on {fmtDate(job.created_at)}
            </p>
          </div>
        </div>
        <div className="px-6 sm:px-8 py-7 space-y-6">
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-[14px]">
            <div>
              <dt className="text-[12.5px] text-slate-500">Budget</dt>
              <dd className="font-semibold text-[#071C41]">{job.budget || 'Open to quotes'}</dd>
            </div>
            <div>
              <dt className="text-[12.5px] text-slate-500">Needed by</dt>
              <dd className="font-semibold text-[#071C41]">{job.deadline ? fmtDate(job.deadline) : 'Flexible'}</dd>
            </div>
            <div>
              <dt className="text-[12.5px] text-slate-500">Location</dt>
              <dd className="font-semibold text-[#071C41]">{job.location || 'Remote'}</dd>
            </div>
          </dl>
          <p className="text-[15.5px] leading-[1.75] text-[#1F2E4A] whitespace-pre-line">{job.description}</p>

          <div className="border-t border-[#D6E4F3] pt-6">
            {mine ? (
              <p className="rounded-xl bg-sky-50 p-4 text-[14.5px] text-[#1F2E4A]">
                This is your job post. See applicants in{' '}
                <a href="market.html#jobs" className="font-semibold text-[#0690CF] hover:underline">
                  My marketplace
                </a>
                .
              </p>
            ) : me === undefined ? (
              <Loader2 className="w-5 h-5 animate-spin text-[#0690CF]" />
            ) : !session ? (
              <div className="flex flex-wrap items-center gap-3">
                <a href={`account.html?next=${next}`} className={btnBlue}>
                  Sign in to apply
                </a>
                <a href="account.html?as=freelancer" className={btnLine}>
                  Join as a freelancer
                </a>
              </div>
            ) : !me ? (
              <p className="rounded-xl bg-amber-50 p-4 text-[14.5px] text-amber-800">
                Only reviewed freelancers can apply.{' '}
                <a href="market.html#profile" className="font-semibold underline">
                  Create your freelancer profile
                </a>{' '}
                and we'll review it.
              </p>
            ) : me.status !== 'approved' ? (
              <p className="rounded-xl bg-amber-50 p-4 text-[14.5px] text-amber-800">
                Your freelancer profile is {me.status === 'pending' ? 'waiting for review' : me.status}. You can apply once it's approved.
              </p>
            ) : applied ? (
              <p className="flex gap-2 rounded-xl bg-emerald-50 p-4 text-[14.5px] text-emerald-800">
                <CheckCircle2 className="w-5 h-5 shrink-0" /> You've applied. The client will see your profile and portfolio, and can ask you
                for a quote. Track it in My marketplace.
              </p>
            ) : (
              <form onSubmit={apply} className="space-y-4">
                <p className="font-display font-semibold text-[17px] text-[#071C41]">Apply for this job</p>
                <div>
                  <label className={label} htmlFor="a-msg">Why are you a good fit?</label>
                  <textarea id="a-msg" required rows={5} value={msg} onChange={(e) => setMsg(e.target.value)} className={`${field} resize-y`} placeholder="Your relevant experience, how you'd approach the work, and how long it would take." />
                </div>
                <div>
                  <label className={label} htmlFor="a-price">
                    Your price <span className="font-normal text-slate-400">(optional)</span>
                  </label>
                  <input id="a-price" value={price} onChange={(e) => setPrice(e.target.value)} className={field} placeholder="e.g. MWK 550,000" />
                </div>
                {error && <p className="text-[14px] text-rose-600">{error}</p>}
                <button type="submit" disabled={busy} className={btnBlue}>
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />} Send application
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------
const Board: React.FC = () => {
  const [jobs, setJobs] = useState<JobPost[] | null>(null);
  const [cat, setCat] = useState(() => new URLSearchParams(window.location.search).get('category') || ALL);
  const [q, setQ] = useState(() => new URLSearchParams(window.location.search).get('q') || '');
  const [open, setOpen] = useState<JobPost | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (cat !== ALL) params.set('category', cat);
    else params.delete('category');
    if (q.trim()) params.set('q', q.trim());
    else params.delete('q');
    const qs = params.toString();
    const hash = window.location.hash || '';
    history.replaceState(null, '', qs ? `${window.location.pathname}?${qs}${hash}` : `${window.location.pathname}${hash}`);
  }, [cat, q]);

  useEffect(() => {
    if (!supabase) return setJobs([]);
    supabase
      .from('job_posts')
      .select('*')
      .eq('status', 'open')
      .order('created_at', { ascending: false })
      .then(({ data }) => setJobs((data as JobPost[]) || []));
  }, []);

  useEffect(() => {
    const onBar = (e: Event) => setQ((e as CustomEvent<string>).detail ?? '');
    window.addEventListener('estemsol-bar-search', onBar);
    return () => window.removeEventListener('estemsol-bar-search', onBar);
  }, []);

  // open a job from a link: jobs.html#job-<id>
  useEffect(() => {
    const m = window.location.hash.match(/^#job-(.+)$/);
    if (m && jobs) setOpen(jobs.find((j) => j.id === decodeURIComponent(m[1]!)) || null);
  }, [jobs]);

  const cats = useMemo(() => MARKET_CATEGORIES.filter((c) => (jobs || []).some((j) => j.category === c)), [jobs]);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (jobs || []).filter((j) => (cat === ALL || j.category === cat) && (!t || `${j.title} ${j.description} ${j.location}`.toLowerCase().includes(t)));
  }, [jobs, cat, q]);

  const choose = (j: JobPost | null) => {
    setOpen(j);
    history.replaceState(null, '', j ? `#job-${j.id}` : window.location.pathname);
  };

  return (
    <>
      <section className="bg-gradient-to-br from-[#ECF7F4] via-[#F3F8FD] to-[#E6F1FB] pt-[100px] border-b border-[#DCE9F4]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 sm:py-12 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#CDE6DE] text-[12px] font-semibold text-[#0B6E53]">
              <Briefcase className="w-3.5 h-3.5 text-[#0F9D76]" />
              estemart Joboard &bull; Client Projects
            </span>
            <h1 className="mt-3 font-display font-bold text-[30px] sm:text-[40px] leading-[1.1] tracking-[-0.025em] text-[#071C41]">
              Open client projects ready for quotes
            </h1>
            <p className="mt-3 text-[15.5px] leading-[1.65] text-[#1F2E4A]">
              Reviewed freelancers apply directly with a price and timeline. All payments are held safely by estemart until the client approves the completed work.
            </p>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[13px] font-medium text-[#1F2E4A]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#0F9D76]" /> Protected escrow payouts
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-[#0690CF]" /> Clear budgets in MWK
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <a href="freelancers.html" className={btnLine}>
              Browse freelancers
            </a>
            <a href="market.html#post-job" className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F9D76] text-white text-[14px] font-semibold hover:bg-[#0B7D5E] transition-colors">
              <Plus className="w-4 h-4" /> Post a job
            </a>
          </div>
        </div>
      </section>

      <section className="bg-white py-10 sm:py-14">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="flex flex-col lg:flex-row lg:items-center gap-3 border-y border-[#D6E4F3] py-4">
            <div className="flex gap-2 overflow-x-auto pb-1 lg:pb-0 lg:flex-wrap">
              {[ALL, ...cats].map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={cat === c}
                  onClick={() => setCat(c)}
                  className={`shrink-0 px-3.5 py-2 rounded-lg text-[13px] font-medium cursor-pointer ${cat === c ? 'bg-[#071C41] text-white' : 'bg-[#F2F6FB] text-[#1F2E4A] hover:bg-[#E3EEF9]'}`}
                >
                  {c}
                </button>
              ))}
            </div>
            <label className="relative lg:ml-auto lg:w-72">
              <span className="sr-only">Search jobs</span>
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search open jobs…" className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-[#D6E4F3] text-[14px] focus:outline-none focus:border-[#0F9D76]" />
            </label>
          </div>

          {jobs !== null && jobs.length > 0 && (
            <p className="mt-4 text-xs font-medium text-slate-500">
              Showing {shown.length} of {jobs.length} open jobs on estemart
            </p>
          )}

          {jobs === null ? (
            <ul className="mt-6 space-y-3" aria-label="Loading open jobs">
              {[0, 1, 2, 3].map((i) => (
                <li key={i} className="rounded-2xl border border-[#D6E4F3] bg-white p-5 animate-pulse space-y-3">
                  <div className="h-3 w-24 rounded bg-slate-100" />
                  <div className="h-5 w-2/3 rounded bg-slate-200" />
                  <div className="h-3 w-full rounded bg-slate-100" />
                  <div className="flex gap-4 pt-1">
                    <div className="h-3 w-24 rounded bg-slate-100" />
                    <div className="h-3 w-20 rounded bg-slate-100" />
                  </div>
                </li>
              ))}
            </ul>
          ) : shown.length === 0 ? (
            <div className="mt-10 rounded-3xl border border-dashed border-[#C9D7E8] p-10 text-center">
              <p className="font-display font-semibold text-[18px] text-[#071C41]">{jobs.length === 0 ? 'No open jobs right now' : 'No job matches your search'}</p>
              <p className="mt-2 text-[14.5px] text-slate-600">
                {jobs.length === 0 ? 'Need something done? Post a job and let reviewed freelancers apply.' : 'Try a different search keyword or reset your filters.'}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                {jobs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCat(ALL);
                      setQ('');
                    }}
                    className={btnLine}
                  >
                    Reset filters
                  </button>
                )}
                <a href="market.html#post-job" className={btnBlue}>
                  Post a job
                </a>
              </div>
            </div>
          ) : (
            <ul className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-4">
              {shown.map((j) => (
                <li key={j.id}>
                  <button
                    type="button"
                    onClick={() => choose(j)}
                    className="w-full h-full text-left rounded-2xl border border-[#D6E4F3] bg-white p-5 hover:border-[#0F9D76]/70 hover:shadow-[0_14px_30px_-18px_rgba(7,28,65,0.3)] transition-all cursor-pointer flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EBF4FF] text-[#0690CF] text-[11.5px] font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#0F9D76]" />
                          {j.category || 'Project'}
                        </span>
                        <span className="text-[12px] text-slate-400">Posted {fmtDate(j.created_at)}</span>
                      </div>
                      <h3 className="mt-3 font-display font-semibold text-[17.5px] text-[#071C41] leading-snug">{j.title}</h3>
                      <p className="mt-2 text-[14px] leading-[1.6] text-slate-600 line-clamp-2">{j.description}</p>
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px] text-slate-600">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#ECF7F4] text-[#0B6E53] font-semibold">
                          <Wallet className="w-3.5 h-3.5 text-[#0F9D76]" /> {j.budget || 'Open to quotes'}
                        </span>
                        {j.deadline && (
                          <span className="inline-flex items-center gap-1">
                            <CalendarClock className="w-3.5 h-3.5 text-[#0690CF]" /> By {fmtDate(j.deadline)}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#0690CF]" /> {j.location || 'Remote'}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#0F9D76]">
                        View &amp; Apply <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {open && <JobDialog job={open} onClose={() => choose(null)} />}
      </section>
    </>
  );
};

mountPage(
  <Layout page="jobs" title="Joboard — estemart">
    <Board />
    <HowHiringWorks />
  </Layout>
);
