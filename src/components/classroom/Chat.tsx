import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Send } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { rpcError } from '../../lib/auth';

// =====================================================================
// Course chat. studentId = null → class chat for everyone on the course;
// studentId set → private chat between that student and the instructor.
// New messages are fetched every 8 seconds while the chat is open.
// =====================================================================

interface Message {
  id: number;
  sender_id: string | null;
  sender_name: string;
  sender_role: 'student' | 'instructor' | 'admin';
  body: string;
  created_at: string;
}

const time = (d: string) => {
  const t = new Date(d);
  const today = new Date().toDateString() === t.toDateString();
  return t.toLocaleString('en-GB', today ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

const ROLE: Record<Message['sender_role'], string> = { student: '', instructor: 'Instructor', admin: 'Admin' };

export const Chat: React.FC<{
  courseId: string;
  studentId: string | null;
  meId: string;
  emptyText?: string;
  height?: string;
}> = ({ courseId, studentId, meId, emptyText, height = 'h-[420px]' }) => {
  const [msgs, setMsgs] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);

  const load = useCallback(async () => {
    if (!supabase) return;
    let q = supabase.from('messages').select('id, sender_id, sender_name, sender_role, body, created_at').eq('course_id', courseId);
    q = studentId ? q.eq('student_id', studentId) : q.is('student_id', null);
    const { data } = await q.order('created_at', { ascending: true }).limit(300);
    setMsgs((data as Message[]) || []);
    setLoading(false);
  }, [courseId, studentId]);

  useEffect(() => {
    setLoading(true);
    setMsgs([]);
    load();
    const t = window.setInterval(() => document.visibilityState === 'visible' && load(), 8000);
    return () => window.clearInterval(t);
  }, [load]);

  // keep the newest message in view (unless the reader scrolled up)
  useEffect(() => {
    const el = box.current;
    if (el && atBottom.current) el.scrollTop = el.scrollHeight;
  }, [msgs]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || !supabase) return;
    setSending(true);
    setError('');
    const { error: err } = await supabase.rpc('send_message', { p_course: courseId, p_student: studentId, p_body: body });
    setSending(false);
    if (err) return setError(rpcError(err.message, 'Your message was not sent. Please try again.'));
    setText('');
    atBottom.current = true;
    load();
  };

  return (
    <div className="flex flex-col rounded-2xl border border-[#D6E4F3] bg-white overflow-hidden">
      <div
        ref={box}
        onScroll={(e) => {
          const el = e.currentTarget;
          atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        }}
        className={`${height} overflow-y-auto p-4 space-y-3 bg-[#F7FAFD]`}
        aria-live="polite"
      >
        {loading ? (
          <div className="h-full flex items-center justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-[#0690CF]" />
          </div>
        ) : msgs.length === 0 ? (
          <p className="h-full flex items-center justify-center text-center text-[14px] text-slate-500 px-6">
            {emptyText || 'No messages yet. Say hello.'}
          </p>
        ) : (
          msgs.map((m) => {
            const mine = m.sender_id === meId;
            return (
              <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 ${mine ? 'bg-[#0690CF] text-white rounded-br-md' : 'bg-white border border-[#E1EAF5] text-[#1F2E4A] rounded-bl-md'}`}>
                  {!mine && (
                    <p className="text-[12px] font-semibold text-[#071C41] mb-0.5">
                      {m.sender_name || 'Member'}
                      {ROLE[m.sender_role] && <span className="ml-1.5 font-medium text-[#0690CF]">{ROLE[m.sender_role]}</span>}
                    </p>
                  )}
                  <p className="text-[14.5px] leading-[1.5] whitespace-pre-wrap break-words">{m.body}</p>
                  <p className={`mt-1 text-[11px] ${mine ? 'text-white/75' : 'text-slate-400'}`}>{time(m.created_at)}</p>
                </div>
              </div>
            );
          })
        )}
      </div>
      <form onSubmit={send} className="flex items-end gap-2 p-3 border-t border-[#D6E4F3]">
        <label htmlFor={`chat-${courseId}-${studentId || 'class'}`} className="sr-only">
          Message
        </label>
        <textarea
          id={`chat-${courseId}-${studentId || 'class'}`}
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send(e as unknown as React.FormEvent);
            }
          }}
          placeholder="Write a message"
          className="flex-1 resize-none max-h-32 px-3.5 py-2.5 rounded-xl border border-[#D6E4F3] text-[14.5px] focus:outline-none focus:border-[#0690CF]"
        />
        <button
          type="submit"
          disabled={sending || !text.trim()}
          aria-label="Send"
          className="shrink-0 w-11 h-11 rounded-xl bg-[#0690CF] text-white flex items-center justify-center hover:bg-[#057bb1] disabled:opacity-50 cursor-pointer"
        >
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </form>
      {error && <p className="px-4 pb-3 text-[13px] text-rose-600">{error}</p>}
    </div>
  );
};
