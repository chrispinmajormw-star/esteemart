import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Copy,
  ExternalLink,
  FilePlus2,
  Loader2,
  Mail,
  MessageCircle,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { SiteSettings, whatsappLink } from '../lib/content';
import {
  adminDocUrl,
  calcTotals,
  DOC_LABEL,
  DOC_STATUSES,
  DocRow,
  DocType,
  money,
  PAYMENT_METHODS,
  prettyDate,
  shareUrl,
  STATUS_STYLE,
  todayISO,
} from '../lib/billing';
import { deleteDoc, loadSettings, newQuote, quoteToInvoice, recordPayment, saveDoc } from './docs';
import { btnDanger, btnGhost, btnPrimary, Field, inputCls, Notice } from './ui';

type Filter = 'all' | DocType;

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => (
  <span
    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${
      STATUS_STYLE[status] || 'bg-slate-100 text-slate-600'
    }`}
  >
    {status}
  </span>
);

// ---------------------------------------------------------------------
// Record payment pop-up
// ---------------------------------------------------------------------
const PaymentDialog: React.FC<{
  invoice: DocRow;
  onClose: () => void;
  onDone: (receipt: DocRow) => void;
}> = ({ invoice, onClose, onDone }) => {
  const t = calcTotals(invoice);
  const [amount, setAmount] = useState(String(t.balance || t.total));
  const [method, setMethod] = useState(PAYMENT_METHODS[0]!);
  const [ref, setRef] = useState('');
  const [date, setDate] = useState(todayISO());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setBusy(true);
    setErr('');
    try {
      const receipt = await recordPayment(invoice, {
        amount: parseFloat(amount.replace(/,/g, '')),
        method,
        ref,
        date,
      });
      onDone(receipt);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl p-6 w-full max-w-md space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="font-display font-bold text-lg">Record payment</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-sm text-slate-500">
          Invoice {invoice.number}: total {money(t.total, invoice.currency)}, already paid {money(t.paid, invoice.currency)},{' '}
          balance <b>{money(t.balance, invoice.currency)}</b>. A receipt will be created automatically.
        </p>
        {err && <Notice kind="error">{err}</Notice>}
        <Field label={`Amount received (${invoice.currency})`}>
          <input className={inputCls} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Method">
            <select className={inputCls} value={method} onChange={(e) => setMethod(e.target.value)}>
              {PAYMENT_METHODS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </Field>
          <Field label="Date received">
            <input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <Field label="Transaction reference (optional)" hint="e.g. Airtel Money transaction ID or bank reference">
          <input className={inputCls} value={ref} onChange={(e) => setRef(e.target.value)} />
        </Field>
        <button type="button" className={btnPrimary + ' w-full'} onClick={submit} disabled={busy}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Banknote className="w-4 h-4" />}
          Save payment &amp; create receipt
        </button>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------
// Editor
// ---------------------------------------------------------------------
const DocEditor: React.FC<{
  docId: string;
  settings: SiteSettings;
  onBack: () => void;
  onOpen: (id: string) => void;
  onChanged: () => void;
}> = ({ docId, settings, onBack, onOpen, onChanged }) => {
  const [doc, setDoc] = useState<DocRow | null>(null);
  const [related, setRelated] = useState<DocRow[]>([]);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [paying, setPaying] = useState(false);
  const [rooms, setRooms] = useState<{ id: string; title: string; client_name: string; inquiry_id: string | null }[]>([]);

  // Review rooms this document can be linked to (empty if billing-and-reviews.sql was not run)
  useEffect(() => {
    supabase!
      .from('review_projects')
      .select('id, title, client_name, inquiry_id')
      .order('updated_at', { ascending: false })
      .then(({ data }) => setRooms(data ?? []));
  }, []);

  const load = useCallback(async () => {
    const { data, error } = await supabase!.from('documents').select('*').eq('id', docId).single();
    if (error) {
      setMsg({ kind: 'error', text: error.message });
      return;
    }
    const d = data as DocRow;
    setDoc(d);
    setDirty(false);
    const ids = [d.source_id].filter(Boolean) as string[];
    const { data: rel } = await supabase!
      .from('documents')
      .select('*')
      .or(`source_id.eq.${d.id}${ids.length ? `,id.in.(${ids.join(',')})` : ''}`)
      .order('created_at');
    setRelated((rel ?? []) as DocRow[]);
  }, [docId]);

  useEffect(() => {
    load();
  }, [load]);

  if (!doc) {
    return (
      <div className="text-sm text-slate-400 flex items-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading…
      </div>
    );
  }

  const isReceipt = doc.doc_type === 'receipt';
  const t = calcTotals(doc);
  const set = <K extends keyof DocRow>(k: K, v: DocRow[K]) => {
    setDoc((d) => (d ? { ...d, [k]: v } : d));
    setDirty(true);
  };
  const setItem = (i: number, k: 'description' | 'qty' | 'unit_price', v: string) => {
    const items = doc.items.map((it, j) =>
      j === i ? { ...it, [k]: k === 'description' ? v : parseFloat(v.replace(/,/g, '')) || 0 } : it
    );
    set('items', items);
  };

  const flash = (kind: 'ok' | 'error', text: string) => {
    setMsg({ kind, text });
    if (kind === 'ok') setTimeout(() => setMsg(null), 3500);
  };

  const save = async (silent = false) => {
    setBusy(true);
    try {
      const saved = await saveDoc(doc);
      setDoc(saved);
      setDirty(false);
      if (!silent) flash('ok', 'Saved.');
      onChanged();
      return saved;
    } catch (e) {
      flash('error', (e as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  };

  const link = shareUrl(doc.share_token!);
  const label = DOC_LABEL[doc.doc_type];
  const shareText = `Hello ${doc.client_name || ''}, here is your ${label.toLowerCase()} ${doc.number} from ${
    settings.brandName
  }${doc.doc_type !== 'receipt' ? ` (${money(isReceipt ? doc.amount_paid : t.total, doc.currency)})` : ''}: ${link}`;
  const wa = whatsappLink(doc.client_phone, shareText);

  const markSent = async () => {
    if (doc.status === 'draft' && doc.doc_type !== 'receipt') {
      await supabase!.from('documents').update({ status: 'sent' }).eq('id', doc.id);
      setDoc({ ...doc, status: 'sent' });
      onChanged();
    }
  };

  const copyLink = async () => {
    if (dirty && !(await save(true))) return;
    await navigator.clipboard?.writeText(link);
    await markSent();
    flash('ok', 'Client link copied. Paste it into WhatsApp, email or SMS.');
  };

  const convert = async () => {
    if (dirty && !(await save(true))) return;
    setBusy(true);
    try {
      const inv = await quoteToInvoice(doc, settings);
      onChanged();
      onOpen(inv.id);
    } catch (e) {
      flash('error', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const extra = isReceipt ? ' The payment will be removed from its invoice.' : '';
    if (!window.confirm(`Delete ${label} ${doc.number}?${extra} This cannot be undone.`)) return;
    try {
      await deleteDoc(doc);
      onChanged();
      onBack();
    } catch (e) {
      flash('error', (e as Error).message);
    }
  };

  return (
    <div className="space-y-5">
      {paying && (
        <PaymentDialog
          invoice={doc}
          onClose={() => setPaying(false)}
          onDone={(r) => {
            setPaying(false);
            onChanged();
            onOpen(r.id);
          }}
        />
      )}

      {/* Top bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button type="button" className={btnGhost} onClick={onBack} title="Back to list">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="font-display font-extrabold text-2xl flex items-center gap-2">
              {label} {doc.number} <StatusBadge status={doc.status} />
            </h2>
            <p className="text-xs text-slate-500">
              Created {new Date(doc.created_at).toLocaleString()}
              {doc.meta?.accepted_by &&
                ` • Accepted online by ${doc.meta.accepted_by} on ${new Date(doc.meta.accepted_at!).toLocaleString()}`}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btnPrimary} onClick={() => save()} disabled={busy || !dirty}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {dirty ? 'Save' : 'Saved'}
          </button>
          <a
            className={btnGhost}
            href={adminDocUrl(doc.id)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={async (e) => {
              if (dirty) {
                e.preventDefault();
                if (await save(true)) window.open(adminDocUrl(doc.id), '_blank');
              }
            }}
          >
            <ExternalLink className="w-4 h-4" /> View / Print PDF
          </a>
        </div>
      </div>

      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

      {/* Next-step actions */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-slate-500 mr-1">Send to client:</span>
        <button type="button" className={btnGhost} onClick={copyLink}>
          <Copy className="w-4 h-4" /> Copy link
        </button>
        {wa && (
          <a className={btnGhost} href={wa} target="_blank" rel="noopener noreferrer" onClick={markSent}>
            <MessageCircle className="w-4 h-4" /> WhatsApp
          </a>
        )}
        {doc.client_email && (
          <a
            className={btnGhost}
            onClick={markSent}
            href={`mailto:${doc.client_email}?subject=${encodeURIComponent(`${label} ${doc.number} from ${settings.brandName}`)}&body=${encodeURIComponent(shareText)}`}
          >
            <Mail className="w-4 h-4" /> Email
          </a>
        )}
        <span className="flex-1" />
        {doc.doc_type === 'quote' && (
          <button type="button" className={btnPrimary} onClick={convert} disabled={busy}>
            Convert to invoice <ArrowRight className="w-4 h-4" />
          </button>
        )}
        {doc.doc_type === 'invoice' && t.balance > 0 && doc.status !== 'cancelled' && (
          <button type="button" className={btnPrimary} onClick={async () => (!dirty || (await save(true))) && setPaying(true)}>
            <Banknote className="w-4 h-4" /> Record payment → receipt
          </button>
        )}
      </div>

      {/* Related documents */}
      {related.length > 0 && (
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="text-slate-500 font-semibold self-center">Linked:</span>
          {related.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => onOpen(r.id)}
              className="px-3 py-1.5 rounded-full bg-white border border-slate-200 hover:border-[#1E88E5] cursor-pointer"
            >
              {DOC_LABEL[r.doc_type]} {r.number} · {money(r.total, r.currency)}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Client */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h3 className="font-display font-bold">Client</h3>
          <Field label="Name *">
            <input className={inputCls} value={doc.client_name} onChange={(e) => set('client_name', e.target.value)} />
          </Field>
          <Field label="Organisation">
            <input className={inputCls} value={doc.client_org} onChange={(e) => set('client_org', e.target.value)} />
          </Field>
          <Field label="Email">
            <input className={inputCls} value={doc.client_email} onChange={(e) => set('client_email', e.target.value)} />
          </Field>
          <Field label="Phone / WhatsApp">
            <input className={inputCls} value={doc.client_phone} onChange={(e) => set('client_phone', e.target.value)} />
          </Field>
          <Field label="Address">
            <textarea
              className={inputCls}
              rows={2}
              value={doc.client_address}
              onChange={(e) => set('client_address', e.target.value)}
            />
          </Field>
          <Field
            label="Client review room"
            hint="The client sees this document (not drafts) under “Receipts & Invoices” in their review room. Linked invoices also count for unlocking final files."
          >
            {(() => {
              const viaInquiry = !doc.review_id && doc.inquiry_id ? rooms.find((r) => r.inquiry_id === doc.inquiry_id) : undefined;
              return (
                <>
                  <select
                    className={inputCls}
                    value={doc.review_id ?? ''}
                    onChange={(e) => set('review_id', e.target.value || null)}
                  >
                    <option value="">{viaInquiry ? `Linked through the inquiry: ${viaInquiry.title}` : 'Not linked'}</option>
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title}
                        {r.client_name ? ` (${r.client_name})` : ''}
                      </option>
                    ))}
                  </select>
                  {(doc.review_id || viaInquiry) && (
                    <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                      ✓ Visible to the client in their review room{doc.status === 'draft' ? ' once it is no longer a draft' : ''}
                    </span>
                  )}
                </>
              );
            })()}
          </Field>
        </div>

        {/* Details */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <Field label="Project / subject">
                <input className={inputCls} value={doc.title} onChange={(e) => set('title', e.target.value)} />
              </Field>
            </div>
            <Field label={isReceipt ? 'Date received' : 'Issue date'}>
              <input type="date" className={inputCls} value={doc.issue_date} onChange={(e) => set('issue_date', e.target.value)} />
            </Field>
            {!isReceipt && (
              <Field label={doc.doc_type === 'quote' ? 'Valid until' : 'Due date'}>
                <input
                  type="date"
                  className={inputCls}
                  value={doc.due_date ?? ''}
                  onChange={(e) => set('due_date', e.target.value || null)}
                />
              </Field>
            )}
            <Field label="Status">
              <select className={inputCls} value={doc.status} onChange={(e) => set('status', e.target.value)}>
                {DOC_STATUSES[doc.doc_type].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
          </div>

          {isReceipt ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label={`Amount received (${doc.currency})`}>
                <input className={inputCls} value={doc.amount_paid} readOnly />
              </Field>
              <Field label="Method">
                <select className={inputCls} value={doc.payment_method} onChange={(e) => set('payment_method', e.target.value)}>
                  {[doc.payment_method, ...PAYMENT_METHODS.filter((m) => m !== doc.payment_method)].filter(Boolean).map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </Field>
              <Field label="Reference">
                <input className={inputCls} value={doc.payment_ref} onChange={(e) => set('payment_ref', e.target.value)} />
              </Field>
              <p className="sm:col-span-3 text-xs text-slate-500">
                The amount can't be edited here, because it was added to invoice {doc.meta?.invoice_number}. To correct it,
                delete this receipt (the payment is removed from the invoice) and record the payment again.
              </p>
            </div>
          ) : (
            <>
              {/* Line items */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[520px]">
                  <thead>
                    <tr className="text-left text-[11px] uppercase tracking-wide text-slate-400">
                      <th className="pb-2 font-semibold">Description</th>
                      <th className="pb-2 font-semibold w-20">Qty</th>
                      <th className="pb-2 font-semibold w-36">Unit price</th>
                      <th className="pb-2 font-semibold w-36 text-right">Amount</th>
                      <th className="w-8" />
                    </tr>
                  </thead>
                  <tbody>
                    {doc.items.map((it, i) => (
                      <tr key={i} className="align-top">
                        <td className="pr-2 pb-2">
                          <textarea
                            rows={1}
                            className={inputCls + ' resize-y'}
                            value={it.description}
                            onChange={(e) => setItem(i, 'description', e.target.value)}
                          />
                        </td>
                        <td className="pr-2 pb-2">
                          <input
                            className={inputCls}
                            inputMode="decimal"
                            value={it.qty}
                            onChange={(e) => setItem(i, 'qty', e.target.value)}
                          />
                        </td>
                        <td className="pr-2 pb-2">
                          <input
                            className={inputCls}
                            inputMode="decimal"
                            value={it.unit_price}
                            onChange={(e) => setItem(i, 'unit_price', e.target.value)}
                          />
                        </td>
                        <td className="pb-2 pt-2 text-right font-semibold whitespace-nowrap">
                          {money((it.qty || 0) * (it.unit_price || 0), doc.currency)}
                        </td>
                        <td className="pb-2 pl-1">
                          <button
                            type="button"
                            className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"
                            onClick={() => set('items', doc.items.filter((_, j) => j !== i))}
                            title="Remove line"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button
                type="button"
                className={btnGhost}
                onClick={() => set('items', [...doc.items, { description: '', qty: 1, unit_price: 0 }])}
              >
                <Plus className="w-4 h-4" /> Add line
              </button>

              {/* Totals */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                <div className="grid grid-cols-2 gap-3">
                  <Field label={`Discount (${doc.currency})`}>
                    <input
                      className={inputCls}
                      inputMode="decimal"
                      value={doc.discount}
                      onChange={(e) => set('discount', parseFloat(e.target.value.replace(/,/g, '')) || 0)}
                    />
                  </Field>
                  <Field label="Tax / VAT %">
                    <input
                      className={inputCls}
                      inputMode="decimal"
                      value={doc.tax_rate}
                      onChange={(e) => set('tax_rate', parseFloat(e.target.value) || 0)}
                    />
                  </Field>
                </div>
                <dl className="text-sm space-y-1 self-end">
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Subtotal</dt>
                    <dd>{money(t.subtotal, doc.currency)}</dd>
                  </div>
                  {t.discount > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Discount</dt>
                      <dd>− {money(t.discount, doc.currency)}</dd>
                    </div>
                  )}
                  {t.tax > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Tax ({doc.tax_rate}%)</dt>
                      <dd>{money(t.tax, doc.currency)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-base pt-1 border-t border-slate-100">
                    <dt>Total</dt>
                    <dd>{money(t.total, doc.currency)}</dd>
                  </div>
                  {doc.doc_type === 'invoice' && (
                    <>
                      <div className="flex justify-between text-emerald-700">
                        <dt>Paid</dt>
                        <dd>{money(t.paid, doc.currency)}</dd>
                      </div>
                      <div className="flex justify-between font-semibold">
                        <dt>Balance due</dt>
                        <dd>{money(t.balance, doc.currency)}</dd>
                      </div>
                    </>
                  )}
                </dl>
              </div>
            </>
          )}

          <Field label="Notes (printed on the document)">
            <textarea className={inputCls} rows={3} value={doc.notes} onChange={(e) => set('notes', e.target.value)} />
          </Field>
        </div>
      </div>

      <div className="flex justify-end">
        <button type="button" className={btnDanger} onClick={remove}>
          <Trash2 className="w-4 h-4" /> Delete {label.toLowerCase()}
        </button>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------
// List
// ---------------------------------------------------------------------
export const DocumentsPanel: React.FC<{
  openDocId?: string | null;
  onOpenDoc: (id: string | null) => void;
}> = ({ openDocId, onOpenDoc }) => {
  const [rows, setRows] = useState<DocRow[]>([]);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase.from('documents').select('*').order('created_at', { ascending: false });
    if (error) setErr(error.message.includes('documents') ? `${error.message}. Did you run billing-and-reviews.sql?` : error.message);
    setRows((data ?? []) as DocRow[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    loadSettings().then(setSettings);
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (filter === 'all' || r.doc_type === filter) &&
        (!q || [r.number, r.client_name, r.client_org, r.title].some((v) => (v || '').toLowerCase().includes(q)))
    );
  }, [rows, filter, search]);

  const summary = useMemo(() => {
    const invoices = rows.filter((r) => r.doc_type === 'invoice' && r.status !== 'cancelled');
    const outstanding = invoices.reduce((s, r) => s + calcTotals(r).balance, 0);
    const year = new Date().getFullYear();
    const received = rows
      .filter((r) => r.doc_type === 'receipt' && r.status !== 'void' && r.issue_date?.startsWith(String(year)))
      .reduce((s, r) => s + r.amount_paid, 0);
    const openQuotes = rows.filter((r) => r.doc_type === 'quote' && ['draft', 'sent'].includes(r.status)).length;
    return { outstanding, received, openQuotes, year };
  }, [rows]);

  const createQuote = async () => {
    if (!settings) return;
    setCreating(true);
    try {
      const q = await newQuote(settings);
      await load();
      onOpenDoc(q.id);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setCreating(false);
    }
  };

  if (openDocId && settings) {
    return (
      <DocEditor
        key={openDocId}
        docId={openDocId}
        settings={settings}
        onBack={() => onOpenDoc(null)}
        onOpen={(id) => onOpenDoc(id)}
        onChanged={load}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display font-extrabold text-2xl text-[#0B1220]">Quotes, Invoices &amp; Receipts</h2>
          <p className="text-sm text-slate-500 mt-1">
            Create a quotation, convert it to an invoice, then record payments to issue receipts.
          </p>
        </div>
        <button type="button" className={btnPrimary} onClick={createQuote} disabled={creating || !settings}>
          {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <FilePlus2 className="w-4 h-4" />}
          New quotation
        </button>
      </div>

      {err && <Notice kind="error">{err}</Notice>}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { label: 'Outstanding on invoices', value: money(summary.outstanding) },
          { label: `Received in ${summary.year}`, value: money(summary.received) },
          { label: 'Open quotations', value: String(summary.openQuotes) },
        ].map((c) => (
          <div key={c.label} className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{c.label}</p>
            <p className="mt-1 font-display font-extrabold text-xl">{c.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="flex flex-wrap gap-2">
          {(['all', 'quote', 'invoice', 'receipt'] as Filter[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                filter === f ? 'bg-[#0B1220] text-white' : 'bg-white text-slate-600 border border-slate-200 hover:border-[#1E88E5]'
              }`}
            >
              {f === 'all' ? 'All' : `${DOC_LABEL[f]}s`}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            className={inputCls + ' pl-9'}
            placeholder="Search number or client…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
        {loading && (
          <div className="p-6 text-sm text-slate-400 flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading…
          </div>
        )}
        {!loading && filtered.length === 0 && (
          <div className="p-8 text-center text-sm text-slate-400">
            No documents yet. Create one here, or from an inquiry in Inquiries &amp; Bookings.
          </div>
        )}
        {filtered.map((r) => {
          const t = calcTotals(r);
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => onOpenDoc(r.id)}
              className="w-full text-left p-4 flex flex-wrap items-center gap-3 hover:bg-sky-50/50 cursor-pointer"
            >
              <span className="w-24 text-[11px] font-bold uppercase text-slate-400">{DOC_LABEL[r.doc_type]}</span>
              <span className="w-32 font-mono text-sm font-semibold">{r.number}</span>
              <span className="flex-1 min-w-[160px]">
                <span className="block text-sm font-semibold">{r.client_name || '(no client)'}</span>
                <span className="block text-xs text-slate-500 truncate">{r.title}</span>
              </span>
              <span className="text-xs text-slate-500 w-28">{prettyDate(r.issue_date)}</span>
              <span className="w-40 text-right text-sm font-semibold">
                {money(r.total, r.currency)}
                {r.doc_type === 'invoice' && t.balance > 0 && t.paid > 0 && (
                  <span className="block text-[11px] font-normal text-amber-600">{money(t.balance, r.currency)} due</span>
                )}
              </span>
              <span className="w-28 text-right">
                <StatusBadge status={r.status} />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
