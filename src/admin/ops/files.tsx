import React, { useEffect, useRef, useState } from 'react';
import {
  Download, ExternalLink, Eye, File as FileIcon, FileImage, FileSpreadsheet, FileText, Link2, Loader2, Lock, Pin,
  Plus, Presentation, Search, Trash2, Unlock, Upload,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { AREAS, ago, type FileItem, type FileVersion, type OpsArea, type OpsData } from './data';
import { Avatar, Comments, Drawer, bG, bP, field, fieldAuto, lbl, memberName } from './common';

// =====================================================================
// Files: share PDFs, Word, PowerPoint, Excel, pictures and Google Drive
// links with every admin. One person edits at a time ("I'm editing
// this"), every upload is kept as a version.
// =====================================================================

interface Ctx { data: OpsData; me: string; isOwner: boolean; reload: () => void }
const BUCKET = 'ops-files';
const MAX = 50 * 1024 * 1024; // the free plan's limit per file
const LOCK_HOURS = 24;

type Kind = 'pdf' | 'image' | 'word' | 'powerpoint' | 'excel' | 'drive' | 'link' | 'other';
const kindOf = (f: Pick<FileItem, 'kind' | 'mime' | 'file_name' | 'url'>): Kind => {
  if (f.kind === 'link') return /^https:\/\/(docs|drive)\.google\.com\//.test(f.url || '') ? 'drive' : 'link';
  const n = (f.file_name || '').toLowerCase();
  const m = f.mime || '';
  if (m === 'application/pdf' || n.endsWith('.pdf')) return 'pdf';
  if (m.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/.test(n)) return 'image';
  if (/\.(docx?|odt|rtf)$/.test(n) || m.includes('word')) return 'word';
  if (/\.(pptx?|odp)$/.test(n) || m.includes('presentation') || m.includes('powerpoint')) return 'powerpoint';
  if (/\.(xlsx?|ods|csv)$/.test(n) || m.includes('sheet') || m.includes('excel')) return 'excel';
  return 'other';
};
const KIND: Record<Kind, [string, React.ElementType, string]> = {
  pdf: ['PDF', FileText, 'text-rose-600 bg-rose-50'],
  image: ['Picture', FileImage, 'text-violet-600 bg-violet-50'],
  word: ['Word', FileText, 'text-blue-700 bg-blue-50'],
  powerpoint: ['PowerPoint', Presentation, 'text-orange-600 bg-orange-50'],
  excel: ['Excel', FileSpreadsheet, 'text-emerald-700 bg-emerald-50'],
  drive: ['Google Drive', Link2, 'text-accent-ink bg-sky-50'],
  link: ['Link', Link2, 'text-slate-600 bg-slate-100'],
  other: ['File', FileIcon, 'text-slate-600 bg-slate-100'],
};
const OFFICE: Kind[] = ['word', 'powerpoint', 'excel'];

export const fmtSize = (n: number | null) => (n == null ? '' : n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`);
const safeName = (n: string) => n.normalize('NFKD').replace(/[^\w.-]+/g, '_').replace(/_+/g, '_').slice(-100) || 'file';
const titleFrom = (n: string) => n.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 200) || n;
const lockedByOther = (f: FileItem, me: string) => !!f.locked_by && f.locked_by !== me && !!f.locked_at && Date.now() - new Date(f.locked_at).getTime() < LOCK_HOURS * 3600_000;
const lockedByMe = (f: FileItem, me: string) => f.locked_by === me;

const signed = async (path: string, download?: string) => {
  const { data, error } = await supabase!.storage.from(BUCKET).createSignedUrl(path, 3600, download ? { download } : undefined);
  if (error || !data) throw new Error(error?.message || 'Could not open the file.');
  return data.signedUrl;
};
const download = async (path: string, name: string) => {
  const url = await signed(path, name);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
};
const tooBig = (f: File) => (f.size > MAX ? `"${f.name}" is ${fmtSize(f.size)}. The limit is 50 MB per file; share big files as a Google Drive link instead.` : '');

/** upload a file and record it as the next version */
const putVersion = async (fileId: string, file: File, note = '') => {
  const path = `${fileId}/${Date.now()}-${safeName(file.name)}`;
  const up = await supabase!.storage.from(BUCKET).upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false });
  if (up.error) throw new Error(up.error.message);
  const { error } = await supabase!.rpc('ops_file_version', { p_file: fileId, p_path: path, p_name: file.name, p_mime: file.type || '', p_size: file.size, p_note: note });
  if (error) {
    await supabase!.storage.from(BUCKET).remove([path]);
    throw new Error(error.message.startsWith('locked') ? 'Someone else is editing this file. Wait until they upload their version.' : error.message);
  }
};
const uploadNew = async (file: File, area: OpsArea) => {
  const { data, error } = await supabase!.from('ops_files').insert({ kind: 'upload', title: titleFrom(file.name), area }).select('id').single();
  if (error || !data) throw new Error(error?.message || 'Could not add the file.');
  const id = (data as { id: string }).id;
  try {
    await putVersion(id, file);
  } catch (e) {
    await supabase!.from('ops_files').delete().eq('id', id);
    throw e;
  }
  return id;
};

export const FileBadge: React.FC<{ f: FileItem; size?: number }> = ({ f, size = 40 }) => {
  const [label, Icon, tone] = KIND[kindOf(f)];
  return (
    <span className={`inline-flex items-center justify-center shrink-0 ${tone}`} style={{ width: size, height: size }} title={label}>
      <Icon style={{ width: size * 0.5, height: size * 0.5 }} aria-hidden="true" />
    </span>
  );
};

// ---------------- preview ----------------
const Preview: React.FC<{ f: FileItem }> = ({ f }) => {
  const k = kindOf(f);
  const [url, setUrl] = useState('');
  const [err, setErr] = useState('');
  const [office, setOffice] = useState(false);
  useEffect(() => {
    setUrl('');
    setErr('');
    setOffice(false);
    if (f.kind !== 'upload' || !f.path || !(k === 'pdf' || k === 'image')) return;
    signed(f.path).then(setUrl, (e) => setErr(e.message));
  }, [f.path, f.kind, k]);
  const openOffice = async () => {
    try {
      setUrl(await signed(f.path!));
      setOffice(true);
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  if (f.kind === 'link')
    return (
      <div className="border border-slate-200 bg-slate-50 p-5">
        <p className="text-[14px] text-slate-700">
          {k === 'drive'
            ? 'This file lives in Google Drive. Open it there to edit it live together; everyone needs access to it in Drive.'
            : 'This is a link to a file on another website.'}
        </p>
        <a href={f.url!} target="_blank" rel="noopener noreferrer" className={`${bP} mt-3`}>
          <ExternalLink className="w-4 h-4" /> {k === 'drive' ? 'Open in Google Drive' : 'Open the link'}
        </a>
        <p className="mt-2 text-[12px] text-slate-500 break-all">{f.url}</p>
      </div>
    );
  if (!f.path) return <p className="text-[13.5px] text-slate-500">The upload is not finished yet.</p>;
  if (err) return <p role="alert" className="text-[13.5px] text-rose-600">{err}</p>;
  if (k === 'pdf') return url ? <iframe title={`Preview of ${f.title}`} src={url} className="w-full h-[62vh] border border-slate-200 bg-slate-100" /> : <div className="h-40 flex items-center justify-center"><Loader2 className="w-5 h-5 animate-spin text-accent-ink" /></div>;
  if (k === 'image') return url ? <img src={url} alt={f.title} className="max-w-full max-h-[62vh] border border-slate-200 mx-auto" /> : <div className="h-40 flex items-center justify-center"><Loader2 className="w-5 h-5 animate-spin text-accent-ink" /></div>;
  if (OFFICE.includes(k))
    return office && url ? (
      <iframe title={`Preview of ${f.title}`} src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`} className="w-full h-[62vh] border border-slate-200 bg-white" />
    ) : (
      <div className="border border-slate-200 bg-slate-50 p-5">
        <p className="text-[14px] text-slate-700">{KIND[k][0]} files can't be shown inside the page by themselves. Download it to open it in {KIND[k][0]}, or preview it here with Microsoft's free Office viewer.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={bP} onClick={() => download(f.path!, f.file_name || 'file').catch((e) => setErr(e.message))}><Download className="w-4 h-4" /> Download</button>
          <button type="button" className={bG} onClick={openOffice}><Eye className="w-4 h-4" /> Preview with Microsoft's viewer</button>
        </div>
        <p className="mt-2 text-[12px] text-slate-500">The preview gives Microsoft a link to this file that stops working after an hour. Very large files may not preview.</p>
      </div>
    );
  return (
    <div className="border border-slate-200 bg-slate-50 p-5">
      <p className="text-[14px] text-slate-700">This kind of file can't be previewed. Download it to open it.</p>
      <button type="button" className={`${bP} mt-3`} onClick={() => download(f.path!, f.file_name || 'file').catch((e) => setErr(e.message))}><Download className="w-4 h-4" /> Download</button>
    </div>
  );
};

