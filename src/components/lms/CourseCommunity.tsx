import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  EyeOff,
  Loader2,
  Lock,
  Megaphone,
  MessageSquarePlus,
  MessagesSquare,
  Pencil,
  Pin,
  Trash2,
  Unlock,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { Announcement, lmsError, Post, rpc, Thread, timeAgo } from '../../lib/lms';
import { Prose } from './BlockView';
import { RichText } from './RichText';

// =====================================================================
// Course announcements and the course discussion, used in the course
// player (students) and the course builder (instructors: write,
// pin, lock, hide, delete). Reading rules are in the database.
// =====================================================================

const input = 'w-full px-3.5 py-2.5 rounded-xl border border-[#D6E4F3] text-[14.5px] bg-white focus:outline-none focus:border-[#0690CF] focus:ring-2 focus:ring-sky-100';

// ---------------------------------------------------------------------
// Announcements
// ---------------------------------------------------------------------
export const Announcements: React.FC<{ course: string; teacher: boolean }> = ({ course, teacher }) => {
  const [list, setList] = useState<Announcement[] | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<Partial<Announcement> | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    supabase!
      .from('lms_announcements')
      .select('*')
      .eq('course_id', course)
      .order('pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .then(({ data, error: e }) => (e ? setError(lmsError(e)) : setList((data as Announcement[]) || [])));
  }, [course]);
  useEffect(load, [load]);

  const save = async () => {
    if (!editing?.title?.trim()) return setError('Please give the announcement a title.');
    setBusy(true);
    setError('');
    const row = { title: editing.title.trim(), body: editing.body || '', pinned: !!editing.pinned };
    const q = editing.id
      ? supabase!.from('lms_announcements').update(row).eq('id', editing.id)
      : supabase!.from('lms_announcements').insert({ ...row, course_id: course });
    const { error: e } = await q;
    setBusy(false);
    if (e) return setError(lmsError(e));
    setEditing(null);
    load();
  };
  const remove = async (a: Announcement) => {
    if (!window.confirm(`Delete "${a.title}"?`)) return;
    const { error: e } = await supabase!.from('lms_announcements').delete().eq('id', a.id);
    if (e) return setError(lmsError(e));
    load();
  };

  return (
    <div className="space-y-4">
      {teacher && !editing && (
        <button type="button" onClick={() => setEditing({ title: '', body: '', pinned: false })} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0690CF] text-white text-[14px] font-semibold cursor-pointer">
          <Megaphone className="w-4 h-4" /> New announcement
        </button>
      )}
      {teacher && editing && (
        <div className="rounded-2xl border border-[#DCE6F2] bg-white p-5 space-y-3">
          <input className={input} value={editing.title || ''} onChange={(e) => setEditing({ ...editing, title: e.target.value })} placeholder="Title, e.g. Week 2 starts on Monday" aria-label="Announcement title" />
          <RichText value={editing.body || ''} onChange={(body) => setEditing({ ...editing, body })} placeholder="Your message to the class" compact />
          <label className="flex items-center gap-2 text-[14px] text-[#071C41]">
            <input type="checkbox" checked={!!editing.pinned} onChange={(e) => setEditing({ ...editing, pinned: e.target.checked })} className="w-4 h-4 accent-[#0690CF]" />
            Keep at the top
          </label>
          <p className="text-[12.5px] text-slate-500">{editing.id ? 'Editing does not send a new notification.' : 'Every enrolled student is notified (in the app, and on WhatsApp if they switched it on).'}</p>
          <div className="flex gap-2">
            <button type="button" onClick={save} disabled={busy} className="px-4 py-2.5 rounded-xl bg-[#071C41] text-white text-[14px] font-semibold cursor-pointer disabled:opacity-60">
              {busy ? 'Saving…' : editing.id ? 'Save changes' : 'Post announcement'}
            </button>
            <button type="button" onClick={() => setEditing(null)} className="px-4 py-2.5 rounded-xl text-[14px] font-semibold text-slate-600 cursor-pointer">
              Cancel
            </button>
          </div>
        </div>
      )}
      {error && <p className="text-[14px] text-rose-600">{error}</p>}
      {!list ? (
        <Loader2 className="w-6 h-6 animate-spin text-[#0690CF]" />
      ) : list.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-[#C9D7E8] p-8 text-center text-[14px] text-slate-500">
          {teacher ? 'No announcements yet. Use them for schedule changes, reminders and course news.' : 'No announcements from your instructor yet.'}
        </p>
      ) : (
        list.map((a) => (
          <article key={a.id} className="rounded-2xl border border-[#DCE6F2] bg-white p-5">
            <header className="flex items-start gap-3">
              <span className="w-9 h-9 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                <Megaphone className="w-4.5 h-4.5" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="font-display font-semibold text-[16px] text-[#071C41]">
                  {a.pinned && <Pin className="inline w-3.5 h-3.5 mr-1 text-amber-600" aria-label="Pinned" />}
                  {a.title}
                </h3>
                <p className="text-[12.5px] text-slate-500">
                  {a.author_name} · {timeAgo(a.created_at)}
                </p>
              </div>
              {teacher && (
                <div className="flex gap-1">
                  <button type="button" onClick={() => setEditing(a)} aria-label="Edit" className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => remove(a)} aria-label="Delete" className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </header>
            {a.body && <Prose html={a.body} className="mt-3 lms-prose-tight" />}
          </article>
        ))
      )}
    </div>
  );
};

