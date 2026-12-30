import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';

// =====================================================================
// Operations Plus data: loads the shared workspace and keeps it fresh
// with Supabase Realtime, falling back to a refresh every 15 seconds.
// =====================================================================

export type OpsArea = 'general' | 'edu' | 'market' | 'gis' | 'consultancy' | 'website';
export const AREAS: Record<OpsArea, string> = { general: 'General', edu: 'estemsol edu', market: 'estemart', gis: 'EstemGIS', consultancy: 'Consultancy', website: 'Website' };

export interface Member { id: string; name: string; email: string; role: 'owner' | 'admin' }
export interface Goal {
  id: string; title: string; description: string; area: OpsArea; lead_id: string | null;
  start_date: string | null; target_date: string | null; status: 'planned' | 'on_track' | 'at_risk' | 'off_track' | 'done' | 'dropped';
  progress: number | null; created_by: string | null; updated_by: string | null; updated_at: string;
}
export type TaskStatus = 'todo' | 'doing' | 'review' | 'done';
export interface Task {
  id: string; title: string; notes: string; goal_id: string | null; area: OpsArea; assignee: string | null;
  status: TaskStatus; priority: 'low' | 'normal' | 'high' | 'urgent'; due_date: string | null; position: number;
  completed_at: string | null; created_by: string | null; updated_by: string | null; created_at: string; updated_at: string;
}
export interface DocMeta { id: string; title: string; version: number; pinned: boolean; archived: boolean; updated_by: string | null; updated_at: string; created_by: string | null }
export interface Point {
  id: string; kind: 'decision' | 'idea' | 'issue' | 'announcement'; title: string; body: string; area: OpsArea;
  pinned: boolean; resolved: boolean; created_by: string | null; created_at: string; updated_at: string;
}
export interface Message { id: string; ref_type: '' | 'task' | 'goal' | 'doc' | 'point' | 'file'; ref_id: string | null; body: string; author_id: string | null; edited_at: string | null; created_at: string }
export interface FileItem {
  id: string; kind: 'upload' | 'link'; title: string; notes: string; area: OpsArea; url: string | null;
  path: string | null; file_name: string | null; mime: string | null; size: number | null; version: number;
  pinned: boolean; locked_by: string | null; locked_at: string | null;
  created_by: string | null; updated_by: string | null; created_at: string; updated_at: string;
}
export interface FileVersion { id: number; file_id: string; version: number; path: string; file_name: string; mime: string; size: number; note: string; uploaded_by: string | null; uploaded_at: string }
export interface Activity { id: number; actor_id: string | null; verb: string; ref_type: string; ref_id: string | null; title: string; created_at: string }

export interface OpsData {
  team: Member[]; goals: Goal[]; tasks: Task[]; docs: DocMeta[]; points: Point[]; files: FileItem[]; chat: Message[]; comments: Message[]; activity: Activity[];
}
const EMPTY: OpsData = { team: [], goals: [], tasks: [], docs: [], points: [], files: [], chat: [], comments: [], activity: [] };

export const TASK_STATUS: Record<TaskStatus, string> = { todo: 'To do', doing: 'In progress', review: 'Review', done: 'Done' };
export const GOAL_STATUS: Record<Goal['status'], [string, string]> = {
  planned: ['Planned', 'bg-slate-100 text-slate-700'],
  on_track: ['On track', 'bg-emerald-100 text-emerald-800'],
  at_risk: ['At risk', 'bg-amber-100 text-amber-800'],
  off_track: ['Off track', 'bg-rose-100 text-rose-700'],
  done: ['Done', 'bg-sky-100 text-sky-800'],
  dropped: ['Dropped', 'bg-slate-100 text-slate-400 line-through'],
};
export const PRIORITY: Record<Task['priority'], [string, string]> = {
  low: ['Low', 'bg-slate-100 text-slate-600'],
  normal: ['Normal', 'bg-sky-50 text-sky-700'],
  high: ['High', 'bg-amber-100 text-amber-800'],
  urgent: ['Urgent', 'bg-rose-100 text-rose-700'],
};
export const POINT_KIND: Record<Point['kind'], [string, string]> = {
  decision: ['Decision', 'bg-emerald-100 text-emerald-800'],
  idea: ['Idea', 'bg-violet-100 text-violet-800'],
  issue: ['Issue', 'bg-rose-100 text-rose-700'],
  announcement: ['Announcement', 'bg-sky-100 text-sky-800'],
};

