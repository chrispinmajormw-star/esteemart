import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Eye, EyeOff, Loader2, RefreshCw, RotateCcw, Send } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { btnGhost, btnPrimary, inputCls, Notice } from './ui';

// =====================================================================
// WhatsApp alerts (owner only): switch on/off, owner alert numbers,
// connection secret, test message, templates and delivery log.
// Messages are sent by the Edge Function "whatsapp-notify".
// =====================================================================

interface Config {
  enabled: boolean;
  owner_numbers: string;
  function_url: string;
  secret: string;
}
interface Template {
  name: string;
  lang: string;
  audience: 'owner' | 'client' | 'freelancer' | 'test';
  body: string;
  active: boolean;
}
interface Msg {
  id: string;
  to_number: string;
  template: string;
  preview: string;
  status: 'queued' | 'sending' | 'sent' | 'failed';
  error: string | null;
  created_at: string;
  sent_at: string | null;
}

const WHO: Record<Template['audience'], string> = { owner: 'You', client: 'Clients', freelancer: 'Freelancers', test: 'Test' };
const STATUS: Record<Msg['status'], string> = {
  queued: 'bg-slate-100 text-slate-600',
  sending: 'bg-sky-100 text-sky-700',
  sent: 'bg-emerald-100 text-emerald-700',
  failed: 'bg-rose-100 text-rose-700',
};
const when = (d: string) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const pretty = (n: string) => (n.startsWith('265') && n.length === 12 ? `+265 ${n.slice(3, 6)} ${n.slice(6, 9)} ${n.slice(9)}` : `+${n}`);

const CopyBtn: React.FC<{ text: string; label?: string }> = ({ text, label = 'Copy' }) => {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      className={btnGhost}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setOk(true);
          window.setTimeout(() => setOk(false), 1500);
        } catch {
          window.prompt('Copy this:', text);
        }
      }}
    >
      {ok ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {ok ? 'Copied' : label}
    </button>
  );
};

