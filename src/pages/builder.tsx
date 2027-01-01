import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Eye,
  FolderKanban,
  GripVertical,
  History,
  Loader2,
  PencilRuler,
  Plus,
  Search,
  Send,
  Trash2,
  Video,
} from 'lucide-react';
import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { supabase } from '../lib/supabase';
import { fmtDate, useAccount } from '../lib/auth';
import {
  Block,
  BuilderData,
  builderUrl,
  courseUrl,
  CourseSettings,
  CourseStatus,
  DbItem,
  DbModule,
  DbQuestion,
  ItemKind,
  ItemSettings,
  KIND_LABEL,
  lmsError,
  rpc,
  RubricRow,
  STATUS_LABEL,
  TeachingCourse,
} from '../lib/lms';
import { LessonChecklist, ReadingsEditor } from '../components/lms/Readings';
import { BlocksEditor, Uploader } from '../components/lms/BlocksEditor';
import { blankQuestion, QUESTION_TYPES, QuestionEditor, QuestionImage, questionProblem } from '../components/lms/QuestionEditor';
import { MarkingPanel, StudentsPanel } from '../components/lms/MarkingPanel';
import { Announcements, Discussion } from '../components/lms/CourseCommunity';
import { CourseResults } from '../components/lms/CourseResults';
import { CertRules, DEFAULT_CERT_RULES } from '../lib/lms';
import { fmtWhen, LiveProvider, PROVIDER_LABEL } from '../lib/lms';

// =====================================================================
// builder.html: the course builder for instructors and the admin.
//   builder.html           → list of the courses you can build
//   builder.html?c=<id>    → one course: content, details, question bank,
//                            marking, students, approval
// Changes save automatically. Instructors only see courses assigned to
// them (the database enforces this); only the admin publishes.
// =====================================================================

const ICON: Record<ItemKind, React.ElementType> = {
  lesson: BookOpen,
  quiz: ClipboardCheck,
  assignment: PencilRuler,
  project: FolderKanban,
  live: Video,
};
const input = 'w-full px-3 py-2 border border-[#D6E4F3] text-[14px] bg-white focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25';
const lbl = 'block text-[12.5px] font-medium text-slate-600 mb-1';
const btn = 'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-[13.5px] font-semibold transition-colors cursor-pointer disabled:opacity-50';

// ---------------------------------------------------------------------
// Saving: every change is written after a short pause; the header shows
// "Saving… / All changes saved / Could not save".
// ---------------------------------------------------------------------
type SaveState = { pending: number; error: string; at: Date | null };

function useSaver() {
  const timers = useRef(new Map<string, { t: number; run: () => Promise<void> }>());
  const [state, setState] = useState<SaveState>({ pending: 0, error: '', at: null });
  const failed = useRef(new Map<string, () => Promise<void>>());

  const exec = useCallback(async (key: string, run: () => Promise<void>) => {
    setState((s) => ({ ...s, pending: s.pending + 1 }));
    try {
      await run();
      failed.current.delete(key);
      setState((s) => ({ pending: s.pending - 1, error: failed.current.size ? s.error : '', at: new Date() }));
    } catch (e) {
      failed.current.set(key, run);
      setState((s) => ({ ...s, pending: s.pending - 1, error: lmsError(e, 'Could not save. Check your connection.') }));
    }
  }, []);

  const queue = useCallback(
    (key: string, run: () => Promise<void>, delay = 900) => {
      const old = timers.current.get(key);
      if (old) window.clearTimeout(old.t);
      const t = window.setTimeout(() => {
        timers.current.delete(key);
        exec(key, run);
      }, delay);
      timers.current.set(key, { t, run });
    },
    [exec]
  );
  const flush = useCallback(async () => {
    const jobs = [...timers.current.entries()];
    timers.current.clear();
    await Promise.all(jobs.map(([k, j]) => (window.clearTimeout(j.t), exec(k, j.run))));
  }, [exec]);
  const retry = useCallback(() => {
    const jobs = [...failed.current.entries()];
    jobs.forEach(([k, run]) => exec(k, run));
  }, [exec]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (timers.current.size || state.pending) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [state.pending]);

  return { state, queue, flush, retry, waiting: () => timers.current.size > 0 };
}

const write = async (table: string, id: string, patch: Record<string, unknown>, key = 'id') => {
  const { error } = await supabase!.from(table).update(patch).eq(key, id);
  if (error) throw error;
};

// ---------------------------------------------------------------------
// Course list
// ---------------------------------------------------------------------
const CourseList: React.FC = () => {
  const [list, setList] = useState<TeachingCourse[] | null>(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'' | CourseStatus>('');
  useEffect(() => {
    rpc<TeachingCourse[]>('lms_my_teaching').then(setList).catch((e) => setError(lmsError(e)));
  }, []);
  if (error) return <p className="text-rose-600">{error}</p>;
  if (!list) return <Loader2 className="w-7 h-7 animate-spin text-accent-ink" />;
  if (!list.length)
    return (
      <div className="border border-dashed border-[#C9D7E8] p-10 text-center">
        <p className="font-semibold text-[#071C41]">No courses are assigned to you yet.</p>
        <p className="mt-1 text-[14px] text-slate-500">Once estemsol approves you as the instructor of a course, it appears here.</p>
      </div>
    );
  const shown = list.filter((c) => (!status || c.status === status) && c.title.toLowerCase().includes(q.toLowerCase()));
  const counts = (s: CourseStatus) => list.filter((c) => c.status === s).length;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {(['', 'review', 'draft', 'published', 'archived'] as const).map((s) => (
          <button key={s || 'all'} type="button" onClick={() => setStatus(s)} className={`px-3 py-1.5 text-[13px] font-medium cursor-pointer ${status === s ? 'bg-[#071C41] text-white' : 'bg-white border border-[#DCE6F2] text-[#071C41]'}`}>
            {s ? `${STATUS_LABEL[s][0]} (${counts(s)})` : `All (${list.length})`}
          </button>
        ))}
        <label className="relative ml-auto">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a course" className="pl-9 pr-3 py-2 border border-[#D6E4F3] text-[14px]" aria-label="Find a course" />
        </label>
      </div>
      <div className="mt-5 grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {shown.map((c) => (
          <a key={c.id} href={builderUrl(c.id)} className="group border border-[#DCE6F2] bg-white p-5 hover:border-accent hover:shadow-[0_14px_34px_-22px_rgba(7,28,65,0.5)] transition-[box-shadow,border-color]">
            <div className="flex items-start justify-between gap-3">
              <p className="text-[12.5px] text-slate-500">{c.category}</p>
              <span className={`shrink-0 px-2 py-0.5 text-[11.5px] font-semibold ${STATUS_LABEL[c.status][1]}`}>{STATUS_LABEL[c.status][0]}</span>
            </div>
            <h3 className="mt-1 font-display font-semibold text-[16px] leading-snug text-[#071C41] group-hover:text-accent-ink">{c.title}</h3>
            <div className="mt-3 h-1.5 bg-slate-100 overflow-hidden" title="Lessons with content">
              <div className="h-full bg-accent" style={{ width: `${c.lessons ? Math.round((c.filled / c.lessons) * 100) : 0}%` }} />
            </div>
            <p className="mt-2 text-[12.5px] text-slate-500">
              {c.filled}/{c.lessons} lessons written · {c.modules} modules · {c.students} students
              {c.to_mark ? ` · ${c.to_mark} to mark` : ''}
            </p>
          </a>
        ))}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------
// Settings for quizzes and assignments
// ---------------------------------------------------------------------
const Num: React.FC<{ label: string; value?: number; onChange: (n: number) => void; min?: number; max?: number; suffix?: string; hint?: string }> = ({ label, value, onChange, min = 0, max, suffix, hint }) => (
  <label>
    <span className={lbl}>{label}</span>
    <span className="flex items-center gap-2">
      <input type="number" min={min} max={max} value={value ?? ''} onChange={(e) => onChange(Number(e.target.value))} className={`${input} w-28`} />
      {suffix && <span className="text-[13px] text-slate-500">{suffix}</span>}
    </span>
    {hint && <span className="block mt-1 text-[12px] text-slate-500">{hint}</span>}
  </label>
);
const Check: React.FC<{ label: string; checked?: boolean; onChange: (v: boolean) => void; hint?: string }> = ({ label, checked, onChange, hint }) => (
  <label className="flex items-start gap-2.5 cursor-pointer">
    <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 w-4 h-4 accent-[var(--accent-ink)]" />
    <span>
      <span className="block text-[14px] text-[#071C41]">{label}</span>
      {hint && <span className="block text-[12px] text-slate-500">{hint}</span>}
    </span>
  </label>
);

