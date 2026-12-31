import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  Lock,
  LogOut,
  MessageSquare,
  MessagesSquare,
  PlayCircle,
  Plus,
  Video,
} from 'lucide-react';
import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { supabase } from '../lib/supabase';
import { useSiteContent } from '../lib/SiteContentContext';
import { fmtDate, Profile, rpcError, signOut, useAccount } from '../lib/auth';
import { hasRole, teaches } from '../lib/roles';
import { certificateUrl } from '../lib/courses';
import { courseUrl } from '../lib/lms';
import { StudentDashboard } from '../components/lms/StudentDashboard';

interface LmsProgress {
  course_id: string;
  open: boolean;
  done: number;
  total: number;
  last_item: string | null;
}
import { RateBox } from '../components/Reviews';
import { Chat } from '../components/classroom/Chat';
import { Assignment, averagePercent, dueText, MyCourse, safeUrl, Submission } from '../components/classroom/types';

// =====================================================================
// learn.html: the student's classroom
// =====================================================================

type Tab = 'overview' | 'assignments' | 'class' | 'instructor';

const STATUS: Record<MyCourse['status'], [string, string]> = {
  registered: ['Waiting for payment', 'bg-amber-50 text-amber-700'],
  paid: ['In progress', 'bg-sky-50 text-accent-ink'],
  completed: ['Completed', 'bg-emerald-50 text-emerald-700'],
  cancelled: ['Cancelled', 'bg-slate-100 text-slate-500'],
};

const btn = 'inline-flex items-center justify-center gap-2 px-4 py-2.5 text-[14px] font-semibold transition-colors cursor-pointer disabled:opacity-60';
const field =
  'w-full px-3.5 py-2.5 border border-[#D6E4F3] bg-white text-[14.5px] text-[#071C41] placeholder:text-slate-400 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25';

