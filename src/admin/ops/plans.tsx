import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Archive, Bold, CheckSquare, Heading2, History, List, Loader2, Pin, PinOff, Plus, Trash2, Users } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { ago, type DocMeta, type OpsData } from './data';
import { Avatar, Comments, Markdown, bG, bP, memberName } from './common';

// =====================================================================
// Plans: shared documents the whole admin team writes together.
// Saves on its own as you type; if someone else saved in the meantime it
// asks before overwriting; every save is kept in the history.
// =====================================================================

interface Ctx { data: OpsData; me: string; isOwner: boolean; reload: () => void }
type SaveState = 'saved' | 'dirty' | 'saving' | 'conflict' | 'error';
interface Version { id: number; version: number; title: string; body: string; saved_by: string | null; saved_at: string }

const Editor: React.FC<Ctx & { doc: DocMeta; onGone: () => void }> = ({ data, me, isOwner, reload, doc, onGone }) => {
  const [title, setTitle] = useState(doc.title);
  const [body, setBody] = useState<string | null>(null);
  const [version, setVersion] = useState(doc.version);
  const [state, setState] = useState<SaveState>('saved');
  const [err, setErr] = useState('');
  const [conflict, setConflict] = useState<{ by: string; mine: string } | null>(null);
  const [view, setView] = useState<'write' | 'read' | 'both'>(() => (window.innerWidth >= 1280 ? 'both' : 'write'));
  const [here, setHere] = useState<string[]>([]);
  const [history, setHistory] = useState<Version[] | null>(null);
  const [peek, setPeek] = useState<Version | null>(null);
  const ta = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef({ title, body, version, state });
  latest.current = { title, body, version, state };

  const fetchBody = useCallback(async () => {
    const { data: row, error } = await supabase!.from('ops_docs').select('title,body,version').eq('id', doc.id).maybeSingle();
    if (error || !row) return onGone();
    const r = row as { title: string; body: string; version: number };
    setTitle(r.title);
    setBody(r.body);
    setVersion(r.version);
    setState('saved');
  }, [doc.id, onGone]);

  useEffect(() => {
    fetchBody();
    setConflict(null);
    setHistory(null);
    setPeek(null);
  }, [doc.id, fetchBody]);

  // someone else saved: take their text if we have no unsaved changes
  useEffect(() => {
    if (doc.version > latest.current.version && latest.current.state === 'saved') fetchBody();
  }, [doc.version, fetchBody]);

  // who else has this plan open (Supabase Realtime presence, when available)
  useEffect(() => {
    if (!supabase) return;
    let ch: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;
    try {
      ch = supabase.channel(`ops-doc-${doc.id}`, { config: { presence: { key: me } } });
      ch.on('presence' as never, { event: 'sync' } as never, (() => {
        const st = ch!.presenceState() as Record<string, unknown[]>;
        setHere(Object.keys(st).filter((k) => k !== me));
      }) as never);
      ch.subscribe((s: string) => {
        if (s === 'SUBSCRIBED') ch!.track({ at: Date.now() });
      });
    } catch {
      /* presence is a nice extra; editing works without it */
    }
    return () => {
      if (ch) supabase?.removeChannel(ch);
    };
  }, [doc.id, me]);

  const save = useCallback(
    async (force = false) => {
      const cur = latest.current;
      if (cur.body === null) return;
      setState('saving');
      setErr('');
      const { data: r, error } = await supabase!.rpc('ops_save_doc', { p_id: doc.id, p_title: cur.title, p_body: cur.body, p_base_version: cur.version, p_force: force });
      if (error) {
        if (error.message.includes('conflict')) {
          setState('conflict');
          setConflict({ by: (error as { hint?: string }).hint || '', mine: cur.body });
        } else {
          setState('error');
          setErr(error.message);
        }
        return;
      }
      setVersion((r as { version: number }).version);
      setConflict(null);
      // still typing? stay "dirty" so the next pause saves again
      setState(latest.current.body === cur.body && latest.current.title === cur.title ? 'saved' : 'dirty');
      reload();
    },
    [doc.id, reload]
  );

  // save by itself 1.5 s after the last change
  useEffect(() => {
    if (state !== 'dirty') return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => save(), 1500);
    return () => window.clearTimeout(timer.current);
  }, [state, title, body, save]);

  // do not lose words when leaving the page
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (latest.current.state === 'dirty' || latest.current.state === 'saving' || latest.current.state === 'conflict') e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  const change = (t: string) => {
    setBody(t);
    if (state !== 'conflict') setState('dirty');
  };
  // toolbar: wrap or prefix the selected lines
  const format = (kind: 'h' | 'ul' | 'check' | 'bold') => {
    const el = ta.current;
    if (!el || body === null) return;
    const s = el.selectionStart;
    const e = el.selectionEnd;
    let next = body;
    if (kind === 'bold') next = `${body.slice(0, s)}**${body.slice(s, e) || 'bold text'}**${body.slice(e)}`;
    else {
      const ls = body.lastIndexOf('\n', s - 1) + 1;
      const prefix = kind === 'h' ? '## ' : kind === 'ul' ? '- ' : '- [ ] ';
      const seg = body.slice(ls, e).split('\n').map((l) => (l.startsWith(prefix) ? l : prefix + l)).join('\n');
      next = body.slice(0, ls) + seg + body.slice(e);
    }
    change(next);
    requestAnimationFrame(() => el.focus());
  };
  const openHistory = async () => {
    const { data: v } = await supabase!.from('ops_doc_versions').select('*').eq('doc_id', doc.id).order('version', { ascending: false }).limit(60);
    setHistory((v as Version[]) || []);
  };
  const update = async (patch: Partial<DocMeta>) => {
    const { error } = await supabase!.from('ops_docs').update(patch).eq('id', doc.id);
    if (error) setErr(error.message);
    reload();
  };
  const remove = async () => {
    if (!window.confirm(`Delete the plan "${title}" and its history? This cannot be undone.`)) return;
    const { error } = await supabase!.from('ops_docs').delete().eq('id', doc.id);
    if (error) return setErr(error.message);
    reload();
    onGone();
  };

  const status = { saved: `Saved · version ${version}`, dirty: 'Unsaved changes…', saving: 'Saving…', conflict: 'Not saved: someone else saved first', error: 'Not saved' }[state];

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <input
          value={title}
          onChange={(e) => { setTitle(e.target.value); if (state !== 'conflict') setState('dirty'); }}
          className="flex-1 min-w-[200px] text-[20px] font-bold text-[#0B1220] bg-transparent border-b border-transparent hover:border-slate-200 focus:border-[#0690CF] focus:outline-none py-1"
          aria-label="Plan title"
          maxLength={160}
        />
        <span className={`text-[12.5px] ${state === 'conflict' || state === 'error' ? 'text-rose-600 font-semibold' : state === 'saved' ? 'text-slate-500' : 'text-amber-700'}`} aria-live="polite">
          {state === 'saving' && <Loader2 className="inline w-3.5 h-3.5 animate-spin mr-1" />}
          {status}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2 mb-3 text-[12.5px] text-slate-500">
        <span>Last saved by {memberName(data.team, doc.updated_by)} {ago(doc.updated_at)}</span>
        {here.length > 0 && (
          <span className="inline-flex items-center gap-1.5 ml-2 px-2 py-0.5 bg-emerald-50 text-emerald-800">
            <Users className="w-3.5 h-3.5" /> Also here:
            {here.map((id) => <Avatar key={id} team={data.team} id={id} size={18} />)}
          </span>
        )}
        <div className="ml-auto flex flex-wrap gap-1.5">
          <button type="button" className={bG} onClick={() => update({ pinned: !doc.pinned })}>{doc.pinned ? <><PinOff className="w-4 h-4" /> Unpin</> : <><Pin className="w-4 h-4" /> Pin</>}</button>
          <button type="button" className={bG} onClick={openHistory}><History className="w-4 h-4" /> History</button>
          <button type="button" className={bG} onClick={() => update({ archived: !doc.archived })}><Archive className="w-4 h-4" /> {doc.archived ? 'Restore' : 'Archive'}</button>
          {(doc.created_by === me || isOwner) && <button type="button" className={`${bG} text-rose-600`} onClick={remove}><Trash2 className="w-4 h-4" /></button>}
        </div>
      </div>

      {conflict && (
        <div role="alert" className="mb-3 border border-amber-300 bg-amber-50 p-3 text-[13.5px] text-amber-900">
          <p><strong>{data.team.find((m) => m.id === conflict.by && m.id !== me)?.name || 'Another admin'}</strong> saved this plan while you were writing. Choose what to keep:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={bG} onClick={async () => { const mine = conflict.mine; await fetchBody(); setConflict(null); setPeek({ id: -1, version: 0, title: 'Your unsaved text', body: mine, saved_by: me, saved_at: new Date().toISOString() }); }}>
              Load their version (keep my text to copy from)
            </button>
            <button type="button" className={bP} onClick={() => save(true)}>Keep mine and save over theirs</button>
          </div>
          <p className="mt-2 text-[12px]">Either way nothing is lost: their version stays in the History.</p>
        </div>
      )}
      {err && <p role="alert" className="mb-3 text-[13px] text-rose-600">{err}</p>}

      <div className="flex items-center gap-1 border border-slate-200 border-b-0 bg-slate-50 px-2 py-1.5">
        <button type="button" onClick={() => format('h')} className="p-1.5 hover:bg-white" title="Heading" aria-label="Heading"><Heading2 className="w-4 h-4" /></button>
        <button type="button" onClick={() => format('bold')} className="p-1.5 hover:bg-white" title="Bold" aria-label="Bold"><Bold className="w-4 h-4" /></button>
        <button type="button" onClick={() => format('ul')} className="p-1.5 hover:bg-white" title="Bullet list" aria-label="Bullet list"><List className="w-4 h-4" /></button>
        <button type="button" onClick={() => format('check')} className="p-1.5 hover:bg-white" title="Checklist" aria-label="Checklist"><CheckSquare className="w-4 h-4" /></button>
        <div className="ml-auto flex border border-slate-300" role="radiogroup" aria-label="View">
          {([['write', 'Write'], ['both', 'Both'], ['read', 'Read']] as const).map(([k, l]) => (
            <button key={k} type="button" role="radio" aria-checked={view === k} onClick={() => setView(k)} className={`px-2.5 py-1 text-[12px] font-semibold ${view === k ? 'bg-[#071C41] text-white' : 'bg-white text-slate-600'}`}>{l}</button>
          ))}
        </div>
      </div>
      {body === null ? (
        <div className="border border-slate-200 py-16 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-[#0690CF]" /></div>
      ) : (
        <div className={`grid ${view === 'both' ? 'lg:grid-cols-2' : ''} border border-slate-200`}>
          {view !== 'read' && (
            <textarea
              ref={ta}
              value={body}
              onChange={(e) => change(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 's') {
                  e.preventDefault();
                  save();
                }
              }}
              className="w-full min-h-[480px] p-4 font-mono text-[13.5px] leading-relaxed text-slate-800 focus:outline-none resize-y"
              aria-label="Plan text"
              spellCheck
            />
          )}
          {view !== 'write' && <div className={`p-5 min-h-[480px] bg-white ${view === 'both' ? 'border-l border-slate-200' : ''}`}><Markdown text={body} /></div>}
        </div>
      )}
      <p className="mt-1.5 text-[11.5px] text-slate-500"># Heading · - list · - [ ] checklist · **bold** · [link](https://…). Saves by itself; Ctrl+S saves now.</p>

      {peek && (
        <div className="mt-4 border border-violet-200 bg-violet-50/50">
          <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-b border-violet-200 text-[13px]">
            <strong>{peek.id === -1 ? 'Your unsaved text' : `Version ${peek.version}`}</strong>
            {peek.id !== -1 && <span className="text-slate-500">saved by {memberName(data.team, peek.saved_by)} {ago(peek.saved_at)}</span>}
            <div className="ml-auto flex gap-1.5">
              <button type="button" className={bG} onClick={() => navigator.clipboard?.writeText(peek.body)}>Copy text</button>
              <button type="button" className={bP} onClick={() => { change(peek.body); setPeek(null); }}>Use this text</button>
              <button type="button" className={bG} onClick={() => setPeek(null)}>Close</button>
            </div>
          </div>
          <pre className="relative p-3 text-[12.5px] whitespace-pre-wrap max-h-72 overflow-auto font-mono">{peek.body}</pre>
        </div>
      )}
      {history && (
        <div className="mt-4 border border-slate-200 bg-white">
          <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200">
            <strong className="text-[13px]">History ({history.length})</strong>
            <button type="button" className="text-[12.5px] text-slate-500 hover:text-[#071C41]" onClick={() => setHistory(null)}>Close</button>
          </div>
          <ul className="relative divide-y divide-slate-100 max-h-64 overflow-auto">
            {history.map((v) => (
              <li key={v.id} className="flex items-center gap-2 px-3 py-2 text-[13px]">
                <Avatar team={data.team} id={v.saved_by} size={20} />
                <span className="flex-1">Version {v.version} · {memberName(data.team, v.saved_by)} · <span className="text-slate-500">{new Date(v.saved_at).toLocaleString()}</span></span>
                <button type="button" className="text-[12.5px] font-semibold text-[#0577AD] hover:underline" onClick={() => setPeek(v)}>View</button>
              </li>
            ))}
            {history.length === 0 && <li className="px-3 py-3 text-[13px] text-slate-400">No earlier versions yet.</li>}
          </ul>
        </div>
      )}
      <Comments data={data} refType="doc" refId={doc.id} me={me} isOwner={isOwner} onChanged={reload} />
    </div>
  );
};

