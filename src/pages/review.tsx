import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Download,
  ExternalLink,
  FileArchive,
  Loader2,
  Lock,
  MessageSquare,
  MousePointerClick,
  Receipt,
  Unlock,
  RefreshCcw,
  RotateCcw,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { mountPage } from '../site/mount';
import { supabase } from '../lib/supabase';
import { DEFAULT_SETTINGS, mergeSettings, SiteSettings } from '../lib/content';
import { assetUrl } from '../utils/assets';

const NAVY = '#071C41';
const BLUE = '#0690CF';

interface Item {
  id: string;
  kind: 'image' | 'link';
  title: string;
  note: string;
  preview_url: string;
  link_url: string;
  width: number | null;
  height: number | null;
  version: number;
}
interface Comment {
  id: string;
  item_id: string | null;
  author: string;
  body: string;
  x: number | null;
  y: number | null;
  from_client: boolean;
  resolved: boolean;
  created_at: string;
}
interface Project {
  id: string;
  title: string;
  client_name: string;
  description: string;
  status: 'in_review' | 'changes_requested' | 'approved' | 'closed';
  decision_note: string;
  decided_by: string;
  decided_at: string | null;
}
interface FinalFile {
  id: string;
  name: string;
  size: number;
  mime: string;
  note: string;
}
interface Access {
  approved: boolean;
  paid: boolean;
  has_invoice: boolean;
  balance: number;
  mode: 'auto' | 'released' | 'locked';
  unlocked: boolean;
}
interface ClientDoc {
  id: string;
  doc_type: 'quote' | 'invoice' | 'receipt';
  number: string;
  status: string;
  title: string;
  total: number;
  amount_paid: number;
  currency: string;
  issue_date: string;
  due_date: string | null;
  share_token: string;
}
interface Data {
  project: Project;
  items: Item[];
  comments: Comment[];
  files?: FinalFile[];
  access?: Access | null;
  documents?: ClientDoc[];
}

const DOC_NAME: Record<ClientDoc['doc_type'], string> = { quote: 'Quotation', invoice: 'Invoice', receipt: 'Receipt' };
const docDate = (iso?: string | null) =>
  iso ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

const fileSize = (n: number) =>
  n >= 1024 * 1024 * 1024
    ? `${(n / 1024 / 1024 / 1024).toFixed(1)} GB`
    : n >= 1024 * 1024
      ? `${(n / 1024 / 1024).toFixed(1)} MB`
      : `${Math.max(1, Math.round(n / 1024))} KB`;

