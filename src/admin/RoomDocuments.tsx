import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, FilePlus2, Link2, Loader2, Receipt, Unlink } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { SiteSettings } from '../lib/content';
import { calcTotals, DOC_LABEL, DocRow, money, prettyDate, shareUrl } from '../lib/billing';
import { newQuote } from './docs';
import { StatusBadge } from './DocumentsPanel';
import { btnGhost, inputCls, Notice } from './ui';

/** Quotes, invoices and receipts linked to one review room (shown to the client there) */
export const RoomDocumentsCard: React.FC<{
  project: { id: string; title: string; client_name: string; client_email: string; client_phone: string; inquiry_id: string | null };
  settings: SiteSettings;
  onOpenDoc?: (id: string) => void;
}> = ({ project, settings, onOpenDoc }) => {
  const [docs, setDocs] = useState<DocRow[]>([]);
  const [candidates, setCandidates] = useState<DocRow[]>([]);
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const filter = `review_id.eq.${project.id}${project.inquiry_id ? `,inquiry_id.eq.${project.inquiry_id}` : ''}`;
    const [linked, free] = await Promise.all([
      supabase!.from('documents').select('*').or(filter).order('issue_date').order('created_at'),
      supabase!.from('documents').select('*').is('review_id', null).order('created_at', { ascending: false }).limit(60),
    ]);
    if (linked.error) {
      setErr(
        linked.error.message.includes('review_id')
          ? 'Run supabase/review-documents.sql in the Supabase SQL Editor to link documents to review rooms.'
          : linked.error.message
      );
      return;
    }
    const mine = (linked.data ?? []) as DocRow[];
    setDocs(mine);
    // Same client first, then the rest
    const others = ((free.data ?? []) as DocRow[]).filter((d) => !mine.some((m) => m.id === d.id));
    const name = project.client_name.trim().toLowerCase();
    others.sort((a, b) => Number(b.client_name.trim().toLowerCase() === name) - Number(a.client_name.trim().toLowerCase() === name));
    setCandidates(others);
  }, [project.id, project.inquiry_id, project.client_name]);

  useEffect(() => {
    load();
  }, [load]);

  const link = async () => {
    if (!pick) return;
    setBusy(true);
    const { error } = await supabase!.from('documents').update({ review_id: project.id }).eq('id', pick);
    setBusy(false);
    if (error) setErr(error.message);
    setPick('');
    load();
  };

  const unlink = async (d: DocRow) => {
    await supabase!.from('documents').update({ review_id: null }).eq('id', d.id);
    load();
  };

  const createQuote = async () => {
    setBusy(true);
    setErr('');
    try {
      const q = await newQuote(settings, undefined, {
        review_id: project.id,
        client_name: project.client_name,
        client_email: project.client_email,
        client_phone: project.client_phone,
        title: project.title,
      });
      if (onOpenDoc) onOpenDoc(q.id);
      else load();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const receipts = docs.filter((d) => d.doc_type === 'receipt' && d.status !== 'void');

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-display font-bold flex items-center gap-2">
          <Receipt className="w-4 h-4" /> Quotes, invoices &amp; receipts
        </h3>
        <button type="button" className={btnGhost} onClick={createQuote} disabled={busy}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <FilePlus2 className="w-4 h-4" />} New quotation for this room
        </button>
      </div>
      <p className="text-xs text-slate-500">
        The client sees these (not drafts) under <b>Receipts &amp; Invoices</b> in their review page, and can open, print
        or save each one as a PDF.
        {receipts.length > 0 && <b className="text-emerald-700"> {receipts.length} receipt{receipts.length === 1 ? '' : 's'} available to the client.</b>}
      </p>
      {err && <Notice kind="error">{err}</Notice>}

      {docs.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-slate-200 p-5 text-center text-sm text-slate-400">
          No documents linked yet. Create a quotation here, or link an existing one below.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
          {docs.map((d) => {
            const t = calcTotals(d);
            const direct = d.review_id === project.id;
            return (
              <div key={d.id} className="flex flex-wrap items-center gap-3 p-3">
                <span className="w-20 text-[11px] font-bold uppercase text-slate-400">{DOC_LABEL[d.doc_type]}</span>
                <span className="font-mono text-sm font-semibold">{d.number}</span>
                <span className="flex-1 min-w-[120px] text-xs text-slate-500">
                  {prettyDate(d.issue_date)}
                  {!direct && ' · linked through the inquiry'}
                </span>
                <span className="text-sm font-semibold">
                  {money(d.doc_type === 'receipt' ? d.amount_paid : d.total, d.currency)}
                  {d.doc_type === 'invoice' && t.balance > 0 && t.paid > 0 && (
                    <span className="block text-[11px] font-normal text-amber-600">{money(t.balance, d.currency)} due</span>
                  )}
                </span>
                <StatusBadge status={d.status} />
                <div className="flex gap-1.5">
                  {onOpenDoc && (
                    <button type="button" className={btnGhost} onClick={() => onOpenDoc(d.id)} title="Edit in Quotes & Invoices">
                      Open
                    </button>
                  )}
                  {d.share_token && d.status !== 'draft' && (
                    <a className={btnGhost} href={shareUrl(d.share_token)} target="_blank" rel="noopener noreferrer" title="See it as the client does">
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                  {direct && (
                    <button type="button" className={btnGhost} onClick={() => unlink(d)} title="Unlink from this room">
                      <Unlink className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {candidates.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-2">
          <select className={inputCls} value={pick} onChange={(e) => setPick(e.target.value)}>
            <option value="">Link an existing quote, invoice or receipt…</option>
            {candidates.map((d) => (
              <option key={d.id} value={d.id}>
                {d.number} · {d.client_name || 'No client'} · {money(d.doc_type === 'receipt' ? d.amount_paid : d.total, d.currency)} · {d.status}
              </option>
            ))}
          </select>
          <button type="button" className={btnGhost} onClick={link} disabled={!pick || busy}>
            <Link2 className="w-4 h-4" /> Link
          </button>
        </div>
      )}
    </div>
  );
};
