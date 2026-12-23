import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2, Upload, X } from 'lucide-react';
import { DbQuestion, fileUrl, newId, QuestionType, safeName, uploadFile } from '../../lib/lms';

// =====================================================================
// Editing one quiz / exam question and its answer key.
// image_url is either an https link or "lms:<path>" for an image
// uploaded to the private bucket (shown to students through a short link).
// =====================================================================

export const QUESTION_TYPES: { type: QuestionType; label: string }[] = [
  { type: 'single', label: 'Multiple choice (one answer)' },
  { type: 'multi', label: 'Multiple select (several answers)' },
  { type: 'truefalse', label: 'True or false' },
  { type: 'matching', label: 'Matching' },
  { type: 'fill', label: 'Fill in the blank' },
  { type: 'short', label: 'Short answer' },
  { type: 'essay', label: 'Essay (marked by you)' },
];

type Opt = { id: string; text: string };

export const blankQuestion = (type: QuestionType): Pick<DbQuestion, 'type' | 'prompt' | 'options' | 'answer' | 'points' | 'explanation' | 'image_url'> => {
  if (type === 'single' || type === 'multi') {
    const opts = [
      { id: newId(), text: '' },
      { id: newId(), text: '' },
      { id: newId(), text: '' },
    ];
    return { type, prompt: '', options: opts, answer: { correct: [] }, points: 1, explanation: '', image_url: '' };
  }
  if (type === 'truefalse') return { type, prompt: '', options: [], answer: { correct: true }, points: 1, explanation: '', image_url: '' };
  if (type === 'matching') {
    const l = [newId(), newId(), newId()];
    const r = [newId(), newId(), newId()];
    return {
      type,
      prompt: 'Match each item to its description.',
      options: { left: l.map((id) => ({ id, text: '' })), right: r.map((id) => ({ id, text: '' })) },
      answer: { pairs: Object.fromEntries(l.map((id, i) => [id, r[i]])) },
      points: 3,
      explanation: '',
      image_url: '',
    };
  }
  if (type === 'fill' || type === 'short') return { type, prompt: '', options: [], answer: { accepted: [] }, points: 1, explanation: '', image_url: '' };
  return { type, prompt: '', options: [], answer: {}, points: 5, explanation: '', image_url: '' };
};

/** is the answer key complete enough to mark automatically? */
export const questionProblem = (q: DbQuestion): string => {
  if (!q.prompt.trim()) return 'Write the question.';
  if (q.type === 'single' || q.type === 'multi') {
    const opts = (q.options as Opt[]) || [];
    if (opts.filter((o) => o.text.trim()).length < 2) return 'Add at least two answers.';
    if (!((q.answer.correct as string[]) || []).length) return 'Tick the correct answer.';
  }
  if (q.type === 'matching') {
    const o = q.options as { left: Opt[]; right: Opt[] };
    if (o.left.some((x) => !x.text.trim()) || o.right.some((x) => !x.text.trim())) return 'Fill in every pair.';
  }
  if (q.type === 'fill' && !((q.answer.accepted as string[]) || []).length) return 'Add the accepted answer.';
  return '';
};

const input = 'w-full px-3 py-2 rounded-lg border border-[#D6E4F3] text-[14px] focus:outline-none focus:border-[#0690CF]';

export const QuestionImage: React.FC<{ src: string; className?: string }> = ({ src, className = '' }) => {
  const [url, setUrl] = useState(src.startsWith('lms:') ? '' : src);
  useEffect(() => {
    if (!src.startsWith('lms:')) return setUrl(src);
    fileUrl(src.slice(4)).then(setUrl).catch(() => setUrl(''));
  }, [src]);
  return url ? <img src={url} alt="" className={className} /> : null;
};

interface Props {
  q: DbQuestion;
  index: number;
  count: number;
  folder: string;
  onChange: (q: DbQuestion) => void;
  onMove: (d: number) => void;
  onDelete: () => void;
}