const mwk = (n: number) => `MWK ${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

const token = new URLSearchParams(window.location.search).get('t') ?? '';
const PIN_KEY = `review-pin-${token}`;
const NAME_KEY = 'review-name';

const store = {
  get: (k: string, session = false) => {
    try {
      return (session ? sessionStorage : localStorage).getItem(k) ?? '';
    } catch {
      return '';
    }
  },
  set: (k: string, v: string, session = false) => {
    try {
      (session ? sessionStorage : localStorage).setItem(k, v);
    } catch {
      /* ignore */
    }
  },
};

const ERRORS: Record<string, string> = {
  REVIEW_NOT_FOUND: 'This review link is not valid. Please check the link you were sent.',
  REVIEW_CLOSED: 'This review has been closed. Please contact us if you need access again.',
  REVIEW_EXPIRED: 'This review link has expired. Please contact us for a new link.',
};

const errCode = (m: string) => Object.keys(ERRORS).find((k) => m.includes(k)) ?? (m.includes('REVIEW_PIN') ? 'REVIEW_PIN' : '');

const STATUS: Record<Project['status'], { label: string; cls: string }> = {
  in_review: { label: 'Awaiting your review', cls: 'bg-sky-100 text-sky-700' },
  changes_requested: { label: 'Changes requested', cls: 'bg-amber-100 text-amber-700' },
  approved: { label: 'Approved', cls: 'bg-emerald-100 text-emerald-700' },
  closed: { label: 'Closed', cls: 'bg-slate-100 text-slate-500' },
};

const ReviewPage: React.FC = () => {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [pin, setPin] = useState(store.get(PIN_KEY, true));
  const [pinInput, setPinInput] = useState('');
  const [needPin, setNeedPin] = useState(false);
  const [data, setData] = useState<Data | null>(null);
  const [fatal, setFatal] = useState('');
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<string | null>(null); // item id, null = general
  const [spot, setSpot] = useState<{ x: number; y: number } | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [name, setName] = useState(store.get(NAME_KEY));
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [decision, setDecision] = useState<'approved' | 'changes_requested' | null>(null);
  const [note, setNote] = useState('');
  const [agree, setAgree] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [dlError, setDlError] = useState('');
  const [deliveryTab, setDeliveryTab] = useState<'files' | 'docs' | null>(null);

  const open = useCallback(
    async (usePin: string) => {
      if (!supabase) {
        setFatal('The review service is not available.');
        setLoading(false);
        return;
      }
      const { data: res, error: err } = await supabase.rpc('review_open', { p_token: token, p_pin: usePin });
      setLoading(false);
      if (err) {
        const code = errCode(err.message);
        if (code === 'REVIEW_PIN') {
          setNeedPin(true);
          if (usePin) setError('That PIN is not correct.');
        } else setFatal(ERRORS[code] ?? err.message);
        return;
      }
      setNeedPin(false);
      setError('');
      if (usePin) store.set(PIN_KEY, usePin, true);
      setPin(usePin);
      const d = res as Data;
      setData(d);
      setActive((cur) => (cur && d.items.some((i) => i.id === cur) ? cur : d.items[0]?.id ?? null));
    },
    []
  );

  useEffect(() => {
    supabase
      ?.from('site_settings')
      .select('data')
      .eq('id', 1)
      .maybeSingle()
      .then(({ data: s }) => setSettings(mergeSettings(s?.data)));
    open(pin);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Check for replies every 60 seconds
  useEffect(() => {
    if (!data) return;
    const t = setInterval(() => open(pin), 60000);
    return () => clearInterval(t);
  }, [data, pin, open]);

  // Discourage saving / printing
  useEffect(() => {
    const block = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && (k === 's' || k === 'p')) e.preventDefault();
    };
    window.addEventListener('keydown', block);
    return () => window.removeEventListener('keydown', block);
  }, []);

  useEffect(() => {
    if (data) document.title = `Review: ${data.project.title} | ${settings.brandName}`;
  }, [data, settings.brandName]);

  const item = data?.items.find((i) => i.id === active) ?? null;
  const itemComments = useMemo(() => (data?.comments ?? []).filter((c) => c.item_id === active), [data, active]);
  const pins = useMemo(() => {
    let n = 0;
    return itemComments.map((c) => (c.x !== null && c.y !== null ? { c, n: ++n } : null)).filter(Boolean) as {
      c: Comment;
      n: number;
    }[];
  }, [itemComments]);
  const pinNumber = (id: string) => pins.find((p) => p.c.id === id)?.n;

  const locked = !data || data.project.status === 'approved' || data.project.status === 'closed';

  const sendComment = async () => {
    if (!supabase || !body.trim() || !name.trim()) return;
    setSending(true);
    setError('');
    store.set(NAME_KEY, name.trim());
    const { data: res, error: err } = await supabase.rpc('review_add_comment', {
      p_token: token,
      p_pin: pin,
      p_item: active,
      p_author: name.trim(),
      p_body: body.trim(),
      p_x: spot?.x ?? null,
      p_y: spot?.y ?? null,
    });
    setSending(false);
    if (err) setError(err.message);
    else {
      setData(res as Data);
      setBody('');
      setSpot(null);
    }
  };

  const decide = async () => {
    if (!supabase || !decision || !name.trim()) return;
    setSending(true);
    setError('');
    store.set(NAME_KEY, name.trim());
    const { data: res, error: err } = await supabase.rpc('review_decide', {
      p_token: token,
      p_pin: pin,
      p_decision: decision,
      p_name: name.trim(),
      p_note: note.trim(),
    });
    setSending(false);
    if (err) setError(err.message);
    else {
      setData(res as Data);
      setDecision(null);
      setNote('');
      setAgree(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const download = async (f: FinalFile) => {
    if (!supabase) return;
    setDownloading(f.id);
    setDlError('');
    const { data: res, error: err } = await supabase.functions.invoke('review-download', {
      body: { token, pin, file_id: f.id },
    });
    setDownloading(null);
    let message = '';
    if (err) {
      message = 'Download not available right now. Please try again.';
      try {
        const ctx = (err as { context?: Response }).context;
        const b = ctx && typeof ctx.json === 'function' ? await ctx.json() : null;
        if (b?.error) message = b.error;
      } catch {
        /* ignore */
      }
    } else if (res?.error) message = res.error;
    if (message) {
      setDlError(message);
      open(pin); // refresh the lock state
      return;
    }
    // Start the download (the link is valid for 5 minutes)
    const a = document.createElement('a');
    a.href = res.url as string;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const logo = <img src={assetUrl('images/brand/logo-horizontal-color.png')} alt={settings.brandName} className="h-9 w-auto" />;

  // ------------------------------------------------------------ states
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin" style={{ color: BLUE }} />
      </div>
    );
  }

  if (fatal) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-center">
        <div className="max-w-sm">
          <div className="flex justify-center">{logo}</div>
          <p className="mt-6 text-sm text-slate-600">{fatal}</p>
        </div>
      </div>
    );
  }

  if (needPin) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-sky-50 to-white">
        <form
          className="w-full max-w-sm bg-white rounded-3xl border border-slate-200 shadow-xl p-7 space-y-4 text-center"
          onSubmit={(e) => {
            e.preventDefault();
            open(pinInput.trim());
          }}
        >
          <div className="flex justify-center">{logo}</div>
          <div className="w-12 h-12 mx-auto rounded-2xl flex items-center justify-center" style={{ background: `${BLUE}15`, color: BLUE }}>
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display font-extrabold text-xl" style={{ color: NAVY }}>
              Private review
            </h1>
            <p className="text-sm text-slate-500 mt-1">Enter the PIN that was sent to you with this link.</p>
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <input
            autoFocus
            inputMode="numeric"
            className="w-full text-center tracking-[0.5em] font-mono text-2xl px-3 py-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0690CF]"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 8))}
          />
          <button
            type="submit"
            className="w-full py-3 rounded-xl text-white text-sm font-semibold cursor-pointer"
            style={{ background: NAVY }}
          >
            Open review
          </button>
        </form>
      </div>
    );
  }

  if (!data) return null;
  const { project } = data;
  const generalCount = data.comments.filter((c) => c.item_id === null).length;

  // ------------------------------------------------------------ main
  return (
    <div
      className="min-h-screen bg-slate-50 select-none"
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
    >
      <style>{`
        img { -webkit-user-drag: none; user-drag: none; -webkit-touch-callout: none; }
        @media print { body * { display: none !important; } body::after { content: 'Printing is disabled for review previews.'; display: block; padding: 40px; font: 16px sans-serif; } }
        textarea, input { user-select: text; -webkit-user-select: text; }
      `}</style>

      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          {logo}
          <div className="flex items-center gap-3">
            <span className={`px-3 py-1 rounded-full text-xs font-bold ${STATUS[project.status].cls}`}>{STATUS[project.status].label}</span>
            <button
              type="button"
              onClick={() => open(pin)}
              className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-[#0690CF] cursor-pointer"
              title="Check for new replies"
            >
              <RefreshCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: BLUE }}>
            Review for {project.client_name || 'you'}
          </p>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl" style={{ color: NAVY }}>
            {project.title}
          </h1>
          {project.description && <p className="mt-2 text-sm text-slate-600 max-w-3xl whitespace-pre-line">{project.description}</p>}
        </div>

        {project.decided_at && project.status === 'in_review' && (
          <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-[#08466B]">
            <b>Updated after your change request.</b> New versions are ready below. Please have another look, then approve or ask for more changes.
          </div>
        )}
        {project.decided_at && (project.status === 'approved' || project.status === 'changes_requested') && (
          <div
            className={`rounded-2xl border p-4 text-sm ${
              project.status === 'approved'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-amber-50 border-amber-200 text-amber-800'
            }`}
          >
            <b>{project.status === 'approved' ? '✔ Approved' : 'Changes requested'}</b> by {project.decided_by} on{' '}
            {new Date(project.decided_at).toLocaleString()}.
            {project.status === 'approved'
              ? data.access?.unlocked
                ? ' Thank you! Your final files are ready to download below.'
                : ' Thank you! Your final files will be available below once payment is confirmed.'
              : ' We are working on your changes and will update this page.'}
            {project.decision_note && <p className="mt-1 italic">“{project.decision_note}”</p>}
          </div>
        )}

        <p className="flex items-start gap-2 text-xs text-slate-500">
          <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600" />
          These are watermarked, lower-resolution previews for review only. Final full-quality files are delivered after
          approval and payment, as set out in our{' '}
          <a href="terms.html" target="_blank" rel="noopener" className="underline" style={{ color: BLUE }}>
            Terms of Service
          </a>
          .
        </p>

        {/* Item tabs */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {data.items.map((it, i) => {
            const n = data.comments.filter((c) => c.item_id === it.id).length;
            return (
              <button
                key={it.id}
                type="button"
                onClick={() => {
                  setActive(it.id);
                  setSpot(null);
                }}
                className={`shrink-0 flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-xl border text-sm cursor-pointer ${
                  active === it.id ? 'bg-white border-[#0690CF] shadow-sm' : 'bg-white/60 border-slate-200 hover:border-slate-300'
                }`}
              >
                <span className="w-10 h-8 rounded-lg overflow-hidden bg-slate-100 flex items-center justify-center">
                  {it.kind === 'image' ? (
                    <img src={it.preview_url} alt="" className="w-full h-full object-cover pointer-events-none" draggable={false} />
                  ) : (
                    <ExternalLink className="w-4 h-4 text-slate-400" />
                  )}
                </span>
                <span className="font-medium max-w-[160px] truncate">{it.title || `Item ${i + 1}`}</span>
                {n > 0 && <span className="text-[10px] font-bold text-slate-400">{n}</span>}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setActive(null);
              setSpot(null);
            }}
            className={`shrink-0 flex items-center gap-2 px-3 py-1.5 rounded-xl border text-sm cursor-pointer ${
              active === null ? 'bg-white border-[#0690CF] shadow-sm' : 'bg-white/60 border-slate-200'
            }`}
          >
            <MessageSquare className="w-4 h-4" /> General {generalCount > 0 && <span className="text-[10px] font-bold text-slate-400">{generalCount}</span>}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Viewer */}
          <div className="lg:col-span-8">
            {item?.kind === 'image' ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-3">
                <div className="relative mx-auto w-fit max-w-full">
                  <img
                    src={item.preview_url}
                    alt={item.title}
                    draggable={false}
                    className="block max-w-full max-h-[75vh] w-auto h-auto rounded-lg pointer-events-none"
                  />
                  {/* Transparent layer: blocks "save image" and captures clicks for pinned comments */}
                  <div
                    className={`absolute inset-0 ${locked ? '' : 'cursor-crosshair'}`}
                    onClick={(e) => {
                      if (locked) return;
                      const r = e.currentTarget.getBoundingClientRect();
                      setSpot({
                        x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
                        y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
                      });
                    }}
                  />
                  {pins.map(({ c, n }) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setHighlight(c.id)}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full border-2 border-white text-white text-xs font-bold shadow-lg cursor-pointer ${
                        c.resolved ? 'opacity-40' : ''
                      } ${highlight === c.id ? 'scale-125' : ''}`}
                      style={{ left: `${c.x! * 100}%`, top: `${c.y! * 100}%`, background: c.from_client ? BLUE : NAVY }}
                      title={c.body}
                    >
                      {n}
                    </button>
                  ))}
                  {spot && (
                    <span
                      className="absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full border-2 border-white bg-amber-500 shadow-lg animate-pulse pointer-events-none"
                      style={{ left: `${spot.x * 100}%`, top: `${spot.y * 100}%` }}
                    />
                  )}
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 px-1">
                  <span>
                    {item.title} · version {item.version}
                    {item.note && ` · ${item.note}`}
                  </span>
                  {!locked && (
                    <span className="inline-flex items-center gap-1">
                      <MousePointerClick className="w-3.5 h-3.5" /> Click on the image to comment on a specific spot
                    </span>
                  )}
                </div>
              </div>
            ) : item?.kind === 'link' ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
                <ExternalLink className="w-10 h-10 mx-auto" style={{ color: BLUE }} />
                <h2 className="mt-3 font-display font-bold text-lg" style={{ color: NAVY }}>
                  {item.title}
                </h2>
                {item.note && <p className="mt-1 text-sm text-slate-500">{item.note}</p>}
                <a
                  href={item.link_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 inline-flex items-center gap-2 px-6 py-3 rounded-full text-white text-sm font-semibold"
                  style={{ background: NAVY }}
                >
                  Open live preview <ExternalLink className="w-4 h-4" />
                </a>
                <p className="mt-3 text-xs text-slate-400">Opens in a new tab. Come back here to leave your comments.</p>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                Use this section for comments about the project as a whole.
              </div>
            )}
          </div>

          {/* Comments */}
          <aside className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 flex flex-col max-h-[85vh]">
            <h2 className="font-display font-bold flex items-center gap-2" style={{ color: NAVY }}>
              <MessageSquare className="w-4 h-4" /> Comments
            </h2>
            <div className="mt-3 flex-1 overflow-y-auto space-y-2 pr-1">
              {itemComments.length === 0 && <p className="text-xs text-slate-400">No comments yet.</p>}
              {itemComments.map((c) => {
                const n = pinNumber(c.id);
                return (
                  <div
                    key={c.id}
                    onMouseEnter={() => setHighlight(c.id)}
                    className={`rounded-xl p-3 text-sm ${c.from_client ? 'bg-slate-50' : 'bg-sky-50 border border-sky-100'} ${
                      c.resolved ? 'opacity-60' : ''
                    } ${highlight === c.id ? 'ring-2 ring-[#0690CF]/40' : ''}`}
                  >
                    <p className="text-[11px] text-slate-500">
                      {n && (
                        <span
                          className="inline-flex w-5 h-5 mr-1 rounded-full text-white text-[10px] font-bold items-center justify-center"
                          style={{ background: c.from_client ? BLUE : NAVY }}
                        >
                          {n}
                        </span>
                      )}
                      <b className="text-slate-700">{c.author}</b>
                      {!c.from_client && <span className="ml-1 text-[10px] font-bold" style={{ color: BLUE }}>STUDIO</span>} ·{' '}
                      {new Date(c.created_at).toLocaleString()}
                      {c.resolved && ' · resolved'}
                    </p>
                    <p className="mt-1 whitespace-pre-line select-text">{c.body}</p>
                  </div>
                );
              })}
            </div>

            {!locked && (
              <div className="mt-3 pt-3 border-t border-slate-100 space-y-2">
                {spot && (
                  <p className="flex items-center justify-between text-xs text-amber-700 bg-amber-50 rounded-lg px-2.5 py-1.5">
                    Comment pinned to the spot you clicked
                    <button type="button" onClick={() => setSpot(null)} className="cursor-pointer">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </p>
                )}
                <input
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#0690CF]"
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <textarea
                  rows={3}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#0690CF] resize-none"
                  placeholder={item?.kind === 'image' ? 'What would you like changed? Tip: click the image first to point at a spot.' : 'Write your comment…'}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                />
                {error && !decision && <p className="text-xs text-red-600">{error}</p>}
                <button
                  type="button"
                  onClick={sendComment}
                  disabled={sending || !body.trim() || !name.trim()}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                  style={{ background: BLUE }}
                >
                  {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Post comment
                </button>
              </div>
            )}
          </aside>
        </div>

        {/* Decision */}
        {!locked && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
            <h2 className="font-display font-bold text-lg" style={{ color: NAVY }}>
              Finished reviewing?
            </h2>
            <p className="text-sm text-slate-500 mt-1">Let us know if you are happy with the work, or if you would like changes.</p>
            <div className="mt-4 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => setDecision('approved')}
                className={`flex-1 inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold border-2 cursor-pointer ${
                  decision === 'approved' ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" /> Approve the work
              </button>
              <button
                type="button"
                onClick={() => setDecision('changes_requested')}
                className={`flex-1 inline-flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold border-2 cursor-pointer ${
                  decision === 'changes_requested' ? 'bg-amber-500 border-amber-500 text-white' : 'border-amber-200 text-amber-700 hover:bg-amber-50'
                }`}
              >
                <RotateCcw className="w-4 h-4" /> Request changes
              </button>
            </div>

            {decision && (
              <div className="mt-4 space-y-3">
                <input
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#0690CF]"
                  placeholder="Your full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <textarea
                  rows={3}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#0690CF] resize-none"
                  placeholder={decision === 'approved' ? 'Anything else you would like to add? (optional)' : 'Summarise the changes you would like (your comments above are also included).'}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                {decision === 'approved' && (
                  <label className="flex items-start gap-2 text-xs text-slate-600 cursor-pointer">
                    <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 accent-emerald-600" />
                    <span>
                      I approve this work as final. I understand that further changes after approval may be charged, and
                      that final files are delivered after full payment, as set out in the{' '}
                      <a href="terms.html" target="_blank" rel="noopener" className="underline" style={{ color: BLUE }}>
                        Terms of Service
                      </a>
                      .
                    </span>
                  </label>
                )}
                {error && <p className="text-xs text-red-600">{error}</p>}
                <button
                  type="button"
                  onClick={decide}
                  disabled={sending || !name.trim() || (decision === 'approved' ? !agree : !note.trim() && !data.comments.some((c) => c.from_client && !c.resolved))}
                  className="w-full py-3 rounded-xl text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                  style={{ background: decision === 'approved' ? '#059669' : '#f59e0b' }}
                >
                  {sending ? 'Sending…' : decision === 'approved' ? 'Confirm approval' : 'Send change request'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Final files + Receipts & Invoices */}
        {((data.files?.length ?? 0) > 0 || (data.documents?.length ?? 0) > 0) && (() => {
          const hasFiles = (data.files?.length ?? 0) > 0 && !!data.access;
          const docs = data.documents ?? [];
          const tab = deliveryTab ?? (hasFiles ? 'files' : 'docs');
          const receipts = docs.filter((d) => d.doc_type === 'receipt').length;
          return (
          <div
            className={`rounded-2xl border p-5 sm:p-6 ${
              tab === 'files' && data.access?.unlocked ? 'bg-white border-emerald-200' : 'bg-white border-slate-200'
            }`}
          >
            {/* Tabs */}
            <div role="tablist" aria-label="Your files" className="flex gap-1 p-1 mb-5 rounded-xl bg-slate-100 w-fit max-w-full overflow-x-auto">
              {hasFiles && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'files'}
                  onClick={() => setDeliveryTab('files')}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap cursor-pointer ${
                    tab === 'files' ? 'bg-white shadow-sm text-[#071C41]' : 'text-slate-500 hover:text-[#071C41]'
                  }`}
                >
                  <FileArchive className="w-4 h-4" /> Final files
                </button>
              )}
              {docs.length > 0 && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'docs'}
                  onClick={() => setDeliveryTab('docs')}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap cursor-pointer ${
                    tab === 'docs' ? 'bg-white shadow-sm text-[#071C41]' : 'text-slate-500 hover:text-[#071C41]'
                  }`}
                >
                  <Receipt className="w-4 h-4" /> Receipts &amp; Invoices
                  {receipts > 0 && (
                    <span className="px-1.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">{receipts}</span>
                  )}
                </button>
              )}
            </div>

            {tab === 'docs' ? (
              <div>
                <h2 className="font-display font-bold text-lg" style={{ color: NAVY }}>
                  Receipts &amp; invoices
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Open any document to view it, then use <b>Print / Save as PDF</b> to download it.
                </p>
                <div className="mt-4 divide-y divide-slate-100 border border-slate-100 rounded-xl">
                  {docs.map((d) => {
                    const amount = d.doc_type === 'receipt' ? d.amount_paid : d.total;
                    const balance = Math.max(d.total - d.amount_paid, 0);
                    return (
                      <div key={d.id} className="flex flex-wrap items-center gap-3 p-3">
                        <span
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wide ${
                            d.doc_type === 'receipt'
                              ? 'bg-emerald-100 text-emerald-700'
                              : d.doc_type === 'invoice'
                                ? 'bg-sky-100 text-sky-700'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {DOC_NAME[d.doc_type]}
                        </span>
                        <span className="flex-1 min-w-[160px]">
                          <span className="block text-sm font-semibold text-slate-800">
                            {d.number}
                            {d.title && <span className="font-normal text-slate-500"> · {d.title}</span>}
                          </span>
                          <span className="block text-[11px] text-slate-400">
                            {docDate(d.issue_date)}
                            {d.doc_type === 'invoice' && balance > 0 && d.status !== 'cancelled' && (
                              <span className="text-amber-600 font-semibold"> · {mwk(balance)} due{d.due_date && ` by ${docDate(d.due_date)}`}</span>
                            )}
                            {d.doc_type === 'invoice' && balance <= 0 && <span className="text-emerald-600 font-semibold"> · Paid</span>}
                          </span>
                        </span>
                        <span className="text-sm font-bold text-slate-800">{mwk(amount)}</span>
                        <a
                          href={`document.html?t=${encodeURIComponent(d.share_token)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white"
                          style={{ background: d.doc_type === 'receipt' ? '#059669' : NAVY }}
                        >
                          <Download className="w-4 h-4" /> {d.doc_type === 'receipt' ? 'Receipt' : 'View'}
                        </a>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : data.access ? (
            <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display font-bold text-lg flex items-center gap-2" style={{ color: NAVY }}>
                {data.access.unlocked ? <Unlock className="w-5 h-5 text-emerald-600" /> : <Lock className="w-5 h-5 text-slate-400" />}
                Your final files
              </h2>
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold ${
                  data.access.unlocked ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {data.access.unlocked ? 'Ready to download' : 'Locked'}
              </span>
            </div>

            {!data.access.unlocked && (
              <>
                <p className="mt-2 text-sm text-slate-500">
                  Your full-quality files are ready and waiting. Download buttons activate automatically once:
                </p>
                <ul className="mt-3 space-y-2">
                  {[
                    { ok: data.access.approved, text: 'You approve the work (after all your comments are done)' },
                    {
                      ok: data.access.paid,
                      text:
                        data.access.has_invoice && data.access.balance > 0
                          ? `Payment is confirmed (balance due: ${mwk(data.access.balance)})`
                          : 'Payment is confirmed',
                    },
                  ].map((c) => (
                    <li key={c.text} className="flex items-start gap-2 text-sm">
                      {c.ok ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-300 mt-0.5 shrink-0" />
                      )}
                      <span className={c.ok ? 'text-slate-700' : 'text-slate-500'}>{c.text}</span>
                    </li>
                  ))}
                </ul>
                {data.access.mode === 'locked' && data.access.approved && data.access.paid && (
                  <p className="mt-3 text-xs text-slate-500">We are preparing your files and will release them shortly.</p>
                )}
              </>
            )}

            {dlError && <p className="mt-3 text-sm text-red-600">{dlError}</p>}

            <div className="mt-4 divide-y divide-slate-100 border border-slate-100 rounded-xl">
              {data.files!.map((f) => (
                <div key={f.id} className="flex flex-wrap items-center gap-3 p-3">
                  <FileArchive className="w-5 h-5 text-slate-400 shrink-0" />
                  <span className="flex-1 min-w-[160px]">
                    <span className="block text-sm font-semibold break-all text-slate-800">{f.name}</span>
                    <span className="block text-[11px] text-slate-400">
                      {fileSize(f.size)}
                      {f.note && ` · ${f.note}`}
                    </span>
                  </span>
                  <button
                    type="button"
                    disabled={!data.access!.unlocked || downloading === f.id}
                    onClick={() => download(f)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white disabled:bg-slate-300 disabled:cursor-not-allowed cursor-pointer"
                    style={data.access!.unlocked ? { background: '#059669' } : undefined}
                  >
                    {downloading === f.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : data.access!.unlocked ? (
                      <Download className="w-4 h-4" />
                    ) : (
                      <Lock className="w-4 h-4" />
                    )}
                    Download
                  </button>
                </div>
              ))}
            </div>
            {data.access.unlocked && (
              <p className="mt-3 text-xs text-slate-400">
                Thank you! Each download link is created just for you and expires after a few minutes. Click again any
                time to download.
              </p>
            )}
            </>
            ) : null}
          </div>
          );
        })()}

        <footer className="pt-4 pb-8 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} {settings.brandName}. All previews remain the property of {settings.brandName} until
          full payment.
        </footer>
      </main>
    </div>
  );
};

mountPage(<ReviewPage />);
