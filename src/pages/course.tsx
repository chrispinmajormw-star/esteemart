import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  CircleDashed,
  ClipboardCheck,
  FileText,
  FolderKanban,
  Loader2,
  Lock,
  Megaphone,
  Menu,
  MessagesSquare,
  PencilRuler,
  PlayCircle,
  Video,
  X,
  Library,
  Printer,
  MessageCircleQuestion,
} from 'lucide-react';
import { mountPage } from '../site/mount';
import { SiteContentProvider } from '../lib/SiteContentContext';
import { supabase } from '../lib/supabase';
import {
  builderUrl,
  completeLesson,
  isLocked,
  KIND_LABEL,
  lmsError,
  loadOutline,
  OpenItem,
  openItem,
  Outline,
  OutlineItem,
  saveWatch,
} from '../lib/lms';
import { BlockView, Prose } from '../components/lms/BlockView';
import { QuizRunner } from '../components/lms/QuizRunner';
import { QuestionImage } from '../components/lms/QuestionEditor';
import { WorkPanel } from '../components/lms/WorkPanel';
import { LiveView } from '../components/lms/LiveView';
import { Announcements, Discussion } from '../components/lms/CourseCommunity';
import { NotificationsBell } from '../components/lms/NotificationsBell';
import { CertificateProgress } from '../components/lms/CertificateProgress';
import { DivisionLogo } from '../site/DivisionLogo';
import { ReadingList } from '../components/lms/Readings';
import { DataSaverToggle, MyNotes, StudyPlan, useDataSaver } from '../components/lms/StudyTools';

const SPECIAL = ['announcements', 'discussion'];
const isSpecial = (id: string) => SPECIAL.includes(id) || id.startsWith('reading-');

// =====================================================================
// course.html?c=<course>#<item>: the course player.
// Left: modules and items (locked / open / done). Right: the item.
// What is locked is decided by the database (lms_item_unlocked), so
// changing the address or the page cannot skip ahead.
// =====================================================================

const ICON: Record<OutlineItem['kind'], React.ElementType> = {
  lesson: BookOpen,
  quiz: ClipboardCheck,
  assignment: PencilRuler,
  project: FolderKanban,
  live: Video,
};

const stateLine = (it: OutlineItem) => {
  const s = it.state || {};
  if (it.kind === 'quiz') {
    if (s.pending) return 'Waiting for marking';
    if (it.done && s.best != null) return `Passed · ${s.best}%`;
    if (s.failed) return `Not passed yet · best ${s.best ?? 0}%`;
  }
  if (it.kind === 'assignment' || it.kind === 'project') {
    if (s.submission === 'approved') return 'Approved';
    if (s.submission === 'revision') return 'Revision requested';
    if (s.submission === 'graded') return s.score != null ? `Marked · ${s.score}/${s.max ?? 100}` : 'Marked';
    if (s.submission === 'submitted') return 'Submitted';
  }
  if (it.kind === 'lesson' && it.has_video) return 'Video lesson';
  return KIND_LABEL[it.kind];
};