export const Plans: React.FC<Ctx & { openId?: string | null }> = (ctx) => {
  const { data, reload } = ctx;
  const [sel, setSel] = useState<string | null>(ctx.openId || null);
  const [archived, setArchived] = useState(false);
  const [busy, setBusy] = useState(false);
  const list = data.docs.filter((d) => d.archived === archived);
  useEffect(() => {
    if (!sel && list.length) setSel(list[0].id);
  }, [sel, list]);
  useEffect(() => {
    if (ctx.openId) setSel(ctx.openId);
  }, [ctx.openId]);
  const doc = data.docs.find((d) => d.id === sel) || null;
  const create = async () => {
    setBusy(true);
    const { data: r, error } = await supabase!.from('ops_docs').insert({ title: 'New plan', body: '# New plan\n\n' }).select('id').single();
    setBusy(false);
    if (!error && r) {
      setArchived(false);
      setSel((r as { id: string }).id);
      reload();
    }
  };
  return (
    <div className="grid lg:grid-cols-[240px_1fr] gap-5">
      <aside className="space-y-2">
        <button type="button" className={`${bP} w-full`} onClick={create} disabled={busy}><Plus className="w-4 h-4" /> New plan</button>
        <ul className="bg-white border border-slate-200 divide-y divide-slate-100">
          {list.map((d) => (
            <li key={d.id}>
              <button type="button" onClick={() => setSel(d.id)} className={`w-full text-left px-3 py-2.5 ${sel === d.id ? 'bg-sky-50 border-l-2 border-[#0690CF]' : 'hover:bg-slate-50 border-l-2 border-transparent'}`}>
                <span className="flex items-center gap-1.5 text-[13.5px] font-semibold text-[#0B1220]">
                  {d.pinned && <Pin className="w-3.5 h-3.5 text-[#0690CF] shrink-0" />}
                  <span className="truncate">{d.title}</span>
                </span>
                <span className="block text-[11.5px] text-slate-500 truncate">{memberName(data.team, d.updated_by)} · {ago(d.updated_at)}</span>
              </button>
            </li>
          ))}
          {list.length === 0 && <li className="px-3 py-4 text-[13px] text-slate-400">{archived ? 'No archived plans.' : 'No plans yet.'}</li>}
        </ul>
        <button type="button" className="text-[12.5px] font-semibold text-slate-500 hover:text-[#071C41]" onClick={() => { setArchived(!archived); setSel(null); }}>
          {archived ? '← Back to plans' : `Archived plans (${data.docs.filter((d) => d.archived).length})`}
        </button>
      </aside>
      {doc ? <Editor {...ctx} doc={doc} onGone={() => setSel(null)} /> : <p className="text-[14px] text-slate-500 py-10">Choose a plan, or start a new one.</p>}
    </div>
  );
};
