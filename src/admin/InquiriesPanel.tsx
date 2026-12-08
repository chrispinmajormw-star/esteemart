import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, Mail, MessageCircle, Search, Trash2 } from 'lucide-react';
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

const STATUS_BADGE: Record<string, string> = {
  new: 'bg-sky-100 text-[#1E88E5]',
  contacted: 'bg-amber-100 text-amber-700',
  'in progress': 'bg-indigo-100 text-indigo-700',
  done: 'bg-emerald-100 text-emerald-700',
  'not interested': 'bg-slate-100 text-slate-500',
};

export const InquiriesPanel: React.FC<{ onCount?: (n: number) => void }> = ({ onCount }) => {
  const [rows, setRows] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [search, setSearch] = useState('');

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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filterStatus !== 'all' && r.status !== filterStatus) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        (r.package || '').toLowerCase().includes(q) ||
        (r.brief || '').toLowerCase().includes(q)
      );
    });
  }, [rows, filterStatus, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display font-extrabold text-2xl text-[#0B1220]">Client Inquiries &amp; Bookings</h2>
          <p className="text-sm text-slate-500 mt-1">
            Messages and training bookings sent from your website.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, topic…"
            className={inputCls + ' pl-9'}
          />
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {['all', ...STATUSES].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilterStatus(st)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold capitalize transition-all cursor-pointer ${
              filterStatus === st
                ? 'bg-[#0B1220] text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:border-[#1E88E5]'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {err && <Notice kind="error">{err}</Notice>}
      {loading && (
        <div className="text-sm text-slate-400 flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading…
        </div>
      )}
      {!loading && filtered.length === 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-400">
          {rows.length === 0 ? 'No inquiries or bookings yet.' : 'No matching inquiries for this filter.'}
        </div>
      )}
      <div className="space-y-3">
        {filtered.map((r) => {
          const wa = whatsappLink(r.phone, `Hello ${r.name}, thank you for contacting Esteemart about "${r.package}".`);
          return (
            <div
              key={r.id}
              className={`bg-white rounded-2xl border p-5 shadow-xs ${r.status === 'new' ? 'border-sky-300' : 'border-slate-200/80'}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-[#0B1220] flex items-center gap-2">
                    {r.name}
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        STATUS_BADGE[r.status] || 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {r.status}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {r.email}
                    {r.phone && ` • ${r.phone}`} • {new Date(r.created_at).toLocaleString()}
                  </p>
                  {r.package && <p className="mt-1.5 text-xs font-semibold text-[#1E88E5]">{r.package}</p>}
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
