import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Award, CheckCircle2, Copy, Loader2, Plus, RefreshCw, ShieldAlert, Trash2, XCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { certificateUrl, siteLink, studentUrl } from '../lib/courses';
import { fmtDate } from '../lib/auth';
import { builderUrl, lmsError, rpc, STATUS_LABEL, CourseStatus } from '../lib/lms';
import type { CertCheck } from '../components/lms/CertificateProgress';

// =====================================================================
// Admin → Academy: analytics, payments / refunds / approvals to act on,
// certificates, coupons, bundles, group enrolment, academy settings and
// the audit log. Every action is checked again by the database.
// =====================================================================

type Sub = 'overview' | 'todo' | 'certificates' | 'coupons' | 'bundles' | 'group' | 'settings' | 'audit' | 'health';
const input = 'w-full px-3 py-2 rounded-lg border border-[#D6E4F3] text-[14px] bg-white focus:outline-none focus:border-[#0690CF]';
const lbl = 'block text-[12.5px] font-medium text-slate-600 mb-1';
const btn = 'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-[13.5px] font-semibold cursor-pointer disabled:opacity-50';
const mwk = (n?: number | null) => `MWK ${Math.round(n || 0).toLocaleString('en-US')}`;

interface Enrol {
  id: string;
  course_id: string;
  course_title: string;
  full_name: string;
  email: string;
  phone: string;
  status: string;
  amount_due: number | null;
  payment_method: string;
  payment_ref: string;
  payment_amount: number | null;
  payment_reported_at: string | null;
  refund_reason: string;
  refund_requested_at: string | null;
  paid_at: string | null;
  bundle_order: string | null;
  certificate_no: string | null;
  certificate_issued_at: string | null;
  certificate_revoked_at: string | null;
  certificate_grade: string;
  certificate_override: string;
  created_at: string;
}

