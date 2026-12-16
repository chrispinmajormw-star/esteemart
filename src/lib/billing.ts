// Shared logic for Quotations, Invoices and Receipts (used by the dashboard and document.html)

export type DocType = 'quote' | 'invoice' | 'receipt';

export interface LineItem {
  description: string;
  qty: number;
  unit_price: number;
}

export interface DocMeta {
  accepted_by?: string;
  accepted_at?: string;
  /** receipts: snapshot of the invoice it pays */
  invoice_number?: string;
  invoice_total?: number;
  paid_to_date?: number;
  balance_after?: number;
  /** invoices/receipts: number of the document it was made from */
  source_number?: string;
}

export interface DocRow {
  id: string;
  doc_type: DocType;
  number: string;
  inquiry_id?: string | null;
  /** Client review room this document belongs to (shown to the client there) */
  review_id?: string | null;
  source_id?: string | null;
  status: string;
  client_name: string;
  client_email: string;
  client_phone: string;
  client_org: string;
  client_address: string;
  title: string;
  items: LineItem[];
  discount: number;
  tax_rate: number;
  total: number;
  currency: string;
  issue_date: string;
  due_date: string | null;
  amount_paid: number;
  payment_method: string;
  payment_ref: string;
  notes: string;
  meta: DocMeta;
  share_token?: string;
  created_at: string;
  updated_at?: string;
}

export const DOC_LABEL: Record<DocType, string> = {
  quote: 'Quotation',
  invoice: 'Invoice',
  receipt: 'Receipt',
};

export const DOC_STATUSES: Record<DocType, string[]> = {
  quote: ['draft', 'sent', 'accepted', 'declined', 'expired'],
  invoice: ['draft', 'sent', 'partially paid', 'paid', 'overdue', 'cancelled'],
  receipt: ['issued', 'void'],
};

export const STATUS_STYLE: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-600',
  sent: 'bg-sky-100 text-sky-700',
  accepted: 'bg-emerald-100 text-emerald-700',
  declined: 'bg-rose-100 text-rose-700',
  expired: 'bg-amber-100 text-amber-700',
  'partially paid': 'bg-amber-100 text-amber-700',
  paid: 'bg-emerald-100 text-emerald-700',
  overdue: 'bg-rose-100 text-rose-700',
  cancelled: 'bg-slate-100 text-slate-500',
  issued: 'bg-emerald-100 text-emerald-700',
  void: 'bg-slate-100 text-slate-500',
};

export const PAYMENT_METHODS = ['Airtel Money', 'TNM Mpamba', 'Bank transfer', 'Cash', 'Cheque', 'Other'];

const num = (v: unknown) => {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/,/g, ''));
  return Number.isFinite(n) ? n : 0;
};

export const round2 = (n: number) => Math.round(n * 100) / 100;

export interface Totals {
  subtotal: number;
  discount: number;
  taxable: number;
  tax: number;
  total: number;
  paid: number;
  balance: number;
}

export function calcTotals(doc: Pick<DocRow, 'items' | 'discount' | 'tax_rate' | 'amount_paid'>): Totals {
  const subtotal = round2((doc.items || []).reduce((sum, it) => sum + num(it.qty) * num(it.unit_price), 0));
  const discount = Math.min(round2(num(doc.discount)), subtotal);
  const taxable = round2(subtotal - discount);
  const tax = round2((taxable * num(doc.tax_rate)) / 100);
  const total = round2(taxable + tax);
  const paid = round2(num(doc.amount_paid));
  return { subtotal, discount, taxable, tax, total, paid, balance: round2(Math.max(total - paid, 0)) };
}

export const money = (n: number, currency = 'MWK') =>
  `${currency} ${num(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const addDaysISO = (iso: string, days: number) => {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y!, (m ?? 1) - 1, d ?? 1);
  dt.setDate(dt.getDate() + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
};

export const prettyDate = (iso?: string | null) => {
  if (!iso) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

/** Link the client can open (no login) */
export const shareUrl = (token: string) =>
  new URL(`document.html?t=${encodeURIComponent(token)}`, window.location.href.replace(/[^/]*$/, '')).toString();

/** Link for the admin (requires login) */
export const adminDocUrl = (id: string) => `document.html?id=${encodeURIComponent(id)}`;
