import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Info, Plus, Search, Trash2, Upload, Check, ExternalLink } from 'lucide-react';
import type { MapEngine, LayerState } from './engine';
import { LAYERS, CATEGORIES, WORLDCOVER_LEGEND, type LayerDef } from '../data/layers';
import { sourceById } from '../data/sources';
import { CATALOGUE_LABEL, curatedDatasets, searchCmr, searchHdx, searchMasdap, type CatalogueSource, type Dataset, type SearchResult } from '../lib/connectors/catalogue';
import { arcgisLayer, cogLayer, featuresFromUrl, importFile, wmsCapabilities, wmsDef, xyzDef, MAX_VECTOR_MB, type WmsLayerChoice } from './imports';
import { netError } from '../lib/net';
import { btn, btnPrimary, input, label, Msg, Nature, StatusText, Field } from './ui';

// =====================================================================
// Left-sidebar panels: Layers (what is on the map + the library),
// Catalogue (MASDAP, HDX, NASA and EstemGIS datasets) and Add data.
// =====================================================================

export const Legend: React.FC<{ def: LayerDef }> = ({ def }) => {
  const items = def.legend || (def.id.startsWith('worldcover') ? WORLDCOVER_LEGEND.map((l) => ({ ...l, shape: 'fill' as const })) : null);
  if (!items) return null;
  return (
    <ul className="grid grid-cols-2 gap-x-2 gap-y-0.5 mt-1.5">
      {items.map((l) => (
        <li key={l.label} className="flex items-center gap-1.5 text-[11.5px] text-[#33415C]">
          <span aria-hidden="true" className={l.shape === 'line' ? 'w-3.5 h-0.5' : l.shape === 'point' ? 'w-2.5 h-2.5 rounded-full' : 'w-3 h-3'} style={{ background: l.color }} />
          {l.label}
        </li>
      ))}
    </ul>
  );
};

