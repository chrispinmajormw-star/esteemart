import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  FileText,
  Loader2,
  LogOut,
  MessageSquare,
  MessagesSquare,
  Pencil,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { builderUrl } from '../lib/lms';
import { supabase } from '../lib/supabase';
import { fmtDate, Profile, rpcError, signOut, useAccount } from '../lib/auth';
import { Course, loadCourses } from '../lib/courses';
import { Chat } from '../components/classroom/Chat';
import { Assignment, averagePercent, dueText, safeUrl, Submission } from '../components/classroom/types';

// =====================================================================
// teach.html: the instructor's classroom
// =====================================================================

interface Student {
  id: string; // enrollment id
  user_id: string | null;
  full_name: string;
  email: string;
  phone: string;
  status: 'paid' | 'completed';
  final_grade: string;
  final_comment: string;
  instructor_completed: boolean;
  certificate_no: string | null;
  created_at: string;
}

type Tab = 'students' | 'assignments' | 'class' | 'private';

const btn = 'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-[14px] font-semibold transition-colors cursor-pointer disabled:opacity-60';
const field =
  'w-full px-3.5 py-2.5 rounded-xl border border-[#D6E4F3] bg-white text-[14.5px] text-[#071C41] placeholder:text-slate-400 focus:outline-none focus:border-[#0690CF] focus:ring-2 focus:ring-sky-100';
const lbl = 'block text-[13px] font-semibold text-[#071C41] mb-1.5';