export const today = () => new Date().toISOString().slice(0, 10);
export const isOverdue = (t: Task) => !!t.due_date && t.status !== 'done' && t.due_date < today();
export const fmtDay = (d: string | null) => (d ? new Date(`${d.slice(0, 10)}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
export const ago = (d: string) => {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} d ago`;
  return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};
// ---------------- quarters: Q1 Jan–Mar, Q2 Apr–Jun, Q3 Jul–Sep, Q4 Oct–Dec ----------------
export const QUARTERS = [
  { q: 1, label: 'Q1', months: 'Jan–Mar', first: 'January' },
  { q: 2, label: 'Q2', months: 'Apr–Jun', first: 'April' },
  { q: 3, label: 'Q3', months: 'Jul–Sep', first: 'July' },
  { q: 4, label: 'Q4', months: 'Oct–Dec', first: 'October' },
];
export const quarterOf = (d: string) => ({ q: Math.floor((+d.slice(5, 7) - 1) / 3) + 1, year: +d.slice(0, 4) });
export const quarterLabel = (d: string | null) => (d ? `Q${quarterOf(d).q} ${quarterOf(d).year}` : '');
/** position of a date across a calendar year, 0–100 (outside the year: below 0 or above 100) */
export const yearPos = (d: string, year: number) => {
  const t = new Date(`${d.slice(0, 10)}T12:00:00`).getTime();
  const a = new Date(year, 0, 1).getTime();
  const b = new Date(year + 1, 0, 1).getTime();
  return ((t - a) / (b - a)) * 100;
};
/** which years a set of goals touches */
export const goalYears = (goals: Goal[]) => {
  const ys = new Set<number>();
  for (const g of goals) {
    const s = g.start_date || g.target_date;
    const e = g.target_date || g.start_date;
    if (!s || !e) continue;
    for (let y = +s.slice(0, 4); y <= +e.slice(0, 4) && ys.size < 10; y++) ys.add(y);
  }
  return Array.from(ys).sort();
};

/** a goal's progress: set by hand, or the share of its tasks that are done */
export const goalProgress = (g: Goal, tasks: Task[]) => {
  if (g.status === 'done') return 100;
  if (g.progress != null) return g.progress;
  const ts = tasks.filter((t) => t.goal_id === g.id);
  return ts.length ? Math.round((ts.filter((t) => t.status === 'done').length / ts.length) * 100) : 0;
};

export function useOps(enabled: boolean) {
  const [data, setData] = useState<OpsData>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [live, setLive] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  const load = useCallback(async () => {
    if (!supabase) return;
    const [team, goals, tasks, docs, points, files, chat, comments, activity] = await Promise.all([
      supabase.rpc('ops_team'),
      supabase.from('ops_goals').select('*').order('target_date', { ascending: true, nullsFirst: false }),
      supabase.from('ops_tasks').select('*').order('position'),
      supabase.from('ops_docs').select('id,title,version,pinned,archived,updated_by,updated_at,created_by').order('pinned', { ascending: false }).order('updated_at', { ascending: false }),
      supabase.from('ops_points').select('*').order('pinned', { ascending: false }).order('created_at', { ascending: false }),
      supabase.from('ops_files').select('*').order('pinned', { ascending: false }).order('updated_at', { ascending: false }),
      supabase.from('ops_messages').select('*').eq('ref_type', '').order('created_at', { ascending: false }).limit(300),
      supabase.from('ops_messages').select('*').neq('ref_type', '').order('created_at', { ascending: true }).limit(2000),
      supabase.from('ops_activity').select('*').order('created_at', { ascending: false }).limit(60),
    ]);
    const firstErr = [goals, tasks, docs, points, chat].find((r) => r.error)?.error || team.error;
    if (firstErr) {
      setError(/does not exist|schema cache|ops_team/i.test(firstErr.message) ? 'Operations Plus is not set up in the database yet. Run supabase/ops-plus.sql and then lms-phase4.sql in Supabase → SQL Editor, then reload.' : firstErr.message);
      setLoading(false);
      return;
    }
    setError('');
    setData({
      team: (team.data as Member[]) || [],
      goals: (goals.data as Goal[]) || [],
      tasks: (tasks.data as Task[]) || [],
      docs: (docs.data as DocMeta[]) || [],
      points: (points.data as Point[]) || [],
      files: (files.error ? [] : (files.data as FileItem[])) || [],
      chat: ((chat.data as Message[]) || []).reverse(),
      comments: (comments.data as Message[]) || [],
      activity: (activity.data as Activity[]) || [],
    });
    setLoading(false);
  }, []);

  // live updates: reload (debounced) when anything changes
  const soon = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(load, 300);
  }, [load]);

  useEffect(() => {
    if (!enabled || !supabase) return;
    load();
    let channel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;
    try {
      channel = supabase.channel('ops-plus');
      for (const table of ['ops_goals', 'ops_tasks', 'ops_docs', 'ops_points', 'ops_files', 'ops_messages', 'ops_activity'])
        channel.on('postgres_changes' as never, { event: '*', schema: 'public', table } as never, soon as never);
      channel.subscribe((status: string) => setLive(status === 'SUBSCRIBED'));
    } catch {
      setLive(false);
    }
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.clearTimeout(timer.current);
      if (channel) supabase?.removeChannel(channel);
    };
  }, [enabled, load, soon]);

  // without live updates, refresh every 15 seconds while the page is visible
  useEffect(() => {
    if (!enabled || live) return;
    const t = window.setInterval(() => document.visibilityState === 'visible' && load(), 15_000);
    return () => window.clearInterval(t);
  }, [enabled, live, load]);

  return { data, setData, loading, error, live, reload: load };
}

