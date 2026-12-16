import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  Mail,
  MessageCircle,
  MessageSquare,
  Plus,
  RefreshCcw,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { SiteSettings, whatsappLink } from '../lib/content';
import { loadSettings } from './docs';
import { makeWatermarkedPreview, PREVIEW_SIZES } from './watermark';
import { AccessState, FinalFilesCard } from './FinalFiles';
import { RoomDocumentsCard } from './RoomDocuments';
import { btnDanger, btnGhost, btnPrimary, Field, inputCls, Notice } from './ui';

const BUCKET = 'reviews';

export interface ReviewProject {
  id: string;
  title: string;
  client_name: string;
  client_email: string;
  client_phone: string;
  description: string;
  inquiry_id: string | null;
  status: 'in_review' | 'changes_requested' | 'approved' | 'closed';
  access_token: string;
  pin: string;
  watermark_text: string;
  expires_at: string | null;
  payment_confirmed: boolean;
  release_mode: AccessState['mode'];
  decision_note: string;
  decided_by: string;
  decided_at: string | null;
  created_at: string;
  updated_at: string;
}

interface ReviewItem {
  id: string;
  project_id: string;
  kind: 'image' | 'link';
  title: string;
  note: string;
  preview_url: string;
  link_url: string;
  width: number | null;
  height: number | null;
  version: number;
  sort_order: number;
}

