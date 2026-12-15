import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Banknote, Eye, FilePlus2, Loader2, Mail, MessageCircle, Search, Trash2 } from 'lucide-react';
import { calcTotals, DOC_LABEL, DocRow, DocType, money } from '../lib/billing';
import { loadSettings, newQuote, quoteToInvoice } from './docs';
import { newReviewProject, REVIEW_STATUS, ReviewProject } from './ReviewsPanel';
import { StatusBadge } from './DocumentsPanel';
import { supabase } from '../lib/supabase';
import { whatsappLink } from '../lib/content';
import { btnDanger, btnGhost, btnPrimary, inputCls, Notice } from './ui';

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

// ---------------------------------------------------------------------
// Quote → Invoice → Receipt tabs for one inquiry
// ---------------------------------------------------------------------
const STEPS: DocType[] = ['quote', 'invoice', 'receipt'];

const Workflow: React.FC<{
  inquiry: Inquiry;
  docs: DocRow[];
  review: Pick<ReviewProject, 'id' | 'status'> | undefined;
  onOpenDoc: (id: string) => void;
  onOpenReview: (id: string) => void;
}> = ({ inquiry, docs, review, onOpenDoc, onOpenReview }) => {
  const quotes = docs.filter((d) => d.doc_type === 'quote');
  const invoices = docs.filter((d) => d.doc_type === 'invoice');
  const receipts = docs.filter((d) => d.doc_type === 'receipt');
  const byType: Record<DocType, DocRow[]> = { quote: quotes, invoice: invoices, receipt: receipts };

  // New inquiry → Quote tab; quote exists → Invoice; invoice exists → Receipt
  const defaultStep: DocType = invoices.length ? 'receipt' : quotes.length ? 'invoice' : 'quote';
  const [step, setStep] = useState<DocType>(defaultStep);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const run = async (fn: () => Promise<string>) => {
    setBusy(true);
    setErr('');
    try {
      const id = await fn();
      onOpenDoc(id);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  const latestQuote = quotes.find((q) => q.status === 'accepted') ?? quotes[quotes.length - 1];
  const unpaid = invoices.filter((i) => i.status !== 'cancelled' && calcTotals(i).balance > 0);

  const done = (t: DocType) => byType[t].length > 0;

  return (
    <div className="mt-4 rounded-xl border border-slate-200 overflow-hidden">
      <div className="flex flex-wrap items-stretch bg-slate-50 border-b border-slate-200">
        {STEPS.map((t, i) => (
          <button
            key={t}
            type="button"
            onClick={() => setStep(t)}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-r border-slate-200 cursor-pointer ${
              step === t ? 'bg-white text-[#0B1220]' : 'text-slate-500 hover:text-[#0B1220]'
            }`}
          >
            <span
              className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                done(t) ? 'bg-emerald-500 text-white' : step === t ? 'bg-[#1E88E5] text-white' : 'bg-slate-200 text-slate-500'
              }`}
            >
              {done(t) ? '✓' : i + 1}
            </span>
            {DOC_LABEL[t]}
            {byType[t].length > 0 && <span className="text-slate-400">({byType[t].length})</span>}
          </button>
        ))}
        <span className="flex-1" />
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            if (review) return onOpenReview(review.id);
            setBusy(true);
            try {
              const s = await loadSettings();
              const p = await newReviewProject({
                title: inquiry.package || `Project for ${inquiry.name}`,
                client_name: inquiry.name,
                client_email: inquiry.email,
                client_phone: inquiry.phone,
                inquiry_id: inquiry.id,
                brandName: s.brandName,
              });
              onOpenReview(p.id);
            } catch (e) {
              setErr((e as Error).message);
              setBusy(false);
            }
          }}
          className="flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:text-[#1E88E5] cursor-pointer"
        >
          <Eye className="w-4 h-4" />
          {review ? (
            <>
              Review room <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${REVIEW_STATUS[review.status].cls}`}>{REVIEW_STATUS[review.status].label}</span>
            </>
          ) : (
            'Create review room'
          )}
        </button>
      </div>

      <div className="p-3 space-y-2 bg-white">
        {err && <p className="text-xs text-red-600">{err}</p>}

        {byType[step].map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => onOpenDoc(d.id)}
            className="w-full flex flex-wrap items-center gap-3 px-3 py-2 rounded-lg border border-slate-100 hover:border-[#1E88E5] text-left cursor-pointer"
          >
            <span className="font-mono text-xs font-semibold">{d.number}</span>
            <span className="flex-1 text-xs text-slate-500">{new Date(d.created_at).toLocaleDateString()}</span>
            <span className="text-xs font-semibold">{money(d.total, d.currency)}</span>
            {d.doc_type === 'invoice' && calcTotals(d).paid > 0 && calcTotals(d).balance > 0 && (
              <span className="text-[11px] text-amber-600">{money(calcTotals(d).balance, d.currency)} due</span>
            )}
            <StatusBadge status={d.status} />
          </button>
        ))}

        {step === 'quote' && (
          <button
            type="button"
            className={quotes.length ? btnGhost : btnPrimary}
            disabled={busy}
            onClick={() => run(async () => (await newQuote(await loadSettings(), inquiry)).id)}
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <FilePlus2 className="w-4 h-4" />}
            {quotes.length ? 'New quotation' : 'Create quotation'}
          </button>
        )}

        {step === 'invoice' &&
          (latestQuote ? (
            <button
              type="button"
              className={invoices.length ? btnGhost : btnPrimary}
              disabled={busy}
              onClick={() => run(async () => (await quoteToInvoice(latestQuote, await loadSettings())).id)}
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
              Create invoice from {latestQuote.number}
            </button>
          ) : (
            <p className="text-xs text-slate-500">
              Create a quotation first. Once the client agrees, turn it into an invoice here.
            </p>
          ))}

        {step === 'receipt' &&
          (unpaid.length ? (
            unpaid.map((inv) => (
              <button key={inv.id} type="button" className={btnPrimary} onClick={() => onOpenDoc(inv.id)}>
                <Banknote className="w-4 h-4" /> Record payment for {inv.number} ({money(calcTotals(inv).balance, inv.currency)} due)
              </button>
            ))
          ) : invoices.length ? (
            <p className="text-xs text-emerald-700 font-semibold">All invoices are fully paid. ✔</p>
          ) : (
            <p className="text-xs text-slate-500">
              Receipts are created when you record a payment on an invoice. Create the invoice first.
            </p>
          ))}
      </div>
    </div>
  );
};

export const InquiriesPanel: React.FC<{
  onCount?: (n: number) => void;
  onOpenDoc: (id: string) => void;
  onOpenReview: (id: string) => void;
}> = ({ onCount, onOpenDoc, onOpenReview }) => {
  const [docs, setDocs] = useState<DocRow[]>([]);
  const [reviews, setReviews] = useState<Pick<ReviewProject, 'id' | 'status' | 'inquiry_id'>[]>([]);
  const [rows, setRows] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const [{ data, error }, d, r] = await Promise.all([
      supabase.from('inquiries').select('*').order('created_at', { ascending: false }),
      supabase.from('documents').select('*').not('inquiry_id', 'is', null).order('created_at'),
      supabase.from('review_projects').select('id, status, inquiry_id').not('inquiry_id', 'is', null),
    ]);
    if (error) setErr(error.message);
    // these tables exist only after running billing-and-reviews.sql
    setDocs(d.error ? [] : ((d.data ?? []) as DocRow[]));
    setReviews(r.error ? [] : (r.data ?? []));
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
          const wa = whatsappLink(r.phone, `Hello ${r.name}, thank you for contacting estemsol about "${r.package}".`);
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
              <Workflow
                inquiry={r}
                docs={docs.filter((d) => d.inquiry_id === r.id)}
                review={reviews.find((x) => x.inquiry_id === r.id)}
                onOpenDoc={onOpenDoc}
                onOpenReview={onOpenReview}
              />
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