// ---------------- one file ----------------
const FileDrawer: React.FC<Ctx & { file: FileItem; onClose: () => void }> = ({ data, me, isOwner, reload, file, onClose }) => {
  const f = data.files.find((x) => x.id === file.id) || file;
  const [versions, setVersions] = useState<FileVersion[]>([]);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [edit, setEdit] = useState(false);
  const [meta, setMeta] = useState({ title: f.title, notes: f.notes, area: f.area, pinned: f.pinned, url: f.url || '' });
  const picker = useRef<HTMLInputElement>(null);
  const other = lockedByOther(f, me);
  const mine = lockedByMe(f, me);

  useEffect(() => {
    if (f.kind !== 'upload') return;
    supabase!.from('ops_file_versions').select('*').eq('file_id', f.id).order('version', { ascending: false }).then(({ data: v }) => setVersions((v as FileVersion[]) || []));
  }, [f.id, f.kind, f.version]);

  const run = async (what: string, fn: () => Promise<void>) => {
    setBusy(what);
    setErr('');
    try {
      await fn();
      reload();
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy('');
  };
  const lock = (on: boolean) =>
    run(on ? 'lock' : 'unlock', async () => {
      const { error } = await supabase!.rpc('ops_file_lock', { p_file: f.id, p_lock: on });
      if (error) throw new Error(error.message.startsWith('locked') ? `${memberName(data.team, (error as { hint?: string }).hint)} is editing this file.` : error.message);
      if (on && f.path) await download(f.path, f.file_name || 'file');
    });
  const upload = (file: File) => {
    const big = tooBig(file);
    if (big) return setErr(big);
    run('upload', async () => {
      await putVersion(f.id, file, note.trim());
      setNote('');
    });
  };
  const saveMeta = (e: React.FormEvent) => {
    e.preventDefault();
    if (meta.title.trim().length < 2) return setErr('Give the file a name.');
    if (f.kind === 'link' && !/^https:\/\/\S+$/.test(meta.url.trim())) return setErr('The link must start with https://');
    run('meta', async () => {
      const row: Record<string, unknown> = { title: meta.title.trim(), notes: meta.notes, area: meta.area, pinned: meta.pinned };
      if (f.kind === 'link') row.url = meta.url.trim();
      const { error } = await supabase!.from('ops_files').update(row).eq('id', f.id);
      if (error) throw new Error(error.message);
      setEdit(false);
    });
  };
  const remove = () => {
    if (!window.confirm(`Delete "${f.title}"${f.kind === 'upload' ? ' and all its versions' : ''}? This cannot be undone.`)) return;
    run('delete', async () => {
      if (f.kind === 'upload') {
        const paths = Array.from(new Set([...versions.map((v) => v.path), ...(f.path ? [f.path] : [])]));
        if (paths.length) await supabase!.storage.from(BUCKET).remove(paths);
      }
      const { error } = await supabase!.from('ops_files').delete().eq('id', f.id);
      if (error) throw new Error(error.message);
      onClose();
    });
  };
  const canDelete = f.created_by === me || isOwner;

  return (
    <Drawer title={f.title} onClose={onClose} wide>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <FileBadge f={f} size={44} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-[15px] text-[#0B1220] truncate">{f.title}</p>
          <p className="text-[12.5px] text-slate-500">
            {KIND[kindOf(f)][0]}
            {f.kind === 'upload' && ` · ${f.file_name} · ${fmtSize(f.size)} · version ${f.version}`}
            {` · ${AREAS[f.area]} · updated by ${memberName(data.team, f.updated_by)} ${ago(f.updated_at)}`}
          </p>
        </div>
        {f.kind === 'upload' && f.path && (
          <button type="button" className={bG} onClick={() => run('dl', () => download(f.path!, f.file_name || 'file'))}><Download className="w-4 h-4" /> Download</button>
        )}
      </div>

      {f.kind === 'upload' && (
        <div className={`mb-4 border p-3 text-[13.5px] ${other ? 'border-amber-300 bg-amber-50 text-amber-900' : mine ? 'border-sky-300 bg-sky-50 text-sky-900' : 'border-slate-200 bg-white text-slate-700'}`}>
          {other ? (
            <p className="flex items-center gap-2"><Lock className="w-4 h-4 shrink-0" /><span><strong>{memberName(data.team, f.locked_by)}</strong> is editing this file (since {ago(f.locked_at!)}). Wait for their new version before you change it.</span></p>
          ) : mine ? (
            <p className="flex items-center gap-2"><Lock className="w-4 h-4 shrink-0" />You are editing this file. When you are done, upload your new version below; that also lets others edit again.</p>
          ) : (
            <p>To change this file: click <strong>I'm editing this</strong>. That downloads it and tells the others you are working on it, so two people don't edit at once.</p>
          )}
          <div className="mt-2.5 flex flex-wrap gap-2">
            {!other && !mine && <button type="button" className={bP} disabled={!!busy} onClick={() => lock(true)}>{busy === 'lock' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />} I'm editing this</button>}
            {mine && <button type="button" className={bG} disabled={!!busy} onClick={() => lock(false)}><Unlock className="w-4 h-4" /> I'm not editing any more</button>}
            {other && isOwner && <button type="button" className={bG} disabled={!!busy} onClick={() => lock(false)}><Unlock className="w-4 h-4" /> Unlock (owner)</button>}
          </div>
        </div>
      )}

      <Preview f={f} />

      {f.kind === 'upload' && (!other || isOwner) && (
        <section className="mt-5 border border-slate-200 p-4">
          <h3 className="text-[13.5px] font-bold text-[#0B1220] mb-2">Upload a new version</h3>
          <div className="flex flex-wrap gap-2 items-end">
            <div className="flex-1 min-w-[200px]">
              <label className={lbl} htmlFor="fv-note">What changed (optional)</label>
              <input id="fv-note" className={field} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="e.g. Updated the Q1 totals" />
            </div>
            <input ref={picker} type="file" className="hidden" aria-label="Choose the new version" onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ''; if (x) upload(x); }} />
            <button type="button" className={bP} disabled={!!busy} onClick={() => picker.current?.click()}>
              {busy === 'upload' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />} Choose file and upload
            </button>
          </div>
          {other && isOwner && <p className="mt-2 text-[12px] text-amber-700">Someone is editing this file; as the owner you can still upload, but their changes may then need merging.</p>}
        </section>
      )}
      {err && <p role="alert" className="mt-3 text-[13px] text-rose-600">{err}</p>}

      {f.kind === 'upload' && versions.length > 0 && (
        <section className="mt-5">
          <h3 className="text-[13.5px] font-bold text-[#0B1220] mb-2">Versions ({versions.length})</h3>
          <ul className="border border-slate-200 divide-y divide-slate-100">
            {versions.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center gap-2.5 px-3 py-2 text-[13px]">
                <Avatar team={data.team} id={v.uploaded_by} size={22} />
                <span className="font-semibold">v{v.version}</span>
                {v.version === f.version && <span className="px-1.5 py-0.5 text-[11px] font-bold bg-emerald-100 text-emerald-800">Current</span>}
                <span className="flex-1 min-w-[160px] text-slate-600">
                  {memberName(data.team, v.uploaded_by)} · {new Date(v.uploaded_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · {fmtSize(v.size)}
                  {v.note && <span className="block text-slate-500">{v.note}</span>}
                </span>
                <button type="button" className="text-[12.5px] font-semibold text-accent-ink hover:underline" onClick={() => run('dl', () => download(v.path, v.file_name))}>Download</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-5 border-t border-slate-200 pt-4">
        {edit ? (
          <form onSubmit={saveMeta} className="space-y-3">
            <div>
              <label className={lbl} htmlFor="fm-title">Name</label>
              <input id="fm-title" className={field} value={meta.title} onChange={(e) => setMeta({ ...meta, title: e.target.value })} maxLength={200} />
            </div>
            {f.kind === 'link' && (
              <div>
                <label className={lbl} htmlFor="fm-url">Link</label>
                <input id="fm-url" className={field} value={meta.url} onChange={(e) => setMeta({ ...meta, url: e.target.value })} />
              </div>
            )}
            <div>
              <label className={lbl} htmlFor="fm-notes">Notes</label>
              <textarea id="fm-notes" rows={3} className={field} value={meta.notes} onChange={(e) => setMeta({ ...meta, notes: e.target.value })} maxLength={4000} />
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <select className={fieldAuto} value={meta.area} onChange={(e) => setMeta({ ...meta, area: e.target.value as OpsArea })} aria-label="Area">
                {(Object.keys(AREAS) as OpsArea[]).map((a) => <option key={a} value={a}>{AREAS[a]}</option>)}
              </select>
              <label className="flex items-center gap-2 text-[13.5px]"><input type="checkbox" checked={meta.pinned} onChange={(e) => setMeta({ ...meta, pinned: e.target.checked })} className="accent-[var(--accent-ink)]" /> Pin to the top</label>
            </div>
            <div className="flex gap-2">
              <button type="submit" className={bP} disabled={!!busy}>Save</button>
              <button type="button" className={bG} onClick={() => setEdit(false)}>Cancel</button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap items-start gap-2">
            <p className="flex-1 min-w-[200px] text-[13.5px] text-slate-700 whitespace-pre-line">{f.notes || <span className="text-slate-400">No notes.</span>}</p>
            <button type="button" className={bG} onClick={() => { setMeta({ title: f.title, notes: f.notes, area: f.area, pinned: f.pinned, url: f.url || '' }); setEdit(true); }}>Edit details</button>
            {canDelete && <button type="button" className={`${bG} text-rose-600`} disabled={!!busy} onClick={remove}><Trash2 className="w-4 h-4" /> Delete</button>}
          </div>
        )}
        <p className="mt-2 text-[12px] text-slate-500">Added by {memberName(data.team, f.created_by)} on {new Date(f.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
      </section>

      <Comments data={data} refType="file" refId={f.id} me={me} isOwner={isOwner} onChanged={reload} />
    </Drawer>
  );
};

// ---------------- adding a Google Drive link ----------------
const LinkDrawer: React.FC<Ctx & { onClose: () => void; onDone: (id: string) => void }> = ({ reload, onClose, onDone }) => {
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [area, setArea] = useState<OpsArea>('general');
  const [err, setErr] = useState('');
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^https:\/\/\S+$/.test(url.trim())) return setErr('Paste the full link, starting with https://');
    if (title.trim().length < 2) return setErr('Give it a name, e.g. "Q1 budget".');
    const { data, error } = await supabase!.from('ops_files').insert({ kind: 'link', url: url.trim(), title: title.trim(), area }).select('id').single();
    if (error || !data) return setErr(error?.message || 'Could not add the link.');
    reload();
    onDone((data as { id: string }).id);
  };
  return (
    <Drawer title="Add a Google Drive link" onClose={onClose}>
      <form onSubmit={save} className="space-y-3.5">
        <p className="text-[13.5px] text-slate-600">
          Use this for files you want to <strong>edit live together</strong>. Put the file in Google Drive (Google Docs, Sheets or Slides open Word, Excel and PowerPoint files), share it with the other admins, then paste its link here.
        </p>
        <div>
          <label className={lbl} htmlFor="ln-url">Link</label>
          <input id="ln-url" autoFocus className={field} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://docs.google.com/…" />
        </div>
        <div>
          <label className={lbl} htmlFor="ln-title">Name</label>
          <input id="ln-title" className={field} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="e.g. Q1 budget" />
        </div>
        <div>
          <label className={lbl} htmlFor="ln-area">Area</label>
          <select id="ln-area" className={fieldAuto} value={area} onChange={(e) => setArea(e.target.value as OpsArea)}>
            {(Object.keys(AREAS) as OpsArea[]).map((a) => <option key={a} value={a}>{AREAS[a]}</option>)}
          </select>
        </div>
        {err && <p role="alert" className="text-[13px] text-rose-600">{err}</p>}
        <button type="submit" className={bP}>Add link</button>
      </form>
    </Drawer>
  );
};

// ---------------- the list ----------------
export const Files: React.FC<Ctx & { openId?: string | null }> = (ctx) => {
  const { data, me, reload } = ctx;
  const [q, setQ] = useState('');
  const [area, setArea] = useState<OpsArea | ''>('');
  const [open, setOpen] = useState<string | null>(ctx.openId || null);
  useEffect(() => {
    if (ctx.openId) setOpen(ctx.openId);
  }, [ctx.openId]);
  const [link, setLink] = useState(false);
  const [uploading, setUploading] = useState<string[]>([]);
  const [err, setErr] = useState('');
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  const add = async (list: FileList | File[]) => {
    setErr('');
    const files = Array.from(list);
    const big = files.map(tooBig).filter(Boolean);
    if (big.length) setErr(big.join(' '));
    const ok = files.filter((f) => !tooBig(f));
    setUploading((u) => [...u, ...ok.map((f) => f.name)]);
    let last = '';
    for (const f of ok) {
      try {
        last = await uploadNew(f, area || 'general');
      } catch (e) {
        setErr((x) => `${x ? `${x} ` : ''}"${f.name}": ${(e as Error).message}`);
      }
      setUploading((u) => u.filter((n) => n !== f.name));
      reload();
    }
    if (ok.length === 1 && last) setOpen(last);
  };

  const list = data.files.filter((f) => (!area || f.area === area) && (!q || `${f.title} ${f.file_name || ''} ${f.notes}`.toLowerCase().includes(q.toLowerCase())));
  const openFile = data.files.find((f) => f.id === open) || null;

  return (
    <div
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } }}
      onDragLeave={(e) => { if (e.currentTarget === e.target) setOver(false); }}
      onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); setOver(false); add(e.dataTransfer.files); } }}
      className={`relative ${over ? 'outline-2 outline-dashed outline-accent outline-offset-4' : ''}`}
    >
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} className={`${field} pl-8`} placeholder="Search files" aria-label="Search files" />
        </div>
        <select value={area} onChange={(e) => setArea(e.target.value as OpsArea | '')} className={fieldAuto} aria-label="Area">
          <option value="">All areas</option>
          {(Object.keys(AREAS) as OpsArea[]).map((a) => <option key={a} value={a}>{AREAS[a]}</option>)}
        </select>
        <div className="ml-auto flex flex-wrap gap-2">
          <button type="button" className={bG} onClick={() => setLink(true)}><Plus className="w-4 h-4" /> Add Google Drive link</button>
          <input ref={picker} type="file" multiple className="hidden" aria-label="Choose files to upload" onChange={(e) => { const fl = e.target.files; if (fl?.length) add(Array.from(fl)); e.target.value = ''; }} />
          <button type="button" className={bP} onClick={() => picker.current?.click()}><Upload className="w-4 h-4" /> Upload files</button>
        </div>
      </div>
      <p className="mb-3 text-[12.5px] text-slate-500">PDF, Word, PowerPoint, Excel, pictures and more, up to 50 MB each. You can also drag files onto this page. Only admins can see these files.</p>
      {err && <p role="alert" className="mb-3 text-[13px] text-rose-600">{err}</p>}
      {uploading.length > 0 && (
        <ul className="mb-3 space-y-1" aria-live="polite">
          {uploading.map((n, i) => <li key={n + i} className="flex items-center gap-2 text-[13px] text-slate-600"><Loader2 className="w-4 h-4 animate-spin text-accent-ink" /> Uploading {n}…</li>)}
        </ul>
      )}

      {list.length === 0 && uploading.length === 0 ? (
        <div className="border-2 border-dashed border-slate-300 py-14 text-center">
          <Upload className="w-7 h-7 text-slate-400 mx-auto" aria-hidden="true" />
          <p className="mt-2 text-[14px] text-slate-600">{data.files.length ? 'No files match.' : 'No files yet. Upload one, or drop files here.'}</p>
        </div>
      ) : (
        <ul className="bg-white border border-slate-200 divide-y divide-slate-100">
          {list.map((f) => {
            const n = data.comments.filter((c) => c.ref_type === 'file' && c.ref_id === f.id).length;
            const lk = lockedByOther(f, me) || lockedByMe(f, me);
            return (
              <li key={f.id}>
                <button type="button" onClick={() => setOpen(f.id)} className="w-full text-left flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
                  <FileBadge f={f} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-[14px] font-semibold text-[#0B1220]">
                      {f.pinned && <Pin className="w-3.5 h-3.5 text-accent-ink shrink-0" aria-label="Pinned" />}
                      <span className="truncate">{f.title}</span>
                    </span>
                    <span className="block text-[12px] text-slate-500 truncate">
                      {KIND[kindOf(f)][0]}
                      {f.kind === 'upload' ? ` · ${fmtSize(f.size)} · v${f.version}` : ''}
                      {f.area !== 'general' ? ` · ${AREAS[f.area]}` : ''} · {memberName(data.team, f.updated_by)} {ago(f.updated_at)}
                      {n > 0 ? ` · 💬 ${n}` : ''}
                    </span>
                  </span>
                  {lk && (
                    <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 text-[11.5px] font-semibold bg-amber-50 text-amber-800 shrink-0">
                      <Lock className="w-3.5 h-3.5" /> {f.locked_by === me ? 'You are editing' : `${memberName(data.team, f.locked_by).split(' ')[0]} is editing`}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {openFile && <FileDrawer {...ctx} file={openFile} onClose={() => setOpen(null)} />}
      {link && <LinkDrawer {...ctx} onClose={() => setLink(false)} onDone={(id) => { setLink(false); setOpen(id); }} />}
    </div>
  );
};
