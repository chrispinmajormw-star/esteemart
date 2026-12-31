import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Flag, Plus, Search, Target, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import {
  AREAS, GOAL_STATUS, PRIORITY, QUARTERS, TASK_STATUS, fmtDay, goalProgress, goalYears, isOverdue, quarterLabel, quarterOf, today, yearPos,
  type Goal, type OpsArea, type OpsData, type Task, type TaskStatus,
} from './data';
import { Avatar, Comments, Drawer, bG, bP, field, fieldAuto, lbl, memberName } from './common';

// =====================================================================
// Tasks (a board you drag cards across) and Goals (with a timeline).
// =====================================================================

interface Ctx { data: OpsData; me: string; isOwner: boolean; reload: () => void }

// ---------------- task editor ----------------
export const TaskDrawer: React.FC<Ctx & { task: Partial<Task> & { id?: string }; onClose: () => void }> = ({ data, me, isOwner, reload, task, onClose }) => {
  const [t, setT] = useState<Partial<Task>>({ status: 'todo', priority: 'normal', area: 'general', notes: '', ...task });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const isNew = !task.id;
  const set = <K extends keyof Task>(k: K, v: Task[K]) => setT((x) => ({ ...x, [k]: v }));
  const save = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!t.title || t.title.trim().length < 2) return setErr('Give the task a short title.');
    setBusy(true);
    setErr('');
    const row = { title: t.title.trim(), notes: t.notes || '', status: t.status, priority: t.priority, area: t.area, assignee: t.assignee || null, due_date: t.due_date || null, goal_id: t.goal_id || null };
    const { error } = isNew ? await supabase!.from('ops_tasks').insert(row) : await supabase!.from('ops_tasks').update(row).eq('id', task.id!);
    setBusy(false);
    if (error) return setErr(error.message);
    reload();
    if (isNew) onClose();
  };
  const remove = async () => {
    if (!window.confirm('Delete this task?')) return;
    const { error } = await supabase!.from('ops_tasks').delete().eq('id', task.id!);
    if (error) return setErr(error.message);
    reload();
    onClose();
  };
  const canDelete = !isNew && (task.created_by === me || isOwner);
  return (
    <Drawer title={isNew ? 'New task' : 'Task'} onClose={onClose}>
      <form onSubmit={save} className="space-y-3.5">
        <div>
          <label className={lbl} htmlFor="tk-title">Task</label>
          <input id="tk-title" autoFocus={isNew} className={field} value={t.title || ''} onChange={(e) => set('title', e.target.value)} maxLength={200} placeholder="What needs doing?" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={lbl} htmlFor="tk-status">Status</label>
            <select id="tk-status" className={field} value={t.status} onChange={(e) => set('status', e.target.value as TaskStatus)}>
              {(Object.keys(TASK_STATUS) as TaskStatus[]).map((s) => <option key={s} value={s}>{TASK_STATUS[s]}</option>)}
            </select>
          </div>
          <div>
            <label className={lbl} htmlFor="tk-who">Assigned to</label>
            <select id="tk-who" className={field} value={t.assignee || ''} onChange={(e) => set('assignee', e.target.value || null)}>
              <option value="">Nobody yet</option>
              {data.team.map((m) => <option key={m.id} value={m.id}>{m.name}{m.id === me ? ' (me)' : ''}</option>)}
            </select>
          </div>
          <div>
            <label className={lbl} htmlFor="tk-due">Due date</label>
            <input id="tk-due" type="date" className={field} value={t.due_date || ''} onChange={(e) => set('due_date', e.target.value || null)} />
          </div>
          <div>
            <label className={lbl} htmlFor="tk-pri">Priority</label>
            <select id="tk-pri" className={field} value={t.priority} onChange={(e) => set('priority', e.target.value as Task['priority'])}>
              {(Object.keys(PRIORITY) as Task['priority'][]).map((p) => <option key={p} value={p}>{PRIORITY[p][0]}</option>)}
            </select>
          </div>
          <div>
            <label className={lbl} htmlFor="tk-area">Area</label>
            <select id="tk-area" className={field} value={t.area} onChange={(e) => set('area', e.target.value as OpsArea)}>
              {(Object.keys(AREAS) as OpsArea[]).map((a) => <option key={a} value={a}>{AREAS[a]}</option>)}
            </select>
          </div>
          <div>
            <label className={lbl} htmlFor="tk-goal">Goal</label>
            <select id="tk-goal" className={field} value={t.goal_id || ''} onChange={(e) => set('goal_id', e.target.value || null)}>
              <option value="">No goal</option>
              {data.goals.filter((g) => g.status !== 'dropped').map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className={lbl} htmlFor="tk-notes">Notes</label>
          <textarea id="tk-notes" rows={5} className={field} value={t.notes || ''} onChange={(e) => set('notes', e.target.value)} maxLength={6000} placeholder="Details, links, steps…" />
        </div>
        {err && <p role="alert" className="text-[13px] text-rose-600">{err}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className={bP} disabled={busy}>{isNew ? 'Add task' : 'Save'}</button>
          {canDelete && <button type="button" className={`${bG} text-rose-600`} onClick={remove}><Trash2 className="w-4 h-4" /> Delete</button>}
          {!isNew && task.created_by && <span className="text-[12px] text-slate-500 ml-auto">Added by {memberName(data.team, task.created_by)}{task.completed_at ? ` · done ${fmtDay(task.completed_at)}` : ''}</span>}
        </div>
      </form>
      {!isNew && <Comments data={data} refType="task" refId={task.id!} me={me} isOwner={isOwner} onChanged={reload} />}
    </Drawer>
  );
};

// ---------------- task board ----------------
const COLS: TaskStatus[] = ['todo', 'doing', 'review', 'done'];

export const TaskBoard: React.FC<Ctx> = (ctx) => {
  const { data, me, reload } = ctx;
  const [open, setOpen] = useState<Partial<Task> | null>(null);
  const [q, setQ] = useState('');
  const [who, setWho] = useState<'all' | 'mine' | 'none'>('all');
  const [area, setArea] = useState<OpsArea | ''>('');
  const [goal, setGoal] = useState('');
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<TaskStatus | null>(null);
  const [quick, setQuick] = useState('');

  const shown = data.tasks.filter(
    (t) =>
      (!q || `${t.title} ${t.notes}`.toLowerCase().includes(q.toLowerCase())) &&
      (who === 'all' || (who === 'mine' ? t.assignee === me : !t.assignee)) &&
      (!area || t.area === area) &&
      (!goal || t.goal_id === goal)
  );
  const move = async (id: string, status: TaskStatus) => {
    const t = data.tasks.find((x) => x.id === id);
    if (!t || t.status === status) return;
    await supabase!.from('ops_tasks').update({ status, position: Date.now() / 1000 }).eq('id', id);
    reload();
  };
  const addQuick = async (e: React.FormEvent) => {
    e.preventDefault();
    if (quick.trim().length < 2) return;
    await supabase!.from('ops_tasks').insert({ title: quick.trim(), assignee: who === 'mine' ? me : null, area: area || 'general', goal_id: goal || null });
    setQuick('');
    reload();
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} className={`${field} pl-8`} placeholder="Search tasks" aria-label="Search tasks" />
        </div>
        <div className="flex border border-slate-300" role="radiogroup" aria-label="Whose tasks">
          {([['all', 'Everyone'], ['mine', 'Mine'], ['none', 'Not assigned']] as const).map(([k, l]) => (
            <button key={k} type="button" role="radio" aria-checked={who === k} onClick={() => setWho(k)} className={`px-3 py-2 text-[13px] font-semibold ${who === k ? 'bg-[#071C41] text-white' : 'bg-white text-slate-600'}`}>{l}</button>
          ))}
        </div>
        <select value={area} onChange={(e) => setArea(e.target.value as OpsArea | '')} className={`${fieldAuto}`} aria-label="Area">
          <option value="">All areas</option>
          {(Object.keys(AREAS) as OpsArea[]).map((a) => <option key={a} value={a}>{AREAS[a]}</option>)}
        </select>
        <select value={goal} onChange={(e) => setGoal(e.target.value)} className={`${fieldAuto} max-w-[220px]`} aria-label="Goal">
          <option value="">All goals</option>
          {data.goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
        </select>
        <button type="button" className={`${bP} ml-auto`} onClick={() => setOpen({ assignee: who === 'mine' ? me : null, area: area || 'general', goal_id: goal || null })}><Plus className="w-4 h-4" /> New task</button>
      </div>
      <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-3">
        {COLS.map((col) => {
          const items = shown.filter((t) => t.status === col).sort((a, b) => (col === 'done' ? (b.completed_at || '').localeCompare(a.completed_at || '') : a.position - b.position));
          return (
            <section
              key={col}
              aria-label={TASK_STATUS[col]}
              onDragOver={(e) => { e.preventDefault(); setOver(col); }}
              onDragLeave={() => setOver((o) => (o === col ? null : o))}
              onDrop={(e) => { e.preventDefault(); setOver(null); if (drag) move(drag, col); setDrag(null); }}
              className={`bg-slate-50 border ${over === col ? 'border-accent bg-sky-50' : 'border-slate-200'} flex flex-col min-h-[200px]`}
            >
              <h3 className="flex items-center justify-between px-3 py-2.5 border-b border-slate-200 text-[13px] font-bold text-[#0B1220]">
                {TASK_STATUS[col]}
                <span className="text-slate-400 font-semibold">{items.length}</span>
              </h3>
              {col === 'todo' && (
                <form onSubmit={addQuick} className="p-2 border-b border-slate-200">
                  <input value={quick} onChange={(e) => setQuick(e.target.value)} className={`${field} text-[13px] py-1.5`} placeholder="+ Add a task and press Enter" aria-label="Quick add task" maxLength={200} />
                </form>
              )}
              <ul className="relative p-2 space-y-2 flex-1 overflow-y-auto max-h-[62vh]">
                {items.map((t) => {
                  const g = data.goals.find((x) => x.id === t.goal_id);
                  const comments = data.comments.filter((c) => c.ref_type === 'task' && c.ref_id === t.id).length;
                  return (
                    <li
                      key={t.id}
                      draggable
                      onDragStart={(e) => { setDrag(t.id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', t.id); }}
                      onDragEnd={() => setDrag(null)}
                      className={`bg-white border border-slate-200 hover:border-accent cursor-grab active:cursor-grabbing ${drag === t.id ? 'opacity-40' : ''}`}
                    >
                      <button type="button" onClick={() => setOpen(t)} className="w-full text-left p-2.5">
                        <p className={`text-[13.5px] font-semibold leading-snug ${t.status === 'done' ? 'line-through text-slate-400' : 'text-[#0B1220]'}`}>{t.title}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11.5px]">
                          {t.priority !== 'normal' && <span className={`px-1.5 py-0.5 font-semibold ${PRIORITY[t.priority][1]}`}>{PRIORITY[t.priority][0]}</span>}
                          {t.due_date && (
                            <span className={`inline-flex items-center gap-1 ${isOverdue(t) ? 'text-rose-600 font-semibold' : 'text-slate-500'}`}>
                              <CalendarDays className="w-3 h-3" /> {fmtDay(t.due_date)}{isOverdue(t) ? ' (late)' : ''}
                            </span>
                          )}
                          {t.area !== 'general' && <span className="text-slate-500">{AREAS[t.area]}</span>}
                          {g && <span className="inline-flex items-center gap-1 text-violet-700 truncate max-w-[140px]"><Target className="w-3 h-3" />{g.title}</span>}
                          {comments > 0 && <span className="text-slate-500">💬 {comments}</span>}
                          <span className="ml-auto"><Avatar team={data.team} id={t.assignee} size={22} /></span>
                        </div>
                      </button>
                      {/* moving without dragging (phones, keyboards) */}
                      <label className="sr-only" htmlFor={`mv-${t.id}`}>Move {t.title}</label>
                      <select id={`mv-${t.id}`} value={t.status} onChange={(e) => move(t.id, e.target.value as TaskStatus)} className="md:hidden w-full border-t border-slate-100 px-2 py-1 text-[12px] bg-slate-50">
                        {COLS.map((c) => <option key={c} value={c}>{TASK_STATUS[c]}</option>)}
                      </select>
                    </li>
                  );
                })}
                {items.length === 0 && <li className="text-center text-[12.5px] text-slate-400 py-6">{col === 'done' ? 'Nothing finished yet' : 'Drop tasks here'}</li>}
              </ul>
            </section>
          );
        })}
      </div>
      {open && <TaskDrawer {...ctx} task={open} onClose={() => setOpen(null)} />}
    </div>
  );
};

// ---------------- goal editor ----------------
export const GoalDrawer: React.FC<Ctx & { goal: Partial<Goal>; onClose: () => void; onTask: (t: Partial<Task>) => void }> = ({ data, me, isOwner, reload, goal, onClose, onTask }) => {
  const [g, setG] = useState<Partial<Goal>>({ status: 'planned', area: 'general', description: '', ...goal });
  const [auto, setAuto] = useState(goal.progress == null);
  const [err, setErr] = useState('');
  const isNew = !goal.id;
  const set = <K extends keyof Goal>(k: K, v: Goal[K]) => setG((x) => ({ ...x, [k]: v }));
  const tasks = data.tasks.filter((t) => t.goal_id === goal.id);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!g.title || g.title.trim().length < 2) return setErr('Give the goal a title.');
    if (g.start_date && g.target_date && g.target_date < g.start_date) return setErr('The target date must be after the start date.');
    const row = { title: g.title.trim(), description: g.description || '', area: g.area, lead_id: g.lead_id || null, start_date: g.start_date || null, target_date: g.target_date || null, status: g.status, progress: auto ? null : Math.max(0, Math.min(100, g.progress ?? 0)) };
    const { error } = isNew ? await supabase!.from('ops_goals').insert(row) : await supabase!.from('ops_goals').update(row).eq('id', goal.id!);
    if (error) return setErr(error.message);
    reload();
    if (isNew) onClose();
  };
  const remove = async () => {
    if (!window.confirm('Delete this goal? Its tasks stay, without a goal.')) return;
    const { error } = await supabase!.from('ops_goals').delete().eq('id', goal.id!);
    if (error) return setErr(error.message);
    reload();
    onClose();
  };
  const pct = isNew ? 0 : goalProgress({ ...(goal as Goal), progress: auto ? null : (g.progress ?? 0), status: g.status as Goal['status'] }, data.tasks);
  return (
    <Drawer title={isNew ? 'New goal' : 'Goal'} onClose={onClose}>
      <form onSubmit={save} className="space-y-3.5">
        <div>
          <label className={lbl} htmlFor="gl-title">Goal</label>
          <input id="gl-title" autoFocus={isNew} className={field} value={g.title || ''} onChange={(e) => set('title', e.target.value)} maxLength={160} placeholder="e.g. 50 paying students on estemsol edu" />
        </div>
        <div>
          <label className={lbl} htmlFor="gl-desc">What success looks like</label>
          <textarea id="gl-desc" rows={3} className={field} value={g.description || ''} onChange={(e) => set('description', e.target.value)} maxLength={4000} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={lbl} htmlFor="gl-start">Start</label>
            <input id="gl-start" type="date" className={field} value={g.start_date || ''} onChange={(e) => set('start_date', e.target.value || null)} />
          </div>
          <div>
            <label className={lbl} htmlFor="gl-target">Target date</label>
            <input id="gl-target" type="date" className={field} value={g.target_date || ''} onChange={(e) => set('target_date', e.target.value || null)} />
          </div>
          <div>
            <label className={lbl} htmlFor="gl-status">Status</label>
            <select id="gl-status" className={field} value={g.status} onChange={(e) => set('status', e.target.value as Goal['status'])}>
              {(Object.keys(GOAL_STATUS) as Goal['status'][]).map((s) => <option key={s} value={s}>{GOAL_STATUS[s][0]}</option>)}
            </select>
          </div>
          <div>
            <label className={lbl} htmlFor="gl-lead">Lead</label>
            <select id="gl-lead" className={field} value={g.lead_id || ''} onChange={(e) => set('lead_id', e.target.value || null)}>
              <option value="">Nobody yet</option>
              {data.team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
          <div>
            <label className={lbl} htmlFor="gl-area">Area</label>
            <select id="gl-area" className={field} value={g.area} onChange={(e) => set('area', e.target.value as OpsArea)}>
              {(Object.keys(AREAS) as OpsArea[]).map((a) => <option key={a} value={a}>{AREAS[a]}</option>)}
            </select>
          </div>
          <div>
            <span className={lbl}>Progress</span>
            <label className="flex items-center gap-2 text-[13px] text-slate-600 mb-1">
              <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} className="accent-[var(--accent-ink)]" /> Work it out from the tasks
            </label>
            {!auto && <input type="range" min="0" max="100" step="5" value={g.progress ?? 0} onChange={(e) => set('progress', +e.target.value)} className="w-full accent-[var(--accent-ink)]" aria-label="Progress" />}
          </div>
        </div>
        {!isNew && (
          <div>
            <div className="flex justify-between text-[12.5px] text-slate-600 mb-1"><span>Progress</span><span className="font-semibold">{pct}%</span></div>
            <div className="h-2 bg-slate-100"><div className="h-2 bg-accent" style={{ width: `${pct}%` }} /></div>
          </div>
        )}
        {err && <p role="alert" className="text-[13px] text-rose-600">{err}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={bP}>{isNew ? 'Add goal' : 'Save'}</button>
          {!isNew && (goal.created_by === me || isOwner) && <button type="button" className={`${bG} text-rose-600`} onClick={remove}><Trash2 className="w-4 h-4" /> Delete</button>}
        </div>
      </form>
      {!isNew && (
        <section className="mt-5 border-t border-slate-200 pt-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-[13px] font-bold text-[#0B1220]">Tasks for this goal ({tasks.length})</h3>
            <button type="button" className={bG} onClick={() => onTask({ goal_id: goal.id, area: g.area as OpsArea })}><Plus className="w-4 h-4" /> Add task</button>
          </div>
          <ul className="border border-slate-200 divide-y divide-slate-100">
            {tasks.map((t) => (
              <li key={t.id}>
                <button type="button" onClick={() => onTask(t)} className="w-full text-left flex items-center gap-2 px-3 py-2 hover:bg-slate-50">
                  <span className={`w-2 h-2 shrink-0 ${t.status === 'done' ? 'bg-emerald-500' : t.status === 'todo' ? 'bg-slate-300' : 'bg-sky-500'}`} aria-hidden="true" />
                  <span className={`flex-1 text-[13.5px] ${t.status === 'done' ? 'line-through text-slate-400' : ''}`}>{t.title}</span>
                  <span className="text-[12px] text-slate-500">{TASK_STATUS[t.status]}</span>
                  <Avatar team={data.team} id={t.assignee} size={20} />
                </button>
              </li>
            ))}
            {tasks.length === 0 && <li className="px-3 py-3 text-[13px] text-slate-400">No tasks yet.</li>}
          </ul>
        </section>
      )}
      {!isNew && <Comments data={data} refType="goal" refId={goal.id!} me={me} isOwner={isOwner} onChanged={reload} />}
    </Drawer>
  );
};

// ---------------- goals and timeline (a calendar year in four quarters) ----------------
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const Goals: React.FC<Ctx> = (ctx) => {
  const { data } = ctx;
  const [open, setOpen] = useState<Partial<Goal> | null>(null);
  const [task, setTask] = useState<Partial<Task> | null>(null);
  const [showDone, setShowDone] = useState(false);
  const goals = data.goals.filter((g) => showDone || (g.status !== 'done' && g.status !== 'dropped'));

  // open on this year, or on next year when more of the goals fall there
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState<number | null>(null);
  const shownYear = useMemo(() => {
    if (year != null) return year;
    const count = (y: number) => goals.filter((g) => goalYears([g]).includes(y)).length;
    return count(thisYear + 1) > count(thisYear) ? thisYear + 1 : thisYear;
  }, [year, goals, thisYear]);
  const clip = (v: number) => Math.max(0, Math.min(100, v));
  const todayPos = yearPos(today(), shownYear);
  const nowQ = quarterOf(today());

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-[16px] font-bold text-[#0B1220] mr-auto">Goals and timeline</h2>
        <label className="flex items-center gap-1.5 text-[13px] text-slate-600 mr-2">
          <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} className="accent-[var(--accent-ink)]" /> Show finished
        </label>
        <div className="flex items-center border border-slate-300 bg-white" role="group" aria-label="Year">
          <button type="button" className="px-2.5 py-2 hover:bg-slate-50" onClick={() => setYear(shownYear - 1)} aria-label="Previous year"><ChevronLeft className="w-4 h-4" /></button>
          <span className="px-2 text-[13.5px] font-bold text-[#071C41] min-w-[48px] text-center" aria-live="polite">{shownYear}</span>
          <button type="button" className="px-2.5 py-2 hover:bg-slate-50" onClick={() => setYear(shownYear + 1)} aria-label="Next year"><ChevronRight className="w-4 h-4" /></button>
        </div>
        {shownYear !== thisYear && <button type="button" className="text-[12.5px] font-semibold text-accent-ink hover:underline" onClick={() => setYear(thisYear)}>This year</button>}
        <button type="button" className={bP} onClick={() => setOpen({})}><Plus className="w-4 h-4" /> New goal</button>
      </div>

      {/* timeline: four quarters */}
      <div className="relative bg-white border border-slate-200 overflow-x-auto">
        <div className="min-w-[760px]">
          <div className="grid grid-cols-[220px_1fr] border-b border-slate-200">
            <div className="px-3 py-2 text-[11.5px] font-semibold text-slate-500 self-end">Goal</div>
            <div>
              <div className="grid grid-cols-4">
                {QUARTERS.map((q) => {
                  const now = nowQ.year === shownYear && nowQ.q === q.q;
                  return (
                    <div key={q.q} className={`px-2 py-1.5 border-l border-slate-200 ${now ? 'bg-sky-50' : ''}`}>
                      <span className="text-[12.5px] font-bold text-[#071C41]">{q.label}</span>
                      <span className="ml-1.5 text-[11px] text-slate-500">{q.months}{now ? ' · now' : ''}</span>
                    </div>
                  );
                })}
              </div>
              <div className="grid grid-cols-12 border-t border-slate-100">
                {MONTHS.map((m, i) => <div key={m} className={`px-1.5 py-1 text-[10.5px] text-slate-400 ${i % 3 === 0 ? 'border-l border-slate-200' : 'border-l border-slate-100'}`}>{m}</div>)}
              </div>
            </div>
          </div>
          {goals.length === 0 && <p className="px-3 py-8 text-center text-[13.5px] text-slate-400">No goals yet. Add your first goal to see it on the timeline.</p>}
          {goals.map((g) => {
            const pct = goalProgress(g, data.tasks);
            const s = g.start_date || g.target_date;
            const e = g.target_date || g.start_date;
            const ls = s ? yearPos(s, shownYear) : null;
            const le = e ? yearPos(e, shownYear) : null;
            const inYear = ls != null && le != null && le >= 0 && ls <= 100;
            const left = ls != null ? clip(ls) : 0;
            const width = le != null ? Math.max(1, clip(le + 100 / 365) - left) : 0;
            const dueTasks = data.tasks.filter((t) => t.goal_id === g.id && t.due_date && +t.due_date.slice(0, 4) === shownYear);
            return (
              <div key={g.id} className="grid grid-cols-[220px_1fr] border-b border-slate-100 last:border-0 hover:bg-slate-50/70">
                <button type="button" onClick={() => setOpen(g)} className="text-left px-3 py-2.5 min-w-0">
                  <p className="text-[13px] font-semibold text-[#0B1220] truncate">{g.title}</p>
                  <p className="text-[11.5px] text-slate-500 truncate">{GOAL_STATUS[g.status][0]} · {pct}%{s && e ? ` · ${quarterLabel(s) === quarterLabel(e) ? quarterLabel(e) : `${quarterLabel(s)} – ${quarterLabel(e)}`}` : ''}</p>
                </button>
                <div className="relative h-[52px]">
                  {QUARTERS.map((q, i) => <div key={q.q} className={`absolute top-0 bottom-0 border-l border-slate-200 ${nowQ.year === shownYear && nowQ.q === q.q ? 'bg-sky-50/60' : ''}`} style={{ left: `${i * 25}%`, width: '25%' }} />)}
                  {[1, 2, 4, 5, 7, 8, 10, 11].map((m) => <div key={m} className="absolute top-0 bottom-0 border-l border-dashed border-slate-100" style={{ left: `${(m / 12) * 100}%` }} />)}
                  {todayPos >= 0 && todayPos <= 100 && <div className="absolute top-0 bottom-0 w-px bg-rose-400" style={{ left: `${todayPos}%` }} title="Today" />}
                  {inYear && (
                    <button
                      type="button"
                      onClick={() => setOpen(g)}
                      title={`${g.title}: ${fmtDay(g.start_date)} – ${fmtDay(g.target_date)}`}
                      className={`absolute top-[14px] h-6 overflow-hidden ${g.status === 'at_risk' ? 'bg-amber-200' : g.status === 'off_track' ? 'bg-rose-200' : g.status === 'done' ? 'bg-sky-200' : 'bg-[#BFE3F5]'}`}
                      style={{ left: `${left}%`, width: `${width}%` }}
                    >
                      <span className="absolute inset-y-0 left-0 bg-accent/70" style={{ width: `${pct}%` }} />
                      <span className="relative px-1.5 text-[11px] font-semibold text-[#071C41] whitespace-nowrap leading-6">{ls! < 0 ? '◀ ' : ''}{pct}%{le! > 100 ? ' ▶' : ''}</span>
                    </button>
                  )}
                  {dueTasks.map((t) => (
                    <button key={t.id} type="button" onClick={() => setTask(t)} title={`${t.title} · due ${fmtDay(t.due_date)}`} className={`absolute top-[40px] w-2.5 h-2.5 -ml-1 rotate-45 ${t.status === 'done' ? 'bg-emerald-500' : isOverdue(t) ? 'bg-rose-500' : 'bg-[#071C41]'}`} style={{ left: `${clip(yearPos(t.due_date!, shownYear))}%` }} aria-label={`Task ${t.title}`} />
                  ))}
                  {ls == null && <span className="absolute left-2 top-4 text-[11.5px] text-slate-400">Add dates to show this goal on the timeline</span>}
                  {ls != null && !inYear && (
                    <button type="button" className="absolute left-2 top-4 text-[11.5px] text-accent-ink hover:underline" onClick={() => setYear(+(le! < 0 ? e! : s!).slice(0, 4))}>
                      Runs {quarterLabel(s!)}{quarterLabel(s!) !== quarterLabel(e!) ? ` – ${quarterLabel(e!)}` : ''}: show {(le! < 0 ? e! : s!).slice(0, 4)}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <p className="text-[12px] text-slate-500 -mt-4">The year in four quarters: Q1 January–March, Q2 April–June, Q3 July–September, Q4 October–December. Bars run from start to target date; the dark part is progress; ◀ ▶ mean the goal carries on into another year. Diamonds are task due dates (red: late, green: done). The red line is today.</p>

      {/* goal cards */}
      <ul className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
        {goals.map((g) => {
          const pct = goalProgress(g, data.tasks);
          const ts = data.tasks.filter((t) => t.goal_id === g.id);
          return (
            <li key={g.id}>
              <button type="button" onClick={() => setOpen(g)} className="w-full h-full text-left bg-white border border-slate-200 hover:border-accent p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-[14.5px] text-[#0B1220] leading-snug">{g.title}</p>
                  <span className={`px-2 py-0.5 text-[11px] font-bold shrink-0 ${GOAL_STATUS[g.status][1]}`}>{GOAL_STATUS[g.status][0]}</span>
                </div>
                <p className="mt-1 text-[12px] text-slate-500">{AREAS[g.area]}{g.target_date ? ` · target ${quarterLabel(g.target_date)} (${fmtDay(g.target_date)})` : ''}</p>
                <div className="mt-3 h-1.5 bg-slate-100"><div className="h-1.5 bg-accent" style={{ width: `${pct}%` }} /></div>
                <div className="mt-2 flex items-center justify-between text-[12px] text-slate-500">
                  <span>{pct}% · {ts.filter((t) => t.status === 'done').length}/{ts.length} tasks</span>
                  <span className="inline-flex items-center gap-1"><Flag className="w-3 h-3" /><Avatar team={data.team} id={g.lead_id} size={20} /></span>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
      {open && <GoalDrawer {...ctx} goal={open} onClose={() => setOpen(null)} onTask={(t) => { setOpen(null); setTask(t); }} />}
      {task && <TaskDrawer {...ctx} task={task} onClose={() => setTask(null)} />}
    </div>
  );
};
