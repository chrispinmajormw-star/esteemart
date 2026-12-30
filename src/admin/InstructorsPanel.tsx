import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Copy, Loader2, Plus, Search, UserCheck, UserX, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { siteLink } from '../lib/courses';
import { btnDanger, btnGhost, btnPrimary, inputCls, Notice } from './ui';

// =====================================================================
// Accounts: approve instructors, assign their courses, promote accounts
// =====================================================================

interface Account {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  bio: string;
  role: 'student' | 'instructor';
  instructor_status: 'pending' | 'approved' | 'rejected' | null;
  created_at: string;
}
interface Link {
  course_id: string;
  instructor_id: string;
  status: 'pending' | 'approved';
}
interface CourseRow {
  id: string;
  title: string;
}

type Filter = 'pending' | 'instructors' | 'students';

const date = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export const InstructorsPanel: React.FC<{ onCount?: (n: number) => void }> = ({ onCount }) => {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [links, setLinks] = useState<Link[]>([]);
  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<Filter>('pending');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState('');
  const [adding, setAdding] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    const [p, l, c] = await Promise.all([
      supabase!.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase!.from('course_instructors').select('course_id, instructor_id, status'),
      supabase!.from('courses').select('id, title').order('sort_order'),
    ]);
    if (p.error) {
      setError(
        /relation|does not exist|schema cache/i.test(p.error.message)
          ? 'Accounts are not set up yet. Run supabase/accounts-classroom.sql in Supabase → SQL Editor, then reload.'
          : p.error.message
      );
    } else {
      setError('');
      const list = (p.data as Account[]) || [];
      setAccounts(list);
      if (!list.some((a) => (a.role === 'instructor' || a.instructor_status != null) && a.instructor_status === 'pending')) setFilter((f) => (f === 'pending' ? 'instructors' : f));
    }
    setLinks((l.data as Link[]) || []);
    setCourses((c.data as CourseRow[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const pendingCount = accounts.filter((a) => (a.role === 'instructor' || a.instructor_status != null) && a.instructor_status === 'pending').length;
  useEffect(() => onCount?.(pendingCount), [pendingCount, onCount]);

  const title = (id: string) => courses.find((c) => c.id === id)?.title || id;

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return accounts.filter((a) => {
      if (t && !`${a.full_name} ${a.email} ${a.phone}`.toLowerCase().includes(t)) return false;
      if (filter === 'pending') return (a.role === 'instructor' || a.instructor_status != null) && a.instructor_status === 'pending';
      if (filter === 'instructors') return (a.role === 'instructor' || a.instructor_status != null);
      return a.role === 'student';
    });
  }, [accounts, filter, q]);

  const run = async (key: string, fn: () => PromiseLike<{ error: { message: string } | null }>) => {
    setBusy(key);
    const { error: err } = await fn();
    setBusy('');
    if (err) setError(err.message);
    else load();
  };

  const setProfile = (a: Account, patch: Partial<Account>) => run(`p-${a.id}`, () => supabase!.from('profiles').update(patch).eq('id', a.id));

  const approveAll = (a: Account) =>
    run(`p-${a.id}`, async () => {
      // approving teaching adds the instructor role; the person keeps any other roles (freelancer, student)
      const r1 = await supabase!.from('profiles').update({ instructor_status: 'approved' }).eq('id', a.id);
      if (r1.error) return r1;
      return supabase!.from('course_instructors').update({ status: 'approved' }).eq('instructor_id', a.id);
    });

  const setLink = (a: Account, courseId: string, status: 'approved' | null) =>
    run(`l-${a.id}-${courseId}`, () =>
      status
        ? supabase!.from('course_instructors').upsert({ course_id: courseId, instructor_id: a.id, status }, { onConflict: 'course_id,instructor_id' })
        : supabase!.from('course_instructors').delete().eq('course_id', courseId).eq('instructor_id', a.id)
    );

  const invite = siteLink('account.html?as=instructor');

  if (loading) {
    return (
      <div className="py-16 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#1E88E5]" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Notice kind="info">
        Instructors apply at <b>Teach with us</b> (footer) and choose their courses. They can't see any students until you
        approve them <i>and</i> their courses here. You can also turn any student account into an instructor.
      </Notice>

      <div className="border border-slate-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center gap-3">
        <p className="text-sm text-slate-600 flex-1">
          <b>Invite an instructor:</b> send them this link to create their account, then approve them here.
        </p>
        <button
          type="button"
          className={btnGhost}
          onClick={() =>
            navigator.clipboard?.writeText(invite).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            })
          }
        >
          <Copy className="w-4 h-4" /> {copied ? 'Copied' : 'Copy invite link'}
        </button>
      </div>

      {error && <Notice kind="error">{error}</Notice>}

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['pending', `Waiting for approval`, pendingCount],
              ['instructors', 'Instructors', accounts.filter((a) => (a.role === 'instructor' || a.instructor_status != null)).length],
              ['students', 'Student accounts', accounts.filter((a) => a.role === 'student').length],
            ] as [Filter, string, number][]
          ).map(([id, label, n]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                filter === id ? 'bg-[#0B1220] text-white' : 'bg-white border border-slate-200 text-slate-600 hover:border-[#1E88E5]'
              }`}
            >
              {label} <span className="opacity-60">{n}</span>
            </button>
          ))}
        </div>
        <label className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input className={`${inputCls} pl-9`} placeholder="Search name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>

      {shown.length === 0 ? (
        <div className="border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
          {filter === 'pending' ? 'No instructor applications waiting.' : filter === 'instructors' ? 'No instructors yet.' : 'No student accounts yet.'}
        </div>
      ) : (
        <ul className="space-y-3">
          {shown.map((a) => {
            const mine = links.filter((l) => l.instructor_id === a.id);
            const isBusy = busy.startsWith(`p-${a.id}`);
            return (
              <li key={a.id} className="bg-white border border-slate-200 p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#0B1220]">{a.full_name || '(no name)'}</p>
                    <p className="text-xs text-slate-500">
                      {a.email}
                      {a.phone ? ` • ${a.phone}` : ''} • joined {date(a.created_at)}
                    </p>
                  </div>
                  {(a.role === 'instructor' || a.instructor_status != null) && (
                    <span
                      className={`px-2.5 py-1 text-[11px] font-bold ${
                        a.instructor_status === 'approved'
                          ? 'bg-emerald-100 text-emerald-700'
                          : a.instructor_status === 'rejected'
                            ? 'bg-rose-100 text-rose-600'
                            : 'bg-amber-100 text-amber-700'
                      }`}
                    >
                      {a.instructor_status === 'approved' ? 'Approved instructor' : a.instructor_status === 'rejected' ? 'Rejected' : 'Waiting for approval'}
                    </span>
                  )}
                </div>

                {(a.role === 'instructor' || a.instructor_status != null) && a.bio && (
                  <p className="text-sm text-slate-600 whitespace-pre-line bg-slate-50 p-3">{a.bio}</p>
                )}

                {(a.role === 'instructor' || a.instructor_status != null) && (
                  <div>
                    <p className="text-xs font-bold text-slate-700">Courses</p>
                    {mine.length === 0 && <p className="mt-1 text-sm text-slate-500">No courses yet.</p>}
                    <ul className="mt-2 space-y-1.5">
                      {mine.map((l) => (
                        <li key={l.course_id} className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="flex-1 min-w-0 text-slate-700">{title(l.course_id)}</span>
                          {l.status === 'approved' ? (
                            <span className="text-[11px] font-bold text-emerald-700">Approved</span>
                          ) : (
                            <button type="button" className={btnGhost} disabled={!!busy} onClick={() => setLink(a, l.course_id, 'approved')}>
                              <Check className="w-4 h-4" /> Approve course
                            </button>
                          )}
                          <button type="button" aria-label="Remove course" className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer" disabled={!!busy} onClick={() => setLink(a, l.course_id, null)}>
                            <X className="w-4 h-4" />
                          </button>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-3 flex flex-col sm:flex-row gap-2">
                      <select className={inputCls} value={adding[a.id] || ''} onChange={(e) => setAdding((x) => ({ ...x, [a.id]: e.target.value }))} aria-label="Add course">
                        <option value="">Assign a course…</option>
                        {courses
                          .filter((c) => !mine.some((l) => l.course_id === c.id))
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.title}
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        className={btnGhost}
                        disabled={!adding[a.id] || !!busy}
                        onClick={() => {
                          setLink(a, adding[a.id]!, 'approved');
                          setAdding((x) => ({ ...x, [a.id]: '' }));
                        }}
                      >
                        <Plus className="w-4 h-4" /> Assign
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-100">
                  {(a.role === 'instructor' || a.instructor_status != null) && a.instructor_status !== 'approved' && (
                    <button type="button" className={btnPrimary} disabled={isBusy} onClick={() => approveAll(a)}>
                      {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4" />} Approve instructor
                      {mine.some((l) => l.status === 'pending') ? ' and courses' : ''}
                    </button>
                  )}
                  {(a.role === 'instructor' || a.instructor_status != null) && a.instructor_status !== 'rejected' && (
                    <button
                      type="button"
                      className={btnDanger}
                      disabled={isBusy}
                      onClick={() => window.confirm(`${a.instructor_status === 'approved' ? 'Suspend' : 'Reject'} ${a.full_name || a.email}? They will lose access to their students.`) && setProfile(a, { instructor_status: 'rejected' })}
                    >
                      <UserX className="w-4 h-4" /> {a.instructor_status === 'approved' ? 'Suspend' : 'Reject'}
                    </button>
                  )}
                  {(a.role === 'instructor' || a.instructor_status != null) && a.instructor_status === 'rejected' && (
                    <button type="button" className={btnGhost} disabled={isBusy} onClick={() => setProfile(a, { instructor_status: 'approved' })}>
                      <UserCheck className="w-4 h-4" /> Re-approve
                    </button>
                  )}
                  {a.role === 'student' && (
                    <button
                      type="button"
                      className={btnGhost}
                      disabled={isBusy}
                      onClick={() =>
                        window.confirm(`Make ${a.full_name || a.email} an approved instructor? Then assign their courses.`) &&
                        run(`p-${a.id}`, () => supabase!.from('profiles').update({ instructor_status: 'approved' }).eq('id', a.id)).then(() => setFilter('instructors'))
                      }
                    >
                      <UserCheck className="w-4 h-4" /> Make instructor
                    </button>
                  )}
                  {(a.role === 'instructor' || a.instructor_status != null) && (
                    <button
                      type="button"
                      className={btnGhost}
                      disabled={isBusy}
                      onClick={() =>
                        window.confirm(`Change ${a.full_name || a.email} back to a student account? Their course assignments are removed.`) &&
                        run(`p-${a.id}`, async () => {
                          const r = await supabase!.from('course_instructors').delete().eq('instructor_id', a.id);
                          if (r.error) return r;
                          return supabase!.from('profiles').update({ role: 'student', instructor_status: null }).eq('id', a.id);
                        })
                      }
                    >
                      Make student
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
