import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Inbox, Loader2, RotateCcw } from 'lucide-react';
import { fmtDate } from '../../lib/auth';
import { FileRef, lmsError, rpc, RubricRow } from '../../lib/lms';
import { DownloadFile } from './WorkPanel';

// =====================================================================
// Marking centre: assignment / project submissions and quiz attempts
// with written answers. Every decision is saved by the database
// (lms_grade_work / lms_grade_attempt), which checks the instructor
// teaches this course.
// =====================================================================

interface QueueSub {
  id: string;
  item_title: string;
  kind: string;
  student: string;
  attempt_no: number;
  body: string;
  link_url: string;
  files: FileRef[];
  status: 'submitted' | 'revision' | 'graded' | 'approved';
  late: boolean;
  score: number | null;
  max_score: number | null;
  feedback: string;
  rubric: RubricRow[] | null;
  rubric_scores: Record<string, number>;
  submitted_at: string;
}
interface QueueAttempt {
  id: string;
  item_title: string;
  student: string;
  submitted_at: string;
  results: Record<string, { points: number | null; max: number; correct: boolean | null }>;
  answers: Record<string, unknown>;
  questions: { id: string; type: string; prompt: string; points: number; answer: Record<string, unknown>; explanation: string }[];
}

const input = 'w-full px-3 py-2 rounded-lg border border-[#D6E4F3] text-[14px] focus:outline-none focus:border-[#0690CF]';
const STATUS: Record<QueueSub['status'], [string, string]> = {
  submitted: ['To mark', 'bg-sky-50 text-[#0690CF]'],
  revision: ['Revision requested', 'bg-amber-50 text-amber-700'],
  graded: ['Marked', 'bg-violet-50 text-violet-700'],
  approved: ['Approved', 'bg-emerald-50 text-emerald-700'],
};