// ---------------------------------------------------------------------
// Discussion
// ---------------------------------------------------------------------
const Badge: React.FC<{ role: 'student' | 'instructor' }> = ({ role }) =>
  role === 'instructor' ? <span className="px-1.5 py-0.5 rounded bg-[#071C41] text-white text-[10.5px] font-bold">Instructor</span> : null;

export const Discussion: React.FC<{ course: string; teacher: boolean; me?: string; items?: { id: string; title: string }[] }> = ({ course, teacher, me, items = [] }) => {
  const [threads, setThreads] = useState<Thread[] | null>(null);
  const [open, setOpen] = useState<Thread | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [asking, setAsking] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [about, setAbout] = useState('');
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'all' | 'open' | 'mine'>('all');
  const [uid, setUid] = useState(me || '');

  useEffect(() => {
    if (!uid) supabase?.auth.getSession().then(({ data }) => setUid(data.session?.user.id || ''));
  }, [uid]);

  const load = useCallback(async () => {
    const { data, error: e } = await supabase!
      .from('lms_threads')
      .select('*')
      .eq('course_id', course)
      .order('pinned', { ascending: false })
      .order('last_post_at', { ascending: false })
      .limit(200);
    if (e) return setError(lmsError(e));
    setThreads((data as Thread[]) || []);
  }, [course]);
  useEffect(() => {
    load();
  }, [load]);

  const openThread = useCallback(async (t: Thread) => {
    setOpen(t);
    setReply('');
    setError('');
    const { data } = await supabase!.from('lms_posts').select('*').eq('thread_id', t.id).order('created_at', { ascending: true });
    setPosts((data as Post[]) || []);
  }, []);

  const ask = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await rpc('lms_new_thread', { p_course: course, p_item: about || null, p_title: title, p_body: body });
      setTitle('');
      setBody('');
      setAbout('');
      setAsking(false);
      await load();
    } catch (err) {
      setError(lmsError(err));
    } finally {
      setBusy(false);
    }
  };
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!open) return;
    setBusy(true);
    setError('');
    try {
      await rpc('lms_reply', { p_thread: open.id, p_body: reply });
      setReply('');
      await load();
      const { data } = await supabase!.from('lms_threads').select('*').eq('id', open.id).maybeSingle();
      await openThread((data as Thread) || open);
    } catch (err) {
      setError(lmsError(err));
    } finally {
      setBusy(false);
    }
  };
  const moderate = async (kind: 'thread' | 'post', id: string, action: string) => {
    if (action === 'delete' && !window.confirm('Delete this for everyone?')) return;
    try {
      await rpc('lms_moderate', { p_kind: kind, p_id: id, p_action: action });
      await load();
      if (kind === 'thread' && action === 'delete') return setOpen(null);
      if (open) {
        const { data } = await supabase!.from('lms_threads').select('*').eq('id', open.id).maybeSingle();
        if (data) await openThread(data as Thread);
      }
    } catch (err) {
      setError(lmsError(err));
    }
  };

  // ---------- one discussion ----------
  if (open) {
    return (
      <div className="space-y-4">
        <button type="button" onClick={() => setOpen(null)} className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#0690CF] cursor-pointer">
          <ArrowLeft className="w-4 h-4" /> All discussions
        </button>
        <article className="rounded-2xl border border-[#DCE6F2] bg-white p-5">
          <div className="flex flex-wrap items-start gap-2">
            <h3 className="flex-1 font-display font-semibold text-[18px] text-[#071C41]">{open.title}</h3>
            {open.answered && <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[12px] font-semibold"><CheckCircle2 className="w-3.5 h-3.5" /> Answered</span>}
            {open.locked && <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-slate-100 text-slate-600 text-[12px] font-semibold"><Lock className="w-3.5 h-3.5" /> Locked</span>}
            {open.hidden && <span className="px-2 py-1 rounded-full bg-rose-50 text-rose-600 text-[12px] font-semibold">Hidden</span>}
          </div>
          <p className="mt-1 flex items-center gap-2 text-[12.5px] text-slate-500">
            {open.author_name} <Badge role={open.author_role} /> · {timeAgo(open.created_at)}
            {open.item_id && items.find((i) => i.id === open.item_id) && <> · about “{items.find((i) => i.id === open.item_id)!.title}”</>}
          </p>
          {open.body && <p className="mt-3 text-[14.5px] text-[#1F2E4A] whitespace-pre-line">{open.body}</p>}
          {teacher && (
            <div className="mt-4 flex flex-wrap gap-2 text-[12.5px]">
              <button type="button" onClick={() => moderate('thread', open.id, open.pinned ? 'unpin' : 'pin')} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DCE6F2] cursor-pointer"><Pin className="w-3.5 h-3.5" /> {open.pinned ? 'Unpin' : 'Pin'}</button>
              <button type="button" onClick={() => moderate('thread', open.id, open.locked ? 'unlock' : 'lock')} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DCE6F2] cursor-pointer">{open.locked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />} {open.locked ? 'Unlock' : 'Lock'}</button>
              {!open.answered && <button type="button" onClick={() => moderate('thread', open.id, 'answered')} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DCE6F2] cursor-pointer"><CheckCircle2 className="w-3.5 h-3.5" /> Mark answered</button>}
              <button type="button" onClick={() => moderate('thread', open.id, open.hidden ? 'unhide' : 'hide')} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DCE6F2] cursor-pointer"><EyeOff className="w-3.5 h-3.5" /> {open.hidden ? 'Show' : 'Hide'}</button>
              <button type="button" onClick={() => moderate('thread', open.id, 'delete')} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /> Delete</button>
            </div>
          )}
        </article>
        <ul className="space-y-3">
          {posts.map((p) => (
            <li key={p.id} className={`rounded-2xl border p-4 ${p.author_role === 'instructor' ? 'border-[#BFE0F7] bg-[#F5FAFF]' : 'border-[#E3EBF5] bg-white'} ${p.hidden ? 'opacity-60' : ''}`}>
              <p className="flex items-center gap-2 text-[12.5px] text-slate-500">
                <span className="font-semibold text-[#071C41]">{p.author_name}</span> <Badge role={p.author_role} /> · {timeAgo(p.created_at)}
                {p.hidden && <span className="text-rose-600">· hidden</span>}
                <span className="flex-1" />
                {teacher && (
                  <button type="button" onClick={() => moderate('post', p.id, p.hidden ? 'unhide' : 'hide')} className="text-slate-500 hover:text-[#071C41] cursor-pointer">
                    {p.hidden ? 'Show' : 'Hide'}
                  </button>
                )}
                {(teacher || p.user_id === uid) && (
                  <button type="button" onClick={() => moderate('post', p.id, 'delete')} className="text-rose-600 cursor-pointer">
                    Delete
                  </button>
                )}
              </p>
              <p className="mt-1.5 text-[14.5px] text-[#1F2E4A] whitespace-pre-line">{p.body}</p>
            </li>
          ))}
        </ul>
        {open.locked && !teacher ? (
          <p className="text-[14px] text-slate-500">This discussion is locked. Start a new question if you need more help.</p>
        ) : (
          <form onSubmit={send} className="space-y-2">
            <textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={3} className={input} placeholder={teacher ? 'Reply as the instructor' : 'Write a reply'} aria-label="Reply" />
            {error && <p className="text-[14px] text-rose-600">{error}</p>}
            <button type="submit" disabled={busy || !reply.trim()} className="px-4 py-2.5 rounded-xl bg-[#0690CF] text-white text-[14px] font-semibold cursor-pointer disabled:opacity-50">
              {busy ? 'Sending…' : 'Reply'}
            </button>
          </form>
        )}
      </div>
    );
  }

  // ---------- the list ----------
  const shown = (threads || []).filter((t) => (filter === 'open' ? !t.answered : filter === 'mine' ? t.user_id === uid : true));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ['all', 'All'],
            ['open', teacher ? 'Needs an answer' : 'Unanswered'],
            ['mine', 'Mine'],
          ] as const
        ).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setFilter(k)} className={`px-3 py-1.5 rounded-lg text-[13px] font-medium cursor-pointer ${filter === k ? 'bg-[#071C41] text-white' : 'bg-white border border-[#DCE6F2] text-[#071C41]'}`}>
            {l}
          </button>
        ))}
        <span className="flex-1" />
        {!asking && (
          <button type="button" onClick={() => setAsking(true)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0690CF] text-white text-[14px] font-semibold cursor-pointer">
            <MessageSquarePlus className="w-4 h-4" /> {teacher ? 'Start a discussion' : 'Ask a question'}
          </button>
        )}
      </div>
      {asking && (
        <form onSubmit={ask} className="rounded-2xl border border-[#DCE6F2] bg-white p-5 space-y-3">
          <input className={input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Your question in one line" aria-label="Title" maxLength={200} />
          <textarea className={input} rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Details: what you tried, what happened, any error message" aria-label="Details" />
          {items.length > 0 && (
            <select className={input} value={about} onChange={(e) => setAbout(e.target.value)} aria-label="About which part of the course">
              <option value="">About the whole course</option>
              {items.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.title}
                </option>
              ))}
            </select>
          )}
          {error && <p className="text-[14px] text-rose-600">{error}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className="px-4 py-2.5 rounded-xl bg-[#071C41] text-white text-[14px] font-semibold cursor-pointer disabled:opacity-60">
              {busy ? 'Posting…' : 'Post'}
            </button>
            <button type="button" onClick={() => setAsking(false)} className="px-4 py-2.5 rounded-xl text-[14px] font-semibold text-slate-600 cursor-pointer">
              Cancel
            </button>
          </div>
        </form>
      )}
      {!asking && error && <p className="text-[14px] text-rose-600">{error}</p>}
      {!threads ? (
        <Loader2 className="w-6 h-6 animate-spin text-[#0690CF]" />
      ) : shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#C9D7E8] p-8 text-center">
          <MessagesSquare className="w-7 h-7 mx-auto text-slate-300" />
          <p className="mt-2 text-[14px] text-slate-500">{threads.length ? 'Nothing here.' : 'No questions yet. Ask the first one: your classmates may have the same question.'}</p>
        </div>
      ) : (
        <ul className="rounded-2xl border border-[#DCE6F2] bg-white divide-y divide-[#EEF3F9] overflow-hidden">
          {shown.map((t) => (
            <li key={t.id}>
              <button type="button" onClick={() => openThread(t)} className={`w-full flex items-start gap-3 px-5 py-4 text-left cursor-pointer hover:bg-[#F7FAFD] ${t.hidden ? 'opacity-60' : ''}`}>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 font-semibold text-[14.5px] text-[#071C41]">
                    {t.pinned && <Pin className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-label="Pinned" />}
                    {t.locked && <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-label="Locked" />}
                    <span className="truncate">{t.title}</span>
                  </span>
                  <span className="flex items-center gap-1.5 mt-0.5 text-[12.5px] text-slate-500">
                    {t.author_name} <Badge role={t.author_role} /> · {timeAgo(t.last_post_at)}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-[13px] text-slate-600">{t.post_count} repl{t.post_count === 1 ? 'y' : 'ies'}</span>
                  {t.answered ? (
                    <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-emerald-600"><CheckCircle2 className="w-3.5 h-3.5" /> Answered</span>
                  ) : (
                    <span className="text-[12px] text-amber-700">Waiting</span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