// ---------------------------------------------------------------------
const Overview: React.FC = () => {
  const [a, setA] = useState<Record<string, any> | null>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const [error, setError] = useState('');
  useEffect(() => {
    rpc<Record<string, unknown>>('lms_admin_analytics').then(setA).catch((e) => setError(lmsError(e)));
  }, []);
  if (error) return <p className="text-rose-600">{error}</p>;
  if (!a) return <Loader2 className="w-6 h-6 animate-spin text-[#0690CF]" />;
  const t = a.totals;
  const cards: [string, string | number, string?][] = [
    ['Published courses', t.courses_published, `${t.courses_review} waiting for approval · ${t.courses_draft} drafts`],
    ['Paying students', t.paying_students, `${t.registrations} registrations in total`],
    ['Active in the last 30 days', t.active_30d],
    ['Certificates issued', t.certificates],
    ['Confirmed income', mwk(t.revenue_verified), t.refunded ? `${mwk(t.refunded)} refunded` : undefined],
    ['To act on', t.payments_to_check + t.refunds_requested + t.approvals_pending, `${t.payments_to_check} payments · ${t.refunds_requested} refunds · ${t.approvals_pending} approvals`],
    ['Work waiting for marking', t.to_mark],
  ];
  const maxMonth = Math.max(1, ...a.monthly.map((m: { registrations: number }) => m.registrations));
  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {cards.map(([k, v, sub]) => (
          <div key={k} className="rounded-2xl border border-[#DCE6F2] bg-white p-4">
            <p className="text-[12.5px] text-slate-500">{k}</p>
            <p className="mt-1 font-display font-bold text-[19px] sm:text-[24px] text-[#071C41] break-words">{v}</p>
            {sub && <p className="text-[12px] text-slate-500">{sub}</p>}
          </div>
        ))}
      </div>
      <section className="rounded-2xl border border-[#DCE6F2] bg-white p-5">
        <h3 className="font-display font-semibold text-[16px] text-[#071C41]">Registrations, payments and certificates per month</h3>
        <div className="mt-4 grid grid-cols-12 gap-2 items-end h-40" role="img" aria-label="Registrations per month for the last 12 months">
          {a.monthly.map((m: { month: string; registrations: number; paid: number; certificates: number }) => (
            <div key={m.month} className="flex flex-col items-center justify-end h-full gap-1" title={`${m.month}: ${m.registrations} registered, ${m.paid} paid, ${m.certificates} certificates`}>
              <span className="text-[11px] text-slate-500">{m.registrations || ''}</span>
              <div className="w-full flex items-end gap-0.5 h-full">
                <div className="flex-1 rounded-t bg-[#9CC9F0]" style={{ height: `${(m.registrations / maxMonth) * 100}%` }} />
                <div className="flex-1 rounded-t bg-[#0690CF]" style={{ height: `${(m.paid / maxMonth) * 100}%` }} />
                <div className="flex-1 rounded-t bg-emerald-500" style={{ height: `${(m.certificates / maxMonth) * 100}%` }} />
              </div>
              <span className="text-[10.5px] text-slate-500 whitespace-nowrap">{m.month.slice(0, 3)}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 flex flex-wrap gap-4 text-[12px] text-slate-500">
          <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-[#9CC9F0]" />Registered</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-[#0690CF]" />Paid</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-emerald-500" />Certificates</span>
        </p>
      </section>
      <section>
        <h3 className="font-display font-semibold text-[16px] text-[#071C41]">Course performance</h3>
        <div className="mt-3 rounded-2xl border border-[#DCE6F2] bg-white overflow-x-auto" tabIndex={0} role="region" aria-label="Table (scroll sideways on small screens)">
          <table className="w-full text-[13.5px] min-w-[52rem]">
            <thead className="bg-[#F7FAFD] text-left text-slate-500">
              <tr>
                {['Course', 'Status', 'Students', 'Active (14 d)', 'Avg progress', 'Quiz pass rate', 'Certificates', 'To mark', 'Rating', 'Income'].map((h) => (
                  <th key={h} className="px-3 py-2.5 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {a.courses.map((c: { id: string; title: string; status: CourseStatus; students: number; active: number; avg_progress: number | null; quiz_pass_rate: number | null; certificates: number; to_mark: number; rating: number | null; revenue: number }) => (
                <tr key={c.id} className="border-t border-[#EEF3F9]">
                  <td className="px-3 py-2.5"><a href={builderUrl(c.id)} className="font-medium text-[#071C41] hover:text-[#0690CF]">{c.title}</a></td>
                  <td className="px-3 py-2.5"><span className={`px-2 py-0.5 rounded-full text-[11.5px] font-semibold ${STATUS_LABEL[c.status][1]}`}>{STATUS_LABEL[c.status][0]}</span></td>
                  <td className="px-3 py-2.5">{c.students}</td>
                  <td className="px-3 py-2.5">{c.active}</td>
                  <td className="px-3 py-2.5">{c.avg_progress == null ? '—' : `${c.avg_progress}%`}</td>
                  <td className="px-3 py-2.5">{c.quiz_pass_rate == null ? '—' : `${c.quiz_pass_rate}%`}</td>
                  <td className="px-3 py-2.5">{c.certificates}</td>
                  <td className="px-3 py-2.5">{c.to_mark || '—'}</td>
                  <td className="px-3 py-2.5">{c.rating ?? '—'}</td>
                  <td className="px-3 py-2.5">{mwk(c.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {a.hardest_quizzes.length > 0 && (
        <section>
          <h3 className="font-display font-semibold text-[16px] text-[#071C41]">Quizzes students find hardest</h3>
          <ul className="mt-3 rounded-2xl border border-[#DCE6F2] bg-white divide-y divide-[#EEF3F9]">
            {a.hardest_quizzes.map((q: { item_id: string; course_id: string; title: string; course: string; attempts: number; pass_rate: number; avg: number }) => (
              <li key={q.item_id} className="px-4 py-2.5 flex flex-wrap items-center gap-3 text-[13.5px]">
                <a href={builderUrl(q.course_id)} className="flex-1 min-w-0 text-[#071C41] hover:text-[#0690CF]">{q.title} <span className="text-slate-400">· {q.course}</span></a>
                <span className="text-slate-500">{q.attempts} attempts · average {q.avg}%</span>
                <span className="font-semibold text-rose-600">{q.pass_rate}% pass</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------
interface Queue {
  payments: Enrol[];
  refunds: Enrol[];
  approvals: Enrol[];
  certificates: { enrollment: Enrol; check: CertCheck }[];
  issued: Enrol[];
}

const useQueue = () => {
  const [q, setQ] = useState<Queue | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    rpc<Queue>('lms_admin_queue').then(setQ).catch((e) => setError(lmsError(e)));
  }, []);
  useEffect(load, [load]);
  return { q, error, load };
};

const ToDo: React.FC<{ isOwner: boolean }> = ({ isOwner }) => {
  const { q, error, load } = useQueue();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');
  const run = async (id: string, fn: () => Promise<unknown>, ok: string) => {
    setBusy(id);
    setMsg('');
    try {
      await fn();
      setMsg(ok);
      load();
    } catch (e) {
      setMsg(lmsError(e));
    } finally {
      setBusy('');
    }
  };
  if (error) return <p className="text-rose-600">{error}</p>;
  if (!q) return <Loader2 className="w-6 h-6 animate-spin text-[#0690CF]" />;
  const empty = !q.payments.length && !q.refunds.length && !q.approvals.length;
  return (
    <div className="space-y-8">
      {msg && <p className="text-[14px] text-[#0690CF]" role="status">{msg}</p>}
      {empty && <p className="rounded-2xl bg-emerald-50 border border-emerald-100 p-5 text-emerald-800">Nothing waiting: no payments to confirm, refunds or approvals.</p>}
      {q.payments.length > 0 && (
        <section>
          <h3 className="font-display font-semibold text-[16px] text-[#071C41]">Payments to confirm ({q.payments.length})</h3>
          <p className="text-[13px] text-slate-500">Check each one against your Airtel Money, Mpamba or bank statement before confirming.</p>
          <ul className="mt-3 space-y-3">
            {q.payments.map((e) => (
              <li key={e.id} className="rounded-2xl border border-[#DCE6F2] bg-white p-4 flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-[16rem]">
                  <p className="font-semibold text-[14.5px] text-[#071C41]">{e.full_name} <span className="font-normal text-slate-500">· {e.course_title}{e.bundle_order ? ' (bundle)' : ''}</span></p>
                  <p className="text-[13px] text-slate-600">
                    Says they paid <b>{mwk(e.payment_amount)}</b> by {e.payment_method}, reference <b className="font-mono">{e.payment_ref}</b> · due {mwk(e.amount_due)} · {fmtDate(e.payment_reported_at, true)}
                  </p>
                  <p className="text-[12.5px] text-slate-500">{e.phone} · {e.email}</p>
                </div>
                <button type="button" disabled={!!busy} onClick={() => run(e.id, () => rpc('lms_verify_payment', { p_enrollment: e.id, p_amount: e.payment_amount, p_note: `Checked ${e.payment_method} ${e.payment_ref}` }), `Payment confirmed: ${e.full_name} can start.`)} className={`${btn} bg-emerald-600 text-white`}>
                  <CheckCircle2 className="w-4 h-4" /> Confirm payment
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {q.refunds.length > 0 && (
        <section>
          <h3 className="font-display font-semibold text-[16px] text-[#071C41]">Refund requests ({q.refunds.length})</h3>
          {!isOwner && <p className="text-[13px] text-slate-500">Only the owner decides refunds.</p>}
          <ul className="mt-3 space-y-3">
            {q.refunds.map((e) => (
              <RefundRow key={e.id} e={e} isOwner={isOwner} busy={busy === e.id} onDecide={(approve, amount, ref, note) => run(e.id, () => rpc('lms_decide_refund', { p_enrollment: e.id, p_approve: approve, p_amount: amount, p_ref: ref, p_note: note }), approve ? 'Refund recorded and registration cancelled.' : 'Refund declined.')} />
            ))}
          </ul>
        </section>
      )}
      {q.approvals.length > 0 && (
        <section>
          <h3 className="font-display font-semibold text-[16px] text-[#071C41]">Registrations waiting for approval ({q.approvals.length})</h3>
          <ul className="mt-3 space-y-2">
            {q.approvals.map((e) => (
              <li key={e.id} className="rounded-2xl border border-[#DCE6F2] bg-white p-4 flex flex-wrap items-center gap-3">
                <p className="flex-1 text-[14px]"><b className="text-[#071C41]">{e.full_name}</b> · {e.course_title} · {e.status === 'registered' ? 'not paid yet' : 'paid'}</p>
                <button type="button" disabled={!!busy} onClick={() => run(e.id, () => rpc('lms_set_approval', { p_enrollment: e.id, p_approve: true }), `${e.full_name} approved.`)} className={`${btn} bg-emerald-600 text-white`}>Approve</button>
                <button type="button" disabled={!!busy} onClick={() => run(e.id, () => rpc('lms_set_approval', { p_enrollment: e.id, p_approve: false }), `${e.full_name} declined.`)} className={`${btn} text-rose-600 hover:bg-rose-50`}>Decline</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};

const RefundRow: React.FC<{ e: Enrol; isOwner: boolean; busy: boolean; onDecide: (approve: boolean, amount: number | null, ref: string, note: string) => void }> = ({ e, isOwner, busy, onDecide }) => {
  const [amount, setAmount] = useState(String(e.payment_amount ?? e.amount_due ?? ''));
  const [ref, setRef] = useState('');
  const [note, setNote] = useState('');
  return (
    <li className="rounded-2xl border border-[#DCE6F2] bg-white p-4 space-y-3">
      <p className="text-[14px]">
        <b className="text-[#071C41]">{e.full_name}</b> · {e.course_title} · paid {mwk(e.payment_amount ?? e.amount_due)} on {fmtDate(e.paid_at)} · asked {fmtDate(e.refund_requested_at, true)}
      </p>
      <p className="text-[13.5px] text-slate-600 rounded-xl bg-[#F7FAFD] p-3">“{e.refund_reason}”</p>
      {isOwner && (
        <div className="grid sm:grid-cols-[9rem_10rem_1fr] gap-2">
          <input className={input} type="number" min={0} value={amount} onChange={(x) => setAmount(x.target.value)} aria-label="Refund amount" placeholder="Amount" />
          <input className={input} value={ref} onChange={(x) => setRef(x.target.value)} placeholder="Refund reference" aria-label="Refund reference" />
          <input className={input} value={note} onChange={(x) => setNote(x.target.value)} placeholder="Note to the student (needed to decline)" aria-label="Note" />
          <div className="sm:col-span-3 flex gap-2">
            <button type="button" disabled={busy} onClick={() => window.confirm(`Record a refund of MWK ${amount} and cancel this registration?`) && onDecide(true, Number(amount), ref, note)} className={`${btn} bg-[#071C41] text-white`}>Refund and cancel</button>
            <button type="button" disabled={busy} onClick={() => onDecide(false, null, '', note)} className={`${btn} text-rose-600 hover:bg-rose-50`}>Decline</button>
          </div>
        </div>
      )}
    </li>
  );
};

// ---------------------------------------------------------------------
const Certificates: React.FC<{ isOwner: boolean }> = ({ isOwner }) => {
  const { q, error, load } = useQueue();
  const [msg, setMsg] = useState('');
  const [show, setShow] = useState<'ready' | 'progress' | 'issued'>('ready');
  if (error) return <p className="text-rose-600">{error}</p>;
  if (!q) return <Loader2 className="w-6 h-6 animate-spin text-[#0690CF]" />;
  const ready = q.certificates.filter((c) => c.check.eligible);
  const progress = q.certificates.filter((c) => !c.check.eligible);
  const issue = async (e: Enrol, eligible: boolean) => {
    let reason = '';
    if (!eligible) {
      reason = window.prompt(`${e.full_name} has not met every requirement. Why issue anyway? (kept in the audit log)`) || '';
      if (!reason) return;
    }
    try {
      const no = await rpc<string>('lms_issue_certificate', { p_enrollment: e.id, p_override: reason });
      setMsg(`Certificate ${no} issued to ${e.full_name}.`);
      load();
    } catch (err) {
      setMsg(lmsError(err));
    }
  };
  const revoke = async (e: Enrol) => {
    const reason = window.prompt(`Revoke ${e.certificate_no} (${e.full_name})? Anyone checking it will see it is revoked. Reason:`);
    if (!reason) return;
    try {
      await rpc('lms_revoke_certificate', { p_enrollment: e.id, p_reason: reason });
      setMsg(`${e.certificate_no} revoked.`);
      load();
    } catch (err) {
      setMsg(lmsError(err));
    }
  };
  return (
    <div className="space-y-4">
      <p className="text-[13.5px] text-slate-500">
        For online courses, certificates are issued automatically when a student meets the course's rules (set in each course's Course details). Courses taught live without online lessons still use Course Registrations.
      </p>
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['ready', `Ready to issue (${ready.length})`],
            ['progress', `Still studying (${progress.length})`],
            ['issued', `Issued (${q.issued.length})`],
          ] as const
        ).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setShow(k)} className={`px-3.5 py-2 rounded-lg text-[13.5px] font-medium cursor-pointer ${show === k ? 'bg-[#071C41] text-white' : 'bg-white border border-[#DCE6F2] text-[#071C41]'}`}>
            {l}
          </button>
        ))}
      </div>
      {msg && <p className="text-[14px] text-[#0690CF]">{msg}</p>}
      {show !== 'issued' ? (
        <ul className="space-y-2">
          {(show === 'ready' ? ready : progress).map(({ enrollment: e, check }) => (
            <li key={e.id} className="rounded-2xl border border-[#DCE6F2] bg-white p-4">
              <div className="flex flex-wrap items-center gap-3">
                <p className="flex-1 text-[14px]">
                  <b className="text-[#071C41]">{e.full_name}</b> · {e.course_title}
                  {check.scores?.overall != null && <span className="text-slate-500"> · grade {check.scores.overall}%</span>}
                </p>
                <button type="button" onClick={() => issue(e, !!check.eligible)} className={`${btn} ${check.eligible ? 'bg-emerald-600 text-white' : 'border border-[#DCE6F2] text-[#071C41]'}`}>
                  <Award className="w-4 h-4" /> {check.eligible ? 'Issue certificate' : 'Issue anyway…'}
                </button>
              </div>
              {!check.eligible && (
                <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px]">
                  {check.checks.map((c) => (
                    <li key={c.label} className={`inline-flex items-center gap-1 ${c.ok ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {c.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                      {c.label}
                      {c.detail ? ` (${c.detail})` : ''}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
          {!(show === 'ready' ? ready : progress).length && <p className="text-[14px] text-slate-500">Nobody here right now.</p>}
        </ul>
      ) : (
        <div className="rounded-2xl border border-[#DCE6F2] bg-white overflow-x-auto" tabIndex={0} role="region" aria-label="Table (scroll sideways on small screens)">
          <table className="w-full text-[13.5px] min-w-[40rem]">
            <thead className="bg-[#F7FAFD] text-left text-slate-500">
              <tr>
                {['Certificate', 'Student', 'Course', 'Grade', 'Issued', ''].map((h) => (
                  <th key={h} className="px-3 py-2.5 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {q.issued.map((e) => (
                <tr key={e.id} className="border-t border-[#EEF3F9]">
                  <td className="px-3 py-2.5 font-mono">
                    <a href={certificateUrl(e.certificate_no!)} target="_blank" rel="noopener" className="text-[#0690CF]">{e.certificate_no}</a>
                    {e.certificate_revoked_at && <span className="ml-2 font-sans text-[11.5px] font-semibold text-rose-600">revoked</span>}
                    {e.certificate_override && <span className="ml-2 font-sans text-[11.5px] text-amber-700" title={e.certificate_override}>issued with a reason</span>}
                  </td>
                  <td className="px-3 py-2.5">{e.full_name}</td>
                  <td className="px-3 py-2.5">{e.course_title}</td>
                  <td className="px-3 py-2.5">{e.certificate_grade || '—'}</td>
                  <td className="px-3 py-2.5">{fmtDate(e.certificate_issued_at)}</td>
                  <td className="px-3 py-2.5 text-right">
                    {isOwner && !e.certificate_revoked_at && (
                      <button type="button" onClick={() => revoke(e)} className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-rose-600 cursor-pointer">
                        <ShieldAlert className="w-3.5 h-3.5" /> Revoke
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------
interface Coupon {
  code: string;
  kind: 'percent' | 'amount';
  value: number;
  course_ids: string[] | null;
  bundles: boolean;
  max_uses: number | null;
  used: number;
  valid_until: string | null;
  active: boolean;
  note: string;
}
const useCourses = () => {
  const [list, setList] = useState<{ id: string; title: string; price: string }[]>([]);
  useEffect(() => {
    supabase!.from('courses').select('id,title,price').order('title').then(({ data }) => setList((data as typeof list) || []));
  }, []);
  return list;
};

const Coupons: React.FC = () => {
  const [rows, setRows] = useState<Coupon[] | null>(null);
  const [error, setError] = useState('');
  const courses = useCourses();
  const [draft, setDraft] = useState<Partial<Coupon>>({ kind: 'percent', value: 10, bundles: true, active: true });
  const load = useCallback(() => {
    supabase!.from('lms_coupons').select('*').order('created_at', { ascending: false }).then(({ data, error: e }) => (e ? setError(lmsError(e)) : setRows((data as Coupon[]) || [])));
  }, []);
  useEffect(load, [load]);
  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError('');
    const code = (draft.code || '').trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,30}$/.test(code)) return setError('Codes use 3–30 letters, numbers, - or _ (no spaces).');
    const { error: e } = await supabase!.from('lms_coupons').insert({
      code,
      kind: draft.kind,
      value: Number(draft.value),
      course_ids: draft.course_ids?.length ? draft.course_ids : null,
      bundles: draft.bundles,
      max_uses: draft.max_uses || null,
      valid_until: draft.valid_until || null,
      note: draft.note || '',
    });
    if (e) return setError(/duplicate/i.test(e.message) ? 'That code already exists.' : lmsError(e));
    setDraft({ kind: 'percent', value: 10, bundles: true, active: true });
    load();
  };
  const toggle = async (c: Coupon) => {
    await supabase!.from('lms_coupons').update({ active: !c.active }).eq('code', c.code);
    load();
  };
  return (
    <div className="space-y-5">
      <form onSubmit={create} className="rounded-2xl border border-[#DCE6F2] bg-white p-5 grid sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
        <label><span className={lbl}>Code</span><input className={`${input} uppercase`} value={draft.code || ''} onChange={(e) => setDraft({ ...draft, code: e.target.value.toUpperCase() })} placeholder="EARLY20" /></label>
        <label>
          <span className={lbl}>Discount</span>
          <span className="flex gap-2">
            <input type="number" min={1} className={input} value={draft.value ?? ''} onChange={(e) => setDraft({ ...draft, value: Number(e.target.value) })} />
            <select className={input} value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as Coupon['kind'] })}>
              <option value="percent">% off</option>
              <option value="amount">MWK off</option>
            </select>
          </span>
        </label>
        <label><span className={lbl}>Can be used</span><input type="number" min={1} className={input} value={draft.max_uses ?? ''} onChange={(e) => setDraft({ ...draft, max_uses: e.target.value ? Number(e.target.value) : null })} placeholder="Any number of times" /></label>
        <label><span className={lbl}>Valid until</span><input type="date" className={input} value={(draft.valid_until || '').slice(0, 10)} onChange={(e) => setDraft({ ...draft, valid_until: e.target.value ? `${e.target.value}T23:59:59` : null })} /></label>
        <label className="sm:col-span-2">
          <span className={lbl}>Only for these courses (leave empty for every course)</span>
          <select multiple className={`${input} h-28`} value={draft.course_ids || []} onChange={(e) => setDraft({ ...draft, course_ids: Array.from(e.target.selectedOptions).map((o) => o.value) })}>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.title}</option>
            ))}
          </select>
        </label>
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-[13.5px]"><input type="checkbox" checked={!!draft.bundles} onChange={(e) => setDraft({ ...draft, bundles: e.target.checked })} className="accent-[#0690CF]" /> Also on bundles</label>
          <input className={input} value={draft.note || ''} onChange={(e) => setDraft({ ...draft, note: e.target.value })} placeholder="Note (e.g. MUST students)" />
        </div>
        <button type="submit" className={`${btn} bg-[#0690CF] text-white`}><Plus className="w-4 h-4" /> Create coupon</button>
      </form>
      {error && <p className="text-[14px] text-rose-600">{error}</p>}
      {rows && (
        <div className="rounded-2xl border border-[#DCE6F2] bg-white overflow-x-auto" tabIndex={0} role="region" aria-label="Table (scroll sideways on small screens)">
          <table className="w-full text-[13.5px] min-w-[40rem]">
            <thead className="bg-[#F7FAFD] text-left text-slate-500">
              <tr>{['Code', 'Discount', 'For', 'Used', 'Valid until', 'Status'].map((h) => <th key={h} className="px-3 py-2.5 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.code} className="border-t border-[#EEF3F9]">
                  <td className="px-3 py-2.5 font-mono font-semibold">{c.code}{c.note && <span className="block font-sans font-normal text-[12px] text-slate-500">{c.note}</span>}</td>
                  <td className="px-3 py-2.5">{c.kind === 'percent' ? `${c.value}%` : mwk(c.value)}</td>
                  <td className="px-3 py-2.5 text-[12.5px]">{c.course_ids?.length ? `${c.course_ids.length} course${c.course_ids.length > 1 ? 's' : ''}` : 'All courses'}{c.bundles ? ' + bundles' : ''}</td>
                  <td className="px-3 py-2.5">{c.used}{c.max_uses ? ` / ${c.max_uses}` : ''}</td>
                  <td className="px-3 py-2.5">{c.valid_until ? fmtDate(c.valid_until) : 'No end'}</td>
                  <td className="px-3 py-2.5">
                    <button type="button" onClick={() => toggle(c)} className={`px-2.5 py-1 rounded-full text-[12px] font-semibold cursor-pointer ${c.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                      {c.active ? 'Active' : 'Switched off'}
                    </button>
                  </td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={6} className="px-3 py-6 text-center text-slate-500">No coupons yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------
interface BundleRow {
  id: string;
  title: string;
  description: string;
  course_ids: string[];
  price: number;
  active: boolean;
}
const Bundles: React.FC = () => {
  const [rows, setRows] = useState<BundleRow[] | null>(null);
  const [edit, setEdit] = useState<Partial<BundleRow> | null>(null);
  const [error, setError] = useState('');
  const courses = useCourses();
  const load = useCallback(() => {
    supabase!.from('lms_bundles').select('*').order('created_at', { ascending: false }).then(({ data }) => setRows((data as BundleRow[]) || []));
  }, []);
  useEffect(load, [load]);
  const listTotal = (ids: string[] = []) => courses.filter((c) => ids.includes(c.id)).reduce((s, c) => s + (Number(c.price.replace(/[^0-9.]/g, '')) || 0), 0);
  const save = async () => {
    if (!edit) return;
    setError('');
    if (!edit.title?.trim()) return setError('Give the bundle a name.');
    if ((edit.course_ids || []).length < 2) return setError('Choose at least two courses.');
    const row = { title: edit.title.trim(), description: edit.description || '', course_ids: edit.course_ids, price: Number(edit.price) || 0, active: edit.active ?? true };
    const { error: e } = edit.id ? await supabase!.from('lms_bundles').update(row).eq('id', edit.id) : await supabase!.from('lms_bundles').insert(row);
    if (e) return setError(lmsError(e));
    setEdit(null);
    load();
  };
  return (
    <div className="space-y-4">
      <p className="text-[13.5px] text-slate-500">Bundles appear on the Training page. One payment covers every course in the bundle.</p>
      {!edit && <button type="button" onClick={() => setEdit({ course_ids: [], active: true })} className={`${btn} bg-[#0690CF] text-white`}><Plus className="w-4 h-4" /> New bundle</button>}
      {edit && (
        <div className="rounded-2xl border border-[#DCE6F2] bg-white p-5 space-y-3">
          <div className="grid sm:grid-cols-[1fr_12rem] gap-3">
            <label><span className={lbl}>Name</span><input className={input} value={edit.title || ''} onChange={(e) => setEdit({ ...edit, title: e.target.value })} placeholder="GIS starter pack" /></label>
            <label><span className={lbl}>Bundle price (MWK)</span><input type="number" min={0} className={input} value={edit.price ?? ''} onChange={(e) => setEdit({ ...edit, price: Number(e.target.value) })} /></label>
          </div>
          <label className="block"><span className={lbl}>Short description</span><input className={input} value={edit.description || ''} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></label>
          <label className="block">
            <span className={lbl}>Courses (hold Ctrl to choose several) · separately {mwk(listTotal(edit.course_ids))}</span>
            <select multiple className={`${input} h-40`} value={edit.course_ids || []} onChange={(e) => setEdit({ ...edit, course_ids: Array.from(e.target.selectedOptions).map((o) => o.value) })}>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.title} ({c.price})</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 text-[13.5px]"><input type="checkbox" checked={edit.active ?? true} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} className="accent-[#0690CF]" /> Show on the Training page</label>
          {error && <p className="text-[14px] text-rose-600">{error}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={save} className={`${btn} bg-[#071C41] text-white`}>Save bundle</button>
            <button type="button" onClick={() => setEdit(null)} className={`${btn} text-slate-600`}>Cancel</button>
          </div>
        </div>
      )}
      <ul className="space-y-2">
        {rows?.map((b) => (
          <li key={b.id} className="rounded-2xl border border-[#DCE6F2] bg-white p-4 flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[14rem]">
              <p className="font-semibold text-[14.5px] text-[#071C41]">{b.title} {!b.active && <span className="text-[12px] text-slate-500">(hidden)</span>}</p>
              <p className="text-[12.5px] text-slate-500">{b.course_ids.length} courses · {mwk(b.price)} instead of {mwk(listTotal(b.course_ids))}</p>
            </div>
            <button type="button" onClick={() => setEdit(b)} className={`${btn} border border-[#DCE6F2]`}>Edit</button>
            <button type="button" onClick={async () => { if (window.confirm('Delete this bundle? Registrations already made keep their courses.')) { await supabase!.from('lms_bundles').delete().eq('id', b.id); load(); } }} className={`${btn} text-rose-600`} aria-label="Delete bundle"><Trash2 className="w-4 h-4" /></button>
          </li>
        ))}
      </ul>
    </div>
  );
};

// ---------------------------------------------------------------------
const GroupEnrol: React.FC = () => {
  const courses = useCourses();
  const [course, setCourse] = useState('');
  const [cohorts, setCohorts] = useState<{ id: string; name: string }[]>([]);
  const [cohort, setCohort] = useState('');
  const [org, setOrg] = useState('');
  const [list, setList] = useState('');
  const [paid, setPaid] = useState(true);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ name: string; email: string; token: string }[] | null>(null);
  useEffect(() => {
    if (!course) return setCohorts([]);
    supabase!.from('lms_cohorts').select('id,name').eq('course_id', course).then(({ data }) => setCohorts((data as typeof cohorts) || []));
  }, [course]);
  const people = list
    .split('\n')
    .map((l) => l.split(/[,;\t]/).map((x) => x.trim()))
    .filter((p) => p[0])
    .map((p) => ({ name: p[0], email: p[1] || '', phone: p[2] || '' }));
  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const r = await rpc<{ name: string; email: string; token: string }[]>('lms_group_enrol', {
        p_course: course,
        p_cohort: cohort || null,
        p_group: org,
        p_people: people,
        p_paid: paid,
        p_amount_each: amount ? Number(amount) : null,
      });
      setResult(r);
    } catch (e) {
      setError(lmsError(e));
    } finally {
      setBusy(false);
    }
  };
  if (result) {
    const text = result.map((r) => `${r.name} <${r.email}>: ${siteLink(studentUrl(r.token))}`).join('\n');
    return (
      <div className="space-y-4">
        <p className="rounded-2xl bg-emerald-50 border border-emerald-100 p-4 text-emerald-800">{result.length} people enrolled for {org}. Send each person their own link: they open it, then press “Save to my account” to start learning.</p>
        <textarea readOnly value={text} rows={Math.min(14, result.length + 1)} className={`${input} font-mono text-[12.5px]`} />
        <div className="flex gap-2">
          <button type="button" onClick={() => navigator.clipboard?.writeText(text)} className={`${btn} bg-[#071C41] text-white`}><Copy className="w-4 h-4" /> Copy all links</button>
          <button type="button" onClick={() => { setResult(null); setList(''); }} className={`${btn} border border-[#DCE6F2]`}>Enrol another group</button>
        </div>
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-[#DCE6F2] bg-white p-5 space-y-4 max-w-3xl">
      <p className="text-[13.5px] text-slate-500">For organisations paying for their staff. Each person gets their own registration and private link. (Links are used instead of matching email addresses, so nobody can take someone else's place.)</p>
      <div className="grid sm:grid-cols-2 gap-3">
        <label><span className={lbl}>Course</span>
          <select className={input} value={course} onChange={(e) => setCourse(e.target.value)}>
            <option value="">Choose a course…</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </label>
        <label><span className={lbl}>Organisation or group</span><input className={input} value={org} onChange={(e) => setOrg(e.target.value)} placeholder="e.g. Ministry of Lands, Blantyre office" /></label>
        {cohorts.length > 0 && (
          <label><span className={lbl}>Class group</span>
            <select className={input} value={cohort} onChange={(e) => setCohort(e.target.value)}>
              <option value="">None</option>
              {cohorts.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
          </label>
        )}
        <label><span className={lbl}>Price per person (MWK, optional)</span><input type="number" min={0} className={input} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Course price" /></label>
      </div>
      <label className="block">
        <span className={lbl}>People: one per line, as “Full name, email, phone”</span>
        <textarea className={`${input} font-mono text-[13px]`} rows={8} value={list} onChange={(e) => setList(e.target.value)} placeholder={'Thoko Banda, thoko@lands.gov.mw, 0999 123 456\nJames Phiri, jphiri@lands.gov.mw'} />
      </label>
      <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} className="accent-[#0690CF]" /> The organisation has paid (open the course straight away)</label>
      {error && <p className="text-[14px] text-rose-600">{error}</p>}
      <button type="button" disabled={busy || !course || !org.trim() || !people.length} onClick={submit} className={`${btn} bg-[#0690CF] text-white`}>
        {busy && <Loader2 className="w-4 h-4 animate-spin" />} Enrol {people.length || ''} {people.length === 1 ? 'person' : 'people'}
      </button>
    </div>
  );
};

// ---------------------------------------------------------------------
const Settings: React.FC = () => {
  const [s, setS] = useState<Record<string, string | number> | null>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    supabase!.from('lms_settings').select('*').eq('id', 1).maybeSingle().then(({ data }) => setS((data as Record<string, string | number>) || {}));
  }, []);
  if (!s) return <Loader2 className="w-6 h-6 animate-spin text-[#0690CF]" />;
  const save = async () => {
    const { error: e } = await supabase!
      .from('lms_settings')
      .update({ academy_name: s.academy_name, signatory_name: s.signatory_name, signatory_title: s.signatory_title, payment_instructions: s.payment_instructions, refund_window_days: Number(s.refund_window_days) || 14, updated_at: new Date().toISOString() })
      .eq('id', 1);
    setMsg(e ? lmsError(e) : 'Saved.');
  };
  const f = (k: string, l: string, area = false, hint = '') => (
    <label className="block">
      <span className={lbl}>{l}</span>
      {area ? <textarea className={input} rows={3} value={String(s[k] ?? '')} onChange={(e) => setS({ ...s, [k]: e.target.value })} /> : <input className={input} value={String(s[k] ?? '')} onChange={(e) => setS({ ...s, [k]: e.target.value })} />}
      {hint && <span className="block mt-1 text-[12px] text-slate-500">{hint}</span>}
    </label>
  );
  return (
    <div className="max-w-2xl space-y-4">
      {f('academy_name', 'Academy name (on certificates)')}
      <div className="grid sm:grid-cols-2 gap-4">
        {f('signatory_name', 'Certificate signed by')}
        {f('signatory_title', 'Their title')}
      </div>
      {f('payment_instructions', 'Payment instructions shown to students', true, 'Shown on the student page next to “Report my payment”. The mobile money and bank details themselves come from Site Settings.')}
      {f('refund_window_days', 'Refund requests allowed for (days after payment)')}
      <button type="button" onClick={save} className={`${btn} bg-[#071C41] text-white`}>Save</button>
      {msg && <span className="ml-3 text-[14px] text-[#0690CF]">{msg}</span>}
      <p className="text-[12.5px] text-slate-500">New certificates use these details. Certificates already issued keep the signatory they were issued with.</p>
    </div>
  );
};

// ---------------------------------------------------------------------
interface AuditRow {
  id: number;
  at: string;
  actor_name: string;
  action: string;
  entity: string;
  entity_id: string;
  course_id: string | null;
  details: Record<string, { from: unknown; to: unknown }>;
}
const ENTITY: Record<string, string> = {
  registration: 'Registration',
  course: 'Course',
  account: 'Account',
  instructor_assignment: 'Instructor assignment',
  submission_mark: 'Assignment mark',
  quiz_mark: 'Quiz mark',
  coupon: 'Coupon',
  course_item: 'Course content',
};
const Audit: React.FC = () => {
  const [rows, setRows] = useState<AuditRow[] | null>(null);
  const [entity, setEntity] = useState('');
  useEffect(() => {
    let q = supabase!.from('lms_audit').select('*').order('at', { ascending: false }).limit(300);
    if (entity) q = q.eq('entity', entity);
    q.then(({ data }) => setRows((data as AuditRow[]) || []));
  }, [entity]);
  const show = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v).slice(0, 60) : String(v).slice(0, 60));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <select className="px-3 py-2 rounded-lg border border-[#DCE6F2] text-[13.5px] bg-white" value={entity} onChange={(e) => setEntity(e.target.value)} aria-label="Filter">
          <option value="">Everything</option>
          {Object.entries(ENTITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <p className="text-[13px] text-slate-500">The last 300 changes. Entries cannot be edited or deleted from the website.</p>
      </div>
      {!rows ? (
        <Loader2 className="w-6 h-6 animate-spin text-[#0690CF]" />
      ) : (
        <div className="rounded-2xl border border-[#DCE6F2] bg-white overflow-x-auto" tabIndex={0} role="region" aria-label="Table (scroll sideways on small screens)">
          <table className="w-full text-[13px] min-w-[48rem]">
            <thead className="bg-[#F7FAFD] text-left text-slate-500">
              <tr>{['When', 'Who', 'What', 'Changes'].map((h) => <th key={h} className="px-3 py-2.5 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-[#EEF3F9] align-top">
                  <td className="px-3 py-2 whitespace-nowrap text-slate-500">{fmtDate(r.at, true)}</td>
                  <td className="px-3 py-2">{r.actor_name || 'system'}</td>
                  <td className="px-3 py-2">{ENTITY[r.entity] || r.entity} {r.action === 'insert' ? 'created' : r.action === 'delete' ? 'deleted' : 'changed'}{r.course_id ? <span className="block text-[12px] text-slate-400">{r.course_id}</span> : null}</td>
                  <td className="px-3 py-2">
                    {Object.entries(r.details || {}).map(([k, v]) => (
                      <span key={k} className="block"><span className="text-slate-500">{k.replace(/_/g, ' ')}:</span> {show(v.from)} → <b>{show(v.to)}</b></span>
                    ))}
                  </td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={4} className="px-3 py-6 text-center text-slate-500">Nothing recorded yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------
interface HealthData {
  checked_at: string;
  files: { file: string; what: string; ok: boolean }[];
  exposed_functions: string[];
  tables_without_rls: string[];
  db_bytes: number;
  db_limit_bytes: number;
  storage: { bucket: string; files: number; bytes: number }[];
  storage_limit_bytes: number;
  largest_tables: { table: string; bytes: number; rows: number }[];
  accounts: number;
  errors_open: number;
  errors_24h: number;
  rate_hits_24h: number;
  last_backup: { at: string; size_bytes: number; note: string } | null;
  backups: { id: number; at: string; ok: boolean; size_bytes: number | null; note: string; kind: string }[];
}
interface ErrorRow {
  id: number;
  first_at: string;
  last_at: string;
  count: number;
  page: string;
  message: string;
  detail: string;
  user_agent: string;
  resolved: boolean;
}
const size = (b?: number | null) =>
  b == null ? '—' : b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : b < 1024 ** 3 ? `${(b / 1024 ** 2).toFixed(1)} MB` : `${(b / 1024 ** 3).toFixed(2)} GB`;

const Meter: React.FC<{ label: string; used: number; limit: number; hint: string }> = ({ label, used, limit, hint }) => {
  const pct = Math.min(100, (used / limit) * 100);
  const tone = pct >= 85 ? 'bg-rose-500' : pct >= 65 ? 'bg-amber-500' : 'bg-emerald-500';
  return (
    <div className="rounded-2xl border border-[#DCE6F2] bg-white p-4">
      <p className="text-[12.5px] text-slate-500">{label}</p>
      <p className="mt-1 font-display font-bold text-[20px] text-[#071C41]">
        {size(used)} <span className="text-[13px] font-normal text-slate-500">of {size(limit)}</span>
      </p>
      <div className="mt-2 h-2 rounded-full bg-[#EEF3F9]" role="meter" aria-label={label} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <div className={`h-2 rounded-full ${tone}`} style={{ width: `${Math.max(pct, 1)}%` }} />
      </div>
      <p className="mt-1.5 text-[12px] text-slate-500">{hint}</p>
    </div>
  );
};

const Health: React.FC<{ isOwner: boolean }> = ({ isOwner }) => {
  const [h, setH] = useState<HealthData | null>(null);
  const [errors, setErrors] = useState<ErrorRow[] | null>(null);
  const [showResolved, setShowResolved] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setError('');
    rpc<HealthData>('app_health').then(setH).catch((e) => setError(/app_health/.test(String(e?.message || e)) ? 'Run supabase/lms-phase4.sql in the Supabase SQL Editor to switch this page on.' : lmsError(e)));
    let q = supabase!.from('app_errors').select('*').order('last_at', { ascending: false }).limit(100);
    if (!showResolved) q = q.eq('resolved', false);
    q.then(({ data }) => setErrors((data as ErrorRow[]) || []));
  }, [showResolved]);
  useEffect(load, [load]);
  const resolve = async (ids: number[]) => {
    await supabase!.from('app_errors').update({ resolved: true }).in('id', ids);
    load();
  };
  if (error) return <p className="rounded-2xl bg-amber-50 border border-amber-100 p-5 text-amber-800">{error}</p>;
  if (!h) return <Loader2 className="w-6 h-6 animate-spin text-[#0690CF]" />;
  const missing = h.files.filter((f) => !f.ok);
  const storageUsed = h.storage.reduce((a, b) => a + Number(b.bytes || 0), 0);
  const backupAgeH = h.last_backup ? (Date.now() - new Date(h.last_backup.at).getTime()) / 36e5 : null;
  const problems: string[] = [];
  if (missing.length) problems.push(`${missing.length} database file${missing.length > 1 ? 's are' : ' is'} not installed (see below).`);
  if (h.exposed_functions.length || h.tables_without_rls.length) problems.push('Some database parts are not locked. Run supabase/lms-phase4.sql again in the SQL Editor.');
  if (backupAgeH == null) problems.push('No backup recorded yet. Set up the nightly backup (docs/BACKUP-AND-RECOVERY.md).');
  else if (backupAgeH > 48) problems.push(`The last backup is ${Math.round(backupAgeH / 24)} days old. Check GitHub → Actions → Nightly database and file backup.`);
  if (h.db_bytes / h.db_limit_bytes > 0.85) problems.push('The database is close to the Free-plan limit.');
  if (storageUsed / h.storage_limit_bytes > 0.85) problems.push('File storage is close to the Free-plan limit.');

  return (
    <div className="space-y-8">
      <div className={`rounded-2xl p-5 flex gap-3 ${problems.length ? 'bg-amber-50 border border-amber-100 text-amber-900' : 'bg-emerald-50 border border-emerald-100 text-emerald-900'}`}>
        {problems.length ? <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" /> : <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />}
        <div className="flex-1">
          <p className="font-semibold">{problems.length ? 'Needs attention' : 'Everything looks fine'}</p>
          {problems.length > 0 && (
            <ul className="mt-1 list-disc pl-5 text-[14px] space-y-0.5">
              {problems.map((p) => <li key={p}>{p}</li>)}
            </ul>
          )}
          <p className="mt-1 text-[12.5px] opacity-80">Checked {fmtDate(h.checked_at, true)}</p>
        </div>
        <button type="button" onClick={load} className={`${btn} self-start border border-current/20`} aria-label="Check again">
          <RefreshCw className="w-4 h-4" /> Check again
        </button>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Meter label="Database" used={h.db_bytes} limit={h.db_limit_bytes} hint="Supabase Free plan: 500 MB" />
        <Meter label="Uploaded files" used={storageUsed} limit={h.storage_limit_bytes} hint="Free plan: 1 GB, 50 MB per file" />
        <div className="rounded-2xl border border-[#DCE6F2] bg-white p-4">
          <p className="text-[12.5px] text-slate-500">Last backup</p>
          <p className="mt-1 font-display font-bold text-[20px] text-[#071C41]">{h.last_backup ? fmtDate(h.last_backup.at, true) : 'None yet'}</p>
          <p className="mt-1.5 text-[12px] text-slate-500">{h.last_backup ? `${size(h.last_backup.size_bytes)} encrypted · kept 30 days` : 'Set up in GitHub (see the guide)'}</p>
        </div>
        <div className="rounded-2xl border border-[#DCE6F2] bg-white p-4">
          <p className="text-[12.5px] text-slate-500">Website errors (24 hours)</p>
          <p className="mt-1 font-display font-bold text-[20px] text-[#071C41]">{h.errors_24h}</p>
          <p className="mt-1.5 text-[12px] text-slate-500">{h.errors_open} not resolved · {h.accounts} accounts · {h.rate_hits_24h} rate-limited actions</p>
        </div>
      </div>

      <section>
        <h3 className="font-display font-semibold text-[16px] text-[#071C41]">Database files installed</h3>
        <p className="text-[13px] text-slate-500">Each file in the supabase folder adds part of the website. Run any missing one in the Supabase SQL Editor, then run lms-phase4.sql again.</p>
        <ul className="mt-3 rounded-2xl border border-[#DCE6F2] bg-white divide-y divide-[#EEF3F9]">
          {h.files.map((f) => (
            <li key={f.file} className="px-4 py-2.5 flex items-center gap-3 text-[13.5px]">
              {f.ok ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-label="Installed" /> : <XCircle className="w-4 h-4 text-rose-600 shrink-0" aria-label="Missing" />}
              <span className="font-mono text-[12.5px] text-[#071C41]">{f.file}</span>
              <span className="text-slate-500">{f.what}</span>
              {!f.ok && <span className="ml-auto text-[12px] font-semibold text-rose-600">Not installed</span>}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="font-display font-semibold text-[16px] text-[#071C41]">Website errors</h3>
          <label className="flex items-center gap-1.5 text-[13px] text-slate-600">
            <input type="checkbox" checked={showResolved} onChange={(e) => setShowResolved(e.target.checked)} className="accent-[#0690CF]" /> Show resolved
          </label>
          {!!errors?.filter((e) => !e.resolved).length && (
            <button type="button" onClick={() => resolve(errors.filter((e) => !e.resolved).map((e) => e.id))} className="ml-auto text-[13px] font-semibold text-[#0690CF] cursor-pointer">
              Mark all as resolved
            </button>
          )}
        </div>
        <p className="text-[13px] text-slate-500">Errors that happened in visitors' browsers. The same error is counted, not repeated. Send the details to whoever maintains the website.</p>
        {!errors ? (
          <Loader2 className="mt-3 w-5 h-5 animate-spin text-[#0690CF]" />
        ) : !errors.length ? (
          <p className="mt-3 rounded-2xl border border-[#DCE6F2] bg-white p-5 text-[14px] text-slate-500">No errors. Good.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {errors.map((e) => (
              <li key={e.id} className={`rounded-2xl border border-[#DCE6F2] bg-white p-4 ${e.resolved ? 'opacity-60' : ''}`}>
                <div className="flex flex-wrap items-start gap-3">
                  <div className="flex-1 min-w-[14rem]">
                    <p className="font-mono text-[12.5px] text-rose-700 break-words">{e.message}</p>
                    <p className="mt-1 text-[12.5px] text-slate-500">
                      {e.page || '—'} · {e.count} time{e.count > 1 ? 's' : ''} · last {fmtDate(e.last_at, true)}
                    </p>
                  </div>
                  <button type="button" onClick={() => setOpen(open === e.id ? null : e.id)} className="text-[13px] font-semibold text-[#071C41] cursor-pointer" aria-expanded={open === e.id}>
                    {open === e.id ? 'Hide details' : 'Details'}
                  </button>
                  {!e.resolved && (
                    <button type="button" onClick={() => resolve([e.id])} className="text-[13px] font-semibold text-emerald-700 cursor-pointer">
                      Resolved
                    </button>
                  )}
                </div>
                {open === e.id && (
                  <pre className="mt-3 max-h-60 overflow-auto rounded-xl bg-[#F7FAFD] p-3 text-[11.5px] whitespace-pre-wrap break-words text-slate-700">
                    {`First seen: ${fmtDate(e.first_at, true)}\nBrowser: ${e.user_agent}\n\n${e.detail || '(no details)'}`}
                  </pre>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid lg:grid-cols-2 gap-6">
        <section>
          <h3 className="font-display font-semibold text-[16px] text-[#071C41]">Backups</h3>
          <ul className="mt-3 rounded-2xl border border-[#DCE6F2] bg-white divide-y divide-[#EEF3F9]">
            {h.backups.map((b) => (
              <li key={b.id} className="px-4 py-2.5 flex items-center gap-3 text-[13px]">
                {b.ok ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-label="Succeeded" /> : <XCircle className="w-4 h-4 text-rose-600 shrink-0" aria-label="Failed" />}
                <span className="text-[#071C41]">{fmtDate(b.at, true)}</span>
                <span className="text-slate-500 truncate">{b.ok ? size(b.size_bytes) : b.note}</span>
              </li>
            ))}
            {!h.backups.length && <li className="px-4 py-4 text-[13.5px] text-slate-500">No backups recorded yet.</li>}
          </ul>
          {isOwner && (
            <p className="mt-2 text-[12.5px] text-slate-500">
              Backups are encrypted and kept for 30 days in GitHub → Actions → “Nightly database and file backup”. The restore steps are in docs/BACKUP-AND-RECOVERY.md.
            </p>
          )}
        </section>
        <section>
          <h3 className="font-display font-semibold text-[16px] text-[#071C41]">What takes the most space</h3>
          <ul className="mt-3 rounded-2xl border border-[#DCE6F2] bg-white divide-y divide-[#EEF3F9]">
            {h.storage.map((s) => (
              <li key={`b-${s.bucket}`} className="px-4 py-2.5 flex items-center gap-3 text-[13px]">
                <span className="text-[#071C41]">Files: {s.bucket}</span>
                <span className="ml-auto text-slate-500">{s.files} files · {size(s.bytes)}</span>
              </li>
            ))}
            {h.largest_tables.slice(0, 6).map((t) => (
              <li key={t.table} className="px-4 py-2.5 flex items-center gap-3 text-[13px]">
                <span className="font-mono text-[12.5px] text-[#071C41]">{t.table}</span>
                <span className="ml-auto text-slate-500">{size(t.bytes)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------
export const AcademyPanel: React.FC<{ isOwner: boolean }> = ({ isOwner }) => {
  const [sub, setSub] = useState<Sub>('overview');
  const subs: [Sub, string][] = [
    ['overview', 'Overview'],
    ['todo', 'To do'],
    ['certificates', 'Certificates'],
    ['coupons', 'Coupons'],
    ['bundles', 'Bundles'],
    ['group', 'Group enrolment'],
    ['settings', 'Settings'],
    ['audit', 'Audit log'],
    ['health', 'System health'],
  ];
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-6">
        {subs.map(([k, l]) => (
          <button key={k} type="button" onClick={() => setSub(k)} className={`px-3.5 py-2 rounded-lg text-[13.5px] font-semibold cursor-pointer ${sub === k ? 'bg-[#071C41] text-white' : 'bg-white border border-[#DCE6F2] text-[#071C41]'}`}>
            {l}
          </button>
        ))}
        <a href="builder.html" className="ml-auto text-[13.5px] font-semibold text-[#0690CF]">Course builder →</a>
      </div>
      {sub === 'overview' && <Overview />}
      {sub === 'todo' && <ToDo isOwner={isOwner} />}
      {sub === 'certificates' && <Certificates isOwner={isOwner} />}
      {sub === 'coupons' && <Coupons />}
      {sub === 'bundles' && <Bundles />}
      {sub === 'group' && <GroupEnrol />}
      {sub === 'settings' && <Settings />}
      {sub === 'audit' && <Audit />}
      {sub === 'health' && <Health isOwner={isOwner} />}
    </div>
  );
};
