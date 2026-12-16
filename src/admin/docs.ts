import { supabase } from '../lib/supabase';
import { mergeSettings, SiteSettings } from '../lib/content';
import { addDaysISO, calcTotals, DocRow, DocType, LineItem, round2, todayISO } from '../lib/billing';

export interface InquiryLike {
  id: string;
  name: string;
  email: string;
  phone: string;
  package: string;
  brief: string;
  status: string;
}

const db = () => {
  if (!supabase) throw new Error('Supabase is not configured');
  return supabase;
};

export async function loadSettings(): Promise<SiteSettings> {
  const { data } = await db().from('site_settings').select('data').eq('id', 1).maybeSingle();
  return mergeSettings(data?.data);
}

const days = (v: string, fallback: number) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

async function nextNumber(type: DocType): Promise<string> {
  const { data, error } = await db().rpc('next_doc_number', { p_type: type });
  if (error) throw new Error(error.message);
  return data as string;
}

const STATUS_ORDER = ['new', 'contacted', 'in progress', 'done'];
/** Moves an inquiry forward (never backwards) when documents are created */
export async function bumpInquiry(inquiryId: string | null | undefined, to: string) {
  if (!inquiryId) return;
  const { data } = await db().from('inquiries').select('status').eq('id', inquiryId).maybeSingle();
  const cur = STATUS_ORDER.indexOf(data?.status ?? 'new');
  if (cur >= 0 && STATUS_ORDER.indexOf(to) > cur) {
    await db().from('inquiries').update({ status: to }).eq('id', inquiryId);
  }
}

const friendly = (message: string) =>
  message.includes('review_id')
    ? 'To link documents to review rooms, run supabase/review-documents.sql in the Supabase SQL Editor first.'
    : message;

/** Saves a document (insert or update), keeping the stored total in sync */
export async function saveDoc(doc: Partial<DocRow>): Promise<DocRow> {
  const t = calcTotals({
    items: doc.items ?? [],
    discount: doc.discount ?? 0,
    tax_rate: doc.tax_rate ?? 0,
    amount_paid: doc.amount_paid ?? 0,
  });
  const payload: Partial<DocRow> = { ...doc, total: doc.doc_type === 'receipt' ? round2(doc.amount_paid ?? 0) : t.total };
  delete payload.share_token;
  delete payload.created_at;
  if (payload.id) {
    payload.updated_at = new Date().toISOString();
    const { data, error } = await db().from('documents').update(payload).eq('id', payload.id).select().single();
    if (error) throw new Error(friendly(error.message));
    return data as DocRow;
  }
  delete payload.id;
  const { data, error } = await db().from('documents').insert(payload).select().single();
  if (error) throw new Error(friendly(error.message));
  return data as DocRow;
}

/** New blank quotation (optionally for an inquiry) */
/** New quotation. `extra` pre-fills fields, e.g. { review_id, client_name } when started from a review room. */
export async function newQuote(settings: SiteSettings, inquiry?: InquiryLike, extra: Partial<DocRow> = {}): Promise<DocRow> {
  const issue = todayISO();
  // Pull the useful first lines of the brief into the description
  const firstLine =
    inquiry?.brief
      ?.split('\n')
      .map((l) => l.trim())
      .find((l) => l && !l.startsWith('✔')) ?? '';
  const items: LineItem[] = [
    {
      description: inquiry?.package ? inquiry.package.replace(/^Training:\s*/, 'Training — ') : 'Service',
      qty: 1,
      unit_price: 0,
    },
  ];
  const doc = await saveDoc({
    doc_type: 'quote',
    number: await nextNumber('quote'),
    inquiry_id: inquiry?.id ?? null,
    status: 'draft',
    client_name: inquiry?.name ?? '',
    client_email: inquiry?.email ?? '',
    client_phone: inquiry?.phone ?? '',
    client_org: '',
    client_address: '',
    title: inquiry?.package ?? '',
    items,
    discount: 0,
    tax_rate: parseFloat(settings.defaultTaxRate) || 0,
    currency: 'MWK',
    issue_date: issue,
    due_date: addDaysISO(issue, days(settings.quoteValidDays, 30)),
    amount_paid: 0,
    payment_method: '',
    payment_ref: '',
    notes: firstLine && firstLine.length < 200 ? `Based on your request: ${firstLine}` : '',
    meta: {},
    ...extra,
  });
  await bumpInquiry(inquiry?.id, 'contacted');
  return doc;
}

