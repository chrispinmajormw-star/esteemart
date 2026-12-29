import React, { useEffect, useState } from 'react';
import { Circle, Crosshair, Download, Hand, Hexagon, MousePointer2, Route, Trash2, ChevronDown } from 'lucide-react';
import Feature from 'ol/Feature';
import { Point as OlPoint } from 'ol/geom';
import { fromLonLat } from 'ol/proj';
import type { Geometry } from 'ol/geom';
import type { Feature as GFeature, Geometry as GGeometry, LineString } from 'geojson';
import { FMT, type MapEngine, type Tool } from './engine';
import {
  areaKm2, lengthKm, fmtArea, fmtLength, bufferKm, pointsInPolygon, overlap, summarizeByZones, isPoly, isLine, isPoint,
  toUtm36S, fromUtm36S, toDms, parseLatLon, samplesAlong, profileStats, representativePoint, type AnyFeature, type Poly,
} from '../lib/analysis';
import { elevationAt, searchSentinel2, type Scene } from '../lib/connectors/live';
import { netError } from '../lib/net';
import { districtNames } from './gazetteer';
import { btn, btnPrimary, input, label, Msg, Profile, downloadText, type Result } from './ui';

// =====================================================================
// The Tools tab: measure and draw, buffer, points in a polygon, overlap,
// summary by district or Traditional Authority, elevation and profiles,
// coordinates, zoom to a district, and Sentinel-2 scene search.
// Every calculation runs in your browser on the data you can see.
// =====================================================================

export const toGeo = (f: Feature<Geometry>) => FMT.writeFeatureObject(f) as unknown as AnyFeature;
const fromGeo = (g: GFeature<GGeometry>) => FMT.readFeature(g) as Feature<Geometry>;

interface Props {
  engine: MapEngine;
  selected: Feature<Geometry> | null;
  version: number;
  show: (r: Result) => void;
}