// ---------------------------------------------------------------------
// One assignment, with the student's submission
// ---------------------------------------------------------------------
const AssignmentCard: React.FC<{ a: Assignment; sub?: Submission; onSaved: () => void }> = ({ a, sub, onSaved }) => {
  const [open, setOpen] = useState(!sub);
  const [content, setContent] = useState(sub?.content || '');
  const [link, setLink] = useState(sub?.link_url || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const due = dueText(a.due_at);
  const graded = sub && sub.grade !== null;
  const resource = safeUrl(a.resource_url);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (link.trim() && !safeUrl(link)) return setError('Links must start with https://');
    setBusy(true);
    setError('');
    const { error: err } = await supabase!.rpc('submit_assignment', { p_assignment: a.id, p_content: content, p_link: link.trim() });
    setBusy(false);
    if (err) return setError(rpcError(err.message, 'Your work was not submitted. Please try again.'));
    setOpen(false);
    onSaved();
  };

  return (
    <article className="border border-[#D6E4F3] bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h4 className="font-display font-semibold text-[16.5px] text-[#071C41]">{a.title}</h4>
          <p className={`mt-1 text-[13px] ${due.late && !sub ? 'text-rose-600' : 'text-slate-500'}`}>
            {due.text} • {Number(a.max_points)} points
          </p>
        </div>
        {graded ? (
          <span className="px-3 py-1 bg-emerald-50 text-emerald-700 text-[13px] font-semibold">
            {Number(sub!.grade)} / {Number(a.max_points)}
          </span>
        ) : sub ? (
          <span className="px-3 py-1 bg-sky-50 text-accent-ink text-[13px] font-semibold">Submitted</span>
        ) : (
          <span className="px-3 py-1 bg-amber-50 text-amber-700 text-[13px] font-semibold">To do</span>
        )}
      </div>

      {a.instructions && <p className="mt-3 text-[14.5px] leading-[1.65] text-[#1F2E4A] whitespace-pre-line">{a.instructions}</p>}
      {resource && (
        <a href={resource} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-[14px] font-medium text-accent-ink hover:underline">
          <FileText className="w-4 h-4" /> Assignment materials <ExternalLink className="w-3.5 h-3.5" />
        </a>
      )}

      {graded && (
        <div className="mt-4 bg-emerald-50/70 p-4">
          <p className="text-[13px] font-semibold text-emerald-800">Instructor feedback</p>
          <p className="mt-1 text-[14.5px] text-[#1F2E4A] whitespace-pre-line">{sub!.feedback || 'No written feedback.'}</p>
        </div>
      )}

      {sub && !open && (
        <div className="mt-4 text-[13.5px] text-slate-600">
          <p>
            You submitted on {fmtDate(sub.submitted_at, true)}.
            {!graded && (
              <button type="button" onClick={() => setOpen(true)} className="ml-2 font-semibold text-accent-ink hover:underline cursor-pointer">
                Edit submission
              </button>
            )}
          </p>
        </div>
      )}

      {open && !graded && (
        <form onSubmit={submit} className="mt-4 space-y-3 border-t border-[#E1EAF5] pt-4">
          <label className="block">
            <span className="block text-[13px] font-semibold text-[#071C41] mb-1.5">Your answer</span>
            <textarea rows={4} value={content} onChange={(e) => setContent(e.target.value)} className={`${field} resize-y`} placeholder="Write your answer, or describe the work you are sharing" />
          </label>
          <label className="block">
            <span className="block text-[13px] font-semibold text-[#071C41] mb-1.5">
              Link to your work <span className="font-normal text-slate-400">(optional)</span>
            </span>
            <input value={link} onChange={(e) => setLink(e.target.value)} className={field} placeholder="Google Drive, OneDrive or Dropbox link, shared so the instructor can open it" />
          </label>
          {error && <p className="text-[13.5px] text-rose-600">{error}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className={`${btn} bg-accent text-on-accent hover:bg-[#057bb1]`}>
              {busy && <Loader2 className="w-4 h-4 animate-spin" />} {sub ? 'Update submission' : 'Submit'}
            </button>
            {sub && (
              <button type="button" onClick={() => setOpen(false)} className={`${btn} border border-[#D6E4F3] text-[#071C41]`}>
                Cancel
              </button>
            )}
          </div>
        </form>
      )}
    </article>
  );
};

// ---------------------------------------------------------------------
// One course
// ---------------------------------------------------------------------
// Rate the course (students whose registration is paid or completed)
const CourseRating: React.FC<{ courseId: string; meId: string; done: boolean }> = ({ courseId, meId, done }) => {
  const [mine, setMine] = useState<{ rating: number; comment: string; hidden: boolean } | null | undefined>(undefined);
  const load = useCallback(async () => {
    const { data, error } = await supabase!.from('course_reviews').select('rating, comment, hidden').eq('course_id', courseId).eq('user_id', meId).maybeSingle();
    setMine(error ? undefined : ((data as { rating: number; comment: string; hidden: boolean }) ?? null));
  }, [courseId, meId]);
  useEffect(() => {
    load();
  }, [load]);
  if (mine === undefined) return null; // still loading, or ratings not set up yet
  return (
    <section className="lg:col-span-2">
      <RateBox
        id={courseId}
        title="Rate this course"
        hint={done ? 'How was the course? Your rating helps other students choose.' : 'Tell other students what the course is like so far. You can change your rating later.'}
        existing={mine}
        placeholder="What did you like? What could be better? (optional)"
        onSave={async (rating, comment) => {
          const { error } = await supabase!.rpc('rate_course', { p_course: courseId, p_rating: rating, p_comment: comment });
          if (error) return error.message;
          await load();
          return null;
        }}
      />
    </section>
  );
};

const CourseRoom: React.FC<{ c: MyCourse; me: Profile; lms?: LmsProgress }> = ({ c, me, lms }) => {
  const { settings } = useSiteContent().content;
  const [tab, setTab] = useState<Tab>('overview');
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [subs, setSubs] = useState<Submission[]>([]);

  const loadWork = useCallback(async () => {
    if (!c.paid || !c.course_id) return;
    const [{ data: a }, { data: s }] = await Promise.all([
      supabase!.from('assignments').select('*').eq('course_id', c.course_id).order('due_at', { ascending: true, nullsFirst: false }),
      supabase!.from('submissions').select('*').eq('student_id', me.id),
    ]);
    setAssignments((a as Assignment[]) || []);
    setSubs((s as Submission[]) || []);
  }, [c.paid, c.course_id, me.id]);

  useEffect(() => {
    setTab('overview');
    loadWork();
  }, [loadWork]);

  const mySubs = subs.filter((s) => assignments.some((a) => a.id === s.assignment_id));
  const todo = assignments.filter((a) => !mySubs.some((s) => s.assignment_id === a.id)).length;
  const avg = averagePercent(assignments, mySubs);
  const link = safeUrl(c.training_link);
  const [label, cls] = STATUS[c.status];

  const tabs: { id: Tab; label: string; icon: React.ElementType; locked?: boolean }[] = [
    { id: 'overview', label: 'Overview', icon: BookOpen },
    { id: 'assignments', label: `Assignments${todo ? ` (${todo})` : ''}`, icon: FileText, locked: !c.paid },
    { id: 'class', label: 'Class chat', icon: MessagesSquare, locked: !c.paid },
    { id: 'instructor', label: 'Message instructor', icon: MessageSquare, locked: !c.paid },
  ];

  return (
    <div className="border border-[#D6E4F3] bg-white overflow-hidden">
      <div className="tech-surface relative isolate px-6 sm:px-8 py-7 text-white">
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display font-bold text-[22px] sm:text-[26px] leading-snug">{c.course_title}</h2>
            <p className="mt-2 text-[14px] text-[#B9CCE6]">
              {[c.duration, c.format, c.instructors.length ? `Instructor: ${c.instructors.join(', ')}` : ''].filter(Boolean).join(' • ')}
            </p>
          </div>
          <span className={`px-3 py-1.5 text-[13px] font-semibold ${cls}`}>{label}</span>
        </div>
        {c.paid && lms?.open && (
          <div className="relative z-10 mt-5 flex flex-wrap items-center gap-4">
            <div className="flex-1 min-w-[12rem]">
              <div className="flex justify-between text-[13px] text-[#B9CCE6]">
                <span>{lms.last_item ? `Last: ${lms.last_item}` : 'Online lessons are ready'}</span>
                <span>{lms.total ? Math.round((lms.done / lms.total) * 100) : 0}%</span>
              </div>
              <div className="mt-1.5 h-2 bg-white/15 overflow-hidden">
                <div className="h-full bg-accent" style={{ width: `${lms.total ? Math.round((lms.done / lms.total) * 100) : 0}%` }} />
              </div>
            </div>
            <a href={courseUrl(c.course_id || "")} className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-[#071C41] text-[14px] font-semibold hover:bg-accent-soft">
              <PlayCircle className="w-4 h-4 text-accent-ink" />
              {lms.done ? 'Continue learning' : 'Start the course'}
            </a>
          </div>
        )}
      </div>

      <div role="tablist" className="flex gap-1 overflow-x-auto px-3 sm:px-5 pt-3 border-b border-[#E1EAF5]">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`shrink-0 inline-flex items-center gap-2 px-3.5 py-3 text-[14px] font-semibold border-b-2 -mb-px cursor-pointer ${
                tab === t.id ? 'border-accent text-[#071C41]' : 'border-transparent text-slate-500 hover:text-[#071C41]'
              }`}
            >
              {t.locked ? <Lock className="w-3.5 h-3.5" /> : <Icon className="w-4 h-4" />}
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="p-5 sm:p-7">
        {tab !== 'overview' && !c.paid ? (
          <div className="py-10 text-center">
            <Lock className="w-6 h-6 mx-auto text-slate-400" />
            <p className="mt-3 font-semibold text-[#071C41]">Opens once your payment is confirmed</p>
            <p className="mt-1 text-[14px] text-slate-500">Assignments and chats unlock as soon as we confirm your payment.</p>
          </div>
        ) : tab === 'overview' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* training */}
            <section className="bg-[#F7FAFD] p-5">
              <h3 className="font-display font-semibold text-[16px] text-[#071C41]">Online training</h3>
              {!c.paid ? (
                <div className="mt-2 text-[14.5px] text-slate-600 space-y-3">
                  <p>
                    Pay the course fee of <b className="text-[#071C41]">{c.course_price}</b>. Your training link appears here once
                    we confirm it.
                  </p>
                  {settings.paymentDetails && (
                    <p className="bg-white p-3.5 text-[14px] whitespace-pre-line border border-[#E1EAF5]">
                      <span className="block text-[12.5px] font-semibold text-[#071C41] mb-1">How to pay</span>
                      {settings.paymentDetails}
                    </p>
                  )}
                </div>
              ) : link ? (
                <div className="mt-3 space-y-3">
                  {c.session_info && (
                    <p className="flex gap-2 text-[14.5px] text-[#1F2E4A]">
                      <CalendarClock className="w-4 h-4 mt-0.5 text-accent-ink shrink-0" /> {c.session_info}
                    </p>
                  )}
                  <a href={link} target="_blank" rel="noopener noreferrer" className={`${btn} bg-accent text-on-accent hover:bg-[#057bb1]`}>
                    <Video className="w-4 h-4" /> Join the training
                  </a>
                </div>
              ) : (
                <p className="mt-2 text-[14.5px] text-slate-600">Payment confirmed. The training link will appear here before the first session.</p>
              )}
            </section>

            {/* progress */}
            <section className="bg-[#F7FAFD] p-5">
              <h3 className="font-display font-semibold text-[16px] text-[#071C41]">Your progress</h3>
              {c.paid ? (
                <dl className="mt-3 grid grid-cols-2 gap-4">
                  <div>
                    <dt className="text-[12.5px] text-slate-500">Assignments done</dt>
                    <dd className="font-display font-bold text-[22px] text-[#071C41]">
                      {mySubs.length} / {assignments.length}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[12.5px] text-slate-500">Average grade</dt>
                    <dd className="font-display font-bold text-[22px] text-[#071C41]">{avg === null ? '–' : `${avg}%`}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-[12.5px] text-slate-500">Final course grade</dt>
                    <dd className="font-display font-bold text-[22px] text-[#071C41]">{c.final_grade || 'Not yet graded'}</dd>
                    {c.final_comment && <dd className="mt-1 text-[14px] text-slate-600 whitespace-pre-line">{c.final_comment}</dd>}
                  </div>
                </dl>
              ) : (
                <p className="mt-2 text-[14px] text-slate-500">Starts when the course begins.</p>
              )}
            </section>

            {c.paid && c.course_id && <CourseRating courseId={c.course_id} meId={me.id} done={c.status === 'completed' || c.instructor_completed} />}

            {/* certificate */}
            <section className="lg:col-span-2 border border-[#D6E4F3] p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Award className={`w-6 h-6 shrink-0 ${c.certificate_no ? 'text-accent-ink' : 'text-slate-300'}`} />
                <div>
                  <h3 className="font-display font-semibold text-[16px] text-[#071C41]">Certificate of completion</h3>
                  <p className="text-[14px] text-slate-600">
                    {c.certificate_no
                      ? `No. ${c.certificate_no}, issued ${fmtDate(c.certificate_issued_at)}.`
                      : c.instructor_completed
                        ? 'Your instructor has marked the course complete. Your certificate is being prepared.'
                        : 'Issued after you complete the course.'}
                  </p>
                </div>
              </div>
              {c.certificate_no && (
                <a href={certificateUrl(c.certificate_no)} target="_blank" rel="noopener noreferrer" className={`${btn} bg-[#071C41] text-white hover:bg-accent hover:text-on-accent`}>
                  <Award className="w-4 h-4" /> View and download
                </a>
              )}
            </section>
          </div>
        ) : tab === 'assignments' ? (
          assignments.length === 0 ? (
            <p className="py-10 text-center text-[14.5px] text-slate-500">No assignments yet. Your instructor will post them here.</p>
          ) : (
            <div className="space-y-4">
              {assignments.map((a) => (
                <AssignmentCard key={a.id} a={a} sub={mySubs.find((s) => s.assignment_id === a.id)} onSaved={loadWork} />
              ))}
            </div>
          )
        ) : tab === 'class' ? (
          <Chat courseId={c.course_id!} studentId={null} meId={me.id} emptyText="The class chat is quiet. Ask a question or say hello to your classmates." />
        ) : (
          <Chat
            courseId={c.course_id!}
            studentId={me.id}
            meId={me.id}
            emptyText="Messages here are only between you and your instructor."
          />
        )}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------
// Add a registration made before having an account
// ---------------------------------------------------------------------
const AddRegistration: React.FC<{ onAdded: () => void }> = ({ onAdded }) => {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = (value.match(/[?&]t=([a-f0-9]{20,})/i)?.[1] || value.trim()).trim();
    setBusy(true);
    setMsg(null);
    const { data, error } = await supabase!.rpc('claim_enrollment', { p_token: token });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: rpcError(error.message, 'That link did not work. Copy the whole student link and try again.') });
    setMsg({ ok: true, text: `Added: ${(data as { course_title: string }).course_title}` });
    setValue('');
    onAdded();
  };

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-accent-ink hover:underline cursor-pointer">
        <Plus className="w-4 h-4" /> Add a course I registered for earlier
      </button>
    );
  }
  return (
    <form onSubmit={add} className="border border-[#D6E4F3] bg-white p-5 space-y-3">
      <p className="text-[14px] text-slate-600">
        Paste the student page link you received when you registered (it contains <code className="text-[13px]">my-training.html?t=</code>).
      </p>
      <input value={value} onChange={(e) => setValue(e.target.value)} required className={field} placeholder="https://.../my-training.html?t=..." />
      {msg && <p className={`text-[13.5px] ${msg.ok ? 'text-emerald-700' : 'text-rose-600'}`}>{msg.text}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className={`${btn} bg-accent text-on-accent`}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} Add to my account
        </button>
        <button type="button" onClick={() => setOpen(false)} className={`${btn} border border-[#D6E4F3] text-[#071C41]`}>
          Close
        </button>
      </div>
    </form>
  );
};

