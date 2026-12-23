import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Award, Bell, BookOpen, CalendarClock, CheckCircle2, ClipboardCheck, Megaphone, MessagesSquare, PencilRuler, Video, XCircle } from 'lucide-react';
import { LmsNotification, loadNotifications, markRead, timeAgo } from '../../lib/lms';
import { supabase } from '../../lib/supabase';

// =====================================================================
// The bell: estemsol edu notifications (new lessons, live classes,
// deadlines, results, feedback, announcements, replies, certificates).
// Checks every minute while the page is open.
// =====================================================================

const ICON: Record<string, [React.ElementType, string]> = {
  live: [Video, 'text-violet-600 bg-violet-50'],
  deadline: [CalendarClock, 'text-amber-700 bg-amber-50'],
  result: [CheckCircle2, 'text-emerald-600 bg-emerald-50'],
  failed: [XCircle, 'text-rose-600 bg-rose-50'],
  feedback: [PencilRuler, 'text-[#0690CF] bg-[#EBF4FF]'],
  marking: [ClipboardCheck, 'text-[#0690CF] bg-[#EBF4FF]'],
  announcement: [Megaphone, 'text-amber-700 bg-amber-50'],
  discussion: [MessagesSquare, 'text-[#0690CF] bg-[#EBF4FF]'],
  certificate: [Award, 'text-emerald-600 bg-emerald-50'],
  content: [BookOpen, 'text-[#0690CF] bg-[#EBF4FF]'],
  course: [BookOpen, 'text-emerald-600 bg-emerald-50'],
};

export const NotificationsBell: React.FC<{ tone?: 'light' | 'dark' }> = ({ tone = 'dark' }) => {
  const [signedIn, setSignedIn] = useState(false);
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<{ unread: number; items: LmsNotification[] }>({ unread: 0, items: [] });
  const ref = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    loadNotifications(25).then(setData).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let timer = 0;
    supabase.auth.getSession().then(({ data: s }) => {
      if (!s.session) return;
      setSignedIn(true);
      load();
      timer = window.setInterval(() => document.visibilityState === 'visible' && load(), 60000);
    });
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!signedIn) return null;

  const openItem = (n: LmsNotification) => {
    if (!n.read_at) markRead([n.id]).catch(() => undefined);
    setOpen(false);
    if (n.link) window.location.href = n.link;
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          if (!open) load();
        }}
        aria-label={`Notifications${data.unread ? ` (${data.unread} new)` : ''}`}
        aria-expanded={open}
        className={`relative p-2 rounded-xl cursor-pointer ${tone === 'light' ? 'text-white/85 hover:bg-white/15' : 'text-slate-600 hover:text-[#071C41] hover:bg-slate-100'}`}
      >
        <Bell className="w-5 h-5" />
        {data.unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[1.15rem] h-[1.15rem] px-1 rounded-full bg-rose-600 text-white text-[11px] font-bold leading-[1.15rem] text-center">
            {data.unread > 9 ? '9+' : data.unread}
          </span>
        )}
      </button>
      {open && (
        <div className="fixed left-3 right-3 top-[4.5rem] sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[24rem] z-50 rounded-2xl bg-white border border-[#D6E4F3] shadow-[0_24px_60px_-24px_rgba(7,28,65,0.45)] overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#EEF3F9]">
            <p className="font-display font-semibold text-[15px] text-[#071C41]">Notifications</p>
            {data.unread > 0 && (
              <button
                type="button"
                onClick={() => markRead(null).then(load)}
                className="text-[12.5px] font-semibold text-[#0690CF] cursor-pointer"
              >
                Mark all as read
              </button>
            )}
          </div>
          <ul className="max-h-[min(70vh,28rem)] overflow-y-auto">
            {data.items.length === 0 && <li className="px-4 py-10 text-center text-[13.5px] text-slate-500">Nothing new yet. Course updates appear here.</li>}
            {data.items.map((n) => {
              const [Icon, cls] = ICON[n.kind] || [Bell, 'text-slate-500 bg-slate-100'];
              return (
                <li key={n.id}>
                  <button type="button" onClick={() => openItem(n)} className={`w-full flex items-start gap-3 px-4 py-3 text-left cursor-pointer hover:bg-[#F7FAFD] ${n.read_at ? '' : 'bg-[#F5FAFF]'}`}>
                    <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${cls}`}>
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-[13.5px] leading-snug text-[#071C41] ${n.read_at ? '' : 'font-semibold'}`}>{n.title}</span>
                      {n.body && <span className="block mt-0.5 text-[12.5px] text-slate-500 line-clamp-2">{n.body}</span>}
                      <span className="block mt-0.5 text-[11.5px] text-slate-400">{timeAgo(n.created_at)}</span>
                    </span>
                    {!n.read_at && <span className="w-2 h-2 mt-1.5 rounded-full bg-[#0690CF] shrink-0" aria-label="New" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
};