export const QuestionEditor: React.FC<Props> = ({ q, index, count, folder, onChange, onMove, onDelete }) => {
  const set = (patch: Partial<DbQuestion>) => onChange({ ...q, ...patch });
  const [uploading, setUploading] = useState(false);
  const problem = questionProblem(q);

  let answerUi: React.ReactNode = null;
  if (q.type === 'single' || q.type === 'multi') {
    const opts = (q.options as Opt[]) || [];
    const correct = new Set((q.answer.correct as string[]) || []);
    answerUi = (
      <div className="space-y-2">
        <p className="text-[12.5px] text-slate-500">Answers: tick the {q.type === 'single' ? 'correct one' : 'correct ones'}.</p>
        {opts.map((o, i) => (
          <div key={o.id} className="flex items-center gap-2">
            <input
              type={q.type === 'single' ? 'radio' : 'checkbox'}
              name={`c-${q.id}`}
              checked={correct.has(o.id)}
              onChange={() => {
                const n = q.type === 'single' ? new Set([o.id]) : new Set(correct);
                if (q.type === 'multi') {
                  if (n.has(o.id)) n.delete(o.id);
                  else n.add(o.id);
                }
                set({ answer: { correct: [...n] } });
              }}
              aria-label={`Answer ${i + 1} is correct`}
              className="accent-emerald-600 w-4 h-4"
            />
            <input className={input} value={o.text} onChange={(e) => set({ options: opts.map((x) => (x.id === o.id ? { ...x, text: e.target.value } : x)) })} placeholder={`Answer ${i + 1}`} />
            <button
              type="button"
              onClick={() => set({ options: opts.filter((x) => x.id !== o.id), answer: { correct: [...correct].filter((x) => x !== o.id) } })}
              aria-label="Remove answer"
              className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
        <button type="button" onClick={() => set({ options: [...opts, { id: newId(), text: '' }] })} className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#0690CF] cursor-pointer">
          <Plus className="w-4 h-4" /> Add answer
        </button>
      </div>
    );
  } else if (q.type === 'truefalse') {
    answerUi = (
      <div className="flex items-center gap-3 text-[14px]">
        <span className="text-slate-600">Correct answer:</span>
        {[true, false].map((v) => (
          <label key={String(v)} className="inline-flex items-center gap-1.5 cursor-pointer">
            <input type="radio" name={`tf-${q.id}`} checked={q.answer.correct === v} onChange={() => set({ answer: { correct: v } })} className="accent-emerald-600" />
            {v ? 'True' : 'False'}
          </label>
        ))}
      </div>
    );
  } else if (q.type === 'matching') {
    const o = q.options as { left: Opt[]; right: Opt[] };
    const pairs = (q.answer.pairs || {}) as Record<string, string>;
    const rows = o.left.map((l, i) => ({ l, r: o.right.find((r) => r.id === pairs[l.id]) || o.right[i]! }));
    const write = (rs: { l: Opt; r: Opt }[]) =>
      set({ options: { left: rs.map((x) => x.l), right: rs.map((x) => x.r) }, answer: { pairs: Object.fromEntries(rs.map((x) => [x.l.id, x.r.id])) } });
    answerUi = (
      <div className="space-y-2">
        <p className="text-[12.5px] text-slate-500">Write each matching pair on one row. Students see the right-hand side shuffled.</p>
        {rows.map((row, i) => (
          <div key={row.l.id} className="grid grid-cols-[1fr_1fr_auto] gap-2">
            <input className={input} value={row.l.text} placeholder={`Item ${i + 1}`} onChange={(e) => write(rows.map((x, j) => (j === i ? { ...x, l: { ...x.l, text: e.target.value } } : x)))} />
            <input className={input} value={row.r.text} placeholder="Its match" onChange={(e) => write(rows.map((x, j) => (j === i ? { ...x, r: { ...x.r, text: e.target.value } } : x)))} />
            <button type="button" onClick={() => write(rows.filter((_, j) => j !== i))} aria-label="Remove pair" className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
        <button type="button" onClick={() => write([...rows, { l: { id: newId(), text: '' }, r: { id: newId(), text: '' } }])} className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#0690CF] cursor-pointer">
          <Plus className="w-4 h-4" /> Add pair
        </button>
      </div>
    );
  } else if (q.type === 'fill' || q.type === 'short') {
    const acc = ((q.answer.accepted as string[]) || []).join('\n');
    answerUi = (
      <label className="block">
        <span className="block text-[12.5px] text-slate-500 mb-1">
          Accepted answers, one per line (capital letters and extra spaces are ignored).
          {q.type === 'short' && ' Leave empty to mark every answer yourself.'}
        </span>
        <textarea className={input} rows={2} value={acc} onChange={(e) => set({ answer: { accepted: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean) } })} />
      </label>
    );
  } else {
    answerUi = <p className="text-[13px] text-slate-500">You will mark this answer yourself in the Marking tab. Use the explanation for a model answer.</p>;
  }

  return (
    <section className="rounded-2xl border border-[#DCE6F2] bg-white">
      <header className="flex flex-wrap items-center gap-2 px-4 py-2.5 border-b border-[#EEF3F9]">
        <span className="font-semibold text-[13.5px] text-[#071C41]">Question {index + 1}</span>
        <select value={q.type} onChange={(e) => onChange({ ...q, ...blankQuestion(e.target.value as QuestionType), prompt: q.prompt, id: q.id })} className="px-2 py-1 rounded-md border border-[#D6E4F3] text-[12.5px] cursor-pointer" aria-label="Question type">
          {QUESTION_TYPES.map((t) => (
            <option key={t.type} value={t.type}>
              {t.label}
            </option>
          ))}
        </select>
        <label className="inline-flex items-center gap-1.5 text-[12.5px] text-slate-600">
          Marks
          <input type="number" min={0.5} step={0.5} value={q.points} onChange={(e) => set({ points: Math.max(0.5, Number(e.target.value) || 1) })} className="w-16 px-2 py-1 rounded-md border border-[#D6E4F3]" />
        </label>
        <span className="flex-1" />
        {problem && <span className="text-[12px] text-amber-700">{problem}</span>}
        <button type="button" disabled={index === 0} onClick={() => onMove(-1)} aria-label="Move up" className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer">
          <ArrowUp className="w-4 h-4" />
        </button>
        <button type="button" disabled={index === count - 1} onClick={() => onMove(1)} aria-label="Move down" className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer">
          <ArrowDown className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => window.confirm('Delete this question?') && onDelete()} aria-label="Delete question" className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer">
          <Trash2 className="w-4 h-4" />
        </button>
      </header>
      <div className="p-4 space-y-3">
        <textarea className={input} rows={2} value={q.prompt} onChange={(e) => set({ prompt: e.target.value })} placeholder={q.type === 'fill' ? 'e.g. The ____ tool combines two layers into one.' : 'Write the question'} aria-label="Question" />
        <div className="flex flex-wrap items-center gap-3">
          {q.image_url ? (
            <div className="flex items-center gap-3">
              <QuestionImage src={q.image_url} className="h-20 rounded-lg border border-[#DCE6F2]" />
              <button type="button" onClick={() => set({ image_url: '' })} className="text-[12.5px] text-rose-600 cursor-pointer">
                Remove image
              </button>
            </div>
          ) : (
            <label className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#0690CF] cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              {uploading ? 'Uploading…' : 'Add an image, map or chart to this question'}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (!f) return;
                  setUploading(true);
                  try {
                    const ref = await uploadFile(`${folder}/q-${Date.now()}-${safeName(f.name)}`, f);
                    set({ image_url: `lms:${ref.path}` });
                  } catch (err) {
                    window.alert((err as Error).message);
                  } finally {
                    setUploading(false);
                  }
                }}
              />
            </label>
          )}
        </div>
        {answerUi}
        <label className="block">
          <span className="block text-[12.5px] text-slate-500 mb-1">Explanation (shown after the quiz, if review is allowed)</span>
          <textarea className={input} rows={2} value={q.explanation} onChange={(e) => set({ explanation: e.target.value })} />
        </label>
      </div>
    </section>
  );
};
