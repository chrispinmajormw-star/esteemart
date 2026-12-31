import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronsDown, ChevronsUp, Download, Eraser, Eye, EyeOff, Maximize, MousePointerClick, PenLine, Plus, Spline, Trash2 } from 'lucide-react';
import type Feature from 'ol/Feature';
import type { Geometry, LineString, Polygon, Point } from 'ol/geom';
import VectorLayer from 'ol/layer/Vector';
import type VectorSource from 'ol/source/Vector';
import KML from 'ol/format/KML';
import { getArea, getLength } from 'ol/sphere';
import { toLonLat } from 'ol/proj';
import { FMT, FILTER_OPS, type EditState, type FilterOp, type LayerState, type MapEngine } from './engine';
import { Legend, LayerDetails, DRAW_COLORS } from './panels';
import { layerById } from '../data/layers';
import { fmtArea, fmtLength, toUtm36S } from '../lib/analysis';
import { btn, btnPrimary, downloadText, input, label, Msg, Nature, StatusText, prettyKey } from './ui';

// =====================================================================
// Right-panel views for one layer (all its settings, kept out of the
// compact layer list) and for one drawn shape (name, notes, delete).
// =====================================================================

const fileName = (s: string) => (s || 'layer').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'layer';

export const LayerProperties: React.FC<{
  engine: MapEngine;
  id: string;
  states: LayerState[];
  editing: EditState | null;
  gibsDate: string;
  setGibsDate: (d: string) => void;
  lowland: number;
  setLowland: (m: number) => void;
  onShape: (layerId: string, f: Feature<Geometry>) => void;
}> = ({ engine, id, states, editing, gibsDate, setGibsDate, lowland, setLowland, onShape }) => {
  const idx = states.findIndex((s) => s.def.id === id);
  const st = idx >= 0 ? states[idx] : null;
  const def = st?.def || layerById(id);
  const [title, setTitle] = useState(def?.title || '');
  const [, redraw] = useState(0);
  useEffect(() => setTitle(def?.title || ''), [def?.title, id]);

  if (!def) return <p className="text-[13px] text-[#5A6B85]">This layer is no longer on the map.</p>;
  if (!st)
    return (
      <div className="space-y-4">
        <button type="button" className={btnPrimary} onClick={() => engine.add(def)}><Plus className="w-4 h-4" /> Add to map</button>
        <LayerDetails def={def} />
      </div>
    );

  const top = states.length - 1;
  const drawn = !!def.draw;
  const mine = id.startsWith('mine:'); // a layer from My data: saved in the account
  const isEditing = editing?.layerId === id;
  const vector = st.def.spec.kind === 'geojson' || st.def.spec.kind === 'overpass' || drawn || id.startsWith('file:') || id.startsWith('features:');
  const feats = (): Feature<Geometry>[] => {
    const l = engine.get(id)?.layer;
    return l instanceof VectorLayer ? ((l.getSource() as VectorSource | null)?.getFeatures() || []) : [];
  };
  const shapes = drawn ? feats() : [];
  const maxDate = new Date(Date.now() - 86400_000).toISOString().slice(0, 10);

  const exportAs = (kind: 'geojson' | 'kml') => {
    const fs = feats();
    if (!fs.length) return;
    if (kind === 'geojson') downloadText(`${fileName(def.title)}.geojson`, FMT.writeFeatures(fs, { decimals: 7 }), 'application/geo+json');
    else downloadText(`${fileName(def.title)}.kml`, new KML({ extractStyles: false }).writeFeatures(fs, { featureProjection: 'EPSG:3857' }), 'application/vnd.google-earth.kml+xml');
  };

  return (
    <div className="space-y-4">
      {/* name */}
      {mine && <Msg tone="info">Saved to your account automatically. Change its name, colour, fields and sharing under <strong>My data</strong>.</Msg>}
      {drawn && !mine ? (
        <div>
          <label className={label} htmlFor="lp-title">Layer name</label>
          <input id="lp-title" className={input} value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} onBlur={() => engine.updateDrawLayer(id, { title })} onKeyDown={(e) => e.key === 'Enter' && engine.updateDrawLayer(id, { title })} />
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <Nature n={def.nature} />
        <StatusText s={st.status} />
        {st.count !== undefined && st.status !== 'zoom-in' && <span className="text-[12px] text-[#5A6B85]">{st.count.toLocaleString()} {st.count === 1 ? 'feature' : 'features'}</span>}
      </div>
      {st.message && <Msg tone={st.status === 'error' ? 'error' : 'info'}>{st.message}</Msg>}

      {/* drawing tools */}
      {drawn && (
        <section className="border border-[#D6E4F3] bg-white p-3 space-y-2.5">
          <h3 className="text-[13px] font-bold text-[#071C41]">Draw on this layer</h3>
          <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="Drawing">
            {([
              ['add', def.draw!.type === 'Point' ? 'Add points' : def.draw!.type === 'LineString' ? 'Add lines' : 'Add polygons', PenLine],
              ['modify', 'Edit shapes', Spline],
              ['delete', 'Delete shapes', Eraser],
            ] as const).map(([m, l, Icon]) => {
              const on = isEditing && editing!.mode === m;
              return (
                <button key={m} type="button" role="radio" aria-checked={on} onClick={() => (on ? engine.stopEditing() : engine.startEditing(id, m))} className={`flex flex-col items-center gap-1 py-2 text-[11.5px] font-semibold border ${on ? 'bg-[#071C41] text-white border-[#071C41]' : 'bg-white border-[#D6E4F3] hover:border-accent'}`}>
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  {l}
                </button>
              );
            })}
          </div>
          <p className="text-[12px] text-[#5A6B85]">
            {!isEditing
              ? 'Choose what to do, then work on the map.'
              : editing!.mode === 'add'
                ? def.draw!.type === 'Point'
                  ? 'Click the map to add a point. You can name it after.'
                  : 'Click to add each corner; double-click to finish.'
                : editing!.mode === 'modify'
                  ? 'Drag a corner to move it; click a line to add a corner; Alt+click a corner to remove it.'
                  : 'Click a shape on the map to delete it.'}
          </p>
          {isEditing && <button type="button" className={btnPrimary} onClick={() => engine.stopEditing()}><MousePointerClick className="w-4 h-4" /> Done</button>}
          {!mine && <div>
            <span className={label}>Colour</span>
            <div className="flex gap-1.5">
              {DRAW_COLORS.map((c) => (
                <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={def.draw!.color === c} onClick={() => { engine.updateDrawLayer(id, { color: c }); redraw((x) => x + 1); }} className={`w-6 h-6 border-2 ${def.draw!.color === c ? 'border-[#0B1220]' : 'border-transparent'}`} style={{ background: c }} />
              ))}
            </div>
          </div>}
          {shapes.length > 0 && (
            <ul className="relative border border-[#E3EBF5] divide-y divide-[#E3EBF5] max-h-48 overflow-auto">
              {shapes.map((f, i) => (
                <li key={String(f.getId() ?? i)}>
                  <button type="button" onClick={() => onShape(id, f)} className="w-full text-left px-2.5 py-1.5 text-[12.5px] hover:bg-[#F2F6FB] truncate">
                    {String(f.get('name') || '') || <span className="text-[#5A6B85]">Unnamed {def.draw!.type === 'Point' ? 'point' : def.draw!.type === 'LineString' ? 'line' : 'polygon'} {i + 1}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* display */}
      <section className="space-y-2">
        <div className="flex flex-wrap gap-1.5">
          <button type="button" className={btn} onClick={() => engine.setVisible(id, !st.visible)} aria-pressed={st.visible}>
            {st.visible ? <><Eye className="w-3.5 h-3.5" /> Shown</> : <><EyeOff className="w-3.5 h-3.5" /> Hidden</>}
          </button>
          {engine.layerExtent(id) && <button type="button" className={btn} onClick={() => engine.zoomToLayer(id)}><Maximize className="w-3.5 h-3.5" /> Zoom to layer</button>}
        </div>
        <label className="flex items-center gap-2 text-[12.5px] text-[#33415C]">
          <span className="w-16">Opacity</span>
          <input type="range" min="0" max="1" step="0.05" value={st.opacity} onChange={(e) => engine.setOpacity(id, +e.target.value)} className="flex-1 accent-[var(--accent-ink)]" aria-label={`Opacity of ${def.title}`} />
          <span className="w-9 text-right font-mono">{Math.round(st.opacity * 100)}%</span>
        </label>
        <div>
          <span className={label}>Drawing order ({top - idx + 1} of {states.length} from the top)</span>
          <div className="flex gap-1">
            <button type="button" className={btn} disabled={idx === top} onClick={() => engine.moveTo(id, top)} aria-label="Bring to top" title="Bring to top"><ChevronsUp className="w-4 h-4" /></button>
            <button type="button" className={btn} disabled={idx === top} onClick={() => engine.move(id, 1)} aria-label="Move up" title="Move up"><ArrowUp className="w-4 h-4" /></button>
            <button type="button" className={btn} disabled={idx === 0} onClick={() => engine.move(id, -1)} aria-label="Move down" title="Move down"><ArrowDown className="w-4 h-4" /></button>
            <button type="button" className={btn} disabled={idx === 0} onClick={() => engine.moveTo(id, 0)} aria-label="Send to bottom" title="Send to bottom"><ChevronsDown className="w-4 h-4" /></button>
          </div>
        </div>
        {def.spec.kind === 'gibs' && (
          <div className="bg-[#F2F6FB] border border-[#E3EBF5] p-2.5">
            <label className={label} htmlFor="lp-date">Imagery date</label>
            <div className="flex gap-1">
              <button type="button" className={btn} aria-label="Previous day" onClick={() => setGibsDate(new Date(Date.parse(gibsDate) - 86400_000).toISOString().slice(0, 10))}>‹</button>
              <input id="lp-date" type="date" value={gibsDate} max={maxDate} min="2000-03-01" onChange={(e) => e.target.value && setGibsDate(e.target.value)} className={input} />
              <button type="button" className={btn} aria-label="Next day" disabled={gibsDate >= maxDate} onClick={() => setGibsDate(new Date(Date.parse(gibsDate) + 86400_000).toISOString().slice(0, 10))}>›</button>
            </div>
            <p className="text-[11.5px] text-[#5A6B85] mt-1">Daily images have gaps between satellite passes and clouds. Applies to every NASA layer.</p>
          </div>
        )}
        {def.spec.kind === 'terrain' && def.spec.mode === 'lowland' && (
          <div className="bg-[#FBF3E2] border border-[#E8C982] p-2.5">
            <label className={label} htmlFor="lp-low">Show land below: {lowland} m above sea level</label>
            <input id="lp-low" type="range" min="40" max="600" step="5" value={lowland} onChange={(e) => setLowland(+e.target.value)} className="w-full accent-[var(--accent-ink)]" />
            <p className="text-[11.5px] text-[#6B4A06] mt-1">Screening only. Low land is not the same as flood risk: this ignores rivers, drainage, rainfall and defences, and has not been validated.</p>
          </div>
        )}
        <Legend def={def} />
      </section>

      {vector && (st.count ?? 0) > 0 && <FilterForm engine={engine} id={id} state={st} />}

      {/* save and remove */}
      <section className="flex flex-wrap gap-1.5">
        {vector && (st.count ?? 0) > 0 && (
          <>
            <button type="button" className={btn} onClick={() => exportAs('geojson')}><Download className="w-3.5 h-3.5" /> GeoJSON</button>
            <button type="button" className={btn} onClick={() => exportAs('kml')}><Download className="w-3.5 h-3.5" /> KML</button>
          </>
        )}
        <button type="button" className={`${btn} text-[#B42318]`} onClick={() => { if (mine || !drawn || !shapes.length || window.confirm(`Remove "${def.title}" and its ${shapes.length} shapes? Save it as GeoJSON first if you need it.`)) engine.remove(id); }}>
          <Trash2 className="w-3.5 h-3.5" /> Remove from map
        </button>
      </section>
      {drawn && !mine && <p className="text-[11.5px] text-[#5A6B85]">Drawn layers are kept when you <strong>Save</strong> the map. Share links do not include them.</p>}
      {mine && <p className="text-[11.5px] text-[#5A6B85]">Removing it from the map keeps it in My data. Delete it there if you no longer need it.</p>}

      <details className="border-t border-[#E3EBF5] pt-3">
        <summary className="cursor-pointer text-[13px] font-bold text-[#071C41]">Source, licence and limitations</summary>
        <div className="mt-3"><LayerDetails def={def} /></div>
      </details>
    </div>
  );
};

/** name, notes and measurements of one drawn shape */
export const ShapeEditor: React.FC<{ engine: MapEngine; layerId: string; feature: Feature<Geometry>; isNew: boolean; onDone: () => void }> = ({ engine, layerId, feature, isNew, onDone }) => {
  const [name, setName] = useState(String(feature.get('name') || ''));
  const [notes, setNotes] = useState(String(feature.get('notes') || ''));
  useEffect(() => {
    setName(String(feature.get('name') || ''));
    setNotes(String(feature.get('notes') || ''));
    engine.setHighlight([feature]);
  }, [feature, engine]);
  const g = feature.getGeometry();
  const t = g?.getType();
  const layer = engine.get(layerId);
  const save = () => {
    feature.set('name', name.trim());
    feature.set('notes', notes.trim());
    feature.changed();
  };
  let measure = '';
  if (t === 'Polygon') measure = `Area ${fmtArea(getArea(g as Polygon) / 1e6)}, perimeter ${fmtLength(getLength(g as Polygon) / 1000)}`;
  else if (t === 'LineString') measure = `Length ${fmtLength(getLength(g as LineString) / 1000)}`;
  else if (t === 'Point') {
    const [lon, lat] = toLonLat((g as Point).getCoordinates());
    const u = toUtm36S(lon, lat);
    measure = `${lat.toFixed(6)}, ${lon.toFixed(6)} · UTM 36S ${Math.round(u.e)} E ${Math.round(u.n)} N`;
  }
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        save();
        onDone();
      }}
    >
      <p className="text-[12.5px] text-[#5A6B85]">{isNew ? 'Added to' : 'In'} <strong className="text-[#071C41]">{layer?.def.title || 'your layer'}</strong></p>
      <div>
        <label className={label} htmlFor="sh-name">Name</label>
        <input id="sh-name" autoFocus={isNew} className={input} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} onBlur={save} placeholder="Shown as a label on the map" />
      </div>
      <div>
        <label className={label} htmlFor="sh-notes">Notes</label>
        <textarea id="sh-notes" rows={3} className={input} value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} onBlur={save} placeholder="Anything worth recording about this place" />
      </div>
      {measure && <p className="text-[12.5px] font-mono text-[#33415C] bg-white border border-[#E3EBF5] px-2.5 py-2">{measure}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={btnPrimary}>Save</button>
        <button type="button" className={btn} onClick={() => engine.zoomToFeature(feature)}>Zoom to it</button>
        {g && t === 'Polygon' && <button type="button" className={btn} onClick={() => engine.setFocus(g, name.trim() || 'Selected area')} title="Whiten everything outside this area">Focus here</button>}
        <button type="button" className={`${btn} text-[#B42318]`} onClick={() => { engine.removeShape(layerId, feature); onDone(); }}>
          <Trash2 className="w-3.5 h-3.5" /> Delete
        </button>
      </div>
    </form>
  );
};


// ---------- "Show only": filter a layer by one of its fields ----------
const FilterForm: React.FC<{ engine: MapEngine; id: string; state: LayerState }> = ({ engine, id, state }) => {
  const fields = React.useMemo(() => engine.fields(id), [engine, id, state.count]);
  const [field, setField] = useState(state.filter?.field || '');
  const [op, setOp] = useState<FilterOp>(state.filter?.op || 'is');
  const [value, setValue] = useState(state.filter?.value || '');
  useEffect(() => {
    setField(state.filter?.field || '');
    setOp(state.filter?.op || 'is');
    setValue(state.filter?.value || '');
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const f = fields.find((x) => x.field === field);
  if (!fields.length) return null;
  const apply = (e: React.FormEvent) => {
    e.preventDefault();
    if (field && value.trim()) engine.setFilter(id, { field, op, value });
  };
  return (
    <section className="bg-white border border-[#E3EBF5] p-3 space-y-2">
      <p className="text-[13px] font-bold text-[#071C41]">Show only</p>
      <form onSubmit={apply} className="space-y-2">
        <label className="sr-only" htmlFor="flt-field">Field</label>
        <select id="flt-field" className={input} value={field} onChange={(e) => { setField(e.target.value); setValue(''); }}>
          <option value="">Choose a field…</option>
          {fields.map((x) => <option key={x.field} value={x.field}>{prettyKey(x.field)}</option>)}
        </select>
        {field && (
          <div className="grid grid-cols-[auto_1fr] gap-1.5">
            <label className="sr-only" htmlFor="flt-op">Condition</label>
            <select id="flt-op" className={`${input} w-auto`} value={op} onChange={(e) => setOp(e.target.value as FilterOp)}>
              {(Object.keys(FILTER_OPS) as FilterOp[]).filter((o) => f?.numeric || (o !== 'gt' && o !== 'lt')).map((o) => <option key={o} value={o}>{FILTER_OPS[o]}</option>)}
            </select>
            <label className="sr-only" htmlFor="flt-value">Value</label>
            {f && f.values.length > 0 && f.values.length <= 40 && (op === 'is' || op === 'isnot') ? (
              <select id="flt-value" className={input} value={value} onChange={(e) => setValue(e.target.value)}>
                <option value="">Choose…</option>
                {f.values.map((v) => <option key={v} value={v}>{v.replace(/_/g, ' ')}</option>)}
              </select>
            ) : (
              <input id="flt-value" className={input} value={value} onChange={(e) => setValue(e.target.value)} inputMode={f?.numeric ? 'decimal' : undefined} placeholder={f?.numeric ? 'a number' : 'text'} />
            )}
          </div>
        )}
        <div className="flex gap-1.5">
          <button type="submit" className={btnPrimary} disabled={!field || !value.trim()}>Apply</button>
          {state.filter && <button type="button" className={btn} onClick={() => { engine.setFilter(id, null); setValue(''); }}>Show all</button>}
        </div>
      </form>
      {state.filter && (
        <p className="text-[12px] text-[#5A6B85]">
          Showing <b className="text-[#071C41]">{(state.shown ?? 0).toLocaleString()}</b> of {(state.count ?? 0).toLocaleString()} features where {prettyKey(state.filter.field)} {FILTER_OPS[state.filter.op]} “{state.filter.value}”.
          {state.def.spec.kind === 'overpass' ? ' New areas you move to are filtered too.' : ''}
        </p>
      )}
    </section>
  );
};