const SubmissionCard: React.FC<{ s: QueueSub; onDone: () => void }> = ({ s, onDone }) => {
  const max = s.max_score ?? 100;
  const rubric = s.rubric || [];
  const [rub, setRub] = useState<Record<string, number>>(s.rubric_scores || {});
  const [score, setScore] = useState<string>(s.score != null ? String(s.score) : '');
  const [feedback, setFeedback] = useState(s.feedback || '');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [open, setOpen] = useState(s.status === 'submitted');

  // rubric marks add up to the score (each criterion is marked out of its weight)
  const rubricTotal = rubric.length ? Object.values(rub).reduce((a, b) => a + (Number(b) || 0), 0) : null;
  const effective = rubricTotal !== null && Object.keys(rub).length ? String(Math.round((rubricTotal / 100) * max * 10) / 10) : score;

  const decide = async (decision: 'grade' | 'approve' | 'revision') => {
    setBusy(decision);
    setError('');
    try {
      await rpc('lms_grade_work', {
        p_submission: s.id,
        p_score: effective === '' ? null : Number(effective),
        p_feedback: feedback,
        p_decision: decision,
        p_rubric: rub,
      });
      onDone();
    } catch (e) {
      setError(lmsError(e));
    } finally {
      setBusy('');
    }
  };

  return (
    <article className="rounded-2xl border border-[#DCE6F2] bg-white">
      <button type="button" onClick={() => setOpen((o) => !o)} className="w-full flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3.5 text-left cursor-pointer">
        <span className="font-semibold text-[14.5px] text-[#071C41]">{s.student}</span>
        <span className="text-[13.5px] text-slate-600">{s.item_title}</span>
        <span className="text-[12.5px] text-slate-400">
          submission {s.attempt_no} · {fmtDate(s.submitted_at, true)}
          {s.late ? ' · late' : ''}
        </span>
        <span className="flex-1" />
        <span className={`px-2.5 py-1 rounded-full text-[12px] font-semibold ${STATUS[s.status][1]}`}>{STATUS[s.status][0]}</span>
      </button>
      {open && (
        <div className="px-5 pb-5 space-y-4 border-t border-[#EEF3F9] pt-4">
          {s.body && <p className="text-[14px] text-[#1F2E4A] whitespace-pre-line rounded-xl bg-[#F7FAFD] p-3.5">{s.body}</p>}
          {s.link_url && (
            <a href={s.link_url} target="_blank" rel="noopener noreferrer" className="text-[13.5px] text-[#0690CF] break-all">
              {s.link_url}
            </a>
          )}
          {!!s.files.length && (
            <div className="flex flex-wrap gap-2">
              {s.files.map((f) => (
                <DownloadFile key={f.path} f={f} />
              ))}
            </div>
          )}
          {rubric.length > 0 && (
            <table className="w-full text-[13.5px]">
              <thead className="text-slate-500 text-left">
                <tr>
                  <th className="py-1.5 font-medium">Criterion</th>
                  <th className="py-1.5 font-medium w-32">Mark (out of weight)</th>
                </tr>
              </thead>
              <tbody>
                {rubric.map((r) => (
                  <tr key={r.criterion} className="border-t border-[#EEF3F9]">
                    <td className="py-2 pr-3">
                      <span className="font-medium text-[#071C41]">{r.criterion}</span>
                      {r.evidence && <span className="block text-[12.5px] text-slate-500">{r.evidence}</span>}
                    </td>
                    <td className="py-2">
                      <input
                        type="number"
                        min={0}
                        max={r.weight}
                        step={0.5}
                        value={rub[r.criterion] ?? ''}
                        onChange={(e) => setRub({ ...rub, [r.criterion]: Math.min(r.weight, Math.max(0, Number(e.target.value))) })}
                        className="w-20 px-2 py-1.5 rounded-lg border border-[#D6E4F3]"
                        aria-label={`${r.criterion} mark`}
                      />{' '}
                      <span className="text-slate-400">/ {r.weight}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="grid sm:grid-cols-[10rem_1fr] gap-3">
            <label>
              <span className="block text-[12.5px] font-medium text-slate-600 mb-1">Score (out of {max})</span>
              <input
                type="number"
                min={0}
                max={max}
                value={effective}
                readOnly={rubricTotal !== null && Object.keys(rub).length > 0}
                onChange={(e) => setScore(e.target.value)}
                className={input}
              />
            </label>
            <label>
              <span className="block text-[12.5px] font-medium text-slate-600 mb-1">Feedback for the student</span>
              <textarea rows={3} value={feedback} onChange={(e) => setFeedback(e.target.value)} className={input} />
            </label>
          </div>
          {error && <p className="text-[13.5px] text-rose-600">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => decide('approve')} disabled={!!busy} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-[13.5px] font-semibold cursor-pointer disabled:opacity-60">
              {busy === 'approve' ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              Approve
            </button>
            <button type="button" onClick={() => decide('grade')} disabled={!!busy || effective === ''} className="px-4 py-2.5 rounded-xl bg-[#071C41] text-white text-[13.5px] font-semibold cursor-pointer disabled:opacity-60">
              {busy === 'grade' ? 'Saving…' : 'Save mark'}
            </button>
            <button type="button" onClick={() => decide('revision')} disabled={!!busy} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-amber-300 text-amber-800 text-[13.5px] font-semibold cursor-pointer disabled:opacity-60">
              <RotateCcw className="w-4 h-4" />
              Ask for a revision
            </button>
          </div>
          <p className="text-[12.5px] text-slate-500">
            Approve: the work passes and the student moves on. Save mark: records the score (it passes if it reaches the pass mark). Revision: sends it back with your feedback.
          </p>
        </div>
      )}
    </article>
  );
};

const AttemptCard: React.FC<{ a: QueueAttempt; onDone: () => void }> = ({ a, onDone }) => {
  const manual = a.questions.filter((q) => a.results[q.id]?.points === null || a.results[q.id]?.points === undefined);
  const [pts, setPts] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async () => {
    setBusy(true);
    setError('');
    try {
      await rpc('lms_grade_attempt', {
        p_attempt: a.id,
        p_points: Object.fromEntries(Object.entries(pts).filter(([, v]) => v !== '').map(([k, v]) => [k, Number(v)])),
        p_feedback: feedback,
      });
      onDone();
    } catch (e) {
      setError(lmsError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <article className="rounded-2xl border border-[#DCE6F2] bg-white p-5 space-y-4">
      <p className="flex flex-wrap gap-x-3 text-[14px]">
        <span className="font-semibold text-[#071C41]">{a.student}</span>
        <span className="text-slate-600">{a.item_title}</span>
        <span className="text-slate-400 text-[12.5px]">{fmtDate(a.submitted_at, true)}</span>
      </p>
      {manual.map((q) => (
        <div key={q.id} className="rounded-xl bg-[#F7FAFD] p-4">
          <p className="text-[14px] font-medium text-[#071C41]">{q.prompt}</p>
          <p className="mt-2 text-[14px] text-[#1F2E4A] whitespace-pre-line">{String(a.answers[q.id] ?? '') || <em className="text-slate-400">No answer</em>}</p>
          {q.explanation && <p className="mt-2 text-[12.5px] text-slate-500">Model answer / notes: {q.explanation}</p>}
          <label className="mt-3 inline-flex items-center gap-2 text-[13px] text-slate-600">
            Marks
            <input type="number" min={0} max={q.points} step={0.5} value={pts[q.id] ?? ''} onChange={(e) => setPts({ ...pts, [q.id]: e.target.value })} className="w-20 px-2 py-1.5 rounded-lg border border-[#D6E4F3]" />
            of {q.points}
          </label>
        </div>
      ))}
      <textarea rows={2} value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="Feedback for the student (optional)" className={input} />
      {error && <p className="text-[13.5px] text-rose-600">{error}</p>}
      <button type="button" onClick={save} disabled={busy || manual.some((q) => (pts[q.id] ?? '') === '')} className="px-4 py-2.5 rounded-xl bg-[#071C41] text-white text-[13.5px] font-semibold cursor-pointer disabled:opacity-50">
        {busy ? 'Saving…' : 'Save marks'}
      </button>
    </article>
  );
};

export const MarkingPanel: React.FC<{ course: string; onCount?: (n: number) => void }> = ({ course, onCount }) => {
  const [data, setData] = useState<{ submissions: QueueSub[]; attempts: QueueAttempt[] } | null>(null);
  const [error, setError] = useState('');
  const [show, setShow] = useState<'todo' | 'all'>('todo');
  const load = useCallback(() => {
    rpc<{ submissions: QueueSub[]; attempts: QueueAttempt[] }>('lms_marking_queue', { p_course: course })
      .then((d) => {
        setData(d);
        onCount?.(d.submissions.filter((s) => s.status === 'submitted').length + d.attempts.length);
      })
      .catch((e) => setError(lmsError(e)));
  }, [course, onCount]);
  useEffect(load, [load]);

  if (error) return <p className="text-rose-600 text-[14px]">{error}</p>;
  if (!data) return <Loader2 className="w-6 h-6 animate-spin text-[#0690CF]" />;
  const subs = show === 'todo' ? data.submissions.filter((s) => s.status === 'submitted') : data.submissions;
  const empty = !subs.length && !data.attempts.length;
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        {(['todo', 'all'] as const).map((k) => (
          <button key={k} type="button" onClick={() => setShow(k)} className={`px-3.5 py-2 rounded-lg text-[13.5px] font-medium cursor-pointer ${show === k ? 'bg-[#071C41] text-white' : 'bg-white border border-[#DCE6F2] text-[#071C41]'}`}>
            {k === 'todo' ? 'Waiting for me' : 'All latest submissions'}
          </button>
        ))}
      </div>
      {empty && (
        <div className="rounded-2xl border border-dashed border-[#C9D7E8] p-10 text-center">
          <Inbox className="w-8 h-8 mx-auto text-slate-300" />
          <p className="mt-2 font-semibold text-[#071C41]">Nothing waiting to be marked.</p>
          <p className="text-[13.5px] text-slate-500">New assignments, projects and written quiz answers appear here.</p>
        </div>
      )}
      {data.attempts.map((a) => (
        <AttemptCard key={a.id} a={a} onDone={load} />
      ))}
      {subs.map((s) => (
        <SubmissionCard key={`${s.id}-${s.status}`} s={s} onDone={load} />
      ))}
    </div>
  );
};

interface StudentRow {
  user_id: string;
  name: string;
  email: string;
  status: string;
  done: number;
  total: number;
  last_seen: string | null;
  failed_quizzes: number;
  pending: number;
}

export const StudentsPanel: React.FC<{ course: string }> = ({ course }) => {
  const [rows, setRows] = useState<StudentRow[] | null>(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'all' | 'inactive' | 'struggling' | 'pending' | 'completed'>('all');
  useEffect(() => {
    rpc<StudentRow[]>('lms_course_students', { p_course: course }).then(setRows).catch((e) => setError(lmsError(e)));
  }, [course]);
  if (error) return <p className="text-rose-600 text-[14px]">{error}</p>;
  if (!rows) return <Loader2 className="w-6 h-6 animate-spin text-[#0690CF]" />;
  const twoWeeks = Date.now() - 14 * 86400000;
  const is = {
    inactive: (r: StudentRow) => r.done < r.total && (!r.last_seen || new Date(r.last_seen).getTime() < twoWeeks),
    struggling: (r: StudentRow) => r.failed_quizzes > 0,
    pending: (r: StudentRow) => r.pending > 0,
    completed: (r: StudentRow) => r.total > 0 && r.done === r.total,
  };
  const shown = filter === 'all' ? rows : rows.filter(is[filter]);
  const labels: [typeof filter, string][] = [
    ['all', `All (${rows.length})`],
    ['inactive', `Inactive 14+ days (${rows.filter(is.inactive).length})`],
    ['struggling', `Failed a quiz (${rows.filter(is.struggling).length})`],
    ['pending', `Work to mark (${rows.filter(is.pending).length})`],
    ['completed', `Completed (${rows.filter(is.completed).length})`],
  ];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {labels.map(([k, l]) => (
          <button key={k} type="button" onClick={() => setFilter(k)} className={`px-3 py-1.5 rounded-lg text-[13px] font-medium cursor-pointer ${filter === k ? 'bg-[#071C41] text-white' : 'bg-white border border-[#DCE6F2] text-[#071C41]'}`}>
            {l}
          </button>
        ))}
      </div>
      {!rows.length ? (
        <p className="rounded-2xl border border-dashed border-[#C9D7E8] p-8 text-center text-[14px] text-slate-500">No paid students on this course yet.</p>
      ) : (
        <div className="rounded-2xl border border-[#DCE6F2] bg-white overflow-x-auto">
          <table className="w-full text-[13.5px] min-w-[38rem]">
            <thead className="bg-[#F7FAFD] text-left text-slate-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">Student</th>
                <th className="px-4 py-2.5 font-medium">Progress</th>
                <th className="px-4 py-2.5 font-medium">Last active</th>
                <th className="px-4 py-2.5 font-medium">Needs attention</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const pct = r.total ? Math.round((r.done / r.total) * 100) : 0;
                return (
                  <tr key={r.user_id} className="border-t border-[#EEF3F9]">
                    <td className="px-4 py-3">
                      <span className="block font-medium text-[#071C41]">{r.name}</span>
                      <span className="block text-[12px] text-slate-500">{r.email}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-2">
                        <span className="w-24 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <span className="block h-full bg-[#0690CF]" style={{ width: `${pct}%` }} />
                        </span>
                        {pct}%
                      </span>
                      <span className="text-[12px] text-slate-500">
                        {r.done}/{r.total} steps
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{r.last_seen ? fmtDate(r.last_seen) : 'Not started'}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {[r.failed_quizzes ? `${r.failed_quizzes} quiz not passed` : '', r.pending ? `${r.pending} to mark` : ''].filter(Boolean).join(' · ') || '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
