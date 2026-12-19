import React, { useEffect, useState } from 'react';
import { Check, Loader2, MessageCircle, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { marketError } from '../../lib/market';
import { btnBlue, field } from './ui';

// =====================================================================
// WhatsApp updates opt-in (My marketplace).
// People only get WhatsApp messages after switching this on themselves.
// =====================================================================

interface State {
  number: string | null;
  on: boolean;
  suggested: string | null;
}

const pretty = (n: string) => (n.startsWith('265') && n.length === 12 ? `+265 ${n.slice(3, 6)} ${n.slice(6, 9)} ${n.slice(9)}` : `+${n}`);
const HIDE_KEY = 'estemsol-wa-optin-hidden';

export const WhatsAppOptIn: React.FC<{ side: 'client' | 'freelancer' }> = ({ side }) => {
  const [st, setSt] = useState<State | null>(null);
  const [num, setNum] = useState('');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(HIDE_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    supabase!.rpc('my_whatsapp_alerts').then(({ data, error: err }) => {
      if (err || !data) return; // not set up yet: show nothing
      const s = data as State;
      setSt(s);
      setNum(s.number ? pretty(s.number) : s.suggested ? (s.suggested.match(/^\d+$/) ? pretty(s.suggested) : s.suggested) : '');
    });
  }, []);

  const set = async (on: boolean) => {
    setBusy(true);
    setError('');
    const { data, error: err } = await supabase!.rpc('set_whatsapp_alerts', { p_number: num, p_on: on });
    setBusy(false);
    if (err) return setError(marketError(err.message, 'That did not save. Please try again.'));
    const r = data as { number: string; on: boolean };
    setSt((s) => ({ ...(s as State), number: r.number, on: r.on }));
    setEditing(false);
  };

  if (!st) return null;

  if (st.on && !editing) {
    return (
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] text-slate-600">
        <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
          <Check className="w-4 h-4" /> WhatsApp updates on
        </span>
        <span>{st.number ? pretty(st.number) : ''}</span>
        <button type="button" onClick={() => setEditing(true)} className="font-semibold text-[#0690CF] hover:underline cursor-pointer">
          Change number
        </button>
        <button type="button" disabled={busy} onClick={() => set(false)} className="font-semibold text-slate-500 hover:text-rose-600 cursor-pointer">
          Turn off
        </button>
      </p>
    );
  }

  if (hidden && !editing) {
    return (
      <button type="button" onClick={() => setHidden(false)} className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#0690CF] hover:underline cursor-pointer">
        <MessageCircle className="w-4 h-4" /> Get WhatsApp updates
      </button>
    );
  }

  return (
    <div className="relative rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 sm:p-5">
      {!st.on && (
        <button
          type="button"
          aria-label="Not now"
          onClick={() => {
            setHidden(true);
            try {
              localStorage.setItem(HIDE_KEY, '1');
            } catch {
              /* private mode */
            }
          }}
          className="absolute top-3 right-3 p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}
      <p className="flex items-center gap-2 font-semibold text-[15px] text-[#071C41]">
        <MessageCircle className="w-5 h-5 text-emerald-600" /> {st.on ? 'Change your WhatsApp number' : 'Get updates on WhatsApp'}
      </p>
      <p className="mt-1 text-[14px] text-slate-600 pr-6">
        {side === 'freelancer'
          ? 'We\u2019ll message you when a client sends a request, accepts your quote, pays, asks for changes or approves your work, and when we pay you.'
          : 'We\u2019ll message you when a freelancer sends a quote, when your payment is confirmed, when new previews are ready, and when the project is complete.'}
      </p>
      <form
        className="mt-3 flex flex-col sm:flex-row gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          set(true);
        }}
      >
        <input aria-label="WhatsApp number" inputMode="tel" className={`${field} sm:max-w-xs bg-white`} value={num} onChange={(e) => setNum(e.target.value)} placeholder="0991 234 567" />
        <button type="submit" disabled={busy || !num.trim()} className={`${btnBlue} bg-emerald-600 hover:bg-emerald-700`}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} {st.on ? 'Save number' : 'Turn on WhatsApp updates'}
        </button>
        {editing && (
          <button type="button" onClick={() => setEditing(false)} className="px-3 text-[14px] font-semibold text-slate-500 cursor-pointer">
            Cancel
          </button>
        )}
      </form>
      {error && <p className="mt-2 text-[13.5px] text-rose-600">{error}</p>}
      <p className="mt-2 text-[12.5px] text-slate-500">Only updates about your own projects, from estemsol. Turn them off here at any time.</p>
    </div>
  );
};
