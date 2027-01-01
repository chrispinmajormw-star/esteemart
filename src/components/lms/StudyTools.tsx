import React, { useEffect, useRef, useState } from 'react';
import { CalendarClock, Check, Download, Loader2, NotebookPen, Signal } from 'lucide-react';
import { loadNote, saveNote } from '../../lib/lms';

// =====================================================================
// Tools for studying in the course player:
//  * Data saver: videos load only when tapped (on by default: data is
//    expensive, and many students learn on a phone).
//  * Study plan: pick a finish date; see how many steps a week that takes.
//  * My notes: a private note for each lesson, saved to the account.
// =====================================================================

const DS_KEY = 'estemedu.dataSaver';
export function useDataSaver(): [boolean, (v: boolean) => void] {
  const [on, setOn] = useState(() => {
    try {
      return localStorage.getItem(DS_KEY) !== 'off';
    } catch {
      return true;
    }
  });
  const set = (v: boolean) => {
    setOn(v);
    try {
      localStorage.setItem(DS_KEY, v ? 'on' : 'off');
    } catch {
      /* storage not available */
    }
  };
  return [on, set];
}

export const DataSaverToggle: React.FC<{ on: boolean; onChange: (v: boolean) => void }> = ({ on, onChange }) => (
  <button
    type="button"
    onClick={() => onChange(!on)}
    aria-pressed={on}
    title={on ? 'Data saver is on: videos load only when you tap them' : 'Data saver is off: videos load with the lesson'}
    className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-2 text-[13px] font-semibold border cursor-pointer print:hidden ${on ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-[#DCE6F2] text-slate-600 hover:bg-[#F2F6FB]'}`}
  >
    <Signal className="w-4 h-4" aria-hidden="true" />
    <span className="hidden md:inline">Data saver</span>
    <span className="sr-only md:not-sr-only">{on ? 'on' : 'off'}</span>
  </button>
);

// ---------- study plan ----------
const planKey = (course: string) => `estemedu.plan.${course}`;
const DAY = 86_400_000;
const fmt = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export const StudyPlan: React.FC<{ course: string; done: number; total: number }> = ({ course, done, total }) => {
  const [finish, setFinish] = useState<string>(() => {
    try {
      return localStorage.getItem(planKey(course)) || '';
    } catch {
      return '';
    }
  });
  const [editing, setEditing] = useState(false);
  const save = (v: string) => {
    setFinish(v);
    setEditing(false);
    try {
      if (v) localStorage.setItem(planKey(course), v);
      else localStorage.removeItem(planKey(course));
    } catch {
      /* storage not available */
    }
  };
  const remaining = Math.max(0, total - done);
  const today = new Date(new Date().toDateString());
  const inWeeks = (w: number) => new Date(today.getTime() + w * 7 * DAY).toISOString().slice(0, 10);
  if (total === 0) return null;
  if (remaining === 0)
    return (
      <div className="bg-white border border-[#E3EBF5] p-4 text-[13.5px] text-emerald-800 flex items-center gap-2">
        <Check className="w-4 h-4" aria-hidden="true" /> Every required step is done.
      </div>
    );

  const target = finish ? new Date(finish) : null;
  const days = target ? Math.ceil((target.getTime() - today.getTime()) / DAY) : 0;
  const weeks = Math.max(1, Math.ceil(days / 7));
  const perWeek = Math.ceil(remaining / weeks);

  return (
    <div className="bg-white border border-[#E3EBF5] p-4">
      <p className="flex items-center gap-2 text-[13.5px] font-semibold text-[#071C41]"><CalendarClock className="w-4 h-4 text-accent-ink" aria-hidden="true" /> My study plan</p>
      {target && !editing ? (
        <>
          {days < 0 ? (
            <p className="mt-1.5 text-[13px] text-amber-800">Your finish date ({fmt(target)}) has passed. Choose a new one; keep going, you are {Math.round((done / total) * 100)}% there.</p>
          ) : (
            <p className="mt-1.5 text-[13px] text-slate-700">
              To finish by <b>{fmt(target)}</b>, aim for <b>{perWeek} {perWeek === 1 ? 'step' : 'steps'} a week</b> ({remaining} left, {days} {days === 1 ? 'day' : 'days'} to go).
            </p>
          )}
          <button type="button" onClick={() => setEditing(true)} className="mt-2 text-[12.5px] font-semibold text-accent-ink hover:underline cursor-pointer">Change the date</button>
        </>
      ) : (
        <>
          <p className="mt-1 text-[12.5px] text-slate-600">Learning on your own? Choose when you want to finish and we will show what to do each week.</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[4, 8, 12].map((w) => (
              <button key={w} type="button" onClick={() => save(inWeeks(w))} className="px-2.5 py-1.5 text-[12.5px] font-semibold border border-[#DCE6F2] hover:border-accent cursor-pointer">
                {w} weeks
              </button>
            ))}
          </div>
          <label className="mt-2 block text-[12px] text-slate-600">
            Or pick a date
            <input type="date" min={inWeeks(0)} defaultValue={finish} onChange={(e) => e.target.value && save(e.target.value)} className="mt-1 w-full px-2.5 py-2 border border-[#DCE6F2] text-[13.5px]" />
          </label>
          {finish && <button type="button" onClick={() => save('')} className="mt-2 text-[12px] text-slate-500 hover:underline cursor-pointer">Remove my plan</button>}
        </>
      )}
      <p className="mt-2 text-[11.5px] text-slate-500">Saved on this device.</p>
    </div>
  );
};

// ---------- my notes ----------
export const MyNotes: React.FC<{ item: string; title: string }> = ({ item, title }) => {
  const [text, setText] = useState('');
  const [state, setState] = useState<'loading' | 'idle' | 'saving' | 'saved' | 'error'>('loading');
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef('');
  useEffect(() => {
    let alive = true;
    setState('loading');
    loadNote(item)
      .then((t) => {
        if (!alive) return;
        setText(t);
        latest.current = t;
        setState('idle');
      })
      .catch(() => alive && setState('error'));
    return () => {
      alive = false;
      window.clearTimeout(timer.current);
    };
  }, [item]);
  const change = (v: string) => {
    setText(v);
    latest.current = v;
    setState('saving');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      saveNote(item, latest.current).then(
        () => setState('saved'),
        () => setState('error')
      );
    }, 1200);
  };
  const download = () => {
    const blob = new Blob([`${title}\n\n${text}\n`], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${title.replace(/[^\w\s-]+/g, '').trim().slice(0, 60) || 'notes'}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <section aria-labelledby={`notes-${item}`} className="bg-white border border-[#E3EBF5] p-5 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={`notes-${item}`} className="flex items-center gap-2 font-display font-semibold text-[16px] text-[#071C41]"><NotebookPen className="w-4.5 h-4.5 text-accent-ink" aria-hidden="true" /> My notes</h2>
        <span className="text-[12px] text-slate-500" aria-live="polite">
          {state === 'loading' ? <Loader2 className="inline w-3.5 h-3.5 animate-spin" aria-label="Loading" /> : state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved to your account' : state === 'error' ? 'Could not save. Check your connection.' : 'Only you can see these'}
        </span>
      </div>
      <label htmlFor={`note-${item}`} className="sr-only">My notes for {title}</label>
      <textarea
        id={`note-${item}`}
        rows={5}
        value={text}
        maxLength={20000}
        disabled={state === 'loading'}
        onChange={(e) => change(e.target.value)}
        placeholder="Write what you learned in your own words, questions for your lecturer, or steps to remember."
        className="mt-3 w-full px-3.5 py-3 border border-[#DCE6F2] text-[14.5px] leading-relaxed focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
      />
      {text.trim() && (
        <button type="button" onClick={download} className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent-ink hover:underline cursor-pointer">
          <Download className="w-4 h-4" aria-hidden="true" /> Download my notes
        </button>
      )}
    </section>
  );
};
