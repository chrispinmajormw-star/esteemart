import React, { useRef, useState } from 'react';
import { Upload, X, Loader2, Plus, ImageIcon } from 'lucide-react';
import { supabase, MEDIA_BUCKET } from '../lib/supabase';

// ---------------------------------------------------------------------
// Small shared form pieces for the dashboard
// ---------------------------------------------------------------------
export const inputCls =
  'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-[#0B1220] placeholder:text-slate-400 transition-all focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-sky-100';

export const btnPrimary =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E88E5] text-white text-sm font-semibold shadow-sm hover:bg-[#1873C9] active:scale-[0.99] transition-all disabled:opacity-60 cursor-pointer';
export const btnGhost =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:border-[#1E88E5] hover:text-[#1E88E5] hover:bg-sky-50/40 transition-all disabled:opacity-60 cursor-pointer';
export const btnDanger =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-white text-rose-600 text-sm font-medium hover:bg-rose-50 transition-all cursor-pointer';

export const Field: React.FC<{ label: string; hint?: string; children: React.ReactNode }> = ({
  label,
  hint,
  children,
}) => (
  <label className="block">
    <span className="block text-xs font-semibold text-slate-700 mb-1">{label}</span>
    {children}
    {hint && <span className="block mt-1 text-[11px] text-slate-400">{hint}</span>}
  </label>
);

// ---------------------------------------------------------------------
// Image upload → Supabase Storage (resized in the browser to save data)
// ---------------------------------------------------------------------
const MAX_SIDE = 1920;

export async function resizeImage(file: File, jpeg: boolean): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.type === 'image/svg+xml') {
    return file;
  }
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const ctx = canvas.getContext('2d')!;
  if (jpeg) {
    // JPEG has no transparency: paint white behind the picture
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  const type = jpeg ? 'image/jpeg' : 'image/webp';
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, type, 0.86));
  return blob && (jpeg || blob.size < file.size) ? blob : file;
}

