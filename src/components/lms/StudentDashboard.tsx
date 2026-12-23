import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  CalendarClock,
  CheckCircle2,
  Clock,
  History,
  Megaphone,
  MessageSquareText,
  PlayCircle,
  RotateCcw,
  Video,
  XCircle,
} from 'lucide-react';
import { certificateUrl } from '../../lib/courses';
import { courseUrl, Dashboard, fmtWhen, KIND_LABEL, lmsError, loadDashboard, PROVIDER_LABEL, timeAgo } from '../../lib/lms';

// =====================================================================
// The student's learning dashboard (top of learn.html). Everything is
// read from the database in one call (lms_dashboard); progress counts
// required steps actually completed, not pages visited.
// =====================================================================

const Card: React.FC<{ title: string; icon: React.ElementType; children: React.ReactNode; tone?: string }> = ({ title, icon: Icon, children, tone = 'text-[#0690CF] bg-[#EBF4FF]' }) => (
  <section className="rounded-2xl border border-[#DCE6F2] bg-white p-5">
    <h3 className="flex items-center gap-2 font-display font-semibold text-[15.5px] text-[#071C41]">
      <span className={`w-7 h-7 rounded-lg flex items-center justify-center ${tone}`}>
        <Icon className="w-4 h-4" />
      </span>
      {title}
    </h3>
    <div className="mt-3">{children}</div>
  </section>
);

const Row: React.FC<{ href: string; title: string; sub: string; right?: React.ReactNode }> = ({ href, title, sub, right }) => (
  <a href={href} className="flex items-center gap-3 py-2.5 border-t border-[#EEF3F9] first:border-0 first:pt-0 group">
    <span className="min-w-0 flex-1">
      <span className="block text-[14px] font-medium text-[#071C41] truncate group-hover:text-[#0690CF]">{title}</span>
      <span className="block text-[12.5px] text-slate-500 truncate">{sub}</span>
    </span>
    {right}
  </a>
);