// ---------------------------------------------------------------------
const LearnPage: React.FC = () => {
  const { session, profile, loading } = useAccount();
  const [courses, setCourses] = useState<MyCourse[] | null>(null);
  const [current, setCurrent] = useState<string>('');
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);
  const [lms, setLms] = useState<Record<string, LmsProgress>>({});

  const load = useCallback(async () => {
    supabase!
      .rpc('lms_my_learning')
      .then(({ data: l }) => setLms(Object.fromEntries(((l as LmsProgress[]) || []).map((x) => [x.course_id, x]))));
    const { data } = await supabase!.rpc('my_courses');
    const list = (data as MyCourse[]) || [];
    setCourses(list);
    setCurrent((cur) => (list.some((c) => c.enrollment_id === cur) ? cur : list[0]?.enrollment_id || ''));
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!session) {
      window.location.href = 'account.html';
      return;
    }
    // instructors land in their classroom, unless they also study here
    if (profile && !profile.is_admin && teaches(profile.memberships) && !hasRole(profile.memberships, 'edu', 'student')) {
      window.location.href = 'teach.html';
      return;
    }
    if (profile && !profile.memberships?.some((m) => m.area === 'edu')) supabase?.rpc('join_area', { p_area: 'edu', p_role: 'student' }).then(() => undefined, () => undefined);
    load();
    const q = new URLSearchParams(window.location.search);
    if (q.get('saved')) setBanner({ ok: true, text: 'Your registration is now saved to your account.' });
    else if (q.get('claim_error')) setBanner({ ok: false, text: q.get('claim_error')!.slice(0, 200) });
    if (q.get('saved') || q.get('claim_error')) history.replaceState(null, '', 'learn.html');
  }, [loading, session, profile, load]);

  if (loading || !profile || courses === null) {
    return (
      <div className="py-24 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-accent-ink" />
      </div>
    );
  }

  const selected = courses.find((c) => c.enrollment_id === current);

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10 sm:py-14">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[14px] text-slate-500">Signed in as {profile.email}</p>
          <h2 className="font-display font-bold text-[26px] text-[#071C41]">Hello, {(profile.full_name || 'there').split(' ')[0]}</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {profile.is_admin && (
            <a href="admin.html" className={`${btn} border border-[#D6E4F3] text-[#071C41]`}>
              Admin dashboard
            </a>
          )}
          <a href="training.html" className={`${btn} border border-[#D6E4F3] text-[#071C41] hover:border-accent`}>
            <Plus className="w-4 h-4" /> Register for a course
          </a>
          <button type="button" onClick={() => signOut()} className={`${btn} text-slate-500 hover:text-[#071C41]`}>
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>
      </div>

      {banner && (
        <p className={`mt-5 flex gap-2 p-4 text-[14.5px] ${banner.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>
          {banner.ok && <CheckCircle2 className="w-5 h-5 shrink-0" />} {banner.text}
        </p>
      )}

      {courses.length > 0 && <StudentDashboard />}
      {courses.length > 0 && <h3 className="mt-10 font-display font-bold text-[19px] text-[#071C41]">Course rooms: registration, class chat and messages</h3>}

      {courses.length === 0 ? (
        <div className="mt-8 border border-dashed border-[#C9D7E8] p-10 text-center">
          <BookOpen className="w-8 h-8 mx-auto text-accent-ink" />
          <h3 className="mt-3 font-display font-semibold text-[20px] text-[#071C41]">You have no courses yet</h3>
          <p className="mt-2 text-[14.5px] text-slate-600">Register for a course, or add one you registered for before you had an account.</p>
          <div className="mt-6 flex flex-col items-center gap-4">
            <a href="training.html" className={`${btn} bg-accent text-on-accent`}>
              Browse courses
            </a>
            <AddRegistration onAdded={load} />
          </div>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className="lg:col-span-4 space-y-3">
            <p className="text-[13px] font-semibold text-slate-500">My courses</p>
            {courses.map((c) => {
              const [label, cls] = STATUS[c.status];
              const on = c.enrollment_id === current;
              return (
                <button
                  key={c.enrollment_id}
                  type="button"
                  onClick={() => setCurrent(c.enrollment_id)}
                  aria-current={on}
                  className={`w-full text-left border p-4 transition-colors cursor-pointer ${
                    on ? 'border-accent bg-sky-50/50' : 'border-[#D6E4F3] bg-white hover:border-[#9CC9F0]'
                  }`}
                >
                  <p className="font-semibold text-[15px] text-[#071C41] leading-snug">{c.course_title}</p>
                  <span className={`mt-2 inline-block px-2.5 py-0.5 text-[12px] font-semibold ${cls}`}>{label}</span>
                </button>
              );
            })}
            <div className="pt-2">
              <AddRegistration onAdded={load} />
            </div>
          </aside>
          <div className="lg:col-span-8">{selected && <CourseRoom key={selected.enrollment_id} c={selected} me={profile} lms={lms[selected.course_id || ""]} />}</div>
        </div>
      )}
    </div>
  );
};

mountPage(
  <Layout page="account" side="edu" title="My courses" hideCta>
    <PageHeader compact title="My courses" subtitle="Your training links, assignments, grades, chats and certificates." />
    <LearnPage />
  </Layout>
);