const QuizSettings: React.FC<{ s: ItemSettings; set: (p: ItemSettings) => void; bank: number }> = ({ s, set, bank }) => (
  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
    <Num label="Pass mark" value={s.pass_mark ?? 70} onChange={(n) => set({ pass_mark: Math.min(100, n) })} max={100} suffix="%" />
    <Num label="Time limit" value={s.time_limit_min ?? 0} onChange={(n) => set({ time_limit_min: n })} suffix="minutes" hint="0 = no time limit" />
    <Num label="Attempts allowed" value={s.attempts ?? 0} onChange={(n) => set({ attempts: n })} hint="0 = unlimited retries" />
    <label>
      <span className={lbl}>Show correct answers</span>
      <select className={input} value={s.review || 'after_submit'} onChange={(e) => set({ review: e.target.value as ItemSettings['review'] })}>
        <option value="after_submit">After each attempt</option>
        <option value="after_pass">Only after passing</option>
        <option value="never">Never (score only)</option>
      </select>
    </label>
    <Num label="Random questions per attempt" value={s.draw ?? 0} onChange={(n) => set({ draw: n })} hint="0 = use all of this quiz's questions" />
    <div className="space-y-3 pt-5">
      <Check label="Shuffle question order" checked={s.shuffle_questions} onChange={(v) => set({ shuffle_questions: v })} />
      <Check label="Shuffle answer order" checked={s.shuffle_options} onChange={(v) => set({ shuffle_options: v })} />
      {!!s.draw && <Check label={`Also draw from the question bank (${bank})`} checked={s.use_bank} onChange={(v) => set({ use_bank: v })} />}
    </div>
  </div>
);

const toLocal = (iso?: string) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');