const Sidebar: React.FC<{ outline: Outline; current: string; onPick: (id: string) => void }> = ({ outline, current, onPick }) => {
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  return (
    <nav aria-label="Course contents" className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ['announcements', 'Announcements', Megaphone],
            ['discussion', 'Discussion', MessagesSquare],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => onPick(id)}
            aria-current={current === id ? 'page' : undefined}
            className={`flex items-center justify-center gap-1.5 px-3 py-2.5 border text-[13px] font-semibold cursor-pointer ${
              current === id ? 'bg-[#071C41] border-[#071C41] text-white' : 'bg-white border-[#E3EBF5] text-[#071C41] hover:border-accent'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>
      {outline.modules.map((m, mi) => {
        const done = m.items.filter((i) => i.mandatory && i.done).length;
        const total = m.items.filter((i) => i.mandatory).length;
        const isOpen = !closed[m.id];
        return (
          <section key={m.id} className="bg-white border border-[#E3EBF5] overflow-hidden">
            <button
              type="button"
              onClick={() => setClosed((c) => ({ ...c, [m.id]: isOpen }))}
              aria-expanded={isOpen}
              className="w-full flex items-start gap-3 px-4 py-3 text-left cursor-pointer hover:bg-[#F7FAFD]"
            >
              <span className="flex-1 min-w-0">
                <span className="block text-[12px] text-slate-500">
                  Module {mi + 1} · {done}/{total} done
                </span>
                <span className="block font-display font-semibold text-[14px] leading-snug text-[#071C41]">{m.title}</span>
              </span>
              <ChevronDown className={`w-4 h-4 mt-1 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && (
              <ul className="pb-2">
                {m.items.map((it) => {
                  const Icon = ICON[it.kind];
                  const on = it.id === current;
                  return (
                    <li key={it.id}>
                      <button
                        type="button"
                        onClick={() => onPick(it.id)}
                        aria-current={on ? 'step' : undefined}
                        className={`w-full flex items-start gap-3 px-4 py-2.5 text-left cursor-pointer transition-colors ${
                          on ? 'bg-accent-soft' : 'hover:bg-[#F7FAFD]'
                        } ${!it.unlocked ? 'opacity-60' : ''}`}
                      >
                        <span className="mt-0.5 shrink-0">
                          {it.done ? (
                            <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600" aria-label="Done" />
                          ) : !it.unlocked ? (
                            <Lock className="w-4.5 h-4.5 text-slate-400" aria-label="Locked" />
                          ) : (
                            <CircleDashed className="w-4.5 h-4.5 text-accent-ink" aria-label="Open" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={`block text-[13.5px] leading-snug ${on ? 'font-semibold text-[#071C41]' : 'text-[#1F2E4A]'}`}>{it.title}</span>
                          <span className="flex items-center gap-1.5 mt-0.5 text-[12px] text-slate-500">
                            <Icon className="w-3.5 h-3.5" />
                            {stateLine(it)}
                            {!it.mandatory && ' · optional'}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
                {(m.readings || []).length > 0 && (
                  <li>
                    <button
                      type="button"
                      onClick={() => onPick(`reading-${m.id}`)}
                      aria-current={current === `reading-${m.id}` ? 'step' : undefined}
                      className={`w-full flex items-start gap-3 px-4 py-2.5 text-left cursor-pointer transition-colors ${current === `reading-${m.id}` ? 'bg-accent-soft' : 'hover:bg-[#F7FAFD]'}`}
                    >
                      <Library className="w-4.5 h-4.5 mt-0.5 text-accent-ink shrink-0" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className={`block text-[13.5px] leading-snug ${current === `reading-${m.id}` ? 'font-semibold text-[#071C41]' : 'text-[#1F2E4A]'}`}>Further reading</span>
                        <span className="block mt-0.5 text-[12px] text-slate-500">{(m.readings || []).length} books, articles and guides</span>
                      </span>
                    </button>
                  </li>
                )}
              </ul>
            )}
          </section>
        );
      })}
    </nav>
  );
};

const CoursePlayer: React.FC = () => {
  const course = new URLSearchParams(window.location.search).get('c') || '';
  const [outline, setOutline] = useState<Outline | null>(null);
  const [item, setItem] = useState<OpenItem | null>(null);
  const [current, setCurrent] = useState(window.location.hash.slice(1));
  const [error, setError] = useState('');
  const [itemError, setItemError] = useState('');
  const [loading, setLoading] = useState(true);
  const [itemLoading, setItemLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [drawer, setDrawer] = useState(false);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const [dataSaver, setDataSaver] = useDataSaver();

  const flat = outline ? outline.modules.flatMap((m) => m.items) : [];
  const idx = flat.findIndex((i) => i.id === current);

  const refresh = useCallback(async () => {
    const o = await loadOutline(course);
    setOutline(o);
    return o;
  }, [course]);

  // first load
  useEffect(() => {
    if (!supabase || !course) {
      setLoading(false);
      setError(course ? 'The website is not connected to its database.' : 'No course was chosen.');
      return;
    }
    supabase.auth.getSession().then(async ({ data }) => {
      setSignedIn(!!data.session);
      if (!data.session) return setLoading(false);
      try {
        const o = await refresh();
        const fl = o.modules.flatMap((m) => m.items);
        const wanted = isSpecial(current) ? { id: current } : fl.find((i) => i.id === current);
        const start = wanted?.id || o.progress.next || fl.find((i) => i.unlocked)?.id || fl[0]?.id || '';
        setCurrent(start);
      } catch (e) {
        setError(lmsError(e, 'This course could not be opened.'));
      } finally {
        setLoading(false);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course]);

  // open the chosen item
  useEffect(() => {
    if (!current || !outline) return;
    if (window.location.hash.slice(1) !== current) history.replaceState(null, '', `#${current}`);
    if (isSpecial(current)) {
      setItem(null);
      setItemError('');
      setItemLoading(false);
      window.scrollTo({ top: 0 });
      return;
    }
    let alive = true;
    setItemLoading(true);
    setItemError('');
    setNotice('');
    openItem(current)
      .then((it) => alive && setItem(it))
      .catch((e) => {
        if (!alive) return;
        setItem(null);
        setItemError(isLocked(e) ? 'locked' : lmsError(e));
      })
      .finally(() => alive && setItemLoading(false));
    mainRef.current?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, !!outline]);

  useEffect(() => {
    const on = () => setCurrent(window.location.hash.slice(1));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  const pick = (id: string) => {
    setCurrent(id);
    setDrawer(false);
  };

  const reloadItem = async () => {
    await refresh();
    if (current) setItem(await openItem(current).catch(() => item));
  };

  const markDone = async () => {
    if (!item) return;
    setBusy(true);
    setNotice('');
    try {
      await completeLesson(item.id);
      const o = await refresh();
      setItem({ ...item, done: true });
      const fl = o.modules.flatMap((m) => m.items);
      const next = fl[fl.findIndex((i) => i.id === item.id) + 1];
      setNotice(next && next.unlocked ? 'Lesson complete. The next item is open.' : 'Lesson complete.');
    } catch (e) {
      setNotice(lmsError(e));
    } finally {
      setBusy(false);
    }
  };

  const onWatch = useCallback(
    (block: string, pos: number, pct: number) => {
      if (item && item.role === 'student') saveWatch(item.id, block, pos, pct).catch(() => undefined);
    },
    [item]
  );

  // ---------- states before the course loads ----------
  const shell = (body: React.ReactNode) => (
    <div className="min-h-screen bg-[#F7FAFD] flex flex-col">
      <TopBar />
      <div className="flex-1 flex items-center justify-center p-6">{body}</div>
    </div>
  );
  if (loading) return shell(<Loader2 className="w-8 h-8 animate-spin text-accent-ink" aria-label="Loading" />);
  if (signedIn === false)
    return shell(
      <div className="text-center max-w-md">
        <h1 className="font-display font-bold text-[24px] text-[#071C41]">Sign in to continue learning</h1>
        <a href={`account.html?next=${encodeURIComponent(`course.html?c=${course}`)}`} className="mt-5 inline-flex px-6 py-3 bg-accent text-on-accent font-semibold">
          Sign in
        </a>
      </div>
    );
  if (error || !outline)
    return shell(
      <div className="text-center max-w-md">
        <h1 className="font-display font-bold text-[22px] text-[#071C41]">This course is not available</h1>
        <p className="mt-2 text-[15px] text-slate-600">{error}</p>
        <div className="mt-5 flex justify-center gap-3">
          <a href="learn.html" className="px-5 py-3 bg-[#071C41] text-white font-semibold text-[14px]">My learning</a>
          <a href="training.html#courses" className="px-5 py-3 border border-[#D6E4F3] font-semibold text-[14px] text-[#071C41]">Browse courses</a>
        </div>
      </div>
    );

  const cur = flat[idx];
  const prev = flat[idx - 1];
  const next = flat[idx + 1];
  const moduleOf = outline.modules.find((m) => m.items.some((i) => i.id === current));
  const readingModule = current.startsWith('reading-') ? outline.modules.find((m) => `reading-${m.id}` === current) : undefined;
  const lastInModule = !!moduleOf && moduleOf.items[moduleOf.items.length - 1]?.id === current;
  const firstLessonOfModule = moduleOf?.items.find((i) => i.kind === 'lesson');
  const blocker = flat.slice(0, Math.max(idx, 0)).find((i) => i.mandatory && !i.done);
  const preview = outline.role === 'teacher';
  const p = outline.progress;

  return (
    <div className="min-h-screen bg-[#F7FAFD]">
      <TopBar title={outline.course.title} percent={p.percent} onMenu={() => setDrawer(true)} dataSaver={dataSaver} onDataSaver={setDataSaver} />
      {preview && (
        <div className="bg-amber-50 border-b border-amber-100 text-amber-800 text-[13.5px] print:hidden">
          <div className="max-w-[90rem] mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2">
            <span>You are previewing as an instructor. Everything is open, and nothing you do here is saved as student progress.</span>
            <a href={builderUrl(course)} className="font-semibold underline">Back to the course builder</a>
          </div>
        </div>
      )}
      <div className="max-w-[90rem] mx-auto px-4 sm:px-6 py-6 lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:gap-8 print:block print:p-0">
        {/* outline */}
        <aside className="hidden lg:block print:hidden">
          <div className="sticky top-[5.25rem] max-h-[calc(100vh-6.5rem)] overflow-y-auto pr-1 pb-6">
            <Progress outline={outline} />
            {!preview && (
              <div className="mt-3 space-y-3">
                <StudyPlan course={course} done={p.done} total={p.total} />
                <CertificateProgress course={course} refreshKey={outline.progress.done} compact />
              </div>
            )}
            <div className="mt-4">
              <Sidebar outline={outline} current={current} onPick={pick} />
            </div>
          </div>
        </aside>
        {drawer && (
          <div className="lg:hidden fixed inset-0 z-50 bg-[#071C41]/40" onClick={() => setDrawer(false)}>
            <div className="absolute inset-y-0 left-0 w-[88%] max-w-sm bg-[#F7FAFD] p-4 overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-3">
                <p className="font-display font-semibold text-[#071C41]">Course contents</p>
                <button type="button" onClick={() => setDrawer(false)} aria-label="Close" className="p-2 hover:bg-white cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <Progress outline={outline} />
              {!preview && <div className="mt-3"><StudyPlan course={course} done={p.done} total={p.total} /></div>}
              <div className="mt-4">
                <Sidebar outline={outline} current={current} onPick={pick} />
              </div>
            </div>
          </div>
        )}

        {/* the item */}
        <main ref={mainRef} className="min-w-0">
          {current === 'announcements' && (
            <>
              <h1 className="mb-6 font-display font-bold text-[28px] text-[#071C41]">Announcements</h1>
              <Announcements course={course} teacher={preview} />
            </>
          )}
          {current === 'discussion' && (
            <>
              <h1 className="mb-2 font-display font-bold text-[28px] text-[#071C41]">Discussion</h1>
              <p className="mb-6 text-[14.5px] text-slate-600">Ask questions about the course. Your instructor and classmates can answer.</p>
              <Discussion course={course} teacher={preview} items={flat.map((i) => ({ id: i.id, title: i.title }))} />
            </>
          )}
          {readingModule && (
            <>
              <p className="text-[13px] text-slate-500">{readingModule.title}</p>
              <h1 className="mt-1 mb-6 font-display font-bold text-[26px] sm:text-[30px] leading-tight text-[#071C41]">Further reading</h1>
              <ReadingList readings={(readingModule.readings || []).filter((r) => r.title)} />
              {(() => {
                const mi = outline.modules.findIndex((m) => m.id === readingModule.id);
                const nm = outline.modules[mi + 1];
                const first = nm?.items[0];
                return first ? (
                  <button type="button" onClick={() => pick(first.id)} className="mt-6 inline-flex items-center gap-2 px-5 py-3 bg-[#071C41] text-white text-[14px] font-semibold cursor-pointer print:hidden">
                    Next module: {nm!.title} <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                ) : null;
              })()}
            </>
          )}
          {idx === 0 && outline.course.banner_url && (
            <QuestionImage src={`lms:${outline.course.banner_url}`} className="mb-6 w-full max-h-64 object-cover" />
          )}
          {cur && (
            <header className="mb-6">
              <p className="text-[13px] text-slate-500">
                {moduleOf?.title} · {KIND_LABEL[cur.kind]}
                {!cur.mandatory && ' · optional'}
              </p>
              <h1 className="mt-1 font-display font-bold text-[26px] sm:text-[30px] leading-tight tracking-[-0.02em] text-[#071C41]">{cur.title}</h1>
            </header>
          )}

          {itemLoading ? (
            <div className="py-20 flex justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-accent-ink" aria-label="Loading" />
            </div>
          ) : itemError === 'locked' ? (
            <div className="bg-white border border-[#DCE6F2] p-8 text-center">
              <Lock className="w-8 h-8 mx-auto text-slate-400" />
              <h2 className="mt-3 font-display font-semibold text-[19px] text-[#071C41]">This part is locked</h2>
              <p className="mt-1.5 text-[14.5px] text-slate-600">
                {blocker ? <>Finish <strong>{blocker.title}</strong> first. Each required step opens the next one.</> : 'Finish the earlier required steps first.'}
              </p>
              {blocker && (
                <button type="button" onClick={() => pick(blocker.id)} className="mt-5 inline-flex items-center gap-2 px-5 py-3 bg-accent text-on-accent text-[14.5px] font-semibold cursor-pointer">
                  Go to {KIND_LABEL[blocker.kind].toLowerCase()}
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          ) : itemError ? (
            <p className="bg-rose-50 border border-rose-100 p-5 text-[14.5px] text-rose-700">{itemError}</p>
          ) : item ? (
            <>
              {item.kind === 'live' ? (
                <LiveView item={item} courseTitle={outline.course.title} onJoined={reloadItem} />
              ) : item.kind === 'lesson' ? (
                <>
                  {item.summary && <p className="mb-6 text-[15.5px] leading-relaxed text-[#1F2E4A]">{item.summary}</p>}
                  {item.blocks.length ? (
                    <BlockView blocks={item.blocks} watch={item.watch} onWatch={onWatch} dataSaver={dataSaver} />
                  ) : (
                    <p className="bg-white border border-dashed border-[#C9D7E8] p-8 text-center text-[14.5px] text-slate-500">
                      This lesson's content is being prepared.
                    </p>
                  )}
                  <div className="mt-8 flex flex-wrap items-center gap-3">
                    {item.done ? (
                      <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-emerald-700">
                        <CheckCircle2 className="w-5 h-5" /> Completed
                      </span>
                    ) : (
                      <button type="button" onClick={markDone} disabled={busy} className="inline-flex items-center gap-2 px-6 py-3 bg-accent text-on-accent text-[15px] font-semibold hover:bg-accent-strong cursor-pointer disabled:opacity-60">
                        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                        Mark as complete
                      </button>
                    )}
                    {!!item.settings.min_watch_pct && !item.done && (
                      <span className="text-[13px] text-slate-500">Watch at least {item.settings.min_watch_pct}% of the video to complete this lesson.</span>
                    )}
                    <span className="flex-1" />
                    <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-2 text-[13.5px] font-semibold text-[#071C41] border border-[#DCE6F2] bg-white hover:border-accent cursor-pointer print:hidden">
                      <Printer className="w-4 h-4" aria-hidden="true" /> Print or save as PDF
                    </button>
                    <button type="button" onClick={() => pick('discussion')} className="inline-flex items-center gap-1.5 px-3 py-2 text-[13.5px] font-semibold text-[#071C41] border border-[#DCE6F2] bg-white hover:border-accent cursor-pointer print:hidden">
                      <MessageCircleQuestion className="w-4 h-4" aria-hidden="true" /> Ask your lecturer
                    </button>
                  </div>
                  {!preview && <div className="mt-6"><MyNotes item={item.id} title={`${outline.course.title}: ${item.title}`} /></div>}
                </>
              ) : item.kind === 'quiz' ? (
                <QuizRunner key={item.id} item={item} onFinished={() => refresh()} onReview={firstLessonOfModule ? () => pick(firstLessonOfModule.id) : undefined} />
              ) : (
                <WorkPanel key={`${item.id}-${item.submissions.length}`} item={item} onSubmitted={reloadItem} />
              )}
              {notice && (
                <p className="mt-4 text-[14.5px] text-accent-ink font-medium" role="status">
                  {notice}
                </p>
              )}
              {lastInModule && (moduleOf?.readings || []).some((r) => r.title) && (
                <div className="mt-8">
                  <ReadingList readings={(moduleOf!.readings || []).filter((r) => r.title)} moduleTitle={moduleOf!.title} compact />
                </div>
              )}
            </>
          ) : null}

          {/* previous / next */}
          {cur && (
            <div className="mt-10 pt-6 border-t border-[#E3EBF5] flex items-center justify-between gap-3 print:hidden">
              {prev ? (
                <button type="button" onClick={() => pick(prev.id)} className="inline-flex items-center gap-2 text-[14px] font-semibold text-[#071C41] hover:text-accent-ink cursor-pointer min-w-0">
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                  <span className="truncate">{prev.title}</span>
                </button>
              ) : (
                <span />
              )}
              {next && (
                <button
                  type="button"
                  onClick={() => pick(next.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 text-[14px] font-semibold cursor-pointer min-w-0 ${
                    next.unlocked ? 'bg-[#071C41] text-white hover:bg-[#0B2A5C]' : 'bg-white border border-[#DCE6F2] text-slate-500'
                  }`}
                >
                  {!next.unlocked && <Lock className="w-4 h-4 shrink-0" />}
                  <span className="truncate">Next: {next.title}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              )}
            </div>
          )}

          {p.total > 0 && p.done === p.total && !preview && (
            <div className="mt-8 space-y-3">
              <div className="bg-emerald-50 border border-emerald-100 p-6">
                <h2 className="font-display font-bold text-[20px] text-emerald-900">You have completed every required part of this course</h2>
                <p className="mt-1 text-[14.5px] text-emerald-900/80">Your certificate is issued when every requirement below is met.</p>
              </div>
              <CertificateProgress course={course} refreshKey={p.done} />
            </div>
          )}

          {/* about this course: shown on the first item */}
          {idx === 0 && (outline.course.objectives.length > 0 || outline.course.description) && (
            <section className="mt-10 bg-white border border-[#E3EBF5] p-6">
              <h2 className="font-display font-semibold text-[17px] text-[#071C41]">About this course</h2>
              {outline.course.description && <Prose html={`<p>${outline.course.description.replace(/</g, '&lt;')}</p>`} className="mt-2" />}
              {outline.course.objectives.length > 0 && (
                <>
                  <h3 className="mt-4 font-semibold text-[14.5px] text-[#071C41]">What you will be able to do</h3>
                  <ul className="mt-2 space-y-1.5">
                    {outline.course.objectives.map((o) => (
                      <li key={o} className="flex gap-2 text-[14px] text-[#1F2E4A]">
                        <CheckCircle2 className="w-4 h-4 mt-0.5 text-accent-ink shrink-0" />
                        {o}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {outline.course.completion_rules.length > 0 && (
                <>
                  <h3 className="mt-4 font-semibold text-[14.5px] text-[#071C41]">To complete the course and earn your certificate</h3>
                  <ul className="mt-2 list-disc pl-5 space-y-1 text-[14px] text-[#1F2E4A]">
                    {outline.course.completion_rules.map((o) => (
                      <li key={o}>{o}</li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          )}
        </main>
      </div>
    </div>
  );
};

const Progress: React.FC<{ outline: Outline }> = ({ outline }) => {
  const p = outline.progress;
  return (
    <div className="bg-[#071C41] text-white p-4">
      <p className="text-[12.5px] text-white/70">Your progress</p>
      <p className="mt-0.5 font-display font-bold text-[22px]">{p.percent}%</p>
      <div className="mt-2 h-2 bg-white/15 overflow-hidden">
        <div className="h-full bg-accent" style={{ width: `${p.percent}%` }} />
      </div>
      <p className="mt-2 text-[12.5px] text-white/70">
        {p.done} of {p.total} required steps done
      </p>
    </div>
  );
};

const TopBar: React.FC<{ title?: string; percent?: number; onMenu?: () => void; dataSaver?: boolean; onDataSaver?: (v: boolean) => void }> = ({ title, percent, onMenu, dataSaver, onDataSaver }) => (
  <header className="sticky top-0 z-40 bg-white border-b border-[#E3EBF5] print:hidden">
    <div className="max-w-[90rem] mx-auto px-4 sm:px-6 h-16 flex items-center gap-3">
      {onMenu && (
        <button type="button" onClick={onMenu} aria-label="Course contents" className="lg:hidden p-2 -ml-2 hover:bg-slate-100 cursor-pointer">
          <Menu className="w-5 h-5" />
        </button>
      )}
      <a href="training.html" className="flex items-center gap-2 shrink-0" aria-label="estemsol edu">
        <DivisionLogo division="edu" className="h-6 sm:h-7 w-auto" />
      </a>
      {title && <p className="hidden sm:block min-w-0 flex-1 truncate font-display font-semibold text-[15px] text-[#071C41]">{title}</p>}
      <span className={title ? 'flex-1 sm:hidden' : 'flex-1'} />
      {percent !== undefined && (
        <span className="hidden sm:flex items-center gap-2 text-[13px] text-slate-600 shrink-0">
          <PlayCircle className="w-4 h-4 text-accent-ink" />
          {percent}% complete
        </span>
      )}
      {onDataSaver && <DataSaverToggle on={!!dataSaver} onChange={onDataSaver} />}
      <NotificationsBell />
      <a href="learn.html" aria-label="My learning" className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 text-[13.5px] font-semibold text-[#071C41] hover:bg-[#F2F6FB]">
        <FileText className="w-4 h-4" />
        <span className="hidden sm:inline">My learning</span>
      </a>
    </div>
  </header>
);

mountPage(
  <SiteContentProvider>
    <CoursePlayer />
  </SiteContentProvider>
);
