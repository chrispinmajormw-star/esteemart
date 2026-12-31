// =====================================================================
// EstemGIS map engine: wraps OpenLayers so the React interface only deals
// with layer definitions, states and events. Handles basemaps, curated
// and dynamic layers (GeoJSON, XYZ, WMS, NASA GIBS by date, OpenStreetMap
// features for the area in view, elevation decoded in WebGL), drawing and
// measuring, identify (vector and WMS GetFeatureInfo), and export.
// =====================================================================

import OlMap from 'ol/Map';
import View from 'ol/View';
import TileLayer from 'ol/layer/Tile';
import VectorLayer from 'ol/layer/Vector';
import WebGLTileLayer from 'ol/layer/WebGLTile';
import XYZ from 'ol/source/XYZ';
import TileWMS from 'ol/source/TileWMS';
import ImageTile from 'ol/source/ImageTile';
import type TileSource from 'ol/source/Tile';
import TileArcGISRest from 'ol/source/TileArcGISRest';
import GeoTIFF from 'ol/source/GeoTIFF';
import VectorSource from 'ol/source/Vector';
import GeoJSON from 'ol/format/GeoJSON';
import Feature, { type FeatureLike } from 'ol/Feature';
import { Fill, Stroke, Style, Text, Circle as CircleStyle, RegularShape } from 'ol/style';
import { fromLonLat, toLonLat, transformExtent } from 'ol/proj';
import { getArea, getLength } from 'ol/sphere';
import { ScaleLine, Zoom, Rotate, Attribution, FullScreen } from 'ol/control';
import { defaults as defaultInteractions } from 'ol/interaction/defaults';
import Draw from 'ol/interaction/Draw';
import Modify from 'ol/interaction/Modify';
import Snap from 'ol/interaction/Snap';
import { Polygon as OlPolygon, type MultiPolygon, type Geometry, type LineString, type Polygon, type Point } from 'ol/geom';
import type BaseLayer from 'ol/layer/Base';
import type { Coordinate } from 'ol/coordinate';
import type { Extent } from 'ol/extent';
import { unByKey } from 'ol/Observable';
import type { EventsKey } from 'ol/events';
import type { DrawType, LayerDef, VectorStyle } from '../data/layers';
import { MALAWI_EXTENT } from '../brand';
import { overpass } from '../lib/connectors/live';
import { fetchJson, netError } from '../lib/net';
import { fmtArea, fmtLength } from '../lib/analysis';

export const FMT = new GeoJSON({ dataProjection: 'EPSG:4326', featureProjection: 'EPSG:3857' });

// ---------------- basemaps ----------------
export interface Basemap {
  id: string;
  label: string;
  source: string;
  url?: string;
  attributions: string;
  maxZoom: number;
  cors: boolean;
  note?: string;
}

