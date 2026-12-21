import React, { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ExternalLink, Loader2, Plus, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { fmtDate } from '../../lib/auth';
import { Freelancer, freelancerUrl, JobApplication, JobPost, jobUrl, marketError, MARKET_CATEGORIES } from '../../lib/market';
import { btnBlue, btnLine, field, Initials, label } from './ui';

// ---------------------------------------------------------------------
// Client: post a job
// ---------------------------------------------------------------------
const blank = { title: '', category: MARKET_CATEGORIES[0]!, description: '', budget: '', deadline: '', location: 'Remote' };

const JobForm: React.FC<{ onDone: () => void; onCancel: () => void }> = ({ onDone, onCancel }) => {
  const [v, setV] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV((x) => ({ ...x, [k]: e.target.value }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (v.title.trim().length < 3) return setError('Give your job a short title.');
    if (v.description.trim().length < 30) return setError('Describe the work in a few sentences so freelancers can apply well.');
    setBusy(true);
    setError('');
    const { data: u } = await supabase!.auth.getUser();
    const { error: err } = await supabase!.from('job_posts').insert({
      client_id: u.user?.id,
      title: v.title.trim(),
      category: v.category,
      description: v.description.trim(),
      budget: v.budget.trim(),
      deadline: v.deadline || null,
      location: v.location.trim() || 'Remote',
    });
    setBusy(false);
    if (err) return setError(marketError(err.message, 'Your job was not posted. Please try again.'));
    onDone();
  };

  return (
    <form onSubmit={save} id="post-job" className="rounded-2xl border border-[#0690CF]/40 bg-sky-50/40 p-5 space-y-4 lg:space-y-3 form-compact">
      <p className="font-display font-semibold text-[17px] text-[#071C41]">Post a job</p>
      <div>
        <label className={label} htmlFor="j-title">Title</label>
        <input id="j-title" value={v.title} onChange={set('title')} className={field} placeholder="e.g. Website for my lodge in Mangochi" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={label} htmlFor="j-cat">Category</label>
          <select id="j-cat" value={v.category} onChange={set('category')} className={field}>
            {MARKET_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="j-loc">Location</label>
          <input id="j-loc" value={v.location} onChange={set('location')} className={field} placeholder="Remote, or a town" />
        </div>
      </div>
      <div>
        <label className={label} htmlFor="j-desc">What do you need?</label>
        <textarea id="j-desc" rows={6} value={v.description} onChange={set('description')} className={`${field} resize-y lg:h-28`} placeholder="The work, what you already have, what the result should be, and anything else freelancers should know." />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={label} htmlFor="j-budget">
            Budget <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input id="j-budget" value={v.budget} onChange={set('budget')} className={field} placeholder="e.g. MWK 600,000" />
        </div>
        <div>
          <label className={label} htmlFor="j-deadline">
            Needed by <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input id="j-deadline" type="date" value={v.deadline} onChange={set('deadline')} className={field} />
        </div>
      </div>
      <p className="text-[12.5px] text-slate-500">Your job is public on the Joboard. Your name is shown; your contacts are not.</p>
      {error && <p className="text-[13.5px] text-rose-600">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className={btnBlue}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} Post job
        </button>
        <button type="button" onClick={onCancel} className={btnLine}>
          Cancel
        </button>
      </div>
    </form>
  );
};

// ---------------------------------------------------------------------
// Client: my job posts and their applicants
// ---------------------------------------------------------------------
const APP_LABEL: Record<JobApplication['status'], string> = {
  pending: 'New',
  shortlisted: 'Shortlisted',
  declined: 'Declined',
  quote_requested: 'Quote requested',
};

export const MyJobs: React.FC<{ meId: string; directory: Freelancer[]; startPosting: boolean; onRequestMade: (id: string) => void }> = ({
  meId,
  directory,
  startPosting,
  onRequestMade,
}) => {
  const [jobs, setJobs] = useState<JobPost[] | null>(null);
  const [apps, setApps] = useState<JobApplication[]>([]);
  const [posting, setPosting] = useState(startPosting);
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data } = await supabase!.from('job_posts').select('*').eq('client_id', meId).order('created_at', { ascending: false });
    const list = (data as JobPost[]) || [];
    setJobs(list);
    if (list.length) {
      const { data: a } = await supabase!.from('job_applications').select('*').in('job_id', list.map((j) => j.id)).order('created_at');
      setApps((a as JobApplication[]) || []);
    }
  }, [meId]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => setPosting(startPosting), [startPosting]);

  const setStatus = async (a: JobApplication, status: JobApplication['status']) => {
    setError('');
    const { data, error: err } = await supabase!.rpc('set_application_status', { p_application: a.id, p_status: status });
    if (err) return setError(marketError(err.message));
    if (status === 'quote_requested' && data) onRequestMade(String(data));
    else load();
  };

  const toggleJob = async (j: JobPost) => {
    await supabase!.from('job_posts').update({ status: j.status === 'open' ? 'closed' : 'open' }).eq('id', j.id);
    load();
  };
  const remove = async (j: JobPost) => {
    if (!window.confirm(`Delete "${j.title}" and its applications?`)) return;
    await supabase!.from('job_posts').delete().eq('id', j.id);
    load();
  };

  if (jobs === null) {
    return (
      <div className="py-12 flex justify-center">
        <Loader2 className="w-5 h-5 animate-spin text-[#0690CF]" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {posting ? (
        <JobForm onDone={() => { setPosting(false); load(); }} onCancel={() => setPosting(false)} />
      ) : (
        <button type="button" onClick={() => setPosting(true)} className={btnBlue}>
          <Plus className="w-4 h-4" /> Post a job
        </button>
      )}
      {error && <p className="text-[13.5px] text-rose-600">{error}</p>}
      {jobs.length === 0 && !posting && (
        <div className="rounded-2xl border border-dashed border-[#C9D7E8] p-8 text-center text-[14.5px] text-slate-600">
          You haven't posted a job yet. Post what you need, and reviewed freelancers will apply.
        </div>
      )}
      <ul className="space-y-3">
        {jobs.map((j) => {
          const list = apps.filter((a) => a.job_id === j.id);
          const isOpen = open === j.id;
          return (
            <li key={j.id} className="rounded-2xl border border-[#D6E4F3] bg-white overflow-hidden">
              <button type="button" onClick={() => setOpen(isOpen ? null : j.id)} className="w-full text-left px-5 py-4 flex flex-wrap items-center gap-x-4 gap-y-1 hover:bg-slate-50/60 cursor-pointer">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-[15.5px] text-[#071C41]">{j.title}</p>
                  <p className="text-[13px] text-slate-500">
                    {j.category} • posted {fmtDate(j.created_at)} • {list.length} application{list.length === 1 ? '' : 's'}
                  </p>
                </div>
                <span className={`px-2.5 py-1 rounded-full text-[12px] font-semibold ${j.status === 'open' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                  {j.status === 'open' ? 'Open' : 'Closed'}
                </span>
                <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              {isOpen && (
                <div className="px-5 pb-5 pt-1 border-t border-[#EEF3F9] space-y-4">
                  <div className="pt-3 flex flex-wrap gap-2">
                    {j.status === 'open' && (
                      <a href={jobUrl(j.id)} target="_blank" rel="noopener noreferrer" className={btnLine}>
                        <ExternalLink className="w-4 h-4" /> View on Joboard
                      </a>
                    )}
                    <button type="button" onClick={() => toggleJob(j)} className={btnLine}>
                      {j.status === 'open' ? 'Close job' : 'Reopen job'}
                    </button>
                    <button type="button" onClick={() => remove(j)} className={`${btnLine} text-rose-600`}>
                      <Trash2 className="w-4 h-4" /> Delete
                    </button>
                  </div>
                  {list.length === 0 ? (
                    <p className="text-[14px] text-slate-500">No applications yet.</p>
                  ) : (
                    <ul className="space-y-3">
                      {list.map((a) => {
                        const f = directory.find((x) => x.id === a.freelancer_id);
                        return (
                          <li key={a.id} className="rounded-xl border border-[#E1EAF5] p-4">
                            <div className="flex flex-wrap items-center gap-3">
                              {f?.photo_url ? (
                                <img src={f.photo_url} alt="" className="w-11 h-11 rounded-xl object-cover object-top" />
                              ) : (
                                <Initials name={f?.display_name || '?'} className="w-11 h-11 rounded-xl text-[14px]" />
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="font-semibold text-[15px] text-[#071C41]">{f?.display_name || 'Freelancer (no longer listed)'}</p>
                                <p className="text-[12.5px] text-slate-500">
                                  {f?.headline}
                                  {a.proposed_price ? ` • ${a.proposed_price}` : ''}
                                </p>
                              </div>
                              <span className="text-[12px] font-semibold text-slate-500">{APP_LABEL[a.status]}</span>
                            </div>
                            <p className="mt-3 text-[14px] text-[#1F2E4A] whitespace-pre-line">{a.message}</p>
                            <div className="mt-3 flex flex-wrap gap-2">
                              {f && (
                                <a href={freelancerUrl(f.id)} target="_blank" rel="noopener noreferrer" className={btnLine}>
                                  Profile & portfolio
                                </a>
                              )}
                              {a.status !== 'quote_requested' && f && (
                                <button type="button" className={btnBlue} onClick={() => setStatus(a, 'quote_requested')}>
                                  Ask for a quote
                                </button>
                              )}
                              {a.status === 'pending' && (
                                <button type="button" className={btnLine} onClick={() => setStatus(a, 'shortlisted')}>
                                  Shortlist
                                </button>
                              )}
                              {(a.status === 'pending' || a.status === 'shortlisted') && (
                                <button type="button" className={btnLine} onClick={() => setStatus(a, 'declined')}>
                                  Decline
                                </button>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};

// ---------------------------------------------------------------------
// Freelancer: jobs I applied to
// ---------------------------------------------------------------------
export const MyApplications: React.FC<{ meId: string }> = ({ meId }) => {
  const [apps, setApps] = useState<(JobApplication & { job?: JobPost })[] | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase!.from('job_applications').select('*').eq('freelancer_id', meId).order('created_at', { ascending: false });
    const list = (data as JobApplication[]) || [];
    const ids = list.map((a) => a.job_id);
    const { data: jobs } = ids.length ? await supabase!.from('job_posts').select('*').in('id', ids) : { data: [] };
    setApps(list.map((a) => ({ ...a, job: ((jobs as JobPost[]) || []).find((j) => j.id === a.job_id) })));
  }, [meId]);

  useEffect(() => {
    load();
  }, [load]);

  const withdraw = async (id: string) => {
    if (!window.confirm('Withdraw this application?')) return;
    await supabase!.from('job_applications').delete().eq('id', id);
    load();
  };

  if (apps === null) {
    return (
      <div className="py-12 flex justify-center">
        <Loader2 className="w-5 h-5 animate-spin text-[#0690CF]" />
      </div>
    );
  }
  if (apps.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#C9D7E8] p-8 text-center text-[14.5px] text-slate-600">
        You haven't applied to any jobs yet.{' '}
        <a href="jobs.html" className="font-semibold text-[#0690CF] hover:underline">
          Browse the Joboard
        </a>
        .
      </div>
    );
  }
  return (
    <ul className="space-y-3">
      {apps.map((a) => (
        <li key={a.id} className="rounded-2xl border border-[#D6E4F3] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-[15.5px] text-[#071C41]">{a.job?.title || 'Job (closed)'}</p>
            <span className="text-[12.5px] font-semibold text-slate-500">
              {a.status === 'quote_requested' ? 'The client asked for your quote: see Requests received' : APP_LABEL[a.status]}
            </span>
          </div>
          <p className="mt-1 text-[13px] text-slate-500">
            Applied {fmtDate(a.created_at)}
            {a.job?.client_name ? ` • ${a.job.client_name}` : ''}
            {a.proposed_price ? ` • your price ${a.proposed_price}` : ''}
          </p>
          {a.status === 'pending' && (
            <button type="button" onClick={() => withdraw(a.id)} className="mt-3 text-[13.5px] font-semibold text-slate-500 hover:text-rose-600 cursor-pointer">
              Withdraw
            </button>
          )}
        </li>
      ))}
    </ul>
  );
};
