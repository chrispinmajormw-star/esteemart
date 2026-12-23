import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  FileText,
  Image as ImageIcon,
  Link2,
  Loader2,
  MonitorPlay,
  PenTool,
  SquareDashedBottomCode,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { Block, BlockType, fmtSize, MAX_FILE_MB, newId, safeHttpUrl, safeName, uploadFile, youTubeId } from '../../lib/lms';
import { RichText } from './RichText';

// =====================================================================
// Lesson content: an ordered list of blocks the instructor can add,
// edit, move and remove. Files go to the private "lms" bucket under
// course/<course>/<item>/… so only students who have unlocked the
// lesson can open them.
// =====================================================================

const ADD: { type: BlockType; label: string; icon: React.ElementType }[] = [
  { type: 'text', label: 'Text', icon: Type },
  { type: 'video', label: 'Video', icon: MonitorPlay },
  { type: 'file', label: 'File', icon: FileText },
  { type: 'image', label: 'Image', icon: ImageIcon },
  { type: 'link', label: 'Link', icon: Link2 },
  { type: 'embed', label: 'Embed', icon: SquareDashedBottomCode },
  { type: 'exercise', label: 'Exercise', icon: PenTool },
  { type: 'callout', label: 'Note box', icon: AlertTriangle },
];

const fresh = (type: BlockType): Block => {
  const id = newId();
  switch (type) {
    case 'text':
      return { id, type, html: '' };
    case 'video':
      return { id, type, url: '', title: '' };
    case 'file':
      return { id, type, kind: 'pdf' };
    case 'image':
      return { id, type };
    case 'link':
      return { id, type, url: '', title: '' };
    case 'embed':
      return { id, type, url: '', title: '', height: 480 };
    case 'exercise':
      return { id, type, title: 'Practical exercise', html: '' };
    case 'callout':
      return { id, type, tone: 'tip', html: '' };
  }
};

const input = 'w-full px-3 py-2 rounded-lg border border-[#D6E4F3] text-[14px] focus:outline-none focus:border-[#0690CF]';
const lbl = 'block text-[12.5px] font-medium text-slate-600 mb-1';

export const Uploader: React.FC<{
  folder: string;
  accept?: string;
  label: string;
  onDone: (f: { path: string; name: string; size: number }) => void;
}> = ({ folder, accept, label, onDone }) => {
  const [pct, setPct] = useState<number | null>(null);
  const [error, setError] = useState('');
  return (
    <div>
      <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-dashed border-[#9CC9F0] text-[13.5px] font-semibold text-[#0690CF] cursor-pointer hover:bg-[#F7FBFF]">
        {pct !== null ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
        {pct !== null ? `Uploading ${pct}%` : label}
        <input
          type="file"
          accept={accept}
          className="sr-only"
          disabled={pct !== null}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            setError('');
            setPct(0);
            try {
              onDone(await uploadFile(`${folder}/${Date.now()}-${safeName(f.name)}`, f, setPct));
            } catch (err) {
              setError((err as Error).message);
            } finally {
              setPct(null);
            }
          }}
        />
      </label>
      <span className="ml-2 text-[12px] text-slate-500">Up to {MAX_FILE_MB} MB</span>
      {pct !== null && (
        <div className="mt-2 h-1.5 w-60 rounded-full bg-slate-100 overflow-hidden">
          <div className="h-full bg-[#0690CF]" style={{ width: `${pct}%` }} />
        </div>
      )}
      {error && <p className="mt-1 text-[13px] text-rose-600">{error}</p>}
    </div>
  );
};

