import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock, Loader2, RotateCcw, XCircle } from 'lucide-react';
import { fmtDate } from '../../lib/auth';
import { QuestionImage } from './QuestionEditor';
import {
  lmsError,
  OpenItem,
  PlayerQuestion,
  QuizResult,
  QuizSession,
  saveAnswers,
  startQuiz,
  submitQuiz,
} from '../../lib/lms';

// =====================================================================
// A quiz or examination: intro → questions (timer, autosave) → result.
// Marking happens on the server; the answer key only arrives after
// submitting, and only if the instructor allows review.
// =====================================================================

type Answers = Record<string, unknown>;
const btn = 'inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-[14.5px] font-semibold transition-colors cursor-pointer disabled:opacity-60';

const TYPE_HINT: Record<string, string> = {
  single: 'Choose one answer',
  multi: 'Choose all that apply',
  truefalse: 'True or false',
  matching: 'Match each item on the left',
  fill: 'Type the missing word or phrase',
  short: 'Write a short answer',
  essay: 'Write your answer',
};

const QuestionInput: React.FC<{ q: PlayerQuestion; value: unknown; onChange: (v: unknown) => void }> = ({ q, value, onChange }) => {
  const opts = Array.isArray(q.options) ? q.options : [];
  if (q.type === 'single')
    return (
      <div className="space-y-2" role="radiogroup">
        {opts.map((o) => (
          <label key={o.id} className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${value === o.id ? 'border-[#0690CF] bg-[#EBF4FF]' : 'border-[#DCE6F2] hover:border-[#9CC9F0]'}`}>
            <input type="radio" name={q.id} checked={value === o.id} onChange={() => onChange(o.id)} className="mt-1 accent-[#0690CF]" />
            <span className="text-[14.5px] text-[#1F2E4A]">{o.text}</span>
          </label>
        ))}
      </div>
    );
  if (q.type === 'multi') {
    const set = new Set(Array.isArray(value) ? (value as string[]) : []);
    return (
      <div className="space-y-2">
        {opts.map((o) => (
          <label key={o.id} className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${set.has(o.id) ? 'border-[#0690CF] bg-[#EBF4FF]' : 'border-[#DCE6F2] hover:border-[#9CC9F0]'}`}>
            <input
              type="checkbox"
              checked={set.has(o.id)}
              onChange={() => {
                const n = new Set(set);
                if (n.has(o.id)) n.delete(o.id);
                else n.add(o.id);
                onChange([...n]);
              }}
              className="mt-1 accent-[#0690CF]"
            />
            <span className="text-[14.5px] text-[#1F2E4A]">{o.text}</span>
          </label>
        ))}
      </div>
    );
  }
  if (q.type === 'truefalse')
    return (
      <div className="flex gap-3">
        {[true, false].map((v) => (
          <button
            key={String(v)}
            type="button"
            onClick={() => onChange(v)}
            aria-pressed={value === v}
            className={`flex-1 py-3 rounded-xl border text-[14.5px] font-semibold cursor-pointer ${value === v ? 'border-[#0690CF] bg-[#EBF4FF] text-[#0690CF]' : 'border-[#DCE6F2] text-[#1F2E4A] hover:border-[#9CC9F0]'}`}
          >
            {v ? 'True' : 'False'}
          </button>
        ))}
      </div>
    );
  if (q.type === 'matching' && !Array.isArray(q.options)) {
    const pairs = (value && typeof value === 'object' ? value : {}) as Record<string, string>;
    return (
      <div className="space-y-2.5">
        {q.options.left.map((l) => (
          <div key={l.id} className="grid sm:grid-cols-2 gap-2 items-center">
            <span className="text-[14.5px] text-[#1F2E4A] font-medium">{l.text}</span>
            <select
              value={pairs[l.id] || ''}
              onChange={(e) => onChange({ ...pairs, [l.id]: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl border border-[#D6E4F3] bg-white text-[14px] cursor-pointer"
              aria-label={`Match for ${l.text}`}
            >
              <option value="">Choose…</option>
              {(q.options as { right: { id: string; text: string }[] }).right.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.text}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
    );
  }
  if (q.type === 'fill')
    return (
      <input
        value={(value as string) || ''}
        onChange={(e) => onChange(e.target.value)}
        className="w-full sm:w-80 px-3.5 py-2.5 rounded-xl border border-[#D6E4F3] text-[14.5px] focus:outline-none focus:border-[#0690CF]"
        aria-label="Your answer"
      />
    );
  return (
    <textarea
      value={(value as string) || ''}
      onChange={(e) => onChange(e.target.value)}
      rows={q.type === 'essay' ? 8 : 3}
      className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6E4F3] text-[14.5px] focus:outline-none focus:border-[#0690CF]"
      aria-label="Your answer"
    />
  );
};

const answered = (q: PlayerQuestion, v: unknown) => {
  if (v === undefined || v === null || v === '') return false;
  if (Array.isArray(v)) return v.length > 0;
  if (q.type === 'matching' && typeof v === 'object') return Object.values(v as object).filter(Boolean).length > 0;
  return true;
};

const answerText = (v: unknown, options: unknown): string => {
  const find = (id: string) => {
    const list = Array.isArray(options) ? options : [];
    return (list.find((o: { id: string; text: string }) => o.id === id) as { text: string } | undefined)?.text || id;
  };
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (Array.isArray(v)) return v.map((x) => find(String(x))).join(', ');
  if (typeof v === 'string') return Array.isArray(options) ? find(v) : v;
  if (v && typeof v === 'object') return '(matching answers)';
  return 'No answer';
};

const keyText = (type: string, answer: Record<string, unknown> | null, options: unknown) => {
  if (!answer) return '';
  if (type === 'truefalse') return answer.correct ? 'True' : 'False';
  if (type === 'single' || type === 'multi') return answerText(answer.correct, options);
  if (type === 'fill' || type === 'short') return ((answer.accepted as string[]) || []).join(' / ');
  if (type === 'matching' && options && typeof options === 'object' && !Array.isArray(options)) {
    const o = options as { left: { id: string; text: string }[]; right: { id: string; text: string }[] };
    const pairs = (answer.pairs || {}) as Record<string, string>;
    return o.left.map((l) => `${l.text} → ${o.right.find((r) => r.id === pairs[l.id])?.text || '?'}`).join('; ');
  }
  return '';
};

interface Props {
  item: OpenItem;
  /** the student passed / finished: refresh the outline */
  onFinished: () => void;
  /** jump back to the module's first lesson */
  onReview?: () => void;
}

export const QuizRunner: React.FC<Props> = ({ item, onFinished, onReview }) => {
  const s = item.settings;
  const [session, setSession] = useState<QuizSession | null>(null);
  const [answers, setAnswers] = useState<Answers>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [left, setLeft] = useState<number | null>(null);
  const saveTimer = useRef(0);
  const submitted = useRef(false);

  const pass = s.pass_mark ?? 70;
  const allowed = s.attempts || 0;
  const used = item.attempts.filter((a) => a.status !== 'in_progress').length;
  const passedBefore = item.attempts.some((a) => a.passed);
  const waiting = item.attempts.some((a) => a.status === 'needs_grading');
  const inProgress = item.attempts.find((a) => a.status === 'in_progress');
  const preview = item.role === 'teacher';

  const begin = async () => {
    setBusy(true);
    setError('');
    try {
      const ses = await startQuiz(item.id);
      submitted.current = false;
      setSession(ses);
      setAnswers(ses.answers || {});
      setResult(null);
    } catch (e) {
      setError(lmsError(e));
    } finally {
      setBusy(false);
    }
  };

  const finish = useCallback(
    async (final: Answers) => {
      if (!session || submitted.current) return;
      submitted.current = true;
      setBusy(true);
      setError('');
      try {
        const r = await submitQuiz(session.attempt_id, final);
        setResult(r);
        setSession(null);
        onFinished();
      } catch (e) {
        submitted.current = false;
        setError(lmsError(e));
      } finally {
        setBusy(false);
      }
    },
    [session, onFinished]
  );

  // countdown; submit automatically when time is up
  useEffect(() => {
    if (!session?.deadline) return setLeft(null);
    const end = new Date(session.deadline).getTime();
    const t = window.setInterval(() => {
      const ms = end - Date.now();
      setLeft(Math.max(0, Math.round(ms / 1000)));
      if (ms <= 0) {
        window.clearInterval(t);
        finish(answersRef.current);
      }
    }, 1000);
    return () => window.clearInterval(t);
  }, [session, finish]);

  const answersRef = useRef<Answers>({});
  answersRef.current = answers;

  const setAnswer = (qid: string, v: unknown) => {
    const next = { ...answers, [qid]: v };
    setAnswers(next);
    setSaved('Saving…');
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      if (!session) return;
      saveAnswers(session.attempt_id, next)
        .then(() => setSaved(`Saved ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`))
        .catch(() => setSaved('Not saved: check your connection'));
    }, 800);
  };

  // ---------- result ----------
  if (result) {
    const pending = result.status === 'needs_grading';
    const canRetry = !result.passed && !pending && (result.attempts_allowed === 0 || result.attempts_used < result.attempts_allowed);
    return (
      <div className="space-y-6">
        <div className={`rounded-2xl p-6 border ${pending ? 'bg-amber-50 border-amber-100' : result.passed ? 'bg-emerald-50 border-emerald-100' : 'bg-rose-50 border-rose-100'}`}>
          <div className="flex items-start gap-3">
            {pending ? <Clock className="w-7 h-7 text-amber-600 shrink-0" /> : result.passed ? <CheckCircle2 className="w-7 h-7 text-emerald-600 shrink-0" /> : <XCircle className="w-7 h-7 text-rose-600 shrink-0" />}
            <div>
              <h3 className="font-display font-bold text-[22px] text-[#071C41]">
                {pending ? 'Submitted: waiting for your instructor' : result.passed ? `Passed with ${result.percent}%` : `Not passed yet: ${result.percent}%`}
              </h3>
              <p className="mt-1 text-[14.5px] text-[#1F2E4A]">
                {pending
                  ? 'Some answers are written answers. Your instructor will mark them, and the next part of the course opens when you pass.'
                  : result.passed
                    ? 'Well done. The next part of the course is now open.'
                    : `You need ${result.pass_mark}% to pass. Go back over this module's lessons, then try again.`}
              </p>
              {!pending && (
                <p className="mt-1 text-[13px] text-slate-600">
                  Score {result.score} of {result.max_score}
                  {result.attempts_allowed ? ` · attempt ${result.attempts_used} of ${result.attempts_allowed}` : ''}
                </p>
              )}
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            {!result.passed && !pending && onReview && (
              <button type="button" onClick={onReview} className={`${btn} bg-white border border-[#DCE6F2] text-[#071C41]`}>
                Review the lessons
              </button>
            )}
            {canRetry && (
              <button type="button" onClick={begin} disabled={busy} className={`${btn} bg-[#0690CF] text-white hover:bg-[#057bb1]`}>
                <RotateCcw className="w-4 h-4" />
                Try again
              </button>
            )}
            {!canRetry && !result.passed && !pending && <p className="text-[14px] text-rose-700 self-center">You have used all your attempts. Please contact your instructor.</p>}
          </div>
        </div>
        {result.review.length > 0 && (
          <div className="space-y-3">
            <h4 className="font-display font-semibold text-[16px] text-[#071C41]">Your answers</h4>
            {result.review.map((r, i) => (
              <div key={r.id} className="rounded-2xl border border-[#DCE6F2] bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-[14.5px] text-[#071C41] font-medium">
                    {i + 1}. {r.prompt}
                  </p>
                  <span className={`shrink-0 text-[12.5px] font-semibold ${r.correct === true ? 'text-emerald-600' : r.correct === false ? 'text-rose-600' : 'text-amber-600'}`}>
                    {r.points === null ? 'To be marked' : `${r.points}/${r.max}`}
                  </span>
                </div>
                <p className="mt-1.5 text-[13.5px] text-slate-600">Your answer: {answerText(r.your_answer, r.options)}</p>
                {result.show_key && r.correct === false && keyText(r.type, r.answer, r.options) && (
                  <p className="mt-1 text-[13.5px] text-emerald-700">Correct answer: {keyText(r.type, r.answer, r.options)}</p>
                )}
                {result.show_key && r.explanation && <p className="mt-1.5 text-[13.5px] text-slate-600 italic">{r.explanation}</p>}
              </div>
            ))}
            {!result.show_key && <p className="text-[13px] text-slate-500">Correct answers are shown once you pass, as your instructor has set for this quiz.</p>}
          </div>
        )}
      </div>
    );
  }

  // ---------- questions ----------
  if (session) {
    const total = session.questions.length;
    const done = session.questions.filter((q) => answered(q, answers[q.id])).length;
    return (
      <div>
        <div className="sticky top-[4.25rem] z-10 -mx-1 px-1 py-3 bg-[#F7FAFD]/95 backdrop-blur flex items-center justify-between gap-3 border-b border-[#E3EBF5]">
          <span className="text-[13.5px] text-slate-600">
            {done} of {total} answered {saved && <span className="text-slate-400">· {saved}</span>}
          </span>
          {left !== null && (
            <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[14px] font-semibold tabular-nums ${left < 120 ? 'bg-rose-50 text-rose-700' : 'bg-white text-[#071C41] border border-[#DCE6F2]'}`} aria-live="polite">
              <Clock className="w-4 h-4" />
              {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
            </span>
          )}
        </div>
        {session.resumed && <p className="mt-4 text-[13.5px] text-[#0690CF]">Welcome back: your saved answers are below.</p>}
        <ol className="mt-5 space-y-5">
          {session.questions.map((q, i) => (
            <li key={q.id} className="rounded-2xl border border-[#DCE6F2] bg-white p-5">
              <p className="text-[12.5px] text-slate-500">
                Question {i + 1} · {q.points} mark{q.points === 1 ? '' : 's'} · {TYPE_HINT[q.type]}
              </p>
              <p className="mt-1.5 text-[15.5px] text-[#071C41] font-medium whitespace-pre-line">{q.prompt}</p>
              {q.image_url && <QuestionImage src={q.image_url} className="mt-3 max-h-80 rounded-xl border border-[#DCE6F2]" />}
              <div className="mt-4">
                <QuestionInput q={q} value={answers[q.id]} onChange={(v) => setAnswer(q.id, v)} />
              </div>
            </li>
          ))}
        </ol>
        {error && <p className="mt-4 text-[14px] text-rose-600">{error}</p>}
        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (done < total && !window.confirm(`You have answered ${done} of ${total} questions. Submit anyway?`)) return;
              finish(answers);
            }}
            className={`${btn} bg-[#0690CF] text-white hover:bg-[#057bb1]`}
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            Submit answers
          </button>
          <span className="text-[13px] text-slate-500">Answers save as you go.</span>
        </div>
      </div>
    );
  }

  // ---------- intro ----------
  const last = item.attempts.find((a) => a.status !== 'in_progress');
  return (
    <div className="space-y-5">
      {item.summary && <p className="text-[15px] leading-relaxed text-[#1F2E4A]">{item.summary}</p>}
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          ['Questions', item.question_count ? String(s.draw || item.question_count) : 'Not added yet'],
          ['Pass mark', `${pass}%`],
          ['Time limit', s.time_limit_min ? `${s.time_limit_min} minutes` : 'None'],
          ['Attempts', allowed ? `${used} of ${allowed} used` : `${used} used · no limit`],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-white border border-[#DCE6F2] p-3">
            <dt className="text-[12px] text-slate-500">{k}</dt>
            <dd className="mt-0.5 font-semibold text-[14.5px] text-[#071C41]">{v}</dd>
          </div>
        ))}
      </dl>
      {passedBefore && <p className="flex items-center gap-2 text-[14.5px] text-emerald-700 font-medium"><CheckCircle2 className="w-5 h-5" /> You passed this quiz.</p>}
      {waiting && <p className="text-[14.5px] text-amber-700">Your last attempt is waiting for your instructor to mark the written answers.</p>}
      {last && !passedBefore && !waiting && (
        <p className="text-[14.5px] text-rose-700">
          Last attempt: {last.percent ?? 0}% on {fmtDate(last.submitted_at, true)}. You need {pass}% to pass.
        </p>
      )}
      {last?.feedback && <p className="text-[14px] text-slate-600">Instructor feedback: {last.feedback}</p>}
      {error && <p className="text-[14px] text-rose-600">{error}</p>}
      {(!passedBefore || preview) && !waiting && (
        <button type="button" onClick={begin} disabled={busy || !item.question_count} className={`${btn} bg-[#0690CF] text-white hover:bg-[#057bb1]`}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          {inProgress ? 'Continue quiz' : used ? 'Try again' : preview ? 'Try the quiz (preview)' : 'Start quiz'}
        </button>
      )}
      {!item.question_count && <p className="text-[13.5px] text-slate-500">This quiz has no questions yet.</p>}
      {s.time_limit_min ? <p className="text-[13px] text-slate-500">The timer starts when you begin and keeps running if you leave the page.</p> : null}
    </div>
  );
};
