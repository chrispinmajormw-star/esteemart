import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, ChevronDown, Loader2, Plus, Send, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { fmtDate } from '../../lib/auth';
import { freelancerUrl, HireRequest, MarketQuote, marketError, mwk, QuoteItem, requestBadge } from '../../lib/market';
import { ProjectPanel } from './Project';
import { btnBlue, btnLine, field, label, ProtectionNote } from './ui';

type Side = 'client' | 'freelancer';

// ---------------------------------------------------------------------
// Message thread on a request (checks for new messages every 8 seconds)
// ---------------------------------------------------------------------
interface Msg {
  id: number;
  sender_id: string | null;
  sender_name: string;
  sender_role: string;
  body: string;
  created_at: string;
}

const Thread: React.FC<{ requestId: string; meId: string }> = ({ requestId, meId }) => {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const box = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const { data } = await supabase!.from('request_messages').select('*').eq('request_id', requestId).order('created_at').limit(300);
    setMsgs((data as Msg[]) || []);
  }, [requestId]);

  useEffect(() => {
    load();
    const t = window.setInterval(() => document.visibilityState === 'visible' && load(), 8000);
    return () => window.clearInterval(t);
  }, [load]);

  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [msgs]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    setError('');
    const { error: err } = await supabase!.rpc('send_request_message', { p_request: requestId, p_body: text });
    setBusy(false);
    if (err) return setError(marketError(err.message, 'Your message was not sent.'));
    setText('');
    load();
  };

  return (
    <div className="rounded-2xl border border-[#D6E4F3] overflow-hidden">
      <div ref={box} className="h-64 overflow-y-auto p-4 space-y-2.5 bg-[#F7FAFD]">
        {msgs.length === 0 ? (
          <p className="h-full flex items-center justify-center text-center text-[13.5px] text-slate-500 px-4">
            Messages here are private between the client and the freelancer.
          </p>
        ) : (
          msgs.map((m) => {
            const mine = m.sender_id === meId;
            return (
              <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 ${mine ? 'bg-[#0690CF] text-white rounded-br-md' : 'bg-white border border-[#E1EAF5] text-[#1F2E4A] rounded-bl-md'}`}>
                  {!mine && <p className="text-[12px] font-semibold text-[#071C41]">{m.sender_name}</p>}
                  <p className="text-[14px] whitespace-pre-wrap break-words">{m.body}</p>
                  <p className={`mt-0.5 text-[11px] ${mine ? 'text-white/75' : 'text-slate-400'}`}>{fmtDate(m.created_at, true)}</p>
                </div>
              </div>
            );
          })
        )}
      </div>
      <form onSubmit={send} className="flex gap-2 p-3 border-t border-[#D6E4F3] bg-white">
        <input value={text} onChange={(e) => setText(e.target.value)} className={field} placeholder="Write a message" aria-label="Message" />
        <button type="submit" disabled={busy || !text.trim()} aria-label="Send" className="shrink-0 w-11 rounded-xl bg-[#0690CF] text-white flex items-center justify-center disabled:opacity-50 cursor-pointer">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </form>
      {error && <p className="px-4 pb-3 text-[13px] text-rose-600">{error}</p>}
    </div>
  );
};

// ---------------------------------------------------------------------
// A quote, as both sides see it
// ---------------------------------------------------------------------
const QuoteView: React.FC<{ q: MarketQuote; side: Side; onChanged: () => void }> = ({ q, side, onChanged }) => {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const respond = async (accept: boolean) => {
    if (!accept && !window.confirm('Decline this quote? You can still ask for a new one in the messages.')) return;
    setBusy(accept ? 'yes' : 'no');
    setError('');
    const { error: err } = await supabase!.rpc('respond_market_quote', { p_quote: q.id, p_accept: accept });
    setBusy('');
    if (err) return setError(marketError(err.message));
    onChanged();
  };
  const tag: Record<MarketQuote['status'], string> = {
    sent: side === 'client' ? 'Waiting for your answer' : 'Sent to client',
    accepted: 'Accepted',
    declined: 'Declined',
    withdrawn: 'Replaced',
  };

  return (
    <div className={`rounded-2xl border p-5 ${q.status === 'accepted' ? 'border-emerald-300 bg-emerald-50/40' : q.status === 'sent' ? 'border-[#0690CF]/40' : 'border-[#E1EAF5] opacity-70'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-display font-semibold text-[16px] text-[#071C41]">Quote, {fmtDate(q.created_at)}</p>
        <span className="text-[12.5px] font-semibold text-slate-600">{tag[q.status]}</span>
      </div>
      <table className="mt-3 w-full text-[14px]">
        <tbody>
          {q.items.map((it, i) => (
            <tr key={i} className="border-b border-[#EEF3F9]">
              <td className="py-2 pr-3 text-[#1F2E4A]">{it.description}</td>
              <td className="py-2 text-right whitespace-nowrap text-[#1F2E4A]">{mwk(it.amount)}</td>
            </tr>
          ))}
          <tr>
            <td className="pt-3 font-semibold text-[#071C41]">Total</td>
            <td className="pt-3 text-right font-display font-bold text-[18px] text-[#071C41] whitespace-nowrap">{mwk(q.total)}</td>
          </tr>
        </tbody>
      </table>
      <p className="mt-3 text-[13px] text-slate-600">
        {q.delivery_days ? `Delivery in ${q.delivery_days} day${q.delivery_days === 1 ? '' : 's'}. ` : ''}
        {q.valid_until ? `Valid until ${fmtDate(q.valid_until)}.` : ''}
      </p>
      {q.notes && <p className="mt-2 text-[14px] text-[#1F2E4A] whitespace-pre-line">{q.notes}</p>}
      {side === 'client' && q.status === 'sent' && (
        <div className="mt-4 space-y-3">
          <ProtectionNote />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnBlue} disabled={!!busy} onClick={() => respond(true)}>
              {busy === 'yes' && <Loader2 className="w-4 h-4 animate-spin" />} Accept quote
            </button>
            <button type="button" className={btnLine} disabled={!!busy} onClick={() => respond(false)}>
              Decline
            </button>
          </div>
        </div>
      )}
      {error && <p className="mt-2 text-[13.5px] text-rose-600">{error}</p>}
    </div>
  );
};

// ---------------------------------------------------------------------
// Freelancer: build an itemised quote
// ---------------------------------------------------------------------
const QuoteBuilder: React.FC<{ request: HireRequest; onDone: () => void; onCancel: () => void }> = ({ request, onDone, onCancel }) => {
  const [items, setItems] = useState<{ description: string; amount: string }[]>([{ description: request.title, amount: '' }]);
  const [days, setDays] = useState('7');
  const [valid, setValid] = useState(() => new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const total = items.reduce((s, it) => s + (Number(it.amount.replace(/[^\d.]/g, '')) || 0), 0);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const list: QuoteItem[] = items
      .filter((it) => it.description.trim() || it.amount.trim())
      .map((it) => ({ description: it.description.trim(), amount: Number(it.amount.replace(/[^\d.]/g, '')) || 0 }));
    setBusy(true);
    setError('');
    const { error: err } = await supabase!.rpc('send_market_quote', {
      p_request: request.id,
      p_items: list,
      p_delivery_days: Number(days) || null,
      p_notes: notes,
      p_valid_until: valid || null,
    });
    setBusy(false);
    if (err) return setError(marketError(err.message, 'The quote was not sent. Please try again.'));
    onDone();
  };

  return (
    <form onSubmit={send} className="rounded-2xl border border-[#0690CF]/40 bg-sky-50/40 p-5 space-y-4">
      <p className="font-display font-semibold text-[16px] text-[#071C41]">New quote</p>
      <div className="space-y-2">
        {items.map((it, i) => (
          <div key={i} className="grid grid-cols-12 gap-2">
            <input className={`${field} col-span-7 sm:col-span-8`} placeholder="Item, e.g. Logo, 3 concepts" value={it.description} onChange={(e) => setItems((l) => l.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} aria-label="Item" />
            <input className={`${field} col-span-4 sm:col-span-3`} inputMode="numeric" placeholder="Amount (MWK)" value={it.amount} onChange={(e) => setItems((l) => l.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))} aria-label="Amount in MWK" />
            <button type="button" aria-label="Remove item" disabled={items.length === 1} onClick={() => setItems((l) => l.filter((_, j) => j !== i))} className="col-span-1 p-2 rounded-lg text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
        <button type="button" onClick={() => setItems((l) => [...l, { description: '', amount: '' }])} className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#0690CF] cursor-pointer">
          <Plus className="w-4 h-4" /> Add item
        </button>
      </div>
      <p className="text-right font-display font-bold text-[18px] text-[#071C41]">Total {mwk(total)}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={label} htmlFor="q-days">Delivery time (days)</label>
          <input id="q-days" type="number" min={1} value={days} onChange={(e) => setDays(e.target.value)} className={field} />
        </div>
        <div>
          <label className={label} htmlFor="q-valid">Quote valid until</label>
          <input id="q-valid" type="date" value={valid} onChange={(e) => setValid(e.target.value)} className={field} />
        </div>
      </div>
      <div>
        <label className={label} htmlFor="q-notes">
          Notes <span className="font-normal text-slate-400">(optional)</span>
        </label>
        <textarea id="q-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className={`${field} resize-y`} placeholder="What's included, number of revisions, what you need from the client" />
      </div>
      {error && <p className="text-[13.5px] text-rose-600">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className={btnBlue}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} Send quote
        </button>
        <button type="button" onClick={onCancel} className={btnLine}>
          Cancel
        </button>
      </div>
    </form>
  );
};

// ---------------------------------------------------------------------
// The list of requests (sent by a client, or received by a freelancer)
// ---------------------------------------------------------------------
export const RequestsList: React.FC<{ side: Side; meId: string; names: Record<string, string>; openId?: string; emptyText: React.ReactNode }> = ({
  side,
  meId,
  names,
  openId,
  emptyText,
}) => {
  const [rows, setRows] = useState<HireRequest[] | null>(null);
  const [quotes, setQuotes] = useState<MarketQuote[]>([]);
  const [open, setOpen] = useState<string | null>(openId || null);
  const [quoting, setQuoting] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase!
      .from('hire_requests')
      .select('*')
      .eq(side === 'client' ? 'client_id' : 'freelancer_id', meId)
      .order('updated_at', { ascending: false });
    const list = (data as HireRequest[]) || [];
    setRows(list);
    if (list.length) {
      const { data: q } = await supabase!.from('market_quotes').select('*').in('request_id', list.map((r) => r.id)).order('created_at', { ascending: false });
      setQuotes((q as MarketQuote[]) || []);
    } else setQuotes([]);
  }, [side, meId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (openId) setOpen(openId);
  }, [openId]);

  const close = async (r: HireRequest) => {
    const what = side === 'client' ? 'Cancel this request?' : 'Decline this request? The client will see that you declined.';
    if (!window.confirm(what)) return;
    await supabase!.rpc('close_request', { p_request: r.id });
    load();
  };

  if (rows === null) {
    return (
      <div className="py-12 flex justify-center">
        <Loader2 className="w-5 h-5 animate-spin text-[#0690CF]" />
      </div>
    );
  }
  if (rows.length === 0) return <div className="rounded-2xl border border-dashed border-[#C9D7E8] p-8 text-center text-[14.5px] text-slate-600">{emptyText}</div>;

  return (
    <ul className="space-y-3">
      {rows.map((r) => {
        const [label_, cls] = requestBadge(r);
        const qs = quotes.filter((q) => q.request_id === r.id);
        const isOpen = open === r.id;
        const other = side === 'client' ? names[r.freelancer_id] || 'Freelancer' : r.client_name || 'Client';
        const live = r.status === 'new' || r.status === 'quoted';
        return (
          <li key={r.id} id={`request-${r.id}`} className="rounded-2xl border border-[#D6E4F3] bg-white overflow-hidden">
            <button type="button" onClick={() => setOpen(isOpen ? null : r.id)} className="w-full text-left px-5 py-4 flex flex-wrap items-center gap-x-4 gap-y-1 hover:bg-slate-50/60 cursor-pointer">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-[15.5px] text-[#071C41]">{r.title}</p>
                <p className="text-[13px] text-slate-500">
                  {side === 'client' ? 'To' : 'From'} {other} • {fmtDate(r.created_at)}
                  {r.job_id ? ' • from your job post' : ''}
                </p>
              </div>
              <span className={`px-2.5 py-1 rounded-full text-[12px] font-semibold ${cls}`}>{label_}</span>
              <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>

            {isOpen && (
              <div className="px-5 pb-5 pt-1 border-t border-[#EEF3F9] space-y-5">
                <div className="pt-3">
                  <p className="text-[14.5px] leading-[1.7] text-[#1F2E4A] whitespace-pre-line">{r.details}</p>
                  <p className="mt-2 text-[13px] text-slate-500">
                    Budget: {r.budget || 'not given'} • Needed by: {r.deadline ? fmtDate(r.deadline) : 'flexible'}
                    {side === 'client' && (
                      <>
                        {' • '}
                        <a href={freelancerUrl(r.freelancer_id)} className="font-semibold text-[#0690CF] hover:underline">
                          View freelancer
                        </a>
                      </>
                    )}
                  </p>
                </div>

                {r.stage ? (
                  <ProjectPanel requestId={r.id} side={side} meId={meId} onChanged={load} />
                ) : (
                  r.status === 'accepted' && (
                    <p className="flex gap-2 rounded-xl bg-emerald-50 p-4 text-[14px] text-emerald-800">
                      <CheckCircle2 className="w-5 h-5 shrink-0" />
                      {side === 'client'
                        ? 'You accepted the quote. estemsol will contact you with payment instructions; the freelancer starts once your payment is confirmed, and is paid when you approve the final work.'
                        : 'The client accepted your quote. estemsol will confirm when the client has paid; start the work after that. You are paid when the client approves the final work.'}
                    </p>
                  )
                )}

                {qs.length > 0 && (
                  <div className="space-y-3">
                    {qs.map((q) => (
                      <QuoteView key={q.id} q={q} side={side} onChanged={load} />
                    ))}
                  </div>
                )}

                {side === 'freelancer' && live && (
                  quoting === r.id ? (
                    <QuoteBuilder request={r} onDone={() => { setQuoting(null); load(); }} onCancel={() => setQuoting(null)} />
                  ) : (
                    <button type="button" className={btnBlue} onClick={() => setQuoting(r.id)}>
                      {qs.some((q) => q.status === 'sent') ? 'Send a new quote' : 'Send a quote'}
                    </button>
                  )
                )}
                {side === 'client' && r.status === 'new' && <p className="text-[14px] text-slate-600">Waiting for {other} to send a quote.</p>}

                <div>
                  <p className="text-[13px] font-semibold text-[#071C41] mb-2">Messages</p>
                  <Thread requestId={r.id} meId={meId} />
                </div>

                {live && (
                  <button type="button" onClick={() => close(r)} className="text-[13.5px] font-semibold text-slate-500 hover:text-rose-600 cursor-pointer">
                    {side === 'client' ? 'Cancel request' : 'Decline request'}
                  </button>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
};
