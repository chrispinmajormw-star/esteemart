import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Printer } from 'lucide-react';
import { mountPage } from '../site/mount';
import { supabase } from '../lib/supabase';
import { DEFAULT_SETTINGS, mergeSettings, SiteSettings } from '../lib/content';
import { assetUrl } from '../utils/assets';
import { calcTotals, DOC_LABEL, DocRow, money, prettyDate } from '../lib/billing';

const NAVY = '#071C41';
const BLUE = '#0690CF';

const params = new URLSearchParams(window.location.search);
const token = params.get('t');
const docId = params.get('id');
const siteRoot = window.location.href.replace(/[^/]*$/, '').split('?')[0];

const DocumentPage: React.FC = () => {
  const [doc, setDoc] = useState<DocRow | null>(null);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [acceptName, setAcceptName] = useState('');
  const [agree, setAgree] = useState(false);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    (async () => {
      if (!supabase) {
        setError('The document service is not available.');
        setLoading(false);
        return;
      }
      const [{ data: s }, res] = await Promise.all([
        supabase.from('site_settings').select('data').eq('id', 1).maybeSingle(),
        token
          ? supabase.rpc('get_shared_document', { p_token: token })
          : docId
            ? supabase.from('documents').select('*').eq('id', docId).maybeSingle()
            : Promise.resolve({ data: null, error: null }),
      ]);
      setSettings(mergeSettings(s?.data));
      if (res.error) setError(res.error.message);
      else if (!res.data) setError(docId ? 'Document not found, or you are not signed in to the dashboard.' : 'This link is not valid.');
      else setDoc(res.data as DocRow);
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    if (doc) document.title = `${DOC_LABEL[doc.doc_type]} ${doc.number} | ${settings.brandName}`;
  }, [doc, settings.brandName]);

  const accept = async () => {
    if (!token || !supabase) return;
    setAccepting(true);
    setError('');
    const { data, error: err } = await supabase.rpc('accept_quote', { p_token: token, p_name: acceptName });
    setAccepting(false);
    if (err) setError(err.message);
    else setDoc(data as DocRow);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#0690CF]" />
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-center">
        <div>
          <img src={assetUrl('images/brand/logo-horizontal-color.png')} alt={settings.brandName} className="h-10 mx-auto" />
          <p className="mt-6 text-sm text-slate-600">{error}</p>
        </div>
      </div>
    );
  }

  const t = calcTotals(doc);
  const isQuote = doc.doc_type === 'quote';
  const isInvoice = doc.doc_type === 'invoice';
  const isReceipt = doc.doc_type === 'receipt';
  const paidStamp = isReceipt || (isInvoice && t.total > 0 && t.balance <= 0);
  const canAccept = isQuote && !!token && ['draft', 'sent'].includes(doc.status);
  const expired = isQuote && doc.due_date && doc.due_date < new Date().toISOString().slice(0, 10);

  const from = [
    settings.businessAddress,
    settings.registrationNo && `Reg./TPIN: ${settings.registrationNo}`,
    settings.email,
    settings.phone,
  ].filter(Boolean) as string[];

  return (
    <div className="min-h-screen bg-slate-100 print:bg-white py-6 sm:py-10 px-3 print:p-0">
      <style>{`
        @page { size: A4; margin: 12mm; }
        @media print {
          html, body { background: #fff !important; }
          .doc-paper { box-shadow: none !important; border: 0 !important; width: auto !important; padding: 0 !important; }
          * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>

      {/* Toolbar */}
      <div className="max-w-[210mm] mx-auto mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <p className="text-sm text-slate-600">
          {DOC_LABEL[doc.doc_type]} from <b>{settings.brandName}</b>
        </p>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#071C41] text-white text-sm font-semibold hover:bg-[#0690CF] cursor-pointer"
        >
          <Printer className="w-4 h-4" /> Print / Save as PDF
        </button>
      </div>

      {/* Paper */}
      <div className="doc-paper relative max-w-[210mm] mx-auto bg-white shadow-xl border border-slate-200 p-8 sm:p-12 text-[13px] text-slate-700 overflow-hidden">
        {/* Top colour band */}
        <div className="absolute top-0 left-0 right-0 h-2" style={{ background: `linear-gradient(90deg, ${NAVY}, ${BLUE})` }} />

        {paidStamp && (
          <div
            className="absolute top-[300px] right-14 rotate-[-14deg] border-4 rounded-lg px-5 py-1.5 font-display font-extrabold text-3xl tracking-widest opacity-80 pointer-events-none"
            style={{ color: '#059669', borderColor: '#059669' }}
          >
            PAID
          </div>
        )}
        {isQuote && doc.status === 'accepted' && (
          <div
            className="absolute top-[300px] right-14 rotate-[-14deg] border-4 rounded-lg px-4 py-1 font-display font-extrabold text-2xl tracking-widest opacity-80 pointer-events-none"
            style={{ color: '#059669', borderColor: '#059669' }}
          >
            ACCEPTED
          </div>
        )}

        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between gap-6">
          <div>
            <img src={assetUrl('images/brand/logo-horizontal-color.png')} alt={settings.brandName} className="h-11 w-auto" />
            <div className="mt-4 space-y-0.5 text-xs text-slate-500 whitespace-pre-line">
              {from.map((l) => (
                <p key={l}>{l}</p>
              ))}
            </div>
          </div>
          <div className="sm:text-right">
            <h1 className="font-display font-extrabold text-3xl tracking-wide" style={{ color: NAVY }}>
              {DOC_LABEL[doc.doc_type].toUpperCase()}
            </h1>
            <p className="mt-1 font-mono text-sm font-semibold" style={{ color: BLUE }}>
              {doc.number}
            </p>
            <dl className="mt-3 text-xs space-y-0.5">
              <div>
                <dt className="inline text-slate-400">{isReceipt ? 'Date received: ' : 'Date: '}</dt>
                <dd className="inline font-semibold">{prettyDate(doc.issue_date)}</dd>
              </div>
              {!isReceipt && doc.due_date && (
                <div>
                  <dt className="inline text-slate-400">{isQuote ? 'Valid until: ' : 'Due date: '}</dt>
                  <dd className="inline font-semibold">{prettyDate(doc.due_date)}</dd>
                </div>
              )}
              {doc.meta?.source_number && (
                <div>
                  <dt className="inline text-slate-400">{isReceipt ? 'Invoice: ' : 'Ref. quotation: '}</dt>
                  <dd className="inline font-semibold">{doc.meta.source_number}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>

        {/* Bill to */}
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
              {isReceipt ? 'Received from' : isQuote ? 'Prepared for' : 'Bill to'}
            </p>
            <p className="mt-1 font-semibold text-[14px]" style={{ color: NAVY }}>
              {doc.client_name}
            </p>
            {doc.client_org && <p>{doc.client_org}</p>}
            {doc.client_address && <p className="whitespace-pre-line">{doc.client_address}</p>}
            {doc.client_email && <p>{doc.client_email}</p>}
            {doc.client_phone && <p>{doc.client_phone}</p>}
          </div>
          {doc.title && (
            <div className="rounded-xl p-4 border border-slate-100">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Project</p>
              <p className="mt-1 font-semibold" style={{ color: NAVY }}>
                {doc.title}
              </p>
            </div>
          )}
        </div>

        {/* Receipt summary */}
        {isReceipt ? (
          <div className="mt-8">
            <div className="rounded-2xl p-6 text-white" style={{ background: `linear-gradient(135deg, ${NAVY}, ${BLUE})` }}>
              <p className="text-xs uppercase tracking-widest opacity-80">Amount received</p>
              <p className="mt-1 font-display font-extrabold text-3xl">{money(doc.amount_paid, doc.currency)}</p>
              <p className="mt-2 text-xs opacity-90">
                {doc.payment_method && `Paid by ${doc.payment_method}`}
                {doc.payment_ref && ` • Ref: ${doc.payment_ref}`}
              </p>
            </div>
            <table className="mt-6 w-full">
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-2">{doc.items[0]?.description}</td>
                  <td className="py-2 text-right font-semibold">{money(doc.amount_paid, doc.currency)}</td>
                </tr>
                {doc.meta?.invoice_total !== undefined && (
                  <>
                    <tr>
                      <td className="py-2 text-slate-500">Invoice total</td>
                      <td className="py-2 text-right">{money(doc.meta.invoice_total, doc.currency)}</td>
                    </tr>
                    <tr>
                      <td className="py-2 text-slate-500">Total paid to date</td>
                      <td className="py-2 text-right">{money(doc.meta.paid_to_date ?? 0, doc.currency)}</td>
                    </tr>
                    <tr>
                      <td className="py-2 font-semibold">Balance remaining</td>
                      <td className="py-2 text-right font-semibold">{money(doc.meta.balance_after ?? 0, doc.currency)}</td>
                    </tr>
                  </>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <>
            {/* Items */}
            <table className="mt-8 w-full">
              <thead>
                <tr className="text-white text-[11px] uppercase tracking-wider" style={{ background: NAVY }}>
                  <th className="text-left py-2.5 px-3 font-semibold rounded-l-lg">Description</th>
                  <th className="text-right py-2.5 px-3 font-semibold w-14">Qty</th>
                  <th className="text-right py-2.5 px-3 font-semibold w-32">Unit price</th>
                  <th className="text-right py-2.5 px-3 font-semibold w-36 rounded-r-lg">Amount</th>
                </tr>
              </thead>
              <tbody>
                {doc.items.map((it, i) => (
                  <tr key={i} className={i % 2 ? 'bg-slate-50' : ''}>
                    <td className="py-2.5 px-3 whitespace-pre-line align-top">{it.description}</td>
                    <td className="py-2.5 px-3 text-right align-top">{it.qty}</td>
                    <td className="py-2.5 px-3 text-right align-top whitespace-nowrap">{money(it.unit_price, doc.currency)}</td>
                    <td className="py-2.5 px-3 text-right align-top whitespace-nowrap font-semibold">
                      {money((it.qty || 0) * (it.unit_price || 0), doc.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Totals */}
            <div className="mt-4 flex justify-end">
              <dl className="w-full sm:w-80 space-y-1.5">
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
                    <dt className="text-slate-500">Tax / VAT ({doc.tax_rate}%)</dt>
                    <dd>{money(t.tax, doc.currency)}</dd>
                  </div>
                )}
                <div
                  className="flex justify-between items-center rounded-lg px-3 py-2 text-white font-bold text-[15px]"
                  style={{ background: BLUE }}
                >
                  <dt>Total</dt>
                  <dd>{money(t.total, doc.currency)}</dd>
                </div>
                {isInvoice && t.paid > 0 && (
                  <>
                    <div className="flex justify-between text-emerald-700">
                      <dt>Paid</dt>
                      <dd>− {money(t.paid, doc.currency)}</dd>
                    </div>
                    <div className="flex justify-between font-bold" style={{ color: NAVY }}>
                      <dt>Balance due</dt>
                      <dd>{money(t.balance, doc.currency)}</dd>
                    </div>
                  </>
                )}
              </dl>
            </div>

            {/* Payment details */}
            {settings.paymentDetails && !(isInvoice && t.balance <= 0) && (
              <div className="mt-8 rounded-xl border p-4" style={{ borderColor: `${BLUE}55`, background: `${BLUE}0D` }}>
                <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: BLUE }}>
                  How to pay
                </p>
                <p className="mt-1.5 whitespace-pre-line">{settings.paymentDetails}</p>
                <p className="mt-2 text-xs text-slate-500">Please use {doc.number} as the payment reference.</p>
              </div>
            )}
          </>
        )}

        {doc.notes && (
          <div className="mt-6">
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Notes</p>
            <p className="mt-1 whitespace-pre-line">{doc.notes}</p>
          </div>
        )}

        {/* Terms line */}
        <p className="mt-6 text-[11px] text-slate-500 leading-relaxed">
          {isQuote &&
            `This quotation is valid until ${prettyDate(doc.due_date)}. Unless agreed otherwise, work begins after acceptance and a 50% deposit; the balance is due on completion. `}
          {isInvoice && `Payment is due by ${prettyDate(doc.due_date)}. `}
          This {DOC_LABEL[doc.doc_type].toLowerCase()} is subject to our Terms of Service and Cancellation &amp; Refund Policy:{' '}
          <a href={`${siteRoot}terms.html`} className="underline" style={{ color: BLUE }}>
            {siteRoot.replace(/^https?:\/\//, '')}terms.html
          </a>
        </p>

        {isQuote && doc.meta?.accepted_by && (
          <p className="mt-3 text-xs font-semibold text-emerald-700">
            ✔ Accepted online by {doc.meta.accepted_by} on {new Date(doc.meta.accepted_at!).toLocaleString()}
          </p>
        )}

        {/* Footer */}
        <div className="mt-10 pt-4 border-t border-slate-200 flex flex-col sm:flex-row justify-between gap-2 text-[11px] text-slate-400">
          <span>{settings.documentFooter}</span>
          <span>
            {settings.brandName} · {siteRoot.replace(/^https?:\/\//, '').replace(/\/$/, '')}
          </span>
        </div>
        <p className="mt-1 text-[10px] text-slate-300">Electronically generated document, valid without signature.</p>
      </div>

      {/* Client accepts quote */}
      {isQuote && token && (
        <div className="max-w-[210mm] mx-auto mt-5 print:hidden">
          {canAccept && !expired ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
              <h2 className="font-display font-bold text-lg" style={{ color: NAVY }}>
                Accept this quotation
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Type your full name to accept. We&apos;ll then send you an invoice for the deposit.
              </p>
              {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
              <div className="mt-4 flex flex-col sm:flex-row gap-3">
                <input
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0690CF]"
                  placeholder="Your full name"
                  value={acceptName}
                  onChange={(e) => setAcceptName(e.target.value)}
                />
                <button
                  type="button"
                  disabled={accepting || !agree || acceptName.trim().length < 3}
                  onClick={accept}
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#071C41] text-white text-sm font-semibold hover:bg-[#0690CF] disabled:opacity-50 cursor-pointer"
                >
                  {accepting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  Accept quotation
                </button>
              </div>
              <label className="mt-3 flex items-start gap-2 text-xs text-slate-600 cursor-pointer">
                <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 accent-[#0690CF]" />
                <span>
                  I agree to the{' '}
                  <a href="terms.html" target="_blank" rel="noopener" className="font-semibold text-[#0690CF] underline">
                    Terms of Service
                  </a>{' '}
                  and{' '}
                  <a href="refund.html" target="_blank" rel="noopener" className="font-semibold text-[#0690CF] underline">
                    Cancellation &amp; Refund Policy
                  </a>
                  .
                </span>
              </label>
            </div>
          ) : doc.status === 'accepted' ? (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800">
              ✔ Thank you! This quotation has been accepted. We&apos;ll be in touch with your invoice.
            </div>
          ) : expired ? (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-800">
              This quotation has expired. Please contact us for an updated quote.
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
};

mountPage(<DocumentPage />);
