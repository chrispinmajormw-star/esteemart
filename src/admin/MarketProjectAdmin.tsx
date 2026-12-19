import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink, FileText, Loader2, Wallet } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { docLink, HireRequest, loadProject, MarketProject, mwk, MyFreelancer, roomLink } from '../lib/market';
import { btnDanger, btnGhost, btnPrimary, inputCls, Notice } from './ui';

// =====================================================================
// One marketplace project in the dashboard:
//   confirm the client's payment (→ receipt), resolve problems,
//   pay the freelancer (owner), or close the project (owner).
// =====================================================================

const today = () => new Date().toISOString().slice(0, 10);
const when = (d?: string | null) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');

export const MarketProjectAdmin: React.FC<{ r: HireRequest; freelancer?: MyFreelancer; isOwner: boolean; onChanged: () => void }> = ({ r, freelancer, isOwner, onChanged }) => {
  const [p, setP] = useState<MarketProject | null>(null);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);
  const [pay, setPay] = useState({ amount: '', method: '', reference: '', date: today() });
  const [out, setOut] = useState({ method: 'Airtel Money', reference: '', note: '' });
  const [close, setClose] = useState<{ outcome: 'refunded' | 'cancelled'; note: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const x = await loadProject(r.id);
      setP(x);
      if (x) {
        setPay((v) => ({
          ...v,
          amount: v.amount || String(Math.max(x.total - x.paid, 0)),
          method: v.method || x.payment_report?.method || 'Airtel Money',
          reference: v.reference || x.payment_report?.reference || '',
        }));
      }
    } catch (e) {
      setError((e as Error).message);
    }
  }, [r.id]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (fn: () => PromiseLike<{ error: { message: string } | null }>, done: string) => {
    setBusy(true);
    setError('');
    setOk('');
    const { error: err } = await fn();
    setBusy(false);
    if (err) return setError(err.message);
    setOk(done);
    setPay((v) => ({ ...v, amount: '', reference: '' }));
    await load();
    onChanged();
  };

  if (!p) {
    return error ? (
      <Notice kind="error">{error}</Notice>
    ) : (
      <div className="py-4 flex justify-center">
        <Loader2 className="w-5 h-5 animate-spin text-[#1E88E5]" />
      </div>
    );
  }

  const balance = Math.max(p.total - p.paid, 0);
  const live = p.stage === 'awaiting_payment' || p.stage === 'in_progress';
  const approved = p.review.status === 'approved';
  const canPayOut = p.stage === 'in_progress' && approved && balance <= 0 && !p.issue;

  return (
    <div className="mt-3 pt-3 border-t border-slate-100 space-y-4 text-sm">
      {ok && <Notice kind="ok">{ok}</Notice>}
      {error && <Notice kind="error">{error}</Notice>}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          ['Invoice', `${p.invoice_number} • ${mwk(p.total)}`],
          ['Received', mwk(p.paid)],
          ['Work', approved ? 'Approved by client' : p.review.status === 'changes_requested' ? 'Changes requested' : `${p.review.items} preview${p.review.items === 1 ? '' : 's'}, in review`],
          ['Final files', `${p.review.files} • ${p.review.unlocked ? 'unlocked' : 'locked'}`],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-slate-50 p-3">
            <p className="text-[11px] text-slate-500">{k}</p>
            <p className="font-semibold text-[#0B1220]">{v}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {p.review.access_token && (
          <a href={roomLink(p.review.access_token)} target="_blank" rel="noopener noreferrer" className={btnGhost}>
            <ExternalLink className="w-4 h-4" /> Review room (client view)
          </a>
        )}
        {(p.documents || []).map((d) => (
          <a key={d.number} href={docLink(d.share_token)} target="_blank" rel="noopener noreferrer" className={btnGhost}>
            <FileText className="w-4 h-4" /> {d.number}
          </a>
        ))}
      </div>

      {p.issue && live && (
        <div className="rounded-xl bg-rose-50 p-4 space-y-2">
          <p className="flex items-center gap-2 font-semibold text-rose-700">
            <AlertTriangle className="w-4 h-4" /> Problem reported by the {p.issue.by} • {when(p.issue.at)}
          </p>
          <p className="text-rose-800 whitespace-pre-line">{p.issue.note}</p>
          <p className="text-xs text-rose-700">The payout is on hold. Talk to both sides (the project messages are visible to them), then mark it resolved, or close the project.</p>
          <button type="button" className={btnGhost} disabled={busy} onClick={() => act(() => supabase!.rpc('resolve_market_issue', { p_request: r.id }), 'Problem marked as resolved.')}>
            <CheckCircle2 className="w-4 h-4" /> Mark resolved
          </button>
        </div>
      )}

      {/* ---- confirm the client's payment ---- */}
      {live && balance > 0 && (
        <div className="rounded-xl border border-slate-200 p-4 space-y-3">
          <p className="font-semibold text-[#0B1220]">Confirm payment received • balance {mwk(balance)}</p>
          {p.payment_report ? (
            <p className="text-amber-700">
              The client reported paying by <b>{p.payment_report.method}</b>, reference <b>{p.payment_report.reference}</b>, {when(p.payment_report.at)}.
              {p.payment_report.note && ` Note: ${p.payment_report.note}`} Check your statement before confirming.
            </p>
          ) : (
            <p className="text-slate-500">The client hasn't reported a payment yet.</p>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <input className={inputCls} aria-label="Amount received" inputMode="numeric" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} placeholder="Amount" />
            <input className={inputCls} aria-label="Payment method" value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })} placeholder="Method" />
            <input className={inputCls} aria-label="Payment reference" value={pay.reference} onChange={(e) => setPay({ ...pay, reference: e.target.value })} placeholder="Reference" />
            <input className={inputCls} aria-label="Date received" type="date" value={pay.date} onChange={(e) => setPay({ ...pay, date: e.target.value })} />
          </div>
          <button
            type="button"
            className={btnPrimary}
            disabled={busy}
            onClick={() =>
              act(
                () =>
                  supabase!.rpc('confirm_market_payment', {
                    p_request: r.id,
                    p_amount: Number(String(pay.amount).replace(/[^\d.]/g, '')),
                    p_method: pay.method,
                    p_reference: pay.reference,
                    p_date: pay.date,
                  }),
                'Payment confirmed and a receipt was issued to the client.'
              )
            }
          >
            <CheckCircle2 className="w-4 h-4" /> Confirm & issue receipt
          </button>
        </div>
      )}

      {/* ---- pay the freelancer ---- */}
      {p.stage === 'in_progress' && balance <= 0 && (
        <div className="rounded-xl border border-slate-200 p-4 space-y-3">
          <p className="font-semibold text-[#0B1220]">Pay the freelancer • {mwk(p.paid)}</p>
          {freelancer && (
            <p className="text-slate-600">
              {freelancer.display_name}: {[freelancer.phone, freelancer.whatsapp && `WhatsApp ${freelancer.whatsapp}`, freelancer.email].filter(Boolean).join(' • ')}
            </p>
          )}
          {!approved ? (
            <p className="text-slate-500">Waiting for the client to approve the work in the review room.</p>
          ) : p.issue ? (
            <p className="text-rose-700">On hold until the reported problem is resolved.</p>
          ) : !isOwner ? (
            <p className="text-slate-500">The client approved the work. Only the owner can release payouts.</p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input className={inputCls} aria-label="Payout method" value={out.method} onChange={(e) => setOut({ ...out, method: e.target.value })} placeholder="Method" />
                <input className={inputCls} aria-label="Payout reference" value={out.reference} onChange={(e) => setOut({ ...out, reference: e.target.value })} placeholder="Transaction reference" />
                <input className={inputCls} aria-label="Note to the freelancer" value={out.note} onChange={(e) => setOut({ ...out, note: e.target.value })} placeholder="Note (optional)" />
              </div>
              <button
                type="button"
                className={btnPrimary}
                disabled={busy || !canPayOut}
                onClick={() =>
                  window.confirm(`Record that you paid ${freelancer?.display_name || 'the freelancer'} ${mwk(p.paid)}? This completes the project.`) &&
                  act(
                    () => supabase!.rpc('release_market_payout', { p_request: r.id, p_method: out.method, p_reference: out.reference, p_note: out.note }),
                    'Payout recorded. The project is complete.'
                  )
                }
              >
                <Wallet className="w-4 h-4" /> Record payout
              </button>
            </>
          )}
        </div>
      )}

      {p.stage === 'completed' && p.payout && (
        <p className="text-emerald-700">
          Freelancer paid {mwk(p.payout.amount)} by {p.payout.method}, reference {p.payout.reference}, {when(p.payout.at)}.
        </p>
      )}
      {(p.stage === 'refunded' || p.stage === 'cancelled') && (
        <p className="text-slate-600">
          Closed as {p.stage}. {p.closed_note}
        </p>
      )}

      {/* ---- close without a payout ---- */}
      {live && isOwner && (
        close ? (
          <div className="rounded-xl border border-rose-200 p-4 space-y-3">
            <p className="font-semibold text-rose-700">Close this project without paying the freelancer</p>
            <div className="flex gap-2">
              {(['refunded', 'cancelled'] as const).map((o) => (
                <button key={o} type="button" onClick={() => setClose({ ...close, outcome: o })} className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${close.outcome === o ? 'bg-rose-600 text-white' : 'bg-white border border-slate-200'}`}>
                  {o === 'refunded' ? 'Client refunded' : 'Cancelled (nothing paid)'}
                </button>
              ))}
            </div>
            <input className={inputCls} aria-label="Reason, shown to both sides" value={close.note} onChange={(e) => setClose({ ...close, note: e.target.value })} placeholder="Reason, shown to both sides" />
            <div className="flex gap-2">
              <button type="button" className={btnDanger} disabled={busy} onClick={() => act(() => supabase!.rpc('close_market_project', { p_request: r.id, p_outcome: close.outcome, p_note: close.note }), 'Project closed.')}>
                Close project
              </button>
              <button type="button" className={btnGhost} onClick={() => setClose(null)}>
                Keep open
              </button>
            </div>
            {close.outcome === 'refunded' && <p className="text-xs text-slate-500">Send the refund to the client yourself first; this only records it.</p>}
          </div>
        ) : (
          <button type="button" className="text-xs font-semibold text-slate-500 hover:text-rose-600 cursor-pointer" onClick={() => setClose({ outcome: p.paid > 0 ? 'refunded' : 'cancelled', note: '' })}>
            Refund or cancel this project…
          </button>
        )
      )}
    </div>
  );
};
