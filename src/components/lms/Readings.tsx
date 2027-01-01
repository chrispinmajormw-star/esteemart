import React, { useState } from 'react';
import { ArrowDown, ArrowUp, BookMarked, BookOpen, ExternalLink, FileText, Globe, Library, Newspaper, Plus, Trash2, Video } from 'lucide-react';
import { newId, Reading, ReadingType, safeHttpUrl, type Block } from '../../lib/lms';

// =====================================================================
// Further reading for a module: books, journal articles, reports,
// websites and videos. Students see it at the end of each module;
// instructors edit it in the course builder.
// =====================================================================

export const READING_TYPES: { value: ReadingType; label: string; icon: React.ElementType }[] = [
  { value: 'book', label: 'Book', icon: BookOpen },
  { value: 'journal', label: 'Journal article', icon: Newspaper },
  { value: 'report', label: 'Report or guideline', icon: FileText },
  { value: 'website', label: 'Website or online guide', icon: Globe },
  { value: 'video', label: 'Video', icon: Video },
];
const typeOf = (t: ReadingType) => READING_TYPES.find((x) => x.value === t) || READING_TYPES[3]!;

/** "Author (Year). Title. Source." in a simple, familiar citation style */
export const citation = (r: Reading) =>
  [r.authors ? `${r.authors}${r.year ? ` (${r.year})` : ''}.` : r.year ? `(${r.year}).` : '', `${r.title}.`, r.source ? `${r.source}.` : ''].filter(Boolean).join(' ');

