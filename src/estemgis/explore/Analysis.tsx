import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import Feature from 'ol/Feature';
import { LineString as OlLine, Point as OlPoint } from 'ol/geom';
import { fromLonLat } from 'ol/proj';
import type { Geometry } from 'ol/geom';
import type { Feature as GFeature, FeatureCollection, Geometry as GGeometry, Point as GPoint, Position } from 'geojson';
import distance from '@turf/distance';
import turfBbox from '@turf/bbox';
import voronoi from '@turf/voronoi';
import union from '@turf/union';
import difference from '@turf/difference';
import hexGrid from '@turf/hex-grid';
import { featureCollection, point } from '@turf/helpers';
import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import type { MapEngine } from './engine';
import { BufferTool, ElevationTool, PointsInPolygon, Section, ZoneSummary, fromGeo, toGeo, type Props } from './Tools';
import { areaKm2, bufferKm, fmtArea, isLine, isPoint, isPoly, overlap, representativePoint, type AnyFeature, type Poly } from '../lib/analysis';
import { elevationAt } from '../lib/connectors/live';
import { districtNames, placeShape } from './gazetteer';
import { btn, btnPrimary, input, label, Msg } from './ui';

// =====================================================================
// The Analysis tab: proximity (buffer, nearest distance, features within
// a distance, nearest-facility catchments), overlays (count, summary by
// district or TA, clip, combine two areas), patterns (hexagon density,
// field statistics) and terrain (area statistics, profiles).
// Everything runs in the browser on the features loaded on the map, and
// every result says how it was worked out and what it cannot tell you.
// =====================================================================

const n0 = (v: number) => Math.round(v).toLocaleString('en-US');
const n1 = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const n2 = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const nameOf = (f: AnyFeature, i: number) => String(f.properties?.name ?? f.properties?.Name ?? f.properties?.NAME ?? `Feature ${i + 1}`);
const LOADED_NOTE = 'Uses only the features loaded on the map. OpenStreetMap layers load for the area in view, so zoom out to cover your whole study area first, and remember OpenStreetMap is not a complete register.';
const STRAIGHT = 'Distances are straight lines on the curved earth ("as the crow flies"), not along roads or paths, so real travel distances are longer.';

/** colours for graded maps, light to dark */
const RAMP = ['#FFF3B0', '#FFD166', '#F4A259', '#E4572E', '#9E2A2B'];
/** class breaks (upper bounds) by quantiles, without repeats */
function quantileBreaks(values: number[], k = 5) {
  const s = [...values].sort((a, b) => a - b);
  const out: number[] = [];
  for (let i = 1; i < k; i++) {
    const v = s[Math.min(s.length - 1, Math.floor((i / k) * s.length))];
    if (!out.length || v > out[out.length - 1]) out.push(v);
  }
  if (out.length && out[out.length - 1] >= s[s.length - 1]) out.pop();
  return out;
}
function graded(values: number[], field: string) {
  const breaks = quantileBreaks(values);
  const colors = RAMP.slice(RAMP.length - (breaks.length + 1));
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const labels = colors.map((_, i) => {
    const a = i === 0 ? lo : breaks[i - 1] + 1;
    const b = i < breaks.length ? breaks[i] : hi;
    return a === b ? n0(a) : `${n0(a)}–${n0(b)}`;
  });
  return { field, breaks, colors, labels };
}

// ---------------- shared pickers ----------------
const useLayers = (engine: MapEngine, filter?: (id: string) => boolean) => engine.vectorLayerIds().filter((l) => l.count > 0 && l.id !== 'results' && (!filter || filter(l.id)));

const LayerSelect: React.FC<{ id: string; text: string; value: string; onChange: (v: string) => void; layers: { id: string; title: string; count: number }[] }> = ({ id, text, value, onChange, layers }) => (
  <div>
    <label className={label} htmlFor={id}>{text}</label>
    <select id={id} className={input} value={value} onChange={(e) => onChange(e.target.value)}>
      {layers.length === 0 && <option value="">No feature layers on the map</option>}
      {layers.map((l) => (
        <option key={l.id} value={l.id}>{l.title} ({l.count.toLocaleString()})</option>
      ))}
    </select>
  </div>
);

