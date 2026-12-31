import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Pencil, Send, Trash2, Video, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { ago, callLink, type Member, type Message, type OpsData } from './data';

// =====================================================================
// Pieces shared across Operations Plus.
// =====================================================================

export const field = 'w-full border border-slate-300 bg-white px-3 py-2 text-[14px] text-[#0B1220] focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20';
/** the same field, sized to its content (for filters in a row) */
export const fieldAuto = field.replace('w-full ', 'w-auto ');
export const lbl = 'block text-[12.5px] font-semibold text-slate-600 mb-1';
export const bP = 'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-accent text-on-accent text-[13.5px] font-semibold hover:bg-accent-strong disabled:opacity-50 cursor-pointer';
export const bG = 'inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-slate-300 bg-white text-[13.5px] font-semibold text-slate-700 hover:border-accent hover:text-[#071C41] disabled:opacity-50 cursor-pointer';

const COLORS = ['#0690CF', '#7C3AED', '#0F9D76', '#E11D48', '#F59E0B', '#071C41', '#DB2777', '#0891B2'];
export const memberName = (team: Member[], id: string | null | undefined) => (id ? team.find((m) => m.id === id)?.name || 'Former admin' : 'Nobody');

/** the colour each admin gets (same order as the team list) */
export const colorOf = (team: Member[], id: string | null | undefined) => COLORS[Math.max(0, team.findIndex((m) => m.id === id)) % COLORS.length];

export const Avatar: React.FC<{ team: Member[]; id: string | null | undefined; size?: number; online?: boolean }> = ({ team, id, size = 26, online }) => {
  if (!id) return <span className="inline-flex items-center justify-center rounded-full border border-dashed border-slate-300 text-slate-400 text-[10px]" style={{ width: size, height: size }} title="Not assigned">?</span>;
  const i = Math.max(0, team.findIndex((m) => m.id === id));
  const name = memberName(team, id);
  const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  return (
    <span title={online ? `${name} (online)` : name} className="relative inline-flex items-center justify-center rounded-full text-white font-bold shrink-0" style={{ width: size, height: size, background: COLORS[i % COLORS.length], fontSize: size * 0.4 }}>
      {initials}
      {online && <span className="absolute -bottom-px -right-px rounded-full bg-emerald-500 ring-2 ring-white" style={{ width: Math.max(8, size * 0.32), height: Math.max(8, size * 0.32) }} aria-label="online" />}
    </span>
  );
};

/** a side drawer used for editing tasks, goals and points */
export const Drawer: React.FC<{ title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }> = ({ title, onClose, children, wide }) => {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-[#040E24]/40 cursor-default" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} className={`relative w-full ${wide ? 'max-w-4xl' : 'max-w-xl'} h-full bg-white shadow-2xl flex flex-col`}>
        <div className="flex items-center justify-between px-5 h-14 border-b border-slate-200 shrink-0">
          <h2 className="font-bold text-[16px] text-[#0B1220] truncate">{title}</h2>
          <button type="button" onClick={onClose} className="p-1.5 text-slate-500 hover:text-[#0B1220]" aria-label="Close"><X className="w-5 h-5" /></button>
        </div>
        <div className="relative flex-1 overflow-y-auto overscroll-contain p-5">{children}</div>
      </div>
    </div>
  );
};