const BlockFields: React.FC<{ b: Block; folder: string; set: (b: Block) => void }> = ({ b, folder, set }) => {
  switch (b.type) {
    case 'text':
      return <RichText value={b.html} onChange={(html) => set({ ...b, html })} placeholder="Teaching notes, explanations, worked examples…" />;
    case 'video': {
      const ok = !!youTubeId(b.url);
      return (
        <div className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <label>
              <span className={lbl}>YouTube link (unlisted is best)</span>
              <input className={input} value={b.url} onChange={(e) => set({ ...b, url: e.target.value })} placeholder="https://youtu.be/…" />
            </label>
            <label>
              <span className={lbl}>Video title</span>
              <input className={input} value={b.title || ''} onChange={(e) => set({ ...b, title: e.target.value })} />
            </label>
          </div>
          {b.url && !ok && <p className="text-[13px] text-rose-600">That is not a YouTube video link.</p>}
          {ok && (
            <div className="aspect-video max-w-md rounded-xl overflow-hidden bg-black">
              <iframe className="w-full h-full" src={`https://www.youtube-nocookie.com/embed/${youTubeId(b.url)}`} title="Preview" allowFullScreen />
            </div>
          )}
          <label className="block">
            <span className={lbl}>Transcript (optional, helps students on slow internet)</span>
            <textarea className={input} rows={3} value={b.transcript || ''} onChange={(e) => set({ ...b, transcript: e.target.value })} />
          </label>
          <p className="text-[12.5px] text-slate-500">Turn on captions in YouTube Studio for this video so students can use them in the player.</p>
        </div>
      );
    }
    case 'file':
      return (
        <div className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <label>
              <span className={lbl}>Title students see</span>
              <input className={input} value={b.title || ''} onChange={(e) => set({ ...b, title: e.target.value })} placeholder={b.name || 'e.g. Lesson notes'} />
            </label>
            <label>
              <span className={lbl}>Type</span>
              <select className={input} value={b.kind || 'other'} onChange={(e) => set({ ...b, kind: e.target.value as 'pdf' })}>
                <option value="pdf">PDF document</option>
                <option value="document">Word document</option>
                <option value="slides">PowerPoint presentation</option>
                <option value="dataset">Dataset</option>
                <option value="software">Software / demo file</option>
                <option value="other">Other file</option>
              </select>
            </label>
          </div>
          {b.path ? (
            <p className="text-[13.5px] text-[#071C41]">
              {b.name} <span className="text-slate-500">· {fmtSize(b.size)}</span>{' '}
              <button type="button" onClick={() => set({ ...b, path: undefined, name: undefined, size: undefined })} className="ml-2 text-rose-600 cursor-pointer">
                Replace
              </button>
            </p>
          ) : (
            <Uploader folder={folder} label="Upload file" onDone={(f) => set({ ...b, ...f, title: b.title || f.name.replace(/\.[^.]+$/, '') })} />
          )}
        </div>
      );
    case 'image':
      return (
        <div className="space-y-3">
          {b.path ? (
            <p className="text-[13.5px] text-[#071C41]">
              {b.name} <span className="text-slate-500">· {fmtSize(b.size)}</span>
              <button type="button" onClick={() => set({ ...b, path: undefined, name: undefined, size: undefined })} className="ml-2 text-rose-600 cursor-pointer">
                Replace
              </button>
            </p>
          ) : (
            <Uploader folder={folder} accept="image/*" label="Upload image or diagram" onDone={(f) => set({ ...b, ...f })} />
          )}
          <div className="grid sm:grid-cols-2 gap-3">
            <label>
              <span className={lbl}>Caption</span>
              <input className={input} value={b.caption || ''} onChange={(e) => set({ ...b, caption: e.target.value })} />
            </label>
            <label>
              <span className={lbl}>Description for screen readers</span>
              <input className={input} value={b.alt || ''} onChange={(e) => set({ ...b, alt: e.target.value })} />
            </label>
          </div>
        </div>
      );
    case 'link':
      return (
        <div className="grid sm:grid-cols-2 gap-3">
          <label>
            <span className={lbl}>Address</span>
            <input className={input} value={b.url} onChange={(e) => set({ ...b, url: e.target.value })} placeholder="https://" />
          </label>
          <label>
            <span className={lbl}>Title</span>
            <input className={input} value={b.title || ''} onChange={(e) => set({ ...b, title: e.target.value })} />
          </label>
          <label className="sm:col-span-2">
            <span className={lbl}>Why students should open it</span>
            <input className={input} value={b.description || ''} onChange={(e) => set({ ...b, description: e.target.value })} />
          </label>
          {b.url && !safeHttpUrl(b.url) && <p className="text-[13px] text-rose-600 sm:col-span-2">Links must start with https://</p>}
        </div>
      );
    case 'embed':
      return (
        <div className="grid sm:grid-cols-[1fr_1fr_8rem] gap-3">
          <label>
            <span className={lbl}>Embed address (https)</span>
            <input className={input} value={b.url} onChange={(e) => set({ ...b, url: e.target.value })} placeholder="https://…/embed" />
          </label>
          <label>
            <span className={lbl}>Title</span>
            <input className={input} value={b.title || ''} onChange={(e) => set({ ...b, title: e.target.value })} />
          </label>
          <label>
            <span className={lbl}>Height (px)</span>
            <input type="number" min={240} max={1200} className={input} value={b.height || 480} onChange={(e) => set({ ...b, height: Number(e.target.value) })} />
          </label>
          <p className="text-[12.5px] text-slate-500 sm:col-span-3">For Google Slides, ArcGIS StoryMaps, Forms and similar: use the site's "embed" link.</p>
        </div>
      );
    case 'exercise':
      return (
        <div className="space-y-3">
          <label className="block">
            <span className={lbl}>Exercise title</span>
            <input className={input} value={b.title || ''} onChange={(e) => set({ ...b, title: e.target.value })} />
          </label>
          <RichText value={b.html} onChange={(html) => set({ ...b, html })} placeholder="Steps the student should follow, and what they should produce" compact />
        </div>
      );
    case 'callout':
      return (
        <div className="space-y-3">
          <div className="flex gap-2">
            {(['info', 'tip', 'warning'] as const).map((t) => (
              <button key={t} type="button" onClick={() => set({ ...b, tone: t })} className={`px-3 py-1.5 rounded-lg text-[13px] font-medium cursor-pointer ${b.tone === t ? 'bg-[#071C41] text-white' : 'bg-[#F2F6FB] text-slate-700'}`}>
                {t === 'info' ? 'Information' : t === 'tip' ? 'Tip' : 'Warning'}
              </button>
            ))}
          </div>
          <RichText value={b.html} onChange={(html) => set({ ...b, html })} placeholder="A short note for students" compact />
        </div>
      );
  }
};

interface Props {
  blocks: Block[];
  onChange: (blocks: Block[]) => void;
  /** storage folder for uploads: course/<course>/<item> */
  folder: string;
  allow?: BlockType[];
}

export const BlocksEditor: React.FC<Props> = ({ blocks, onChange, folder, allow }) => {
  const types = ADD.filter((a) => !allow || allow.includes(a.type));
  const move = (i: number, d: number) => {
    const n = [...blocks];
    const [x] = n.splice(i, 1);
    n.splice(i + d, 0, x!);
    onChange(n);
  };
  return (
    <div className="space-y-3">
      {blocks.map((b, i) => {
        const meta = ADD.find((a) => a.type === b.type)!;
        return (
          <section key={b.id} className="rounded-2xl border border-[#DCE6F2] bg-[#FBFDFF]">
            <header className="flex items-center gap-2 px-3.5 py-2 border-b border-[#E6EEF7]">
              <meta.icon className="w-4 h-4 text-[#0690CF]" />
              <span className="text-[13px] font-semibold text-[#071C41]">{meta.label}</span>
              <span className="flex-1" />
              <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up" className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer">
                <ArrowUp className="w-4 h-4" />
              </button>
              <button type="button" disabled={i === blocks.length - 1} onClick={() => move(i, 1)} aria-label="Move down" className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer">
                <ArrowDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => window.confirm('Remove this block?') && onChange(blocks.filter((x) => x.id !== b.id))}
                aria-label="Remove block"
                className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </header>
            <div className="p-3.5">
              <BlockFields b={b} folder={folder} set={(nb) => onChange(blocks.map((x) => (x.id === b.id ? nb : x)))} />
            </div>
          </section>
        );
      })}
      <div className="flex flex-wrap gap-2 pt-1">
        {types.map((a) => (
          <button
            key={a.type}
            type="button"
            onClick={() => onChange([...blocks, fresh(a.type)])}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DCE6F2] bg-white text-[13px] font-medium text-[#071C41] hover:border-[#0690CF] cursor-pointer"
          >
            <a.icon className="w-4 h-4 text-[#0690CF]" />+ {a.label}
          </button>
        ))}
      </div>
    </div>
  );
};