type AreaKind = 'selected' | 'drawn' | 'drawn2' | 'district' | 'malawi';
interface AreaPick {
  ui: React.ReactNode;
  get: () => Promise<{ f: Poly; label: string } | string>;
}
let districtCache: string[] | null = null;
function useArea(engine: MapEngine, selected: Feature<Geometry> | null, id: string, text = 'Area', kinds: AreaKind[] = ['selected', 'drawn', 'district']): AreaPick {
  const [kind, setKind] = useState<AreaKind>(kinds[0]);
  const [district, setDistrict] = useState('');
  const [list, setList] = useState<string[]>(districtCache || []);
  useEffect(() => {
    if (districtCache) return;
    districtNames()
      .then((d) => {
        districtCache = d.map((x) => x.name).sort();
        setList(districtCache);
      })
      .catch(() => setList([]));
  }, []);
  const names: Record<AreaKind, string> = { selected: 'The selected feature', drawn: 'My newest drawn polygon', drawn2: 'My second newest drawn polygon', district: 'A district', malawi: 'All of Malawi' };
  const ui = (
    <div className="space-y-1.5">
      <label className={label} htmlFor={id}>{text}</label>
      <select id={id} className={input} value={kind} onChange={(e) => setKind(e.target.value as AreaKind)}>
        {kinds.map((k) => <option key={k} value={k}>{names[k]}</option>)}
      </select>
      {kind === 'district' && (
        <select aria-label={`${text}: district`} className={input} value={district} onChange={(e) => setDistrict(e.target.value)}>
          <option value="">Choose a district…</option>
          {list.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
      )}
    </div>
  );
  const get = async (): Promise<{ f: Poly; label: string } | string> => {
    if (kind === 'selected') {
      if (!selected) return 'Click an area on the map first (a district, a TA or one of your polygons).';
      const g = toGeo(selected);
      return isPoly(g) ? { f: g, label: String(selected.get('name') || 'the selected area') } : 'The selected feature is not an area. Click a polygon on the map.';
    }
    if (kind === 'drawn' || kind === 'drawn2') {
      const ps = engine.sketch.getFeatures().filter((f) => f.getGeometry()?.getType() === 'Polygon');
      const f = ps[ps.length - (kind === 'drawn' ? 1 : 2)];
      if (!f) return kind === 'drawn' ? 'Draw a polygon first (Tools → Measure and draw → Area).' : 'Draw two polygons first.';
      return { f: toGeo(f) as Poly, label: kind === 'drawn' ? 'your newest drawn polygon' : 'your second newest drawn polygon' };
    }
    if (kind === 'malawi') {
      const r = await fetch('/estemgis/data/mwi_adm0.geojson');
      const fc = (await r.json()) as FeatureCollection;
      const f = fc.features[0] as AnyFeature;
      return isPoly(f) ? { f, label: 'Malawi' } : 'The Malawi boundary could not be loaded.';
    }
    if (!district) return 'Choose a district.';
    const g = await placeShape('District', district);
    if (!g || (g.type !== 'Polygon' && g.type !== 'MultiPolygon')) return 'That district boundary could not be loaded.';
    return { f: { type: 'Feature', properties: { name: district }, geometry: g } as Poly, label: `${district} district` };
  };
  return { ui, get };
}

/** representative points of a layer's features, with names */
function pointsOf(engine: MapEngine, id: string) {
  return engine
    .vectorFeatures(id)
    .map(toGeo)
    .map((f, i) => ({ f, name: nameOf(f, i), p: representativePoint(f) }))
    .filter((x): x is { f: AnyFeature; name: string; p: Position } => !!x.p);
}
const titleOf = (engine: MapEngine, id: string) => engine.vectorLayerIds().find((l) => l.id === id)?.title || id;
const olFeature = (g: GFeature<GGeometry>, props: Record<string, unknown>) => {
  const f = fromGeo(g);
  f.setProperties(props);
  return f;
};

/** a simple bar list (category counts or a histogram) */
const Bars: React.FC<{ rows: { label: string; value: number }[]; unit?: string }> = ({ rows, unit = '' }) => {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-1 text-[12px]">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_auto] items-center gap-2">
          <span className="truncate" title={r.label}>{r.label}</span>
          <span className="h-3 bg-[#E3EBF5]"><span className="block h-3 bg-[#0690CF]" style={{ width: `${(r.value / max) * 100}%` }} /></span>
          <span className="font-mono text-right">{n0(r.value)}{unit}</span>
        </li>
      ))}
    </ul>
  );
};

const Stat: React.FC<{ k: string; v: string }> = ({ k, v }) => (
  <div className="border border-[#E3EBF5] bg-white px-2.5 py-1.5">
    <div className="text-[11.5px] text-[#5A6B85]">{k}</div>
    <div className="font-semibold text-[15px]">{v}</div>
  </div>
);