// ---------------------------------------------------------------------
// Students + final course grade
// ---------------------------------------------------------------------
const StudentRow: React.FC<{
  s: Student;
  assignments: Assignment[];
  subs: Submission[];
  onSaved: () => void;
}> = ({ s, assignments, subs, onSaved }) => {
  const [open, setOpen] = useState(false);
  const [grade, setGrade] = useState(s.final_grade || '');
  const [comment, setComment] = useState(s.final_comment || '');
  const [done, setDone] = useState(s.instructor_completed);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const mine = subs.filter((x) => x.student_id === s.user_id);
  const avg = averagePercent(assignments, mine);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    const { error } = await supabase!.rpc('set_course_grade', { p_enrollment: s.id, p_grade: grade, p_comment: comment, p_completed: done });
    setBusy(false);
    if (error) return setMsg(rpcError(error.message));
    setMsg('Saved.');
    onSaved();
  };

  return (
    <li className="rounded-2xl border border-[#D6E4F3] bg-white overflow-hidden">
      <button type="button" onClick={() => setOpen(!open)} className="w-full text-left px-5 py-4 flex flex-wrap items-center gap-x-4 gap-y-1 hover:bg-slate-50/60 cursor-pointer">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-[15px] text-[#071C41]">{s.full_name}</p>
          <p className="text-[13px] text-slate-500 truncate">
            {s.email}
            {s.phone ? ` • ${s.phone}` : ''}
          </p>
        </div>
        <span className="text-[13px] text-slate-600">
          {mine.length}/{assignments.length} done{avg !== null ? ` • ${avg}%` : ''}
        </span>
        {s.certificate_no ? (
          <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[12px] font-semibold">Certified</span>
        ) : s.instructor_completed ? (
          <span className="px-2.5 py-1 rounded-full bg-sky-50 text-[#0690CF] text-[12px] font-semibold">Completed</span>
        ) : null}
        {s.final_grade && <span className="px-2.5 py-1 rounded-full bg-slate-100 text-[#071C41] text-[12px] font-semibold">{s.final_grade}</span>}
        <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="px-5 pb-5 pt-1 border-t border-[#E1EAF5] space-y-4">
          {!s.user_id && (
            <p className="mt-3 rounded-xl bg-amber-50 p-3 text-[13.5px] text-amber-800">
              This student hasn't created an account yet, so they can't submit assignments or chat. Ask them to sign in with
              their student link.
            </p>
          )}
          {assignments.length > 0 && (
            <div className="mt-3">
              <p className="text-[13px] font-semibold text-[#071C41]">Assignment grades</p>
              <ul className="mt-2 divide-y divide-[#EEF3F9] text-[14px]">
                {assignments.map((a) => {
                  const sub = mine.find((x) => x.assignment_id === a.id);
                  return (
                    <li key={a.id} className="py-2 flex justify-between gap-3">
                      <span className="text-[#1F2E4A]">{a.title}</span>
                      <span className="text-slate-600 shrink-0">
                        {!sub ? 'Not submitted' : sub.grade === null ? 'Waiting for grade' : `${Number(sub.grade)} / ${Number(a.max_points)}`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <form onSubmit={save} className="rounded-xl bg-[#F7FAFD] p-4 space-y-3">
            <p className="text-[13px] font-semibold text-[#071C41]">Final course grade</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input value={grade} onChange={(e) => setGrade(e.target.value)} className={field} placeholder="e.g. A, 86%, Distinction" aria-label="Final grade" />
              <input value={comment} onChange={(e) => setComment(e.target.value)} className={`${field} sm:col-span-2`} placeholder="Comment for the student (optional)" aria-label="Comment" />
            </div>
            <label className="flex items-start gap-2.5 text-[14px] text-[#1F2E4A] cursor-pointer">
              <input type="checkbox" checked={done} onChange={(e) => setDone(e.target.checked)} className="mt-1 accent-[#0690CF]" />
              <span>
                The student has completed the course.
                <span className="block text-[12.5px] text-slate-500">The admin is told the certificate can be issued. Only the admin issues certificates.</span>
              </span>
            </label>
            <div className="flex items-center gap-3">
              <button type="submit" disabled={busy} className={`${btn} bg-[#0690CF] text-white hover:bg-[#057bb1]`}>
                {busy && <Loader2 className="w-4 h-4 animate-spin" />} Save grade
              </button>
              {msg && <span className={`text-[13.5px] ${msg === 'Saved.' ? 'text-emerald-700' : 'text-rose-600'}`}>{msg}</span>}
            </div>
          </form>
        </div>
      )}
    </li>
  );
};

// ---------------------------------------------------------------------
// Assignments: create, edit, grade
// ---------------------------------------------------------------------
const blankAssignment = { title: '', instructions: '', resource_url: '', due_at: '', max_points: '100' };

const toLocalInput = (iso: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const AssignmentForm: React.FC<{ courseId: string; me: string; edit?: Assignment; onDone: () => void }> = ({ courseId, me, edit, onDone }) => {
  const [f, setF] = useState(
    edit
      ? { title: edit.title, instructions: edit.instructions, resource_url: edit.resource_url, due_at: toLocalInput(edit.due_at), max_points: String(edit.max_points) }
      : blankAssignment
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.title.trim()) return setError('Give the assignment a title.');
    if (f.resource_url.trim() && !safeUrl(f.resource_url)) return setError('Links must start with https://');
    const points = Number(f.max_points);
    if (!(points > 0)) return setError('Points must be more than 0.');
    const row = {
      course_id: courseId,
      title: f.title.trim(),
      instructions: f.instructions.trim(),
      resource_url: f.resource_url.trim(),
      due_at: f.due_at ? new Date(f.due_at).toISOString() : null,
      max_points: points,
    };
    setBusy(true);
    setError('');
    const { error: err } = edit
      ? await supabase!.from('assignments').update(row).eq('id', edit.id)
      : await supabase!.from('assignments').insert({ ...row, created_by: me });
    setBusy(false);
    if (err) return setError(rpcError(err.message, 'The assignment was not saved. Please try again.'));
    onDone();
  };

  return (
    <form onSubmit={save} className="rounded-2xl border border-[#0690CF]/40 bg-sky-50/40 p-5 space-y-4">
      <p className="font-display font-semibold text-[16px] text-[#071C41]">{edit ? 'Edit assignment' : 'New assignment'}</p>
      <div>
        <label className={lbl} htmlFor="a-title">Title</label>
        <input id="a-title" value={f.title} onChange={set('title')} className={field} placeholder="e.g. Digitise the roads of your area" />
      </div>
      <div>
        <label className={lbl} htmlFor="a-ins">Instructions</label>
        <textarea id="a-ins" rows={4} value={f.instructions} onChange={set('instructions')} className={`${field} resize-y`} placeholder="What students should do and hand in" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="sm:col-span-3">
          <label className={lbl} htmlFor="a-res">
            Materials link <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input id="a-res" value={f.resource_url} onChange={set('resource_url')} className={field} placeholder="https://drive.google.com/..." />
        </div>
        <div className="sm:col-span-2">
          <label className={lbl} htmlFor="a-due">
            Due <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input id="a-due" type="datetime-local" value={f.due_at} onChange={set('due_at')} className={field} />
        </div>
        <div>
          <label className={lbl} htmlFor="a-pts">Points</label>
          <input id="a-pts" type="number" min={1} value={f.max_points} onChange={set('max_points')} className={field} />
        </div>
      </div>
      {error && <p className="text-[13.5px] text-rose-600">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className={`${btn} bg-[#0690CF] text-white hover:bg-[#057bb1]`}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} {edit ? 'Save changes' : 'Post assignment'}
        </button>
        <button type="button" onClick={onDone} className={`${btn} border border-[#D6E4F3] text-[#071C41]`}>
          Cancel
        </button>
      </div>
    </form>
  );
};

const GradeForm: React.FC<{ sub: Submission; max: number; onSaved: () => void }> = ({ sub, max, onSaved }) => {
  const [grade, setGrade] = useState(sub.grade === null ? '' : String(sub.grade));
  const [feedback, setFeedback] = useState(sub.feedback || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const link = safeUrl(sub.link_url);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const g = Number(grade);
    if (grade === '' || Number.isNaN(g)) return setError('Enter a grade.');
    setBusy(true);
    setError('');
    const { error: err } = await supabase!.rpc('grade_submission', { p_submission: sub.id, p_grade: g, p_feedback: feedback });
    setBusy(false);
    if (err) return setError(rpcError(err.message));
    onSaved();
  };

  return (
    <li className="rounded-xl border border-[#E1EAF5] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-[14.5px] text-[#071C41]">{sub.student_name || 'Student'}</p>
        <p className="text-[12.5px] text-slate-500">Submitted {fmtDate(sub.submitted_at, true)}</p>
      </div>
      {sub.content && <p className="mt-2 text-[14px] text-[#1F2E4A] whitespace-pre-line">{sub.content}</p>}
      {link && (
        <a href={link} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-[14px] font-medium text-[#0690CF] hover:underline break-all">
          Open the student's work <ExternalLink className="w-3.5 h-3.5 shrink-0" />
        </a>
      )}
      <form onSubmit={save} className="mt-3 grid grid-cols-1 sm:grid-cols-12 gap-2 items-start">
        <label className="sm:col-span-3 relative">
          <span className="sr-only">Grade</span>
          <input type="number" min={0} max={max} step="any" value={grade} onChange={(e) => setGrade(e.target.value)} className={`${field} pr-12`} placeholder="Grade" />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-slate-400">/ {max}</span>
        </label>
        <input value={feedback} onChange={(e) => setFeedback(e.target.value)} className={`${field} sm:col-span-6`} placeholder="Feedback for the student" aria-label="Feedback" />
        <button type="submit" disabled={busy} className={`${btn} sm:col-span-3 ${sub.grade === null ? 'bg-[#0690CF] text-white' : 'border border-[#D6E4F3] text-[#071C41]'}`}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} {sub.grade === null ? 'Save grade' : 'Update grade'}
        </button>
      </form>
      {error && <p className="mt-2 text-[13px] text-rose-600">{error}</p>}
    </li>
  );
};

const AssignmentsTab: React.FC<{
  courseId: string;
  me: string;
  assignments: Assignment[];
  subs: Submission[];
  students: Student[];
  reload: () => void;
}> = ({ courseId, me, assignments, subs, students, reload }) => {
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const remove = async (a: Assignment) => {
    if (!window.confirm(`Delete "${a.title}" and all its submissions?`)) return;
    await supabase!.from('assignments').delete().eq('id', a.id);
    reload();
  };

  return (
    <div className="space-y-4">
      {creating ? (
        <AssignmentForm courseId={courseId} me={me} onDone={() => { setCreating(false); reload(); }} />
      ) : (
        <button type="button" onClick={() => setCreating(true)} className={`${btn} bg-[#0690CF] text-white hover:bg-[#057bb1]`}>
          <Plus className="w-4 h-4" /> New assignment
        </button>
      )}

      {assignments.length === 0 && !creating && (
        <p className="py-8 text-center text-[14.5px] text-slate-500">No assignments yet. Post the first one for your class.</p>
      )}

      {assignments.map((a) =>
        editing === a.id ? (
          <AssignmentForm key={a.id} courseId={courseId} me={me} edit={a} onDone={() => { setEditing(null); reload(); }} />
        ) : (
          <article key={a.id} className="rounded-2xl border border-[#D6E4F3] bg-white">
            {(() => {
              const list = subs.filter((s) => s.assignment_id === a.id);
              const toGrade = list.filter((s) => s.grade === null).length;
              const due = dueText(a.due_at);
              const missing = students.filter((st) => st.user_id && !list.some((s) => s.student_id === st.user_id));
              return (
                <>
                  <div className="p-5 flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h4 className="font-display font-semibold text-[16.5px] text-[#071C41]">{a.title}</h4>
                      <p className="mt-1 text-[13px] text-slate-500">
                        {due.text} • {Number(a.max_points)} points • {list.length} of {students.length} submitted
                        {toGrade ? ` • ${toGrade} to grade` : ''}
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => setEditing(a.id)} aria-label="Edit" className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button type="button" onClick={() => remove(a)} aria-label="Delete" className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setOpen(open === a.id ? null : a.id)}
                        className={`${btn} py-2 ${toGrade ? 'bg-[#071C41] text-white' : 'border border-[#D6E4F3] text-[#071C41]'}`}
                      >
                        {open === a.id ? 'Hide work' : toGrade ? `Grade (${toGrade})` : 'View work'}
                      </button>
                    </div>
                  </div>
                  {open === a.id && (
                    <div className="px-5 pb-5 border-t border-[#E1EAF5] pt-4 space-y-3">
                      {a.instructions && <p className="text-[14px] text-slate-600 whitespace-pre-line">{a.instructions}</p>}
                      {list.length === 0 ? (
                        <p className="text-[14px] text-slate-500">No submissions yet.</p>
                      ) : (
                        <ul className="space-y-3">
                          {list.map((s) => (
                            <GradeForm key={s.id + (s.graded_at || '')} sub={s} max={Number(a.max_points)} onSaved={reload} />
                          ))}
                        </ul>
                      )}
                      {missing.length > 0 && (
                        <p className="text-[13px] text-slate-500">
                          <Clock className="inline w-3.5 h-3.5 mr-1" />
                          Not submitted yet: {missing.map((m) => m.full_name).join(', ')}
                        </p>
                      )}
                    </div>
                  )}
                </>
              );
            })()}
          </article>
        )
      )}
    </div>
  );
};

// ---------------------------------------------------------------------
// Pending / ask for more courses
// ---------------------------------------------------------------------
const RequestCourses: React.FC<{ profile: Profile; onDone: () => void }> = ({ profile, onDone }) => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    loadCourses().then(({ courses: c }) => setCourses(c));
  }, []);
  const have = new Set(profile.courses.map((c) => c.id));
  const options = courses.filter((c) => !have.has(c.id));

  const ask = async () => {
    if (!pick) return;
    setBusy(true);
    const { error } = await supabase!.rpc('request_courses', { p_courses: [pick] });
    setBusy(false);
    if (error) return setMsg(rpcError(error.message));
    setPick('');
    setMsg('Request sent. The admin will review it.');
    onDone();
  };

  return (
    <div className="flex flex-col sm:flex-row gap-2">
      <select value={pick} onChange={(e) => setPick(e.target.value)} className={field} aria-label="Course">
        <option value="">Ask to teach another course…</option>
        {options.map((c) => (
          <option key={c.id} value={c.id}>
            {c.title}
          </option>
        ))}
      </select>
      <button type="button" disabled={!pick || busy} onClick={ask} className={`${btn} border border-[#D6E4F3] text-[#071C41] shrink-0`}>
        {busy && <Loader2 className="w-4 h-4 animate-spin" />} Send request
      </button>
      {msg && <p className="text-[13.5px] text-emerald-700 self-center">{msg}</p>}
    </div>
  );
};

// ---------------------------------------------------------------------
const TeachPage: React.FC = () => {
  const { session, profile, loading, refresh } = useAccount();
  const [allCourses, setAllCourses] = useState<Course[]>([]);
  const [allLoaded, setAllLoaded] = useState(false);
  useEffect(() => {
    if (profile?.is_admin)
      loadCourses().then(({ courses }) => {
        setAllCourses(courses);
        setAllLoaded(true);
      });
  }, [profile?.is_admin]);
  // admins can open any course; instructors only their approved ones
  const approved = useMemo(
    () =>
      profile?.is_admin
        ? allCourses.map((c) => ({ id: c.id, title: c.title, status: 'approved' as const }))
        : (profile?.courses || []).filter((c) => c.status === 'approved'),
    [profile, allCourses]
  );
  const [courseId, setCourseId] = useState('');
  const [tab, setTab] = useState<Tab>('students');
  const [students, setStudents] = useState<Student[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [subs, setSubs] = useState<Submission[]>([]);
  const [chatWith, setChatWith] = useState<string>('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!session) window.location.href = 'account.html?as=instructor';
    else if (profile && profile.role !== 'instructor' && !profile.is_admin) window.location.href = 'learn.html';
  }, [loading, session, profile]);

  useEffect(() => {
    if (approved.length && !approved.some((c) => c.id === courseId)) setCourseId(approved[0]!.id);
  }, [approved, courseId]);

  const load = useCallback(async () => {
    if (!courseId) return;
    setBusy(true);
    const [{ data: st }, { data: as }] = await Promise.all([
      supabase!
        .from('enrollments')
        .select('id, user_id, full_name, email, phone, status, final_grade, final_comment, instructor_completed, certificate_no, created_at')
        .eq('course_id', courseId)
        .in('status', ['paid', 'completed'])
        .order('full_name'),
      supabase!.from('assignments').select('*').eq('course_id', courseId).order('created_at', { ascending: true }),
    ]);
    const list = (as as Assignment[]) || [];
    setStudents((st as Student[]) || []);
    setAssignments(list);
    if (list.length) {
      const { data: sb } = await supabase!.from('submissions').select('*').in('assignment_id', list.map((a) => a.id)).order('submitted_at');
      setSubs((sb as Submission[]) || []);
    } else setSubs([]);
    setBusy(false);
  }, [courseId]);

  useEffect(() => {
    load();
    setChatWith('');
  }, [load]);

  if (loading || !profile || (profile.is_admin && !allLoaded)) {
    return (
      <div className="py-24 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#0690CF]" />
      </div>
    );
  }

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <p className="text-[14px] text-slate-500">Signed in as {profile.email}</p>
        <h2 className="font-display font-bold text-[26px] text-[#071C41]">
          {profile.is_admin ? 'Instructor classroom (admin view)' : `Hello, ${(profile.full_name || 'Instructor').split(' ')[0]}`}
        </h2>
      </div>
      <div className="flex flex-wrap gap-2">
        <a href={builderUrl()} className={`${btn} bg-[#0690CF] text-white hover:bg-[#057bb1]`}>
          Course builder
        </a>
        {profile.is_admin && (
          <a href="admin.html" className={`${btn} border border-[#D6E4F3] text-[#071C41] hover:border-[#0690CF]`}>
            Admin dashboard
          </a>
        )}
        <button type="button" onClick={() => signOut()} className={`${btn} text-slate-500 hover:text-[#071C41]`}>
          <LogOut className="w-4 h-4" /> Sign out
        </button>
      </div>
    </div>
  );

  // waiting for approval
  if (!profile.is_admin && (profile.instructor_status !== 'approved' || approved.length === 0)) {
    const rejected = profile.instructor_status === 'rejected';
    return (
      <div className="max-w-3xl mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-8">
        {header}
        <div className={`rounded-3xl p-7 ${rejected ? 'bg-rose-50' : 'bg-amber-50'}`}>
          <h3 className={`font-display font-semibold text-[20px] ${rejected ? 'text-rose-700' : 'text-amber-800'}`}>
            {rejected ? 'Your instructor application was not approved' : 'Your instructor account is waiting for approval'}
          </h3>
          <p className={`mt-2 text-[15px] ${rejected ? 'text-rose-700' : 'text-amber-800'}`}>
            {rejected
              ? 'Please contact us if you would like to know more.'
              : profile.instructor_status === 'approved'
                ? 'Your account is approved. Your courses will appear here once the admin confirms them.'
                : 'We review every instructor before their classroom opens. You will see your courses and students here once you are approved.'}
          </p>
        </div>
        {profile.courses.length > 0 && (
          <div>
            <p className="text-[14px] font-semibold text-[#071C41]">Courses you asked to teach</p>
            <ul className="mt-3 space-y-2">
              {profile.courses.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#D6E4F3] bg-white px-4 py-3">
                  <span className="text-[14.5px] text-[#1F2E4A]">{c.title}</span>
                  <span className={`text-[12.5px] font-semibold ${c.status === 'approved' ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {c.status === 'approved' ? 'Approved' : 'Waiting'}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {!rejected && <RequestCourses profile={profile} onDone={refresh} />}
      </div>
    );
  }

  const course = approved.find((c) => c.id === courseId);
  const toGrade = subs.filter((s) => s.grade === null).length;
  const withAccounts = students.filter((s) => s.user_id);
  const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: 'students', label: `Students (${students.length})`, icon: Users },
    { id: 'assignments', label: `Assignments${toGrade ? ` • ${toGrade} to grade` : ''}`, icon: FileText },
    { id: 'class', label: 'Class chat', icon: MessagesSquare },
    { id: 'private', label: 'Private messages', icon: MessageSquare },
  ];

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-6">
      {header}

      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <label htmlFor="course" className="text-[14px] font-semibold text-[#071C41] shrink-0">
          Course
        </label>
        <select id="course" value={courseId} onChange={(e) => setCourseId(e.target.value)} className={`${field} sm:max-w-xl`}>
          {approved.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        {busy && <Loader2 className="w-4 h-4 animate-spin text-[#0690CF]" />}
      </div>

      <div className="rounded-3xl border border-[#D6E4F3] bg-white overflow-hidden">
        <div className="tech-surface relative isolate px-6 sm:px-8 py-6 text-white">
          <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h3 className="font-display font-bold text-[22px] leading-snug">{course?.title}</h3>
              <a href={builderUrl(courseId)} className="mt-2 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#5CD6FF] hover:text-white">
                Build lessons, quizzes and marking for this course →
              </a>
            </div>
            <p className="text-[14px] text-[#B9CCE6]">
              {students.length} student{students.length === 1 ? '' : 's'} • {assignments.length} assignment{assignments.length === 1 ? '' : 's'}
            </p>
          </div>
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
                  tab === t.id ? 'border-[#0690CF] text-[#071C41]' : 'border-transparent text-slate-500 hover:text-[#071C41]'
                }`}
              >
                <Icon className="w-4 h-4" /> {t.label}
              </button>
            );
          })}
        </div>

        <div className="p-5 sm:p-7">
          {tab === 'students' &&
            (students.length === 0 ? (
              <p className="py-10 text-center text-[14.5px] text-slate-500">
                No paid students on this course yet. Students appear here once the admin confirms their payment.
              </p>
            ) : (
              <>
                <p className="mb-4 text-[13.5px] text-slate-500 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-[#0690CF]" /> Tick "completed" when a student finishes. The admin then issues the certificate.
                </p>
                <ul className="space-y-2.5">
                  {students.map((s) => (
                    <StudentRow key={s.id + s.final_grade + String(s.instructor_completed)} s={s} assignments={assignments} subs={subs} onSaved={load} />
                  ))}
                </ul>
              </>
            ))}

          {tab === 'assignments' && <AssignmentsTab courseId={courseId} me={profile.id} assignments={assignments} subs={subs} students={students} reload={load} />}

          {tab === 'class' && <Chat courseId={courseId} studentId={null} meId={profile.id} emptyText="Post announcements and answer questions for the whole class here." />}

          {tab === 'private' &&
            (withAccounts.length === 0 ? (
              <p className="py-10 text-center text-[14.5px] text-slate-500">None of your students has an account yet, so private messages aren't available.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <ul className="md:col-span-4 space-y-1.5">
                  {withAccounts.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => setChatWith(s.user_id!)}
                        className={`w-full text-left px-4 py-3 rounded-xl text-[14.5px] cursor-pointer ${
                          chatWith === s.user_id ? 'bg-[#071C41] text-white' : 'bg-[#F2F6FB] text-[#071C41] hover:bg-[#E3EEF9]'
                        }`}
                      >
                        {s.full_name}
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="md:col-span-8">
                  {chatWith ? (
                    <Chat key={chatWith} courseId={courseId} studentId={chatWith} meId={profile.id} emptyText="Only you and this student can see these messages." />
                  ) : (
                    <p className="h-full min-h-[200px] flex items-center justify-center rounded-2xl border border-dashed border-[#C9D7E8] text-[14px] text-slate-500">
                      Choose a student to message.
                    </p>
                  )}
                </div>
              </div>
            ))}
        </div>
      </div>

      {!profile.is_admin && (
      <div className="rounded-2xl border border-[#D6E4F3] bg-white p-5 space-y-3">
        <p className="text-[14px] font-semibold text-[#071C41]">Your courses</p>
        <ul className="flex flex-wrap gap-2">
          {profile.courses.map((c) => (
            <li key={c.id} className={`px-3 py-1.5 rounded-full text-[13px] ${c.status === 'approved' ? 'bg-sky-50 text-[#0690CF]' : 'bg-amber-50 text-amber-700'}`}>
              {c.title}
              {c.status === 'pending' ? ' (waiting)' : ''}
            </li>
          ))}
        </ul>
        <RequestCourses profile={profile} onDone={refresh} />
        <p className="text-[12.5px] text-slate-500 flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5" /> New course requests are approved by the admin.
        </p>
      </div>
      )}
    </div>
  );
};

mountPage(
  <Layout page="account" side="edu" title="Instructor classroom" hideCta>
    <PageHeader compact title="Instructor classroom" subtitle="Your students, assignments, grades and class chat." />
    <TeachPage />
  </Layout>
);
