import React, { useEffect, useMemo, useState } from 'react';
import { mountPage } from '../site/mount';
import { supabase } from '../lib/supabase';
import {
  AREAS, GOAL_STATUS, POINT_KIND, PRIORITY, QUARTERS, TASK_STATUS, fmtDay, goalProgress, goalYears, isOverdue, quarterLabel, today, useOps, yearPos,
  type Goal, type Point, type Task, type TaskStatus,
} from '../admin/ops/data';
import { Markdown, memberName } from '../admin/ops/common';
import { fmtSize } from '../admin/ops/files';
import { BLUE, Bar, Cover, Denied, Empty, H2, H3, NAVY, Paper, PrintStyles, Spinner, Stat, Toolbar, siteLabel, todayLong, useAdminGate } from './branddoc/BrandDoc';
import { todayISO } from './portfolio/shared';

// =====================================================================
// Operations Plus report: a branded A4 PDF of the admins' workspace.
// =====================================================================

interface Plan { id: string; title: string; body: string; version: number; updated_by: string | null; updated_at: string; pinned: boolean }

const OPTIONS = [
  { key: 'summary', label: 'Summary' },
  { key: 'goals', label: 'Goals & timeline' },
  { key: 'tasks', label: 'Tasks' },
  { key: 'done', label: 'Finished & resolved items' },
  { key: 'plans', label: 'Plans' },
  { key: 'points', label: 'Points' },
  { key: 'files', label: 'Files list' },
  { key: 'activity', label: 'Activity (30 days)' },
  { key: 'chat', label: 'Team chat (30 days)' },
];
const DEFAULT_ON: Record<string, boolean> = { summary: true, goals: true, tasks: true, done: false, plans: true, points: true, files: true, activity: false, chat: false };
const VERB: Record<string, string> = { created: 'added', edited: 'edited', deleted: 'deleted', assigned: 'reassigned', resolved: 'resolved', version: 'uploaded a new version of' };
const ago30 = () => new Date(Date.now() - 30 * 86_400_000).toISOString();
const th = 'text-left text-[8pt] font-semibold text-slate-500 border-b border-slate-300 py-[1.5mm] pr-[2mm]';
const td = 'align-top border-b border-slate-100 py-[1.8mm] pr-[2mm]';

const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

