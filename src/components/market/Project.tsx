import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  ImagePlus,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { fmtDate } from '../../lib/auth';
import { useSiteContent } from '../../lib/SiteContentContext';
import { docLink, loadProject, MarketProject, marketError, mwk, roomLink } from '../../lib/market';
import { makeWatermarkedPreview, PREVIEW_SIZES } from '../../admin/watermark';
import { btnBlue, btnLine, field, label } from './ui';
import { RateBox } from '../Reviews';

// =====================================================================
// A marketplace project (after the client accepts a quote)
//   1 Pay estemsol → 2 Work & review → 3 Approved → 4 Freelancer paid
// =====================================================================

const STEPS = ['Payment to estemsol', 'Work & review', 'Client approves', 'Freelancer paid'];

const stepIndex = (p: MarketProject) => {
  if (p.stage === 'completed') return 4;
  if (p.stage === 'awaiting_payment') return 0;
  if (p.stage === 'in_progress') return p.review.status === 'approved' ? 3 : 1;
  return -1;
};

const Stepper: React.FC<{ p: MarketProject }> = ({ p }) => {
  const at = stepIndex(p);
  if (at < 0) return null;
  return (
    <ol className="grid grid-cols-2 sm:grid-cols-4 gap-2" aria-label="Project progress">
      {STEPS.map((s, i) => {
        const done = i < at;
        const now = i === at;
        return (
          <li
            key={s}
            aria-current={now ? 'step' : undefined}
            className={`rounded-xl px-3 py-2.5 text-[13px] font-semibold flex items-center gap-2 ${
              done ? 'bg-emerald-50 text-emerald-700' : now ? 'bg-[#071C41] text-white' : 'bg-[#F2F6FB] text-slate-500'
            }`}
          >
            <span
              className={`w-5 h-5 shrink-0 rounded-full grid place-items-center text-[11px] ${
                done ? 'bg-emerald-600 text-white' : now ? 'bg-white text-[#071C41]' : 'bg-white text-slate-400'
              }`}
            >
              {done ? <Check className="w-3 h-3" /> : i + 1}
            </span>
            {s}
          </li>
        );
      })}
    </ol>
  );
};

const Box: React.FC<{ tone?: 'info' | 'ok' | 'warn' | 'bad'; icon?: React.ElementType; children: React.ReactNode }> = ({ tone = 'info', icon: Icon, children }) => {
  const cls = {
    info: 'bg-sky-50 text-[#08466B]',
    ok: 'bg-emerald-50 text-emerald-800',
    warn: 'bg-amber-50 text-amber-800',
    bad: 'bg-rose-50 text-rose-800',
  }[tone];
  return (
    <div className={`flex gap-2.5 rounded-xl p-4 text-[14px] leading-[1.6] ${cls}`}>
      {Icon && <Icon className="w-5 h-5 shrink-0 mt-0.5" />}
      <div className="min-w-0">{children}</div>
    </div>
  );
};