// ---------------- 1. nearest distance ----------------
const NearestTool: React.FC<Props> = ({ engine, show, version }) => {
  const layers = useLayers(engine);
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [km, setKm] = useState('5');
  const [err, setErr] = useState('');
  void version;
  const run = () => {
    setErr('');
    const ia = a || layers[0]?.id;
    const ib = b || layers[1]?.id || layers[0]?.id;
    if (!ia || !ib) return setErr('Put at least one feature layer on the map.');
    const A = pointsOf(engine, ia);
    const B = pointsOf(engine, ib);
    if (!A.length || !B.length) return setErr('Both layers need features loaded on the map.');
    if (A.length * B.length > 6_000_000) return setErr(`That is ${n0(A.length)} × ${n0(B.length)} pairs, too many for the browser. Zoom in or filter a layer first.`);
    const same = ia === ib;
    const rows = A.map(({ f, name, p }, i) => {
      let best = Infinity;
      let bj = -1;
      for (let j = 0; j < B.length; j++) {
        if (same && i === j) continue;
        const d = distance(p, B[j].p, { units: 'kilometers' });
        if (d < best) {
          best = d;
          bj = j;
        }
      }
      return { f, name, p, to: B[bj], km: best };
    }).filter((r) => r.to && Number.isFinite(r.km));
    if (!rows.length) return setErr('No pairs could be measured.');
    const limit = Number(km) || 0;
    const kms = rows.map((r) => r.km);
    const beyond = limit ? rows.filter((r) => r.km > limit).length : 0;
    const lines = rows.map((r) => {
      const g = new OlLine([fromLonLat(r.p), fromLonLat(r.to.p)]);
      return new Feature({ geometry: g, name: r.name, nearest: r.to.name, distance_km: Math.round(r.km * 100) / 100 });
    });
    const ta = titleOf(engine, ia);
    const tb = titleOf(engine, ib);
    engine.addAnalysisLayer(`Nearest: ${ta} → ${tb}`, lines as Feature<Geometry>[], {
      color: '#7C3AED',
      description: `For each feature of ${ta}, a straight line to the nearest feature of ${tb}, with the distance in km.`,
      limitations: `${STRAIGHT} ${LOADED_NOTE}`,
    });
    const far = [...rows].sort((x, y) => y.km - x.km);
    show({
      title: `Distance to the nearest ${tb}`,
      body: (
        <div className="space-y-3 text-[13px]">
          <p>From each of {n0(rows.length)} features of <strong>{ta}</strong> to the nearest of {n0(B.length)} features of <strong>{tb}</strong>.</p>
          <div className="grid grid-cols-2 gap-1.5">
            <Stat k="Average" v={`${n1(kms.reduce((s, x) => s + x, 0) / kms.length)} km`} />
            <Stat k="Median" v={`${n1(median(kms))} km`} />
            <Stat k="Shortest" v={`${n2(Math.min(...kms))} km`} />
            <Stat k="Longest" v={`${n1(Math.max(...kms))} km`} />
          </div>
          {limit > 0 && (
            <p><strong>{n0(beyond)}</strong> ({((beyond / rows.length) * 100).toFixed(1)}%) are more than {limit} km from the nearest {tb}.</p>
          )}
          <p className="font-semibold">Farthest first</p>
          <table className="w-full text-[12px]">
            <thead><tr className="text-left text-[#5A6B85] border-b border-[#D6E4F3]"><th className="py-1">From</th><th className="py-1">Nearest</th><th className="py-1 text-right">km</th></tr></thead>
            <tbody>
              {far.slice(0, 40).map((r, i) => (
                <tr key={i} className="border-b border-[#EEF3F9]"><td className="py-1 pr-2">{r.name}</td><td className="py-1 pr-2">{r.to.name}</td><td className="py-1 text-right font-mono">{n1(r.km)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      ),
      csv: { name: 'nearest-distance.csv', rows: [['from', 'lon', 'lat', 'nearest', 'nearest_lon', 'nearest_lat', 'distance_km'], ...far.map((r) => [r.name, r.p[0].toFixed(6), r.p[1].toFixed(6), r.to.name, r.to.p[0].toFixed(6), r.to.p[1].toFixed(6), r.km.toFixed(3)])] },
      note: `${STRAIGHT} Lines and areas are measured from their centre point. ${LOADED_NOTE}`,
    });
  };
  return (
    <>
      <p className="text-[12.5px] text-[#5A6B85]">How far is each feature from the nearest feature of another layer? For example, each school from the nearest health facility.</p>
      <LayerSelect id="nr-a" text="From each feature of" value={a} onChange={setA} layers={layers} />
      <LayerSelect id="nr-b" text="To the nearest feature of" value={b || layers[1]?.id || ''} onChange={setB} layers={layers} />
      <div>
        <label className={label} htmlFor="nr-km">Flag those farther than (km)</label>
        <input id="nr-km" className={input} inputMode="decimal" value={km} onChange={(e) => setKm(e.target.value)} />
      </div>
      <button type="button" className={btnPrimary} onClick={run}>Measure distances</button>
      {err && <Msg tone="error">{err}</Msg>}
    </>
  );
};

// ---------------- 2. features within a distance ----------------
const WithinTool: React.FC<Props> = ({ engine, show, version }) => {
  const layers = useLayers(engine);
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [km, setKm] = useState('1');
  const [mode, setMode] = useState<'within' | 'beyond'>('within');
  const [err, setErr] = useState('');
  void version;
  const run = () => {
    setErr('');
    const ia = a || layers[0]?.id;
    const ib = b || layers[1]?.id || layers[0]?.id;
    const d = Number(km);
    if (!ia || !ib) return setErr('Put at least one feature layer on the map.');
    if (!(d > 0) || d > 200) return setErr('Enter a distance between 0 and 200 km.');
    const near = engine.vectorFeatures(ib).map(toGeo);
    if (near.length > 4000) return setErr(`${n0(near.length)} features is too many to buffer in the browser. Zoom in or filter that layer first.`);
    const zones = near.map((f) => bufferKm(f, d)).filter((z): z is Poly => !!z).map((z) => ({ z, bb: turfBbox(z) }));
    if (!zones.length) return setErr('No distance zones could be made from that layer.');
    const A = pointsOf(engine, ia);
    const hit = A.filter(({ p }) => {
      const inside = zones.some(({ z, bb }) => p[0] >= bb[0] && p[0] <= bb[2] && p[1] >= bb[1] && p[1] <= bb[3] && booleanPointInPolygon(p, z));
      return mode === 'within' ? inside : !inside;
    });
    const ta = titleOf(engine, ia);
    const tb = titleOf(engine, ib);
    const word = mode === 'within' ? `within ${d} km of` : `more than ${d} km from`;
    if (hit.length) {
      engine.addAnalysisLayer(`${ta} ${word} ${tb}`, hit.map(({ f }) => olFeature(f as GFeature<GGeometry>, { ...(f.properties || {}) })), {
        color: mode === 'within' ? '#0E9F6E' : '#C2410C',
        label: hit.length <= 300,
        description: `Features of ${ta} whose centre is ${word} any feature of ${tb}.`,
        limitations: `${STRAIGHT} ${LOADED_NOTE}`,
      });
    }
    show({
      title: `${ta} ${word} ${tb}`,
      body: (
        <div className="space-y-2 text-[13px]">
          <p><strong className="text-[22px] font-display">{n0(hit.length)}</strong> of {n0(A.length)} features of <strong>{ta}</strong> ({A.length ? ((hit.length / A.length) * 100).toFixed(1) : 0}%) are {word} <strong>{tb}</strong>.</p>
          {hit.length > 0 && <p className="text-[12.5px] text-[#5A6B85]">They are on the map as a new layer you can download or style.</p>}
        </div>
      ),
      csv: { name: 'within-distance.csv', rows: [['name', 'lon', 'lat'], ...hit.map(({ name, p }) => [name, p[0].toFixed(6), p[1].toFixed(6)])] },
      note: `${STRAIGHT} Features of the first layer are tested by their centre point. ${LOADED_NOTE}`,
    });
  };
  return (
    <>
      <p className="text-[12.5px] text-[#5A6B85]">Find features close to (or far from) another layer. For example, buildings within 1 km of a river, or villages more than 5 km from a health facility.</p>
      <LayerSelect id="wd-a" text="Find features of" value={a} onChange={setA} layers={layers} />
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className={label} htmlFor="wd-mode">That are</label>
          <select id="wd-mode" className={input} value={mode} onChange={(e) => setMode(e.target.value as 'within' | 'beyond')}>
            <option value="within">Within</option>
            <option value="beyond">Farther than</option>
          </select>
        </div>
        <div>
          <label className={label} htmlFor="wd-km">Distance (km)</label>
          <input id="wd-km" className={input} inputMode="decimal" value={km} onChange={(e) => setKm(e.target.value)} />
        </div>
      </div>
      <LayerSelect id="wd-b" text="Of any feature of" value={b || layers[1]?.id || ''} onChange={setB} layers={layers} />
      <button type="button" className={btnPrimary} onClick={run}>Find features</button>
      {err && <Msg tone="error">{err}</Msg>}
    </>
  );
};

// ---------------- 3. nearest-facility catchments ----------------
const CatchmentTool: React.FC<Props> = ({ engine, selected, show, version }) => {
  const layers = useLayers(engine);
  const [a, setA] = useState('');
  const [c, setC] = useState('');
  const area = useArea(engine, selected, 'ct-area', 'Inside', ['malawi', 'district', 'selected', 'drawn']);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  void version;
  const run = async () => {
    setErr('');
    const ia = a || layers[0]?.id;
    if (!ia) return setErr('Put a layer of points (for example Health facilities) on the map.');
    setBusy(true);
    try {
      const ar = await area.get();
      if (typeof ar === 'string') return setErr(ar);
      const bound = ar.f;
      const P = pointsOf(engine, ia).filter(({ p }) => booleanPointInPolygon(p, bound));
      // one point per location (two facilities at the same spot share a catchment)
      const seen = new Set<string>();
      const pts = P.filter(({ p }) => {
        const k = `${p[0].toFixed(6)},${p[1].toFixed(6)}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
      if (pts.length < 2) return setErr(`Fewer than two features of that layer are inside ${ar.label}.`);
      if (pts.length > 6000) return setErr('More than 6,000 points: choose a smaller area.');
      const bb = turfBbox(bound);
      const cells = voronoi(featureCollection(pts.map(({ p, name }) => point(p, { name }))) as FeatureCollection<GPoint>, { bbox: [bb[0] - 0.01, bb[1] - 0.01, bb[2] + 0.01, bb[3] + 0.01] });
      const counted = c ? pointsOf(engine, c) : [];
      const out: { name: string; f: Poly; km2: number; count: number }[] = [];
      cells.features.forEach((cell, i) => {
        if (!cell?.geometry) return;
        const clip = overlap(cell as Poly, bound);
        if (!clip) return;
        const count = counted.length ? counted.filter(({ p }) => booleanPointInPolygon(p, clip)).length : 0;
        out.push({ name: pts[i].name, f: clip, km2: areaKm2(clip), count });
      });
      const ta = titleOf(engine, ia);
      const tc = c ? titleOf(engine, c) : '';
      const feats = out.map((o) => olFeature(o.f as GFeature<GGeometry>, { name: o.name, area_km2: Math.round(o.km2 * 10) / 10, ...(c ? { count: o.count } : {}) }));
      engine.addAnalysisLayer(`Catchments of ${ta}`, feats, {
        color: '#0690CF',
        graded: c ? graded(out.map((o) => o.count), 'count') : undefined,
        label: out.length <= 150,
        description: `The part of ${ar.label} that is nearer, in a straight line, to each feature of ${ta} than to any other${c ? `, with the number of ${tc} in each` : ''}.`,
        limitations: `Nearest by straight line (Voronoi / Thiessen areas). People do not always use the nearest facility, and rivers, roads and hills change real access. ${LOADED_NOTE}`,
      });
      const sorted = [...out].sort((x, y) => (c ? y.count - x.count : y.km2 - x.km2));
      show({
        title: `Catchments of ${ta}`,
        body: (
          <div className="space-y-2 text-[13px]">
            <p>{n0(out.length)} catchments inside {ar.label}. Each is the land nearer to that feature than to any other.</p>
            <div className="grid grid-cols-2 gap-1.5">
              <Stat k="Average size" v={fmtArea(out.reduce((s, o) => s + o.km2, 0) / out.length)} />
              <Stat k="Largest" v={fmtArea(Math.max(...out.map((o) => o.km2)))} />
            </div>
            <table className="w-full text-[12px]">
              <thead><tr className="text-left text-[#5A6B85] border-b border-[#D6E4F3]"><th className="py-1">Feature</th><th className="py-1 text-right">km²</th>{c && <th className="py-1 text-right">{tc}</th>}</tr></thead>
              <tbody>
                {sorted.slice(0, 40).map((o, i) => (
                  <tr key={i} className="border-b border-[#EEF3F9]"><td className="py-1 pr-2">{o.name}</td><td className="py-1 text-right font-mono">{n1(o.km2)}</td>{c && <td className="py-1 text-right font-mono">{n0(o.count)}</td>}</tr>
                ))}
              </tbody>
            </table>
          </div>
        ),
        csv: { name: 'catchments.csv', rows: [['name', 'area_km2', ...(c ? ['count'] : [])], ...sorted.map((o) => [o.name, o.km2.toFixed(2), ...(c ? [o.count] : [])])] },
        note: `Straight-line nearest areas (Voronoi). ${LOADED_NOTE}`,
      });
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <p className="text-[12.5px] text-[#5A6B85]">Divide an area into the land nearest to each facility, and optionally count another layer in each. For example, schools in each health facility's catchment.</p>
      <LayerSelect id="ct-a" text="Facilities (points)" value={a} onChange={setA} layers={layers} />
      {area.ui}
      <div>
        <label className={label} htmlFor="ct-c">Count in each catchment (optional)</label>
        <select id="ct-c" className={input} value={c} onChange={(e) => setC(e.target.value)}>
          <option value="">Nothing</option>
          {layers.map((l) => <option key={l.id} value={l.id}>{l.title} ({l.count.toLocaleString()})</option>)}
        </select>
      </div>
      <button type="button" className={btnPrimary} onClick={run} disabled={busy}>{busy ? 'Working…' : 'Make catchments'}</button>
      {err && <Msg tone="error">{err}</Msg>}
    </>
  );
};

// ---------------- 4. hexagon density ----------------
const DensityTool: React.FC<Props> = ({ engine, selected, show, version }) => {
  const layers = useLayers(engine);
  const [a, setA] = useState('');
  const [size, setSize] = useState('5');
  const area = useArea(engine, selected, 'hx-area', 'Over', ['malawi', 'district', 'selected', 'drawn']);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  void version;
  const run = async () => {
    setErr('');
    const ia = a || layers[0]?.id;
    const side = Number(size);
    if (!ia) return setErr('Put a feature layer on the map.');
    if (!(side >= 0.1 && side <= 100)) return setErr('Choose a hexagon size between 0.1 and 100 km.');
    setBusy(true);
    try {
      const ar = await area.get();
      if (typeof ar === 'string') return setErr(ar);
      const P = pointsOf(engine, ia).filter(({ p }) => booleanPointInPolygon(p, ar.f));
      if (!P.length) return setErr(`No features of that layer are inside ${ar.label}.`);
      const bb = turfBbox(ar.f);
      // rough number of cells before making them
      const wKm = distance([bb[0], bb[1]], [bb[2], bb[1]], { units: 'kilometers' });
      const hKm = distance([bb[0], bb[1]], [bb[0], bb[3]], { units: 'kilometers' });
      const est = (wKm * hKm) / (2.6 * side * side);
      if (est > 40000) return setErr(`That would be about ${n0(est)} hexagons. Choose a larger size or a smaller area.`);
      const grid = hexGrid(bb as [number, number, number, number], side, { units: 'kilometers' });
      // bucket the hexagons by their bounding boxes so each point checks only a few
      const cells = grid.features.map((h) => ({ h, bb: turfBbox(h), count: 0 }));
      const step = Math.max((bb[2] - bb[0]) / 200, (side / 111) * 2);
      const key = (x: number, y: number) => `${Math.floor((x - bb[0]) / step)},${Math.floor((y - bb[1]) / step)}`;
      const buckets = new Map<string, number[]>();
      cells.forEach((c, i) => {
        for (let x = Math.floor((c.bb[0] - bb[0]) / step); x <= Math.floor((c.bb[2] - bb[0]) / step); x++)
          for (let y = Math.floor((c.bb[1] - bb[1]) / step); y <= Math.floor((c.bb[3] - bb[1]) / step); y++) {
            const k = `${x},${y}`;
            if (!buckets.has(k)) buckets.set(k, []);
            buckets.get(k)!.push(i);
          }
      });
      for (const { p } of P) {
        const cand = buckets.get(key(p[0], p[1])) || [];
        const hit = cand.find((i) => booleanPointInPolygon(p, cells[i].h));
        if (hit !== undefined) cells[hit].count++;
      }
      const used = cells.filter((c) => c.count > 0);
      const ta = titleOf(engine, ia);
      const hexKm2 = 2.598 * side * side;
      const feats = used.map((c) => olFeature(c.h as GFeature<GGeometry>, { count: c.count, per_km2: Math.round((c.count / hexKm2) * 1000) / 1000 }));
      engine.addAnalysisLayer(`Density of ${ta} (${side} km hexagons)`, feats, {
        graded: graded(used.map((c) => c.count), 'count'),
        description: `The number of ${ta} in each hexagon (side ${side} km, about ${fmtArea(hexKm2)}) over ${ar.label}. Empty hexagons are not drawn.`,
        limitations: `Counts depend on how completely the layer is mapped: an empty area may simply be unmapped. ${LOADED_NOTE}`,
      });
      const top = [...used].sort((x, y) => y.count - x.count).slice(0, 15);
      show({
        title: `Density of ${ta}`,
        body: (
          <div className="space-y-2 text-[13px]">
            <p>{n0(P.length)} features in {n0(used.length)} hexagons of about {fmtArea(hexKm2)} each, over {ar.label}.</p>
            <div className="grid grid-cols-2 gap-1.5">
              <Stat k="Busiest hexagon" v={n0(top[0].count)} />
              <Stat k="Average (non-empty)" v={n1(P.length / used.length)} />
            </div>
            <p className="font-semibold">Busiest hexagons</p>
            <Bars rows={top.map((c) => { const p = representativePoint(c.h as AnyFeature) || [0, 0]; return { label: `${p[1].toFixed(3)}, ${p[0].toFixed(3)}`, value: c.count }; })} />
            <p className="text-[12px] text-[#5A6B85]">Click a hexagon on the map to see its count.</p>
          </div>
        ),
        csv: { name: 'hexagon-density.csv', rows: [['centre_lat', 'centre_lon', 'count', 'per_km2'], ...[...used].sort((x, y) => y.count - x.count).map((c) => { const p = representativePoint(c.h as AnyFeature) || [0, 0]; return [p[1].toFixed(5), p[0].toFixed(5), c.count, (c.count / hexKm2).toFixed(4)]; })] },
        note: `Lines and areas count where their centre point falls. ${LOADED_NOTE}`,
      });
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <p className="text-[12.5px] text-[#5A6B85]">See where features cluster: counts them in a grid of hexagons and shades each by its count.</p>
      <LayerSelect id="hx-a" text="Layer" value={a} onChange={setA} layers={layers} />
      {area.ui}
      <div>
        <label className={label} htmlFor="hx-size">Hexagon size (side, km)</label>
        <input id="hx-size" className={input} inputMode="decimal" value={size} onChange={(e) => setSize(e.target.value)} />
      </div>
      <button type="button" className={btnPrimary} onClick={run} disabled={busy}>{busy ? 'Working…' : 'Map density'}</button>
      {err && <Msg tone="error">{err}</Msg>}
    </>
  );
};

// ---------------- 5. clip a layer to an area ----------------
const ClipTool: React.FC<Props> = ({ engine, selected, show, version }) => {
  const layers = useLayers(engine);
  const [a, setA] = useState('');
  const area = useArea(engine, selected, 'cl-area', 'To the area', ['selected', 'drawn', 'district']);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  void version;
  const run = async () => {
    setErr('');
    const ia = a || layers[0]?.id;
    if (!ia) return setErr('Put a feature layer on the map.');
    setBusy(true);
    try {
      const ar = await area.get();
      if (typeof ar === 'string') return setErr(ar);
      const bb = turfBbox(ar.f);
      const inBox = (p: Position) => p[0] >= bb[0] && p[0] <= bb[2] && p[1] >= bb[1] && p[1] <= bb[3];
      const out: Feature<Geometry>[] = [];
      let polys = 0;
      for (const f of engine.vectorFeatures(ia).map(toGeo)) {
        if (isPoint(f)) {
          const p = (f.geometry as GPoint).coordinates;
          if (inBox(p) && booleanPointInPolygon(p, ar.f)) out.push(olFeature(f as GFeature<GGeometry>, { ...(f.properties || {}) }));
        } else if (isPoly(f)) {
          const o = overlap(f, ar.f);
          if (o) {
            polys++;
            out.push(olFeature(o as GFeature<GGeometry>, { ...(f.properties || {}), clipped_km2: Math.round(areaKm2(o) * 100) / 100 }));
          }
        } else if (isLine(f)) {
          const coords = (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : (f.geometry as { coordinates: Position[][] }).coordinates).flat();
          if (coords.some((p) => inBox(p) && booleanPointInPolygon(p, ar.f))) out.push(olFeature(f as GFeature<GGeometry>, { ...(f.properties || {}) }));
        }
      }
      const ta = titleOf(engine, ia);
      if (out.length)
        engine.addAnalysisLayer(`${ta} in ${ar.label}`, out, {
          color: '#0E9F6E',
          description: `The features of ${ta} inside ${ar.label}. Areas are cut to the boundary; lines are kept whole when any of their points is inside.`,
          limitations: LOADED_NOTE,
        });
      show({
        title: `${ta} in ${ar.label}`,
        body: (
          <div className="space-y-2 text-[13px]">
            <p><strong className="text-[22px] font-display">{n0(out.length)}</strong> features of <strong>{ta}</strong> are inside {ar.label}{polys ? ` (${n0(polys)} areas cut to the boundary)` : ''}.</p>
            {out.length > 0 && <p className="text-[12.5px] text-[#5A6B85]">They are on the map as a new layer. Open it in the layer list to download it as GeoJSON or KML.</p>}
          </div>
        ),
        note: LOADED_NOTE,
      });
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <p className="text-[12.5px] text-[#5A6B85]">Keep only the part of a layer inside an area, as a new layer you can download. For example, roads in Zomba district.</p>
      <LayerSelect id="cl-a" text="Layer" value={a} onChange={setA} layers={layers} />
      {area.ui}
      <button type="button" className={btnPrimary} onClick={run} disabled={busy}>{busy ? 'Working…' : 'Clip'}</button>
      {err && <Msg tone="error">{err}</Msg>}
    </>
  );
};

// ---------------- 6. combine two areas ----------------
const CombineTool: React.FC<Props> = ({ engine, selected, show }) => {
  const first = useArea(engine, selected, 'cb-a', 'First area', ['selected', 'drawn', 'drawn2', 'district']);
  const second = useArea(engine, selected, 'cb-b', 'Second area', ['drawn', 'drawn2', 'district', 'selected']);
  const [op, setOp] = useState<'overlap' | 'merge' | 'difference'>('overlap');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const run = async () => {
    setErr('');
    setBusy(true);
    try {
      const A = await first.get();
      if (typeof A === 'string') return setErr(`First area: ${A}`);
      const B = await second.get();
      if (typeof B === 'string') return setErr(`Second area: ${B}`);
      const fc = featureCollection([A.f, B.f]) as FeatureCollection<Poly['geometry']>;
      const r = (op === 'overlap' ? overlap(A.f, B.f) : op === 'merge' ? union(fc) : difference(fc)) as Poly | null;
      const words = { overlap: `Overlap of ${A.label} and ${B.label}`, merge: `${A.label} and ${B.label} merged`, difference: `${A.label} outside ${B.label}` };
      if (!r) {
        show({ title: words[op], body: <p className="text-[13.5px]">{op === 'overlap' ? 'The two areas do not overlap.' : 'Nothing is left: the first area lies wholly inside the second.'}</p> });
        return;
      }
      const ka = areaKm2(A.f);
      const kb = areaKm2(B.f);
      const kr = areaKm2(r);
      engine.addAnalysisLayer(words[op], [olFeature(r as GFeature<GGeometry>, { name: words[op], area_km2: Math.round(kr * 100) / 100 })], {
        color: '#B45309',
        label: true,
        description: `${words[op]}, worked out from the two boundaries.`,
        limitations: 'Only as accurate as the two boundaries used.',
      });
      show({
        title: words[op],
        body: (
          <div className="text-[13px] space-y-1.5">
            <p>Result: <strong>{fmtArea(kr)}</strong></p>
            <p>First area {fmtArea(ka)}, second area {fmtArea(kb)}.</p>
            {op === 'overlap' && <p>The overlap is {((kr / ka) * 100).toFixed(1)}% of the first and {((kr / kb) * 100).toFixed(1)}% of the second.</p>}
            {op === 'difference' && <p>{((kr / ka) * 100).toFixed(1)}% of the first area lies outside the second.</p>}
          </div>
        ),
      });
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <p className="text-[12.5px] text-[#5A6B85]">The shared part of two areas, both merged into one, or the part of the first outside the second. For example, how much of a project area lies in each district.</p>
      {first.ui}
      {second.ui}
      <div>
        <label className={label} htmlFor="cb-op">Result</label>
        <select id="cb-op" className={input} value={op} onChange={(e) => setOp(e.target.value as 'overlap' | 'merge' | 'difference')}>
          <option value="overlap">Overlap (the shared part)</option>
          <option value="merge">Merge (both together)</option>
          <option value="difference">Difference (first minus second)</option>
        </select>
      </div>
      <button type="button" className={btnPrimary} onClick={run} disabled={busy}>{busy ? 'Working…' : 'Combine'}</button>
      {err && <Msg tone="error">{err}</Msg>}
    </>
  );
};

// ---------------- 7. field statistics ----------------
const SKIP = new Set(['geometry', 'id', '@id', 'fid', 'osm_id', 'measure', 'kind', 'district']);
const FieldStats: React.FC<Props> = ({ engine, show, version }) => {
  const layers = useLayers(engine);
  const [a, setA] = useState('');
  const [field, setField] = useState('');
  const [err, setErr] = useState('');
  void version;
  const ia = a || layers[0]?.id || '';
  const fields = (() => {
    const keys = new Map<string, number>();
    engine.vectorFeatures(ia).slice(0, 400).forEach((f) => Object.entries(f.getProperties()).forEach(([k, v]) => !SKIP.has(k) && v !== null && v !== undefined && v !== '' && typeof v !== 'object' && keys.set(k, (keys.get(k) || 0) + 1)));
    return [...keys.entries()].sort((x, y) => y[1] - x[1]).map(([k]) => k);
  })();
  const run = () => {
    setErr('');
    const fld = field && fields.includes(field) ? field : fields[0];
    if (!ia || !fld) return setErr('Choose a layer whose features have attributes.');
    const vals = engine.vectorFeatures(ia).map((f) => f.get(fld));
    const present = vals.filter((v) => v !== null && v !== undefined && v !== '');
    const nums = present.map((v) => (typeof v === 'number' ? v : Number(String(v).replace(/,/g, '')))).filter((v) => Number.isFinite(v));
    const numeric = present.length > 0 && nums.length / present.length >= 0.8;
    const ta = titleOf(engine, ia);
    if (numeric) {
      const sum = nums.reduce((s, x) => s + x, 0);
      const mean = sum / nums.length;
      const sd = Math.sqrt(nums.reduce((s, x) => s + (x - mean) ** 2, 0) / nums.length);
      const lo = Math.min(...nums);
      const hi = Math.max(...nums);
      const bins = 8;
      const w = (hi - lo) / bins || 1;
      const hist = Array.from({ length: bins }, (_, i) => ({ label: `${n1(lo + i * w)}–${n1(lo + (i + 1) * w)}`, value: 0 }));
      nums.forEach((x) => hist[Math.min(bins - 1, Math.floor((x - lo) / w))].value++);
      show({
        title: `${fld} in ${ta}`,
        body: (
          <div className="space-y-3 text-[13px]">
            <div className="grid grid-cols-2 gap-1.5">
              <Stat k="Features with a value" v={`${n0(nums.length)} of ${n0(vals.length)}`} />
              <Stat k="Sum" v={n2(sum)} />
              <Stat k="Average" v={n2(mean)} />
              <Stat k="Median" v={n2(median(nums))} />
              <Stat k="Smallest" v={n2(lo)} />
              <Stat k="Largest" v={n2(hi)} />
              <Stat k="Standard deviation" v={n2(sd)} />
            </div>
            <p className="font-semibold">Spread of values</p>
            <Bars rows={hist} />
          </div>
        ),
        csv: { name: 'field-statistics.csv', rows: [['statistic', 'value'], ['count', nums.length], ['missing', vals.length - nums.length], ['sum', sum], ['mean', mean], ['median', median(nums)], ['min', lo], ['max', hi], ['std_dev', sd]] },
        note: LOADED_NOTE,
      });
    } else {
      const counts = new Map<string, number>();
      present.forEach((v) => counts.set(String(v), (counts.get(String(v)) || 0) + 1));
      const rows = [...counts.entries()].sort((x, y) => y[1] - x[1]);
      show({
        title: `${fld} in ${ta}`,
        body: (
          <div className="space-y-3 text-[13px]">
            <p>{n0(present.length)} of {n0(vals.length)} features have a value, in {n0(rows.length)} different values.</p>
            <Bars rows={rows.slice(0, 25).map(([k, v]) => ({ label: k, value: v }))} />
            {rows.length > 25 && <p className="text-[12px] text-[#5A6B85]">And {n0(rows.length - 25)} more values (all in the CSV).</p>}
          </div>
        ),
        csv: { name: 'field-values.csv', rows: [['value', 'count'], ...rows.map(([k, v]) => [k, v])] },
        note: LOADED_NOTE,
      });
    }
  };
  return (
    <>
      <p className="text-[12.5px] text-[#5A6B85]">Summarise one attribute of a layer: totals and averages for numbers, counts for categories (for example health facilities by type).</p>
      <LayerSelect id="fs-a" text="Layer" value={a} onChange={(v) => { setA(v); setField(''); }} layers={layers} />
      <div>
        <label className={label} htmlFor="fs-f">Field</label>
        <select id="fs-f" className={input} value={field || fields[0] || ''} onChange={(e) => setField(e.target.value)}>
          {fields.length === 0 && <option value="">No attributes</option>}
          {fields.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
      </div>
      <button type="button" className={btnPrimary} onClick={run}>Summarise</button>
      {err && <Msg tone="error">{err}</Msg>}
    </>
  );
};

// ---------------- 8. terrain statistics for an area ----------------
const TerrainStats: React.FC<Props> = ({ engine, selected, show }) => {
  const area = useArea(engine, selected, 'tr-area', 'Area', ['selected', 'drawn', 'district']);
  const [below, setBelow] = useState('');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const run = async () => {
    setErr('');
    setBusy('Loading the area…');
    try {
      const ar = await area.get();
      if (typeof ar === 'string') return setErr(ar);
      const bb = turfBbox(ar.f);
      const km2 = areaKm2(ar.f);
      // about 500 sample points spread evenly over the area
      const boxKm2 = distance([bb[0], bb[1]], [bb[2], bb[1]], { units: 'kilometers' }) * distance([bb[0], bb[1]], [bb[0], bb[3]], { units: 'kilometers' });
      const steps = Math.max(8, Math.round(Math.sqrt(500 * (boxKm2 / Math.max(km2, 0.0001)))));
      const pts: Position[] = [];
      for (let i = 0; i < steps; i++)
        for (let j = 0; j < steps; j++) {
          const p = [bb[0] + ((i + 0.5) / steps) * (bb[2] - bb[0]), bb[1] + ((j + 0.5) / steps) * (bb[3] - bb[1])];
          if (booleanPointInPolygon(p, ar.f)) pts.push(p);
        }
      if (pts.length < 5) return setErr('The area is too small to sample. Zoom in and draw a larger area.');
      const z = km2 > 3000 ? 9 : km2 > 300 ? 10 : km2 > 20 ? 11 : 12;
      const hs: { p: Position; h: number }[] = [];
      for (let i = 0; i < pts.length; i += 40) {
        setBusy(`Reading heights… ${Math.min(100, Math.round((i / pts.length) * 100))}%`);
        const part = await Promise.all(pts.slice(i, i + 40).map((p) => elevationAt(p[0], p[1], z).catch(() => null)));
        part.forEach((h, k) => h !== null && hs.push({ p: pts[i + k], h }));
      }
      if (hs.length < 5) return setErr('Heights could not be read for this area (the elevation service may be unreachable).');
      const vals = hs.map((x) => x.h);
      const lo = hs.reduce((m, x) => (x.h < m.h ? x : m));
      const hi = hs.reduce((m, x) => (x.h > m.h ? x : m));
      const mean = vals.reduce((s, x) => s + x, 0) / vals.length;
      const limit = Number(below);
      const share = below !== '' && Number.isFinite(limit) ? (vals.filter((h) => h < limit).length / vals.length) * 100 : null;
      const band = [10, 25, 50, 100, 200, 250, 500].find((b) => (hi.h - lo.h) / b <= 10) || 1000;
      const bands = new Map<number, number>();
      vals.forEach((h) => bands.set(Math.floor(h / band) * band, (bands.get(Math.floor(h / band) * band) || 0) + 1));
      const rows = [...bands.entries()].sort((x, y) => x[0] - y[0]).map(([b, c]) => ({ label: `${n0(b)}–${n0(b + band)} m`, value: Math.round((c / vals.length) * 100) }));
      engine.addAnalysisLayer(`Lowest and highest points of ${ar.label}`, [
        new Feature({ geometry: new OlPoint(fromLonLat(lo.p)), name: `Lowest sampled: ${n0(lo.h)} m` }),
        new Feature({ geometry: new OlPoint(fromLonLat(hi.p)), name: `Highest sampled: ${n0(hi.h)} m` }),
      ] as Feature<Geometry>[], {
        color: '#7C3AED',
        label: true,
        description: `The lowest and highest of ${n0(hs.length)} heights sampled evenly over ${ar.label}.`,
        limitations: 'Sampled heights from Terrain Tiles (SRTM and other sources, about 30–90 m detail); the true lowest and highest points may lie between samples.',
      });
      show({
        title: `Terrain of ${ar.label}`,
        body: (
          <div className="space-y-3 text-[13px]">
            <p>{n0(hs.length)} heights sampled evenly over {fmtArea(km2)}, in metres above sea level.</p>
            <div className="grid grid-cols-2 gap-1.5">
              <Stat k="Lowest" v={`${n0(lo.h)} m`} />
              <Stat k="Highest" v={`${n0(hi.h)} m`} />
              <Stat k="Average" v={`${n0(mean)} m`} />
              <Stat k="Median" v={`${n0(median(vals))} m`} />
              <Stat k="Range" v={`${n0(hi.h - lo.h)} m`} />
              {share !== null && <Stat k={`Below ${n0(limit)} m`} v={`${share.toFixed(1)}%`} />}
            </div>
            <p className="font-semibold">Share of the area by height</p>
            <Bars rows={rows} unit="%" />
          </div>
        ),
        csv: { name: 'terrain-samples.csv', rows: [['lon', 'lat', 'height_m'], ...hs.map((x) => [x.p[0].toFixed(6), x.p[1].toFixed(6), x.h])] },
        note: 'Heights from Terrain Tiles (Mapzen/AWS: SRTM, GMTED2010, ETOPO1), sampled at evenly spaced points. Good for an overview; not survey grade.',
      });
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy('');
    }
  };
  return (
    <>
      <p className="text-[12.5px] text-[#5A6B85]">Lowest, highest and average height of an area, and how much of it lies below a height you choose.</p>
      {area.ui}
      <div>
        <label className={label} htmlFor="tr-below">Share below this height (m, optional)</label>
        <input id="tr-below" className={input} inputMode="decimal" value={below} onChange={(e) => setBelow(e.target.value)} placeholder="e.g. 500" />
      </div>
      <button type="button" className={btnPrimary} onClick={run} disabled={!!busy}>{busy || 'Work out terrain'}</button>
      {err && <Msg tone="error">{err}</Msg>}
    </>
  );
};

// ---------------- the panel ----------------
const Group: React.FC<{ title: string }> = ({ title }) => <h2 className="px-4 pt-4 pb-1 text-[12.5px] font-semibold text-[#5A6B85]">{title}</h2>;

export const AnalysisPanel: React.FC<Props> = (p) => (
  <div>
    <p className="px-4 pt-3 text-[12.5px] text-[#5A6B85]">Each analysis uses the layers on the map and adds its result as a new layer you can style, export or download.</p>
    <Group title="Distance and access" />
    <Section title="Buffer"><BufferTool {...p} /></Section>
    <Section title="Distance to the nearest feature"><NearestTool {...p} /></Section>
    <Section title="Features within a distance"><WithinTool {...p} /></Section>
    <Section title="Nearest-facility catchments"><CatchmentTool {...p} /></Section>
    <Group title="Areas and overlays" />
    <Section title="Count features in an area"><PointsInPolygon {...p} /></Section>
    <Section title="Summary by district or TA"><ZoneSummary {...p} /></Section>
    <Section title="Clip a layer to an area"><ClipTool {...p} /></Section>
    <Section title="Combine two areas"><CombineTool {...p} /></Section>
    <Group title="Patterns and statistics" />
    <Section title="Density map (hexagons)"><DensityTool {...p} /></Section>
    <Section title="Field statistics"><FieldStats {...p} /></Section>
    <Group title="Terrain" />
    <Section title="Terrain of an area"><TerrainStats {...p} /></Section>
    <Section title="Elevation and profile"><ElevationTool {...p} /></Section>
    <div className="p-4">
      <button type="button" className={btn} onClick={() => p.engine.results.clear()}>
        <Trash2 className="w-3.5 h-3.5" /> Clear buffer and profile results
      </button>
    </div>
  </div>
);