/** goals across each year in four quarters (Q1 Jan–Mar … Q4 Oct–Dec) */
const Timeline: React.FC<{ goals: Goal[]; tasks: Task[] }> = ({ goals, tasks }) => {
  const dated = goals.filter((g) => g.start_date || g.target_date);
  const years = goalYears(dated).slice(0, 3);
  if (!years.length) return null;
  const clip = (v: number) => Math.max(0, Math.min(100, v));
  const span = (g: Goal) => {
    const a = quarterLabel(g.start_date || g.target_date);
    const b = quarterLabel(g.target_date || g.start_date);
    return a === b ? a : `${a} – ${b}`;
  };
  return (
    <>
      {years.map((year) => {
        const rows = dated.filter((g) => yearPos((g.target_date || g.start_date)!, year) >= 0 && yearPos((g.start_date || g.target_date)!, year) <= 100);
        const now = yearPos(today(), year);
        return (
          <div key={year} className="keep border border-slate-200 mt-[3mm]">
            <div className="grid grid-cols-[48mm_1fr] border-b border-slate-200">
              <div className="px-[2mm] py-[1.5mm] font-display font-bold text-[10pt] self-end" style={{ color: NAVY }}>{year}</div>
              <div>
                <div className="grid grid-cols-4">{QUARTERS.map((q) => <div key={q.q} className="border-l border-slate-200 px-[1.5mm] py-[1mm]"><b className="text-[8.5pt]" style={{ color: NAVY }}>{q.label}</b> <span className="text-[7pt] text-slate-500">{q.months}</span></div>)}</div>
                <div className="grid grid-cols-12 border-t border-slate-100">{MONTHS.map((m, i) => <div key={i} className={`text-[6.5pt] text-slate-400 px-[1mm] ${i % 3 === 0 ? 'border-l border-slate-200' : 'border-l border-slate-100'}`}>{m}</div>)}</div>
              </div>
            </div>
            {rows.map((g) => {
              const s = yearPos((g.start_date || g.target_date)!, year);
              const e = yearPos((g.target_date || g.start_date)!, year);
              const pct = goalProgress(g, tasks);
              const left = clip(s);
              return (
                <div key={g.id} className="grid grid-cols-[48mm_1fr] border-b border-slate-100 last:border-0">
                  <div className="px-[2mm] py-[1.5mm] text-[8.3pt] font-semibold leading-tight" style={{ color: NAVY }}>{g.title}<span className="block font-normal text-[7pt] text-slate-500">{span(g)} · {pct}%</span></div>
                  <div className="relative h-[10mm]">
                    {[0, 1, 2, 3].map((i) => <div key={i} className="absolute inset-y-0 border-l border-slate-200" style={{ left: `${i * 25}%` }} />)}
                    {now >= 0 && now <= 100 && <div className="absolute inset-y-0 w-px bg-rose-400" style={{ left: `${now}%` }} />}
                    <div className="absolute top-[2.8mm] h-[4.4mm]" style={{ left: `${left}%`, width: `${Math.max(1, clip(e + 100 / 365) - left)}%`, background: '#BFE3F5' }}>
                      <div className="h-full" style={{ width: `${pct}%`, background: BLUE }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}
      <p className="mt-[1.5mm] text-[7.5pt] text-slate-500">Q1 January–March, Q2 April–June, Q3 July–September, Q4 October–December. Bars run from start to target date; the darker part is progress. The red line is today ({fmtDay(today())}).</p>
    </>
  );
};

const Report: React.FC<{ me: string }> = ({ me }) => {
  const { data, loading, error } = useOps(true);
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [on, setOn] = useState<Record<string, boolean>>(DEFAULT_ON);

  useEffect(() => {
    supabase!.from('ops_docs').select('id,title,body,version,updated_by,updated_at,pinned').eq('archived', false).then(({ data: d }) => {
      const list = ((d as Plan[]) || []).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updated_at.localeCompare(a.updated_at));
      setPlans(list);
    });
  }, []);

  const team = data.team;
  const meName = team.find((m) => m.id === me)?.name || '';
  const goals = useMemo(() => data.goals.filter((g) => on.done || (g.status !== 'done' && g.status !== 'dropped')), [data.goals, on.done]);
  const tasks = data.tasks;
  const openTasks = tasks.filter((t) => t.status !== 'done');
  const overdue = tasks.filter(isOverdue);
  const done30 = tasks.filter((t) => t.status === 'done' && t.completed_at && t.completed_at > ago30());
  const points = data.points.filter((p) => on.done || !p.resolved);
  const chat = data.chat.filter((m) => m.created_at > ago30());
  const activity = data.activity.filter((a) => a.created_at > ago30());
  const cols: TaskStatus[] = on.done ? ['doing', 'review', 'todo', 'done'] : ['doing', 'review', 'todo'];
  const fileName = `estemsol-Operations-Plus-${todayISO}`;

  if (loading || plans === null) return <Spinner />;
  if (error) return <div className="p-10 text-center text-rose-700">{error}</div>;

  let first = true;
  const heading = (label: string, title: string) => {
    const el = <H2 first={first} label={label}>{title}</H2>;
    first = false;
    return el;
  };

  const taskRows = (list: Task[]) => (
    <table className="w-full text-[8.8pt] border-collapse">
      <thead><tr><th className={th}>Task</th><th className={th}>Assigned to</th><th className={th}>Due</th><th className={th}>Priority</th><th className={th}>Area / goal</th></tr></thead>
      <tbody>
        {list.map((t) => {
          const g = data.goals.find((x) => x.id === t.goal_id);
          return (
            <tr key={t.id}>
              <td className={`${td} font-semibold`} style={{ color: NAVY }}>{t.title}{t.notes && <span className="block font-normal text-[8pt] text-slate-500 whitespace-pre-line">{t.notes.slice(0, 300)}{t.notes.length > 300 ? '…' : ''}</span>}</td>
              <td className={td}>{t.assignee ? memberName(team, t.assignee) : '—'}</td>
              <td className={`${td} whitespace-nowrap ${isOverdue(t) ? 'text-rose-600 font-semibold' : ''}`}>{t.due_date ? fmtDay(t.due_date) : '—'}{isOverdue(t) ? ' (late)' : ''}</td>
              <td className={td}>{PRIORITY[t.priority][0]}</td>
              <td className={td}>{AREAS[t.area]}{g ? <span className="block text-[8pt] text-slate-500">{g.title}</span> : null}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );

  return (
    <div className="min-h-screen bg-slate-200 print:bg-white">
      <PrintStyles footer={`estemsol · Operations Plus · Confidential · ${todayLong}`} />
      <Toolbar back={{ href: 'admin.html#opsplus', label: 'Operations Plus' }} title="Operations Plus report" fileName={fileName} options={OPTIONS} on={on} setOn={setOn} />
      <div className="doc py-6 print:py-0">
        <Cover
          kicker="Operations Plus"
          title="Operations report"
          subtitle="Goals, tasks, plans, decisions and files of the estemsol admin team."
          lines={[todayLong, meName && `Prepared by ${meName}`, 'Confidential: for estemsol admins']}
        />
        <Paper>
          {on.summary && (
            <section>
              {heading('Summary', 'At a glance')}
              <div className="grid grid-cols-3 gap-[3mm]">
                <Stat value={openTasks.length} label="Open tasks" />
                <Stat value={overdue.length} label="Late tasks" tone={overdue.length ? '#e11d48' : NAVY} />
                <Stat value={done30.length} label="Tasks finished in the last 30 days" tone="#047857" />
                <Stat value={data.goals.filter((g) => g.status !== 'done' && g.status !== 'dropped').length} label="Active goals" />
                <Stat value={data.points.filter((p) => p.kind === 'issue' && !p.resolved).length} label="Open issues" />
                <Stat value={data.files.length} label="Shared files" />
              </div>
              <H3>The team</H3>
              <ul className="grid grid-cols-2 gap-[2mm]">
                {team.map((m) => <li key={m.id} className="border border-slate-200 px-[3mm] py-[2mm]"><b style={{ color: NAVY }}>{m.name}</b> <span className="text-slate-500">· {m.role === 'owner' ? 'Owner' : 'Admin'}</span></li>)}
              </ul>
              {overdue.length > 0 && (
                <>
                  <H3 className="!text-rose-700">Late tasks</H3>
                  {taskRows(overdue)}
                </>
              )}
            </section>
          )}

          {on.goals && (
            <section>
              {heading('Goals & timeline', 'Goals')}
              {goals.length === 0 ? <Empty>No goals yet.</Empty> : (
                <>
                  <div className="space-y-[3mm]">
                    {goals.map((g) => {
                      const pct = goalProgress(g, tasks);
                      const ts = tasks.filter((t) => t.goal_id === g.id);
                      return (
                        <div key={g.id} className="keep border border-slate-200 p-[3.5mm]">
                          <div className="flex items-start justify-between gap-[3mm]">
                            <p className="font-display font-bold text-[11pt]" style={{ color: NAVY }}>{g.title}</p>
                            <span className={`px-[2mm] py-[0.5mm] text-[8pt] font-bold whitespace-nowrap ${GOAL_STATUS[g.status][1]}`}>{GOAL_STATUS[g.status][0]}</span>
                          </div>
                          <p className="text-[8.5pt] text-slate-500 mt-[0.5mm]">
                            {AREAS[g.area]}{g.lead_id ? ` · lead: ${memberName(team, g.lead_id)}` : ''}
                            {g.start_date || g.target_date ? ` · ${fmtDay(g.start_date) || '…'} – ${fmtDay(g.target_date) || '…'}` : ''}{g.target_date ? ` (target ${quarterLabel(g.target_date)})` : ''}
                            {` · ${ts.filter((t) => t.status === 'done').length}/${ts.length} tasks done`}
                          </p>
                          {g.description && <p className="mt-[1.5mm] text-[9pt] whitespace-pre-line">{g.description}</p>}
                          <div className="mt-[2.5mm] flex items-center gap-[3mm]"><Bar pct={pct} /><span className="text-[8.5pt] font-semibold w-[10mm] text-right">{pct}%</span></div>
                        </div>
                      );
                    })}
                  </div>
                  <H3>Timeline</H3>
                  <Timeline goals={goals} tasks={tasks} />
                </>
              )}
            </section>
          )}

          {on.tasks && (
            <section>
              {heading('Tasks', 'Tasks')}
              {cols.map((c) => {
                const list = tasks.filter((t) => t.status === c && (c !== 'done' || (t.completed_at && t.completed_at > ago30())));
                return (
                  <div key={c}>
                    <H3>{c === 'done' ? 'Done in the last 30 days' : TASK_STATUS[c]} ({list.length})</H3>
                    {list.length ? taskRows(list) : <Empty>Nothing here.</Empty>}
                  </div>
                );
              })}
            </section>
          )}

          {on.plans && (
            <section>
              {heading('Plans', 'Plans')}
              {plans.length === 0 ? <Empty>No plans yet.</Empty> : plans.map((p, i) => (
                <div key={p.id} className={i ? 'mt-[9mm] pt-[6mm] border-t border-slate-200' : ''}>
                  <p className="text-[8.5pt] text-slate-500 mb-[2mm]">Plan: <b style={{ color: NAVY }}>{p.title}</b> · version {p.version} · last saved by {memberName(team, p.updated_by)} on {fmtDay(p.updated_at)}</p>
                  <div className="text-[9.5pt]"><Markdown text={p.body} /></div>
                </div>
              ))}
            </section>
          )}

          {on.points && (
            <section>
              {heading('Points', 'Decisions, ideas, issues and announcements')}
              {points.length === 0 ? <Empty>No points yet.</Empty> : (Object.keys(POINT_KIND) as Point['kind'][]).map((k) => {
                const list = points.filter((p) => p.kind === k);
                if (!list.length) return null;
                return (
                  <div key={k}>
                    <H3>{POINT_KIND[k][0]}s ({list.length})</H3>
                    <ul className="space-y-[2mm]">
                      {list.map((p) => (
                        <li key={p.id} className="keep border-l-[1mm] pl-[3mm] py-[0.5mm]" style={{ borderColor: p.pinned ? BLUE : '#e2e8f0' }}>
                          <p className={`font-semibold ${p.resolved ? 'line-through text-slate-400' : ''}`} style={p.resolved ? undefined : { color: NAVY }}>{p.title}{p.resolved ? ' (resolved)' : ''}</p>
                          {p.body && <p className="text-[9pt] whitespace-pre-line">{p.body}</p>}
                          <p className="text-[8pt] text-slate-500">{memberName(team, p.created_by)} · {fmtDay(p.created_at)}{p.area !== 'general' ? ` · ${AREAS[p.area]}` : ''}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </section>
          )}

          {on.files && (
            <section>
              {heading('Files', 'Shared files')}
              {data.files.length === 0 ? <Empty>No files yet.</Empty> : (
                <table className="w-full text-[8.8pt] border-collapse">
                  <thead><tr><th className={th}>File</th><th className={th}>Type / size</th><th className={th}>Version</th><th className={th}>Last change</th></tr></thead>
                  <tbody>
                    {data.files.map((f) => (
                      <tr key={f.id}>
                        <td className={`${td} font-semibold`} style={{ color: NAVY }}>{f.title}{f.kind === 'link' && <span className="block font-normal text-[8pt] text-slate-500 break-all">{f.url}</span>}{f.notes && <span className="block font-normal text-[8pt] text-slate-500">{f.notes.slice(0, 200)}</span>}</td>
                        <td className={td}>{f.kind === 'link' ? 'Link' : `${f.file_name} · ${fmtSize(f.size)}`}</td>
                        <td className={td}>{f.kind === 'upload' ? `v${f.version}` : '—'}</td>
                        <td className={td}>{memberName(team, f.updated_by)}, {fmtDay(f.updated_at)}{f.locked_by ? <span className="block text-[8pt] text-amber-700">Being edited by {memberName(team, f.locked_by)}</span> : null}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <p className="mt-[2mm] text-[8pt] text-slate-500">The files themselves stay in Operations Plus; this is the list.</p>
            </section>
          )}

          {on.activity && (
            <section>
              {heading('Activity', 'Activity in the last 30 days')}
              {activity.length === 0 ? <Empty>No changes in the last 30 days.</Empty> : (
                <ul className="text-[9pt] divide-y divide-slate-100">
                  {activity.map((a) => {
                    const v = a.verb.startsWith('status:') ? (a.verb === 'status:done' ? 'completed' : `moved to ${(TASK_STATUS as Record<string, string>)[a.verb.slice(7)] || (GOAL_STATUS as Record<string, [string, string]>)[a.verb.slice(7)]?.[0] || a.verb.slice(7)}:`) : VERB[a.verb] || a.verb;
                    return <li key={a.id} className="py-[1.2mm]"><span className="text-slate-500">{fmtDay(a.created_at)}</span> · <b>{memberName(team, a.actor_id)}</b> {v} the {a.ref_type === 'doc' ? 'plan' : a.ref_type} <b>{a.title}</b></li>;
                  })}
                </ul>
              )}
            </section>
          )}

          {on.chat && (
            <section>
              {heading('Team chat', 'Team chat in the last 30 days')}
              {chat.length === 0 ? <Empty>No messages in the last 30 days.</Empty> : (
                <ul className="text-[9pt] space-y-[2mm]">
                  {chat.map((m) => (
                    <li key={m.id} className="keep">
                      <span className="text-[8pt] text-slate-500">{new Date(m.created_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span> · <b style={{ color: NAVY }}>{memberName(team, m.author_id)}</b>
                      <p className="whitespace-pre-wrap">{m.body}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
          {!Object.entries(on).some(([k, v]) => v && k !== 'done') && <Empty>Choose at least one section above.</Empty>}
          <p className="mt-[10mm] text-[8pt] text-slate-400">Made from Operations Plus on {todayLong} · {siteLabel}</p>
        </Paper>
      </div>
    </div>
  );
};

const Page: React.FC = () => {
  const gate = useAdminGate();
  if (gate.status === 'checking') return <Spinner />;
  if (gate.status === 'denied') return <Denied title="Operations Plus report" />;
  return <Report me={gate.uid!} />;
};

mountPage(<Page />);
