import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Circle, Copy, Download, FileArchive, Loader2, Lock, MessageCircle, Trash2, Unlock, Upload } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { SiteSettings, whatsappLink } from '../lib/content';
import { money } from '../lib/billing';
import { btnDanger, btnGhost, btnPrimary, inputCls, Notice } from './ui';

const BUCKET = 'deliverables';

export interface AccessState {
  approved: boolean;
  paid: boolean;
  has_invoice: boolean;
  balance: number;
  mode: 'auto' | 'released' | 'locked';
  unlocked: boolean;
}

interface FinalFile {
  id: string;
  name: string;
  path: string;
  size: number;
  mime: string;
  downloads: number;
  last_downloaded_at: string | null;
  created_at: string;
}

export const fileSize = (n: number) =>
  n >= 1024 * 1024 * 1024
    ? `${(n / 1024 / 1024 / 1024).toFixed(1)} GB`
    : n >= 1024 * 1024
      ? `${(n / 1024 / 1024).toFixed(1)} MB`
      : `${Math.max(1, Math.round(n / 1024))} KB`;

const safeName = (n: string) => n.replace(/[^a-z0-9._-]+/gi, '-').replace(/-+/g, '-').slice(-80);

export const FinalFilesCard: React.FC<{
  project: {
    id: string;
    title: string;
    client_name: string;
    client_phone: string;
    payment_confirmed: boolean;
    release_mode: AccessState['mode'];
  };
  link: string;
  pin: string;
  settings: SiteSettings;
  /** keeps the parent's copy of the project in sync after a toggle */
  onPatch: (patch: { payment_confirmed?: boolean; release_mode?: AccessState['mode'] }) => void;
}> = ({ project, link, pin, settings, onPatch }) => {
  const [files, setFiles] = useState<FinalFile[]>([]);
  const [access, setAccess] = useState<AccessState | null>(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error' | 'info'; text: string } | null>(null);
  const ref = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const [f, a] = await Promise.all([
      supabase!.from('review_files').select('*').eq('project_id', project.id).order('sort_order').order('created_at'),
      supabase!.rpc('admin_review_access', { p_project: project.id }),
    ]);
    if (f.error) setMsg({ kind: 'error', text: `${f.error.message}. Did you run final-files.sql?` });
    setFiles((f.data ?? []) as FinalFile[]);
    setAccess((a.data as AccessState) ?? null);
  }, [project.id]);

  useEffect(() => {
    load();
  }, [load, project.payment_confirmed, project.release_mode]);

  const update = async (patch: { payment_confirmed?: boolean; release_mode?: AccessState['mode'] }) => {
    const { error } = await supabase!.from('review_projects').update(patch).eq('id', project.id);
    if (error) setMsg({ kind: 'error', text: error.message });
    else onPatch(patch);
  };

  const upload = async (list: FileList | null) => {
    if (!list?.length) return;
    setMsg(null);
    try {
      let order = files.length;
      for (const [i, file] of Array.from(list).entries()) {
        setBusy(`Uploading ${i + 1} of ${list.length}: ${file.name} (${fileSize(file.size)})…`);
        const path = `${project.id}/${crypto.randomUUID()}-${safeName(file.name)}`;
        const { error } = await supabase!.storage
          .from(BUCKET)
          .upload(path, file, { contentType: file.type || 'application/octet-stream' });
        if (error) {
          throw new Error(
            error.message.toLowerCase().includes('size')
              ? `${file.name} is too large for your Supabase plan's upload limit. Compress it or split it into parts.`
              : error.message
          );
        }
        const { error: e2 } = await supabase!.from('review_files').insert({
          project_id: project.id,
          name: file.name,
          path,
          size: file.size,
          mime: file.type,
          sort_order: ++order,
        });
        if (e2) throw new Error(e2.message);
      }
      setMsg({ kind: 'ok', text: 'Final files uploaded. They stay locked until the conditions below are met.' });
      load();
    } catch (e) {
      setMsg({ kind: 'error', text: (e as Error).message });
    } finally {
      setBusy('');
      if (ref.current) ref.current.value = '';
    }
  };

  const remove = async (f: FinalFile) => {
    if (!window.confirm(`Delete ${f.name}?`)) return;
    await supabase!.storage.from(BUCKET).remove([f.path]);
    await supabase!.from('review_files').delete().eq('id', f.id);
    load();
  };

  const adminDownload = async (f: FinalFile) => {
    const { data, error } = await supabase!.storage.from(BUCKET).createSignedUrl(f.path, 60, { download: f.name });
    if (error || !data) setMsg({ kind: 'error', text: error?.message ?? 'Could not open file' });
    else window.location.href = data.signedUrl;
  };

  const readyText = `Hello ${project.client_name || ''}, your final files for "${project.title}" are ready to download: ${link}${
    pin ? `\nPIN: ${pin}` : ''
  }\nThank you for working with ${settings.brandName}!`;
  const wa = whatsappLink(project.client_phone, readyText);

  const Check: React.FC<{ ok: boolean; children: React.ReactNode }> = ({ ok, children }) => (
    <li className="flex items-start gap-2 text-sm">
      {ok ? <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" /> : <Circle className="w-4 h-4 text-slate-300 mt-0.5 shrink-0" />}
      <span className={ok ? 'text-slate-700' : 'text-slate-500'}>{children}</span>
    </li>
  );

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
      <input ref={ref} type="file" multiple hidden onChange={(e) => upload(e.target.files)} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-display font-bold flex items-center gap-2">
          <FileArchive className="w-4 h-4" /> Final files (delivered here only)
        </h3>
        <button type="button" className={btnPrimary} disabled={!!busy} onClick={() => ref.current?.click()}>
          <Upload className="w-4 h-4" /> Upload final files
        </button>
      </div>
      <p className="text-xs text-slate-500">
        Upload the real files: PDFs, print-ready PNG/JPG, AI/PSD/SVG, Word documents or ZIP folders. They are stored
        privately. The client sees them as locked until the conditions below are met, then downloads them through
        their review page with single-use links that expire after 5 minutes.
      </p>

      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      {busy && (
        <p className="flex items-center gap-2 text-sm text-[#1E88E5]">
          <Loader2 className="w-4 h-4 animate-spin" /> {busy}
        </p>
      )}

      {/* Unlock conditions */}
      {access && (
        <div
          className={`rounded-xl border p-4 ${access.unlocked ? 'border-emerald-200 bg-emerald-50/60' : 'border-amber-200 bg-amber-50/60'}`}
        >
          <p className="font-semibold text-sm flex items-center gap-2">
            {access.unlocked ? (
              <>
                <Unlock className="w-4 h-4 text-emerald-600" /> The client can download now
              </>
            ) : (
              <>
                <Lock className="w-4 h-4 text-amber-600" /> Downloads are locked for the client
              </>
            )}
          </p>
          <ul className="mt-3 space-y-1.5">
            <Check ok={access.approved}>Work approved by the client (all comments done)</Check>
            <Check ok={access.paid}>
              Payment confirmed
              {project.payment_confirmed
                ? access.has_invoice && access.balance > 0
                  ? ` (confirmed by you; tip: also record the payment on the invoice, which still shows ${money(access.balance)} due)`
                  : ' (confirmed by you)'
                : access.has_invoice
                  ? access.balance > 0
                    ? ` (invoice balance ${money(access.balance)} still due)`
                    : ' (invoice fully paid)'
                  : ' (no invoice linked: confirm manually below)'}
            </Check>
          </ul>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                className="w-4 h-4 accent-emerald-600"
                checked={project.payment_confirmed}
                onChange={(e) => update({ payment_confirmed: e.target.checked })}
              />
              I confirm payment was received
            </label>
            <select
              className={inputCls}
              value={project.release_mode}
              onChange={(e) => update({ release_mode: e.target.value as AccessState['mode'] })}
            >
              <option value="auto">Automatic: unlock when approved + paid (recommended)</option>
              <option value="released">Release now (ignore conditions)</option>
              <option value="locked">Keep locked (even if paid)</option>
            </select>
          </div>

          {access.unlocked && files.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                className={btnGhost}
                onClick={async () => {
                  await navigator.clipboard?.writeText(readyText);
                  setMsg({ kind: 'ok', text: 'Message copied. Send it to the client to let them know.' });
                }}
              >
                <Copy className="w-4 h-4" /> Copy “files ready” message
              </button>
              {wa && (
                <a className={btnGhost} href={wa} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="w-4 h-4" /> Tell client on WhatsApp
                </a>
              )}
            </div>
          )}
        </div>
      )}

      {/* Files */}
      {files.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-slate-200 p-6 text-center text-sm text-slate-400">
          No final files yet.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
          {files.map((f) => (
            <div key={f.id} className="flex flex-wrap items-center gap-3 p-3">
              <FileArchive className="w-5 h-5 text-slate-400" />
              <span className="flex-1 min-w-[180px]">
                <span className="block text-sm font-semibold break-all">{f.name}</span>
                <span className="block text-[11px] text-slate-400">
                  {fileSize(f.size)} · downloaded {f.downloads ?? 0}×
                  {f.last_downloaded_at && ` · last ${new Date(f.last_downloaded_at).toLocaleString()}`}
                </span>
              </span>
              <button type="button" className={btnGhost} title="Download (admin)" onClick={() => adminDownload(f)}>
                <Download className="w-4 h-4" />
              </button>
              <button type="button" className={btnDanger} title="Delete" onClick={() => remove(f)}>
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
