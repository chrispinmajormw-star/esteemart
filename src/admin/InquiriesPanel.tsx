import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, Mail, MessageCircle, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { whatsappLink } from '../lib/content';
import { btnDanger, btnGhost, inputCls, Notice } from './ui';

interface Inquiry {
  id: string;
  name: string;
  email: string;
  phone: string;
  package: string;
  brief: string;
  status: string;
  created_at: string;
}

const STATUSES = ['new', 'contacted', 'in progress', 'done', 'not interested'];

export const InquiriesPanel: React.FC<{ onCount?: (n: number) => void }> = ({ onCount }) => {
  const [rows, setRows] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const { data, error } = await supabase.from('inquiries').select('*').order('created_at', { ascending: false });
    if (error) setErr(error.message);
    setRows(data ?? []);
    onCount?.((data ?? []).filter((r) => r.status === 'new').length);
    setLoading(false);
  }, [onCount]);

  useEffect(() => {
    load();
  }, [load]);

  const setStatus = async (id: string, status: string) => {
    await supabase!.from('inquiries').update({ status }).eq('id', id);
    load();
  };

  const remove = async (r: Inquiry) => {
    if (!window.confirm(`Delete the inquiry from ${r.name}?`)) return;
    await supabase!.from('inquiries').delete().eq('id', r.id);
    load();
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display font-extrabold text-2xl">Client Inquiries</h2>
        <p className="text-sm text-slate-500 mt-1">Messages sent through the “Start a Project” form on your website.</p>
      </div>
      {err && <Notice kind="error">{err}</Notice>}
      {loading && (
        <div className="text-sm text-slate-400 flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading…
        </div>
      )}
      {!loading && rows.length === 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-400">
          No inquiries yet.
        </div>
      )}
      <div className="space-y-3">
        {rows.map((r) => {
          const wa = whatsappLink(r.phone, `Hello ${r.name}, thank you for contacting Esteemart Graphics about "${r.package}".`);
          return (
            <div
              key={r.id}
              className={`bg-white rounded-2xl border p-5 ${r.status === 'new' ? 'border-sky-300' : 'border-slate-200'}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    {r.name}
                    {r.status === 'new' && (
                      <span className="ml-2 px-2 py-0.5 rounded-full bg-sky-100 text-sky-700 text-[10px] font-bold">NEW</span>
                    )}
                  </p>
                  <p className="text-xs text-slate-500">
                    {r.email}
                    {r.phone && ` • ${r.phone}`} • {new Date(r.created_at).toLocaleString()}
                  </p>
                  {r.package && <p className="mt-1 text-xs font-semibold text-[#1E88E5]">{r.package}</p>}
                </div>
                <select
                  className={inputCls + ' max-w-[160px]'}
                  value={r.status}
                  onChange={(e) => setStatus(r.id, e.target.value)}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <p className="mt-3 text-sm text-slate-700 whitespace-pre-line">{r.brief}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <a
                  className={btnGhost}
                  href={`mailto:${r.email}?subject=${encodeURIComponent('Re: your project inquiry')}`}
                >
                  <Mail className="w-4 h-4" /> Reply by email
                </a>
                {wa && (
                  <a className={btnGhost} href={wa} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="w-4 h-4" /> WhatsApp
                  </a>
                )}
                <button type="button" className={btnDanger} onClick={() => remove(r)}>
                  <Trash2 className="w-4 h-4" /> Delete
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