export const StudentDashboard: React.FC = () => {
  const [d, setD] = useState<Dashboard | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    loadDashboard().then(setD).catch((e) => setError(lmsError(e, '')));
  }, []);
  if (error || !d) return null; // the course rooms below still work
  const open = d.courses.filter((c) => c.open);
  if (!d.courses.length) return null;

  const dueLabel = (iso: string) => {
    const ms = new Date(iso).getTime() - Date.now();
    if (ms < 0) return <span className="text-[12.5px] font-semibold text-rose-600 shrink-0">Overdue</span>;
    const days = Math.floor(ms / 86400000);
    return <span className={`text-[12.5px] font-semibold shrink-0 ${days < 2 ? 'text-amber-700' : 'text-slate-500'}`}>{days < 1 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`}</span>;
  };
  const nothingElse =
    !d.live.length && !d.deadlines.length && !d.pending.length && !d.to_review.length && !d.results.length && !d.feedback.length;

  return (
    <div className="mt-8 space-y-6">
      {/* continue learning */}
      <div>
        <h3 className="font-display font-bold text-[19px] text-[#071C41]">Continue learning</h3>
        {open.length === 0 ? (
          <p className="mt-2 text-[14px] text-slate-600">Your online lessons open here once your instructor publishes them.</p>
        ) : (
          <div className="mt-3 grid sm:grid-cols-2 gap-4">
            {open.map((c) => {
              const pct = c.total ? Math.round((c.done / c.total) * 100) : 0;
              const done = c.total > 0 && c.done === c.total;
              return (
                <article key={c.course_id} className="rounded-2xl bg-[#071C41] text-white p-5 flex flex-col">
                  <p className="text-[12.5px] text-white/60">{c.category}</p>
                  <h4 className="mt-0.5 font-display font-semibold text-[16.5px] leading-snug">{c.title}</h4>
                  <div className="mt-4 flex items-center gap-3">
                    <div className="flex-1 h-2 rounded-full bg-white/15 overflow-hidden">
                      <div className="h-full bg-[#5CD6FF] rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-[13px] font-semibold">{pct}%</span>
                  </div>
                  <p className="mt-2 text-[12.5px] text-white/70">
                    {done ? 'All required steps done' : c.next ? `Next: ${c.next.title.startsWith(KIND_LABEL[c.next.kind]) ? '' : `${KIND_LABEL[c.next.kind]} · `}${c.next.title}` : `${c.done} of ${c.total} steps done`}
                  </p>
                  <a href={courseUrl(c.course_id, c.next?.id)} className="mt-4 self-start inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#071C41] text-[14px] font-semibold hover:bg-[#EBF4FF]">
                    <PlayCircle className="w-4 h-4 text-[#0690CF]" />
                    {done ? 'Open course' : c.done ? 'Continue' : 'Start'}
                  </a>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {open.length > 0 && (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-5 min-w-0">
            {d.live.length > 0 && (
              <Card title="Upcoming live classes" icon={Video} tone="text-violet-600 bg-violet-50">
                {d.live.map((l) => (
                  <Row
                    key={l.item_id}
                    href={courseUrl(l.course_id, l.item_id)}
                    title={l.title}
                    sub={`${fmtWhen(l.starts_at)} · ${PROVIDER_LABEL[l.provider] || 'Online'} · ${l.course_title}`}
                    right={
                      l.cancelled ? (
                        <span className="text-[12.5px] font-semibold text-rose-600">Cancelled</span>
                      ) : l.join.open ? (
                        <span className="px-3 py-1.5 rounded-lg bg-violet-600 text-white text-[12.5px] font-semibold">Join now</span>
                      ) : (
                        <ArrowRight className="w-4 h-4 text-slate-300" />
                      )
                    }
                  />
                ))}
              </Card>
            )}
            {(d.deadlines.length > 0 || d.pending.length > 0) && (
              <Card title="Assignments" icon={CalendarClock} tone="text-amber-700 bg-amber-50">
                {d.deadlines.map((x) => (
                  <Row
                    key={x.item_id}
                    href={courseUrl(x.course_id, x.item_id)}
                    title={x.title}
                    sub={`Due ${fmtWhen(x.due_at)} · ${x.course_title}${x.status === 'revision' ? ' · revision requested' : ''}${!x.unlocked ? ' · opens after earlier steps' : ''}`}
                    right={dueLabel(x.due_at)}
                  />
                ))}
                {d.pending.map((x) => (
                  <Row
                    key={`p-${x.item_id}`}
                    href={courseUrl(x.course_id, x.item_id)}
                    title={x.title}
                    sub={`Submitted ${timeAgo(x.submitted_at)} · ${x.course_title}`}
                    right={<span className="inline-flex items-center gap-1 text-[12.5px] text-[#0690CF] shrink-0"><Clock className="w-3.5 h-3.5" /> Waiting for marking</span>}
                  />
                ))}
              </Card>
            )}
            {d.to_review.length > 0 && (
              <Card title="Review and try again" icon={RotateCcw} tone="text-rose-600 bg-rose-50">
                {d.to_review.map((x) => (
                  <Row
                    key={x.item_id}
                    href={courseUrl(x.course_id, x.item_id)}
                    title={x.title}
                    sub={`Best ${x.best ?? 0}%, you need ${x.pass_mark}% · ${x.course_title}`}
                    right={<span className="text-[12.5px] font-semibold text-[#0690CF] shrink-0">Retry</span>}
                  />
                ))}
              </Card>
            )}
            {d.results.length > 0 && (
              <Card title="Quiz results" icon={CheckCircle2} tone="text-emerald-600 bg-emerald-50">
                {d.results.map((x, i) => (
                  <Row
                    key={`${x.item_id}-${i}`}
                    href={courseUrl(x.course_id, x.item_id)}
                    title={x.title}
                    sub={`${timeAgo(x.at)} · ${x.course_title}`}
                    right={
                      x.status === 'needs_grading' ? (
                        <span className="text-[12.5px] text-amber-700 shrink-0">Being marked</span>
                      ) : x.passed ? (
                        <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-emerald-600 shrink-0"><CheckCircle2 className="w-4 h-4" />{x.percent}%</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-rose-600 shrink-0"><XCircle className="w-4 h-4" />{x.percent ?? 0}%</span>
                      )
                    }
                  />
                ))}
              </Card>
            )}
            {d.feedback.length > 0 && (
              <Card title="Feedback from your instructor" icon={MessageSquareText}>
                {d.feedback.map((x, i) => (
                  <a key={`${x.item_id}-${i}`} href={courseUrl(x.course_id, x.item_id)} className="block py-3 border-t border-[#EEF3F9] first:border-0 first:pt-0 group">
                    <span className="flex items-center gap-2">
                      <span className="flex-1 min-w-0 text-[14px] font-medium text-[#071C41] truncate group-hover:text-[#0690CF]">{x.title}</span>
                      <span className={`text-[12.5px] font-semibold shrink-0 ${x.status === 'approved' ? 'text-emerald-600' : x.status === 'revision' ? 'text-amber-700' : 'text-[#071C41]'}`}>
                        {x.status === 'revision' ? 'Revise' : x.score != null ? `${x.score}/${x.max ?? 100}` : x.status === 'approved' ? 'Approved' : 'Marked'}
                      </span>
                    </span>
                    {x.feedback && <span className="block mt-1 text-[13px] text-slate-600 line-clamp-2">“{x.feedback}”</span>}
                  </a>
                ))}
              </Card>
            )}
            {nothingElse && <p className="rounded-2xl bg-emerald-50 border border-emerald-100 p-5 text-[14.5px] text-emerald-800">You are all caught up: no deadlines, classes or results waiting.</p>}
          </div>

          <div className="lg:col-span-5 space-y-5 min-w-0">
            {d.announcements.length > 0 && (
              <Card title="Announcements" icon={Megaphone} tone="text-amber-700 bg-amber-50">
                {d.announcements.map((a) => (
                  <Row key={a.id} href={`${courseUrl(a.course_id)}#announcements`} title={a.title} sub={`${a.author_name} · ${timeAgo(a.created_at)} · ${a.course_title}`} />
                ))}
              </Card>
            )}
            {d.certificates.length > 0 && (
              <Card title="Certificates" icon={Award} tone="text-emerald-600 bg-emerald-50">
                {d.certificates.map((c) => (
                  <Row key={c.certificate_no} href={certificateUrl(c.certificate_no)} title={c.course_title} sub={`No. ${c.certificate_no}`} right={<span className="text-[12.5px] font-semibold text-[#0690CF] shrink-0">View</span>} />
                ))}
              </Card>
            )}
            {d.history.length > 0 && (
              <Card title="Recent activity" icon={History} tone="text-slate-600 bg-slate-100">
                <ul className="space-y-2">
                  {d.history.map((h, i) => (
                    <li key={i} className="flex gap-2 text-[13px]">
                      <span className="text-slate-400 w-16 shrink-0">{timeAgo(h.at)}</span>
                      <a href={courseUrl(h.course_id, h.item_id)} className="min-w-0 text-[#1F2E4A] hover:text-[#0690CF]">
                        <span className="font-medium">{h.what}</span> {h.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