// ---------------------------------------------------------------------
// Client: pay estemsol, then tell us the reference
// ---------------------------------------------------------------------
const PayBox: React.FC<{ requestId: string; p: MarketProject; onDone: () => void }> = ({ requestId, p, onDone }) => {
  const { content } = useSiteContent();
  const due = Math.max(p.total - p.paid, 0);
  const inv = p.documents?.find((d) => d.doc_type === 'invoice');
  const [v, setV] = useState({ method: 'Airtel Money', reference: '', note: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error: err } = await supabase!.rpc('report_market_payment', { p_request: requestId, p_method: v.method, p_reference: v.reference, p_note: v.note });
    setBusy(false);
    if (err) return setError(marketError(err.message, 'That did not go through. Please try again.'));
    onDone();
  };

  return (
    <div className="rounded-2xl border border-[#D6E4F3] p-5 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13px] text-slate-500">Amount to pay estemsol</p>
          <p className="font-display font-bold text-[26px] text-[#071C41]">{mwk(due)}</p>
          {p.paid > 0 && <p className="text-[13px] text-slate-500">Already received: {mwk(p.paid)}</p>}
        </div>
        {inv && (
          <a href={docLink(inv.share_token)} target="_blank" rel="noopener noreferrer" className={btnLine}>
            <FileText className="w-4 h-4" /> Invoice {inv.number}
          </a>
        )}
      </div>
      {content.settings.paymentDetails ? (
        <div className="rounded-xl bg-[#F2F6FB] p-4">
          <p className="text-[13px] font-semibold text-[#071C41]">Pay to</p>
          <p className="mt-1 text-[14.5px] text-[#1F2E4A] whitespace-pre-line">{content.settings.paymentDetails}</p>
          <p className="mt-2 text-[13px] text-slate-500">Use {p.invoice_number} as the payment reference.</p>
        </div>
      ) : (
        <p className="text-[14px] text-slate-600">Open the invoice for payment details, or message estemsol on WhatsApp.</p>
      )}

      {p.payment_report ? (
        <Box tone="info" icon={Loader2}>
          You told us you paid by {p.payment_report.method} (reference {p.payment_report.reference}) on {fmtDate(p.payment_report.at)}. We're checking it, and
          you'll get a receipt here once it's confirmed.
        </Box>
      ) : (
        <form onSubmit={send} className="space-y-3 pt-1">
          <p className="text-[14px] font-semibold text-[#071C41]">After paying, tell us the reference</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={label} htmlFor={`pm-${requestId}`}>
                Paid with
              </label>
              <select id={`pm-${requestId}`} className={field} value={v.method} onChange={(e) => setV({ ...v, method: e.target.value })}>
                {['Airtel Money', 'TNM Mpamba', 'Bank transfer', 'Cash at office', 'Other'].map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={label} htmlFor={`pr-${requestId}`}>
                Transaction reference
              </label>
              <input id={`pr-${requestId}`} required className={field} value={v.reference} onChange={(e) => setV({ ...v, reference: e.target.value })} placeholder="From your SMS or bank slip" />
            </div>
          </div>
          <input aria-label="Note (optional)" className={field} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} placeholder="Note (optional), e.g. paid from my husband's number" />
          {error && <p className="text-[13.5px] text-rose-600">{error}</p>}
          <button type="submit" disabled={busy} className={btnBlue}>
            {busy && <Loader2 className="w-4 h-4 animate-spin" />} I've paid
          </button>
        </form>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------
// Either side: report a problem (holds the payout until estemsol resolves it)
// ---------------------------------------------------------------------
const IssueForm: React.FC<{ requestId: string; onDone: () => void }> = ({ requestId, onDone }) => {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-[13.5px] font-semibold text-slate-500 hover:text-rose-600 cursor-pointer">
        Report a problem to estemsol
      </button>
    );
  }
  const send = async () => {
    setBusy(true);
    setError('');
    const { error: err } = await supabase!.rpc('raise_market_issue', { p_request: requestId, p_note: note });
    setBusy(false);
    if (err) return setError(marketError(err.message, 'Your report was not sent. Please try again.'));
    setOpen(false);
    onDone();
  };
  return (
    <div className="rounded-xl border border-rose-200 p-4 space-y-3">
      <p className="text-[14px] text-[#1F2E4A]">Tell us what went wrong. The payment stays with estemsol until we've sorted it out with both of you.</p>
      <textarea aria-label="Describe the problem" rows={3} className={`${field} resize-y`} value={note} onChange={(e) => setNote(e.target.value)} />
      {error && <p className="text-[13.5px] text-rose-600">{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={send} disabled={busy} className={`${btnBlue} bg-rose-600 hover:bg-rose-700`}>
          Send report
        </button>
        <button type="button" onClick={() => setOpen(false)} className={btnLine}>
          Cancel
        </button>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------
// Freelancer work room: previews, client comments, final files
// ---------------------------------------------------------------------
interface RItem {
  id: string;
  title: string;
  preview_url: string;
  width: number | null;
  height: number | null;
  version: number;
  sort_order: number;
}
interface RComment {
  id: string;
  item_id: string | null;
  author: string;
  body: string;
  from_client: boolean;
  resolved: boolean;
  created_at: string;
}
interface RFile {
  id: string;
  name: string;
  size: number;
  path: string;
  downloads: number;
}

const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const safeName = (n: string) => n.replace(/[^\w.-]+/g, '-').slice(-80);

const WorkRoom: React.FC<{ p: MarketProject; meId: string; onChanged: () => void }> = ({ p, meId, onChanged }) => {
  const room = p.review.id;
  const approved = p.review.status === 'approved';
  const editable = p.stage === 'in_progress';
  const [items, setItems] = useState<RItem[]>([]);
  const [comments, setComments] = useState<RComment[]>([]);
  const [files, setFiles] = useState<RFile[]>([]);
  const [myName, setMyName] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [reply, setReply] = useState('');
  const addRef = useRef<HTMLInputElement>(null);
  const verRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [verFor, setVerFor] = useState<RItem | null>(null);

  const load = useCallback(async () => {
    const [i, c, f, me] = await Promise.all([
      supabase!.from('review_items').select('*').eq('project_id', room).order('sort_order').order('created_at'),
      supabase!.from('review_comments').select('*').eq('project_id', room).order('created_at'),
      supabase!.from('review_files').select('*').eq('project_id', room).order('sort_order').order('created_at'),
      supabase!.from('freelancers').select('display_name').eq('id', meId).maybeSingle(),
    ]);
    setItems((i.data as RItem[]) || []);
    setComments((c.data as RComment[]) || []);
    setFiles((f.data as RFile[]) || []);
    setMyName((me.data as { display_name: string } | null)?.display_name || '');
  }, [room, meId]);

  useEffect(() => {
    load();
    const t = window.setInterval(load, 30000);
    return () => window.clearInterval(t);
  }, [load]);

  const preview = async (file: File) => {
    const prev = await makeWatermarkedPreview(file, p.review.watermark_text || '© estemsol • PREVIEW', PREVIEW_SIZES.medium);
    const path = `${room}/${crypto.randomUUID()}.jpg`;
    const { error: e } = await supabase!.storage.from('reviews').upload(path, prev.blob, { contentType: 'image/jpeg' });
    if (e) throw new Error(e.message);
    return { url: supabase!.storage.from('reviews').getPublicUrl(path).data.publicUrl, width: prev.width, height: prev.height };
  };

  const run = async (what: string, fn: () => Promise<void>) => {
    setBusy(what);
    setError('');
    try {
      await fn();
      await load();
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy('');
    }
  };

  const addPreviews = (list: FileList | null) =>
    list?.length &&
    run('Watermarking and uploading previews…', async () => {
      let order = items.length ? Math.max(...items.map((x) => x.sort_order)) + 1 : 1;
      for (const f of Array.from(list)) {
        const up = await preview(f);
        const { error: e } = await supabase!.from('review_items').insert({
          project_id: room,
          kind: 'image',
          title: f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '),
          preview_url: up.url,
          width: up.width,
          height: up.height,
          sort_order: order++,
        });
        if (e) throw new Error(e.message);
      }
    });

  const newVersion = (list: FileList | null) => {
    const it = verFor;
    if (!it || !list?.[0]) return;
    run(`Uploading version ${it.version + 1}…`, async () => {
      const up = await preview(list[0]);
      const { error: e } = await supabase!
        .from('review_items')
        .update({ preview_url: up.url, width: up.width, height: up.height, version: it.version + 1 })
        .eq('id', it.id);
      if (e) throw new Error(e.message);
    });
  };

  const removeItem = (it: RItem) =>
    window.confirm(`Remove "${it.title}" from the review room?`) &&
    run('Removing…', async () => {
      await supabase!.from('review_items').delete().eq('id', it.id);
    });

  const toggle = (c: RComment) =>
    run('', async () => {
      const { error: e } = await supabase!.rpc('resolve_room_comment', { p_comment: c.id, p_resolved: !c.resolved });
      if (e) throw new Error(e.message);
    });

  const sendReply = () =>
    reply.trim() &&
    run('Sending…', async () => {
      const { error: e } = await supabase!.from('review_comments').insert({ project_id: room, author: myName, body: reply.trim(), from_client: false });
      if (e) throw new Error(e.message);
      setReply('');
    });

  const addFiles = (list: FileList | null) =>
    list?.length &&
    run('Uploading final files…', async () => {
      let order = files.length;
      for (const f of Array.from(list)) {
        const path = `${room}/${crypto.randomUUID()}-${safeName(f.name)}`;
        const { error: e } = await supabase!.storage.from('deliverables').upload(path, f, { contentType: f.type || 'application/octet-stream' });
        if (e) throw new Error(e.message.toLowerCase().includes('size') ? `${f.name} is too large to upload. Compress it or split it into parts.` : e.message);
        const { error: e2 } = await supabase!.from('review_files').insert({ project_id: room, name: f.name, path, size: f.size, mime: f.type, sort_order: ++order });
        if (e2) throw new Error(e2.message);
      }
    });

  const removeFile = (f: RFile) =>
    window.confirm(`Remove ${f.name}?`) &&
    run('Removing…', async () => {
      await supabase!.storage.from('deliverables').remove([f.path]);
      const { error: e } = await supabase!.from('review_files').delete().eq('id', f.id);
      if (e) throw new Error(e.message);
    });

  const titleOf = (id: string | null) => items.find((x) => x.id === id)?.title;
  const open = comments.filter((c) => c.from_client && !c.resolved).length;

  return (
    <div className="space-y-5">
      {p.review.status === 'changes_requested' && (
        <Box tone="warn" icon={AlertTriangle}>
          <b>The client asked for changes.</b> {p.review.decision_note}
          <span className="block mt-1">Upload a new version of the affected previews; the room goes back to the client for review.</span>
        </Box>
      )}
      {approved && (
        <Box tone="ok" icon={CheckCircle2}>
          <b>The client approved the work.</b> The final files are now unlocked for them. estemsol will send your payment.
        </Box>
      )}

      {/* previews */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[14.5px] font-semibold text-[#071C41]">Previews for the client</p>
            <p className="text-[13px] text-slate-500">Images are watermarked in your browser before upload. Your originals never leave your computer.</p>
          </div>
          {editable && !approved && (
            <>
              <button type="button" className={btnBlue} onClick={() => addRef.current?.click()} disabled={!!busy}>
                <ImagePlus className="w-4 h-4" /> Add previews
              </button>
              <input ref={addRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => { addPreviews(e.target.files); e.target.value = ''; }} />
            </>
          )}
        </div>
        <input ref={verRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { newVersion(e.target.files); e.target.value = ''; }} />
        {items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#C9D7E8] p-5 text-center text-[14px] text-slate-500">No previews yet. Add images of your work for the client to comment on and approve.</p>
        ) : (
          <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {items.map((it) => {
              const n = comments.filter((c) => c.item_id === it.id && c.from_client && !c.resolved).length;
              return (
                <li key={it.id} className="rounded-xl border border-[#D6E4F3] overflow-hidden bg-white">
                  <div className="aspect-[4/3] bg-[#F2F6FB]">
                    <img src={it.preview_url} alt={it.title} className="w-full h-full object-contain" loading="lazy" />
                  </div>
                  <div className="p-3 space-y-2">
                    <p className="text-[13.5px] font-semibold text-[#071C41] truncate" title={it.title}>
                      {it.title}
                    </p>
                    <p className="text-[12px] text-slate-500">
                      Version {it.version}
                      {n > 0 && <span className="text-rose-600 font-semibold"> • {n} open comment{n === 1 ? '' : 's'}</span>}
                    </p>
                    {editable && !approved && (
                      <div className="flex gap-1.5">
                        <button type="button" className="text-[12.5px] font-semibold text-[#0690CF] hover:underline cursor-pointer" onClick={() => { setVerFor(it); verRef.current?.click(); }}>
                          New version
                        </button>
                        <span className="text-slate-300">|</span>
                        <button type="button" className="text-[12.5px] font-semibold text-slate-500 hover:text-rose-600 cursor-pointer" onClick={() => removeItem(it)}>
                          Remove
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* comments */}
      <section className="space-y-3">
        <p className="text-[14.5px] font-semibold text-[#071C41]">
          Client comments {open > 0 && <span className="ml-1 px-2 py-0.5 rounded-full bg-rose-500 text-white text-[11px]">{open} open</span>}
        </p>
        {comments.length === 0 ? (
          <p className="text-[14px] text-slate-500">No comments yet. The client comments directly on the previews.</p>
        ) : (
          <ul className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {comments.map((c) => (
              <li key={c.id} className={`rounded-xl p-3 text-[14px] ${c.from_client ? 'bg-[#F2F6FB]' : 'bg-sky-50 ml-8'} ${c.resolved ? 'opacity-60' : ''}`}>
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] text-slate-500">
                      <b className="text-[#071C41]">{c.from_client ? c.author : 'You'}</b>
                      {titleOf(c.item_id) ? ` on ${titleOf(c.item_id)}` : ''} • {fmtDate(c.created_at)}
                    </p>
                    <p className={`mt-0.5 whitespace-pre-line ${c.resolved ? 'line-through' : ''}`}>{c.body}</p>
                  </div>
                  {c.from_client && editable && (
                    <button type="button" onClick={() => toggle(c)} className={`shrink-0 text-[12.5px] font-semibold cursor-pointer ${c.resolved ? 'text-slate-500' : 'text-emerald-700'}`}>
                      {c.resolved ? 'Reopen' : 'Mark done'}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {editable && (
          <div className="flex gap-2">
            <input aria-label="Reply to the client" className={field} placeholder="Reply in the review room, e.g. Updated, see version 2" value={reply} onChange={(e) => setReply(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && sendReply()} />
            <button type="button" onClick={sendReply} disabled={!reply.trim() || !!busy} className={btnLine}>
              Reply
            </button>
          </div>
        )}
      </section>

      {/* final files */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[14.5px] font-semibold text-[#071C41]">Final files</p>
            <p className="text-[13px] text-slate-500 flex items-center gap-1.5">
              {p.review.unlocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              {p.review.unlocked ? 'Unlocked: the client can download them.' : 'Locked until the client approves the work. Upload them now so they unlock straight away.'}
            </p>
          </div>
          {editable && (
            <>
              <button type="button" className={btnLine} onClick={() => fileRef.current?.click()} disabled={!!busy}>
                <Upload className="w-4 h-4" /> Upload final files
              </button>
              <input ref={fileRef} type="file" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
            </>
          )}
        </div>
        {files.length > 0 && (
          <ul className="divide-y divide-[#EEF3F9] rounded-xl border border-[#D6E4F3]">
            {files.map((f) => (
              <li key={f.id} className="px-4 py-2.5 flex items-center gap-3 text-[14px]">
                <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                <span className="text-[12.5px] text-slate-500">
                  {kb(f.size)}
                  {f.downloads > 0 ? ` • downloaded ${f.downloads}×` : ''}
                </span>
                {editable && !approved && (
                  <button type="button" aria-label={`Remove ${f.name}`} onClick={() => removeFile(f)} className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {busy && (
        <p className="flex items-center gap-2 text-[13.5px] text-slate-600">
          <Loader2 className="w-4 h-4 animate-spin" /> {busy}
        </p>
      )}
      {error && <p className="text-[13.5px] text-rose-600">{marketError(error, error)}</p>}
    </div>
  );
};

// ---------------------------------------------------------------------
// Client: rate the freelancer once the work is approved (one review per project)
// ---------------------------------------------------------------------
const RateFreelancer: React.FC<{ requestId: string }> = ({ requestId }) => {
  const [mine, setMine] = useState<{ rating: number; comment: string; hidden: boolean } | null | undefined>(undefined);
  const load = useCallback(async () => {
    const { data, error } = await supabase!.from('freelancer_reviews').select('rating, comment, hidden').eq('request_id', requestId).maybeSingle();
    setMine(error ? undefined : ((data as { rating: number; comment: string; hidden: boolean }) ?? null));
  }, [requestId]);
  useEffect(() => {
    load();
  }, [load]);
  if (mine === undefined) return null;
  return (
    <RateBox
      id={requestId}
      title="Rate the freelancer"
      hint="Your rating appears on their public profile and helps the best freelancers get found first."
      existing={mine}
      placeholder="How was the work, the communication and the timing? (optional)"
      onSave={async (rating, comment) => {
        const { error } = await supabase!.rpc('rate_freelancer', { p_request: requestId, p_rating: rating, p_comment: comment });
        if (error) return error.message;
        await load();
        return null;
      }}
    />
  );
};

// ---------------------------------------------------------------------
// The panel shown inside an accepted request
// ---------------------------------------------------------------------
export const ProjectPanel: React.FC<{ requestId: string; side: 'client' | 'freelancer'; meId: string; onChanged?: () => void }> = ({
  requestId,
  side,
  meId,
  onChanged,
}) => {
  const [p, setP] = useState<MarketProject | null | undefined>(undefined);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setP(await loadProject(requestId));
      setError('');
    } catch (e) {
      const m = (e as Error).message;
      setError(/market_project|schema cache|does not exist/i.test(m) ? 'Projects are not switched on yet. estemsol will be in touch about payment.' : m);
      setP(null);
    }
  }, [requestId]);

  useEffect(() => {
    load();
    const t = window.setInterval(load, 30000);
    return () => window.clearInterval(t);
  }, [load]);

  const changed = () => {
    load();
    onChanged?.();
  };

  if (p === undefined) {
    return (
      <div className="py-6 flex justify-center">
        <Loader2 className="w-5 h-5 animate-spin text-[#0690CF]" />
      </div>
    );
  }
  if (!p) return error ? <Box tone="info">{error}</Box> : null;

  const receipts = (p.documents || []).filter((d) => d.doc_type === 'receipt');
  const live = p.stage === 'awaiting_payment' || p.stage === 'in_progress';

  return (
    <div className="rounded-2xl border border-[#0690CF]/30 bg-white p-4 sm:p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-display font-semibold text-[17px] text-[#071C41] flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[#0690CF]" /> Protected project • {mwk(p.total)}
        </p>
        <button type="button" onClick={load} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-slate-500 hover:text-[#071C41] cursor-pointer">
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>
      <Stepper p={p} />

      {p.issue && live && (
        <Box tone="bad" icon={AlertTriangle}>
          <b>{p.issue.by === side ? 'You reported a problem' : `The ${p.issue.by} reported a problem`}</b> on {fmtDate(p.issue.at)}: {p.issue.note}
          <span className="block mt-1">estemsol is looking into it. The payment stays with us until it's resolved.</span>
        </Box>
      )}
      {(p.stage === 'refunded' || p.stage === 'cancelled') && (
        <Box tone="warn" icon={AlertTriangle}>
          <b>This project was {p.stage}.</b> {p.closed_note}
        </Box>
      )}

      {/* ---------------- client ---------------- */}
      {side === 'client' && p.stage === 'awaiting_payment' && (
        <>
          <Box tone="info" icon={ShieldCheck}>
            Pay estemsol, not the freelancer. We hold the money and release it to them only after you approve the final work.
          </Box>
          <PayBox requestId={requestId} p={p} onDone={changed} />
        </>
      )}
      {side === 'client' && (p.stage === 'in_progress' || p.stage === 'completed') && (
        <>
          {p.stage === 'in_progress' && p.review.status !== 'approved' && (
            <Box tone="ok" icon={CheckCircle2}>
              Payment received, thank you. The freelancer is working on it.{' '}
              {p.review.items > 0
                ? p.review.status === 'changes_requested'
                  ? 'You asked for changes; the freelancer will upload new versions to the review room.'
                  : `There ${p.review.items === 1 ? 'is 1 preview' : `are ${p.review.items} previews`} ready for you in the review room.`
                : 'Previews will appear in the review room for you to comment on and approve.'}
            </Box>
          )}
          {p.review.status === 'approved' && (
            <Box tone="ok" icon={CheckCircle2}>
              You approved the work{p.review.decided_at ? ` on ${fmtDate(p.review.decided_at)}` : ''}.{' '}
              {p.review.files > 0 ? 'Your final files are ready to download in the review room.' : 'The freelancer will add the final files to the review room.'}
              {p.stage === 'completed' && ' The freelancer has been paid, and this project is complete.'}
            </Box>
          )}
          {p.review.status === 'approved' && <RateFreelancer requestId={requestId} />}
          {p.review.access_token && (
            <a href={roomLink(p.review.access_token)} target="_blank" rel="noopener noreferrer" className={btnBlue}>
              <ExternalLink className="w-4 h-4" />{' '}
              {p.review.status === 'approved' ? (p.review.files ? 'Open review room to download' : 'Open review room') : 'Open review room to comment and approve'}
            </a>
          )}
        </>
      )}

      {/* ---------------- freelancer ---------------- */}
      {side === 'freelancer' && p.stage === 'awaiting_payment' && (
        <Box tone="warn" icon={Lock}>
          <b>Waiting for the client's payment to estemsol.</b> Please don't start yet: we'll show "Payment secured" here once the money is with us.
          {p.payment_report && <span className="block mt-1">The client says they've paid; we're confirming it.</span>}
        </Box>
      )}
      {side === 'freelancer' && p.stage === 'in_progress' && (
        <>
          <Box tone="ok" icon={ShieldCheck}>
            <b>Payment secured: {mwk(p.paid)} is held by estemsol.</b> Start the work. You'll be paid when the client approves the final work.
          </Box>
          <WorkRoom p={p} meId={meId} onChanged={changed} />
        </>
      )}
      {side === 'freelancer' && p.stage === 'completed' && p.payout && (
        <Box tone="ok" icon={CheckCircle2}>
          <b>You were paid {mwk(p.payout.amount)}</b> by {p.payout.method || 'transfer'} on {fmtDate(p.payout.at)}. Reference: {p.payout.reference}.
          {p.payout.note && <span className="block mt-1">{p.payout.note}</span>}
        </Box>
      )}

      {/* documents */}
      {side === 'client' && receipts.length > 0 && (
        <div>
          <p className="text-[13px] font-semibold text-[#071C41] mb-2">Receipts</p>
          <div className="flex flex-wrap gap-2">
            {receipts.map((d) => (
              <a key={d.number} href={docLink(d.share_token)} target="_blank" rel="noopener noreferrer" className={btnLine}>
                <Download className="w-4 h-4" /> {d.number} • {mwk(d.amount_paid)}
              </a>
            ))}
          </div>
        </div>
      )}

      {live && !p.issue && <IssueForm requestId={requestId} onDone={changed} />}
    </div>
  );
};