export const BASEMAPS: Basemap[] = [
  { id: 'osm', label: 'Streets (OpenStreetMap)', source: 'osm-tiles', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', attributions: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors', maxZoom: 19, cors: true },
  { id: 'hot', label: 'Humanitarian (OSM)', source: 'osm-hot', url: 'https://{a-b}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png', attributions: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors, style by <a href="https://www.hotosm.org/" target="_blank" rel="noopener">Humanitarian OpenStreetMap Team</a>, hosted by OpenStreetMap France', maxZoom: 19, cors: true },
  { id: 'light', label: 'Light grey (Esri)', source: 'esri-canvas', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', attributions: 'Tiles © <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a> — Esri, HERE, Garmin, © OpenStreetMap contributors, and the GIS user community', maxZoom: 16, cors: true },
  { id: 'dark', label: 'Dark grey (Esri)', source: 'esri-canvas', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', attributions: 'Tiles © <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a> — Esri, HERE, Garmin, © OpenStreetMap contributors, and the GIS user community', maxZoom: 16, cors: true },
  { id: 'topo', label: 'Terrain (OpenTopoMap)', source: 'opentopomap', url: 'https://{a-c}.tile.opentopomap.org/{z}/{x}/{y}.png', attributions: 'Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors, SRTM | Map style © <a href="https://opentopomap.org" target="_blank" rel="noopener">OpenTopoMap</a> (CC BY-SA)', maxZoom: 17, cors: true },
  { id: 'imagery', label: 'Satellite (Esri World Imagery)', source: 'esri-imagery', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', attributions: 'Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community', maxZoom: 19, cors: true },
  { id: 's2', label: 'Sentinel-2 cloudless 2023 (EOX)', source: 'eox-s2', url: 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2023_3857/default/g/{z}/{y}/{x}.jpg', attributions: '<a href="https://s2maps.eu" target="_blank" rel="noopener">Sentinel-2 cloudless - s2maps.eu</a> by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2023)', maxZoom: 15, cors: true, note: 'Non-commercial licence (CC BY-NC-SA 4.0)' },
  { id: 'none', label: 'No basemap', source: '', attributions: '', maxZoom: 22, cors: true },
];

// ---------------- styles ----------------
function styleFor(s: VectorStyle, nameField?: string) {
  const cache = new Map<string, Style>();
  return (feature: FeatureLike, resolution: number) => {
    const zoom = Math.log2(156543.03392 / resolution);
    const showLabel = s.label && (!s.labelMinZoom || zoom >= s.labelMinZoom);
    const label = showLabel ? String(feature.get(s.label!) ?? (nameField ? feature.get(nameField) ?? '' : '')) : '';
    const type = feature.getGeometry()?.getType() || '';
    const key = `${type}|${label}`;
    let st = cache.get(key);
    if (!st) {
      const isPoint = type === 'Point' || type === 'MultiPoint';
      st = new Style({
        stroke: s.stroke ? new Stroke({ color: s.stroke, width: s.width ?? 1 }) : undefined,
        fill: s.fill ? new Fill({ color: s.fill }) : undefined,
        image: isPoint
          ? new CircleStyle({
              radius: s.point?.radius ?? 5,
              fill: new Fill({ color: s.point?.fill ?? s.stroke ?? '#2E8B57' }),
              stroke: new Stroke({ color: s.point?.stroke ?? '#FFFFFF', width: 1.5 }),
            })
          : undefined,
        text: label
          ? new Text({
              text: label,
              font: '600 12px "IBM Plex Sans", sans-serif',
              fill: new Fill({ color: '#182320' }),
              stroke: new Stroke({ color: 'rgba(255,255,255,0.95)', width: 3 }),
              offsetY: isPoint ? -12 : 0,
              overflow: type.includes('Polygon'),
            })
          : undefined,
      });
      if (cache.size > 500) cache.clear();
      cache.set(key, st);
    }
    return st;
  };
}

/** style of a drawn layer: one colour, names as labels */
function drawStyleSpec(type: DrawType, color: string): VectorStyle {
  return type === 'Point'
    ? { stroke: color, point: { radius: 6, fill: color, stroke: '#FFFFFF' }, label: 'name' }
    : type === 'LineString'
      ? { stroke: color, width: 3, label: 'name' }
      : { stroke: color, width: 2, fill: `${color}33`, label: 'name' };
}
function drawStyle(color: string) {
  return (feature: FeatureLike) => {
    const name = String(feature.get('name') || '');
    const pointLike = feature.getGeometry()?.getType() === 'Point';
    return new Style({
      stroke: new Stroke({ color, width: pointLike ? 1 : 2.5 }),
      fill: new Fill({ color: `${color}33` }),
      image: new CircleStyle({ radius: 6, fill: new Fill({ color }), stroke: new Stroke({ color: '#FFFFFF', width: 2 }) }),
      text: name
        ? new Text({
            text: name,
            font: '600 12px "IBM Plex Sans", sans-serif',
            fill: new Fill({ color: '#0B1220' }),
            stroke: new Stroke({ color: 'rgba(255,255,255,0.95)', width: 3 }),
            offsetY: pointLike ? -14 : 0,
            overflow: true,
          })
        : undefined,
    });
  };
}

const sketchStyle = (feature: FeatureLike) => {
  const g = feature.getGeometry();
  const t = g?.getType();
  const label = (feature.get('measure') as string) || '';
  return [
    new Style({
      stroke: new Stroke({ color: '#D6A44D', width: 3 }),
      fill: new Fill({ color: 'rgba(214,164,77,0.18)' }),
      image: new RegularShape({ points: 4, radius: 7, angle: Math.PI / 4, fill: new Fill({ color: '#D6A44D' }), stroke: new Stroke({ color: '#182320', width: 1.5 }) }),
      text: label
        ? new Text({
            text: label,
            font: '600 12.5px "IBM Plex Sans", sans-serif',
            fill: new Fill({ color: '#FFFFFF' }),
            backgroundFill: new Fill({ color: 'rgba(18,59,42,0.9)' }),
            padding: [3, 5, 3, 5],
            offsetY: t === 'Point' ? -18 : 0,
            placement: 'point',
            overflow: true,
          })
        : undefined,
    }),
  ];
};

const resultStyle = new Style({
  stroke: new Stroke({ color: '#C2410C', width: 2.5, lineDash: [8, 6] }),
  fill: new Fill({ color: 'rgba(194,65,12,0.12)' }),
  image: new CircleStyle({ radius: 6, fill: new Fill({ color: '#C2410C' }), stroke: new Stroke({ color: '#FFFFFF', width: 2 }) }),
});
const highlightStyle = new Style({
  stroke: new Stroke({ color: '#0EA5E9', width: 3.5 }),
  fill: new Fill({ color: 'rgba(14,165,233,0.12)' }),
  image: new CircleStyle({ radius: 8, fill: new Fill({ color: 'rgba(14,165,233,0.25)' }), stroke: new Stroke({ color: '#0EA5E9', width: 3 }) }),
});

const hoverStyle = new Style({
  stroke: new Stroke({ color: '#F59E0B', width: 3 }),
  fill: new Fill({ color: 'rgba(245,158,11,0.10)' }),
  image: new CircleStyle({ radius: 8, fill: new Fill({ color: 'rgba(245,158,11,0.25)' }), stroke: new Stroke({ color: '#F59E0B', width: 2.5 }) }),
});

// ---------------- focus area: everything outside the area under study is whitened ----------------
export interface Focus { name: string; strength: number; ref?: string }
export const FOCUS_STRENGTHS: [number, string][] = [[0.55, 'Light'], [0.8, 'Strong'], [0.96, 'White']];
const focusEdge = [
  new Style({ stroke: new Stroke({ color: 'rgba(255,255,255,0.95)', width: 5 }) }),
  new Style({ stroke: new Stroke({ color: '#071C41', width: 2.2 }) }),
];
/** a big frame around southern and eastern Africa (works in Web Mercator and UTM 36S), with the area cut out */
function focusMask(area: Geometry): OlPolygon | null {
  const polys: Polygon[] = area.getType() === 'Polygon' ? [area as Polygon] : area.getType() === 'MultiPolygon' ? (area as MultiPolygon).getPolygons() : [];
  if (!polys.length) return null;
  const frame: number[][] = [];
  const [w, s, e, n] = [0, -50, 75, 25];
  for (let x = w; x <= e; x += 1) frame.push(fromLonLat([x, s]));
  for (let y = s; y <= n; y += 1) frame.push(fromLonLat([e, y]));
  for (let x = e; x >= w; x -= 1) frame.push(fromLonLat([x, n]));
  for (let y = n; y >= s; y -= 1) frame.push(fromLonLat([w, y]));
  return new OlPolygon([frame, ...polys.map((p) => p.getLinearRing(0)!.getCoordinates())]);
}

// ---------------- layer filters ----------------
export type FilterOp = 'is' | 'isnot' | 'contains' | 'gt' | 'lt';
export interface LayerFilter { field: string; op: FilterOp; value: string }
export const FILTER_OPS: Record<FilterOp, string> = { is: 'is', isnot: 'is not', contains: 'contains', gt: 'is more than', lt: 'is less than' };
export const passes = (f: FeatureLike, flt: LayerFilter) => {
  const raw = f.get(flt.field);
  const v = raw === null || raw === undefined ? '' : String(raw);
  const want = flt.value.trim();
  switch (flt.op) {
    case 'is': return v.toLowerCase() === want.toLowerCase();
    case 'isnot': return v.toLowerCase() !== want.toLowerCase();
    case 'contains': return v.toLowerCase().includes(want.toLowerCase());
    case 'gt': return v !== '' && Number(v) > Number(want);
    case 'lt': return v !== '' && Number(v) < Number(want);
  }
};
/** a readable name for a feature: its name, or a common naming field */
export const featureName = (f: FeatureLike) => {
  for (const k of ['name', 'NAME', 'Name', 'title', 'label', 'ADM2_EN', 'ADM3_EN', 'ADM1_EN', 'shapeName', 'district', 'DISTRICT', 'amenity']) {
    const v = f.get(k);
    if (v !== undefined && v !== null && String(v).trim()) return String(v);
  }
  return '';
};

// ---------------- layer runtime state ----------------
export type LayerStatus = 'idle' | 'loading' | 'ok' | 'partial' | 'error' | 'zoom-in' | 'empty';
export interface LayerState {
  def: LayerDef;
  visible: boolean;
  opacity: number;
  status: LayerStatus;
  message?: string;
  count?: number;
  /** a filter is on: how many features show */
  filter?: LayerFilter;
  shown?: number;
}

interface Managed {
  def: LayerDef;
  layer: BaseLayer;
  keys: EventsKey[];
  status: LayerStatus;
  message?: string;
  count?: number;
  load?: () => void; // for area-dependent layers
  filter?: LayerFilter;
  baseStyle?: unknown;
}

/** select: click for details; pan: hand tool, only moves the map; the rest draw */
export type Tool = 'select' | 'pan' | 'point' | 'line' | 'polygon';

/** editing a drawn layer: add shapes, move vertices, or delete shapes */
export type EditMode = 'add' | 'modify' | 'delete';
export interface EditState {
  layerId: string;
  mode: EditMode;
}

export interface EngineEvents {
  onLayers?: (states: LayerState[]) => void;
  onPointer?: (lonlat: [number, number] | null) => void;
  onView?: () => void;
  onDrawEnd?: (f: Feature<Geometry>) => void;
  onTool?: (t: Tool) => void;
  /** a shape was added to, or clicked in, a drawn layer */
  onShape?: (info: { layerId: string; feature: Feature<Geometry>; isNew: boolean }) => void;
  onEdit?: (e: EditState | null) => void;
  onClick?: (info: { coordinate: Coordinate; lonlat: [number, number]; features: { layerId: string; layerTitle: string; feature: Feature<Geometry> }[] }) => void;
  /** the focus area changed (set or cleared) */
  onFocus?: (f: Focus | null) => void;
  /** the pointer is over a feature (for the hover label), or left it */
  onHover?: (info: { name: string; layerTitle: string; pixel: [number, number] } | null) => void;
}

const DATE = () => {
  const d = new Date(Date.now() - 2 * 86400_000); // two days back: imagery is complete by then
  return d.toISOString().slice(0, 10);
};

export class MapEngine {
  map: OlMap;
  private base: TileLayer<XYZ>;
  basemap = 'osm';
  private managed: Managed[] = [];
  readonly sketch = new VectorSource();
  readonly results = new VectorSource();
  readonly highlight = new VectorSource();
  private hoverSrc = new VectorSource();
  private focusSrc = new VectorSource();
  private focusLayer: VectorLayer<VectorSource>;
  focus: Focus | null = null;
  private hovered: Feature<Geometry> | null = null;
  private hoverFrame = 0;
  private sketchLayer: VectorLayer<VectorSource>;
  private resultLayer: VectorLayer<VectorSource>;
  private highlightLayer: VectorLayer<VectorSource>;
  private hoverLayer: VectorLayer<VectorSource>;
  private draw: Draw | null = null;
  tool: Tool = 'select';
  editing: EditState | null = null;
  private editInteractions: (Draw | Modify | Snap)[] = [];
  gibsDate = DATE();
  lowland = 120; // metres
  private events: EngineEvents;
  private moveTimer: number | undefined;

  constructor(target: HTMLElement, events: EngineEvents = {}) {
    this.events = events;
    this.base = new TileLayer({ zIndex: 0, properties: { id: 'basemap' } });
    this.sketchLayer = new VectorLayer({ source: this.sketch, style: sketchStyle, zIndex: 900, properties: { id: 'sketch', title: 'My drawings' } });
    this.resultLayer = new VectorLayer({ source: this.results, style: resultStyle, zIndex: 901, properties: { id: 'results', title: 'Analysis results' } });
    this.highlightLayer = new VectorLayer({ source: this.highlight, style: highlightStyle, zIndex: 902, properties: { id: 'highlight' } });
    this.hoverLayer = new VectorLayer({ source: this.hoverSrc, style: hoverStyle, zIndex: 903, properties: { id: 'hover' } });
    this.focusLayer = new VectorLayer({
      source: this.focusSrc,
      zIndex: 850, // above every data layer, below drawings, results and highlights
      properties: { id: 'focus', title: 'Focus area' },
      style: (f) => (f.get('role') === 'mask' ? new Style({ fill: new Fill({ color: `rgba(255,255,255,${this.focus?.strength ?? 0.8})` }) }) : focusEdge),
    });
    this.map = new OlMap({
      target,
      layers: [this.base, this.focusLayer, this.sketchLayer, this.resultLayer, this.highlightLayer, this.hoverLayer],
      view: new View({ center: fromLonLat([34.3, -13.25]), zoom: 6.6, maxZoom: 20, constrainResolution: false }),
      controls: [
        new Zoom({ zoomInTipLabel: 'Zoom in', zoomOutTipLabel: 'Zoom out' }),
        new Rotate({ tipLabel: 'Reset north (Alt+Shift+drag to rotate)', autoHide: false }),
        new ScaleLine({ units: 'metric', bar: true, steps: 4, text: false, minWidth: 110 }),
        new Attribution({ collapsible: true, collapsed: false }),
        new FullScreen({ tipLabel: 'Full-screen map' }),
      ],
      interactions: defaultInteractions({ altShiftDragRotate: true, pinchRotate: true }),
    });
    this.setBasemap('osm');
    this.zoomToMalawi(false);
    this.map.on('pointermove', (e) => {
      if (e.dragging) return;
      const [lon, lat] = toLonLat(e.coordinate);
      this.events.onPointer?.([lon, lat]);
      // hover: highlight the feature under the pointer (once per frame)
      const pixel = e.pixel as [number, number];
      cancelAnimationFrame(this.hoverFrame);
      this.hoverFrame = requestAnimationFrame(() => this.hoverAt(pixel));
    });
    this.map.getViewport()?.addEventListener('mouseleave', () => {
      this.events.onPointer?.(null);
      cancelAnimationFrame(this.hoverFrame);
      this.clearHover();
    });
    this.map.on('moveend', () => {
      window.clearTimeout(this.moveTimer);
      this.moveTimer = window.setTimeout(() => {
        this.managed.forEach((m) => m.load?.());
        this.events.onView?.();
      }, 500);
    });
    this.map.on('singleclick', (e) => {
      if (this.editing?.mode === 'delete') {
        const m = this.get(this.editing.layerId);
        const src = (m?.layer as VectorLayer<VectorSource> | undefined)?.getSource();
        const hit = this.map.forEachFeatureAtPixel(e.pixel, (f, l) => (l === m?.layer ? (f as Feature<Geometry>) : undefined), { hitTolerance: 6 });
        if (hit && src) {
          src.removeFeature(hit);
          this.refreshCount(m!);
        }
        return;
      }
      if (this.editing) return;
      if (this.tool !== 'select') return;
      const features: { layerId: string; layerTitle: string; feature: Feature<Geometry> }[] = [];
      this.map.forEachFeatureAtPixel(
        e.pixel,
        (f, layer) => {
          const id = layer?.get('id');
          if (id && id !== 'highlight' && id !== 'hover' && id !== 'focus' && f instanceof Feature) features.push({ layerId: id, layerTitle: layer.get('title') || id, feature: f as Feature<Geometry> });
        },
        { hitTolerance: 5 }
      );
      const [lon, lat] = toLonLat(e.coordinate);
      this.events.onClick?.({ coordinate: e.coordinate, lonlat: [lon, lat], features });
    });
    this.sketch.on('addfeature', (e) => this.measureFeature(e.feature as Feature<Geometry>));
  }

  destroy() {
    this.map.setTarget(undefined);
  }

  // ---------------- hover ----------------
  private hoverAt(pixel: [number, number]) {
    if (this.tool !== 'select' || this.editing) return this.clearHover();
    let hit: { f: Feature<Geometry>; title: string } | null = null;
    this.map.forEachFeatureAtPixel(
      pixel,
      (f, layer) => {
        const id = layer?.get('id');
        if (!id || id === 'highlight' || id === 'hover' || id === 'focus' || id === 'sketch' || id === 'results' || !(f instanceof Feature)) return undefined;
        hit = { f: f as Feature<Geometry>, title: layer.get('title') || id };
        return true;
      },
      { hitTolerance: 4 }
    );
    const el = this.map.getViewport();
    if (!hit) {
      this.clearHover();
      return;
    }
    const { f, title } = hit as { f: Feature<Geometry>; title: string };
    if (el) el.style.cursor = 'pointer';
    if (this.hovered !== f) {
      this.hovered = f;
      this.hoverSrc.clear();
      const g = f.getGeometry();
      if (g) this.hoverSrc.addFeature(new Feature(g.clone()));
    }
    this.events.onHover?.({ name: featureName(f), layerTitle: title, pixel });
  }
  private clearHover() {
    const el = this.map.getViewport();
    if (el && el.style.cursor === 'pointer') el.style.cursor = '';
    if (this.hovered) {
      this.hovered = null;
      this.hoverSrc.clear();
    }
    this.events.onHover?.(null);
  }

  // ---------------- focus area ----------------
  /** whiten everything outside an area (a polygon in map coordinates); null clears it */
  setFocus(area: Geometry | null, name = '', opts: { strength?: number; ref?: string; zoom?: boolean } = {}) {
    this.focusSrc.clear();
    const mask = area ? focusMask(area) : null;
    if (!area || !mask) {
      this.focus = null;
      this.events.onFocus?.(null);
      return;
    }
    this.focus = { name, strength: opts.strength ?? this.focus?.strength ?? 0.8, ref: opts.ref };
    this.focusSrc.addFeatures([new Feature({ geometry: mask, role: 'mask' }), new Feature({ geometry: area.clone(), role: 'edge' })]);
    if (opts.zoom !== false) this.map.getView().fit(area.getExtent(), { padding: [70, 70, 70, 70], duration: 500, maxZoom: 14 });
    this.events.onFocus?.(this.focus);
  }
  setFocusStrength(a: number) {
    if (!this.focus) return;
    this.focus = { ...this.focus, strength: Math.max(0.2, Math.min(1, a)) };
    this.focusLayer.changed();
    this.events.onFocus?.(this.focus);
  }

  // ---------------- filters ----------------
  /** fields of a vector layer, with up to 40 distinct values each (for the filter form) */
  fields(id: string): { field: string; values: string[]; numeric: boolean }[] {
    const m = this.get(id);
    const src = m?.layer instanceof VectorLayer ? (m.layer.getSource() as VectorSource | null) : null;
    if (!src) return [];
    const seen = new Map<string, Set<string>>();
    const numeric = new Map<string, boolean>();
    for (const f of src.getFeatures().slice(0, 3000)) {
      for (const [k, v] of Object.entries(f.getProperties())) {
        if (k === 'geometry' || v === null || v === undefined || typeof v === 'object' || String(v).trim() === '') continue;
        if (!seen.has(k)) seen.set(k, new Set());
        const set = seen.get(k)!;
        if (set.size < 41) set.add(String(v));
        if (numeric.get(k) !== false) numeric.set(k, Number.isFinite(Number(v)));
      }
    }
    return Array.from(seen.entries())
      .filter(([k]) => !['measure', 'kind', 'id', '@id', 'osm_id', 'fid'].includes(k))
      .map(([field, vals]) => ({ field, values: Array.from(vals).sort().slice(0, 40), numeric: !!numeric.get(field) }))
      .sort((a, b) => a.field.localeCompare(b.field));
  }
  setFilter(id: string, flt: LayerFilter | null) {
    const m = this.get(id);
    if (!m || !(m.layer instanceof VectorLayer)) return;
    const layer = m.layer as VectorLayer<VectorSource>;
    if (m.baseStyle === undefined) m.baseStyle = layer.getStyle();
    const base = m.baseStyle as ((f: FeatureLike, r: number) => Style | Style[] | void) | Style | Style[];
    m.filter = flt && flt.field && flt.value.trim() !== '' ? flt : undefined;
    if (!m.filter) layer.setStyle(base as never);
    else {
      const f0 = m.filter;
      layer.setStyle(((f: FeatureLike, r: number) => (passes(f, f0) ? (typeof base === 'function' ? base(f, r) : base) : undefined)) as never);
    }
    this.clearHover();
    this.emit();
  }
  private shownCount(m: Managed) {
    if (!m.filter || !(m.layer instanceof VectorLayer)) return undefined;
    const fs = (m.layer.getSource() as VectorSource | null)?.getFeatures() || [];
    return fs.filter((f) => passes(f, m.filter!)).length;
  }

  // ---------------- view ----------------
  zoomToMalawi(animate = true) {
    const ext = transformExtent(MALAWI_EXTENT, 'EPSG:4326', 'EPSG:3857');
    this.map.getView().fit(ext, { padding: [30, 30, 30, 30], duration: animate ? 500 : 0 });
  }
  zoomToLonLatExtent(b: [number, number, number, number], maxZoom = 14) {
    this.map.getView().fit(transformExtent(b, 'EPSG:4326', 'EPSG:3857'), { padding: [60, 60, 60, 60], duration: 500, maxZoom });
  }
  zoomToPoint(lon: number, lat: number, zoom = 13) {
    this.map.getView().animate({ center: fromLonLat([lon, lat]), zoom, duration: 500 });
  }
  zoomToFeature(f: Feature<Geometry>) {
    const g = f.getGeometry();
    if (g) this.map.getView().fit(g.getExtent(), { padding: [80, 80, 80, 80], duration: 500, maxZoom: 15 });
  }
  viewLonLatExtent(): [number, number, number, number] {
    const e = transformExtent(this.map.getView().calculateExtent(this.map.getSize()), 'EPSG:3857', 'EPSG:4326');
    return [Math.max(-180, e[0]), Math.max(-85, e[1]), Math.min(180, e[2]), Math.min(85, e[3])];
  }
  zoom() {
    return this.map.getView().getZoom() ?? 0;
  }
  centerLonLat(): [number, number] {
    const [lon, lat] = toLonLat(this.map.getView().getCenter()!);
    return [lon, lat];
  }

  // ---------------- basemap ----------------
  setBasemap(id: string) {
    const b = BASEMAPS.find((x) => x.id === id) || BASEMAPS[0];
    this.basemap = b.id;
    if (!b.url) {
      this.base.setVisible(false);
      return;
    }
    this.base.setSource(new XYZ({ url: b.url, attributions: b.attributions, maxZoom: b.maxZoom, crossOrigin: b.cors ? 'anonymous' : undefined }));
    this.base.setVisible(true);
  }

  // ---------------- layers ----------------
  states(): LayerState[] {
    return this.managed.map((m) => ({
      def: m.def,
      visible: m.layer.getVisible(),
      opacity: m.layer.getOpacity(),
      status: m.status,
      message: m.message,
      count: m.count,
      filter: m.filter,
      shown: this.shownCount(m),
    }));
  }
  private emit() {
    this.events.onLayers?.(this.states());
  }
  has(id: string) {
    return this.managed.some((m) => m.def.id === id);
  }
  get(id: string) {
    return this.managed.find((m) => m.def.id === id);
  }
  private setStatus(m: Managed, status: LayerStatus, message?: string, count?: number) {
    m.status = status;
    m.message = message;
    if (count !== undefined) m.count = count;
    this.emit();
  }

  private watchTiles(m: Managed, src: TileSource) {
    let ok = 0;
    let err = 0;
    let pending = 0;
    m.keys.push(
      src.on('tileloadstart', () => {
        pending++;
        if (m.status !== 'loading') this.setStatus(m, 'loading');
      }),
      src.on('tileloadend', () => {
        pending--;
        ok++;
        if (pending <= 0) this.setStatus(m, err ? 'partial' : 'ok', err ? `${err} tiles failed to load` : undefined);
      }),
      src.on('tileloaderror', () => {
        pending--;
        err++;
        if (pending <= 0) this.setStatus(m, ok ? 'partial' : 'error', ok ? `${err} tiles failed to load` : 'The service did not return map tiles for this area or date.');
      })
    );
  }

  add(def: LayerDef, opts: { visible?: boolean; opacity?: number; top?: boolean } = {}): Managed | null {
    if (this.has(def.id)) return this.get(def.id)!;
    const spec = def.spec;
    const z = 10 + this.managed.length;
    let layer: BaseLayer;
    const m: Managed = { def, layer: null as unknown as BaseLayer, keys: [], status: 'idle' };
    const props = { id: def.id, title: def.title };
    if (spec.kind === 'geojson') {
      const src = new VectorSource({ url: spec.url, format: FMT });
      layer = new VectorLayer({ source: src, style: styleFor(spec.style, spec.nameField), zIndex: z, properties: props, declutter: false });
      m.status = 'loading';
      m.keys.push(
        src.on('featuresloadend', () => this.setStatus(m, src.getFeatures().length ? 'ok' : 'empty', undefined, src.getFeatures().length)),
        src.on('featuresloaderror', () => this.setStatus(m, 'error', 'The file could not be loaded.'))
      );
    } else if (spec.kind === 'xyz') {
      const src = new XYZ({ url: spec.url, maxZoom: spec.maxZoom ?? 18, attributions: def.attribution, crossOrigin: spec.crossOrigin ? 'anonymous' : undefined });
      layer = new TileLayer({ source: src, zIndex: z, properties: props });
      this.watchTiles(m, src);
    } else if (spec.kind === 'wms') {
      const params = { LAYERS: spec.layers, STYLES: spec.styles ?? '', TRANSPARENT: true, FORMAT: 'image/png', VERSION: spec.version ?? '1.3.0' };
      const src = new TileWMS({ url: spec.url, params, attributions: def.attribution, crossOrigin: spec.crossOrigin ? 'anonymous' : undefined, transition: 0 });
      layer = new TileLayer({ source: src, zIndex: z, properties: props });
      this.watchTiles(m, src);
    } else if (spec.kind === 'gibs') {
      const src = this.gibsSource(spec.layer, spec.ext, spec.matrix, spec.maxZoom, def.attribution);
      layer = new TileLayer({ source: src, zIndex: z, properties: props });
      this.watchTiles(m, src);
    } else if (spec.kind === 'overpass') {
      const src = new VectorSource();
      layer = new VectorLayer({ source: src, style: styleFor(spec.style, spec.nameField), zIndex: z, properties: props });
      let lastKey = '';
      let seq = 0;
      m.load = () => {
        if (!layer.getVisible()) return;
        if (this.zoom() < spec.minZoom) {
          src.clear();
          lastKey = '';
          this.setStatus(m, 'zoom-in', `Zoom in further to load (zoom ${spec.minZoom}+; now ${this.zoom().toFixed(1)})`, 0);
          return;
        }
        const [w, s, e, n] = this.viewLonLatExtent();
        const pad = 0.15;
        const bb: [number, number, number, number] = [w - (e - w) * pad, s - (n - s) * pad, e + (e - w) * pad, n + (n - s) * pad];
        const key = bb.map((v) => v.toFixed(2)).join(',');
        if (key === lastKey) return;
        lastKey = key;
        const my = ++seq;
        this.setStatus(m, 'loading', 'Loading from OpenStreetMap…');
        overpass(spec.query, bb)
          .then(({ collection, truncated }) => {
            if (my !== seq) return;
            src.clear();
            src.addFeatures(FMT.readFeatures(collection) as Feature<Geometry>[]);
            const n = collection.features.length;
            this.setStatus(m, n ? (truncated ? 'partial' : 'ok') : 'empty', truncated ? 'Showing the first 3,000 features: zoom in to see all.' : n ? undefined : 'None mapped in this area.', n);
          })
          .catch((err) => {
            if (my !== seq) return;
            lastKey = '';
            this.setStatus(m, 'error', netError(err));
          });
      };
    } else if (spec.kind === 'terrain') {
      layer = this.terrainLayer(spec.mode, z, props);
      this.watchTiles(m, (layer as WebGLTileLayer).getSource() as unknown as TileSource);
    } else return null;
    m.layer = layer;
    if (opts.opacity !== undefined) layer.setOpacity(opts.opacity);
    else if (def.opacity !== undefined) layer.setOpacity(def.opacity);
    layer.setVisible(opts.visible ?? true);
    this.map.addLayer(layer);
    this.managed.push(m);
    this.restack();
    m.load?.();
    this.emit();
    return m;
  }

  /** a layer the user brought (file, service, catalogue preview) */
  addCustom(def: LayerDef, layer: BaseLayer, status: LayerStatus = 'ok', count?: number) {
    if (this.has(def.id)) this.remove(def.id);
    layer.set('id', def.id);
    layer.set('title', def.title);
    const m: Managed = { def, layer, keys: [], status, count };
    const src = (layer as unknown as { getSource?: () => unknown }).getSource?.();
    if (src instanceof XYZ || src instanceof TileWMS || src instanceof TileArcGISRest || src instanceof GeoTIFF) this.watchTiles(m, src as unknown as TileSource);
    this.map.addLayer(layer);
    this.managed.push(m);
    this.restack();
    this.emit();
  }

  remove(id: string) {
    const i = this.managed.findIndex((m) => m.def.id === id);
    if (i < 0) return;
    if (this.editing?.layerId === id) this.stopEditing();
    const m = this.managed[i];
    m.keys.forEach((k) => unByKey(k));
    this.map.removeLayer(m.layer);
    this.managed.splice(i, 1);
    this.restack();
    this.emit();
  }

  setVisible(id: string, v: boolean) {
    const m = this.get(id);
    if (!m) return;
    m.layer.setVisible(v);
    if (v) m.load?.();
    this.emit();
  }
  setOpacity(id: string, o: number) {
    this.get(id)?.layer.setOpacity(o);
    this.emit();
  }
  /** move a layer up (towards the top of the map) or down */
  move(id: string, dir: 1 | -1) {
    const i = this.managed.findIndex((m) => m.def.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= this.managed.length) return;
    [this.managed[i], this.managed[j]] = [this.managed[j], this.managed[i]];
    this.restack();
    this.emit();
  }
  private restack() {
    this.managed.forEach((m, i) => m.layer.setZIndex(10 + i));
  }

  /** features of a vector layer in lon/lat GeoJSON */
  vectorFeatures(id: string): Feature<Geometry>[] {
    if (id === 'sketch') return this.sketch.getFeatures();
    if (id === 'results') return this.results.getFeatures();
    const m = this.get(id);
    const src = (m?.layer as VectorLayer<VectorSource> | undefined)?.getSource?.();
    return src instanceof VectorSource ? src.getFeatures() : [];
  }
  vectorLayerIds(): { id: string; title: string; count: number }[] {
    const out = this.managed
      .filter((m) => m.layer instanceof VectorLayer)
      .map((m) => ({ id: m.def.id, title: m.def.title, count: this.vectorFeatures(m.def.id).length }));
    out.push({ id: 'sketch', title: 'My drawings', count: this.sketch.getFeatures().length });
    out.push({ id: 'results', title: 'Analysis results', count: this.results.getFeatures().length });
    return out;
  }

  // ---------------- GIBS (time) ----------------
  private gibsSource(layer: string, ext: string, matrix: string, maxZoom: number, attributions: string) {
    return new XYZ({
      url: `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${layer}/default/${this.gibsDate}/${matrix}/{z}/{y}/{x}.${ext}`,
      maxZoom,
      attributions,
      crossOrigin: 'anonymous',
    });
  }
  setGibsDate(date: string) {
    this.gibsDate = date;
    for (const m of this.managed) {
      if (m.def.spec.kind !== 'gibs') continue;
      const s = m.def.spec;
      m.keys.forEach((k) => unByKey(k));
      m.keys = [];
      const src = this.gibsSource(s.layer, s.ext, s.matrix, s.maxZoom, m.def.attribution);
      (m.layer as TileLayer<XYZ>).setSource(src);
      this.watchTiles(m, src);
    }
    this.emit();
  }

  // ---------------- terrain (WebGL, decoded from Terrarium PNG) ----------------
  private terrainLayer(mode: 'elevation' | 'lowland', z: number, props: Record<string, string>) {
    const src = new ImageTile({
      url: 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
      maxZoom: 14,
      crossOrigin: 'anonymous',
      interpolate: false,
      attributions: 'Elevation: <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">Terrain Tiles</a> (Mapzen/AWS): SRTM, GMTED2010, ETOPO1',
    });
    const elev = ['+', ['*', ['band', 1], 65280], ['*', ['band', 2], 255], ['/', ['*', ['band', 3], 255], 256], -32768];
    const color =
      mode === 'elevation'
        ? ['interpolate', ['linear'], elev, 0, [26, 152, 80, 1], 200, [26, 152, 80, 1], 500, [217, 239, 139, 1], 1000, [254, 224, 139, 1], 1800, [166, 97, 26, 1], 2500, [255, 255, 255, 1]]
        : ['case', ['<', elev, ['var', 'threshold']], [59, 111, 182, 1], [0, 0, 0, 0]];
    const layer = new WebGLTileLayer({
      source: src,
      zIndex: z,
      properties: props,
      style: { variables: { threshold: this.lowland }, color: color as never },
    });
    layer.set('printColor', color); // the export redraws this layer with the same colours
    return layer;
  }
  setLowland(m: number) {
    this.lowland = m;
    this.managed.forEach((x) => {
      if (x.def.spec.kind === 'terrain' && x.def.spec.mode === 'lowland') (x.layer as WebGLTileLayer).updateStyleVariables({ threshold: m });
    });
  }

  // ---------------- drawing and measuring ----------------
  setTool(tool: Tool) {
    if (this.editing) this.stopEditing();
    this.tool = tool;
    if (this.draw) {
      this.map.removeInteraction(this.draw);
      this.draw = null;
    }
    const vp = this.map.getViewport();
    vp?.classList.toggle('gis-pan', tool === 'pan');
    vp?.classList.toggle('gis-draw', tool !== 'pan' && tool !== 'select');
    this.events.onTool?.(tool);
    if (tool === 'select' || tool === 'pan') return;
    const type = tool === 'point' ? 'Point' : tool === 'line' ? 'LineString' : 'Polygon';
    this.draw = new Draw({ source: this.sketch, type, style: sketchStyle as never });
    this.draw.on('drawstart', (e) => {
      const f = e.feature as Feature<Geometry>;
      f.getGeometry()?.on('change', () => this.measureFeature(f));
    });
    this.draw.on('drawend', (e) => {
      const f = e.feature as Feature<Geometry>;
      f.setId(`draw-${Date.now()}`);
      f.set('name', tool === 'point' ? 'Point' : tool === 'line' ? 'Line' : 'Polygon');
      this.measureFeature(f);
      setTimeout(() => this.events.onDrawEnd?.(f), 0);
    });
    this.map.addInteraction(this.draw);
  }
  // ---------------- drawn layers ----------------
  /** a new empty layer the person draws on */
  addDrawLayer(name: string, type: DrawType, color: string, features: Feature<Geometry>[] = [], opts: { id?: string; def?: Partial<LayerDef>; readOnly?: boolean } = {}): string {
    const id = opts.id || `drawn:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    if (this.get(id)) this.remove(id);
    const def: LayerDef = {
      id,
      title: name,
      category: 'Places',
      source: 'user',
      description: `A ${type === 'Point' ? 'point' : type === 'LineString' ? 'line' : 'polygon'} layer drawn in the explorer.`,
      nature: 'Drawn by you',
      period: new Date().toISOString().slice(0, 10),
      licence: 'Yours',
      attribution: 'Drawn in EstemGIS',
      limitations: 'Drawn by hand on screen: positions are only as accurate as the zoom level and imagery used.',
      spec: { kind: 'geojson', url: '', style: drawStyleSpec(type, color), nameField: 'name' },
      dynamic: true,
      draw: { type, color },
      ...opts.def,
    };
    if (opts.readOnly) delete def.draw; // shared layers can be looked at, not edited
    const layer = new VectorLayer({ source: new VectorSource({ features }), style: drawStyle(color) });
    this.addCustom(def, layer, 'ok', features.length);
    return id;
  }
  /**
   * A layer made by an analysis: plain (one colour) or graded (colour by a number field,
   * with the classes in the legend). Marked "Derived in your browser" with its method and limits.
   */
  addAnalysisLayer(
    name: string,
    features: Feature<Geometry>[],
    o: { color?: string; graded?: { field: string; breaks: number[]; colors: string[]; labels: string[] }; description: string; limitations: string; label?: boolean }
  ): string {
    const id = `analysis:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
    const color = o.color || '#C2410C';
    const g = o.graded;
    const classOf = (v: number) => {
      if (!g) return -1;
      let i = 0;
      while (i < g.breaks.length && v > g.breaks[i]) i++;
      return Math.min(i, g.colors.length - 1);
    };
    const cache = new Map<string, Style>();
    const style = (feature: FeatureLike) => {
      const type = feature.getGeometry()?.getType() || '';
      const c = g ? g.colors[classOf(Number(feature.get(g.field)) || 0)] : color;
      const pointLike = type === 'Point' || type === 'MultiPoint';
      const lineLike = type === 'LineString' || type === 'MultiLineString';
      const key = `${c}|${type}`;
      let st = cache.get(key);
      if (!st) {
        st = new Style({
          stroke: new Stroke({ color: g ? 'rgba(255,255,255,0.7)' : c, width: pointLike ? 1 : lineLike ? 2 : g ? 0.6 : 2 }),
          fill: new Fill({ color: g ? `${c}CC` : `${c}2E` }),
          image: new CircleStyle({ radius: 5.5, fill: new Fill({ color: c }), stroke: new Stroke({ color: '#FFFFFF', width: 1.5 }) }),
        });
        cache.set(key, st);
      }
      const name = o.label ? String(feature.get('name') || '') : '';
      if (!name) return st;
      return [st, new Style({ text: new Text({ text: name, font: '600 11px "IBM Plex Sans", sans-serif', fill: new Fill({ color: '#0B1220' }), stroke: new Stroke({ color: 'rgba(255,255,255,0.95)', width: 3 }), offsetY: pointLike ? -12 : 0, overflow: false }) })];
    };
    const first = features[0]?.getGeometry()?.getType() || 'Polygon';
    const shape: 'point' | 'line' | 'fill' = first.includes('Point') ? 'point' : first.includes('Line') ? 'line' : 'fill';
    const def: LayerDef = {
      id,
      title: name,
      category: 'Places',
      source: 'user',
      description: o.description,
      nature: 'Derived in your browser',
      period: new Date().toISOString().slice(0, 10),
      licence: 'Derived from the layers used; their licences apply',
      attribution: 'Analysis in EstemGIS',
      limitations: o.limitations,
      spec: { kind: 'geojson', url: '', style: { stroke: color, fill: `${color}2E`, point: shape === 'point' ? { radius: 5.5, fill: color, stroke: '#FFFFFF' } : undefined }, nameField: 'name' },
      dynamic: true,
      legend: g ? g.colors.map((c, i) => ({ color: c, label: g.labels[i], shape: 'fill' as const })) : [{ color, label: name, shape }],
    };
    const layer = new VectorLayer({ source: new VectorSource({ features }), style });
    this.addCustom(def, layer, 'ok', features.length);
    return id;
  }

  updateDrawLayer(id: string, patch: { title?: string; color?: string }) {
    const m = this.get(id);
    if (!m?.def.draw) return;
    if (patch.title !== undefined) {
      m.def.title = patch.title || 'Untitled layer';
      m.layer.set('title', m.def.title);
    }
    if (patch.color) {
      m.def.draw.color = patch.color;
      m.def.spec = { kind: 'geojson', url: '', style: drawStyleSpec(m.def.draw.type, patch.color), nameField: 'name' };
      (m.layer as VectorLayer<VectorSource>).setStyle(drawStyle(patch.color));
    }
    this.emit();
  }
  /** the drawn layers as plain data, for saving */
  drawnLayers(): { name: string; type: DrawType; color: string; geojson: object }[] {
    return this.managed
      .filter((m) => m.def.draw && !m.def.id.startsWith('mine:')) // My data layers live in the account, not in saved maps
      .map((m) => ({
        name: m.def.title,
        type: m.def.draw!.type,
        color: m.def.draw!.color,
        geojson: FMT.writeFeaturesObject((m.layer as VectorLayer<VectorSource>).getSource()!.getFeatures(), { decimals: 7 }),
      }));
  }
  private refreshCount(m: Managed) {
    m.count = ((m.layer as VectorLayer<VectorSource>).getSource()?.getFeatures().length) ?? 0;
    this.emit();
  }
  startEditing(layerId: string, mode: EditMode) {
    const m = this.get(layerId);
    if (!m?.def.draw) return;
    if (this.draw) {
      this.map.removeInteraction(this.draw);
      this.draw = null;
    }
    this.clearEditInteractions();
    this.tool = 'select';
    this.editing = { layerId, mode };
    m.layer.setVisible(true);
    const src = (m.layer as VectorLayer<VectorSource>).getSource()!;
    if (mode === 'add') {
      const d = new Draw({ source: src, type: m.def.draw.type });
      d.on('drawend', (e) => {
        const f = e.feature as Feature<Geometry>;
        f.setId(`${layerId}-${Date.now().toString(36)}`);
        f.set('name', '');
        setTimeout(() => {
          this.refreshCount(m);
          this.events.onShape?.({ layerId, feature: f, isNew: true });
        }, 0);
      });
      this.editInteractions.push(d);
    } else if (mode === 'modify') {
      this.editInteractions.push(new Modify({ source: src }));
    }
    if (mode !== 'delete') this.editInteractions.push(new Snap({ source: src }));
    this.editInteractions.forEach((i) => this.map.addInteraction(i));
    const vp = this.map.getViewport();
    vp?.classList.remove('gis-pan');
    vp?.classList.toggle('gis-draw', mode === 'add');
    vp?.classList.toggle('gis-erase', mode === 'delete');
    this.events.onTool?.('select');
    this.events.onEdit?.(this.editing);
  }
  stopEditing() {
    this.clearEditInteractions();
    this.editing = null;
    this.map.getViewport()?.classList.remove('gis-draw', 'gis-erase');
    this.events.onEdit?.(null);
  }
  private clearEditInteractions() {
    this.editInteractions.forEach((i) => this.map.removeInteraction(i));
    this.editInteractions = [];
  }
  removeShape(layerId: string, f: Feature<Geometry>) {
    const m = this.get(layerId);
    const src = (m?.layer as VectorLayer<VectorSource> | undefined)?.getSource();
    if (!m || !src) return;
    if (src.hasFeature(f)) src.removeFeature(f);
    this.highlight.clear();
    this.refreshCount(m);
  }
  /** the extent of a layer, if it has one */
  layerExtent(id: string): Extent | null {
    const m = this.get(id);
    if (!m) return null;
    const src = (m.layer as VectorLayer<VectorSource>).getSource?.();
    if (src instanceof VectorSource && src.getFeatures().length) return src.getExtent();
    if (m.def.bbox) return transformExtent(m.def.bbox, 'EPSG:4326', 'EPSG:3857');
    return null;
  }
  zoomToLayer(id: string) {
    const e = this.layerExtent(id);
    if (e && e.every(Number.isFinite)) this.map.getView().fit(e, { padding: [60, 60, 60, 60], duration: 400, maxZoom: 16 });
  }
  /** move a layer to a position in the drawing order (0 = bottom) */
  moveTo(id: string, index: number) {
    const i = this.managed.findIndex((m) => m.def.id === id);
    if (i < 0) return;
    const [m] = this.managed.splice(i, 1);
    this.managed.splice(Math.max(0, Math.min(this.managed.length, index)), 0, m);
    this.restack();
    this.emit();
  }

  measureFeature(f: Feature<Geometry>) {
    const g = f.getGeometry();
    if (!g) return;
    const t = g.getType();
    if (t === 'LineString') f.set('measure', fmtLength(getLength(g as LineString) / 1000));
    else if (t === 'Polygon') f.set('measure', fmtArea(getArea(g as Polygon) / 1e6));
    else if (t === 'Point') {
      const [lon, lat] = toLonLat((g as Point).getCoordinates());
      f.set('measure', `${lat.toFixed(5)}, ${lon.toFixed(5)}`);
    }
  }
  clearDrawings() {
    this.sketch.clear();
  }

  // ---------------- identify on WMS layers ----------------
  async wmsInfo(coordinate: Coordinate): Promise<{ layerTitle: string; properties: Record<string, unknown>[]; error?: string }[]> {
    const out: { layerTitle: string; properties: Record<string, unknown>[]; error?: string }[] = [];
    const res = this.map.getView().getResolution()!;
    for (const m of [...this.managed].reverse()) {
      if (m.def.spec.kind !== 'wms' || !m.def.spec.featureInfo || !m.layer.getVisible()) continue;
      const src = (m.layer as TileLayer<TileWMS>).getSource()!;
      const url = src.getFeatureInfoUrl(coordinate, res, 'EPSG:3857', { INFO_FORMAT: 'application/json', FEATURE_COUNT: 5 });
      if (!url) continue;
      try {
        const { data } = await fetchJson<{ features?: { properties: Record<string, unknown> }[] }>(url, { ttlMs: 60_000 });
        out.push({ layerTitle: m.def.title, properties: (data.features || []).map((f) => f.properties) });
      } catch (e) {
        out.push({ layerTitle: m.def.title, properties: [], error: netError(e) });
      }
    }
    return out;
  }

  // ---------------- highlight and results ----------------
  setHighlight(features: Feature<Geometry>[]) {
    this.highlight.clear();
    this.highlight.addFeatures(features.map((f) => new Feature(f.getGeometry()!.clone())));
  }
  addResult(f: Feature<Geometry>) {
    this.results.addFeature(f);
  }

  // ---------------- export ----------------
  /** the map as a PNG; returns null when a layer's server forbids it (shown to the user) */
  exportPng(): string | null {
    const size = this.map.getSize()!;
    const canvas = document.createElement('canvas');
    canvas.width = size[0];
    canvas.height = size[1];
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#E9EFEB';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    this.map
      .getViewport()!
      .querySelectorAll<HTMLCanvasElement>('.ol-layer canvas, canvas.ol-layer')
      .forEach((c) => {
        if (c.width === 0) return;
        const parent = c.parentNode as HTMLElement;
        const opacity = parent.style.opacity || c.style.opacity;
        ctx.globalAlpha = opacity === '' ? 1 : Number(opacity);
        const tr = c.style.transform;
        const m = tr.match(/^matrix\(([^(]*)\)$/);
        if (m) {
          const v = m[1].split(',').map(Number) as [number, number, number, number, number, number];
          ctx.setTransform(...v);
        } else ctx.setTransform(parseFloat(c.style.width) / c.width || 1, 0, 0, parseFloat(c.style.height) / c.height || 1, 0, 0);
        ctx.drawImage(c, 0, 0);
      });
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    try {
      return canvas.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  /** what is visible, bottom to top, for the map layout export */
  printables(): { def: LayerDef | null; layer: BaseLayer; title: string }[] {
    const out: { def: LayerDef | null; layer: BaseLayer; title: string }[] = [];
    if (this.base.getVisible() && this.base.getSource()) out.push({ def: null, layer: this.base, title: 'Basemap' });
    for (const m of this.managed) if (m.layer.getVisible() && m.layer.getOpacity() > 0) out.push({ def: m.def, layer: m.layer, title: m.def.title });
    if (this.sketch.getFeatures().length) out.push({ def: null, layer: this.sketchLayer, title: 'My drawings' });
    if (this.results.getFeatures().length) out.push({ def: null, layer: this.resultLayer, title: 'Analysis results' });
    if (this.focus) out.push({ def: null, layer: this.focusLayer, title: 'Focus area' });
    return out;
  }
  basemapInfo() {
    return BASEMAPS.find((b) => b.id === this.basemap) || null;
  }

  extent3857(): Extent {
    return this.map.getView().calculateExtent(this.map.getSize());
  }
}