const Section: React.FC<{ title: string; open?: boolean; children: React.ReactNode }> = ({ title, open, children }) => {
  const [o, setO] = useState(!!open);
  return (
    <section className="border-b border-[#E3EBF5]">
      <h3>
        <button type="button" onClick={() => setO(!o)} aria-expanded={o} className="w-full flex items-center justify-between px-4 py-3 text-left text-[14px] font-semibold text-[#0B1220] hover:bg-[#F2F6FB]">
          {title}
          <ChevronDown className={`w-4 h-4 transition-transform ${o ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      </h3>
      {o && <div className="px-4 pb-4 space-y-3">{children}</div>}
    </section>
  );
};

/** the polygon a tool works on: the selected feature, otherwise the newest drawn polygon */
function targetPolygon(engine: MapEngine, selected: Feature<Geometry> | null): { f: Poly; from: string } | null {
  if (selected) {
    const g = toGeo(selected);
    if (isPoly(g)) return { f: g, from: `selected: ${String(selected.get('name') || 'feature')}` };
  }
  const drawn = engine.sketch.getFeatures().filter((f) => f.getGeometry()?.getType() === 'Polygon');
  if (drawn.length) return { f: toGeo(drawn[drawn.length - 1]) as Poly, from: 'your newest drawn polygon' };
  return null;
}

const MeasureDraw: React.FC<Props> = ({ engine, version }) => {
  // the engine holds the current tool (the map's own hand/select buttons change it too)
  const [, redraw] = useState(0);
  const tool: Tool = engine.tool;
  const set = (t: Tool) => {
    engine.setTool(t);
    redraw((x) => x + 1);
  };
  // stop drawing when the panel closes, but keep the hand tool if chosen
  useEffect(() => () => { if (engine.tool !== 'pan') engine.setTool('select'); }, [engine]);
  const drawings = engine.sketch.getFeatures();
  void version;
  const tools: [Tool, string, React.ElementType][] = [
    ['select', 'Select', MousePointer2],
    ['pan', 'Hand', Hand],
    ['point', 'Point', Circle],
    ['line', 'Distance', Route],
    ['polygon', 'Area', Hexagon],
  ];
  return (
    <>
      <div className="grid grid-cols-5 gap-1" role="radiogroup" aria-label="Map tool">
        {tools.map(([t, l, Icon]) => (
          <button key={t} type="button" role="radio" aria-checked={tool === t} onClick={() => set(t)} className={`flex flex-col items-center gap-1 py-2 text-[12px] font-semibold border ${tool === t ? 'bg-[#071C41] text-white border-[#071C41]' : 'bg-white border-[#D6E4F3] hover:border-[#0690CF]'}`}>
            <Icon className="w-4 h-4" aria-hidden="true" />
            {l}
          </button>
        ))}
      </div>
      <p className="text-[12.5px] text-[#5A6B85]">
        {tool === 'select' ? 'Click a feature on the map to see its details.' : tool === 'pan' ? 'Drag to move around the map. Clicking does nothing, so you will not open details by accident.' : tool === 'point' ? 'Click to place a point.' : 'Click to add vertices; double-click to finish.'} Distances and areas are geodesic (measured on the curved earth).
      </p>
      {drawings.length > 0 && (
        <>
          <ul className="border border-[#E3EBF5] divide-y divide-[#E3EBF5] bg-white max-h-48 overflow-auto">
            {drawings.map((f, i) => (
              <li key={String(f.getId() ?? i)} className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[12.5px]">
                <button type="button" className="text-left min-w-0 hover:underline" onClick={() => engine.zoomToFeature(f)}>
                  <span className="font-semibold">{String(f.get('name') || 'Drawing')} {i + 1}</span> <span className="text-[#5A6B85] font-mono">{String(f.get('measure') || '')}</span>
                </button>
                <button type="button" aria-label={`Delete drawing ${i + 1}`} className="p-1 text-[#5A6B85] hover:text-[#B42318]" onClick={() => engine.sketch.removeFeature(f)}>
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <button type="button" className={btn} onClick={() => downloadText('estemgis-drawings.geojson', FMT.writeFeatures(drawings, { decimals: 6 }), 'application/geo+json')}>
              <Download className="w-3.5 h-3.5" /> GeoJSON
            </button>
            <button type="button" className={btn} onClick={() => engine.clearDrawings()}>
              <Trash2 className="w-3.5 h-3.5" /> Clear all
            </button>
          </div>
        </>
      )}
    </>
  );
};

const BufferTool: React.FC<Props> = ({ engine, selected, show }) => {
  const [km, setKm] = useState('5');
  const [err, setErr] = useState('');
  const run = () => {
    setErr('');
    const src = selected ?? engine.sketch.getFeatures().slice(-1)[0];
    if (!src) return setErr('Select a feature on the map or draw one first.');
    const d = Number(km);
    try {
      const b = bufferKm(toGeo(src), d);
      if (!b) return setErr('A buffer could not be made from this feature.');
      const f = fromGeo(b as GFeature<GGeometry>);
      f.set('name', `${d} km buffer`);
      engine.addResult(f);
      const a = areaKm2(b);
      show({
        title: `${d} km buffer`,
        body: (
          <p className="text-[13.5px]">
            Buffer area: <strong>{fmtArea(a)}</strong> around {String(src.get('name') || 'the feature')}. Drawn on the map as a dashed outline (Analysis results).
          </p>
        ),
        note: 'Geodesic buffer with Turf.js. For very large distances shapes are approximate.',
      });
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <>
      <p className="text-[12.5px] text-[#5A6B85]">Draws a zone a set distance around the selected feature, or your newest drawing.</p>
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <label className={label} htmlFor="buf-km">Distance (km)</label>
          <input id="buf-km" type="number" min="0.01" max="500" step="0.5" value={km} onChange={(e) => setKm(e.target.value)} className={input} />
        </div>
        <button type="button" className={btnPrimary} onClick={run}>Make buffer</button>
      </div>
      {err && <Msg tone="error">{err}</Msg>}
    </>
  );
};

const PointsInPolygon: React.FC<Props> = ({ engine, selected, show, version }) => {
  const layers = engine.vectorLayerIds().filter((l) => l.count > 0);
  const [layerId, setLayerId] = useState('');
  const [err, setErr] = useState('');
  void version;
  const run = () => {
    setErr('');
    const poly = targetPolygon(engine, selected);
    if (!poly) return setErr('Select a district or other polygon on the map, or draw a polygon.');
    const id = layerId || layers[0]?.id;
    if (!id) return setErr('Turn on a layer with points (for example Health facilities) first.');
    const feats = engine.vectorFeatures(id).map(toGeo);
    const pts = feats.filter((f) => isPoint(f) || isPoly(f) || isLine(f));
    const inside = pointsInPolygon(pts, poly.f);
    engine.setHighlight(inside.map((f) => fromGeo(f as GFeature<GGeometry>)));
    const title = layers.find((l) => l.id === id)?.title || id;
    const a = areaKm2(poly.f);
    show({
      title: 'Features inside an area',
      body: (
        <div className="space-y-2 text-[13.5px]">
          <p>
            <strong className="text-[22px] font-display">{inside.length.toLocaleString()}</strong> of {pts.length.toLocaleString()} features from <strong>{title}</strong> fall inside {poly.from}.
          </p>
          <p>Area: {fmtArea(a)}. Density: {a > 0 ? ((inside.length / a) * 1000).toFixed(1) : 'n/a'} per 1,000 km².</p>
          <p className="text-[12.5px] text-[#5A6B85]">Matching features are highlighted in blue. Lines and areas count when their centre point is inside.</p>
        </div>
      ),
      csv: { name: 'features-inside.csv', rows: [['name', 'lon', 'lat'], ...inside.map((f) => { const p = representativePoint(f) || [0, 0]; return [String(f.properties?.name ?? ''), p[0].toFixed(6), p[1].toFixed(6)]; })] },
      note: 'Counts only the features loaded on the map. OpenStreetMap layers load for the area in view, so zoom out to cover the whole polygon first, and remember OpenStreetMap is not a complete register.',
    });
  };
  return (
    <>
      <p className="text-[12.5px] text-[#5A6B85]">Counts features of one layer inside the selected polygon (or your newest drawn polygon).</p>
      <div>
        <label className={label} htmlFor="pip-layer">Layer to count</label>
        <select id="pip-layer" className={input} value={layerId} onChange={(e) => setLayerId(e.target.value)}>
          {layers.length === 0 && <option value="">No feature layers loaded</option>}
          {layers.map((l) => (
            <option key={l.id} value={l.id}>{l.title} ({l.count.toLocaleString()})</option>
          ))}
        </select>
      </div>
      <button type="button" className={btnPrimary} onClick={run}>Count</button>
      {err && <Msg tone="error">{err}</Msg>}
    </>
  );
};

const OverlapTool: React.FC<Props> = ({ engine, selected, show }) => {
  const [err, setErr] = useState('');
  const run = () => {
    setErr('');
    const polys = engine.sketch.getFeatures().filter((f) => f.getGeometry()?.getType() === 'Polygon').map(toGeo) as Poly[];
    let a: Poly | undefined;
    let b: Poly | undefined;
    let what = '';
    if (selected && isPoly(toGeo(selected)) && polys.length) {
      a = toGeo(selected) as Poly;
      b = polys[polys.length - 1];
      what = `${String(selected.get('name') || 'the selected feature')} and your newest drawn polygon`;
    } else if (polys.length >= 2) {
      a = polys[polys.length - 2];
      b = polys[polys.length - 1];
      what = 'your two newest drawn polygons';
    }
    if (!a || !b) return setErr('Select a polygon and draw a second one, or draw two polygons.');
    const o = overlap(a, b);
    if (!o) {
      show({ title: 'Overlap', body: <p className="text-[13.5px]">The two areas ({what}) do not overlap.</p> });
      return;
    }
    const f = fromGeo(o as GFeature<GGeometry>);
    f.set('name', 'Overlap');
    engine.addResult(f);
    const ao = areaKm2(o), aa = areaKm2(a), ab = areaKm2(b);
    show({
      title: 'Overlap',
      body: (
        <div className="text-[13.5px] space-y-1">
          <p>Shared area of {what}: <strong>{fmtArea(ao)}</strong></p>
          <p>That is {((ao / aa) * 100).toFixed(1)}% of the first ({fmtArea(aa)}) and {((ao / ab) * 100).toFixed(1)}% of the second ({fmtArea(ab)}).</p>
        </div>
      ),
    });
  };
  return (
    <>
      <p className="text-[12.5px] text-[#5A6B85]">Finds the shared area of two polygons, for example a project area and a district.</p>
      <button type="button" className={btnPrimary} onClick={run}>Find overlap</button>
      {err && <Msg tone="error">{err}</Msg>}
    </>
  );
};

const ZoneSummary: React.FC<Props> = ({ engine, show, version }) => {
  const layers = engine.vectorLayerIds().filter((l) => l.count > 0 && !l.id.startsWith('mwi-adm'));
  const [layerId, setLayerId] = useState('');
  const [zones, setZones] = useState<'mwi_adm2' | 'mwi_adm3'>('mwi_adm2');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  void version;
  const run = async () => {
    setErr('');
    const id = layerId || layers[0]?.id;
    if (!id) return setErr('Load a feature layer first (for example Health facilities or a file of your own).');
    setBusy(true);
    try {
      const r = await fetch(`/estemgis/data/${zones}.geojson`);
      if (!r.ok) throw new Error('The boundary file could not be loaded.');
      const zfc = (await r.json()) as { features: AnyFeature[] };
      const res = summarizeByZones(engine.vectorFeatures(id).map(toGeo), zfc.features.filter(isPoly));
      const title = layers.find((l) => l.id === id)?.title || id;
      const unit = zones === 'mwi_adm2' ? 'district' : 'Traditional Authority';
      const withAny = res.filter((z) => z.count > 0);
      show({
        title: `${title} by ${unit}`,
        body: (
          <div>
            <p className="text-[13px] mb-2">{withAny.length} of {res.length} areas contain at least one feature.</p>
            <table className="w-full text-[12.5px]">
              <thead>
                <tr className="text-left text-[#5A6B85] border-b border-[#D6E4F3]">
                  <th className="py-1 font-semibold">{unit[0].toUpperCase() + unit.slice(1)}</th>
                  <th className="py-1 font-semibold text-right">Count</th>
                  <th className="py-1 font-semibold text-right">Per 1,000 km²</th>
                </tr>
              </thead>
              <tbody>
                {res.slice(0, 60).map((z) => (
                  <tr key={z.name} className="border-b border-[#EEF3F9]">
                    <td className="py-1">{z.name}</td>
                    <td className="py-1 text-right font-mono">{z.count}</td>
                    <td className="py-1 text-right font-mono">{z.per1000Km2.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {res.length > 60 && <p className="text-[12px] text-[#5A6B85] mt-1">Showing 60 of {res.length}. Download the CSV for all.</p>}
          </div>
        ),
        csv: { name: `summary-by-${unit.replace(/ /g, '-').toLowerCase()}.csv`, rows: [[unit, 'count', 'area_km2', 'per_1000_km2'], ...res.map((z) => [z.name, z.count, z.areaKm2.toFixed(1), z.per1000Km2.toFixed(2)])] },
        note: 'Uses only the features currently loaded on the map. Boundaries: geoBoundaries (see layer details for licence).',
      });
    } catch (e) {
      setErr(netError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <p className="text-[12.5px] text-[#5A6B85]">Counts features in every district or Traditional Authority and gives a table you can download.</p>
      <div>
        <label className={label} htmlFor="zs-layer">Features</label>
        <select id="zs-layer" className={input} value={layerId} onChange={(e) => setLayerId(e.target.value)}>
          {layers.length === 0 && <option value="">No feature layers loaded</option>}
          {layers.map((l) => (
            <option key={l.id} value={l.id}>{l.title} ({l.count.toLocaleString()})</option>
          ))}
        </select>
      </div>
      <div>
        <label className={label} htmlFor="zs-zones">Summarise by</label>
        <select id="zs-zones" className={input} value={zones} onChange={(e) => setZones(e.target.value as 'mwi_adm2')}>
          <option value="mwi_adm2">District (28)</option>
          <option value="mwi_adm3">Traditional Authority (245 areas)</option>
        </select>
      </div>
      <button type="button" className={btnPrimary} onClick={run} disabled={busy}>{busy ? 'Working…' : 'Summarise'}</button>
      {err && <Msg tone="error">{err}</Msg>}
    </>
  );
};

const ElevationTool: React.FC<Props> = ({ engine, selected, show }) => {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const run = async () => {
    setErr('');
    const lines = engine.sketch.getFeatures().filter((f) => f.getGeometry()?.getType() === 'LineString');
    const src = selected && selected.getGeometry()?.getType() === 'LineString' ? selected : lines[lines.length - 1];
    if (!src) return setErr('Draw a line with the Distance tool first, then make its profile.');
    setBusy(true);
    try {
      const line = toGeo(src) as unknown as GFeature<LineString>;
      const km = lengthKm(line as unknown as AnyFeature);
      if (km > 300) throw new Error('Lines up to 300 km can be profiled.');
      const z = km > 60 ? 9 : km > 15 ? 11 : 12;
      const samples = samplesAlong(line, 80);
      const hs: (number | null)[] = [];
      for (const s of samples) hs.push(await elevationAt(s.pos[0], s.pos[1], z));
      const kms = samples.map((s) => s.km);
      const st = profileStats(hs, kms);
      show({
        title: 'Elevation profile',
        body: (
          <div className="space-y-2 text-[13px]">
            <Profile kms={kms} hs={hs} />
            {st && (
              <ul className="grid grid-cols-2 gap-x-3 gap-y-0.5">
                <li>Length: <strong>{fmtLength(st.length)}</strong></li>
                <li>Lowest: <strong>{Math.round(st.min)} m</strong></li>
                <li>Start: {Math.round(st.start)} m</li>
                <li>Highest: <strong>{Math.round(st.max)} m</strong></li>
                <li>End: {Math.round(st.end)} m</li>
                <li>Climb: {Math.round(st.gain)} m, descent {Math.round(st.loss)} m</li>
              </ul>
            )}
          </div>
        ),
        csv: { name: 'elevation-profile.csv', rows: [['distance_km', 'lon', 'lat', 'elevation_m'], ...samples.map((s, i) => [s.km.toFixed(3), s.pos[0].toFixed(6), s.pos[1].toFixed(6), hs[i] == null ? '' : Math.round(hs[i]!)])] },
        note: `Heights from Terrain Tiles (mostly SRTM, about 30–90 m detail; read at zoom ${z}). Values are approximate, can be several metres off and are not survey grade.`,
      });
    } catch (e) {
      setErr(netError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <p className="text-[12.5px] text-[#5A6B85]">Click anywhere on the map to see the height at that spot. For a profile, draw a line with the Distance tool and press the button.</p>
      <button type="button" className={btnPrimary} onClick={run} disabled={busy}>{busy ? 'Reading heights…' : 'Profile my line'}</button>
      {err && <Msg tone="error">{err}</Msg>}
    </>
  );
};

const CoordTool: React.FC<Props> = ({ engine }) => {
  const [mode, setMode] = useState<'ll' | 'utm'>('ll');
  const [text, setText] = useState('');
  const [e, setE] = useState('');
  const [n, setN] = useState('');
  const [out, setOut] = useState<{ lon: number; lat: number } | null>(null);
  const [err, setErr] = useState('');
  const go = () => {
    setErr('');
    let p: { lon: number; lat: number } | null = null;
    if (mode === 'll') p = parseLatLon(text);
    else if (Number.isFinite(+e) && Number.isFinite(+n) && e && n) p = fromUtm36S(+e, +n);
    if (!p || Math.abs(p.lat) > 90 || Math.abs(p.lon) > 180) return setErr(mode === 'll' ? 'Type latitude, longitude, for example -15.786, 35.005 or 15°47′S 35°0′E.' : 'Type an easting and northing in metres.');
    setOut(p);
    engine.results.getFeatures().filter((f) => f.get('kind') === 'coord').forEach((f) => engine.results.removeFeature(f));
    const f = new Feature(new OlPoint(fromLonLat([p.lon, p.lat])));
    f.set('kind', 'coord');
    f.set('name', `${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}`);
    engine.addResult(f);
    engine.zoomToPoint(p.lon, p.lat, 14);
  };
  const utm = out ? toUtm36S(out.lon, out.lat) : null;
  return (
    <>
      <div className="flex gap-1" role="radiogroup" aria-label="Coordinate format">
        {(['ll', 'utm'] as const).map((m) => (
          <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)} className={`flex-1 py-1.5 text-[12.5px] font-semibold border ${mode === m ? 'bg-[#071C41] text-white border-[#071C41]' : 'bg-white border-[#D6E4F3]'}`}>
            {m === 'll' ? 'Latitude, longitude' : 'UTM zone 36S'}
          </button>
        ))}
      </div>
      {mode === 'll' ? (
        <div>
          <label className={label} htmlFor="co-ll">Coordinates (decimal or degrees-minutes-seconds)</label>
          <input id="co-ll" className={input} value={text} onChange={(ev) => setText(ev.target.value)} onKeyDown={(ev) => ev.key === 'Enter' && go()} placeholder="-15.786, 35.005" />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={label} htmlFor="co-e">Easting (m)</label>
            <input id="co-e" className={input} inputMode="decimal" value={e} onChange={(ev) => setE(ev.target.value)} placeholder="714200" />
          </div>
          <div>
            <label className={label} htmlFor="co-n">Northing (m)</label>
            <input id="co-n" className={input} inputMode="decimal" value={n} onChange={(ev) => setN(ev.target.value)} placeholder="8253700" />
          </div>
        </div>
      )}
      <button type="button" className={btnPrimary} onClick={go}><Crosshair className="w-3.5 h-3.5" /> Go to point</button>
      {err && <Msg tone="error">{err}</Msg>}
      {out && utm && (
        <dl className="bg-white border border-[#E3EBF5] p-2.5 text-[12.5px] font-mono space-y-0.5">
          <div>WGS84: {out.lat.toFixed(6)}, {out.lon.toFixed(6)}</div>
          <div>{toDms(out.lat, 'N', 'S')} {toDms(out.lon, 'E', 'W')}</div>
          <div>UTM 36S: {Math.round(utm.e)} E, {Math.round(utm.n)} N</div>
        </dl>
      )}
      <p className="text-[12px] text-[#5A6B85]">UTM zone 36 South (EPSG:32736, WGS84) covers almost all of Malawi; the far west near Mchinji edges into zone 35.</p>
    </>
  );
};

const DistrictZoom: React.FC<Props> = ({ engine }) => {
  const [list, setList] = useState<{ name: string; bbox: [number, number, number, number] }[]>([]);
  useEffect(() => {
    districtNames().then(setList).catch(() => setList([]));
  }, []);
  return (
    <div>
      <label className={label} htmlFor="dz">District</label>
      <select
        id="dz"
        className={input}
        defaultValue=""
        onChange={(e) => {
          const d = list.find((x) => x.name === e.target.value);
          if (d) engine.zoomToLonLatExtent(d.bbox);
          else engine.zoomToMalawi();
        }}
      >
        <option value="">All of Malawi</option>
        {list.map((d) => (
          <option key={d.name}>{d.name}</option>
        ))}
      </select>
    </div>
  );
};

const SceneSearch: React.FC<Props> = ({ engine, show }) => {
  const today = new Date().toISOString().slice(0, 10);
  const monthAgo = new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10);
  const [from, setFrom] = useState(monthAgo);
  const [to, setTo] = useState(today);
  const [cloud, setCloud] = useState(30);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const run = async () => {
    setErr('');
    const b = engine.viewLonLatExtent();
    if ((b[2] - b[0]) * (b[3] - b[1]) > 25) return setErr('Zoom in to an area smaller than about 5° × 5° to search for scenes.');
    setBusy(true);
    try {
      const scenes: Scene[] = await searchSentinel2(b, from, to, cloud);
      engine.results.getFeatures().filter((f) => f.get('kind') === 'scene').forEach((f) => engine.results.removeFeature(f));
      scenes.forEach((s) => {
        const f = fromGeo({ type: 'Feature', geometry: s.geometry, properties: {} });
        f.set('kind', 'scene');
        f.set('name', `${s.id}`);
        engine.addResult(f);
      });
      show({
        title: `Sentinel-2 scenes (${scenes.length})`,
        body: scenes.length ? (
          <ul className="divide-y divide-[#E3EBF5] text-[12.5px]">
            {scenes.map((s) => (
              <li key={s.id} className="py-1.5">
                <div className="font-semibold">{s.datetime.slice(0, 10)} · {s.platform}</div>
                <div className="text-[#5A6B85]">Cloud {s.cloud == null ? 'not stated' : `${s.cloud.toFixed(0)}%`} · <span className="font-mono break-all">{s.id}</span></div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[13px]">No scenes match these dates and cloud limit for the area in view.</p>
        ),
        csv: scenes.length ? { name: 'sentinel2-scenes.csv', rows: [['id', 'datetime', 'cloud_percent', 'platform'], ...scenes.map((s) => [s.id, s.datetime, s.cloud ?? '', s.platform])] } : undefined,
        note: 'Scene footprints come from the Copernicus Data Space STAC catalogue. To download the imagery itself, sign in at dataspace.copernicus.eu (free account). EstemGIS does not process the scenes.',
      });
    } catch (e) {
      setErr(`The Copernicus catalogue could not be searched: ${netError(e)}`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <p className="text-[12.5px] text-[#5A6B85]">Finds Sentinel-2 Level-2A scenes over the area in view and draws their footprints.</p>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className={label} htmlFor="s2-from">From</label>
          <input id="s2-from" type="date" className={input} value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <label className={label} htmlFor="s2-to">To</label>
          <input id="s2-to" type="date" className={input} value={to} max={today} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>
      <div>
        <label className={label} htmlFor="s2-cloud">Most cloud allowed: {cloud}%</label>
        <input id="s2-cloud" type="range" min="0" max="100" step="5" value={cloud} onChange={(e) => setCloud(+e.target.value)} className="w-full accent-[#0690CF]" />
      </div>
      <button type="button" className={btnPrimary} onClick={run} disabled={busy}>{busy ? 'Searching…' : 'Find scenes'}</button>
      {err && <Msg tone="error">{err}</Msg>}
    </>
  );
};

export const ToolsPanel: React.FC<Props> = (p) => (
  <div>
    <Section title="Measure and draw" open><MeasureDraw {...p} /></Section>
    <Section title="Zoom to a district"><DistrictZoom {...p} /></Section>
    <Section title="Buffer"><BufferTool {...p} /></Section>
    <Section title="Count features in an area"><PointsInPolygon {...p} /></Section>
    <Section title="Summary by district or TA"><ZoneSummary {...p} /></Section>
    <Section title="Overlap of two areas"><OverlapTool {...p} /></Section>
    <Section title="Elevation and profile"><ElevationTool {...p} /></Section>
    <Section title="Coordinates"><CoordTool {...p} /></Section>
    <Section title="Sentinel-2 scene search"><SceneSearch {...p} /></Section>
    <div className="p-4">
      <button type="button" className={btn} onClick={() => p.engine.results.clear()}>
        <Trash2 className="w-3.5 h-3.5" /> Clear analysis results
      </button>
    </div>
  </div>
);
