import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Building2, CheckCircle2, ChevronDown, FileDown, FileText, Flag, FolderOpen, Video, KanbanSquare, LayoutDashboard, Lightbulb, Loader2, MessagesSquare, Pin, PinOff, Plus, Radio, Target, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import {
  AREAS, GOAL_STATUS, POINT_KIND, TASK_STATUS, activeCall, ago, fmtDay, goalProgress, isOverdue, newCallUrl, today, useOps,
  type OpsArea, type OpsData, type Point, type Task,
} from './data';
import { Avatar, Comments, Composer, Drawer, MessageList, bG, bP, field, fieldAuto, lbl, memberName } from './common';
import { Goals, TaskBoard, TaskDrawer } from './work';
import { Plans } from './plans';
import { FileBadge, Files } from './files';

// =====================================================================
// Operations Plus: the shared workspace for every estemsol admin
// (owner and secondary admins alike): overview, tasks, goals and
// timeline, shared plans, key points and team chat.
// =====================================================================

type Sub = 'overview' | 'tasks' | 'goals' | 'plans' | 'files' | 'points' | 'chat';
const SUBS: { id: Sub; label: string; icon: React.ElementType }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'tasks', label: 'Tasks', icon: KanbanSquare },
  { id: 'goals', label: 'Goals & timeline', icon: Target },
  { id: 'plans', label: 'Plans', icon: FileText },
  { id: 'files', label: 'Files', icon: FolderOpen },
  { id: 'points', label: 'Points', icon: Lightbulb },
  { id: 'chat', label: 'Team chat', icon: MessagesSquare },
];

/** when this admin last looked at the team chat (kept in this browser) */
export const CHAT_SEEN_KEY = (me: string) => `estemsol-ops-chat-seen-${me}`;
const readSeen = (me: string) => {
  try {
    return localStorage.getItem(CHAT_SEEN_KEY(me)) || '';
  } catch {
    return '';
  }
};
const writeSeen = (me: string, at: string) => {
  try {
    localStorage.setItem(CHAT_SEEN_KEY(me), at);
  } catch {
    /* private mode */
  }
};

interface Ctx { data: OpsData; me: string; isOwner: boolean; reload: () => void }