interface ReviewComment {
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

export const REVIEW_STATUS: Record<ReviewProject['status'], { label: string; cls: string }> = {
  in_review: { label: 'Waiting for client', cls: 'bg-sky-100 text-sky-700' },
  changes_requested: { label: 'Changes requested', cls: 'bg-amber-100 text-amber-700' },
  approved: { label: 'Approved', cls: 'bg-emerald-100 text-emerald-700' },
  closed: { label: 'Closed', cls: 'bg-slate-100 text-slate-500' },
};

export const reviewUrl = (token: string) =>
  new URL(`review.html?t=${encodeURIComponent(token)}`, window.location.href.replace(/[^/]*$/, '')).toString();

const randomPin = () => String(Math.floor(1000 + Math.random() * 9000));

/** Creates a review room (optionally from an inquiry) and returns it */
export async function newReviewProject(prefill: {
  title?: string;
  client_name?: string;
  client_email?: string;
  client_phone?: string;
  inquiry_id?: string | null;
  brandName: string;
}): Promise<ReviewProject> {
  const { data, error } = await supabase!
    .from('review_projects')
    .insert({
      title: prefill.title || 'New project review',
      client_name: prefill.client_name ?? '',
      client_email: prefill.client_email ?? '',
      client_phone: prefill.client_phone ?? '',
      inquiry_id: prefill.inquiry_id ?? null,
      pin: randomPin(),
      watermark_text: `© ${prefill.brandName} • ${prefill.client_name || 'Client'} • PREVIEW`,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as ReviewProject;
}

const pathFromUrl = (url: string) => {
  const m = url.match(/\/object\/public\/reviews\/(.+)$/);
  return m ? decodeURIComponent(m[1]!) : null;
};

// ---------------------------------------------------------------------
// Project detail
// ---------------------------------------------------------------------
const ProjectEditor: React.FC<{
  projectId: string;
  settings: SiteSettings;
  onBack: () => void;
  onChanged: () => void;
  onOpenDoc?: (id: string) => void;
}> = ({ projectId, settings, onBack, onChanged, onOpenDoc }) => {
  const [p, setP] = useState<ReviewProject | null>(null);
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [comments, setComments] = useState<ReviewComment[]>([]);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error' | 'info'; text: string } | null>(null);
  const [size, setSize] = useState<keyof typeof PREVIEW_SIZES>('medium');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [reply, setReply] = useState<Record<string, string>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const versionRef = useRef<HTMLInputElement>(null);
  const [versionFor, setVersionFor] = useState<ReviewItem | null>(null);

  const load = useCallback(async () => {
    const [pr, it, cm] = await Promise.all([
      supabase!.from('review_projects').select('*').eq('id', projectId).single(),
      supabase!.from('review_items').select('*').eq('project_id', projectId).order('sort_order').order('created_at'),
      supabase!.from('review_comments').select('*').eq('project_id', projectId).order('created_at'),
    ]);
    if (pr.error) setMsg({ kind: 'error', text: pr.error.message });
    setP(pr.data as ReviewProject);
    setItems((it.data ?? []) as ReviewItem[]);
    setComments((cm.data ?? []) as ReviewComment[]);
    setDirty(false);
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  const flash = (kind: 'ok' | 'error' | 'info', text: string) => {
    setMsg({ kind, text });
    if (kind === 'ok') setTimeout(() => setMsg(null), 3500);
  };

  if (!p) {
    return (
      <div className="text-sm text-slate-400 flex items-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading…
      </div>
    );
  }

  const set = <K extends keyof ReviewProject>(k: K, v: ReviewProject[K]) => {
    setP({ ...p, [k]: v });
    setDirty(true);
  };

  const save = async () => {
    setBusy(true);
    const { error } = await supabase!
      .from('review_projects')
      .update({
        title: p.title,
        client_name: p.client_name,
        client_email: p.client_email,
        client_phone: p.client_phone,
        description: p.description,
        status: p.status,
        pin: p.pin.trim(),
        watermark_text: p.watermark_text,
        expires_at: p.expires_at || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', p.id);
    setBusy(false);
    if (error) flash('error', error.message);
    else {
      setDirty(false);
      flash('ok', 'Saved.');
      onChanged();
    }
  };

  const link = reviewUrl(p.access_token);
  const shareText = `Hello ${p.client_name || ''}, your work for "${p.title}" is ready for review. Open: ${link}${
    p.pin ? `\nYour PIN: ${p.pin}` : ''
  }\nYou can comment directly on the designs and approve them there.\n— ${settings.brandName}`;
  const wa = whatsappLink(p.client_phone, shareText);

  // ---- uploads
  const uploadPreview = async (file: File): Promise<{ url: string; width: number; height: number }> => {
    const prev = await makeWatermarkedPreview(file, p.watermark_text || `© ${settings.brandName} • PREVIEW`, PREVIEW_SIZES[size]);
    const path = `${p.id}/${crypto.randomUUID()}.jpg`;
    const { error } = await supabase!.storage.from(BUCKET).upload(path, prev.blob, { contentType: 'image/jpeg' });
    if (error) throw new Error(error.message);
    return { url: supabase!.storage.from(BUCKET).getPublicUrl(path).data.publicUrl, width: prev.width, height: prev.height };
  };

  const addImages = async (files: FileList | null) => {
    if (!files?.length) return;
    if (dirty) await save();
    setBusy(true);
    try {
      let order = items.length ? Math.max(...items.map((i) => i.sort_order)) + 1 : 1;
      const list = Array.from(files);
      for (const [i, f] of list.entries()) {
        setProgress(`Watermarking & uploading ${i + 1} of ${list.length}: ${f.name}`);
        const up = await uploadPreview(f);
        const { error } = await supabase!.from('review_items').insert({
          project_id: p.id,
          kind: 'image',
          title: f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '),
          preview_url: up.url,
          width: up.width,
          height: up.height,
          sort_order: order++,
        });
        if (error) throw new Error(error.message);
      }
      flash('ok', `${list.length} preview${list.length > 1 ? 's' : ''} added. Your original files were not uploaded.`);
      await load();
      onChanged();
    } catch (e) {
      flash('error', (e as Error).message);
    } finally {
      setBusy(false);
      setProgress('');
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const newVersion = async (files: FileList | null) => {
    const item = versionFor;
    if (!files?.[0] || !item) return;
    setBusy(true);
    setProgress(`Uploading version ${item.version + 1} of “${item.title}”…`);
    try {
      const up = await uploadPreview(files[0]);
      const old = pathFromUrl(item.preview_url);
      await supabase!
        .from('review_items')
        .update({ preview_url: up.url, width: up.width, height: up.height, version: item.version + 1 })
        .eq('id', item.id);
      if (old) await supabase!.storage.from(BUCKET).remove([old]);
      // Pinned comments belonged to the old version: mark them resolved
      await supabase!.from('review_comments').update({ resolved: true }).eq('item_id', item.id).eq('resolved', false);
      if (p.status === 'changes_requested') {
        await supabase!.from('review_projects').update({ status: 'in_review' }).eq('id', p.id);
      }
      flash('ok', `Version ${item.version + 1} uploaded. Previous comments were marked as resolved.`);
      await load();
      onChanged();
    } catch (e) {
      flash('error', (e as Error).message);
    } finally {
      setBusy(false);
      setProgress('');
      setVersionFor(null);
      if (versionRef.current) versionRef.current.value = '';
    }
  };

  const addLink = async () => {
    if (!linkUrl.trim()) return;
    const { error } = await supabase!.from('review_items').insert({
      project_id: p.id,
      kind: 'link',
      title: linkTitle.trim() || 'Live preview',
      link_url: linkUrl.trim(),
      sort_order: items.length ? Math.max(...items.map((i) => i.sort_order)) + 1 : 1,
    });
    if (error) flash('error', error.message);
    else {
      setLinkTitle('');
      setLinkUrl('');
      load();
    }
  };

  const updateItem = async (it: ReviewItem, patch: Partial<ReviewItem>) => {
    setItems(items.map((x) => (x.id === it.id ? { ...x, ...patch } : x)));
    await supabase!.from('review_items').update(patch).eq('id', it.id);
  };

  const removeItem = async (it: ReviewItem) => {
    if (!window.confirm(`Remove “${it.title}” and its comments?`)) return;
    const path = it.preview_url ? pathFromUrl(it.preview_url) : null;
    await supabase!.from('review_items').delete().eq('id', it.id);
    if (path) await supabase!.storage.from(BUCKET).remove([path]);
    load();
  };

  const move = async (i: number, dir: -1 | 1) => {
    const arr = [...items];
    const a = arr[i];
    const b = arr[i + dir];
    if (!a || !b) return;
    arr[i] = b;
    arr[i + dir] = a;
    setItems(arr);
    await Promise.all(arr.map((x, j) => supabase!.from('review_items').update({ sort_order: j + 1 }).eq('id', x.id)));
  };

  // ---- comments
  const sendReply = async (itemId: string | null) => {
    const key = itemId ?? 'general';
    const body = (reply[key] ?? '').trim();
    if (!body) return;
    const { error } = await supabase!.from('review_comments').insert({
      project_id: p.id,
      item_id: itemId,
      author: settings.brandName,
      body,
      from_client: false,
    });
    if (error) flash('error', error.message);
    else {
      setReply({ ...reply, [key]: '' });
      load();
    }
  };

  const toggleResolved = async (c: ReviewComment) => {
    await supabase!.from('review_comments').update({ resolved: !c.resolved }).eq('id', c.id);
    load();
  };

  const removeComment = async (c: ReviewComment) => {
    if (!window.confirm('Delete this comment?')) return;
    await supabase!.from('review_comments').delete().eq('id', c.id);
    load();
  };

  const removeProject = async () => {
    if (!window.confirm(`Delete the review room “${p.title}” with all previews, final files and comments?`)) return;
    const paths = items.map((i) => (i.preview_url ? pathFromUrl(i.preview_url) : null)).filter(Boolean) as string[];
    if (paths.length) await supabase!.storage.from(BUCKET).remove(paths);
    // private final files too
    const { data: finals } = await supabase!.from('review_files').select('path').eq('project_id', p.id);
    if (finals?.length) await supabase!.storage.from('deliverables').remove(finals.map((f) => f.path as string));
    await supabase!.from('review_projects').delete().eq('id', p.id);
    onChanged();
    onBack();
  };

  const groups: { id: string | null; title: string }[] = [
    { id: null, title: 'General comments' },
    ...items.map((i) => ({ id: i.id, title: i.title || 'Untitled' })),
  ];

  return (
    <div className="space-y-5">
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={(e) => addImages(e.target.files)} />
      <input ref={versionRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => newVersion(e.target.files)} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button type="button" className={btnGhost} onClick={onBack}>
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="font-display font-extrabold text-2xl flex items-center gap-2">
              {p.title}
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${REVIEW_STATUS[p.status].cls}`}>
                {REVIEW_STATUS[p.status].label}
              </span>
            </h2>
            <p className="text-xs text-slate-500">
              {p.client_name || 'No client name'} · created {new Date(p.created_at).toLocaleDateString()}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" className={btnGhost} onClick={load} title="Refresh">
            <RefreshCcw className="w-4 h-4" />
          </button>
          <button type="button" className={btnPrimary} onClick={save} disabled={busy || !dirty}>
            {busy && !progress ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {dirty ? 'Save' : 'Saved'}
          </button>
        </div>
      </div>

      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

      {p.decided_at && (
        <div
          className={`rounded-2xl border p-4 text-sm ${
            p.status === 'approved' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          <b>{p.status === 'approved' ? 'Approved' : 'Changes requested'}</b> by {p.decided_by} on{' '}
          {new Date(p.decided_at).toLocaleString()}
          {p.decision_note && <p className="mt-1 whitespace-pre-line">“{p.decision_note}”</p>}
        </div>
      )}

      {/* Share */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 mr-1">Send to client:</span>
          <button
            type="button"
            className={btnGhost}
            onClick={async () => {
              await navigator.clipboard?.writeText(shareText);
              flash('ok', 'Link and PIN copied. Paste them into WhatsApp, email or SMS.');
            }}
          >
            <Copy className="w-4 h-4" /> Copy link {p.pin && '+ PIN'}
          </button>
          {wa && (
            <a className={btnGhost} href={wa} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="w-4 h-4" /> WhatsApp
            </a>
          )}
          {p.client_email && (
            <a
              className={btnGhost}
              href={`mailto:${p.client_email}?subject=${encodeURIComponent(`Ready for review: ${p.title}`)}&body=${encodeURIComponent(shareText)}`}
            >
              <Mail className="w-4 h-4" /> Email
            </a>
          )}
          <a className={btnGhost} href={link} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="w-4 h-4" /> Open as client
          </a>
        </div>
        <p className="text-xs text-slate-500 break-all">
          {link}
          {p.pin && (
            <>
              {' '}
              · PIN <b className="font-mono">{p.pin}</b>
            </>
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Settings */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit">
          <h3 className="font-display font-bold">Review room</h3>
          <Field label="Project title">
            <input className={inputCls} value={p.title} onChange={(e) => set('title', e.target.value)} />
          </Field>
          <Field label="Message to client" hint="Shown at the top of their review page.">
            <textarea className={inputCls} rows={3} value={p.description} onChange={(e) => set('description', e.target.value)} />
          </Field>
          <Field label="Client name">
            <input className={inputCls} value={p.client_name} onChange={(e) => set('client_name', e.target.value)} />
          </Field>
          <Field label="Client email">
            <input className={inputCls} value={p.client_email} onChange={(e) => set('client_email', e.target.value)} />
          </Field>
          <Field label="Client WhatsApp / phone">
            <input className={inputCls} value={p.client_phone} onChange={(e) => set('client_phone', e.target.value)} />
          </Field>
          <Field label="PIN (optional)" hint="Extra lock: the client must type this to open the link. Leave empty for link-only access.">
            <input className={inputCls + ' font-mono'} value={p.pin} onChange={(e) => set('pin', e.target.value.replace(/\D/g, '').slice(0, 8))} />
          </Field>
          <Field label="Link expires on (optional)">
            <input
              type="date"
              className={inputCls}
              value={p.expires_at ? p.expires_at.slice(0, 10) : ''}
              onChange={(e) => set('expires_at', e.target.value ? `${e.target.value}T23:59:59` : null)}
            />
          </Field>
          <Field label="Watermark text" hint="Printed across every new preview you upload.">
            <input className={inputCls} value={p.watermark_text} onChange={(e) => set('watermark_text', e.target.value)} />
          </Field>
          <Field label="Status">
            <select className={inputCls} value={p.status} onChange={(e) => set('status', e.target.value as ReviewProject['status'])}>
              {Object.entries(REVIEW_STATUS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </Field>
          <button type="button" className={btnDanger + ' w-full'} onClick={removeProject}>
            <Trash2 className="w-4 h-4" /> Delete review room
          </button>
        </div>

        {/* Items */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display font-bold">Work to review</h3>
              <div className="flex flex-wrap items-center gap-2">
                <select className={inputCls + ' w-auto'} value={size} onChange={(e) => setSize(e.target.value as keyof typeof PREVIEW_SIZES)}>
                  <option value="small">Preview: small (1200px)</option>
                  <option value="medium">Preview: medium (1600px)</option>
                  <option value="large">Preview: large (2000px)</option>
                </select>
                <button type="button" className={btnPrimary} disabled={busy} onClick={() => fileRef.current?.click()}>
                  <Upload className="w-4 h-4" /> Upload images
                </button>
              </div>
            </div>
            <p className="flex items-start gap-2 text-xs text-slate-500">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              Images are resized and watermarked on your computer before upload. Only the protected preview is stored; your
              original files never leave your device.
            </p>
            {progress && (
              <div className="flex items-center gap-2 text-sm text-[#1E88E5]">
                <Loader2 className="w-4 h-4 animate-spin" /> {progress}
              </div>
            )}

            {items.length === 0 && (
              <div className="rounded-xl border-2 border-dashed border-slate-200 p-8 text-center text-sm text-slate-400">
                No work added yet. Upload images (logos, designs, screenshots, map exports) or add a live demo link.
              </div>
            )}

            <div className="space-y-3">
              {items.map((it, i) => (
                <div key={it.id} className="flex flex-wrap gap-3 p-3 rounded-xl border border-slate-200">
                  <div className="w-28 h-20 rounded-lg bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                    {it.kind === 'image' ? (
                      <img src={it.preview_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <Link2 className="w-6 h-6 text-slate-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-[200px] space-y-1.5">
                    <input className={inputCls} value={it.title} onChange={(e) => setItems(items.map((x) => (x.id === it.id ? { ...x, title: e.target.value } : x)))} onBlur={(e) => updateItem(it, { title: e.target.value })} />
                    <input
                      className={inputCls + ' text-xs'}
                      placeholder="Note to client (optional)"
                      value={it.note}
                      onChange={(e) => setItems(items.map((x) => (x.id === it.id ? { ...x, note: e.target.value } : x)))}
                      onBlur={(e) => updateItem(it, { note: e.target.value })}
                    />
                    <p className="text-[11px] text-slate-400">
                      {it.kind === 'image' ? `Version ${it.version} · ${it.width}×${it.height}px` : it.link_url} ·{' '}
                      {comments.filter((c) => c.item_id === it.id && c.from_client && !c.resolved).length} open comments
                    </p>
                  </div>
                  <div className="flex flex-wrap items-start gap-1.5">
                    {it.kind === 'image' && (
                      <button
                        type="button"
                        className={btnGhost}
                        title="Upload a new version"
                        disabled={busy}
                        onClick={() => {
                          setVersionFor(it);
                          versionRef.current?.click();
                        }}
                      >
                        <Upload className="w-4 h-4" /> v{it.version + 1}
                      </button>
                    )}
                    <button type="button" className={btnGhost} disabled={i === 0} onClick={() => move(i, -1)}>
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button type="button" className={btnGhost} disabled={i === items.length - 1} onClick={() => move(i, 1)}>
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button type="button" className={btnDanger} onClick={() => removeItem(it)}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-5 gap-2">
              <input className={inputCls + ' sm:col-span-2'} placeholder="Link title, e.g. Website demo" value={linkTitle} onChange={(e) => setLinkTitle(e.target.value)} />
              <input className={inputCls + ' sm:col-span-2'} placeholder="https://… (staging site, app demo, dashboard)" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} />
              <button type="button" className={btnGhost} onClick={addLink}>
                <Plus className="w-4 h-4" /> Add link
              </button>
            </div>
          </div>

          <FinalFilesCard
            project={{ ...p, payment_confirmed: Boolean(p.payment_confirmed), release_mode: p.release_mode ?? 'auto' }}
            link={link}
            pin={p.pin}
            settings={settings}
            onPatch={(patch) => setP((cur) => (cur ? { ...cur, ...patch } : cur))}
          />

          <RoomDocumentsCard project={p} settings={settings} onOpenDoc={onOpenDoc} />

          {/* Comments */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
            <h3 className="font-display font-bold flex items-center gap-2">
              <MessageSquare className="w-4 h-4" /> Comments
            </h3>
            {groups.map((g) => {
              const list = comments.filter((c) => c.item_id === g.id);
              if (g.id !== null && list.length === 0) return null;
              const key = g.id ?? 'general';
              let pinNo = 0;
              return (
                <div key={key}>
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-400">{g.title}</p>
                  <div className="mt-2 space-y-2">
                    {list.length === 0 && <p className="text-xs text-slate-400">No comments yet.</p>}
                    {list.map((c) => {
                      const pin = c.x !== null && c.y !== null ? ++pinNo : null;
                      return (
                        <div
                          key={c.id}
                          className={`rounded-xl p-3 text-sm ${c.from_client ? 'bg-slate-50' : 'bg-sky-50 ml-6'} ${c.resolved ? 'opacity-50' : ''}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs">
                              {pin && (
                                <span className="inline-flex w-5 h-5 mr-1.5 rounded-full bg-[#0690CF] text-white text-[10px] font-bold items-center justify-center">
                                  {pin}
                                </span>
                              )}
                              <b>{c.author}</b> · {new Date(c.created_at).toLocaleString()}
                              {c.resolved && ' · resolved'}
                            </p>
                            <div className="flex gap-1">
                              <button type="button" onClick={() => toggleResolved(c)} title={c.resolved ? 'Reopen' : 'Mark resolved'} className="p-1 text-slate-400 hover:text-emerald-600 cursor-pointer">
                                <CheckCircle2 className="w-4 h-4" />
                              </button>
                              <button type="button" onClick={() => removeComment(c)} title="Delete" className="p-1 text-slate-400 hover:text-red-600 cursor-pointer">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                          <p className="mt-1 whitespace-pre-line">{c.body}</p>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-2 flex gap-2">
                    <input
                      className={inputCls}
                      placeholder="Reply to the client…"
                      value={reply[key] ?? ''}
                      onChange={(e) => setReply({ ...reply, [key]: e.target.value })}
                      onKeyDown={(e) => e.key === 'Enter' && sendReply(g.id)}
                    />
                    <button type="button" className={btnGhost} onClick={() => sendReply(g.id)}>
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------
// List
// ---------------------------------------------------------------------
export const ReviewsPanel: React.FC<{
  openProjectId?: string | null;
  onOpenProject: (id: string | null) => void;
  /** open a quote / invoice / receipt in the Quotes & Invoices tab */
  onOpenDoc?: (id: string) => void;
}> = ({ openProjectId, onOpenProject, onOpenDoc }) => {
  const [rows, setRows] = useState<(ReviewProject & { open_comments: number; item_count: number })[]>([]);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) return;
    const [pr, cm, it] = await Promise.all([
      supabase.from('review_projects').select('*').order('updated_at', { ascending: false }),
      supabase.from('review_comments').select('project_id').eq('from_client', true).eq('resolved', false),
      supabase.from('review_items').select('project_id'),
    ]);
    if (pr.error) setErr(`${pr.error.message}. Did you run billing-and-reviews.sql?`);
    const count = (list: { project_id: string }[] | null, id: string) => (list ?? []).filter((x) => x.project_id === id).length;
    setRows(
      ((pr.data ?? []) as ReviewProject[]).map((r) => ({
        ...r,
        open_comments: count(cm.data, r.id),
        item_count: count(it.data, r.id),
      }))
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    loadSettings().then(setSettings);
  }, [load]);

  const create = async () => {
    if (!settings) return;
    setCreating(true);
    try {
      const p = await newReviewProject({ brandName: settings.brandName });
      await load();
      onOpenProject(p.id);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setCreating(false);
    }
  };

  const waiting = useMemo(() => rows.filter((r) => r.open_comments > 0 || r.status === 'changes_requested').length, [rows]);

  if (openProjectId && settings) {
    return (
      <ProjectEditor
        key={openProjectId}
        projectId={openProjectId}
        settings={settings}
        onBack={() => onOpenProject(null)}
        onChanged={load}
        onOpenDoc={onOpenDoc}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display font-extrabold text-2xl text-[#0B1220]">Client Reviews</h2>
          <p className="text-sm text-slate-500 mt-1">
            Private, watermarked review rooms where clients view work, comment on it and approve it.
            {waiting > 0 && <b className="text-amber-600"> {waiting} need your attention.</b>}
          </p>
        </div>
        <button type="button" className={btnPrimary} onClick={create} disabled={creating || !settings}>
          {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          New review room
        </button>
      </div>
      {err && <Notice kind="error">{err}</Notice>}
      <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
        {loading && (
          <div className="p-6 text-sm text-slate-400 flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading…
          </div>
        )}
        {!loading && rows.length === 0 && (
          <div className="p-8 text-center text-sm text-slate-400">No review rooms yet. Create one here, or from an inquiry.</div>
        )}
        {rows.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => onOpenProject(r.id)}
            className="w-full text-left p-4 flex flex-wrap items-center gap-3 hover:bg-sky-50/50 cursor-pointer"
          >
            <span className="flex-1 min-w-[200px]">
              <span className="block font-semibold text-sm">{r.title}</span>
              <span className="block text-xs text-slate-500">
                {r.client_name || 'No client'} · {r.item_count} item{r.item_count === 1 ? '' : 's'} · updated{' '}
                {new Date(r.updated_at).toLocaleDateString()}
              </span>
            </span>
            {r.open_comments > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 text-xs font-bold">
                <MessageSquare className="w-3.5 h-3.5" /> {r.open_comments}
              </span>
            )}
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${REVIEW_STATUS[r.status].cls}`}>
              {REVIEW_STATUS[r.status].label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