/** message text with clickable https links; a team-call message gets a Join button */
export const MessageBody: React.FC<{ body: string; light?: boolean }> = ({ body, light }) => {
  const parts = body.split(/(https:\/\/[^\s<>"]+)/g);
  const call = callLink(body);
  return (
    <div>
      <p className={`text-[14px] whitespace-pre-wrap break-words ${light ? 'text-white' : 'text-slate-800'}`}>
        {parts.map((p, i) =>
          i % 2 ? (
            <a key={i} href={p} target="_blank" rel="noopener noreferrer" className={`underline break-all ${light ? 'text-white' : 'text-accent-ink'}`}>{p}</a>
          ) : (
            p
          )
        )}
      </p>
      {call && (
        <a href={call} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1.5 mt-1.5 px-3 py-1.5 text-[13px] font-semibold ${light ? 'bg-white text-accent-ink' : 'bg-accent text-on-accent'}`}>
          <Video className="w-4 h-4" /> Join the call
        </a>
      )}
    </div>
  );
};

/** a list of messages with edit and delete for your own */
export const MessageList: React.FC<{ msgs: Message[]; team: Member[]; me: string; isOwner: boolean; onChanged: () => void; compact?: boolean }> = ({ msgs, team, me, isOwner, onChanged, compact }) => {
  const [editing, setEditing] = useState<string | null>(null);
  const [text, setText] = useState('');
  let lastDay = '';
  return (
    <ul className={compact ? 'space-y-2.5' : 'space-y-3'}>
      {msgs.map((m) => {
        const day = new Date(m.created_at).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
        const sep = !compact && day !== lastDay;
        lastDay = day;
        const mine = m.author_id === me;
        return (
          <li key={m.id}>
            {sep && <p className="text-center text-[11.5px] font-semibold text-slate-400 my-3">{day}</p>}
            <div className="flex gap-2.5 group">
              <Avatar team={team} id={m.author_id} size={compact ? 24 : 30} />
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px]">
                  <span className="font-semibold text-[#0B1220]">{memberName(team, m.author_id)}</span>
                  <span className="text-slate-400 ml-1.5" title={new Date(m.created_at).toLocaleString()}>{ago(m.created_at)}{m.edited_at ? ' · edited' : ''}</span>
                </p>
                {editing === m.id ? (
                  <form
                    className="mt-1 flex gap-1.5"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!text.trim()) return;
                      await supabase!.from('ops_messages').update({ body: text.trim() }).eq('id', m.id);
                      setEditing(null);
                      onChanged();
                    }}
                  >
                    <input autoFocus className={field} value={text} onChange={(e) => setText(e.target.value)} maxLength={4000} />
                    <button type="submit" className={bP}>Save</button>
                    <button type="button" className={bG} onClick={() => setEditing(null)}>Cancel</button>
                  </form>
                ) : (
                  <MessageBody body={m.body} />
                )}
              </div>
              {(mine || isOwner) && editing !== m.id && (
                <div className="flex items-start gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100">
                  {mine && (
                    <button type="button" aria-label="Edit message" className="p-1 text-slate-400 hover:text-accent-ink" onClick={() => { setEditing(m.id); setText(m.body); }}>
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Delete message"
                    className="p-1 text-slate-400 hover:text-rose-600"
                    onClick={async () => {
                      if (!window.confirm('Delete this message?')) return;
                      await supabase!.from('ops_messages').delete().eq('id', m.id);
                      onChanged();
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
};

/** write a message: Enter sends, Shift+Enter makes a new line */
export const Composer: React.FC<{ placeholder: string; refType?: Message['ref_type']; refId?: string | null; onSent: () => void }> = ({ placeholder, refType = '', refId = null, onSent }) => {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const ta = useRef<HTMLTextAreaElement>(null);
  const send = async () => {
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    setErr('');
    const { error } = await supabase!.from('ops_messages').insert({ body, ref_type: refType, ref_id: refId });
    setBusy(false);
    if (error) return setErr(error.message);
    setText('');
    onSent();
    ta.current?.focus();
  };
  return (
    <div>
      <div className="flex gap-2 items-end">
        <textarea
          ref={ta}
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          placeholder={placeholder}
          aria-label={placeholder}
          maxLength={4000}
          className={`${field} resize-none min-h-[40px] max-h-40`}
        />
        <button type="button" className={bP} onClick={send} disabled={busy || !text.trim()} aria-label="Send">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </div>
      {err && <p className="mt-1 text-[12.5px] text-rose-600">{err}</p>}
    </div>
  );
};

/** comments on a task, goal, plan or point */
export const Comments: React.FC<{ data: OpsData; refType: Message['ref_type']; refId: string; me: string; isOwner: boolean; onChanged: () => void }> = ({ data, refType, refId, me, isOwner, onChanged }) => {
  const msgs = data.comments.filter((c) => c.ref_type === refType && c.ref_id === refId);
  return (
    <section className="border-t border-slate-200 pt-4 mt-5">
      <h3 className="text-[13px] font-bold text-[#0B1220] mb-3">Comments ({msgs.length})</h3>
      {msgs.length > 0 && <div className="mb-3"><MessageList msgs={msgs} team={data.team} me={me} isOwner={isOwner} onChanged={onChanged} compact /></div>}
      <Composer placeholder="Write a comment" refType={refType} refId={refId} onSent={onChanged} />
    </section>
  );
};

// ---------------- a small, safe Markdown view for plans ----------------
function inline(text: string, key: string): React.ReactNode[] {
  // **bold**, *italic*, `code`, [text](https://link)
  const out: React.ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\((https?:\/\/[^)\s]+)\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    const k = `${key}-${i++}`;
    if (t.startsWith('**')) out.push(<strong key={k}>{t.slice(2, -2)}</strong>);
    else if (t.startsWith('`')) out.push(<code key={k} className="px-1 bg-slate-100 text-[0.92em]">{t.slice(1, -1)}</code>);
    else if (t.startsWith('[')) out.push(<a key={k} href={m[2]} target="_blank" rel="noopener noreferrer" className="text-accent-ink underline">{t.slice(1, t.indexOf(']'))}</a>);
    else out.push(<em key={k}>{t.slice(1, -1)}</em>);
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export const Markdown: React.FC<{ text: string }> = ({ text }) => {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let list: { checked: boolean | null; text: string }[] = [];
  let ordered = false;
  const flush = (k: number) => {
    if (!list.length) return;
    const items = list.map((it, j) => (
      <li key={j} className={it.checked !== null ? 'list-none -ml-5 flex gap-2' : ''}>
        {it.checked !== null && <input type="checkbox" checked={it.checked} readOnly className="mt-1 accent-[var(--accent-ink)]" aria-label={it.checked ? 'Done' : 'Not done'} />}
        <span className={it.checked ? 'line-through text-slate-400' : ''}>{inline(it.text, `${k}-${j}`)}</span>
      </li>
    ));
    blocks.push(ordered ? <ol key={`l${k}`} className="list-decimal pl-6 space-y-1 my-2">{items}</ol> : <ul key={`l${k}`} className="list-disc pl-6 space-y-1 my-2">{items}</ul>);
    list = [];
  };
  lines.forEach((ln, k) => {
    const h = ln.match(/^(#{1,3})\s+(.*)$/);
    const li = ln.match(/^\s*[-*]\s+(\[( |x|X)\]\s+)?(.*)$/);
    const ol = ln.match(/^\s*\d+[.)]\s+(.*)$/);
    if (li) {
      if (ordered) flush(k);
      ordered = false;
      list.push({ checked: li[1] ? li[2].toLowerCase() === 'x' : null, text: li[3] });
      return;
    }
    if (ol) {
      if (!ordered) flush(k);
      ordered = true;
      list.push({ checked: null, text: ol[1] });
      return;
    }
    flush(k);
    if (h) {
      const cls = h[1].length === 1 ? 'text-[22px] font-bold mt-4 mb-2' : h[1].length === 2 ? 'text-[18px] font-bold mt-4 mb-1.5' : 'text-[15.5px] font-bold mt-3 mb-1';
      blocks.push(React.createElement(`h${h[1].length + 1}`, { key: k, className: `${cls} text-[#071C41]` }, inline(h[2], `h${k}`)));
    } else if (/^---+$/.test(ln.trim())) blocks.push(<hr key={k} className="my-4 border-slate-200" />);
    else if (ln.trim()) blocks.push(<p key={k} className="my-1.5 leading-relaxed">{inline(ln, `p${k}`)}</p>);
  });
  flush(lines.length);
  return <div className="text-[14.5px] text-slate-800">{blocks}</div>;
};