// ---------------- points: decisions, ideas, issues, announcements ----------------
const PointDrawer: React.FC<Ctx & { point: Partial<Point>; onClose: () => void }> = ({ data, me, isOwner, reload, point, onClose }) => {
  const [p, setP] = useState<Partial<Point>>({ kind: 'idea', area: 'general', body: '', ...point });
  const [err, setErr] = useState('');
  const isNew = !point.id;
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!p.title || p.title.trim().length < 2) return setErr('Give the point a short title.');
    const row = { kind: p.kind, title: p.title.trim(), body: p.body || '', area: p.area, pinned: !!p.pinned, resolved: !!p.resolved };
    const { error } = isNew ? await supabase!.from('ops_points').insert(row) : await supabase!.from('ops_points').update(row).eq('id', point.id!);
    if (error) return setErr(error.message);
    reload();
    if (isNew) onClose();
  };
  const remove = async () => {
    if (!window.confirm('Delete this point?')) return;
    const { error } = await supabase!.from('ops_points').delete().eq('id', point.id!);
    if (error) return setErr(error.message);
    reload();
    onClose();
  };
  return (
    <Drawer title={isNew ? 'New point' : POINT_KIND[point.kind!][0]} onClose={onClose}>
      <form onSubmit={save} className="space-y-3.5">
        <div>
          <span className={lbl}>Type</span>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Type">
            {(Object.keys(POINT_KIND) as Point['kind'][]).map((k) => (
              <button key={k} type="button" role="radio" aria-checked={p.kind === k} onClick={() => setP({ ...p, kind: k })} className={`px-3 py-1.5 text-[13px] font-semibold border ${p.kind === k ? 'border-[#071C41] bg-[#071C41] text-white' : 'border-slate-300 bg-white text-slate-600'}`}>
                {POINT_KIND[k][0]}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className={lbl} htmlFor="pt-title">Title</label>
          <input id="pt-title" autoFocus={isNew} className={field} value={p.title || ''} onChange={(e) => setP({ ...p, title: e.target.value })} maxLength={200} placeholder={p.kind === 'decision' ? 'e.g. Course prices stay the same until June' : p.kind === 'issue' ? 'What is the problem?' : 'Say it in one line'} />
        </div>
        <div>
          <label className={lbl} htmlFor="pt-body">Details</label>
          <textarea id="pt-body" rows={6} className={field} value={p.body || ''} onChange={(e) => setP({ ...p, body: e.target.value })} maxLength={8000} />
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <label className={lbl} htmlFor="pt-area">Area</label>
            <select id="pt-area" className={`${fieldAuto}`} value={p.area} onChange={(e) => setP({ ...p, area: e.target.value as OpsArea })}>
              {(Object.keys(AREAS) as OpsArea[]).map((a) => <option key={a} value={a}>{AREAS[a]}</option>)}
            </select>
          </div>
          <label className="flex items-center gap-2 text-[13.5px] mt-5"><input type="checkbox" checked={!!p.pinned} onChange={(e) => setP({ ...p, pinned: e.target.checked })} className="accent-[#0690CF]" /> Pin to the top</label>
          {(p.kind === 'issue' || p.kind === 'idea') && (
            <label className="flex items-center gap-2 text-[13.5px] mt-5"><input type="checkbox" checked={!!p.resolved} onChange={(e) => setP({ ...p, resolved: e.target.checked })} className="accent-[#0690CF]" /> {p.kind === 'issue' ? 'Resolved' : 'Done with'}</label>
          )}
        </div>
        {err && <p role="alert" className="text-[13px] text-rose-600">{err}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className={bP}>{isNew ? 'Add point' : 'Save'}</button>
          {!isNew && (point.created_by === me || isOwner) && <button type="button" className={`${bG} text-rose-600`} onClick={remove}><Trash2 className="w-4 h-4" /> Delete</button>}
          {!isNew && <span className="ml-auto text-[12px] text-slate-500">By {memberName(data.team, point.created_by)} · {fmtDay(point.created_at!)}</span>}
        </div>
      </form>
      {!isNew && <Comments data={data} refType="point" refId={point.id!} me={me} isOwner={isOwner} onChanged={reload} />}
    </Drawer>
  );
};

const Points: React.FC<Ctx> = (ctx) => {
  const { data, reload } = ctx;
  const [open, setOpen] = useState<Partial<Point> | null>(null);
  const [kind, setKind] = useState<Point['kind'] | ''>('');
  const [showClosed, setShowClosed] = useState(false);
  const list = data.points.filter((p) => (!kind || p.kind === kind) && (showClosed || !p.resolved));
  const pin = async (p: Point) => {
    await supabase!.from('ops_points').update({ pinned: !p.pinned }).eq('id', p.id);
    reload();
  };
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <div className="flex flex-wrap border border-slate-300" role="radiogroup" aria-label="Type">
          {([['', 'All'], ...Object.entries(POINT_KIND).map(([k, v]) => [k, `${v[0]}s`])] as [string, string][]).map(([k, l]) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k as Point['kind'] | '')} className={`px-3 py-2 text-[13px] font-semibold ${kind === k ? 'bg-[#071C41] text-white' : 'bg-white text-slate-600'}`}>
              {l} <span className="opacity-60">{k ? data.points.filter((p) => p.kind === k && (showClosed || !p.resolved)).length : ''}</span>
            </button>
          ))}
        </div>
        <label className="flex items-center gap-1.5 text-[13px] text-slate-600"><input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} className="accent-[#0690CF]" /> Show resolved</label>
        <button type="button" className={`${bP} ml-auto`} onClick={() => setOpen({ kind: kind || 'idea' })}><Plus className="w-4 h-4" /> New point</button>
      </div>
      <ul className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
        {list.map((p) => {
          const n = data.comments.filter((c) => c.ref_type === 'point' && c.ref_id === p.id).length;
          return (
            <li key={p.id} className={`bg-white border ${p.pinned ? 'border-[#0690CF]' : 'border-slate-200'} flex flex-col`}>
              <button type="button" onClick={() => setOpen(p)} className="text-left p-4 flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <span className={`px-2 py-0.5 text-[11px] font-bold ${POINT_KIND[p.kind][1]}`}>{POINT_KIND[p.kind][0]}</span>
                  {p.area !== 'general' && <span className="text-[11.5px] text-slate-500">{AREAS[p.area]}</span>}
                  {p.resolved && <span className="text-[11.5px] text-emerald-700 font-semibold inline-flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" />{p.kind === 'issue' ? 'Resolved' : 'Done'}</span>}
                </div>
                <p className={`font-semibold text-[14.5px] leading-snug ${p.resolved ? 'text-slate-400 line-through' : 'text-[#0B1220]'}`}>{p.title}</p>
                {p.body && <p className="mt-1.5 text-[13px] text-slate-600 line-clamp-3 whitespace-pre-line">{p.body}</p>}
              </button>
              <div className="flex items-center gap-2 px-4 py-2 border-t border-slate-100 text-[12px] text-slate-500">
                <Avatar team={data.team} id={p.created_by} size={20} />
                <span>{memberName(data.team, p.created_by)} · {ago(p.created_at)}</span>
                {n > 0 && <span>· 💬 {n}</span>}
                <button type="button" onClick={() => pin(p)} className="ml-auto p-1 hover:text-[#0690CF]" aria-label={p.pinned ? 'Unpin' : 'Pin'} title={p.pinned ? 'Unpin' : 'Pin'}>
                  {p.pinned ? <PinOff className="w-4 h-4" /> : <Pin className="w-4 h-4" />}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {list.length === 0 && <p className="py-12 text-center text-[14px] text-slate-500">No points here yet. Record a decision, share an idea, raise an issue or post an announcement for the team.</p>}
      {open && <PointDrawer {...ctx} point={open} onClose={() => setOpen(null)} />}
    </div>
  );
};

// ---------------- team chat ----------------
const Chat: React.FC<Ctx & { full?: boolean }> = ({ data, me, isOwner, reload, full = true }) => {
  const end = React.useRef<HTMLDivElement>(null);
  const last = data.chat[data.chat.length - 1]?.id;
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [last]);
  return (
    <div className={`bg-white border border-slate-200 flex flex-col ${full ? 'h-[calc(100vh-260px)] min-h-[420px]' : 'h-[420px]'}`}>
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-slate-200">
        <MessagesSquare className="w-4 h-4 text-[#0690CF]" />
        <h3 className="text-[14px] font-bold text-[#0B1220]">Team chat</h3>
        <div className="ml-auto flex -space-x-1">{data.team.map((m) => <Avatar key={m.id} team={data.team} id={m.id} size={22} />)}</div>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {data.chat.length === 0 ? (
          <p className="text-center text-[13.5px] text-slate-400 py-10">No messages yet. Say hello to the team.</p>
        ) : (
          <MessageList msgs={data.chat} team={data.team} me={me} isOwner={isOwner} onChanged={reload} />
        )}
        <div ref={end} />
      </div>
      <div className="border-t border-slate-200 p-3">
        <Composer placeholder="Message all admins (Enter to send, Shift+Enter for a new line)" onSent={reload} />
      </div>
    </div>
  );
};

// ---------------- overview ----------------
const VERB: Record<string, string> = { created: 'added', edited: 'edited', deleted: 'deleted', assigned: 'reassigned', resolved: 'resolved', version: 'uploaded a new version of' };
/** "moved the task X to Review", "completed the task X", "added the goal X" */
const describe = (v: string, ref: string): { verb: string; to?: string } => {
  if (!v.startsWith('status:')) return { verb: VERB[v] || v };
  const st = v.slice(7);
  if (st === 'done') return { verb: 'completed' };
  const label = ref === 'goal' ? GOAL_STATUS[st as keyof typeof GOAL_STATUS]?.[0] : TASK_STATUS[st as keyof typeof TASK_STATUS];
  return { verb: ref === 'goal' ? 'set' : 'moved', to: label || st };
};
const REF: Record<string, string> = { task: 'task', goal: 'goal', doc: 'plan', point: 'point', file: 'file' };

const Overview: React.FC<Ctx & { go: (s: Sub, id?: string) => void }> = (ctx) => {
  const { data, me, go } = ctx;
  const [task, setTask] = useState<Partial<Task> | null>(null);
  const mine = data.tasks.filter((t) => t.assignee === me && t.status !== 'done').sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999'));
  const overdue = data.tasks.filter(isOverdue);
  const weekAhead = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
  const dueSoon = data.tasks.filter((t) => t.status !== 'done' && t.due_date && t.due_date >= today() && t.due_date <= weekAhead);
  const activeGoals = data.goals.filter((g) => g.status !== 'done' && g.status !== 'dropped');
  const pinned = data.points.filter((p) => p.pinned && !p.resolved).slice(0, 4);
  const openIssues = data.points.filter((p) => p.kind === 'issue' && !p.resolved).length;
  const stat = (label: string, value: number, s: Sub, tone = 'text-[#0B1220]') => (
    <button type="button" onClick={() => go(s)} className="bg-white border border-slate-200 hover:border-[#0690CF] p-4 text-left">
      <span className={`block text-[26px] font-bold leading-none ${tone}`}>{value}</span>
      <span className="block mt-1.5 text-[12.5px] text-slate-500">{label}</span>
    </button>
  );
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {stat('My open tasks', mine.length, 'tasks')}
        {stat('Overdue tasks', overdue.length, 'tasks', overdue.length ? 'text-rose-600' : undefined)}
        {stat('Due in the next 7 days', dueSoon.length, 'tasks')}
        {stat('Active goals', activeGoals.length, 'goals')}
        {stat('Open issues', openIssues, 'points', openIssues ? 'text-amber-700' : undefined)}
      </div>

      <div className="grid xl:grid-cols-[1.3fr_1fr] gap-5">
        <div className="space-y-5 min-w-0">
          <section className="bg-white border border-slate-200">
            <h3 className="flex items-center justify-between px-4 py-3 border-b border-slate-200 text-[14px] font-bold text-[#0B1220]">
              My tasks
              <button type="button" className="text-[12.5px] font-semibold text-[#0577AD] hover:underline" onClick={() => setTask({ assignee: me })}>+ Add</button>
            </h3>
            <ul className="divide-y divide-slate-100">
              {mine.slice(0, 8).map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => setTask(t)} className="w-full text-left flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50">
                    <span className={`w-2 h-2 shrink-0 ${t.status === 'todo' ? 'bg-slate-300' : 'bg-sky-500'}`} aria-hidden="true" />
                    <span className="flex-1 text-[13.5px] text-[#0B1220] truncate">{t.title}</span>
                    <span className="text-[12px] text-slate-500 shrink-0">{TASK_STATUS[t.status]}</span>
                    {t.due_date && <span className={`text-[12px] shrink-0 ${isOverdue(t) ? 'text-rose-600 font-semibold' : 'text-slate-500'}`}>{fmtDay(t.due_date)}</span>}
                  </button>
                </li>
              ))}
              {mine.length === 0 && <li className="px-4 py-5 text-[13.5px] text-slate-400">Nothing assigned to you. Pick something from the board.</li>}
            </ul>
          </section>

          {overdue.length > 0 && (
            <section className="bg-rose-50/60 border border-rose-200">
              <h3 className="flex items-center gap-2 px-4 py-3 border-b border-rose-200 text-[14px] font-bold text-rose-800"><AlertTriangle className="w-4 h-4" /> Late</h3>
              <ul className="divide-y divide-rose-100">
                {overdue.slice(0, 6).map((t) => (
                  <li key={t.id}>
                    <button type="button" onClick={() => setTask(t)} className="w-full text-left flex items-center gap-3 px-4 py-2.5 hover:bg-rose-50">
                      <span className="flex-1 text-[13.5px] truncate">{t.title}</span>
                      <Avatar team={data.team} id={t.assignee} size={20} />
                      <span className="text-[12px] text-rose-700 font-semibold">{fmtDay(t.due_date)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="bg-white border border-slate-200">
            <h3 className="flex items-center justify-between px-4 py-3 border-b border-slate-200 text-[14px] font-bold text-[#0B1220]">
              Goals
              <button type="button" className="text-[12.5px] font-semibold text-[#0577AD] hover:underline" onClick={() => go('goals')}>Timeline</button>
            </h3>
            <ul className="divide-y divide-slate-100">
              {activeGoals.slice(0, 6).map((g) => {
                const pct = goalProgress(g, data.tasks);
                return (
                  <li key={g.id} className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Flag className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="flex-1 text-[13.5px] font-semibold truncate">{g.title}</span>
                      <span className={`px-1.5 py-0.5 text-[11px] font-bold ${GOAL_STATUS[g.status][1]}`}>{GOAL_STATUS[g.status][0]}</span>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-slate-100"><div className="h-1.5 bg-[#0690CF]" style={{ width: `${pct}%` }} /></div>
                      <span className="text-[12px] text-slate-500 w-24 text-right">{pct}%{g.target_date ? ` · ${fmtDay(g.target_date).replace(/ \d{4}$/, '')}` : ''}</span>
                    </div>
                  </li>
                );
              })}
              {activeGoals.length === 0 && <li className="px-4 py-5 text-[13.5px] text-slate-400">No goals yet. Set the team's first goal.</li>}
            </ul>
          </section>

          {pinned.length > 0 && (
            <section className="bg-white border border-slate-200">
              <h3 className="px-4 py-3 border-b border-slate-200 text-[14px] font-bold text-[#0B1220]">Pinned points</h3>
              <ul className="divide-y divide-slate-100">
                {pinned.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => go('points')} className="w-full text-left flex items-center gap-2 px-4 py-2.5 hover:bg-slate-50">
                      <span className={`px-1.5 py-0.5 text-[11px] font-bold ${POINT_KIND[p.kind][1]}`}>{POINT_KIND[p.kind][0]}</span>
                      <span className="text-[13.5px] truncate">{p.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="space-y-5 min-w-0">
          <Chat {...ctx} full={false} />
          {data.files.length > 0 && (
            <section className="bg-white border border-slate-200">
              <h3 className="flex items-center justify-between px-4 py-3 border-b border-slate-200 text-[14px] font-bold text-[#0B1220]">
                Recent files
                <button type="button" className="text-[12.5px] font-semibold text-[#0577AD] hover:underline" onClick={() => go('files')}>All files</button>
              </h3>
              <ul className="divide-y divide-slate-100">
                {[...data.files].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 5).map((f) => (
                  <li key={f.id}>
                    <button type="button" onClick={() => go('files', f.id)} className="w-full text-left flex items-center gap-2.5 px-4 py-2 hover:bg-slate-50">
                      <FileBadge f={f} size={28} />
                      <span className="flex-1 min-w-0 text-[13.5px] truncate">{f.title}</span>
                      <span className="text-[11.5px] text-slate-500 shrink-0">{ago(f.updated_at)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="bg-white border border-slate-200">
            <h3 className="px-4 py-3 border-b border-slate-200 text-[14px] font-bold text-[#0B1220]">Recent activity</h3>
            <ul className="divide-y divide-slate-100 max-h-[360px] overflow-y-auto">
              {data.activity.slice(0, 30).map((a) => { const act = describe(a.verb, a.ref_type); return (
                <li key={a.id} className="flex items-start gap-2.5 px-4 py-2.5">
                  <Avatar team={data.team} id={a.actor_id} size={22} />
                  <p className="flex-1 text-[13px] text-slate-700 leading-snug">
                    <strong className="font-semibold">{memberName(data.team, a.actor_id)}</strong> {act.verb} {REF[a.ref_type] ? `the ${REF[a.ref_type]}` : ''}{' '}
                    {(a.ref_type === 'doc' || (a.ref_type === 'file' && data.files.some((f) => f.id === a.ref_id))) && a.verb !== 'deleted' && a.ref_id ? (
                      <button type="button" className="font-semibold text-[#0577AD] hover:underline" onClick={() => go(a.ref_type === 'doc' ? 'plans' : 'files', a.ref_id!)}>{a.title}</button>
                    ) : (
                      <span className="font-semibold">{a.title}</span>
                    )}
                    {act.to && <> to <strong className="font-semibold">{act.to}</strong></>}
                    <span className="block text-[11.5px] text-slate-400">{ago(a.created_at)}</span>
                  </p>
                </li>
              ); })}
              {data.activity.length === 0 && <li className="px-4 py-5 text-[13.5px] text-slate-400">Changes by any admin show up here.</li>}
            </ul>
          </section>
        </div>
      </div>
      {task && <TaskDrawer {...ctx} task={task} onClose={() => setTask(null)} />}
    </div>
  );
};

// ---------------- branded PDFs ----------------
const PdfMenu: React.FC = () => {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !(e.target as HTMLElement).closest('[data-pdf-menu]')) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);
  const item = 'flex items-start gap-2.5 px-3.5 py-2.5 hover:bg-slate-50 text-left';
  return (
    <div className="relative" data-pdf-menu>
      <button type="button" className={bG} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <FileDown className="w-4 h-4" /> Download PDF <ChevronDown className="w-3.5 h-3.5" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full mt-1 z-30 w-72 bg-white border border-slate-200 shadow-lg">
          <a role="menuitem" href="ops-report.html" target="_blank" rel="noopener noreferrer" className={item} onClick={() => setOpen(false)}>
            <FileText className="w-4 h-4 mt-0.5 text-[#0690CF] shrink-0" />
            <span><span className="block text-[13.5px] font-semibold text-[#0B1220]">Operations Plus report</span><span className="block text-[12px] text-slate-500">Goals, timeline, tasks, plans, points and files, branded</span></span>
          </a>
          <a role="menuitem" href="company-profile.html" target="_blank" rel="noopener noreferrer" className={`${item} border-t border-slate-100`} onClick={() => setOpen(false)}>
            <Building2 className="w-4 h-4 mt-0.5 text-[#0690CF] shrink-0" />
            <span><span className="block text-[13.5px] font-semibold text-[#0B1220]">Company profile</span><span className="block text-[12px] text-slate-500">Made from the website's content: about, divisions, services, work, team, contact</span></span>
          </a>
        </div>
      )}
    </div>
  );
};

// ---------------- the panel ----------------
export const OpsPlusPanel: React.FC<{ me: string; isOwner: boolean; onUnread?: (n: number) => void }> = ({ me, isOwner, onUnread }) => {
  const { data, loading, error, live, reload } = useOps(true);
  const [sub, setSub] = useState<Sub>(() => {
    const s = new URLSearchParams(window.location.hash.split('?')[1] || '').get('view') as Sub | null;
    return s && SUBS.some((x) => x.id === s) ? s : 'overview';
  });
  const [openPlan, setOpenPlan] = useState<string | null>(null);
  const [openFile, setOpenFile] = useState<string | null>(null);
  const [callErr, setCallErr] = useState('');
  const [seen, setSeen] = useState(() => readSeen(me));

  // reading the chat (its own tab, or the overview) marks it read
  const newest = data.chat[data.chat.length - 1]?.created_at || '';
  useEffect(() => {
    if ((sub === 'chat' || sub === 'overview') && newest && newest > seen) {
      writeSeen(me, newest);
      setSeen(newest);
    }
  }, [sub, newest, seen, me]);
  const unread = useMemo(() => data.chat.filter((m) => m.created_at > seen && m.author_id !== me).length, [data.chat, seen, me]);
  useEffect(() => onUnread?.(unread), [unread, onUnread]);

  const go = (s: Sub, id?: string) => {
    setSub(s);
    if (s === 'plans' && id) setOpenPlan(id);
    if (s === 'files') setOpenFile(id || null);
  };
  // team call: open the estemsol room on Bringether in a new tab and post the link in team chat
  const call = activeCall(data.chat);
  const startCall = async () => {
    setCallErr('');
    const url = newCallUrl();
    window.open(url, '_blank', 'noopener'); // before any await, so pop-up blockers allow it
    const { error } = await supabase!.from('ops_messages').insert({ body: `📹 I started a team call. Join here: ${url}`, ref_type: '', ref_id: null });
    if (error) setCallErr(`The call opened, but the link could not be posted in team chat: ${error.message}`);
    reload();
  };
  const ctx = { data, me, isOwner, reload };
  const meName = data.team.find((m) => m.id === me)?.name;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-3">
        <p className="flex-1 min-w-[260px] text-[13.5px] text-slate-500">Shared by all admins, owner and secondary admins alike{meName ? `. Signed in as ${meName}` : ''}.</p>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
          <div className="flex -space-x-1.5" aria-label="Admin team">
            {data.team.map((m) => (
              <span key={m.id} title={`${m.name} (${m.role === 'owner' ? 'Owner' : 'Admin'})`}><Avatar team={data.team} id={m.id} size={30} /></span>
            ))}
          </div>
          <span className={`inline-flex items-center gap-1 text-[12px] font-semibold ${live ? 'text-emerald-700' : 'text-slate-500'}`} title={live ? 'Changes by other admins appear instantly' : 'Refreshing every 15 seconds'}>
            <Radio className="w-3.5 h-3.5" /> {live ? 'Live' : 'Auto refresh'}
          </span>
          {!error && !loading && <PdfMenu />}
          {!error && !loading && (
            <button type="button" className={bP} onClick={startCall} title="Opens the estemsol call room on Bringether in a new tab and posts the link in team chat">
              <Video className="w-4 h-4" /> Start team call
            </button>
          )}
        </div>
      </div>
      {call && (
        <div className="mb-3 flex flex-wrap items-center gap-3 border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-[13.5px] text-emerald-900" role="status">
          <Video className="w-4 h-4 shrink-0" />
          <span className="flex-1 min-w-[200px]"><strong>{call.by === me ? 'You' : memberName(data.team, call.by)}</strong> started a team call {ago(call.at)}.</span>
          <a href={call.url} target="_blank" rel="noopener noreferrer" className={`${bP} py-1.5`}>Join the call</a>
        </div>
      )}
      {callErr && <p role="alert" className="mb-3 text-[13px] text-rose-600">{callErr}</p>}

      <nav className="flex overflow-x-auto border-b border-slate-200 mb-5 -mx-1" aria-label="Operations Plus sections">
        {SUBS.map((s) => {
          const n = s.id === 'chat' ? unread : s.id === 'tasks' ? data.tasks.filter((t) => t.assignee === me && t.status !== 'done').length : 0;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setSub(s.id)}
              aria-current={sub === s.id ? 'page' : undefined}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 text-[13.5px] font-semibold border-b-2 -mb-px ${sub === s.id ? 'border-[#0690CF] text-[#071C41]' : 'border-transparent text-slate-500 hover:text-[#071C41]'}`}
            >
              <s.icon className="w-4 h-4" />
              {s.label}
              {n > 0 && <span className={`min-w-[18px] px-1 text-[11px] leading-[18px] text-center font-bold ${s.id === 'chat' ? 'bg-rose-500 text-white' : 'bg-slate-200 text-slate-700'}`}>{n}</span>}
            </button>
          );
        })}
      </nav>

      {error ? (
        <div role="alert" className="border border-amber-300 bg-amber-50 p-4 text-[14px] text-amber-900">{error}</div>
      ) : loading ? (
        <div className="py-20 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-[#0690CF]" /></div>
      ) : (
        <>
          {sub === 'overview' && <Overview {...ctx} go={go} />}
          {sub === 'tasks' && <TaskBoard {...ctx} />}
          {sub === 'goals' && <Goals {...ctx} />}
          {sub === 'plans' && <Plans {...ctx} openId={openPlan} />}
          {sub === 'files' && <Files {...ctx} openId={openFile} />}
          {sub === 'points' && <Points {...ctx} />}
          {sub === 'chat' && <Chat {...ctx} />}
        </>
      )}
    </div>
  );
};

