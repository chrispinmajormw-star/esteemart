import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowDown, Building2, CheckCircle2, ChevronDown, Pencil, FileDown, FileText, FolderOpen, Video, KanbanSquare, LayoutDashboard, Lightbulb, Loader2, MessagesSquare, Pin, PinOff, Plus, Radio, Target, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import {
  AREAS, GOAL_STATUS, POINT_KIND, TASK_STATUS, CALL_URL, activeCall, ago, fmtDay, goalProgress, isBringether, isOverdue, quarterLabel, today, useOps,
  type OpsArea, type OpsData, type Point, type Task,
} from './data';
import { Avatar, Comments, Composer, Drawer, MessageBody, bG, bP, colorOf, field, fieldAuto, lbl, memberName } from './common';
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

interface Ctx { data: OpsData; me: string; isOwner: boolean; reload: () => void; online?: string[] | null }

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
          <label className="flex items-center gap-2 text-[13.5px] mt-5"><input type="checkbox" checked={!!p.pinned} onChange={(e) => setP({ ...p, pinned: e.target.checked })} className="accent-[var(--accent-ink)]" /> Pin to the top</label>
          {(p.kind === 'issue' || p.kind === 'idea') && (
            <label className="flex items-center gap-2 text-[13.5px] mt-5"><input type="checkbox" checked={!!p.resolved} onChange={(e) => setP({ ...p, resolved: e.target.checked })} className="accent-[var(--accent-ink)]" /> {p.kind === 'issue' ? 'Resolved' : 'Done with'}</label>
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
        <label className="flex items-center gap-1.5 text-[13px] text-slate-600"><input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} className="accent-[var(--accent-ink)]" /> Show resolved</label>
        <button type="button" className={`${bP} ml-auto`} onClick={() => setOpen({ kind: kind || 'idea' })}><Plus className="w-4 h-4" /> New point</button>
      </div>
      <ul className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
        {list.map((p) => {
          const n = data.comments.filter((c) => c.ref_type === 'point' && c.ref_id === p.id).length;
          return (
            <li key={p.id} className={`bg-white border ${p.pinned ? 'border-accent' : 'border-slate-200'} flex flex-col`}>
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
                <button type="button" onClick={() => pin(p)} className="ml-auto p-1 hover:text-accent-ink" aria-label={p.pinned ? 'Unpin' : 'Pin'} title={p.pinned ? 'Unpin' : 'Pin'}>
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
/** WhatsApp-style bubbles: yours on the right, everyone else's on the left with their name */
const Bubbles: React.FC<Ctx & { compact?: boolean }> = ({ data, me, isOwner, reload, online, compact }) => {
  const [editing, setEditing] = useState<string | null>(null);
  const [text, setText] = useState('');
  const team = data.team;
  let lastDay = '';
  return (
    <ul className="space-y-1">
      {data.chat.map((m, i) => {
        const day = new Date(m.created_at).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
        const sep = day !== lastDay;
        lastDay = day;
        const prev = data.chat[i - 1];
        const mine = m.author_id === me;
        // a new group when the writer changes, the day changes or 5 minutes pass
        const head = sep || !prev || prev.author_id !== m.author_id || new Date(m.created_at).getTime() - new Date(prev.created_at).getTime() > 5 * 60_000;
        const time = new Date(m.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
        return (
          <li key={m.id}>
            {sep && <p className="text-center my-3"><span className="px-3 py-1 text-[11.5px] font-semibold text-slate-500 bg-white/80 border border-slate-200">{day}</span></p>}
            <div className={`group flex items-end gap-2 ${mine ? 'justify-end' : 'justify-start'} ${head ? 'mt-3' : ''}`}>
              {!mine && <span className="w-[30px] shrink-0">{head && <Avatar team={team} id={m.author_id} size={30} online={!!online?.includes(m.author_id || '')} />}</span>}
              {mine && (isOwner || mine) && editing !== m.id && (
                <span className="flex gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 self-center">
                  <button type="button" aria-label="Edit message" className="p-1 text-slate-400 hover:text-accent-ink" onClick={() => { setEditing(m.id); setText(m.body); }}><Pencil className="w-3.5 h-3.5" /></button>
                  <button type="button" aria-label="Delete message" className="p-1 text-slate-400 hover:text-rose-600" onClick={async () => { if (!window.confirm('Delete this message?')) return; await supabase!.from('ops_messages').delete().eq('id', m.id); reload(); }}><Trash2 className="w-3.5 h-3.5" /></button>
                </span>
              )}
              <div className={`relative ${compact ? 'max-w-[85%]' : 'max-w-[75%]'} px-3 pt-1.5 pb-1 shadow-sm ${mine ? 'bg-accent text-on-accent' : 'bg-white border border-slate-200'}`}>
                {!mine && head && <p className="text-[12.5px] font-bold mb-0.5" style={{ color: colorOf(team, m.author_id) }}>{memberName(team, m.author_id)}</p>}
                {editing === m.id ? (
                  <form className="flex gap-1.5 py-1" onSubmit={async (e) => { e.preventDefault(); if (!text.trim()) return; await supabase!.from('ops_messages').update({ body: text.trim() }).eq('id', m.id); setEditing(null); reload(); }}>
                    <input autoFocus className={`${field} text-slate-800`} value={text} onChange={(e) => setText(e.target.value)} maxLength={4000} aria-label="Edit message" />
                    <button type="submit" className="px-2 bg-white text-accent-ink text-[13px] font-semibold">Save</button>
                    <button type="button" className="px-2 text-[13px]" onClick={() => setEditing(null)}>Cancel</button>
                  </form>
                ) : (
                  <MessageBody body={m.body} light={mine} />
                )}
                <p className={`text-right text-[10.5px] leading-tight mt-0.5 ${mine ? 'text-white/75' : 'text-slate-400'}`} title={new Date(m.created_at).toLocaleString()}>{m.edited_at ? 'edited · ' : ''}{time}</p>
              </div>
              {!mine && isOwner && editing !== m.id && (
                <button type="button" aria-label="Delete message" className="p-1 text-slate-400 hover:text-rose-600 opacity-0 group-hover:opacity-100 focus:opacity-100 self-center" onClick={async () => { if (!window.confirm('Delete this message?')) return; await supabase!.from('ops_messages').delete().eq('id', m.id); reload(); }}><Trash2 className="w-3.5 h-3.5" /></button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
};

const Chat: React.FC<Ctx & { full?: boolean }> = (ctx) => {
  const { data, me, online, full = true } = ctx;
  const box = React.useRef<HTMLDivElement>(null);
  const [atEnd, setAtEnd] = useState(true);
  const [fresh, setFresh] = useState(0);
  const last = data.chat[data.chat.length - 1];
  const first = React.useRef(true);
  // the box is laid out bottom-up, so the browser keeps it on the newest message by itself;
  // scrollTop is 0 at the newest message and negative further up. Only this box scrolls, never the page.
  const toEnd = (smooth = false) => {
    box.current?.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
    setFresh(0);
  };
  useEffect(() => {
    if (!last) return;
    if (first.current || atEnd || last.author_id === me) {
      first.current = false;
      toEnd();
    } else setFresh((n) => n + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last?.id]);
  const onScroll = () => {
    const el = box.current;
    if (!el) return;
    const end = Math.abs(el.scrollTop) < 60;
    setAtEnd(end);
    if (end) setFresh(0);
  };
  const here = online ? data.team.filter((m) => online.includes(m.id)) : [];
  // the full chat fills the rest of the screen exactly, so the message box is always in view
  const wrap = React.useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  useEffect(() => {
    if (!full) return;
    const fit = () => {
      const el = wrap.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      setHeight(Math.max(380, window.innerHeight - top - 24));
    };
    fit();
    window.addEventListener('resize', fit);
    const t = window.setTimeout(fit, 300); // after the call bar and fonts settle
    return () => {
      window.removeEventListener('resize', fit);
      window.clearTimeout(t);
    };
  }, [full, data.chat.length]);
  return (
    <div ref={wrap} className={`bg-white border border-slate-200 flex flex-col ${full ? '' : 'h-[360px]'}`} style={full ? { height: height ?? 'calc(100vh - 250px)' } : undefined}>
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-slate-200">
        <MessagesSquare className="w-4 h-4 text-accent-ink shrink-0" />
        <div className="min-w-0">
          <h3 className="text-[14px] font-bold text-[#0B1220] leading-tight">Team chat</h3>
          {online && <p className="text-[11.5px] text-emerald-700 truncate">{here.some((m) => m.id !== me) ? `Online: ${here.map((m) => (m.id === me ? 'you' : m.name.split(' ')[0])).join(', ')}` : 'Only you are online'}</p>}
        </div>
        <div className="ml-auto flex -space-x-1">{data.team.map((m) => <Avatar key={m.id} team={data.team} id={m.id} size={24} online={!!online?.includes(m.id)} />)}</div>
      </div>
      <div className="relative flex-1 min-h-0">
        <div ref={box} onScroll={onScroll} className="absolute inset-0 overflow-y-auto flex flex-col-reverse px-3 sm:px-4 py-3 bg-[#EEF3F8]">
          <div>
            {data.chat.length === 0 ? (
              <p className="text-center text-[13.5px] text-slate-400 py-10">No messages yet. Say hello to the team.</p>
            ) : (
              <Bubbles {...ctx} compact={!full} />
            )}
          </div>
        </div>
        {!atEnd && (
          <button type="button" onClick={() => toEnd(true)} className="absolute right-4 bottom-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 shadow text-[12.5px] font-semibold text-[#071C41]">
            <ArrowDown className="w-3.5 h-3.5" /> {fresh ? `${fresh} new` : 'Latest'}
          </button>
        )}
      </div>
      <div className="border-t border-slate-200 p-3">
        <Composer placeholder="Message all admins (Enter to send, Shift+Enter for a new line)" onSent={ctx.reload} />
      </div>
    </div>
  );
};

// ---------------- posting a meeting link ----------------
const CallDialog: React.FC<{ onClose: () => void; onPosted: () => void }> = ({ onClose, onPosted }) => {
  const [url, setUrl] = useState('');
  const [topic, setTopic] = useState('');
  const [openIt, setOpenIt] = useState(true);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const post = async (e: React.FormEvent) => {
    e.preventDefault();
    const link = url.trim();
    if (!/^https:\/\/\S+$/.test(link)) return setErr('Paste the full meeting link, starting with https://');
    if (openIt) window.open(link, '_blank', 'noopener'); // while the click still counts, so pop-up blockers allow it
    setBusy(true);
    const body = `📹 Team call${topic.trim() ? `: ${topic.trim()}` : ''}\n${link}`;
    const { error } = await supabase!.from('ops_messages').insert({ body, ref_type: '', ref_id: null });
    setBusy(false);
    if (error) return setErr(`The link could not be posted in team chat: ${error.message}`);
    onPosted();
    onClose();
  };
  return (
    <Drawer title="Start a team call" onClose={onClose}>
      <form onSubmit={post} className="space-y-4">
        <p className="text-[13.5px] text-slate-600">Create the meeting in Bringether, then paste its link here. It is posted in team chat with a <b>Join the call</b> button, and everyone sees a "call is on" bar.</p>
        <div>
          <label className={lbl} htmlFor="call-url">Meeting link</label>
          <input id="call-url" autoFocus className={field} value={url} onChange={(e) => { setUrl(e.target.value); setErr(''); }} placeholder="https://brigether.cc.cd/r/?c=…" inputMode="url" />
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px]">
            <button type="button" className="font-semibold text-accent-ink hover:underline" onClick={() => setUrl(CALL_URL)}>Use our estemsol room</button>
            <a href="https://brigether.cc.cd/" target="_blank" rel="noopener noreferrer" className="font-semibold text-accent-ink hover:underline">Open Bringether to create a meeting</a>
          </div>
          {url.trim() && /^https:\/\/\S+$/.test(url.trim()) && !isBringether(url.trim()) && <p className="mt-1.5 text-[12px] text-amber-700">This is not a Bringether link. That's fine if you are using another meeting app this time.</p>}
        </div>
        <div>
          <label className={lbl} htmlFor="call-topic">What is it about? (optional)</label>
          <input id="call-topic" className={field} value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={140} placeholder="e.g. Q1 budget review, at 3 pm" />
        </div>
        <label className="flex items-center gap-2 text-[13.5px]"><input type="checkbox" checked={openIt} onChange={(e) => setOpenIt(e.target.checked)} className="accent-[var(--accent-ink)]" /> Open the meeting for me now</label>
        {err && <p role="alert" className="text-[13px] text-rose-600">{err}</p>}
        <button type="submit" className={bP} disabled={busy}><Video className="w-4 h-4" /> Post the link</button>
      </form>
    </Drawer>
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

/** one Overview card: a fixed height, the title on top, the list scrolls inside */
const Card: React.FC<{ title: React.ReactNode; action?: React.ReactNode; tone?: string; children: React.ReactNode; className?: string }> = ({ title, action, tone = '', children, className = '' }) => (
  <section className={`bg-white border border-slate-200 flex flex-col h-[360px] min-w-0 ${className}`}>
    <h3 className={`flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 text-[14px] font-bold text-[#0B1220] shrink-0 ${tone}`}>
      <span className="flex items-center gap-2 min-w-0 truncate">{title}</span>
      {action}
    </h3>
    <div className="relative flex-1 min-h-0 overflow-y-auto">{children}</div>
  </section>
);
const CardLink: React.FC<{ onClick: () => void; children: React.ReactNode }> = ({ onClick, children }) => (
  <button type="button" className="shrink-0 text-[12.5px] font-semibold text-accent-ink hover:underline" onClick={onClick}>{children}</button>
);
const Quiet: React.FC<{ children: React.ReactNode }> = ({ children }) => <p className="px-4 py-6 text-[13.5px] text-slate-400">{children}</p>;

const Overview: React.FC<Ctx & { go: (s: Sub, id?: string) => void }> = (ctx) => {
  const { data, me, go } = ctx;
  const [task, setTask] = useState<Partial<Task> | null>(null);
  const mine = data.tasks.filter((t) => t.assignee === me && t.status !== 'done' && !isOverdue(t)).sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999'));
  const overdue = data.tasks.filter(isOverdue).sort((a, b) => (a.due_date || '').localeCompare(b.due_date || ''));
  const myOpen = data.tasks.filter((t) => t.assignee === me && t.status !== 'done').length;
  const weekAhead = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
  const dueSoon = data.tasks.filter((t) => t.status !== 'done' && t.due_date && t.due_date >= today() && t.due_date <= weekAhead);
  const activeGoals = data.goals.filter((g) => g.status !== 'done' && g.status !== 'dropped').sort((a, b) => (a.target_date || '9999').localeCompare(b.target_date || '9999'));
  const pinned = data.points.filter((p) => !p.resolved && (p.pinned || p.kind === 'issue')).sort((a, b) => Number(b.pinned) - Number(a.pinned));
  const openIssues = data.points.filter((p) => p.kind === 'issue' && !p.resolved).length;
  const files = [...data.files].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 12);

  const stat = (label: string, value: number, s: Sub, tone = 'text-[#0B1220]') => (
    <button type="button" onClick={() => go(s)} className="bg-white border border-slate-200 hover:border-accent px-4 py-3.5 text-left">
      <span className={`block text-[26px] font-bold leading-none ${tone}`}>{value}</span>
      <span className="block mt-1.5 text-[12.5px] text-slate-500">{label}</span>
    </button>
  );
  const taskRow = (t: Task, late: boolean) => (
    <li key={t.id}>
      <button type="button" onClick={() => setTask(t)} className="w-full text-left flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50">
        <span className={`w-2 h-2 shrink-0 ${late ? 'bg-rose-500' : t.status === 'todo' ? 'bg-slate-300' : 'bg-sky-500'}`} aria-hidden="true" />
        <span className="flex-1 min-w-0">
          <span className="block text-[13.5px] text-[#0B1220] truncate">{t.title}</span>
          <span className="block text-[11.5px] text-slate-500 truncate">{TASK_STATUS[t.status]}{t.assignee && t.assignee !== me ? ` · ${memberName(data.team, t.assignee)}` : ''}</span>
        </span>
        {t.due_date && <span className={`text-[12px] shrink-0 ${late ? 'text-rose-600 font-semibold' : 'text-slate-500'}`}>{fmtDay(t.due_date)}</span>}
      </button>
    </li>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {stat('My open tasks', myOpen, 'tasks')}
        {stat('Late tasks', overdue.length, 'tasks', overdue.length ? 'text-rose-600' : undefined)}
        {stat('Due in the next 7 days', dueSoon.length, 'tasks')}
        {stat('Active goals', activeGoals.length, 'goals')}
        {stat('Open issues', openIssues, 'points', openIssues ? 'text-amber-700' : undefined)}
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        <Card title="Tasks to look at" action={<CardLink onClick={() => setTask({ assignee: me })}>+ Add</CardLink>}>
          {overdue.length === 0 && mine.length === 0 ? (
            <Quiet>Nothing late and nothing assigned to you. Pick something from the board.</Quiet>
          ) : (
            <>
              {overdue.length > 0 && (
                <>
                  <p className="flex items-center gap-1.5 px-4 pt-3 pb-1 text-[11.5px] font-bold text-rose-700"><AlertTriangle className="w-3.5 h-3.5" /> Late ({overdue.length})</p>
                  <ul className="divide-y divide-slate-100">{overdue.map((t) => taskRow(t, true))}</ul>
                </>
              )}
              {mine.length > 0 && (
                <>
                  <p className="px-4 pt-3 pb-1 text-[11.5px] font-bold text-slate-500">Assigned to me ({mine.length})</p>
                  <ul className="divide-y divide-slate-100">{mine.map((t) => taskRow(t, false))}</ul>
                </>
              )}
            </>
          )}
        </Card>

        <Card title="Goals" action={<CardLink onClick={() => go('goals')}>Timeline</CardLink>}>
          {activeGoals.length === 0 ? <Quiet>No goals yet. Set the team's first goal.</Quiet> : (
            <ul className="divide-y divide-slate-100">
              {activeGoals.map((g) => {
                const pct = goalProgress(g, data.tasks);
                return (
                  <li key={g.id}>
                    <button type="button" onClick={() => go('goals')} className="w-full text-left px-4 py-3 hover:bg-slate-50">
                      <span className="flex items-center gap-2">
                        <span className="flex-1 min-w-0 text-[13.5px] font-semibold text-[#0B1220] truncate">{g.title}</span>
                        <span className={`px-1.5 py-0.5 text-[11px] font-bold shrink-0 ${GOAL_STATUS[g.status][1]}`}>{GOAL_STATUS[g.status][0]}</span>
                      </span>
                      <span className="mt-2 flex items-center gap-2">
                        <span className="flex-1 h-1.5 bg-slate-100"><span className="block h-1.5 bg-accent" style={{ width: `${pct}%` }} /></span>
                        <span className="text-[12px] text-slate-500 shrink-0 w-[92px] text-right">{pct}%{g.target_date ? ` · ${quarterLabel(g.target_date)}` : ''}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <div className="md:col-span-2 xl:col-span-1 min-w-0">
          <Chat {...ctx} full={false} />
        </div>

        <Card title="Pinned points and open issues" action={<CardLink onClick={() => go('points')}>All points</CardLink>}>
          {pinned.length === 0 ? <Quiet>Pin important decisions and announcements so everyone sees them here.</Quiet> : (
            <ul className="divide-y divide-slate-100">
              {pinned.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => go('points')} className="w-full text-left flex items-start gap-2 px-4 py-2.5 hover:bg-slate-50">
                    <span className={`px-1.5 py-0.5 text-[11px] font-bold shrink-0 ${POINT_KIND[p.kind][1]}`}>{POINT_KIND[p.kind][0]}</span>
                    <span className="min-w-0 text-[13.5px] text-[#0B1220] leading-snug">{p.title}</span>
                    {p.pinned && <Pin className="w-3.5 h-3.5 ml-auto mt-0.5 shrink-0 text-accent-ink" aria-label="Pinned" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Recent files" action={<CardLink onClick={() => go('files')}>All files</CardLink>}>
          {files.length === 0 ? <Quiet>No files yet. Share PDFs, Word, PowerPoint or Drive links under Files.</Quiet> : (
            <ul className="divide-y divide-slate-100">
              {files.map((f) => (
                <li key={f.id}>
                  <button type="button" onClick={() => go('files', f.id)} className="w-full text-left flex items-center gap-2.5 px-4 py-2 hover:bg-slate-50">
                    <FileBadge f={f} size={28} />
                    <span className="flex-1 min-w-0">
                      <span className="block text-[13.5px] truncate">{f.title}</span>
                      <span className="block text-[11.5px] text-slate-500 truncate">{memberName(data.team, f.updated_by)} · {ago(f.updated_at)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Recent activity" className="md:col-span-2 xl:col-span-1">
          {data.activity.length === 0 ? <Quiet>Changes by any admin show up here.</Quiet> : (
            <ul className="divide-y divide-slate-100">
              {data.activity.slice(0, 40).map((a) => {
                const act = describe(a.verb, a.ref_type);
                return (
                  <li key={a.id} className="flex items-start gap-2.5 px-4 py-2.5">
                    <Avatar team={data.team} id={a.actor_id} size={22} />
                    <p className="flex-1 min-w-0 text-[13px] text-slate-700 leading-snug">
                      <strong className="font-semibold">{memberName(data.team, a.actor_id)}</strong> {act.verb} {REF[a.ref_type] ? `the ${REF[a.ref_type]}` : ''}{' '}
                      {(a.ref_type === 'doc' || (a.ref_type === 'file' && data.files.some((f) => f.id === a.ref_id))) && a.verb !== 'deleted' && a.ref_id ? (
                        <button type="button" className="font-semibold text-accent-ink hover:underline" onClick={() => go(a.ref_type === 'doc' ? 'plans' : 'files', a.ref_id!)}>{a.title}</button>
                      ) : (
                        <span className="font-semibold">{a.title}</span>
                      )}
                      {act.to && <> to <strong className="font-semibold">{act.to}</strong></>}
                      <span className="block text-[11.5px] text-slate-400">{ago(a.created_at)}</span>
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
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
            <FileText className="w-4 h-4 mt-0.5 text-accent-ink shrink-0" />
            <span><span className="block text-[13.5px] font-semibold text-[#0B1220]">Operations Plus report</span><span className="block text-[12px] text-slate-500">Goals, timeline, tasks, plans, points and files, branded</span></span>
          </a>
          <a role="menuitem" href="company-profile.html" target="_blank" rel="noopener noreferrer" className={`${item} border-t border-slate-100`} onClick={() => setOpen(false)}>
            <Building2 className="w-4 h-4 mt-0.5 text-accent-ink shrink-0" />
            <span><span className="block text-[13.5px] font-semibold text-[#0B1220]">Company profile</span><span className="block text-[12px] text-slate-500">Made from the website's content: about, divisions, services, work, team, contact</span></span>
          </a>
        </div>
      )}
    </div>
  );
};

// ---------------- the panel ----------------
export const OpsPlusPanel: React.FC<{ me: string; isOwner: boolean; onUnread?: (n: number) => void; online?: string[] | null }> = ({ me, isOwner, onUnread, online = null }) => {
  const { data, loading, error, live, reload } = useOps(true);
  const [sub, setSub] = useState<Sub>(() => {
    const s = new URLSearchParams(window.location.hash.split('?')[1] || '').get('view') as Sub | null;
    return s && SUBS.some((x) => x.id === s) ? s : 'overview';
  });
  const [openPlan, setOpenPlan] = useState<string | null>(null);
  const [openFile, setOpenFile] = useState<string | null>(null);
  const [calling, setCalling] = useState(false);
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
  // team call: post a meeting link in team chat
  const call = activeCall(data.chat);
  const ctx = { data, me, isOwner, reload, online };
  const meName = data.team.find((m) => m.id === me)?.name;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-3">
        <p className="flex-1 min-w-[260px] text-[13.5px] text-slate-500">Shared by all admins, owner and secondary admins alike{meName ? `. Signed in as ${meName}` : ''}.</p>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
          <div className="flex -space-x-1.5" aria-label="Admin team">
            {data.team.map((m) => (
              <span key={m.id} title={`${m.name} (${m.role === 'owner' ? 'Owner' : 'Admin'})${online?.includes(m.id) ? ', online' : ''}`}><Avatar team={data.team} id={m.id} size={30} online={!!online?.includes(m.id)} /></span>
            ))}
          </div>
          {online && <span className="text-[12px] font-semibold text-emerald-700">{online.filter((id) => data.team.some((m) => m.id === id)).length} online</span>}
          <span className={`inline-flex items-center gap-1 text-[12px] font-semibold ${live ? 'text-emerald-700' : 'text-slate-500'}`} title={live ? 'Changes by other admins appear instantly' : 'Refreshing every 15 seconds'}>
            <Radio className="w-3.5 h-3.5" /> {live ? 'Live' : 'Auto refresh'}
          </span>
          {!error && !loading && <PdfMenu />}
          {!error && !loading && (
            <button type="button" className={bP} onClick={() => setCalling(true)} title="Post a Bringether meeting link in team chat">
              <Video className="w-4 h-4" /> Start team call
            </button>
          )}
        </div>
      </div>
      {call && (
        <div className="mb-3 flex flex-wrap items-center gap-3 border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-[13.5px] text-emerald-900" role="status">
          <Video className="w-4 h-4 shrink-0" />
          <span className="flex-1 min-w-[200px]"><strong>{call.by === me ? 'You' : memberName(data.team, call.by)}</strong> started a team call {ago(call.at)}{call.topic ? `: ${call.topic}` : ''}.</span>
          <a href={call.url} target="_blank" rel="noopener noreferrer" className={`${bP} py-1.5`}>Join the call</a>
        </div>
      )}
      {calling && <CallDialog onClose={() => setCalling(false)} onPosted={reload} />}

      <nav className="relative flex overflow-x-auto border-b border-slate-200 mb-5 -mx-1" aria-label="Operations Plus sections">
        {SUBS.map((s) => {
          const n = s.id === 'chat' ? unread : s.id === 'tasks' ? data.tasks.filter((t) => t.assignee === me && t.status !== 'done').length : 0;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setSub(s.id)}
              aria-current={sub === s.id ? 'page' : undefined}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 text-[13.5px] font-semibold border-b-2 -mb-px ${sub === s.id ? 'border-accent text-[#071C41]' : 'border-transparent text-slate-500 hover:text-[#071C41]'}`}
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
        <div className="py-20 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-accent-ink" /></div>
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

