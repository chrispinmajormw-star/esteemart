import React, { useEffect, useState } from 'react';
import { AlertTriangle, Download, ExternalLink, FileText, Info, Lightbulb, Loader2, PenTool, PlayCircle } from 'lucide-react';
import { Block, cleanHtml, fileUrl, fmtSize, safeHttpUrl, youTubeId } from '../../lib/lms';
import { YouTubePlayer } from './YouTubePlayer';

// =====================================================================
// Shows a lesson's content blocks to a student (or an instructor previewing).
// Files and images come from the private bucket through short-lived links.
// =====================================================================

export const Prose: React.FC<{ html: string; className?: string }> = ({ html, className = '' }) => (
  <div className={`lms-prose ${className}`} dangerouslySetInnerHTML={{ __html: cleanHtml(html) }} />
);

const FILE_LABEL: Record<string, string> = {
  pdf: 'PDF document',
  document: 'Word document',
  slides: 'Presentation',
  dataset: 'Dataset',
  software: 'Software / demo file',
  other: 'File',
};

const useSigned = (path?: string) => {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (!path) return;
    let alive = true;
    fileUrl(path)
      .then((u) => alive && setUrl(u))
      .catch((e: Error) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [path]);
  return { url, error };
};

const FileBlock: React.FC<{ b: Extract<Block, { type: 'file' }> }> = ({ b }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState('');
  const isPdf = (b.kind === 'pdf' || /\.pdf$/i.test(b.name || '')) && !!b.path;
  const open = async (download: boolean) => {
    if (!b.path) return;
    setBusy(true);
    setError('');
    try {
      const u = await fileUrl(b.path, download);
      if (download) window.location.href = u;
      else setPreview(u);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  if (!b.path) return null;
  return (
    <div className="border border-[#DCE6F2] bg-white">
      <div className="flex items-center gap-3 p-4">
        <span className="w-11 h-11 bg-accent-soft text-accent-ink flex items-center justify-center shrink-0">
          <FileText className="w-5 h-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-[14.5px] text-[#071C41] truncate">{b.title || b.name}</p>
          <p className="text-[12.5px] text-slate-500">
            {FILE_LABEL[b.kind || 'other']}
            {b.size ? ` · ${fmtSize(b.size)}` : ''}
          </p>
        </div>
        {isPdf && !preview && (
          <button type="button" onClick={() => open(false)} disabled={busy} className="px-3 py-2 text-[13px] font-semibold text-accent-ink hover:bg-accent-soft cursor-pointer">
            Read here
          </button>
        )}
        <button
          type="button"
          onClick={() => open(true)}
          disabled={busy}
          className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#071C41] text-white text-[13px] font-semibold hover:bg-[#0B2A5C] cursor-pointer disabled:opacity-60"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          Download
        </button>
      </div>
      {error && <p className="px-4 pb-3 text-[13px] text-rose-600">{error}</p>}
      {preview && <iframe src={preview} title={b.title || b.name} className="w-full h-[70vh] border-t border-[#DCE6F2]" />}
    </div>
  );
};

const ImageBlock: React.FC<{ b: Extract<Block, { type: 'image' }> }> = ({ b }) => {
  const { url, error } = useSigned(b.path);
  if (!b.path) return null;
  return (
    <figure className="m-0">
      {url ? (
        <img src={url} alt={b.alt || b.caption || ''} className="w-full border border-[#DCE6F2] bg-white" loading="lazy" />
      ) : (
        <div className="aspect-video bg-slate-100 flex items-center justify-center text-sm text-slate-500">{error || 'Loading image…'}</div>
      )}
      {b.caption && <figcaption className="mt-2 text-[13px] text-slate-500">{b.caption}</figcaption>}
    </figure>
  );
};

const TONE = {
  info: { icon: Info, cls: 'bg-accent-soft border-[#CFE3F7] text-[#0B3A6B]' },
  tip: { icon: Lightbulb, cls: 'bg-emerald-50 border-emerald-100 text-emerald-900' },
  warning: { icon: AlertTriangle, cls: 'bg-amber-50 border-amber-100 text-amber-900' },
};

interface BlockViewProps {
  blocks: Block[];
  watch?: Record<string, { pos: number; pct: number }>;
  onWatch?: (blockId: string, pos: number, pct: number) => void;
  /** data saver: videos wait for a tap before loading anything from YouTube */
  dataSaver?: boolean;
}

/** with data saver on, nothing is fetched from YouTube until the student asks */
const VideoGate: React.FC<{ title?: string; hasTranscript: boolean; children: React.ReactNode }> = ({ title, hasTranscript, children }) => {
  const [on, setOn] = useState(false);
  if (on) return <>{children}</>;
  return (
    <div className="aspect-video bg-[#071C41] text-white flex flex-col items-center justify-center text-center gap-3 p-6">
      <PlayCircle className="w-12 h-12 text-accent-bright" aria-hidden="true" />
      <p className="font-semibold text-[15px]">{title || 'Video'}</p>
      <p className="text-[13px] text-white/75 max-w-sm">Data saver is on, so this video has not been loaded. Streaming uses mobile data (roughly 5 to 8 MB a minute at low quality).{hasTranscript ? ' You can read the transcript below instead.' : ''}</p>
      <button type="button" onClick={() => setOn(true)} className="mt-1 inline-flex items-center gap-2 px-5 py-2.5 bg-accent text-on-accent text-[14px] font-semibold hover:bg-accent-strong cursor-pointer">
        <PlayCircle className="w-4 h-4" aria-hidden="true" /> Load and play the video
      </button>
    </div>
  );
};

export const BlockView: React.FC<BlockViewProps> = ({ blocks, watch = {}, onWatch, dataSaver }) => (
  <div className="space-y-6">
    {blocks.map((b) => {
      switch (b.type) {
        case 'text':
          return <Prose key={b.id} html={b.html} />;
        case 'video': {
          const id = youTubeId(b.url);
          if (!id) return null;
          return (
            <div key={b.id}>
              {(() => {
                const player = (
                  <YouTubePlayer
                    videoId={id}
                    title={b.title}
                    startAt={watch[b.id]?.pos || 0}
                    watchedPct={watch[b.id]?.pct || 0}
                    onProgress={onWatch ? (pos, pct) => onWatch(b.id, pos, pct) : undefined}
                  />
                );
                return dataSaver ? <VideoGate title={b.title} hasTranscript={!!b.transcript}>{player}</VideoGate> : player;
              })()}
              {b.transcript && (
                <details className="mt-3 border border-[#DCE6F2] bg-white">
                  <summary className="px-4 py-3 text-[14px] font-semibold text-[#071C41] cursor-pointer">Transcript</summary>
                  <div className="px-4 pb-4 text-[14px] leading-relaxed text-slate-700 whitespace-pre-line">{b.transcript}</div>
                </details>
              )}
            </div>
          );
        }
        case 'file':
          return <FileBlock key={b.id} b={b} />;
        case 'image':
          return <ImageBlock key={b.id} b={b} />;
        case 'link': {
          const u = safeHttpUrl(b.url);
          if (!u) return null;
          return (
            <a key={b.id} href={u} target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 p-4 border border-[#DCE6F2] bg-white hover:border-accent transition-colors">
              <ExternalLink className="w-5 h-5 text-accent-ink mt-0.5 shrink-0" />
              <span className="min-w-0">
                <span className="block font-semibold text-[14.5px] text-[#071C41]">{b.title || u}</span>
                {b.description && <span className="block text-[13px] text-slate-600 mt-0.5">{b.description}</span>}
                <span className="block text-[12px] text-slate-400 mt-1 truncate">{new URL(u).hostname}</span>
              </span>
            </a>
          );
        }
        case 'embed': {
          const u = safeHttpUrl(b.url);
          if (!u) return null;
          return (
            <iframe
              key={b.id}
              src={u}
              title={b.title || 'Embedded resource'}
              className="w-full border border-[#DCE6F2] bg-white"
              style={{ height: Math.min(Math.max(b.height || 480, 240), 1200) }}
              sandbox="allow-scripts allow-same-origin allow-popups allow-forms allow-presentation"
              loading="lazy"
              referrerPolicy="no-referrer"
            />
          );
        }
        case 'exercise':
          return (
            <section key={b.id} className="border-2 border-dashed border-[#9CC9F0] bg-[#F7FBFF] p-5">
              <h3 className="flex items-center gap-2 font-display font-semibold text-[16px] text-[#071C41]">
                <PenTool className="w-4.5 h-4.5 text-accent-ink" />
                {b.title || 'Practical exercise'}
              </h3>
              <Prose html={b.html} className="mt-2" />
            </section>
          );
        case 'callout': {
          const t = TONE[b.tone] || TONE.info;
          return (
            <aside key={b.id} className={`flex gap-3 p-4 border ${t.cls}`}>
              <t.icon className="w-5 h-5 shrink-0 mt-0.5" />
              <Prose html={b.html} className="lms-prose-tight" />
            </aside>
          );
        }
        default:
          return null;
      }
    })}
  </div>
);
