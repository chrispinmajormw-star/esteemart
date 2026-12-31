import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Eye, EyeOff, GripVertical, Info, Loader2, PenLine, Plus, Search, Upload, Check, ExternalLink, ZoomIn, ShieldCheck } from 'lucide-react';
import type { EditState, MapEngine, LayerState } from './engine';
import { LAYERS, CATEGORIES, WORLDCOVER_LEGEND, type DrawType, type LayerDef } from '../data/layers';
import { sourceById } from '../data/sources';
import { CATALOGUE_LABEL, curatedDatasets, searchCmr, searchHdx, searchMasdap, type CatalogueSource, type Dataset, type SearchResult } from '../lib/connectors/catalogue';
import { arcgisLayer, cogLayer, featuresFromUrl, groupFiles, importFile, importShapefileParts, wmsCapabilities, wmsDef, xyzDef, MAX_VECTOR_MB, type Imported, type WmsLayerChoice } from './imports';
import { netError } from '../lib/net';
import { btn, btnPrimary, Hint, input, label, Msg, Nature, Field } from './ui';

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
export const DRAW_COLORS = ['#E11D48', '#0690CF', '#F59E0B', '#7C3AED', '#0F9D76', '#0B1220'];

/** form for a new layer the person draws on */
const NewDrawLayer: React.FC<{ engine: MapEngine; onCreated: (id: string) => void; onCancel: () => void }> = ({ engine, onCreated, onCancel }) => {
  const [name, setName] = useState('');
  const [type, setType] = useState<DrawType>('Point');
  const [color, setColor] = useState(DRAW_COLORS[0]);
  const create = (e: React.FormEvent) => {
    e.preventDefault();
    const id = engine.addDrawLayer(name.trim() || (type === 'Point' ? 'My points' : type === 'LineString' ? 'My lines' : 'My areas'), type, color);
    engine.startEditing(id, 'add');
    onCreated(id);
  };
  return (
    <form onSubmit={create} className="bg-white border border-accent p-3 space-y-2.5" aria-label="New drawing layer">
      <div>
        <label className={label} htmlFor="nl-name">Layer name</label>
        <input id="nl-name" autoFocus className={input} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Water points in Ndirande" maxLength={60} />
      </div>
      <fieldset>
        <legend className={label}>What will you draw?</legend>
        <div className="grid grid-cols-3 gap-1">
          {([['Point', 'Points'], ['LineString', 'Lines'], ['Polygon', 'Polygons']] as [DrawType, string][]).map(([t, l]) => (
            <label key={t} className={`text-center py-1.5 text-[12.5px] font-semibold border cursor-pointer ${type === t ? 'bg-[#071C41] text-white border-[#071C41]' : 'border-[#D6E4F3] hover:border-accent'}`}>
              <input type="radio" name="nl-type" value={t} checked={type === t} onChange={() => setType(t)} className="sr-only" />
              {l}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className={label}>Colour</legend>
        <div className="flex gap-1.5">
          {DRAW_COLORS.map((c) => (
            <label key={c} className={`w-7 h-7 cursor-pointer border-2 ${color === c ? 'border-[#0B1220]' : 'border-transparent'}`} style={{ background: c }}>
              <input type="radio" name="nl-color" value={c} checked={color === c} onChange={() => setColor(c)} className="sr-only" />
              <span className="sr-only">{c}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex gap-2">
        <button type="submit" className={btnPrimary}>Create and start drawing</button>
        <button type="button" className={btn} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
};

// ---------------- Layers ----------------
export const LayersPanel: React.FC<{ engine: MapEngine; states: LayerState[]; editing: EditState | null; onProps: (id: string) => void; onAddData: () => void }> = ({
  engine, states, editing, onProps, onAddData,
}) => {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [newLayer, setNewLayer] = useState(false);
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<{ id: string; after: boolean } | null>(null);
  const active = [...states].reverse(); // top of the map first
  const lib = LAYERS.filter((l) => (!cat || l.category === cat) && (!q || `${l.title} ${l.description} ${l.category}`.toLowerCase().includes(q.toLowerCase())));
  const cats = CATEGORIES.filter((c) => LAYERS.some((l) => l.category === c));

  // drop: the list is shown top-first, the engine keeps bottom-first
  const drop = (targetId: string, after: boolean) => {
    if (!drag || drag === targetId) return;
    const order = active.map((s) => s.def.id).filter((id) => id !== drag);
    let pos = order.indexOf(targetId) + (after ? 1 : 0);
    order.splice(pos, 0, drag);
    pos = order.indexOf(drag);
    engine.moveTo(drag, order.length - 1 - pos);
  };

  return (
    <div>
      <section className="p-4 border-b border-[#E3EBF5]">
        <div className="mb-2">
          <h3 className="text-[13px] font-bold text-[#071C41] mb-2">On the map ({states.length})</h3>
          <div className="grid grid-cols-2 gap-1 [&>button]:justify-center [&>button]:whitespace-nowrap">
            <button type="button" onClick={onAddData} className="inline-flex items-center gap-1 px-2 py-1 text-[12px] font-semibold border border-[#D6E4F3] bg-white hover:border-accent" title="Add shapefiles, GeoJSON, KML, CSV or a web service">
              <Upload className="w-3.5 h-3.5" /> Add data
            </button>
            <button type="button" onClick={() => setNewLayer((v) => !v)} aria-expanded={newLayer} className="inline-flex items-center gap-1 px-2 py-1 text-[12px] font-semibold border border-[#D6E4F3] bg-white hover:border-accent" title="Make a new layer and draw points, lines or polygons on it">
              <PenLine className="w-3.5 h-3.5" /> Draw layer
            </button>
          </div>
        </div>
        {newLayer && (
          <div className="mb-3">
            <NewDrawLayer engine={engine} onCancel={() => setNewLayer(false)} onCreated={(id) => { setNewLayer(false); onProps(id); }} />
          </div>
        )}
        {active.length === 0 && <p className="text-[12.5px] text-[#5A6B85]">No layers yet. Add some from the library below, the Catalogue, or your own files.</p>}
        <ul className="border border-[#E3EBF5] bg-white divide-y divide-[#E3EBF5]" aria-label="Layers on the map, top first. Drag to reorder.">
          {active.map((s, i) => {
            const isOver = over?.id === s.def.id;
            const isEditing = editing?.layerId === s.def.id;
            return (
              <li
                key={s.def.id}
                draggable
                onDragStart={(e) => { setDrag(s.def.id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', s.def.id); }}
                onDragEnd={() => { setDrag(null); setOver(null); }}
                onDragOver={(e) => {
                  e.preventDefault();
                  const r = e.currentTarget.getBoundingClientRect();
                  setOver({ id: s.def.id, after: e.clientY > r.top + r.height / 2 });
                }}
                onDrop={(e) => { e.preventDefault(); if (over) drop(over.id, over.after); setDrag(null); setOver(null); }}
                className={`relative flex items-center gap-1.5 pl-1 pr-1.5 py-1.5 ${drag === s.def.id ? 'opacity-40' : ''} ${isEditing ? 'bg-accent-soft' : ''}`}
              >
                {isOver && drag && drag !== s.def.id && <span aria-hidden="true" className={`absolute left-0 right-0 h-0.5 bg-accent ${over!.after ? '-bottom-px' : '-top-px'}`} />}
                <span className="cursor-grab active:cursor-grabbing text-[#8A9AB3] px-0.5" title="Drag to move up or down" aria-hidden="true"><GripVertical className="w-4 h-4" /></span>
                <button type="button" onClick={() => engine.setVisible(s.def.id, !s.visible)} aria-label={s.visible ? `Hide ${s.def.title}` : `Show ${s.def.title}`} aria-pressed={s.visible} className="p-1 text-[#071C41] hover:text-accent-ink">
                  {s.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4 text-[#8A9AB3]" />}
                </button>
                {s.def.draw && <span aria-hidden="true" className="w-2.5 h-2.5 shrink-0" style={{ background: s.def.draw.color }} />}
                <button type="button" onClick={() => onProps(s.def.id)} className={`flex-1 min-w-0 text-left text-[13px] font-medium truncate ${s.visible ? 'text-[#0B1220]' : 'text-[#8A9AB3]'}`} title={s.def.title}>
                  {s.def.title}
                </button>
                {s.status === 'loading' && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#5A6B85] shrink-0" aria-label="Loading" />}
                {(s.status === 'error' || s.status === 'partial') && <AlertTriangle className={`w-3.5 h-3.5 shrink-0 ${s.status === 'error' ? 'text-[#B42318]' : 'text-[#9A6400]'}`} aria-label={s.message || 'Problem loading'} />}
                {s.status === 'zoom-in' && <ZoomIn className="w-3.5 h-3.5 shrink-0 text-[#5A6B85]" aria-label="Zoom in to load" />}
                {isEditing && <PenLine className="w-3.5 h-3.5 shrink-0 text-accent-ink" aria-label="Being edited" />}
                {s.filter && (
                  <button type="button" onClick={() => onProps(s.def.id)} className="shrink-0 px-1.5 py-0.5 text-[10.5px] font-bold bg-[#FEF3C7] text-[#92400E]" title={`Filtered: showing ${s.shown ?? 0} of ${s.count ?? 0}`}>
                    Filtered
                  </button>
                )}
                <button type="button" onClick={() => onProps(s.def.id)} aria-label={`Properties of ${s.def.title}`} title="Layer properties" className="p-1 text-[#5A6B85] hover:text-[#071C41]">
                  <Info className="w-4 h-4" />
                </button>
                <span className="sr-only">Position {i + 1} of {active.length}</span>
              </li>
            );
          })}
        </ul>
        {active.length > 1 && <p className="mt-1.5 flex items-center gap-1 text-[11.5px] text-[#5A6B85]"><GripVertical className="w-3.5 h-3.5" aria-hidden="true" /> Drag to reorder</p>}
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
              <li key={l.id} className="flex items-center gap-2 px-2.5 py-2">
                <span className="flex-1 min-w-0 text-[13px] font-medium leading-tight">{l.title}</span>
                <button type="button" aria-label={`Details of ${l.title}`} onClick={() => onProps(l.id)} className="p-1 text-[#5A6B85] hover:text-[#071C41]"><Info className="w-4 h-4" /></button>
                <button
                  type="button"
                  onClick={() => (on ? engine.remove(l.id) : engine.add(l))}
                  aria-pressed={on}
                  aria-label={on ? `Remove ${l.title}` : `Add ${l.title}`}
                  className={`p-1 border ${on ? 'bg-[#071C41] border-[#071C41] text-white' : 'border-[#D6E4F3] text-[#071C41] hover:border-accent'}`}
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
            <span className={`w-2 h-2 ${r.busy ? 'bg-[#8A9AB3] animate-pulse' : r.result?.error ? 'bg-[#B42318]' : 'bg-accent'}`} aria-hidden="true" />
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
    const { shapefiles, singles } = groupFiles(Array.from(list));
    const jobs: { name: string; run: () => Promise<Imported> }[] = [
      ...shapefiles.map((parts) => ({ name: parts.find((p) => /\.shp$/i.test(p.name))!.name, run: () => importShapefileParts(parts) })),
      ...singles.map((f) => ({ name: f.name, run: () => importFile(f) })),
    ];
    const errors: string[] = [];
    const notes: string[] = [];
    for (const { name, run } of jobs) {
      const f = { name };
      try {
        const r = await run();
        engine.addCustom(r.def, r.layer, 'ok', r.count);
        const g = (r.layer as unknown as { getSource: () => { getExtent?: () => number[] } }).getSource();
        const ext = g.getExtent?.();
        if (ext && ext.every(Number.isFinite)) engine.map.getView().fit(ext, { padding: [60, 60, 60, 60], duration: 400, maxZoom: 16 });
        notify(`Added ${f.name}${r.count ? ` (${r.count.toLocaleString()} features)` : ''}`, 'ok');
        if (r.note) notes.push(r.note);
      } catch (e) {
        errors.push(`${f.name}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    setErr(errors.join(' '));
    setNote(notes.join(' '));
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
          className={`flex flex-col items-center justify-center gap-1.5 border-2 border-dashed p-5 text-center cursor-pointer ${drag ? 'border-accent bg-[#E7F3EC]' : 'border-[#D6E4F3] bg-white hover:border-accent'}`}
        >
          <Upload className="w-5 h-5 text-accent-ink" aria-hidden="true" />
          <span className="text-[13px] font-semibold">{busy ? 'Reading…' : 'Choose files or drop them here'}</span>
          <span className="text-[11.5px] text-[#5A6B85]">Shapefile (.shp + .dbf + .prj, or a .zip), GeoJSON, KML, GPX, Excel or CSV, GeoTIFF. Up to {MAX_VECTOR_MB} MB</span>
          <input type="file" multiple className="sr-only" accept=".shp,.shx,.dbf,.prj,.cpg,.zip,.geojson,.json,.kml,.gpx,.xlsx,.xlsm,.xls,.csv,.txt,.tif,.tiff,.kmz,.gpkg" onChange={(e) => { files(e.target.files); e.target.value = ''; }} />
        </label>
        <p className="mt-1.5 flex items-center gap-1 text-[11.5px] text-[#5A6B85]"><ShieldCheck className="w-3.5 h-3.5 text-accent-ink" aria-hidden="true" /> Read in your browser only <Hint label="About adding files">Files are read in your browser and are not uploaded or stored by EstemGIS. Excel and CSV files need latitude and longitude columns in decimal degrees (or WKT in a geometry column). To choose which columns to use, import into a layer in My data.</Hint></p>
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