export const WhatsAppPanel: React.FC = () => {
  const [cfg, setCfg] = useState<Config | null>(null);
  const [draft, setDraft] = useState({ owner_numbers: '', function_url: '' });
  const [templates, setTemplates] = useState<Template[]>([]);
  const [log, setLog] = useState<Msg[]>([]);
  const [filter, setFilter] = useState<'all' | 'failed'>('all');
  const [showSecret, setShowSecret] = useState(false);
  const [testTo, setTestTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');

  const load = useCallback(async () => {
    const [c, t, l] = await Promise.all([
      supabase!.from('notify_config').select('*').eq('id', 1).maybeSingle(),
      supabase!.from('wa_templates').select('*').order('sort_order'),
      supabase!.from('wa_outbox').select('*').order('created_at', { ascending: false }).limit(80),
    ]);
    if (c.error) {
      setError(
        /relation|does not exist|schema cache/i.test(c.error.message)
          ? 'WhatsApp alerts are not set up yet. Run supabase/whatsapp-alerts.sql in Supabase → SQL Editor, then reload.'
          : c.error.message
      );
    } else if (c.data) {
      const x = c.data as Config;
      setCfg(x);
      setDraft((d) => (d.function_url ? d : { owner_numbers: x.owner_numbers, function_url: x.function_url }));
      setTestTo((v) => v || x.owner_numbers.split(/[,;/]/)[0]?.trim() || '');
    }
    setTemplates((t.data as Template[]) || []);
    setLog((l.data as Msg[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    const t = window.setInterval(load, 20000);
    return () => window.clearInterval(t);
  }, [load]);

  const save = async (patch: Partial<Config>, done: string) => {
    setBusy(true);
    setError('');
    setOk('');
    const { error: err } = await supabase!.from('notify_config').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', 1);
    setBusy(false);
    if (err) return setError(err.message);
    setOk(done);
    load();
  };

  const rpc = async (fn: string, args: Record<string, unknown>, done: string) => {
    setBusy(true);
    setError('');
    setOk('');
    const { error: err } = await supabase!.rpc(fn, args);
    setBusy(false);
    if (err) return setError(err.message);
    setOk(done);
    window.setTimeout(load, 2500);
  };

  if (loading) {
    return (
      <div className="py-16 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#1E88E5]" />
      </div>
    );
  }
  if (!cfg) return <Notice kind="error">{error || 'Could not load the WhatsApp settings.'}</Notice>;

  const failed = log.filter((m) => m.status === 'failed').length;
  const sent24 = log.filter((m) => m.status === 'sent' && m.sent_at && Date.now() - new Date(m.sent_at).getTime() < 864e5).length;
  const shown = filter === 'failed' ? log.filter((m) => m.status === 'failed') : log;
  const ownerSet = draft.owner_numbers.trim().length > 0;

  return (
    <div className="space-y-6">
      {ok && <Notice kind="ok">{ok}</Notice>}
      {error && <Notice kind="error">{error}</Notice>}

      {/* on / off */}
      <div className={`rounded-2xl border p-5 flex flex-wrap items-center gap-4 ${cfg.enabled ? 'bg-emerald-50 border-emerald-200' : 'bg-white border-slate-200'}`}>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-[#0B1220]">WhatsApp alerts are {cfg.enabled ? 'on' : 'off'}</p>
          <p className="text-sm text-slate-600">
            {cfg.enabled
              ? `Alerts go to you, and to clients and freelancers who switched WhatsApp updates on. ${sent24} sent in the last 24 hours.`
              : 'Nothing is sent while this is off. Finish the setup steps below, send a test, then switch it on.'}
          </p>
        </div>
        <button type="button" className={cfg.enabled ? btnGhost : btnPrimary} disabled={busy} onClick={() => save({ enabled: !cfg.enabled }, cfg.enabled ? 'WhatsApp alerts switched off.' : 'WhatsApp alerts switched on.')}>
          {cfg.enabled ? 'Switch off' : 'Switch on'}
        </button>
      </div>

      {/* owner numbers */}
      <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
        <div>
          <p className="font-semibold text-[#0B1220]">Your alert numbers</p>
          <p className="text-sm text-slate-500">
            Payments to confirm, reported problems, payouts due and new freelancers go here. Separate several numbers with commas (e.g. yours and Alexander's).
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input className={inputCls} aria-label="Owner alert numbers" value={draft.owner_numbers} onChange={(e) => setDraft({ ...draft, owner_numbers: e.target.value })} placeholder="0991 234 567, 0888 765 432" />
          <button type="button" className={`${btnPrimary} shrink-0 whitespace-nowrap`} disabled={busy || draft.owner_numbers === cfg.owner_numbers} onClick={() => save({ owner_numbers: draft.owner_numbers }, 'Alert numbers saved.')}>
            Save numbers
          </button>
        </div>
        {!ownerSet && <p className="text-sm text-amber-700">No number yet, so you won't get any alerts yourself.</p>}
      </section>

      {/* connection */}
      <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
        <div>
          <p className="font-semibold text-[#0B1220]">Connection to the sending function</p>
          <p className="text-sm text-slate-500">
            The database calls the Edge Function <code className="px-1 rounded bg-slate-100">whatsapp-notify</code> with this secret. Put the same secret in Supabase → Edge Functions →
            Secrets as <code className="px-1 rounded bg-slate-100">NOTIFY_SECRET</code>.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
          <code className="flex-1 min-w-0 truncate px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-sm">{showSecret ? cfg.secret : '•'.repeat(32)}</code>
          <div className="flex gap-2">
            <button type="button" className={btnGhost} onClick={() => setShowSecret((v) => !v)} aria-label={showSecret ? 'Hide secret' : 'Show secret'}>
              {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
            <CopyBtn text={cfg.secret} label="Copy secret" />
            <button
              type="button"
              className={btnGhost}
              disabled={busy}
              onClick={() =>
                window.confirm('Make a new secret? Alerts stop until you also put the new one in Supabase Secrets as NOTIFY_SECRET.') &&
                save({ secret: crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '') }, 'New secret made. Update NOTIFY_SECRET in Supabase Secrets now.')
              }
            >
              <RefreshCw className="w-4 h-4" /> New
            </button>
          </div>
        </div>
        <details className="text-sm">
          <summary className="cursor-pointer text-slate-500">Function address</summary>
          <div className="mt-2 flex flex-col sm:flex-row gap-2">
            <input className={inputCls} aria-label="Function address" value={draft.function_url} onChange={(e) => setDraft({ ...draft, function_url: e.target.value })} />
            <button type="button" className={btnGhost} disabled={busy || draft.function_url === cfg.function_url} onClick={() => save({ function_url: draft.function_url.trim() }, 'Function address saved.')}>
              Save
            </button>
          </div>
        </details>
      </section>

      {/* test */}
      <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
        <div>
          <p className="font-semibold text-[#0B1220]">Send a test message</p>
          <p className="text-sm text-slate-500">Sends Meta's ready-made "Hello World" message, even while alerts are off. Check the log below for the result.</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input className={inputCls} aria-label="Test number" value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="0991 234 567" />
          <button type="button" className={`${btnPrimary} shrink-0 whitespace-nowrap`} disabled={busy || !testTo.trim()} onClick={() => rpc('wa_send_test', { p_number: testTo }, 'Test message queued. It should arrive within a minute.')}>
            <Send className="w-4 h-4" /> Send test
          </button>
        </div>
      </section>

      {/* templates */}
      <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
        <div>
          <p className="font-semibold text-[#0B1220]">Messages</p>
          <p className="text-sm text-slate-500">
            Create each one in Meta → WhatsApp Manager → Message templates with the same name, category Utility, language English, and this exact text. Switch off any that Meta hasn't approved yet.
          </p>
        </div>
        <ul className="divide-y divide-slate-100">
          {templates
            .filter((t) => t.audience !== 'test')
            .map((t) => (
              <li key={t.name} className="py-3 flex flex-col sm:flex-row sm:items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    <code className="font-semibold text-[#0B1220]">{t.name}</code>
                    <span className="ml-2 px-2 py-0.5 rounded-full bg-slate-100 text-[11px] font-semibold text-slate-600">{WHO[t.audience]}</span>
                  </p>
                  <p className="mt-1 text-sm text-slate-600">{t.body}</p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <CopyBtn text={t.body} label="Copy text" />
                  <button
                    type="button"
                    disabled={busy}
                    aria-pressed={t.active}
                    onClick={async () => {
                      const { error: err } = await supabase!.from('wa_templates').update({ active: !t.active }).eq('name', t.name);
                      if (err) setError(err.message);
                      else load();
                    }}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer ${t.active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}
                  >
                    {t.active ? 'On' : 'Off'}
                  </button>
                </div>
              </li>
            ))}
        </ul>
      </section>

      {/* log */}
      <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-semibold text-[#0B1220]">Delivery log</p>
          <div className="flex gap-2">
            {(['all', 'failed'] as const).map((f) => (
              <button key={f} type="button" onClick={() => setFilter(f)} className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${filter === f ? 'bg-[#0B1220] text-white' : 'bg-white border border-slate-200 text-slate-600'}`}>
                {f === 'all' ? `Latest ${log.length}` : `Failed ${failed}`}
              </button>
            ))}
            <button type="button" onClick={load} className={btnGhost} aria-label="Refresh log">
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>
        {shown.length === 0 ? (
          <p className="text-sm text-slate-500">{filter === 'failed' ? 'No failed messages.' : 'No messages yet.'}</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {shown.map((m) => (
              <li key={m.id} className="py-3 text-sm space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${STATUS[m.status]}`}>{m.status}</span>
                  <span className="font-semibold text-[#0B1220]">{pretty(m.to_number)}</span>
                  <span className="text-slate-400">{m.template}</span>
                  <span className="ml-auto text-xs text-slate-400">{when(m.created_at)}</span>
                </div>
                <p className="text-slate-600">{m.preview}</p>
                {m.error && (
                  <div className="flex flex-wrap items-start gap-2">
                    <p className="flex-1 min-w-0 text-rose-700">{m.error}</p>
                    <button type="button" className={btnGhost} disabled={busy} onClick={() => rpc('wa_retry', { p_id: m.id }, 'Sending again…')}>
                      <RotateCcw className="w-4 h-4" /> Send again
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