export async function uploadImage(file: File, folder: string): Promise<string> {
  if (!supabase) throw new Error('Supabase is not configured');
  // Facebook only accepts JPEG/PNG reliably, so update pictures are saved as JPEG
  const blob = await resizeImage(file, folder === 'posts');
  const ext =
    blob.type === 'image/webp' ? 'webp' : blob.type === 'image/jpeg' ? 'jpg' : (file.name.split('.').pop() || 'jpg').toLowerCase();
  const base = file.name.replace(/\.[^.]+$/, '').replace(/[^a-z0-9-]+/gi, '-').toLowerCase().slice(0, 40);
  const path = `${folder}/${Date.now()}-${base}.${ext}`;
  const { error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(path, blob, { contentType: blob.type || file.type, upsert: false });
  if (error) throw error;
  return supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
}

export const ImageInput: React.FC<{
  value: string;
  onChange: (url: string) => void;
  folder: string;
}> = ({ value, onChange, folder }) => {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    setErr('');
    try {
      onChange(await uploadImage(file, folder));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = '';
    }
  };

  return (
    <div className="flex items-center gap-4">
      <div className="w-28 h-20 rounded-xl bg-slate-50 border border-dashed border-slate-300 overflow-hidden flex items-center justify-center shrink-0">
        {value ? (
          <img src={value} alt="" className="w-full h-full object-cover" />
        ) : (
          <ImageIcon className="w-6 h-6 text-slate-300" />
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <div className="flex gap-2">
          <button type="button" className={btnGhost} disabled={busy} onClick={() => ref.current?.click()}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            {value ? 'Replace' : 'Upload'}
          </button>
          {value && (
            <button type="button" className={btnDanger} onClick={() => onChange('')}>
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        {err && <span className="text-[11px] text-red-600">{err}</span>}
        <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
      </div>
    </div>
  );
};

export const GalleryInput: React.FC<{
  value: string[];
  onChange: (urls: string[]) => void;
  folder: string;
}> = ({ value, onChange, folder }) => {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const pick = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setErr('');
    try {
      const urls: string[] = [];
      for (const f of Array.from(files)) urls.push(await uploadImage(f, folder));
      onChange([...value, ...urls]);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = '';
    }
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {value.map((url) => (
          <div key={url} className="relative w-24 h-20 rounded-lg overflow-hidden border border-slate-200">
            <img src={url} alt="" className="w-full h-full object-cover" />
            <button
              type="button"
              onClick={() => onChange(value.filter((u) => u !== url))}
              className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
              aria-label="Remove image"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ))}
        <button
          type="button"
          disabled={busy}
          onClick={() => ref.current?.click()}
          className="w-24 h-20 rounded-lg border-2 border-dashed border-slate-300 text-slate-400 flex flex-col items-center justify-center text-[11px] hover:border-[#1E88E5] hover:text-[#1E88E5] cursor-pointer"
        >
          {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />}
          Add images
        </button>
      </div>
      {err && <span className="text-[11px] text-red-600">{err}</span>}
      <input ref={ref} type="file" accept="image/*" multiple hidden onChange={(e) => pick(e.target.files)} />
    </div>
  );
};

/** One item per line ↔ string[] */
export const LinesInput: React.FC<{
  value: string[];
  onChange: (v: string[]) => void;
  rows?: number;
  placeholder?: string;
}> = ({ value, onChange, rows = 4, placeholder }) => {
  const [text, setText] = useState(value.join('\n'));
  return (
    <textarea
      className={inputCls}
      rows={rows}
      value={text}
      placeholder={placeholder}
      onChange={(e) => {
        setText(e.target.value);
        onChange(
          e.target.value
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean)
        );
      }}
    />
  );
};

/** Colour swatches (hex codes) */
export const ColorsInput: React.FC<{ value: string[]; onChange: (v: string[]) => void }> = ({
  value,
  onChange,
}) => (
  <div className="flex flex-wrap items-center gap-2">
    {value.map((hex, i) => (
      <div key={i} className="flex items-center gap-1 pl-1 pr-2 py-1 rounded-full border border-slate-200 bg-white">
        <input
          type="color"
          value={hex}
          onChange={(e) => onChange(value.map((h, j) => (j === i ? e.target.value : h)))}
          className="w-6 h-6 rounded-full border-0 p-0 cursor-pointer bg-transparent"
        />
        <span className="text-[11px] font-mono text-slate-600">{hex}</span>
        <button
          type="button"
          onClick={() => onChange(value.filter((_, j) => j !== i))}
          className="text-slate-400 hover:text-red-600 cursor-pointer"
          aria-label="Remove colour"
        >
          <X className="w-3 h-3" />
        </button>
      </div>
    ))}
    {value.length < 6 && (
      <button type="button" className={btnGhost} onClick={() => onChange([...value, '#1E88E5'])}>
        <Plus className="w-4 h-4" /> Colour
      </button>
    )}
  </div>
);

export const Toggle: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string }> = ({
  checked,
  onChange,
  label,
}) => (
  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative w-10 h-5.5 rounded-full p-0.5 transition-colors ${checked ? 'bg-[#1E88E5]' : 'bg-slate-300'}`}
    >
      <span
        className={`block w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-4.5' : 'translate-x-0'
        }`}
      />
    </button>
    <span className="text-sm text-slate-700">{label}</span>
  </label>
);

export const Notice: React.FC<{ kind: 'ok' | 'error' | 'info'; children: React.ReactNode }> = ({
  kind,
  children,
}) => (
  <div
    className={`px-4 py-2.5 rounded-lg text-sm ${
      kind === 'ok'
        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
        : kind === 'error'
          ? 'bg-red-50 text-red-700 border border-red-200'
          : 'bg-sky-50 text-sky-800 border border-sky-200'
    }`}
  >
    {children}
  </div>
);
