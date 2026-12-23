import React, { useCallback, useEffect, useState } from 'react';
import { Award, CheckCircle2, Download, Loader2, XCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { certificateUrl } from '../../lib/courses';
import { fmtDate } from '../../lib/auth';
import { KIND_LABEL, ItemKind, lmsError, rpc } from '../../lib/lms';
import type { CertCheck } from './CertificateProgress';

// =====================================================================
// Builder → Results: every student's grade parts, what is missing for
// the certificate, approval and sign-off, a CSV export, and course
// statistics (how many students finished each step, quiz pass rates).
// =====================================================================

interface Row {
  enrollment_id: string;
  name: string;
  email: string;
  phone: string;
  cohort: string | null;
  group: string;
  status: string;
  approval: string;
  last_seen: string | null;
  cert: CertCheck;
  certificate_no: string | null;
  certificate_revoked?: boolean;
}
interface Report {
  students: number;
  funnel: { id: string; title: string; kind: ItemKind; mandatory: boolean; done: number }[];
  quizzes: { id: string; title: string; attempts: number; pass_rate: number | null; avg: number | null; first_try_pass: number | null }[];
  rows: Row[];
}

const csvCell = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const CourseResults: React.FC<{ course: string; courseTitle: string; signoff: boolean }> = ({ course, courseTitle, signoff }) => {
  const [r, setR] = useState<Report | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [cohort, setCohort] = useState('');

  const load = useCallback(() => {
    rpc<Report>('lms_course_report', { p_course: course }).then(setR).catch((e) => setError(lmsError(e)));
  }, [course]);
  useEffect(load, [load]);

  const act = async (id: string, fn: () => Promise<unknown>, done: string) => {
    setBusy(id);
    setMsg('');
    try {
      await fn();
      setMsg(done);
      load();
    } catch (e) {
      setMsg(lmsError(e));
    } finally {
      setBusy('');
    }
  };

  if (error) return <p className="text-rose-600 text-[14px]">{error}</p>;
  if (!r) return <Loader2 className="w-6 h-6 animate-spin text-[#0690CF]" />;

  const cohorts = [...new Set(r.rows.map((x) => x.cohort).filter(Boolean))] as string[];
  const rows = r.rows.filter((x) => !cohort || x.cohort === cohort);

  const exportCsv = () => {
    const head = ['Name', 'Email', 'Phone', 'Class group', 'Organisation', 'Status', 'Progress', 'Quiz average %', 'Assignments %', 'Project %', 'Final exam %', 'Overall %', 'Certificate requirements met', 'Certificate no', 'Last active'];
    const lines = rows.map((x) => {
      const prog = x.cert.checks.find((c) => c.label.startsWith('All required'))?.detail || '';
      return [x.name, x.email, x.phone, x.cohort || '', x.group, x.status, prog, x.cert.scores?.quiz_avg ?? '', x.cert.scores?.assignments_avg ?? '', x.cert.scores?.project ?? '', x.cert.scores?.exam ?? '', x.cert.scores?.overall ?? '',
        x.cert.lms ? `${x.cert.checks.filter((c) => c.ok).length}/${x.cert.checks.length}` : '', x.certificate_no || '', x.last_seen ? fmtDate(x.last_seen) : ''].map(csvCell).join(',');
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([[head.join(','), ...lines].join('\n')], { type: 'text/csv' }));
    a.download = `${courseTitle.replace(/[^\w ]+/g, '').trim().replace(/\s+/g, '-')}-results.csv`;
    a.click();
  };

  return (
    <div className="space-y-8">
      <section>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="flex-1 font-display font-semibold text-[17px] text-[#071C41]">Students and certificates ({rows.length})</h3>
          {cohorts.length > 0 && (
            <select value={cohort} onChange={(e) => setCohort(e.target.value)} className="px-3 py-2 rounded-lg border border-[#DCE6F2] text-[13.5px] bg-white" aria-label="Class group">
              <option value="">All class groups</option>
              {cohorts.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          )}
          <button type="button" onClick={exportCsv} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#DCE6F2] bg-white text-[13.5px] font-semibold text-[#071C41] cursor-pointer">
            <Download className="w-4 h-4" /> Download CSV
          </button>
        </div>
        {msg && <p className="mt-2 text-[14px] text-[#0690CF]">{msg}</p>}
        {!rows.length ? (
          <p className="mt-3 rounded-2xl border border-dashed border-[#C9D7E8] p-8 text-center text-[14px] text-slate-500">No registrations yet.</p>
        ) : (
          <div className="mt-3 rounded-2xl border border-[#DCE6F2] bg-white overflow-x-auto" tabIndex={0} role="region" aria-label="Table (scroll sideways on small screens)">
            <table className="w-full text-[13.5px] min-w-[52rem]">
              <thead className="bg-[#F7FAFD] text-left text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Student</th>
                  <th className="px-4 py-2.5 font-medium">Quizzes</th>
                  <th className="px-4 py-2.5 font-medium">Assignments</th>
                  <th className="px-4 py-2.5 font-medium">Project</th>
                  <th className="px-4 py-2.5 font-medium">Exam</th>
                  <th className="px-4 py-2.5 font-medium">Overall</th>
                  <th className="px-4 py-2.5 font-medium">Certificate</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((x) => {
                  const s = x.cert.scores || {};
                  const missing = x.cert.checks?.filter((c) => !c.ok) || [];
                  const pct = (n?: number | null) => (n == null ? '—' : `${n}%`);
                  return (
                    <tr key={x.enrollment_id} className="border-t border-[#EEF3F9] align-top">
                      <td className="px-4 py-3">
                        <span className="block font-medium text-[#071C41]">{x.name}</span>
                        <span className="block text-[12px] text-slate-500">{[x.email, x.cohort, x.group].filter(Boolean).join(' · ')}</span>
                        {x.status === 'registered' && <span className="text-[12px] text-amber-700">Not paid yet</span>}
                        {x.approval === 'pending' && (
                          <span className="mt-1 flex items-center gap-2 text-[12px]">
                            <span className="text-amber-700">Waiting for approval</span>
                            <button type="button" disabled={!!busy} onClick={() => act(x.enrollment_id, () => rpc('lms_set_approval', { p_enrollment: x.enrollment_id, p_approve: true }), `${x.name} approved.`)} className="font-semibold text-emerald-700 cursor-pointer">Approve</button>
                            <button type="button" disabled={!!busy} onClick={() => act(x.enrollment_id, () => rpc('lms_set_approval', { p_enrollment: x.enrollment_id, p_approve: false }), `${x.name} not approved.`)} className="font-semibold text-rose-600 cursor-pointer">Decline</button>
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">{pct(s.quiz_avg)}</td>
                      <td className="px-4 py-3">{pct(s.assignments_avg)}</td>
                      <td className="px-4 py-3">{pct(s.project)}</td>
                      <td className="px-4 py-3">{pct(s.exam)}</td>
                      <td className="px-4 py-3 font-semibold text-[#071C41]">{pct(s.overall)}</td>
                      <td className="px-4 py-3 min-w-[14rem]">
                        {x.certificate_no ? (
                          <a href={certificateUrl(x.certificate_no)} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                            <Award className="w-4 h-4" /> {x.certificate_no}
                            {x.certificate_revoked && <span className="text-[11.5px] font-semibold text-rose-600">revoked</span>}
                          </a>
                        ) : !x.cert.lms ? (
                          <span className="text-slate-400">—</span>
                        ) : x.cert.eligible ? (
                          <button type="button" disabled={!!busy} onClick={() => act(x.enrollment_id, () => rpc('lms_issue_certificate', { p_enrollment: x.enrollment_id, p_override: '' }), `Certificate issued to ${x.name}.`)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[12.5px] font-semibold cursor-pointer">
                            <CheckCircle2 className="w-4 h-4" /> Issue certificate
                          </button>
                        ) : (
                          <details>
                            <summary className="cursor-pointer text-slate-600">
                              {x.cert.checks.length - missing.length}/{x.cert.checks.length} requirements met
                            </summary>
                            <ul className="mt-1 space-y-0.5 text-[12px] text-slate-500">
                              {missing.map((m) => (
                                <li key={m.label} className="flex gap-1">
                                  <XCircle className="w-3.5 h-3.5 mt-0.5 text-rose-400 shrink-0" />
                                  {m.label}
                                  {m.detail ? ` (${m.detail})` : ''}
                                </li>
                              ))}
                            </ul>
                          </details>
                        )}
                        {signoff && !x.certificate_no && x.cert.lms && x.cert.checks.some((c) => c.label === 'Instructor sign-off' && !c.ok) && (
                          <button
                            type="button"
                            disabled={!!busy}
                            onClick={() =>
                              act(x.enrollment_id, async () => {
                                const { error: e } = await supabase!.rpc('set_course_grade', { p_enrollment: x.enrollment_id, p_grade: s.overall != null ? `${s.overall}%` : '', p_comment: '', p_completed: true });
                                if (e) throw e;
                              }, `Signed off ${x.name}.`)
                            }
                            className="mt-2 block text-[12.5px] font-semibold text-[#0690CF] cursor-pointer"
                          >
                            Sign off as complete
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h3 className="font-display font-semibold text-[17px] text-[#071C41]">How far students get</h3>
        <p className="text-[13px] text-slate-500">Paid students who have finished each step ({r.students} in total). A sharp drop shows where students get stuck.</p>
        <ul className="mt-3 rounded-2xl border border-[#DCE6F2] bg-white p-4 space-y-1.5 max-h-[28rem] overflow-y-auto" tabIndex={0} aria-label="How far students get, step by step">
          {r.funnel.map((f) => {
            const pct = r.students ? Math.round((f.done / r.students) * 100) : 0;
            return (
              <li key={f.id} className="grid grid-cols-[minmax(0,1fr)_10rem_3rem] items-center gap-3 text-[12.5px]">
                <span className="truncate text-[#1F2E4A]">
                  <span className="text-slate-400">{KIND_LABEL[f.kind]} · </span>
                  {f.title}
                </span>
                <span className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <span className="block h-full bg-[#0690CF]" style={{ width: `${pct}%` }} />
                </span>
                <span className="text-right text-slate-600">{pct}%</span>
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <h3 className="font-display font-semibold text-[17px] text-[#071C41]">Quizzes</h3>
        <div className="mt-3 rounded-2xl border border-[#DCE6F2] bg-white overflow-x-auto" tabIndex={0} role="region" aria-label="Table (scroll sideways on small screens)">
          <table className="w-full text-[13.5px] min-w-[36rem]">
            <thead className="bg-[#F7FAFD] text-left text-slate-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">Quiz</th>
                <th className="px-4 py-2.5 font-medium">Attempts</th>
                <th className="px-4 py-2.5 font-medium">Average</th>
                <th className="px-4 py-2.5 font-medium">Pass rate</th>
                <th className="px-4 py-2.5 font-medium">Passed first time</th>
              </tr>
            </thead>
            <tbody>
              {r.quizzes.map((q) => (
                <tr key={q.id} className="border-t border-[#EEF3F9]">
                  <td className="px-4 py-2.5 text-[#071C41]">{q.title}</td>
                  <td className="px-4 py-2.5">{q.attempts}</td>
                  <td className="px-4 py-2.5">{q.avg == null ? '—' : `${q.avg}%`}</td>
                  <td className={`px-4 py-2.5 ${q.pass_rate != null && q.pass_rate < 50 ? 'text-rose-600 font-semibold' : ''}`}>{q.pass_rate == null ? '—' : `${q.pass_rate}%`}</td>
                  <td className="px-4 py-2.5">{q.first_try_pass == null ? '—' : `${q.first_try_pass}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[12.5px] text-slate-500">A quiz most students fail may need clearer lessons or a reworded question.</p>
      </section>
    </div>
  );
};
