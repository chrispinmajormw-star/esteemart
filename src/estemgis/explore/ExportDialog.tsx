import React, { useEffect, useRef, useState } from 'react';
import { Download, Loader2, RefreshCw, X } from 'lucide-react';
import type { MapEngine } from './engine';
import { MAX_MEGAPIXELS, PAPERS, pagePixels, renderLayout, saveLayout, type LayoutOptions, type Paper } from './layout';
import { btn, btnPrimary, input, label, Msg } from './ui';

// =====================================================================
// "Export map" dialog: a finished map sheet with title, legend, north
// arrow, scale, grid, locator maps and coordinate system, as PNG, JPEG
// or PDF, at a chosen paper size, orientation and resolution.
// =====================================================================

const SCALES = [0, 2500, 5000, 8000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000, 2000000, 3000000];
const DPIS = [96, 150, 200, 300];
const LS = 'estemgis.export-options';

export const ExportDialog: React.FC<{ engine: MapEngine; author: string; defaultTitle: string; onClose: () => void }> = ({ engine, author, defaultTitle, onClose }) => {
  const [o, setO] = useState<LayoutOptions>(() => {
    let saved: Partial<LayoutOptions> = {};
    try {
      saved = JSON.parse(localStorage.getItem(LS) || '{}');
    } catch {
      /* no saved choices */
    }
    return {
      title: defaultTitle,
      subtitle: '',
      author,
      paper: 'A4',
      orientation: 'landscape',
      dpi: 150,
      format: 'pdf',
      projection: 'utm36s',
      scale: 0,
      legend: true,
      north: true,
      scaleBar: true,
      grid: true,
      locator: true,
      about: true,
      ...saved,
    };
  });
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState<'' | 'preview' | 'export'>('');
  const [status, setStatus] = useState('');
  const [err, setErr] = useState('');
  const [notes, setNotes] = useState<string[]>([]);
  const [done, setDone] = useState('');
  const dialog = useRef<HTMLDivElement>(null);

  const set = <K extends keyof LayoutOptions>(k: K, v: LayoutOptions[K]) => setO((x) => ({ ...x, [k]: v }));
  const [pxW, pxH] = pagePixels(o);
  const mp = (pxW * pxH) / 1e6;

  const remember = (x: LayoutOptions) => {
    try {
      const { title, subtitle, author: a, ...rest } = x;
      void title;
      void subtitle;
      void a;
      localStorage.setItem(LS, JSON.stringify(rest));
    } catch {
      /* storage not available */
    }
  };

  const makePreview = async () => {
    setBusy('preview');
    setErr('');
    setDone('');
    try {
      const r = await renderLayout(engine, { ...o, dpi: 60 }, setStatus);
      setPreview(r.canvas.toDataURL('image/jpeg', 0.85));
      setNotes(r.notes);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy('');
      setStatus('');
    }
  };

  const doExport = async () => {
    setBusy('export');
    setErr('');
    setDone('');
    remember(o);
    try {
      const r = await renderLayout(engine, o, setStatus);
      setStatus('Saving the file…');
      await saveLayout(r, o);
      setPreview(r.canvas.toDataURL('image/jpeg', 0.6));
      setNotes(r.notes);
      setDone(`Saved: ${o.paper} ${o.orientation}, ${o.dpi} dpi, ${o.format.toUpperCase()}, scale 1:${r.scaleDenominator.toLocaleString('en-US')}.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy('');
      setStatus('');
    }
  };

  useEffect(() => {
    makePreview();
    dialog.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const check = (k: 'legend' | 'north' | 'scaleBar' | 'grid' | 'locator' | 'about', l: string) => (
    <label className="flex items-center gap-2 text-[13px]">
      <input type="checkbox" checked={o[k]} onChange={(e) => set(k, e.target.checked)} className="w-4 h-4 accent-[#0690CF]" />
      {l}
    </label>
  );

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-2 sm:p-4">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-[#040E24]/60 cursor-default" onClick={() => !busy && onClose()} />
      <div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="exp-h" className="relative bg-white w-full max-w-5xl max-h-[96vh] flex flex-col shadow-2xl outline-none">
        <div className="flex items-center justify-between px-5 h-12 bg-[#071C41] text-white shrink-0">
          <h2 id="exp-h" className="font-display font-bold text-[16px]">Export map</h2>
          <button type="button" onClick={onClose} disabled={!!busy} className="p-1.5 hover:bg-white/10" aria-label="Close export">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto grid md:grid-cols-[320px_1fr] min-h-0">
          <div className="p-5 space-y-4 border-r border-[#E3EBF5]">
            <div>
              <label className={label} htmlFor="ex-title">Map title</label>
              <input id="ex-title" className={input} value={o.title} onChange={(e) => set('title', e.target.value)} maxLength={80} />
            </div>
            <div>
              <label className={label} htmlFor="ex-sub">Subtitle (optional)</label>
              <input id="ex-sub" className={input} value={o.subtitle} onChange={(e) => set('subtitle', e.target.value)} maxLength={120} placeholder="e.g. Land use, 2026" />
            </div>
            <div>
              <label className={label} htmlFor="ex-author">Author</label>
              <input id="ex-author" className={input} value={o.author} onChange={(e) => set('author', e.target.value)} maxLength={80} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={label} htmlFor="ex-fmt">Format</label>
                <select id="ex-fmt" className={input} value={o.format} onChange={(e) => set('format', e.target.value as LayoutOptions['format'])}>
                  <option value="pdf">PDF</option>
                  <option value="png">PNG image</option>
                  <option value="jpeg">JPEG image</option>
                </select>
              </div>
              <div>
                <label className={label} htmlFor="ex-paper">Paper size</label>
                <select id="ex-paper" className={input} value={o.paper} onChange={(e) => set('paper', e.target.value as Paper)}>
                  {(Object.keys(PAPERS) as Paper[]).map((p) => (
                    <option key={p} value={p}>{p} ({PAPERS[p][0]}×{PAPERS[p][1]} mm)</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={label} htmlFor="ex-or">Orientation</label>
                <select id="ex-or" className={input} value={o.orientation} onChange={(e) => set('orientation', e.target.value as LayoutOptions['orientation'])}>
                  <option value="landscape">Landscape</option>
                  <option value="portrait">Portrait</option>
                </select>
              </div>
              <div>
                <label className={label} htmlFor="ex-dpi">Resolution</label>
                <select id="ex-dpi" className={input} value={o.dpi} onChange={(e) => set('dpi', +e.target.value)}>
                  {DPIS.map((d) => (
                    <option key={d} value={d}>{d} dpi{d === 96 ? ' (screen)' : d === 300 ? ' (print)' : ''}</option>
                  ))}
                </select>
              </div>
            </div>
            <p className={`text-[12px] ${mp > MAX_MEGAPIXELS ? 'text-[#B42318] font-semibold' : 'text-[#5A6B85]'}`}>
              {pxW.toLocaleString()} × {pxH.toLocaleString()} pixels ({mp.toFixed(1)} MP){mp > MAX_MEGAPIXELS ? ': too large, choose a lower resolution' : ''}
            </p>
            <div>
              <label className={label} htmlFor="ex-proj">Coordinate system</label>
              <select id="ex-proj" className={input} value={o.projection} onChange={(e) => set('projection', e.target.value as LayoutOptions['projection'])}>
                <option value="utm36s">WGS 1984 UTM Zone 36S (EPSG:32736)</option>
                <option value="webmercator">Web Mercator, degree grid (EPSG:3857)</option>
              </select>
              <p className="mt-1 text-[11.5px] text-[#5A6B85]">UTM 36S is the usual projected system for Malawi. The map is drawn in it, with a grid in metres.</p>
            </div>
            <div>
              <label className={label} htmlFor="ex-scale">Scale</label>
              <select id="ex-scale" className={input} value={o.scale} onChange={(e) => set('scale', +e.target.value)}>
                {SCALES.map((s) => (
                  <option key={s} value={s}>{s ? `1:${s.toLocaleString('en-US')}` : 'Fit what is on screen now'}</option>
                ))}
              </select>
              <p className="mt-1 text-[11.5px] text-[#5A6B85]">A fixed scale keeps the current centre. Zoom the explorer first to choose the area.</p>
            </div>
            <fieldset>
              <legend className={label}>Include</legend>
              <div className="grid grid-cols-2 gap-1.5">
                {check('legend', 'Legend')}
                {check('north', 'North arrow')}
                {check('scaleBar', 'Scale bar and ratio')}
                {check('grid', 'Coordinate grid')}
                {check('locator', 'Locator maps')}
                {check('about', 'About the map')}
              </div>
            </fieldset>
          </div>
          <div className="p-5 bg-[#F2F6FB] flex flex-col gap-3 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[13px] font-bold text-[#071C41]">Preview</h3>
              <button type="button" className={btn} onClick={makePreview} disabled={!!busy}>
                <RefreshCw className={`w-3.5 h-3.5 ${busy === 'preview' ? 'animate-spin' : ''}`} /> Update preview
              </button>
            </div>
            <div className="flex-1 min-h-[240px] flex items-center justify-center bg-white border border-[#D6E4F3] p-2">
              {preview ? <img src={preview} alt="Preview of the exported map sheet" className="max-w-full max-h-[60vh] shadow" /> : <Loader2 className="w-6 h-6 animate-spin text-[#0690CF]" />}
            </div>
            <div aria-live="polite" className="space-y-2">
              {status && <p className="text-[12.5px] text-[#33415C] flex items-center gap-2"><Loader2 className="w-3.5 h-3.5 animate-spin" /> {status}</p>}
              {err && <Msg tone="error">{err}</Msg>}
              {done && <Msg tone="ok">{done}</Msg>}
              {notes.map((n) => <Msg key={n} tone="warn">{n}</Msg>)}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-t border-[#E3EBF5] shrink-0">
          <p className="text-[11.5px] text-[#5A6B85] max-w-xl">Large, high-resolution exports download many map tiles and can take a minute. Credits for every layer are printed on the sheet.</p>
          <div className="flex gap-2">
            <button type="button" className={btn} onClick={onClose} disabled={!!busy}>Close</button>
            <button type="button" className={btnPrimary} onClick={doExport} disabled={!!busy || mp > MAX_MEGAPIXELS}>
              {busy === 'export' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Export {o.format.toUpperCase()}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