/** Quotation → Invoice (copies client, items and totals) */
export async function quoteToInvoice(quote: DocRow, settings: SiteSettings): Promise<DocRow> {
  const issue = todayISO();
  const doc = await saveDoc({
    doc_type: 'invoice',
    number: await nextNumber('invoice'),
    inquiry_id: quote.inquiry_id ?? null,
    ...(quote.review_id ? { review_id: quote.review_id } : {}),
    source_id: quote.id,
    status: 'draft',
    client_name: quote.client_name,
    client_email: quote.client_email,
    client_phone: quote.client_phone,
    client_org: quote.client_org,
    client_address: quote.client_address,
    title: quote.title,
    items: quote.items,
    discount: quote.discount,
    tax_rate: quote.tax_rate,
    currency: quote.currency,
    issue_date: issue,
    due_date: addDaysISO(issue, days(settings.invoiceDueDays, 14)),
    amount_paid: 0,
    payment_method: '',
    payment_ref: '',
    notes: '',
    meta: { source_number: quote.number },
  });
  if (quote.status === 'draft' || quote.status === 'sent') {
    await db().from('documents').update({ status: 'accepted' }).eq('id', quote.id);
  }
  await bumpInquiry(quote.inquiry_id, 'in progress');
  return doc;
}

/** Records a payment against an invoice: creates a Receipt and updates the invoice balance */
export async function recordPayment(
  invoice: DocRow,
  payment: { amount: number; method: string; ref: string; date: string; note?: string }
): Promise<DocRow> {
  const amount = round2(payment.amount);
  if (!(amount > 0)) throw new Error('Enter the amount received.');
  const t = calcTotals(invoice);
  const paidToDate = round2(t.paid + amount);
  const balanceAfter = round2(Math.max(t.total - paidToDate, 0));

  const receipt = await saveDoc({
    doc_type: 'receipt',
    number: await nextNumber('receipt'),
    inquiry_id: invoice.inquiry_id ?? null,
    ...(invoice.review_id ? { review_id: invoice.review_id } : {}),
    source_id: invoice.id,
    status: 'issued',
    client_name: invoice.client_name,
    client_email: invoice.client_email,
    client_phone: invoice.client_phone,
    client_org: invoice.client_org,
    client_address: invoice.client_address,
    title: invoice.title,
    items: [{ description: `Payment for Invoice ${invoice.number}${invoice.title ? ` — ${invoice.title}` : ''}`, qty: 1, unit_price: amount }],
    discount: 0,
    tax_rate: 0,
    currency: invoice.currency,
    issue_date: payment.date || todayISO(),
    due_date: null,
    amount_paid: amount,
    payment_method: payment.method,
    payment_ref: payment.ref,
    notes: payment.note ?? '',
    meta: {
      invoice_number: invoice.number,
      invoice_total: t.total,
      paid_to_date: paidToDate,
      balance_after: balanceAfter,
      source_number: invoice.number,
    },
  });

  await db()
    .from('documents')
    .update({
      amount_paid: paidToDate,
      status: balanceAfter <= 0 ? 'paid' : 'partially paid',
      updated_at: new Date().toISOString(),
    })
    .eq('id', invoice.id);

  if (balanceAfter <= 0) await bumpInquiry(invoice.inquiry_id, 'done');
  else await bumpInquiry(invoice.inquiry_id, 'in progress');
  return receipt;
}

/** Undo a receipt's effect on its invoice before deleting it */
export async function deleteDoc(doc: DocRow) {
  if (doc.doc_type === 'receipt' && doc.source_id) {
    const { data: inv } = await db().from('documents').select('*').eq('id', doc.source_id).maybeSingle();
    if (inv) {
      const paid = round2(Math.max((inv as DocRow).amount_paid - doc.amount_paid, 0));
      const t = calcTotals({ ...(inv as DocRow), amount_paid: paid });
      await db()
        .from('documents')
        .update({ amount_paid: paid, status: paid <= 0 ? 'sent' : t.balance > 0 ? 'partially paid' : 'paid' })
        .eq('id', inv.id);
    }
  }
  const { error } = await db().from('documents').delete().eq('id', doc.id);
  if (error) throw new Error(error.message);
}