const WorkSettings: React.FC<{ s: ItemSettings; set: (p: ItemSettings) => void; kind: ItemKind }> = ({ s, set, kind }) => {
  const types = s.submission_types || ['file', 'text', 'link'];
  const rubric = s.rubric || [];
  const total = rubric.reduce((a, r) => a + (Number(r.weight) || 0), 0);
  const setRubric = (r: RubricRow[]) => set({ rubric: r });
  return (
    <div className="space-y-5">
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <label>
          <span className={lbl}>Deadline</span>
          <input type="datetime-local" className={input} value={toLocal(s.due_at)} onChange={(e) => set({ due_at: e.target.value ? new Date(e.target.value).toISOString() : '' })} />
        </label>
        <Num label="Total marks" value={s.max_points ?? 100} onChange={(n) => set({ max_points: Math.max(1, n) })} min={1} />
        <Num label="Pass mark" value={s.pass_mark ?? 60} onChange={(n) => set({ pass_mark: Math.min(100, n) })} max={100} suffix="%" />
        <label>
          <span className={lbl}>Late work</span>
          <select className={input} value={s.late || 'accept_flag'} onChange={(e) => set({ late: e.target.value as ItemSettings['late'] })}>
            <option value="accept_flag">Accept, and mark it as late</option>
            <option value="reject">Do not accept after the deadline</option>
          </select>
        </label>
        <Num label="Largest file" value={s.max_file_mb ?? 20} onChange={(n) => set({ max_file_mb: Math.min(50, Math.max(1, n)) })} max={50} suffix="MB" hint="50 MB is the most the storage plan allows" />
        <label>
          <span className={lbl}>Accepted formats (shown to students)</span>
          <input className={input} value={s.formats || ''} onChange={(e) => set({ formats: e.target.value })} placeholder="PDF, Word, zipped QGIS project" />
        </label>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        <span className="text-[13px] text-slate-600">Students can submit:</span>
        {(['file', 'text', 'link'] as const).map((t) => (
          <Check
            key={t}
            label={t === 'file' ? 'Files' : t === 'text' ? 'Written answer' : 'Link'}
            checked={types.includes(t)}
            onChange={(v) => {
              const n = v ? [...types, t] : types.filter((x) => x !== t);
              if (n.length) set({ submission_types: n });
            }}
          />
        ))}
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <Check
          label="Needs my approval before students move on"
          checked={s.requires_approval ?? kind === 'project'}
          onChange={(v) => set({ requires_approval: v })}
          hint="Off: submitting opens the next step. On: you must approve it, or give a passing mark."
        />
        <div className="flex items-start gap-4">
          <Check label="Allow resubmission after marking" checked={s.allow_resubmit ?? true} onChange={(v) => set({ allow_resubmit: v })} />
          {(s.allow_resubmit ?? true) && <Num label="Extra tries" value={s.max_resubmits ?? 2} onChange={(n) => set({ max_resubmits: n })} />}
        </div>
      </div>
      <div>
        <div className="flex items-center justify-between">
          <p className="text-[13.5px] font-semibold text-[#071C41]">Marking rubric</p>
          <span className={`text-[12.5px] ${total === 100 || !rubric.length ? 'text-slate-500' : 'text-amber-700'}`}>{rubric.length ? `Weights add up to ${total}%` : 'Optional'}</span>
        </div>
        <div className="mt-2 space-y-2">
          {rubric.map((r, i) => (
            <div key={i} className="grid grid-cols-[1fr_5.5rem_auto] sm:grid-cols-[1fr_1.4fr_5.5rem_auto] gap-2">
              <input className={input} value={r.criterion} onChange={(e) => setRubric(rubric.map((x, j) => (j === i ? { ...x, criterion: e.target.value } : x)))} placeholder="Criterion" />
              <input className={`${input} hidden sm:block`} value={r.evidence || ''} onChange={(e) => setRubric(rubric.map((x, j) => (j === i ? { ...x, evidence: e.target.value } : x)))} placeholder="What good work shows" />
              <input type="number" className={input} value={r.weight} onChange={(e) => setRubric(rubric.map((x, j) => (j === i ? { ...x, weight: Number(e.target.value) } : x)))} aria-label="Weight %" />
              <button type="button" onClick={() => setRubric(rubric.filter((_, j) => j !== i))} aria-label="Remove criterion" className="p-2 text-slate-400 hover:text-rose-600 cursor-pointer">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setRubric([...rubric, { criterion: '', weight: 10, evidence: '' }])} className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-accent-ink cursor-pointer">
          <Plus className="w-4 h-4" /> Add criterion
        </button>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------
// Live class settings (Google Meet / Brigether: the link is pasted in;
// no meeting service is connected, so nothing is created behind your back)
// ---------------------------------------------------------------------
const MEET_RE = /^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}(\?.*)?$/i;
const LiveSettings: React.FC<{ s: ItemSettings; set: (p: ItemSettings) => void }> = ({ s, set }) => {
  const provider = (s.provider as LiveProvider) || 'google_meet';
  const url = (s.url as string) || '';
  const bad = url && (provider === 'google_meet' ? !MEET_RE.test(url.trim()) : !/^https:\/\//i.test(url.trim()));
  const cancelled = s.status === 'cancelled';
  return (
    <div className="space-y-4">
      {cancelled && (
        <p className="bg-rose-50 border border-rose-100 p-3 text-[14px] text-rose-700">
          This class is cancelled. Students were told. <button type="button" onClick={() => set({ status: 'scheduled' })} className="font-semibold underline cursor-pointer">Restore it</button>
        </p>
      )}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <label>
          <span className={lbl}>Platform</span>
          <select className={input} value={provider} onChange={(e) => set({ provider: e.target.value })}>
            {(Object.keys(PROVIDER_LABEL) as LiveProvider[]).map((k) => (
              <option key={k} value={k}>{PROVIDER_LABEL[k]}</option>
            ))}
          </select>
        </label>
        <label>
          <span className={lbl}>Date and start time</span>
          <input type="datetime-local" className={input} value={toLocal(s.starts_at as string)} onChange={(e) => set({ starts_at: e.target.value ? new Date(e.target.value).toISOString() : '' })} />
        </label>
        <Num label="Duration" value={(s.duration_min as number) ?? 60} onChange={(n) => set({ duration_min: Math.max(5, n) })} min={5} suffix="minutes" />
      </div>
      <label className="block">
        <span className={lbl}>Meeting link</span>
        <input className={input} value={url} onChange={(e) => set({ url: e.target.value.trim() })} placeholder={provider === 'google_meet' ? 'https://meet.google.com/abc-defg-hij' : 'https://…'} />
        {bad && <span className="block mt-1 text-[12.5px] text-rose-600">{provider === 'google_meet' ? 'This does not look like a Google Meet link (https://meet.google.com/abc-defg-hij).' : 'The link must start with https://'}</span>}
        <span className="block mt-1 text-[12.5px] text-slate-500">
          {provider === 'google_meet' ? (
            <>
              <a href="https://meet.google.com/new" target="_blank" rel="noopener noreferrer" className="font-semibold text-accent-ink">Create a Google Meet link</a> in a new tab, copy the meeting link and paste it here. Use "Schedule in Google Calendar" there for a link that lasts until the class.
            </>
          ) : provider === 'brigether' ? (
            'Create the meeting in Brigether and paste its link here.'
          ) : (
            'Paste the meeting link (Zoom, Teams, Jitsi…).'
          )}{' '}
          Students only receive the link when joining opens.
        </span>
      </label>
      <div className="grid sm:grid-cols-2 gap-4">
        <Num label="Students can join from" value={(s.join_opens_min as number) ?? 15} onChange={(n) => set({ join_opens_min: Math.min(120, Math.max(0, n)) })} max={120} suffix="minutes before the start" />
        <label>
          <span className={lbl}>Recording link (after the class)</span>
          <input className={input} value={(s.recording_url as string) || ''} onChange={(e) => set({ recording_url: e.target.value.trim() })} placeholder="YouTube (unlisted) or another https link" />
        </label>
      </div>
      {!cancelled && !!s.starts_at && (
        <button type="button" onClick={() => window.confirm('Cancel this live class? Every student is notified.') && set({ status: 'cancelled' })} className="text-[13.5px] font-semibold text-rose-600 cursor-pointer">
          Cancel this class
        </button>
      )}
      <p className="text-[12.5px] text-slate-500">
        Students are notified when you schedule, move or cancel the class and when a recording is added, and reminded the day before and an hour before. Joining records their attendance. For work after the class, add an Assignment right after it in this module.
      </p>
    </div>
  );
};

// ---------------------------------------------------------------------
// Earlier versions of an item
// ---------------------------------------------------------------------
interface Version {
  id: number;
  version: number;
  title: string;
  summary: string;
  blocks: Block[];
  settings: ItemSettings;
  saved_at: string;
}
const Versions: React.FC<{ item: DbItem; onRestore: (v: Version) => void }> = ({ item, onRestore }) => {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<Version[] | null>(null);
  useEffect(() => {
    if (!open) return;
    supabase!
      .from('lms_item_versions')
      .select('id,version,title,summary,blocks,settings,saved_at')
      .eq('item_id', item.id)
      .order('version', { ascending: false })
      .limit(30)
      .then(({ data }) => setList((data as Version[]) || []));
  }, [open, item.id, item.version]);
  return (
    <details className="border border-[#E3EBF5] bg-white" onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary className="px-4 py-2.5 text-[13.5px] font-semibold text-[#071C41] cursor-pointer inline-flex items-center gap-2">
        <History className="w-4 h-4 text-slate-400" /> Earlier versions (this is version {item.version})
      </summary>
      <div className="px-4 pb-3">
        {!list ? (
          <Loader2 className="w-5 h-5 animate-spin text-accent-ink" />
        ) : !list.length ? (
          <p className="text-[13px] text-slate-500">No earlier versions yet. A copy is kept every time this item changes.</p>
        ) : (
          <ul className="divide-y divide-[#EEF3F9]">
            {list.map((v) => (
              <li key={v.id} className="py-2 flex items-center gap-3 text-[13px]">
                <span className="flex-1">
                  Version {v.version} · {fmtDate(v.saved_at, true)} · {(v.blocks || []).length} blocks
                </span>
                <button type="button" onClick={() => window.confirm(`Go back to version ${v.version}? The current version is kept too.`) && onRestore(v)} className="text-accent-ink font-semibold cursor-pointer">
                  Restore
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
};

// ---------------------------------------------------------------------
// Class groups (cohorts): start dates students choose when registering
// ---------------------------------------------------------------------
interface CohortRow {
  id: string;
  course_id: string;
  name: string;
  starts_on: string | null;
  ends_on: string | null;
  capacity: number | null;
  enrol_open: boolean;
}
const CohortsEditor: React.FC<{ course: string }> = ({ course }) => {
  const [rows, setRows] = useState<CohortRow[] | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    supabase!
      .from('lms_cohorts')
      .select('*')
      .eq('course_id', course)
      .order('starts_on', { ascending: true })
      .then(({ data, error: e }) => (e ? setError(lmsError(e)) : setRows((data as CohortRow[]) || [])));
  }, [course]);
  useEffect(load, [load]);
  const save = async (id: string, p: Partial<CohortRow>) => {
    setRows((r) => r && r.map((x) => (x.id === id ? { ...x, ...p } : x)));
    const { error: e } = await supabase!.from('lms_cohorts').update(p).eq('id', id);
    if (e) setError(lmsError(e));
  };
  const add = async () => {
    const { error: e } = await supabase!.from('lms_cohorts').insert({ course_id: course, name: `Intake ${(rows?.length || 0) + 1}` });
    if (e) return setError(lmsError(e));
    load();
  };
  const remove = async (id: string) => {
    if (!window.confirm('Delete this class group? Students already in it keep their registration.')) return;
    const { error: e } = await supabase!.from('lms_cohorts').delete().eq('id', id);
    if (e) return setError(lmsError(e));
    load();
  };
  if (!rows) return <Loader2 className="w-6 h-6 animate-spin text-accent-ink" />;
  return (
    <div className="space-y-4">
      <p className="text-[13.5px] text-slate-500">
        Class groups are intakes with their own start date, for instructor-led courses. When at least one is open, students must choose one when they register, and a full group stops taking registrations.
      </p>
      {error && <p className="text-[14px] text-rose-600">{error}</p>}
      {rows.map((h) => (
        <div key={h.id} className="border border-[#DCE6F2] bg-white p-4 grid sm:grid-cols-[1.4fr_1fr_1fr_6rem_auto] gap-3 items-end">
          <label>
            <span className={lbl}>Name</span>
            <input className={input} value={h.name} onChange={(e) => setRows((r) => r && r.map((x) => (x.id === h.id ? { ...x, name: e.target.value } : x)))} onBlur={(e) => save(h.id, { name: e.target.value.trim() || 'Intake' })} />
          </label>
          <label>
            <span className={lbl}>Starts</span>
            <input type="date" className={input} value={h.starts_on || ''} onChange={(e) => save(h.id, { starts_on: e.target.value || null })} />
          </label>
          <label>
            <span className={lbl}>Ends</span>
            <input type="date" className={input} value={h.ends_on || ''} onChange={(e) => save(h.id, { ends_on: e.target.value || null })} />
          </label>
          <label>
            <span className={lbl}>Places</span>
            <input type="number" min={1} className={input} value={h.capacity ?? ''} placeholder="Any" onChange={(e) => save(h.id, { capacity: e.target.value ? Number(e.target.value) : null })} />
          </label>
          <div className="flex items-center gap-3 pb-2">
            <label className="flex items-center gap-1.5 text-[13px] text-[#071C41]">
              <input type="checkbox" checked={h.enrol_open} onChange={(e) => save(h.id, { enrol_open: e.target.checked })} className="accent-[var(--accent-ink)]" /> Open
            </label>
            <button type="button" onClick={() => remove(h.id)} aria-label="Delete class group" className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      ))}
      <button type="button" onClick={add} className={`${btn} border border-dashed border-[#9CC9F0] text-accent-ink bg-white`}>
        <Plus className="w-4 h-4" /> Add class group
      </button>
    </div>
  );
};

// ---------------------------------------------------------------------
// The builder for one course
// ---------------------------------------------------------------------
type Tab = 'content' | 'details' | 'bank' | 'live' | 'announcements' | 'discussion' | 'marking' | 'students' | 'results' | 'groups';

const Builder: React.FC<{ courseId: string }> = ({ courseId }) => {
  const [data, setData] = useState<BuilderData | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>((new URLSearchParams(window.location.search).get('tab') as Tab) || 'content');
  const [sel, setSel] = useState<string>(''); // module id or item id
  const [toMark, setToMark] = useState<number | null>(null);
  const [check, setCheck] = useState<{ problems: string[]; warnings: string[] } | null>(null);
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [drag, setDrag] = useState<{ kind: 'module' | 'item'; id: string } | null>(null);
  const saver = useSaver();

  const load = useCallback(async () => {
    try {
      const d = await rpc<BuilderData>('lms_builder_load', { p_course: courseId });
      setData(d);
      setSel((s) => s || d.items.find((i) => i.position >= 0)?.id || d.modules[0]?.id || '');
    } catch (e) {
      setError(lmsError(e, 'This course could not be opened.'));
    }
  }, [courseId]);
  useEffect(() => {
    load();
  }, [load]);

  const modules = useMemo(() => (data ? [...data.modules].sort((a, b) => a.position - b.position) : []), [data]);
  const itemsOf = useCallback((m: string) => (data ? data.items.filter((i) => i.module_id === m).sort((a, b) => a.position - b.position) : []), [data]);

  if (error)
    return (
      <div className="bg-rose-50 border border-rose-100 p-6">
        <p className="text-rose-700">{error}</p>
        <a href="builder.html" className="mt-3 inline-block font-semibold text-accent-ink">Back to my courses</a>
      </div>
    );
  if (!data) return <Loader2 className="w-7 h-7 animate-spin text-accent-ink" />;

  const st = data.settings;
  const item = data.items.find((i) => i.id === sel);
  const mod = data.modules.find((m) => m.id === sel) || (item && data.modules.find((m) => m.id === item.module_id));
  const folder = (id: string) => `course/${courseId}/${id}`;

  // ---- local + remote updates ----
  const patchItem = (id: string, p: Partial<DbItem>) => {
    setData((d) => d && { ...d, items: d.items.map((i) => (i.id === id ? { ...i, ...p } : i)) });
    saver.queue(`item:${id}:${Object.keys(p).sort().join(',')}`, () => write('lms_items', id, p as Record<string, unknown>));
  };
  const patchSettings = (it: DbItem, p: ItemSettings) => {
    const settings = { ...it.settings, ...p };
    setData((d) => d && { ...d, items: d.items.map((i) => (i.id === it.id ? { ...i, settings } : i)) });
    saver.queue(`item:${it.id}:settings`, () => write('lms_items', it.id, { settings }));
  };
  const patchModule = (id: string, p: Partial<DbModule>) => {
    setData((d) => d && { ...d, modules: d.modules.map((m) => (m.id === id ? { ...m, ...p } : m)) });
    saver.queue(`module:${id}:${Object.keys(p).join(',')}`, () => write('lms_modules', id, p as Record<string, unknown>));
  };
  const patchCourse = (p: Partial<CourseSettings>) => {
    setData((d) => d && { ...d, settings: { ...d.settings, ...p } });
    saver.queue(`course:${Object.keys(p).join(',')}`, () => write('lms_courses', courseId, p as Record<string, unknown>, 'course_id'));
  };
  const patchQuestion = (q: DbQuestion) => {
    setData((d) => d && { ...d, questions: d.questions.map((x) => (x.id === q.id ? q : x)) });
    const { id, type, prompt, image_url, options, answer, explanation, points } = q;
    saver.queue(`q:${id}`, () => write('lms_questions', id, { type, prompt, image_url, options, answer, explanation, points }));
  };

  const addModule = async () => {
    const position = (modules[modules.length - 1]?.position || 0) + 1;
    const { data: m, error: e } = await supabase!.from('lms_modules').insert({ course_id: courseId, title: `Module ${modules.length + 1}`, position }).select().single();
    if (e) return window.alert(lmsError(e));
    setData((d) => d && { ...d, modules: [...d.modules, m as DbModule] });
    setSel((m as DbModule).id);
  };
  const addItem = async (moduleId: string, kind: ItemKind) => {
    const list = itemsOf(moduleId);
    const defaults: Record<ItemKind, ItemSettings> = {
      lesson: { min_watch_pct: 0 },
      quiz: { pass_mark: st.quiz_pass ?? 70, attempts: 0, time_limit_min: 0, shuffle_questions: true, shuffle_options: true, review: 'after_submit' },
      assignment: { max_points: 100, pass_mark: st.assignment_pass ?? 60, allow_resubmit: true, max_resubmits: 2, late: 'accept_flag', submission_types: ['file', 'text', 'link'], max_file_mb: 20, requires_approval: false },
      project: { max_points: 100, pass_mark: st.assignment_pass ?? 60, allow_resubmit: true, max_resubmits: 1, late: 'accept_flag', submission_types: ['file', 'text', 'link'], max_file_mb: 50, requires_approval: true },
      live: { provider: 'google_meet', duration_min: 60, join_opens_min: 15, status: 'scheduled' },
    };
    const { data: it, error: e } = await supabase!
      .from('lms_items')
      .insert({ course_id: courseId, module_id: moduleId, kind, title: `New ${KIND_LABEL[kind].toLowerCase()}`, position: (list[list.length - 1]?.position || 0) + 1, settings: defaults[kind], mandatory: kind !== 'live' })
      .select()
      .single();
    if (e) return window.alert(lmsError(e));
    setData((d) => d && { ...d, items: [...d.items, it as DbItem] });
    setSel((it as DbItem).id);
  };
  const remove = async (kind: 'module' | 'item', id: string, label: string) => {
    if (!window.confirm(`Remove "${label}"?${kind === 'module' ? ' Everything inside it is removed too.' : ''} If students have already worked on it, it is hidden instead so their records stay.`)) return;
    await saver.flush();
    try {
      const r = await rpc<string>('lms_remove', { p_kind: kind, p_id: id });
      await load();
      setSel('');
      setStatusMsg(r === 'archived' ? 'Students had already used it, so it was hidden rather than deleted.' : 'Removed.');
    } catch (e) {
      window.alert(lmsError(e));
    }
  };
  const duplicate = async (kind: 'module' | 'item', id: string) => {
    await saver.flush();
    try {
      const nid = await rpc<string>(kind === 'module' ? 'lms_duplicate_module' : 'lms_duplicate_item', kind === 'module' ? { p_module: id } : { p_item: id });
      await load();
      setSel(nid);
    } catch (e) {
      window.alert(lmsError(e));
    }
  };

  // ---- ordering (drag and drop, or the arrow buttons) ----
  const reorderItems = async (moduleId: string, ids: string[]) => {
    setData((d) => d && { ...d, items: d.items.map((i) => (ids.includes(i.id) ? { ...i, module_id: moduleId, position: ids.indexOf(i.id) + 1 } : i)) });
    try {
      await rpc('lms_reorder', { p_course: courseId, p_kind: 'item', p_ids: ids, p_module: moduleId });
    } catch (e) {
      window.alert(lmsError(e));
      load();
    }
  };
  const reorderModules = async (ids: string[]) => {
    setData((d) => d && { ...d, modules: d.modules.map((m) => (ids.includes(m.id) ? { ...m, position: ids.indexOf(m.id) + 1 } : m)) });
    try {
      await rpc('lms_reorder', { p_course: courseId, p_kind: 'module', p_ids: ids });
    } catch (e) {
      window.alert(lmsError(e));
      load();
    }
  };
  const dropOnItem = (target: DbItem) => {
    if (!drag) return;
    if (drag.kind === 'item' && drag.id !== target.id) {
      const moving = data.items.find((i) => i.id === drag.id)!;
      const ids = itemsOf(target.module_id).map((i) => i.id).filter((x) => x !== drag.id);
      ids.splice(ids.indexOf(target.id), 0, drag.id);
      reorderItems(target.module_id, ids);
      if (moving.module_id !== target.module_id) reorderItems(moving.module_id, itemsOf(moving.module_id).map((i) => i.id).filter((x) => x !== drag.id));
    }
    setDrag(null);
  };
  const dropOnModule = (target: DbModule) => {
    if (!drag) return;
    if (drag.kind === 'module' && drag.id !== target.id) {
      const ids = modules.map((m) => m.id).filter((x) => x !== drag.id);
      ids.splice(ids.indexOf(target.id), 0, drag.id);
      reorderModules(ids);
    } else if (drag.kind === 'item') {
      const moving = data.items.find((i) => i.id === drag.id)!;
      if (moving.module_id !== target.id) {
        reorderItems(target.id, [...itemsOf(target.id).map((i) => i.id), drag.id]);
        reorderItems(moving.module_id, itemsOf(moving.module_id).map((i) => i.id).filter((x) => x !== drag.id));
      }
    }
    setDrag(null);
  };
  const moveItem = (it: DbItem, d: number) => {
    const ids = itemsOf(it.module_id).map((i) => i.id);
    const k = ids.indexOf(it.id);
    if (k + d < 0 || k + d >= ids.length) return;
    ids.splice(k, 1);
    ids.splice(k + d, 0, it.id);
    reorderItems(it.module_id, ids);
  };
  const moveModule = (m: DbModule, d: number) => {
    const ids = modules.map((x) => x.id);
    const k = ids.indexOf(m.id);
    if (k + d < 0 || k + d >= ids.length) return;
    ids.splice(k, 1);
    ids.splice(k + d, 0, m.id);
    reorderModules(ids);
  };

  // ---- approval ----
  const runCheck = async () => {
    await saver.flush();
    const c = await rpc<{ problems: string[]; warnings: string[] }>('lms_check_course', { p_course: courseId });
    setCheck(c);
    return c;
  };
  const setStatus = async (status: CourseStatus, note = '') => {
    setStatusBusy(true);
    setStatusMsg('');
    try {
      await saver.flush();
      await rpc('lms_set_status', { p_course: courseId, p_status: status, p_note: note });
      setData((d) => d && { ...d, settings: { ...d.settings, status, review_note: data.is_admin && (status === 'draft' || status === 'review') ? note : d.settings.review_note } });
      setStatusMsg(
        status === 'review' ? 'Sent to estemsol for approval.' : status === 'published' ? 'Published. Paid students can now open the course.' : status === 'archived' ? 'Archived.' : 'Moved back to draft.'
      );
      setCheck(null);
    } catch (e) {
      setStatusMsg(lmsError(e));
      runCheck();
    } finally {
      setStatusBusy(false);
    }
  };

  const quizQuestions = (id: string) => data.questions.filter((q) => q.item_id === id).sort((a, b) => a.position - b.position);
  const bank = data.questions.filter((q) => !q.item_id).sort((a, b) => a.position - b.position);
  const addQuestion = async (itemId: string | null, type: DbQuestion['type']) => {
    const list = itemId ? quizQuestions(itemId) : bank;
    const { data: q, error: e } = await supabase!
      .from('lms_questions')
      .insert({ course_id: courseId, item_id: itemId, position: (list[list.length - 1]?.position || 0) + 1, ...blankQuestion(type) })
      .select()
      .single();
    if (e) return window.alert(lmsError(e));
    setData((d) => d && { ...d, questions: [...d.questions, q as DbQuestion] });
  };
  const deleteQuestion = async (id: string) => {
    const { error: e } = await supabase!.from('lms_questions').delete().eq('id', id);
    if (e) return window.alert(lmsError(e));
    setData((d) => d && { ...d, questions: d.questions.filter((q) => q.id !== id) });
  };
  const moveQuestion = (list: DbQuestion[], q: DbQuestion, d: number) => {
    const k = list.indexOf(q);
    const other = list[k + d];
    if (!other) return;
    patchQuestionPos(q.id, other.position);
    patchQuestionPos(other.id, q.position);
  };
  const patchQuestionPos = (id: string, position: number) => {
    setData((d) => d && { ...d, questions: d.questions.map((x) => (x.id === id ? { ...x, position } : x)) });
    saver.queue(`qpos:${id}`, () => write('lms_questions', id, { position }), 300);
  };

  // a plain function (not a component) so typing in a question never remounts it
  const questionList = (list: DbQuestion[], itemId: string | null) => (
    <div className="space-y-3">
      {list.map((q, i) => (
        <QuestionEditor
          key={q.id}
          q={q}
          index={i}
          count={list.length}
          folder={folder(itemId || 'bank')}
          onChange={patchQuestion}
          onMove={(d) => moveQuestion(list, q, d)}
          onDelete={() => deleteQuestion(q.id)}
        />
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[13px] text-slate-600">Add a question:</span>
        {QUESTION_TYPES.map((t) => (
          <button key={t.type} type="button" onClick={() => addQuestion(itemId, t.type)} className="px-2.5 py-1.5 border border-[#DCE6F2] bg-white text-[12.5px] font-medium text-[#071C41] hover:border-accent cursor-pointer">
            + {t.label}
          </button>
        ))}
      </div>
    </div>
  );

  const saveText = saver.state.error
    ? saver.state.error
    : saver.state.pending || saver.waiting()
      ? 'Saving…'
      : saver.state.at
        ? `All changes saved · ${saver.state.at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
        : 'Changes save automatically';

  const tabs: [Tab, string][] = [
    ['content', 'Content'],
    ['details', 'Course details'],
    ['bank', `Question bank (${bank.length})`],
    ['live', `Live classes (${data.items.filter((i) => i.kind === 'live').length})`],
    ['announcements', 'Announcements'],
    ['discussion', 'Discussion'],
    ['marking', `Marking${toMark ? ` (${toMark})` : ''}`],
    ['students', `Students (${data.students})`],
    ['results', 'Results'],
    ['groups', 'Class groups'],
  ];

  return (
    <div>
      {/* header: status + actions */}
      <div className="flex flex-wrap items-start gap-4 justify-between">
        <div className="min-w-0">
          <a href="builder.html" className="inline-flex items-center gap-1 text-[13px] text-slate-500 hover:text-accent-ink">
            <ArrowLeft className="w-3.5 h-3.5" /> My courses
          </a>
          <h2 className="mt-1 font-display font-bold text-[24px] leading-tight text-[#071C41]">{data.course.title}</h2>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px]">
            <span className={`px-2 py-0.5 font-semibold ${STATUS_LABEL[st.status][1]}`}>{STATUS_LABEL[st.status][0]}</span>
            <span className={saver.state.error ? 'text-rose-600' : 'text-slate-500'} aria-live="polite">
              {saveText}
            </span>
            {saver.state.error && (
              <button type="button" onClick={saver.retry} className="font-semibold text-accent-ink cursor-pointer">
                Try again
              </button>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={courseUrl(courseId, item?.id)} target="_blank" rel="noopener" className={`${btn} border border-[#DCE6F2] bg-white text-[#071C41]`}>
            <Eye className="w-4 h-4" /> Preview as student
          </a>
          {(st.status === 'draft' || (st.status === 'review' && !data.is_admin)) && (
            <button
              type="button"
              disabled={statusBusy}
              onClick={async () => {
                if (st.status === 'review') return setStatus('draft');
                const c = await runCheck();
                if (!c.problems.length && (!c.warnings.length || window.confirm(`${c.warnings.length} things still look unfinished (listed on the page). Send for approval anyway?`)))
                  setStatus(data.is_admin ? 'published' : 'review');
              }}
              className={`${btn} ${st.status === 'review' ? 'border border-[#DCE6F2] bg-white text-on-accent' : 'bg-accent text-on-accent'}`}
            >
              {statusBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {st.status === 'review' ? 'Withdraw from review' : data.is_admin ? 'Check and publish' : 'Submit for approval'}
            </button>
          )}
          {data.is_admin && st.status === 'review' && (
            <>
              <button type="button" disabled={statusBusy} onClick={() => setStatus('published')} className={`${btn} bg-emerald-600 text-white`}>
                <CheckCircle2 className="w-4 h-4" /> Approve and publish
              </button>
              <button
                type="button"
                disabled={statusBusy}
                onClick={() => {
                  const note = window.prompt('What should the instructor change? (they will see this note)');
                  if (note) setStatus('draft', note);
                }}
                className={`${btn} border border-amber-300 text-amber-800 bg-white`}
              >
                Send back
              </button>
            </>
          )}
          {data.is_admin && st.status === 'published' && (
            <button type="button" disabled={statusBusy} onClick={() => window.confirm('Unpublish? Students will not be able to open it until you publish again. Their progress is kept.') && setStatus('draft')} className={`${btn} border border-[#DCE6F2] bg-white text-[#071C41]`}>
              Unpublish
            </button>
          )}
          {data.is_admin && st.status !== 'archived' && (
            <button type="button" disabled={statusBusy} onClick={() => window.confirm('Archive this course? It closes for students; all records are kept.') && setStatus('archived')} className={`${btn} text-rose-600 hover:bg-rose-50`}>
              Archive
            </button>
          )}
          {data.is_admin && st.status === 'archived' && (
            <button type="button" disabled={statusBusy} onClick={() => setStatus('draft')} className={`${btn} border border-[#DCE6F2] bg-white text-[#071C41]`}>
              Restore to draft
            </button>
          )}
        </div>
      </div>
      {statusMsg && <p className="mt-3 text-[14px] text-accent-ink" role="status">{statusMsg}</p>}
      {st.review_note && st.status === 'draft' && (
        <p className="mt-3 bg-amber-50 border border-amber-100 p-3.5 text-[14px] text-amber-900">
          <strong>Note from estemsol:</strong> {st.review_note}
        </p>
      )}
      {st.status === 'published' && <p className="mt-3 text-[13px] text-slate-500">This course is live. Changes reach students as soon as they save, and every earlier version of a lesson is kept.</p>}
      {check && (check.problems.length > 0 || check.warnings.length > 0) && (
        <div className="mt-4 border border-amber-200 bg-amber-50 p-4">
          {check.problems.length > 0 && (
            <>
              <p className="font-semibold text-[14px] text-rose-700">Fix before it can go live</p>
              <ul className="mt-1 list-disc pl-5 text-[13.5px] text-rose-700">{check.problems.map((p) => <li key={p}>{p}</li>)}</ul>
            </>
          )}
          {check.warnings.length > 0 && (
            <>
              <p className="mt-2 font-semibold text-[14px] text-amber-900">Still unfinished ({check.warnings.length})</p>
              <ul className="mt-1 list-disc pl-5 text-[13.5px] text-amber-900 max-h-40 overflow-y-auto">{check.warnings.map((p) => <li key={p}>{p}</li>)}</ul>
            </>
          )}
        </div>
      )}

      <div className="mt-6 flex gap-1 overflow-x-auto border-b border-[#E3EBF5]" role="tablist">
        {tabs.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`shrink-0 px-4 py-2.5 text-[14px] font-semibold border-b-2 -mb-px cursor-pointer ${tab === k ? 'border-accent text-accent-ink' : 'border-transparent text-slate-600 hover:text-[#071C41]'}`}>
            {l}
          </button>
        ))}
      </div>

      {tab === 'content' && (
        <div className="mt-6 lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-8">
          {/* structure */}
          <aside className="mb-6 lg:mb-0">
            <div className="lg:sticky lg:top-28 space-y-2 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto pr-1">
              {modules.map((m, mi) => (
                <section
                  key={m.id}
                  className={` border bg-white ${drag ? 'border-dashed border-[#9CC9F0]' : 'border-[#E3EBF5]'}`}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.stopPropagation();
                    dropOnModule(m);
                  }}
                >
                  <div
                    draggable
                    onDragStart={() => setDrag({ kind: 'module', id: m.id })}
                    onDragEnd={() => setDrag(null)}
                    onClick={() => setSel(m.id)}
                    role="button"
                    tabIndex={0}
                    aria-pressed={sel === m.id}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(m.id); } }}
                    className={`flex items-start gap-2 px-3 py-2.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${sel === m.id ? 'bg-accent-soft' : 'hover:bg-[#F7FAFD]'}`}
                  >
                    <GripVertical className="w-4 h-4 mt-0.5 text-slate-300 cursor-grab shrink-0" aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block text-[11.5px] text-slate-500">Module {mi + 1}</span>
                      <span className="block text-[13.5px] font-semibold leading-snug text-[#071C41]">{m.title}</span>
                    </span>
                  </div>
                  <ul className="pb-1.5">
                    {itemsOf(m.id).map((it) => {
                      const Icon = ICON[it.kind];
                      const empty = it.kind === 'lesson' ? !it.blocks.length : it.kind === 'quiz' ? !quizQuestions(it.id).length : it.kind === 'live' ? !it.settings.url || !it.settings.starts_at : !it.blocks.length && !it.summary;
                      return (
                        <li
                          key={it.id}
                          draggable
                          onDragStart={(e) => {
                            e.stopPropagation();
                            setDrag({ kind: 'item', id: it.id });
                          }}
                          onDragEnd={() => setDrag(null)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            e.stopPropagation();
                            dropOnItem(it);
                          }}
                        >
                          <button type="button" onClick={() => setSel(it.id)} className={`w-full flex items-center gap-2 pl-4 pr-3 py-1.5 text-left cursor-pointer ${sel === it.id ? 'bg-accent-soft' : 'hover:bg-[#F7FAFD]'}`}>
                            <GripVertical className="w-3.5 h-3.5 text-slate-300 cursor-grab shrink-0" aria-hidden="true" />
                            <Icon className="w-4 h-4 text-accent-ink shrink-0" />
                            <span className={`flex-1 min-w-0 truncate text-[13px] ${sel === it.id ? 'font-semibold text-[#071C41]' : 'text-[#1F2E4A]'}`}>{it.title}</span>
                            {empty ? (
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" title="No content yet" />
                            ) : it.settings.starter ? (
                              <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0" title="Starter draft: review before publishing" />
                            ) : null}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
              <button type="button" onClick={addModule} className={`${btn} w-full border border-dashed border-[#9CC9F0] text-accent-ink bg-white`}>
                <Plus className="w-4 h-4" /> Add module
              </button>
              <p className="text-[12px] text-slate-500 px-1">Drag items to reorder them or move them to another module. An amber dot means no content yet; a blue dot means a starter draft you have not reviewed yet.</p>
            </div>
          </aside>

          {/* editor */}
          <section className="min-w-0">
            {!sel && <p className="text-slate-500">Choose a module or an item on the left.</p>}
            {mod && !item && sel === mod.id && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display font-semibold text-[18px] text-[#071C41] flex-1">Module</h3>
                  <button type="button" onClick={() => moveModule(mod, -1)} className={`${btn} border border-[#DCE6F2] bg-white`} aria-label="Move module up"><ArrowUp className="w-4 h-4" /></button>
                  <button type="button" onClick={() => moveModule(mod, 1)} className={`${btn} border border-[#DCE6F2] bg-white`} aria-label="Move module down"><ArrowDown className="w-4 h-4" /></button>
                  <button type="button" onClick={() => duplicate('module', mod.id)} className={`${btn} border border-[#DCE6F2] bg-white`}><Copy className="w-4 h-4" /> Duplicate</button>
                  <button type="button" onClick={() => remove('module', mod.id, mod.title)} className={`${btn} text-rose-600 hover:bg-rose-50`}><Trash2 className="w-4 h-4" /> Remove</button>
                </div>
                <label className="block"><span className={lbl}>Module title</span><input className={input} value={mod.title} onChange={(e) => patchModule(mod.id, { title: e.target.value })} /></label>
                <label className="block"><span className={lbl}>Module outcome (what students can do after it)</span><textarea className={input} rows={2} value={mod.outcome || ''} onChange={(e) => patchModule(mod.id, { outcome: e.target.value })} /></label>
                <label className="block"><span className={lbl}>Overview</span><textarea className={input} rows={3} value={mod.summary || ''} onChange={(e) => patchModule(mod.id, { summary: e.target.value })} /></label>
                <ReadingsEditor value={mod.readings || []} onChange={(v) => patchModule(mod.id, { readings: v })} input={input} label={lbl} btn={btn} />
                <div className="border border-[#E3EBF5] bg-white p-4">
                  <p className="text-[13.5px] font-semibold text-[#071C41]">Add to this module</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {(['lesson', 'quiz', 'assignment', 'project', 'live'] as ItemKind[]).map((k) => {
                      const Icon = ICON[k];
                      return (
                        <button key={k} type="button" onClick={() => addItem(mod.id, k)} className={`${btn} border border-[#DCE6F2] bg-white text-[#071C41] hover:border-accent`}>
                          <Icon className="w-4 h-4 text-accent-ink" /> {KIND_LABEL[k]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {item && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-accent-soft text-accent-ink text-[12.5px] font-semibold">
                    {React.createElement(ICON[item.kind], { className: 'w-3.5 h-3.5' })} {KIND_LABEL[item.kind]}
                  </span>
                  <span className="text-[12.5px] text-slate-500">in {mod?.title}</span>
                  <span className="flex-1" />
                  <button type="button" onClick={() => moveItem(item, -1)} className={`${btn} border border-[#DCE6F2] bg-white`} aria-label="Move up"><ArrowUp className="w-4 h-4" /></button>
                  <button type="button" onClick={() => moveItem(item, 1)} className={`${btn} border border-[#DCE6F2] bg-white`} aria-label="Move down"><ArrowDown className="w-4 h-4" /></button>
                  <select
                    value={item.module_id}
                    onChange={(e) => {
                      const target = e.target.value;
                      reorderItems(target, [...itemsOf(target).map((i) => i.id), item.id]);
                      reorderItems(item.module_id, itemsOf(item.module_id).map((i) => i.id).filter((x) => x !== item.id));
                    }}
                    className="px-2 py-2 border border-[#DCE6F2] text-[13px] bg-white cursor-pointer"
                    aria-label="Move to module"
                  >
                    {modules.map((m, i) => (
                      <option key={m.id} value={m.id}>Module {i + 1}: {m.title.slice(0, 40)}</option>
                    ))}
                  </select>
                  <a href={courseUrl(courseId, item.id)} target="_blank" rel="noopener" className={`${btn} border border-[#DCE6F2] bg-white`}><Eye className="w-4 h-4" /> Preview</a>
                  <button type="button" onClick={() => duplicate('item', item.id)} className={`${btn} border border-[#DCE6F2] bg-white`}><Copy className="w-4 h-4" /> Duplicate</button>
                  <button type="button" onClick={() => remove('item', item.id, item.title)} aria-label={`Remove ${item.title}`} className={`${btn} text-rose-600 hover:bg-rose-50`}><Trash2 className="w-4 h-4" /></button>
                </div>
                {item.settings.starter && (
                  <div className="border border-sky-200 bg-sky-50 p-4 flex flex-wrap items-start gap-3">
                    <div className="flex-1 min-w-[16rem] text-[13.5px] text-[#0B3A6B]">
                      <p className="font-semibold">Starter draft from the Estemsol Academy curriculum</p>
                      <p className="mt-1">
                        {item.kind === 'quiz'
                          ? 'These questions were written from the curriculum. Check every question and answer, adapt them to what you taught, and add or remove questions.'
                          : 'This lesson was written from the curriculum. Check it, adapt the examples and steps to your version of the software, add your video and files, then mark it as reviewed.'}{' '}
                        Students only see it once the course is published.
                      </p>
                    </div>
                    <button type="button" onClick={() => patchSettings(item, { starter: false })} className={`${btn} bg-[#071C41] text-white`}>
                      <CheckCircle2 className="w-4 h-4" /> Mark as reviewed
                    </button>
                  </div>
                )}
                <label className="block"><span className={lbl}>Title</span><input className={`${input} text-[16px] font-semibold`} value={item.title} onChange={(e) => patchItem(item.id, { title: e.target.value })} /></label>
                <label className="block">
                  <span className={lbl}>{item.kind === 'lesson' ? 'Short introduction (optional)' : 'Introduction shown to students'}</span>
                  <textarea className={input} rows={2} value={item.summary || ''} onChange={(e) => patchItem(item.id, { summary: e.target.value })} />
                </label>
                <Check
                  label="Required: students must finish this before the next steps open"
                  checked={item.mandatory}
                  onChange={(v) => patchItem(item.id, { mandatory: v })}
                  hint={st.sequential ? undefined : 'This course is not in strict order (see Course details), so nothing is locked.'}
                />

                {item.kind === 'lesson' && (
                  <>
                    <div>
                      <h3 className="font-display font-semibold text-[16px] text-[#071C41] mb-2">Lesson content</h3>
                      <BlocksEditor
                        blocks={item.blocks}
                        folder={folder(item.id)}
                        onChange={(blocks) => patchItem(item.id, item.settings.starter ? { blocks, settings: { ...item.settings, starter: false } } : { blocks })}
                      />
                    </div>
                    <LessonChecklist blocks={item.blocks} />
                    {item.blocks.some((b) => b.type === 'video') && (
                      <Num label="Students must watch at least" value={item.settings.min_watch_pct ?? 0} onChange={(n) => patchSettings(item, { min_watch_pct: Math.min(100, n) })} max={100} suffix="% of each video" hint="0 = they can mark the lesson complete at any time" />
                    )}
                  </>
                )}
                {item.kind === 'quiz' && (
                  <>
                    <QuizSettings s={item.settings} set={(p) => patchSettings(item, p)} bank={bank.length} />
                    <div>
                      <h3 className="font-display font-semibold text-[16px] text-[#071C41] mb-2">
                        Questions ({quizQuestions(item.id).length}
                        {quizQuestions(item.id).some((q) => questionProblem(q)) ? ', some unfinished' : ''})
                      </h3>
                      {questionList(quizQuestions(item.id), item.id)}
                    </div>
                  </>
                )}
                {item.kind === 'live' && (
                  <>
                    <div>
                      <h3 className="font-display font-semibold text-[16px] text-[#071C41] mb-2">When and where</h3>
                      <LiveSettings s={item.settings} set={(p) => patchSettings(item, p)} />
                    </div>
                    <div>
                      <h3 className="font-display font-semibold text-[16px] text-[#071C41] mb-2">Instructions, then notes after the class</h3>
                      <BlocksEditor blocks={item.blocks} folder={folder(item.id)} onChange={(blocks) => patchItem(item.id, { blocks })} allow={['text', 'file', 'link', 'callout']} />
                    </div>
                  </>
                )}
                {(item.kind === 'assignment' || item.kind === 'project') && (
                  <>
                    <div>
                      <h3 className="font-display font-semibold text-[16px] text-[#071C41] mb-2">Brief, instructions and materials</h3>
                      <BlocksEditor blocks={item.blocks} folder={folder(item.id)} onChange={(blocks) => patchItem(item.id, { blocks })} allow={['text', 'file', 'link', 'image', 'video', 'callout']} />
                    </div>
                    <div>
                      <h3 className="font-display font-semibold text-[16px] text-[#071C41] mb-2">Submission and marking</h3>
                      <WorkSettings s={item.settings} set={(p) => patchSettings(item, p)} kind={item.kind} />
                    </div>
                  </>
                )}
                <Versions
                  item={item}
                  onRestore={(v) => {
                    patchItem(item.id, { title: v.title, summary: v.summary, blocks: v.blocks, settings: v.settings });
                    setTimeout(load, 1500);
                  }}
                />
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'details' && (
        <div className="mt-6 max-w-3xl space-y-5">
          <p className="text-[13.5px] text-slate-500">
            The course name, price, level and catalogue summary are set by estemsol in the admin dashboard. These details appear inside the course for enrolled students.
          </p>
          <div className="grid sm:grid-cols-2 gap-4">
            {(
              [
                ['banner_url', 'Course banner (wide image at the top of the course)'],
                ['thumbnail_url', 'Course thumbnail (square image)'],
              ] as const
            ).map(([k, l]) => (
              <div key={k}>
                <span className={lbl}>{l}</span>
                {st[k] ? (
                  <div className="flex items-center gap-3">
                    <QuestionImage src={`lms:${st[k]}`} className="h-16 border border-[#DCE6F2]" />
                    <button type="button" onClick={() => patchCourse({ [k]: '' } as Partial<CourseSettings>)} className="text-[13px] text-rose-600 cursor-pointer">Remove</button>
                  </div>
                ) : (
                  <Uploader folder={`course/${courseId}/media`} accept="image/*" label="Upload image" onDone={(f) => patchCourse({ [k]: f.path } as Partial<CourseSettings>)} />
                )}
              </div>
            ))}
          </div>
          <label className="block"><span className={lbl}>Course description</span><textarea className={input} rows={4} value={st.description || ''} onChange={(e) => patchCourse({ description: e.target.value })} /></label>
          {(
            [
              ['objectives', 'Learning outcomes (one per line)'],
              ['prerequisites', 'Prerequisites (one per line)'],
              ['requirements', 'Requirements: computer, software, internet (one per line)'],
              ['completion_rules', 'Completion and certificate requirements (one per line)'],
            ] as const
          ).map(([k, l]) => (
            <label key={k} className="block">
              <span className={lbl}>{l}</span>
              <textarea className={input} rows={4} value={(st[k] || []).join('\n')} onChange={(e) => patchCourse({ [k]: e.target.value.split('\n') } as Partial<CourseSettings>)} onBlur={(e) => patchCourse({ [k]: e.target.value.split('\n').map((x) => x.trim()).filter(Boolean) } as Partial<CourseSettings>)} />
            </label>
          ))}
          <div className="grid sm:grid-cols-2 gap-4">
            <label><span className={lbl}>Software and tools</span><textarea className={input} rows={3} value={st.tools || ''} onChange={(e) => patchCourse({ tools: e.target.value })} /></label>
            <label><span className={lbl}>Study time</span><textarea className={input} rows={3} value={st.study_hours || ''} onChange={(e) => patchCourse({ study_hours: e.target.value })} /></label>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <Num label="Default quiz pass mark" value={st.quiz_pass} onChange={(n) => patchCourse({ quiz_pass: Math.min(100, n) })} max={100} suffix="%" />
            <Num label="Default assignment pass mark" value={st.assignment_pass} onChange={(n) => patchCourse({ assignment_pass: Math.min(100, n) })} max={100} suffix="%" />
          </div>
          <Check
            label="Strict order: each required step must be finished before the next one opens"
            checked={st.sequential}
            onChange={(v) => patchCourse({ sequential: v })}
            hint="Recommended. Turn off only for reference courses that students can study in any order."
          />
          <Check
            label="Registrations need approval before the student can start"
            checked={!!st.enrol_approval}
            onChange={(v) => patchCourse({ enrol_approval: v })}
            hint="For courses with entry requirements. Approve or decline in Results and certificates."
          />
          {(() => {
            const r: CertRules = { ...DEFAULT_CERT_RULES, ...(st.cert_rules || {}), weights: { ...DEFAULT_CERT_RULES.weights, ...(st.cert_rules?.weights || {}) } };
            const setR = (p: Partial<CertRules>) => patchCourse({ cert_rules: { ...r, ...p } });
            const wsum = r.weights.quizzes + r.weights.assignments + r.weights.project + r.weights.exam;
            return (
              <div className="border border-[#DCE6F2] bg-white p-5 space-y-4">
                <h3 className="font-display font-semibold text-[16px] text-[#071C41]">Certificate rules</h3>
                <p className="text-[13px] text-slate-500">
                  A student gets the certificate when they have finished every required step and reach these marks. Only parts this course has are counted, and their weights are scaled to 100%.
                </p>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <Num label="Overall grade at least" value={r.overall_pass} onChange={(n) => setR({ overall_pass: Math.min(100, n) })} max={100} suffix="%" />
                  <Num label="Module quiz average at least" value={r.quiz_avg_min} onChange={(n) => setR({ quiz_avg_min: Math.min(100, n) })} max={100} suffix="%" />
                  <Num label="Each assignment at least" value={r.assignment_min} onChange={(n) => setR({ assignment_min: Math.min(100, n) })} max={100} suffix="%" />
                  <Num label="Final project at least" value={r.project_min} onChange={(n) => setR({ project_min: Math.min(100, n) })} max={100} suffix="%" />
                </div>
                <div>
                  <p className="text-[13px] font-semibold text-[#071C41]">Weight of each part in the overall grade {wsum !== 100 && <span className="font-normal text-slate-500">(adds up to {wsum}; scaled to 100%)</span>}</p>
                  <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-4">
                    {(
                      [
                        ['quizzes', 'Module quizzes'],
                        ['assignments', 'Assignments'],
                        ['project', 'Final project'],
                        ['exam', 'Final exam'],
                      ] as const
                    ).map(([k, l]) => (
                      <Num key={k} label={l} value={r.weights[k]} onChange={(n) => setR({ weights: { ...r.weights, [k]: Math.max(0, n) } })} suffix="%" />
                    ))}
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <Check label="Issue the certificate automatically when every rule is met" checked={r.auto_issue} onChange={(v) => setR({ auto_issue: v })} hint="Off: you issue each certificate yourself from Results and certificates." />
                  <Check label="Also needs my sign-off" checked={r.instructor_signoff} onChange={(v) => setR({ instructor_signoff: v })} hint="For practical courses where you confirm competence yourself." />
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {tab === 'bank' && (
        <div className="mt-6 max-w-4xl space-y-4">
          <p className="text-[13.5px] text-slate-500">
            Questions here belong to no single quiz. A quiz set to "Random questions per attempt" can draw from them, so each student gets a different mix (good for final examinations).
          </p>
          {questionList(bank, null)}
        </div>
      )}

      {tab === 'live' && (
        <div className="mt-6 max-w-4xl space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <p className="flex-1 text-[13.5px] text-slate-500">Every live class of this course. Each one sits in a module, so students find it next to the lessons it belongs to.</p>
            <select id="live-module" className="px-3 py-2 border border-[#DCE6F2] text-[13.5px] bg-white" aria-label="Module for the new class" defaultValue={modules[0]?.id}>
              {modules.map((m, i) => (
                <option key={m.id} value={m.id}>Module {i + 1}: {m.title.slice(0, 40)}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={async () => {
                const m = (document.getElementById('live-module') as HTMLSelectElement | null)?.value || modules[0]?.id;
                if (!m) return;
                await addItem(m, 'live');
                setTab('content');
              }}
              className={`${btn} bg-violet-600 text-white`}
            >
              <Video className="w-4 h-4" /> Schedule a live class
            </button>
          </div>
          {data.items.filter((i) => i.kind === 'live').length === 0 ? (
            <p className="border border-dashed border-[#C9D7E8] p-8 text-center text-[14px] text-slate-500">No live classes yet.</p>
          ) : (
            <ul className="border border-[#DCE6F2] bg-white divide-y divide-[#EEF3F9]">
              {data.items
                .filter((i) => i.kind === 'live')
                .sort((a, b) => String(a.settings.starts_at || '9').localeCompare(String(b.settings.starts_at || '9')))
                .map((i) => {
                  const st2 = i.settings.starts_at ? new Date(i.settings.starts_at as string) : null;
                  const past = st2 && st2.getTime() + ((i.settings.duration_min as number) || 60) * 60000 < Date.now();
                  return (
                    <li key={i.id}>
                      <button type="button" onClick={() => { setSel(i.id); setTab('content'); }} className="w-full flex flex-wrap items-center gap-3 px-5 py-3.5 text-left hover:bg-[#F7FAFD] cursor-pointer">
                        <Video className="w-5 h-5 text-violet-600" />
                        <span className="flex-1 min-w-0">
                          <span className="block font-semibold text-[14.5px] text-[#071C41]">{i.title}</span>
                          <span className="block text-[12.5px] text-slate-500">
                            {st2 ? fmtWhen(i.settings.starts_at as string) : 'No date yet'} · {PROVIDER_LABEL[(i.settings.provider as LiveProvider) || 'other']}
                            {!i.settings.url && ' · no link yet'}
                          </span>
                        </span>
                        <span className={`px-2.5 py-1 text-[12px] font-semibold ${i.settings.status === 'cancelled' ? 'bg-rose-50 text-rose-600' : past ? 'bg-slate-100 text-slate-600' : 'bg-violet-50 text-violet-700'}`}>
                          {i.settings.status === 'cancelled' ? 'Cancelled' : past ? (i.settings.recording_url ? 'Done · recording added' : 'Done') : 'Upcoming'}
                        </span>
                      </button>
                    </li>
                  );
                })}
            </ul>
          )}
        </div>
      )}
      {tab === 'announcements' && (
        <div className="mt-6 max-w-3xl">
          <Announcements course={courseId} teacher />
        </div>
      )}
      {tab === 'discussion' && (
        <div className="mt-6 max-w-3xl">
          <Discussion course={courseId} teacher items={data.items.map((i) => ({ id: i.id, title: i.title }))} />
        </div>
      )}
      {tab === 'marking' && (
        <div className="mt-6 max-w-4xl">
          <MarkingPanel course={courseId} onCount={setToMark} />
        </div>
      )}
      {tab === 'results' && (
        <div className="mt-6">
          <CourseResults course={courseId} courseTitle={data.course.title} signoff={!!st.cert_rules?.instructor_signoff} />
        </div>
      )}
      {tab === 'groups' && (
        <div className="mt-6 max-w-4xl">
          <CohortsEditor course={courseId} />
        </div>
      )}
      {tab === 'students' && (
        <div className="mt-6">
          <StudentsPanel course={courseId} />
        </div>
      )}
    </div>
  );
};

const BuilderPage: React.FC = () => {
  const { session, profile, loading } = useAccount();
  const courseId = new URLSearchParams(window.location.search).get('c');
  let body: React.ReactNode;
  if (loading) body = <Loader2 className="w-7 h-7 animate-spin text-accent-ink" />;
  else if (!session)
    body = (
      <div className="text-center py-10">
        <p className="font-semibold text-[#071C41]">Please sign in with your instructor or admin account.</p>
        <a href={`account.html?next=${encodeURIComponent(window.location.pathname.split('/').pop() + window.location.search)}`} className="mt-4 inline-flex px-5 py-2.5 bg-accent text-on-accent font-semibold">Sign in</a>
      </div>
    );
  else if (!profile?.is_admin && profile?.instructor_status !== 'approved')
    body = <p className="text-slate-600">The course builder is for approved instructors and estemsol admins.</p>;
  else body = courseId ? <Builder courseId={courseId} /> : <CourseList />;
  return (
    <>
      <PageHeader compact title={courseId ? 'Course builder' : 'My courses'} parent={profile?.is_admin ? { label: 'Admin', href: 'admin.html' } : { label: 'Classroom', href: 'teach.html' }} />
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-10">{body}</section>
    </>
  );
};

mountPage(
  <Layout page="account" side="edu" title="Course builder" hideCta>
    <BuilderPage />
  </Layout>
);