// ---------------- Layers ----------------
export const LayersPanel: React.FC<{ engine: MapEngine; states: LayerState[]; onInfo: (d: LayerDef) => void; gibsDate: string; setGibsDate: (d: string) => void; lowland: number; setLowland: (m: number) => void }> = ({
  engine, states, onInfo, gibsDate, setGibsDate, lowland, setLowland,
}) => {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const active = [...states].reverse(); // top of the map first
  const lib = LAYERS.filter((l) => (!cat || l.category === cat) && (!q || `${l.title} ${l.description} ${l.category}`.toLowerCase().includes(q.toLowerCase())));
  const cats = CATEGORIES.filter((c) => LAYERS.some((l) => l.category === c));
  const hasGibs = states.some((s) => s.def.spec.kind === 'gibs');
  const hasLow = states.some((s) => s.def.spec.kind === 'terrain' && s.def.spec.mode === 'lowland');
  const maxDate = new Date(Date.now() - 86400_000).toISOString().slice(0, 10);
  return (
    <div>
      <section className="p-4 border-b border-[#E3EBF5]">
        <h3 className="text-[13px] font-bold text-[#071C41] mb-2">On the map ({states.length})</h3>
        {active.length === 0 && <p className="text-[12.5px] text-[#5A6B85]">No layers yet. Add some from the list below or the Catalogue.</p>}
        <ul className="space-y-2">
          {active.map((s, i) => (
            <li key={s.def.id} className="bg-white border border-[#E3EBF5] p-2.5">
              <div className="flex items-start gap-2">
                <button type="button" onClick={() => engine.setVisible(s.def.id, !s.visible)} aria-label={s.visible ? `Hide ${s.def.title}` : `Show ${s.def.title}`} aria-pressed={s.visible} className="mt-0.5 text-[#071C41] hover:text-[#0690CF]">
                  {s.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4 text-[#8A9AB3]" />}
                </button>
                <div className="flex-1 min-w-0">
                  <div className={`text-[13px] font-semibold leading-tight ${s.visible ? '' : 'text-[#8A9AB3]'}`}>{s.def.title}</div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                    <StatusText s={s.status} />
                    {s.count !== undefined && s.status !== 'zoom-in' && s.status !== 'loading' && <span className="text-[11.5px] text-[#5A6B85]">{s.count.toLocaleString()} features</span>}
                  </div>
                  {s.message && <p className={`text-[11.5px] mt-0.5 ${s.status === 'error' ? 'text-[#B42318]' : 'text-[#5A6B85]'}`}>{s.message}</p>}
                </div>
                <div className="flex items-center shrink-0">
                  <button type="button" aria-label={`Details of ${s.def.title}`} onClick={() => onInfo(s.def)} className="p-1 text-[#5A6B85] hover:text-[#071C41]"><Info className="w-3.5 h-3.5" /></button>
                  <button type="button" aria-label={`Move ${s.def.title} up`} disabled={i === 0} onClick={() => engine.move(s.def.id, 1)} className="p-1 text-[#5A6B85] hover:text-[#071C41] disabled:opacity-30"><ArrowUp className="w-3.5 h-3.5" /></button>
                  <button type="button" aria-label={`Move ${s.def.title} down`} disabled={i === active.length - 1} onClick={() => engine.move(s.def.id, -1)} className="p-1 text-[#5A6B85] hover:text-[#071C41] disabled:opacity-30"><ArrowDown className="w-3.5 h-3.5" /></button>
                  <button type="button" aria-label={`Remove ${s.def.title}`} onClick={() => engine.remove(s.def.id)} className="p-1 text-[#5A6B85] hover:text-[#B42318]"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
              <label className="flex items-center gap-2 mt-1.5 text-[11.5px] text-[#5A6B85]">
                <span className="w-14">Opacity</span>
                <input type="range" min="0" max="1" step="0.05" value={s.opacity} onChange={(e) => engine.setOpacity(s.def.id, +e.target.value)} className="flex-1 accent-[#0690CF]" aria-label={`Opacity of ${s.def.title}`} />
                <span className="w-8 text-right font-mono">{Math.round(s.opacity * 100)}%</span>
              </label>
              {s.visible && <Legend def={s.def} />}
            </li>
          ))}
        </ul>
        {hasGibs && (
          <div className="mt-3 bg-[#F2F6FB] border border-[#E3EBF5] p-2.5">
            <label className={label} htmlFor="gibs-date">NASA imagery date</label>
            <div className="flex gap-1">
              <button type="button" className={btn} aria-label="Previous day" onClick={() => setGibsDate(new Date(Date.parse(gibsDate) - 86400_000).toISOString().slice(0, 10))}>‹</button>
              <input id="gibs-date" type="date" value={gibsDate} max={maxDate} min="2000-03-01" onChange={(e) => e.target.value && setGibsDate(e.target.value)} className={input} />
              <button type="button" className={btn} aria-label="Next day" disabled={gibsDate >= maxDate} onClick={() => setGibsDate(new Date(Date.parse(gibsDate) + 86400_000).toISOString().slice(0, 10))}>›</button>
            </div>
            <p className="text-[11.5px] text-[#5A6B85] mt-1">Daily images have gaps between satellite passes and clouds. The vegetation index is an 8-day composite.</p>
          </div>
        )}
        {hasLow && (
          <div className="mt-3 bg-[#FBF3E2] border border-[#E8C982] p-2.5">
            <label className={label} htmlFor="low-m">Show land below: {lowland} m above sea level</label>
            <input id="low-m" type="range" min="40" max="600" step="5" value={lowland} onChange={(e) => setLowland(+e.target.value)} className="w-full accent-[#0690CF]" />
            <p className="text-[11.5px] text-[#6B4A06] mt-1">Screening only. Low land is not the same as flood risk: this ignores rivers, drainage, rainfall and defences, and has not been validated.</p>
          </div>
        )}
      </section>
      <section className="p-4">
        <h3 className="text-[13px] font-bold text-[#071C41] mb-2">Layer library</h3>
        <div className="flex gap-2 mb-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#8A9AB3]" aria-hidden="true" />
            <input value={q} onChange={(e) => setQ(e.target.value)} className={`${input} pl-8`} placeholder="Filter layers" aria-label="Filter layers" />
          </div>
          <select value={cat} onChange={(e) => setCat(e.target.value)} className={`${input} w-36`} aria-label="Category">
            <option value="">All topics</option>
            {cats.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <ul className="divide-y divide-[#E3EBF5] border border-[#E3EBF5] bg-white">
          {lib.map((l) => {
            const on = engine.has(l.id);
            return (
              <li key={l.id} className="flex items-start gap-2 p-2.5">
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-semibold leading-tight">{l.title}</div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    <Nature n={l.nature} />
                    <span className="text-[11.5px] text-[#5A6B85]">{l.category} · {sourceById(l.source)?.owner || l.attribution}</span>
                  </div>
                </div>
                <button type="button" aria-label={`Details of ${l.title}`} onClick={() => onInfo(l)} className="p-1.5 text-[#5A6B85] hover:text-[#071C41]"><Info className="w-4 h-4" /></button>
                <button
                  type="button"
                  onClick={() => (on ? engine.remove(l.id) : engine.add(l))}
                  aria-pressed={on}
                  aria-label={on ? `Remove ${l.title}` : `Add ${l.title}`}
                  className={`p-1.5 border ${on ? 'bg-[#071C41] border-[#071C41] text-white' : 'border-[#D6E4F3] text-[#071C41] hover:border-[#0690CF]'}`}
                >
                  {on ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                </button>
              </li>
            );
          })}
          {lib.length === 0 && <li className="p-3 text-[12.5px] text-[#5A6B85]">No layers match. Try the Catalogue for MASDAP and HDX datasets.</li>}
        </ul>
      </section>
    </div>
  );
};

// ---------------- Catalogue ----------------
type SrcChoice = 'all' | CatalogueSource;
interface SourceRun { source: CatalogueSource; result?: SearchResult; busy: boolean }

export const CataloguePanel: React.FC<{ engine: MapEngine; onDataset: (d: Dataset) => void; initialQuery?: string }> = ({ engine, onDataset, initialQuery = '' }) => {
  const [q, setQ] = useState(initialQuery);
  const [src, setSrc] = useState<SrcChoice>('all');
  const [cat, setCat] = useState('');
  const [runs, setRuns] = useState<SourceRun[]>([]);
  const seq = useRef(0);

  const run = async (query = q, which: SrcChoice = src) => {
    const my = ++seq.current;
    const list: CatalogueSource[] = which === 'all' ? ['estemgis', 'masdap', 'hdx'] : [which];
    setRuns(list.map((s) => ({ source: s, busy: true })));
    await Promise.all(
      list.map(async (s) => {
        let result: SearchResult;
        try {
          if (s === 'estemgis') {
            const t = query.toLowerCase();
            const items = curatedDatasets().filter((d) => !t || `${d.title} ${d.abstract} ${d.categories.join(' ')}`.toLowerCase().includes(t));
            result = { items, total: items.length };
          } else if (s === 'masdap') result = await searchMasdap(query);
          else if (s === 'hdx') result = await searchHdx(query);
          else result = await searchCmr(query);
        } catch (e) {
          result = { items: [], total: null, error: netError(e) };
        }
        if (my !== seq.current) return;
        setRuns((prev) => prev.map((r) => (r.source === s ? { ...r, result, busy: false } : r)));
      })
    );
  };
  useEffect(() => {
    run(initialQuery, 'all');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const items = useMemo(() => runs.flatMap((r) => r.result?.items || []).filter((d) => !cat || d.categories.includes(cat as never)), [runs, cat]);

  return (
    <div className="p-4 space-y-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run();
        }}
        className="space-y-2"
      >
        <div className="flex gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} className={input} placeholder="Search datasets, e.g. flood, roads, Zomba" aria-label="Search datasets" />
          <button type="submit" className={btnPrimary} aria-label="Search"><Search className="w-4 h-4" /></button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <select value={src} onChange={(e) => { setSrc(e.target.value as SrcChoice); run(q, e.target.value as SrcChoice); }} className={input} aria-label="Source">
            <option value="all">EstemGIS, MASDAP and HDX</option>
            <option value="estemgis">EstemGIS curated</option>
            <option value="masdap">MASDAP (Malawi)</option>
            <option value="hdx">HDX (humanitarian)</option>
            <option value="nasa-cmr">NASA Earthdata</option>
          </select>
          <select value={cat} onChange={(e) => setCat(e.target.value)} className={input} aria-label="Topic">
            <option value="">All topics</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
      </form>
      <ul className="space-y-1">
        {runs.map((r) => (
          <li key={r.source} className="text-[12px] flex items-center gap-1.5">
            <span className={`w-2 h-2 ${r.busy ? 'bg-[#8A9AB3] animate-pulse' : r.result?.error ? 'bg-[#B42318]' : 'bg-[#0690CF]'}`} aria-hidden="true" />
            <span className="font-semibold">{CATALOGUE_LABEL[r.source]}:</span>
            <span className="text-[#5A6B85]">
              {r.busy ? 'searching…' : r.result?.error ? `not reachable right now (${r.result.error})` : `${r.result?.total ?? r.result?.items.length ?? 0} found${r.result?.total && r.result.total > (r.result.items.length || 0) ? `, showing ${r.result.items.length}` : ''}`}
            </span>
          </li>
        ))}
      </ul>
      <ul className="space-y-2">
        {items.map((d) => {
          const on = d.layer ? engine.has(d.layer.id) : false;
          return (
            <li key={d.key} className="bg-white border border-[#E3EBF5] p-3">
              <button type="button" onClick={() => onDataset(d)} className="text-left text-[13.5px] font-semibold leading-snug hover:underline">{d.title}</button>
              <div className="text-[11.5px] text-[#5A6B85] mt-0.5">{CATALOGUE_LABEL[d.source]} · {d.owner} · {d.date}</div>
              <div className="text-[11.5px] text-[#5A6B85]">{d.dataType} · Licence: {d.licence}</div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {d.layer && (
                  <button type="button" className={on ? btn : btnPrimary} onClick={() => (on ? engine.remove(d.layer!.id) : engine.add(d.layer!))}>
                    {on ? <><Check className="w-3.5 h-3.5" /> On the map</> : <><Plus className="w-3.5 h-3.5" /> Add to map</>}
                  </button>
                )}
                <button type="button" className={btn} onClick={() => onDataset(d)}><Info className="w-3.5 h-3.5" /> Details</button>
                <a href={d.link} target="_blank" rel="noopener noreferrer" className={btn}><ExternalLink className="w-3.5 h-3.5" /> Source</a>
              </div>
            </li>
          );
        })}
        {!runs.some((r) => r.busy) && items.length === 0 && <li className="text-[12.5px] text-[#5A6B85]">No datasets found. Try a broader word, or another source.</li>}
      </ul>
      <p className="text-[11.5px] text-[#5A6B85]">Results come straight from each catalogue. EstemGIS does not copy or verify their data; check the licence and date before you use it.</p>
    </div>
  );
};

// ---------------- Add data ----------------
type UrlKind = 'wms' | 'xyz' | 'arcgis' | 'features' | 'cog';
const URL_HELP: Record<UrlKind, string> = {
  wms: 'Address of a WMS service, e.g. https://masdap.gov.mw/geoserver/ows',
  xyz: 'Tile address with {z}, {x}, {y}, e.g. https://tile.example.org/{z}/{x}/{y}.png',
  arcgis: 'ArcGIS REST service ending in /MapServer or /ImageServer',
  features: 'WFS GetFeature (GeoJSON) or an OGC API Features collection address',
  cog: 'https:// address of a Cloud Optimised GeoTIFF',
};

export const AddDataPanel: React.FC<{ engine: MapEngine; notify: (m: string, tone?: 'ok' | 'error') => void }> = ({ engine, notify }) => {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [drag, setDrag] = useState(false);
  const [kind, setKind] = useState<UrlKind>('wms');
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [wms, setWms] = useState<{ base: string; title: string; layers: WmsLayerChoice[] } | null>(null);
  const [wmsFilter, setWmsFilter] = useState('');

  const files = async (list: FileList | null) => {
    if (!list?.length) return;
    setErr('');
    setNote('');
    setBusy(true);
    for (const f of Array.from(list)) {
      try {
        const r = await importFile(f);
        engine.addCustom(r.def, r.layer, 'ok', r.count);
        const g = (r.layer as unknown as { getSource: () => { getExtent?: () => number[] } }).getSource();
        const ext = g.getExtent?.();
        if (ext && ext.every(Number.isFinite)) engine.map.getView().fit(ext, { padding: [60, 60, 60, 60], duration: 400, maxZoom: 16 });
        notify(`Added ${f.name}${r.count ? ` (${r.count.toLocaleString()} features)` : ''}`, 'ok');
        if (r.note) setNote(r.note);
      } catch (e) {
        setErr(`${f.name}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    setBusy(false);
  };

  const addUrl = async () => {
    setErr('');
    setNote('');
    const u = url.trim();
    if (!/^https?:\/\//.test(u)) return setErr('Paste a full address starting with https://');
    setBusy(true);
    try {
      if (kind === 'wms') {
        setWms(await wmsCapabilities(u));
      } else if (kind === 'xyz') {
        engine.add(xyzDef(u, title));
        notify('Tile layer added', 'ok');
      } else {
        const r = kind === 'arcgis' ? await arcgisLayer(u) : kind === 'features' ? await featuresFromUrl(u) : cogLayer(u);
        if (title) r.def.title = title;
        engine.addCustom(r.def, r.layer, kind === 'features' ? 'ok' : 'idle', r.count);
        if (r.note) setNote(r.note);
        notify(`Added ${r.def.title}`, 'ok');
      }
    } catch (e) {
      setErr(netError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-4 space-y-5">
      <section>
        <h3 className="text-[13px] font-bold text-[#071C41] mb-2">From your computer</h3>
        <label
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); files(e.dataTransfer.files); }}
          className={`flex flex-col items-center justify-center gap-1.5 border-2 border-dashed p-5 text-center cursor-pointer ${drag ? 'border-[#0690CF] bg-[#E7F3EC]' : 'border-[#D6E4F3] bg-white hover:border-[#0690CF]'}`}
        >
          <Upload className="w-5 h-5 text-[#0690CF]" aria-hidden="true" />
          <span className="text-[13px] font-semibold">{busy ? 'Reading…' : 'Choose files or drop them here'}</span>
          <span className="text-[11.5px] text-[#5A6B85]">GeoJSON, KML, GPX, CSV with coordinates, zipped shapefile, GeoTIFF (vector up to {MAX_VECTOR_MB} MB)</span>
          <input type="file" multiple className="sr-only" accept=".geojson,.json,.kml,.gpx,.csv,.txt,.zip,.tif,.tiff,.kmz,.gpkg" onChange={(e) => { files(e.target.files); e.target.value = ''; }} />
        </label>
        <p className="text-[11.5px] text-[#5A6B85] mt-1.5">Files are read in your browser and are not uploaded or stored by EstemGIS. CSV files need latitude and longitude columns in decimal degrees.</p>
      </section>
      <section>
        <h3 className="text-[13px] font-bold text-[#071C41] mb-2">From a web service</h3>
        <div className="space-y-2">
          <div>
            <label className={label} htmlFor="svc-kind">Service type</label>
            <select id="svc-kind" className={input} value={kind} onChange={(e) => { setKind(e.target.value as UrlKind); setWms(null); }}>
              <option value="wms">WMS (OGC map service)</option>
              <option value="xyz">XYZ map tiles</option>
              <option value="arcgis">ArcGIS REST MapServer</option>
              <option value="features">WFS or OGC API Features (GeoJSON)</option>
              <option value="cog">Cloud Optimised GeoTIFF</option>
            </select>
          </div>
          <div>
            <label className={label} htmlFor="svc-url">Address</label>
            <input id="svc-url" className={input} value={url} onChange={(e) => setUrl(e.target.value)} placeholder={URL_HELP[kind]} />
          </div>
          {kind !== 'wms' && (
            <div>
              <label className={label} htmlFor="svc-title">Name on the map (optional)</label>
              <input id="svc-title" className={input} value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
          )}
          <button type="button" className={btnPrimary} onClick={addUrl} disabled={busy}>{busy ? 'Connecting…' : kind === 'wms' ? 'List layers' : 'Add to map'}</button>
        </div>
        {wms && (
          <div className="mt-3 bg-white border border-[#E3EBF5]">
            <div className="p-2.5 border-b border-[#E3EBF5]">
              <div className="text-[13px] font-semibold">{wms.title}</div>
              <input value={wmsFilter} onChange={(e) => setWmsFilter(e.target.value)} className={`${input} mt-1.5`} placeholder={`Filter ${wms.layers.length} layers`} aria-label="Filter WMS layers" />
            </div>
            <ul className="max-h-64 overflow-auto divide-y divide-[#E3EBF5]">
              {wms.layers.filter((l) => !wmsFilter || `${l.title} ${l.name}`.toLowerCase().includes(wmsFilter.toLowerCase())).slice(0, 200).map((l) => {
                const def = wmsDef(wms.base, l);
                const on = engine.has(def.id);
                return (
                  <li key={l.name} className="flex items-center gap-2 p-2">
                    <div className="flex-1 min-w-0">
                      <div className="text-[12.5px] font-semibold truncate">{l.title}</div>
                      <div className="text-[11px] text-[#5A6B85] font-mono truncate">{l.name}</div>
                    </div>
                    <button type="button" aria-pressed={on} aria-label={on ? `Remove ${l.title}` : `Add ${l.title}`} onClick={() => (on ? engine.remove(def.id) : engine.add(def))} className={`p-1.5 border ${on ? 'bg-[#071C41] border-[#071C41] text-white' : 'border-[#D6E4F3] text-[#071C41]'}`}>
                      {on ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>
      {err && <Msg tone="error">{err}</Msg>}
      {note && <Msg tone="info">{note}</Msg>}
      <Msg tone="info">GeoPackage, KMZ and file geodatabases are not supported in the browser yet. Convert them to GeoJSON or a zipped shapefile in QGIS.</Msg>
    </div>
  );
};

// ---------------- metadata views for the right panel ----------------
export const LayerDetails: React.FC<{ def: LayerDef }> = ({ def }) => {
  const s = sourceById(def.source);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <Nature n={def.nature} />
        <span className="text-[12px] text-[#5A6B85]">{def.category}</span>
      </div>
      <p className="text-[13.5px] leading-relaxed">{def.description}</p>
      <dl>
        <Field label="Source">{s ? <a className="underline" href={s.home} target="_blank" rel="noopener noreferrer">{s.owner}</a> : def.attribution}</Field>
        <Field label="Period">{def.period}</Field>
        <Field label="Licence">{def.licence}</Field>
        <Field label="Credit">{def.attribution}</Field>
        {def.spec.kind === 'wms' && <Field label="Service"><span className="font-mono text-[12px]">{def.spec.url} · {def.spec.layers}</span></Field>}
        {def.spec.kind === 'overpass' && <Field label="Loads">For the area in view from zoom {def.spec.minZoom}</Field>}
        {def.detailUrl && <Field label="More"><a className="underline" href={def.detailUrl} target="_blank" rel="noopener noreferrer">Dataset page</a></Field>}
      </dl>
      <Msg tone="warn"><strong>Limitations: </strong>{def.limitations}</Msg>
      <Legend def={def} />
    </div>
  );
};

export const DatasetDetails: React.FC<{ d: Dataset; engine: MapEngine }> = ({ d, engine }) => {
  const [, setV] = useState(0);
  const on = d.layer ? engine.has(d.layer.id) : false;
  return (
    <div className="space-y-3">
      <p className="text-[13.5px] leading-relaxed whitespace-pre-line">{d.abstract || 'No description supplied by the publisher.'}</p>
      <dl>
        <Field label="Catalogue">{CATALOGUE_LABEL[d.source]}</Field>
        <Field label="Publisher">{d.owner}</Field>
        <Field label="Date">{d.date}</Field>
        <Field label="Licence">{d.licence}</Field>
        <Field label="Coverage">{d.coverage}</Field>
        <Field label="Type">{d.dataType}</Field>
        <Field label="Formats">{d.formats.join(', ') || 'Not stated'}</Field>
        <Field label="Download">{d.download}</Field>
        <Field label="Topics">{d.categories.join(', ') || 'Not stated'}</Field>
      </dl>
      <div className="flex flex-wrap gap-2">
        {d.layer && (
          <button type="button" className={on ? btn : btnPrimary} onClick={() => { if (on) engine.remove(d.layer!.id); else engine.add(d.layer!); setV((x) => x + 1); }}>
            {on ? 'Remove from map' : 'Add to map'}
          </button>
        )}
        {d.bbox && <button type="button" className={btn} onClick={() => engine.zoomToLonLatExtent(d.bbox!, 12)}>Zoom to extent</button>}
        <a className={btn} href={d.link} target="_blank" rel="noopener noreferrer"><ExternalLink className="w-3.5 h-3.5" /> Open at source</a>
      </div>
      {!d.layer && <p className="text-[12px] text-[#5A6B85]">This dataset has no map service EstemGIS can display. Download it from the source and add it under Add data.</p>}
    </div>
  );
};