// ---------------- team calls: a meeting link posted in team chat ----------------
/** the estemsol room on Bringether, offered as a quick choice */
export const CALL_URL = 'https://brigether.cc.cd/r/?c=ESTEMSOL';
/** a call message starts with 📹 and holds the meeting link (older Jitsi links too) */
export const CALL_RE = /https:\/\/[^\s<>"]+/;
export const callLink = (body: string) => (body.startsWith('📹') ? body.match(CALL_RE)?.[0] || null : null);
export const isBringether = (url: string) => /^https:\/\/([a-z0-9-]+\.)?brigether\.cc\.cd(\/|$)/i.test(url);
/** the most recent call started in team chat in the last 90 minutes */
export const activeCall = (chat: Message[]) => {
  for (let i = chat.length - 1; i >= 0; i--) {
    const m = chat[i];
    if (Date.now() - new Date(m.created_at).getTime() > 90 * 60_000) return null;
    const u = callLink(m.body);
    if (u) return { url: u, by: m.author_id, at: m.created_at, topic: m.body.split('\n')[0].replace(/^📹\s*(Team call|I started a team call\.?)\s*:?\s*/i, '').replace(CALL_RE, '').replace(/Join here:?\s*$/i, '').trim() };
  }
  return null;
};

// ---------------- who is online (Supabase Realtime presence) ----------------
/** admins with the admin dashboard open right now; null when presence is not available */
export const useOnline = (me: string | null, enabled: boolean) => {
  const [online, setOnline] = useState<string[] | null>(null);
  useEffect(() => {
    if (!supabase || !enabled || !me) return;
    let ch: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;
    try {
      ch = supabase.channel('ops-online', { config: { presence: { key: me } } });
      ch.on('presence' as never, { event: 'sync' } as never, (() => setOnline(Object.keys(ch!.presenceState()))) as never);
      ch.subscribe((status: string) => {
        if (status === 'SUBSCRIBED') ch!.track({ since: new Date().toISOString() });
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') setOnline(null);
      });
    } catch {
      setOnline(null);
    }
    return () => {
      if (ch) supabase?.removeChannel(ch);
    };
  }, [me, enabled]);
  return online;
};