export const ReadingList: React.FC<{ readings: Reading[]; moduleTitle?: string; compact?: boolean }> = ({ readings, moduleTitle, compact }) => {
  if (!readings.length) return null;
  return (
    <section aria-labelledby={moduleTitle ? undefined : 'readings-h'} className="bg-white border border-[#DCE6F2] p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 bg-accent-soft text-accent-ink flex items-center justify-center shrink-0"><Library className="w-5 h-5" aria-hidden="true" /></span>
        <div>
          <h2 id="readings-h" className="font-display font-semibold text-[17px] text-[#071C41]">Further reading{moduleTitle ? `: ${moduleTitle}` : ''}</h2>
          <p className="text-[13.5px] text-slate-600">Books, articles and guides to study more or understand this module better. Items marked Free can be read online at no cost.</p>
        </div>
      </div>
      <ol className="mt-4 divide-y divide-[#EEF3F9]">
        {readings.map((r) => {
          const T = typeOf(r.type);
          const url = safeHttpUrl(r.url || '');
          return (
            <li key={r.id} className="py-3 flex gap-3">
              <T.icon className="w-4.5 h-4.5 mt-0.5 text-accent-ink shrink-0" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-[14.5px] leading-snug text-[#1F2E4A]">
                  {r.authors && <span>{r.authors}{r.year ? ` (${r.year})` : ''}. </span>}
                  {url ? (
                    <a href={url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#071C41] underline decoration-accent/40 underline-offset-2 hover:text-accent-ink">
                      {r.title}
                      <ExternalLink className="inline w-3.5 h-3.5 ml-1 -mt-0.5" aria-label="(opens in a new tab)" />
                    </a>
                  ) : (
                    <span className="font-semibold text-[#071C41] italic">{r.title}</span>
                  )}
                  {r.source && <span className="text-slate-600">. {r.source}</span>}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-slate-500">
                  <span>{T.label}</span>
                  {r.free && <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 font-semibold">Free</span>}
                  {!compact && r.note && <span className="text-slate-600">{r.note}</span>}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-[12px] text-slate-500">Cite these in your assignments as shown. Ask your instructor if you cannot find a book; many are in university libraries.</p>
    </section>
  );
};

// ---------- the builder's editor ----------
const blank = (): Reading => ({ id: newId(), type: 'book', title: '', authors: '', year: '', source: '', url: '', note: '', free: false });

export const ReadingsEditor: React.FC<{ value: Reading[]; onChange: (v: Reading[]) => void; input: string; label: string; btn: string }> = ({ value, onChange, input, label, btn }) => {
  const [open, setOpen] = useState<string | null>(null);
  const set = (id: string, p: Partial<Reading>) => onChange(value.map((r) => (r.id === id ? { ...r, ...p } : r)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= value.length) return;
    const n = [...value];
    [n[i], n[j]] = [n[j]!, n[i]!];
    onChange(n);
  };
  return (
    <div className="border border-[#E3EBF5] bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-[13.5px] font-semibold text-[#071C41]"><BookMarked className="w-4 h-4 text-accent-ink" /> Further reading ({value.length})</p>
        <button type="button" disabled={value.length >= 30} onClick={() => { const r = blank(); onChange([...value, r]); setOpen(r.id); }} className={`${btn} border border-[#DCE6F2] bg-white`}>
          <Plus className="w-4 h-4" /> Add a reference
        </button>
      </div>
      <p className="mt-1 text-[12.5px] text-slate-500">Books, journal articles and guides students can use to study more. They show at the end of this module. Prefer sources students in Malawi can reach: free online, open access or in university libraries.</p>
      {value.length > 0 && (
        <ul className="mt-3 space-y-2">
          {value.map((r, i) => (
            <li key={r.id} className="border border-[#E3EBF5]">
              <div className="flex items-center gap-2 px-3 py-2">
                <button type="button" onClick={() => setOpen(open === r.id ? null : r.id)} aria-expanded={open === r.id} className="flex-1 min-w-0 text-left text-[13.5px] cursor-pointer">
                  <span className="block truncate font-semibold text-[#071C41]">{r.title || 'New reference'}</span>
                  <span className="block truncate text-[12px] text-slate-500">{citation(r)}</span>
                </button>
                <button type="button" onClick={() => move(i, -1)} className="p-1.5 hover:bg-slate-100" aria-label="Move up"><ArrowUp className="w-4 h-4" /></button>
                <button type="button" onClick={() => move(i, 1)} className="p-1.5 hover:bg-slate-100" aria-label="Move down"><ArrowDown className="w-4 h-4" /></button>
                <button type="button" onClick={() => onChange(value.filter((x) => x.id !== r.id))} className="p-1.5 text-rose-600 hover:bg-rose-50" aria-label={`Remove ${r.title || 'reference'}`}><Trash2 className="w-4 h-4" /></button>
              </div>
              {open === r.id && (
                <div className="grid sm:grid-cols-2 gap-3 p-3 border-t border-[#E3EBF5] bg-[#F7FAFD]">
                  <label className="block"><span className={label}>Type</span>
                    <select className={input} value={r.type} onChange={(e) => set(r.id, { type: e.target.value as ReadingType })}>
                      {READING_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                  </label>
                  <label className="block"><span className={label}>Year</span><input className={input} value={r.year || ''} maxLength={12} onChange={(e) => set(r.id, { year: e.target.value })} placeholder="e.g. 2019" /></label>
                  <label className="block sm:col-span-2"><span className={label}>Title *</span><input className={input} value={r.title} maxLength={300} onChange={(e) => set(r.id, { title: e.target.value })} /></label>
                  <label className="block sm:col-span-2"><span className={label}>Authors or organisation</span><input className={input} value={r.authors || ''} maxLength={300} onChange={(e) => set(r.id, { authors: e.target.value })} placeholder="Surname, I. & Surname, I." /></label>
                  <label className="block sm:col-span-2"><span className={label}>Publisher, journal (volume, pages) or website</span><input className={input} value={r.source || ''} maxLength={300} onChange={(e) => set(r.id, { source: e.target.value })} /></label>
                  <label className="block sm:col-span-2"><span className={label}>Link (https://…, or a DOI link)</span><input className={input} value={r.url || ''} maxLength={500} onChange={(e) => set(r.id, { url: e.target.value.trim() })} placeholder="https://" /></label>
                  <label className="block sm:col-span-2"><span className={label}>Why read it (optional)</span><input className={input} value={r.note || ''} maxLength={200} onChange={(e) => set(r.id, { note: e.target.value })} /></label>
                  <label className="flex items-center gap-2 text-[13.5px]"><input type="checkbox" checked={!!r.free} onChange={(e) => set(r.id, { free: e.target.checked })} /> Free to read online</label>
                  {r.url && !safeHttpUrl(r.url) && <p className="sm:col-span-2 text-[12.5px] text-rose-600">The link must start with https:// to be shown.</p>}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

// ---------- for instructors: does this lesson work for learners in Malawi? ----------
const words = (html: string) => html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;

export const LessonChecklist: React.FC<{ blocks: Block[] }> = ({ blocks }) => {
  const text = blocks.filter((b) => b.type === 'text' || b.type === 'exercise' || b.type === 'callout').reduce((n, b) => n + words((b as { html: string }).html || ''), 0);
  const videos = blocks.filter((b) => b.type === 'video') as Extract<Block, { type: 'video' }>[];
  const checks: [boolean, string, string][] = [
    [text >= 150, 'Written explanation', text >= 150 ? `${text} words: students can learn even without watching.` : `Only ${text} words. Add a written explanation (150+ words) so students with little data can still learn.`],
    [videos.every((v) => (v.transcript || '').trim().length > 40), 'Transcripts for videos', videos.length ? (videos.every((v) => (v.transcript || '').trim().length > 40) ? 'Every video has a transcript.' : 'Add a transcript to each video: it saves data and helps students who read better than they listen.') : 'No videos (fine for a reading lesson).'],
    [videos.length <= 3, 'Short on video', videos.length <= 3 ? 'Three videos or fewer.' : `${videos.length} videos: split the lesson, or keep each video under about 10 minutes.`],
    [blocks.some((b) => b.type === 'file'), 'Notes to download', blocks.some((b) => b.type === 'file') ? 'There is a file students can keep and read offline.' : 'Add a PDF of the notes or a dataset, so students can study offline.'],
    [blocks.some((b) => b.type === 'exercise' || (b.type === 'callout' && b.tone === 'tip')), 'Something to practise', blocks.some((b) => b.type === 'exercise' || (b.type === 'callout' && b.tone === 'tip')) ? 'There is a task or tip to try.' : 'Add a short exercise or a tip with a local example (a Malawian district, business or dataset).'],
  ];
  const ok = checks.filter((c) => c[0]).length;
  return (
    <details className="border border-[#E3EBF5] bg-white">
      <summary className="px-4 py-3 text-[13.5px] font-semibold text-[#071C41] cursor-pointer">Lesson checklist: {ok} of {checks.length} {ok === checks.length ? '(ready)' : ''}</summary>
      <ul className="px-4 pb-4 space-y-2">
        {checks.map(([pass, t, d]) => (
          <li key={t} className="flex gap-2 text-[13px]">
            <span className={`mt-0.5 w-4 h-4 rounded-full shrink-0 flex items-center justify-center text-[10px] font-bold ${pass ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`} aria-hidden="true">{pass ? '✓' : '!'}</span>
            <span><b className="text-[#071C41]">{t}.</b> <span className="text-slate-600">{d}</span> <span className="sr-only">{pass ? 'Done.' : 'To do.'}</span></span>
          </li>
        ))}
      </ul>
    </details>
  );
};
