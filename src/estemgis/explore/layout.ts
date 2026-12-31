// =====================================================================
// Map layout export: a finished map sheet in the estemsol colours with
// title, coordinate grid, legend, north arrow, scale bar and ratio,
// locator maps, and an "About the map" box (coordinate system, sources).
//
// The map is redrawn off screen at the chosen paper size and resolution.
// In "UTM zone 36S" mode it is drawn in EPSG:32736 itself (raster tiles
// are reprojected by OpenLayers), so the grid lines are straight and the
// stated coordinate system is the one the map is really drawn in.
// =====================================================================

import OlMap from 'ol/Map';
import View from 'ol/View';
import TileLayer from 'ol/layer/Tile';
import VectorLayer from 'ol/layer/Vector';
import WebGLTileLayer from 'ol/layer/WebGLTile';
import VectorSource from 'ol/source/Vector';
import TileWMS from 'ol/source/TileWMS';
import TileArcGISRest from 'ol/source/TileArcGISRest';
import XYZ from 'ol/source/XYZ';
import TileState from 'ol/TileState';
import type Tile from 'ol/Tile';
import type ImageTile from 'ol/ImageTile';
import { createXYZ, extentFromProjection } from 'ol/tilegrid';
import type BaseLayer from 'ol/layer/Base';
import type Feature from 'ol/Feature';
import type { Geometry } from 'ol/geom';
import { register } from 'ol/proj/proj4';
import { fromLonLat, toLonLat, transform, transformExtent } from 'ol/proj';
import proj4 from 'proj4';
import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import type { Feature as GFeature, FeatureCollection, Geometry as GGeometry, Polygon as GPolygon, MultiPolygon as GMultiPolygon, Position } from 'geojson';
import type { MapEngine } from './engine';
import { WORLDCOVER_LEGEND, type LayerDef } from '../data/layers';
import { representativePoint, type AnyFeature } from '../lib/analysis';
import { fetchImage } from '../lib/net';

proj4.defs('EPSG:32736', '+proj=utm +zone=36 +south +datum=WGS84 +units=m +no_defs');
register(proj4);

// ---------------- options ----------------
export type Paper = 'A4' | 'A3' | 'A2' | 'Letter';
export const PAPERS: Record<Paper, [number, number]> = { A4: [297, 210], A3: [420, 297], A2: [594, 420], Letter: [279.4, 215.9] }; // landscape mm
export type Format = 'png' | 'jpeg' | 'pdf';
export type Projection = 'utm36s' | 'webmercator';

export interface LayoutOptions {
  title: string;
  subtitle: string;
  author: string;
  paper: Paper;
  orientation: 'landscape' | 'portrait';
  dpi: number;
  format: Format;
  projection: Projection;
  /** fixed scale denominator, or 0 to fit the current view */
  scale: number;
  legend: boolean;
  north: boolean;
  scaleBar: boolean;
  /** coordinate grid: none, latitude/longitude, UTM metres or both */
  grid: GridKind;
  gridLabels: GridLabels;
  gridStyle: GridStyle;
  /** grid spacing, 0 = automatic */
  gridStepDeg: number;
  gridStepM: number;
  locator: boolean;
  about: boolean;
  /** an area the person drew on the map (EPSG:3857); empty = what is on screen */
  area?: number[] | null;
  /** a full map sheet, or just the map picture (like a screenshot) */
  sheet?: 'layout' | 'map';
  /** where the legend, locator maps, about box and scale go */
  panel?: 'bottom' | 'left' | 'right';
}

/** "1:234,000", "234000", "1:250k", "1 : 1.5m" → 234000 / 250000 / 1500000; 0 if not a scale */
export function parseScale(text: string): number {
  const t = text.trim().toLowerCase().replace(/\s+/g, '').replace(/^1:/, '').replace(/,/g, '');
  const m = t.match(/^(\d+(?:\.\d+)?)([km]?)$/);
  if (!m) return 0;
  const v = Number(m[1]) * (m[2] === 'k' ? 1e3 : m[2] === 'm' ? 1e6 : 1);
  return Math.round(v);
}
export const SCALE_MIN = 100;
export const SCALE_MAX = 50_000_000;

export type GridKind = 'none' | 'latlon' | 'utm' | 'both';
export type GridLabels = 'dms' | 'dd';
export type GridStyle = 'ticks' | 'lines';
export const GRID_STEPS_DEG: [number, string][] = [
  [0, 'Automatic'], [1, '1°'], [0.5, '30′'], [0.25, '15′'], [1 / 6, '10′'], [1 / 12, '5′'], [1 / 30, '2′'], [1 / 60, '1′'], [1 / 120, '30″'], [1 / 360, '10″'],
];
export const GRID_STEPS_M: [number, string][] = [
  [0, 'Automatic'], [100000, '100 km'], [50000, '50 km'], [20000, '20 km'], [10000, '10 km'], [5000, '5 km'], [2000, '2 km'], [1000, '1 km'], [500, '500 m'], [250, '250 m'], [100, '100 m'],
];
/** saved choices from before the grid options existed */
export function normaliseGrid(g: unknown, projection: Projection): GridKind {
  if (g === 'none' || g === 'latlon' || g === 'utm' || g === 'both') return g;
  if (g === false) return 'none';
  return projection === 'utm36s' ? 'utm' : 'latlon';
}

export const MAX_MEGAPIXELS = 36;
export const pageSizeMm = (o: Pick<LayoutOptions, 'paper' | 'orientation'>): [number, number] => {
  const [w, h] = PAPERS[o.paper];
  return o.orientation === 'landscape' ? [w, h] : [h, w];
};
export const pagePixels = (o: Pick<LayoutOptions, 'paper' | 'orientation' | 'dpi'>) => {
  const [w, h] = pageSizeMm(o);
  return [Math.round((w / 25.4) * o.dpi), Math.round((h / 25.4) * o.dpi)];
};

// estemsol colours
const NAVY = '#071C41';
const BLUE = '#0690CF';
const INK = '#0B1220';
const MUTED = '#52627A';
const LINE = '#C9D7E8';

// ---------------- the map image ----------------
interface MapImage {
  canvas: HTMLCanvasElement;
  extent: number[]; // in the print projection
  proj: string;
  resolution: number; // projection units per CSS pixel
  rotation: number;
  centerLonLat: [number, number];
  timedOut: boolean;
  notes: string[];
  /** titles of layers that could not be put on the sheet */
  left: Set<string>;
}

// Images in an exported map must be ones the browser is allowed to save. Each tiled
// layer is copied for printing with a loader that fetches its images as files (direct,
// or through the gis-proxy for allowed hosts), so one unwilling server cannot block
// the whole export: that layer is left out and named in the notes instead.
interface PrintStats {
  title: string;
  total: number;
  failed: number;
}
function safeTileLoader(stats: PrintStats, urls: string[]) {
  return (tile: Tile, src: string) => {
    stats.total++;
    const image = (tile as ImageTile).getImage() as HTMLImageElement;
    fetchImage(src).then((blob) => {
      if (!blob) {
        stats.failed++;
        tile.setState(TileState.ERROR);
        return;
      }
      const u = URL.createObjectURL(blob);
      urls.push(u);
      image.src = u;
    });
  };
}
const printGrid = () => createXYZ({ extent: extentFromProjection('EPSG:3857'), tileSize: 512 });

function cloneLayer(layer: BaseLayer, proj: string, engine: MapEngine, i: number, stats: PrintStats, urls: string[]): BaseLayer | null {
  // each layer gets its own canvas (className), so a layer that still cannot be saved can be left out on its own
  const common = { opacity: layer.getOpacity(), zIndex: layer.getZIndex(), className: `ol-layer gp${i}` };
  if (layer instanceof VectorLayer) {
    const src = layer.getSource() as VectorSource | null;
    const feats = (src?.getFeatures() || []).map((f: Feature<Geometry>) => {
      const c = f.clone();
      if (proj !== 'EPSG:3857') c.getGeometry()?.transform('EPSG:3857', proj);
      return c;
    });
    return new VectorLayer({ ...common, source: new VectorSource({ features: feats }), style: layer.getStyle() as never, declutter: layer.getDeclutter?.() as never });
  }
  if (layer instanceof WebGLTileLayer) {
    const color = layer.get('printColor');
    return new WebGLTileLayer({ ...common, source: layer.getSource() as never, style: color ? { variables: { threshold: engine.lowland }, color } : undefined });
  }
  if (layer instanceof TileLayer) {
    let src = layer.getSource();
    const tileLoadFunction = safeTileLoader(stats, urls);
    // map services are asked for Web Mercator (OpenLayers reprojects) in larger tiles, so fewer requests
    if (src instanceof TileWMS) {
      src = new TileWMS({ url: src.getUrls()?.[0], params: src.getParams(), projection: 'EPSG:3857', tileGrid: printGrid(), attributions: src.getAttributions() ?? undefined, tileLoadFunction, transition: 0 });
    } else if (src instanceof TileArcGISRest) {
      src = new TileArcGISRest({ url: src.getUrls()?.[0], params: src.getParams(), projection: 'EPSG:3857', tileGrid: printGrid(), tileLoadFunction, transition: 0 });
    } else if (src instanceof XYZ) {
      src = new XYZ({ tileUrlFunction: src.getTileUrlFunction(), tileGrid: src.getTileGrid() ?? undefined, projection: src.getProjection() ?? undefined, attributions: src.getAttributions() ?? undefined, tileLoadFunction, transition: 0 });
    }
    return new TileLayer({ ...common, source: src as never });
  }
  return null;
}

async function renderMap(engine: MapEngine, o: LayoutOptions, cssW: number, cssH: number, onStatus?: (s: string) => void): Promise<MapImage> {
  const proj = o.projection === 'utm36s' ? 'EPSG:32736' : 'EPSG:3857';
  const pr = o.dpi / 96;
  const view0 = engine.map.getView();
  const area = o.area && o.area.length === 4 ? o.area : null;
  // a drawn area is a north-up box, so it is printed north up
  const rotation = area ? 0 : view0.getRotation();
  const center3857 = area ? [(area[0] + area[2]) / 2, (area[1] + area[3]) / 2] : view0.getCenter()!;
  const centerLonLat = toLonLat(center3857) as [number, number];
  const center = transform(center3857, 'EPSG:3857', proj);
  const viewExtent = transformExtent(area ?? engine.extent3857(), 'EPSG:3857', proj);
  const cosLat = Math.cos((centerLonLat[1] * Math.PI) / 180);
  const resolution = o.scale
    ? (o.scale * 0.0254) / 96 / (proj === 'EPSG:3857' ? cosLat : 1)
    : Math.max((viewExtent[2] - viewExtent[0]) / cssW, (viewExtent[3] - viewExtent[1]) / cssH);

  const div = document.createElement('div');
  Object.assign(div.style, { position: 'fixed', left: '-30000px', top: '0', width: `${cssW}px`, height: `${cssH}px` });
  document.body.appendChild(div);
  const urls: string[] = [];
  const stats: PrintStats[] = [];
  const layers: BaseLayer[] = [];
  engine.printables().forEach((p, i) => {
    const st: PrintStats = { title: p.def?.title || p.title, total: 0, failed: 0 };
    const l = cloneLayer(p.layer, proj, engine, i, st, urls);
    if (l) {
      stats[i] = st;
      layers.push(l);
    }
  });
  const map = new OlMap({ target: div, layers, controls: [], interactions: [], pixelRatio: pr, view: new View({ projection: proj, center, resolution, rotation }) });
  onStatus?.('Drawing the map…');
  let timedOut = false;
  await new Promise<void>((res) => {
    const t = window.setTimeout(() => {
      timedOut = true;
      res();
    }, 45_000);
    map.once('rendercomplete', () => {
      window.clearTimeout(t);
      res();
    });
  });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(cssW * pr);
  canvas.height = Math.round(cssH * pr);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const probe = document.createElement('canvas');
  probe.width = probe.height = 1;
  const pctx = probe.getContext('2d')!;
  const tainted = (c: HTMLCanvasElement) => {
    try {
      pctx.clearRect(0, 0, 1, 1);
      pctx.drawImage(c, 0, 0, 1, 1);
      pctx.getImageData(0, 0, 1, 1);
      return false;
    } catch {
      return true;
    }
  };
  const left = new Set<string>();
  div.querySelectorAll<HTMLCanvasElement>('.ol-layer canvas, canvas.ol-layer').forEach((c) => {
    if (!c.width) return;
    if (tainted(c)) {
      const k = (c.closest('[class*="gp"]')?.className.match(/\bgp(\d+)\b/) || [])[1];
      left.add(k !== undefined && stats[+k] ? stats[+k].title : 'A layer');
      return;
    }
    const parent = c.parentNode as HTMLElement;
    const op = parent.style.opacity || c.style.opacity;
    ctx.globalAlpha = op === '' ? 1 : Number(op);
    const m = c.style.transform.match(/^matrix\(([^(]*)\)$/);
    const v = m ? m[1].split(',').map(Number) : [parseFloat(c.style.width) / c.width, 0, 0, parseFloat(c.style.height) / c.height, 0, 0];
    ctx.setTransform(v[0] * pr, v[1] * pr, v[2] * pr, v[3] * pr, v[4] * pr, v[5] * pr);
    ctx.drawImage(c, 0, 0);
  });
  ctx.globalAlpha = 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const extent = map.getView().calculateExtent(map.getSize());
  map.setTarget(undefined);
  div.remove();
  urls.forEach((u) => URL.revokeObjectURL(u));
  const notes: string[] = [];
  for (const st of stats) {
    if (!st || !st.failed || left.has(st.title)) continue;
    if (st.failed >= st.total) left.add(st.title);
    else notes.push(`${st.title}: ${st.failed} of ${st.total} map images could not be loaded, so parts of it may be missing.`);
  }
  for (const t of left) notes.push(`${t} was left out: its server does not allow its map images to be saved. Everything else was exported.`);
  return { canvas, extent, proj, resolution, rotation, centerLonLat, timedOut, notes, left };
}

// ---------------- helpers ----------------
const niceSteps = (span: number, target: number, steps: number[]) => {
  const raw = span / target;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  for (const s of steps) if (s * pow >= raw) return s * pow;
  return 10 * pow;
};
const fmtInt = (n: number) => Math.round(n).toLocaleString('en-US');
const stripHtml = (s: string) => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

// legend entries from what is on the map
type Swatch = { color: string; label: string; shape: 'line' | 'fill' | 'point' | 'raster' };
function legendFor(def: LayerDef | null, title: string): { title: string; items: Swatch[] } | null {
  if (!def) {
    if (title === 'My drawings') return { title, items: [{ color: '#D6A44D', label: 'My drawings', shape: 'fill' }] };
    if (title === 'Analysis results') return { title, items: [{ color: '#C2410C', label: 'Analysis results', shape: 'line' }] };
    return null;
  }
  if (def.legend?.length) return { title: def.title, items: def.legend.map((l) => ({ color: l.color, label: l.label, shape: l.shape || 'fill' })) };
  if (def.id.startsWith('worldcover')) return { title: def.title, items: WORLDCOVER_LEGEND.map((l) => ({ color: l.color, label: l.label, shape: 'fill' as const })) };
  const sp = def.spec;
  if (sp.kind === 'geojson' || sp.kind === 'overpass') {
    const st = sp.style;
    const shape = st.point && !st.fill ? 'point' : st.fill ? 'fill' : 'line';
    return { title: def.title, items: [{ color: st.point?.fill || st.stroke || st.fill || BLUE, label: def.title, shape }] };
  }
  return { title: def.title, items: [{ color: '#9CC3DA', label: def.title, shape: 'raster' }] };
}

function drawSwatch(ctx: CanvasRenderingContext2D, s: Swatch, x: number, y: number, w: number, h: number, px: number) {
  ctx.save();
  if (s.shape === 'line') {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = Math.max(1, px * 0.6);
    ctx.beginPath();
    ctx.moveTo(x, y + h / 2);
    ctx.lineTo(x + w, y + h / 2);
    ctx.stroke();
  } else if (s.shape === 'point') {
    ctx.fillStyle = s.color;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(1, px * 0.25);
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, h * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (s.shape === 'raster') {
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#E3EBF5');
    g.addColorStop(1, s.color);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = LINE;
    ctx.strokeRect(x, y, w, h);
  } else {
    ctx.fillStyle = s.color;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = Math.max(1, px * 0.15);
    ctx.strokeRect(x, y, w, h);
  }
  ctx.restore();
}

// bundled boundaries for the locator maps
let bounds: Promise<{ adm0: FeatureCollection; adm1: FeatureCollection; adm2: FeatureCollection; adm3: FeatureCollection } | null> | null = null;
const loadBounds = () =>
  (bounds ??= Promise.all(['mwi_adm0', 'mwi_adm1', 'mwi_adm2', 'mwi_adm3'].map((f) => fetch(`/estemgis/data/${f}.geojson`).then((r) => r.json() as Promise<FeatureCollection>)))
    .then(([adm0, adm1, adm2, adm3]) => ({ adm0, adm1, adm2, adm3 }))
    .catch(() => null));

const rings = (g: GGeometry | null): Position[][] => (!g ? [] : g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat() : []);
const bboxOf = (fs: GFeature[]): [number, number, number, number] => {
  let b: [number, number, number, number] = [180, 90, -180, -90];
  for (const f of fs) for (const r of rings(f.geometry)) for (const [x, y] of r) b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)];
  return b;
};

/** a small locator map: background features, highlighted features and the map frame outline */
function drawLocator(
  ctx: CanvasRenderingContext2D,
  box: [number, number, number, number],
  layers: { fs: GFeature[]; fill: string; stroke: string; width: number }[],
  frame: [number, number][],
  fitTo: [number, number, number, number],
  px: number
) {
  const [x, y, w, h] = box;
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x, y, w, h);
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const pad = w * 0.06;
  const cos = Math.cos((((fitTo[1] + fitTo[3]) / 2) * Math.PI) / 180);
  const bw = (fitTo[2] - fitTo[0]) * cos;
  const bh = fitTo[3] - fitTo[1];
  const s = Math.min((w - 2 * pad) / bw, (h - 2 * pad) / bh);
  const ox = x + (w - bw * s) / 2;
  const oy = y + (h - bh * s) / 2;
  const P = ([lon, lat]: number[]) => [ox + (lon - fitTo[0]) * cos * s, oy + (fitTo[3] - lat) * s];
  for (const l of layers) {
    ctx.fillStyle = l.fill;
    ctx.strokeStyle = l.stroke;
    ctx.lineWidth = Math.max(1, l.width * px);
    for (const f of l.fs) {
      ctx.beginPath();
      for (const r of rings(f.geometry)) r.forEach((c, i) => (i ? ctx.lineTo(...(P(c) as [number, number])) : ctx.moveTo(...(P(c) as [number, number]))));
      if (l.fill !== 'none') ctx.fill('evenodd');
      if (l.stroke !== 'none') ctx.stroke();
    }
  }
  // the map frame: a rectangle, or a marker when it is too small to see
  const pts = frame.map(P);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  ctx.strokeStyle = '#E11D48';
  ctx.lineWidth = Math.max(1.5, px * 0.5);
  if (Math.max(...xs) - Math.min(...xs) < px * 2.5) {
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
    const cy = (Math.max(...ys) + Math.min(...ys)) / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, px * 2, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = Math.max(1, px * 0.25);
  ctx.strokeRect(x, y, w, h);
}

// ---------------- the sheet ----------------
export interface LayoutResult {
  canvas: HTMLCanvasElement;
  scaleDenominator: number;
  notes: string[];
}

/** size in CSS pixels of a map-picture export: the long side of the paper, the shape of the area (or the screen) */
export function pictureSize(engine: MapEngine, o: LayoutOptions): [number, number] {
  const a = o.area && o.area.length === 4 ? o.area : engine.extent3857();
  const ratio = (a[2] - a[0]) / Math.max(1, a[3] - a[1]);
  const long = Math.round((Math.max(...PAPERS[o.paper]) / 25.4) * 96);
  return ratio >= 1 ? [long, Math.max(50, Math.round(long / ratio))] : [Math.max(50, Math.round(long * ratio)), long];
}

/** the map picture only, with a line of credits along the bottom (the sources' licences ask for them) */
async function renderPicture(engine: MapEngine, o: LayoutOptions, onStatus?: (s: string) => void): Promise<LayoutResult> {
  const [cssW, cssH] = pictureSize(engine, o);
  const pr = o.dpi / 96;
  if ((cssW * pr * cssH * pr) / 1e6 > MAX_MEGAPIXELS) throw new Error('That picture is larger than a browser can draw safely. Choose a smaller paper size or a lower resolution.');
  const img = await renderMap(engine, o, cssW, cssH, onStatus);
  const notes = [...img.notes];
  if (img.timedOut) notes.push('Some map tiles were still loading after 45 seconds and may be missing.');
  const canvas = img.canvas;
  const ctx = canvas.getContext('2d')!;
  const srcs: string[] = [];
  const bm = engine.basemapInfo();
  if (bm?.attributions && engine.printables().some((p) => !p.def && p.title === 'Basemap')) srcs.push(stripHtml(bm.attributions));
  for (const p of engine.printables()) if (p.def && !img.left.has(p.def.title)) srcs.push(`${p.def.title}: ${stripHtml(p.def.attribution)}`);
  const size = Math.max(9, Math.round(7 * (o.dpi / 72)));
  ctx.font = `400 ${size}px "IBM Plex Sans", Arial, sans-serif`;
  const text = `${srcs.join(' · ')} · Made with EstemGIS`;
  const lines = wrap(ctx, text, canvas.width - size * 2).slice(0, 4);
  const h = lines.length * size * 1.35 + size * 0.8;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(0, canvas.height - h, canvas.width, h);
  ctx.fillStyle = INK;
  lines.forEach((l, i) => ctx.fillText(l, size, canvas.height - h + size * 1.2 + i * size * 1.35));
  const groundPerCssPx = img.proj === 'EPSG:3857' ? img.resolution * Math.cos((img.centerLonLat[1] * Math.PI) / 180) : img.resolution;
  return { canvas, scaleDenominator: o.scale || Math.round((groundPerCssPx * 96) / 0.0254), notes };
}

export async function renderLayout(engine: MapEngine, o: LayoutOptions, onStatus?: (s: string) => void): Promise<LayoutResult> {
  if (o.sheet === 'map') return renderPicture(engine, o, onStatus);
  const [pw, ph] = pageSizeMm(o);
  const [W, H] = pagePixels(o);
  if ((W * H) / 1e6 > MAX_MEGAPIXELS) throw new Error(`That is ${Math.round((W * H) / 1e6)} megapixels, more than a browser can draw safely. Choose a smaller paper size or a lower resolution.`);
  const mm = (v: number) => (v / 25.4) * o.dpi;
  const pt = (v: number) => (v / 72) * o.dpi; // font sizes in points
  const notes: string[] = [];
  await document.fonts?.ready;

  // page grid (mm)
  const margin = 8;
  const titleH = o.subtitle ? 15 : 12;
  const gridOn = o.grid !== 'none';
  const gutter = gridOn ? 5.5 : 1.5;
  const portrait = o.orientation === 'portrait';
  const hasPanel = o.legend || o.locator || o.about || o.north || o.scaleBar;
  const side = hasPanel && (o.panel === 'left' || o.panel === 'right') ? o.panel : null;
  // bottom: a band under the map; left or right: a column beside it, on either orientation
  const panelH = hasPanel && !side ? (portrait ? 58 : 42) : 0;
  const panelW = side ? Math.min(95, Math.max(52, pw * (portrait ? 0.3 : 0.24))) : 0;
  const frameX = margin + gutter + (side === 'left' ? panelW + 3 : 0);
  const frameY = margin + titleH + 2 + gutter;
  const frameW = pw - 2 * margin - 2 * gutter - (side ? panelW + 3 : 0);
  const frameH = ph - frameY - gutter - (panelH ? panelH + 3 : 0) - margin - 3;

  // 1. the map
  const cssW = Math.round((frameW / 25.4) * 96);
  const cssH = Math.round((frameH / 25.4) * 96);
  const img = await renderMap(engine, o, cssW, cssH, onStatus);
  if (img.timedOut) notes.push('Some map tiles were still loading after 45 seconds and may be missing.');
  notes.push(...img.notes);
  onStatus?.('Laying out the sheet…');

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  const sans = (size: number, weight = 400) => `${weight} ${pt(size)}px "IBM Plex Sans", Arial, sans-serif`;
  const display = (size: number, weight = 700) => `${weight} ${pt(size)}px Sora, "IBM Plex Sans", Arial, sans-serif`;

  // 2. title bar
  ctx.fillStyle = NAVY;
  ctx.fillRect(mm(margin), mm(margin), mm(pw - 2 * margin), mm(titleH));
  ctx.fillStyle = '#FFFFFF';
  ctx.font = display(portrait ? 16 : 18);
  const titleTxt = (o.title || 'Untitled map').toUpperCase();
  ctx.fillText(titleTxt, mm(margin + 5), mm(margin + (o.subtitle ? 8 : titleH / 2 + 2.4)), mm(pw * 0.62));
  if (o.subtitle) {
    ctx.font = sans(9);
    ctx.fillStyle = '#C9D7E8';
    ctx.fillText(o.subtitle, mm(margin + 5), mm(margin + 12.5), mm(pw * 0.62));
  }
  ctx.textAlign = 'right';
  ctx.font = sans(8, 600);
  ctx.fillStyle = '#FFFFFF';
  if (o.author) ctx.fillText(`Author: ${o.author}`, mm(pw - margin - 4), mm(margin + titleH / 2 - 0.3));
  ctx.font = sans(7);
  ctx.fillStyle = '#9FB6D6';
  ctx.fillText(`${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} · EstemGIS`, mm(pw - margin - 4), mm(margin + titleH / 2 + 3.6));
  ctx.textAlign = 'left';

  // 3. map image and frame
  const fx = mm(frameX);
  const fy = mm(frameY);
  const fw = mm(frameW);
  const fh = mm(frameH);
  ctx.drawImage(img.canvas, fx, fy, fw, fh);
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1, mm(0.35));
  ctx.strokeRect(fx, fy, fw, fh);

  const e = img.extent;
  const lonlatOf = (x: number, y: number) => toLonLat([x, y], img.proj) as [number, number];
  const frameCornersLonLat: [number, number][] = [
    lonlatOf(e[0], e[1]),
    lonlatOf(e[2], e[1]),
    lonlatOf(e[2], e[3]),
    lonlatOf(e[0], e[3]),
  ];

  // 4. coordinate grid
  if (gridOn && Math.abs(img.rotation) < 1e-6) {
    notes.push(...drawGrid(ctx, o, img, [fx, fy, fw, fh], { mm, pt, sans, portrait }));
  } else if (gridOn) notes.push('The grid is left out when the map is rotated. Draw an area to export it north up.');

  // scale of the printed map
  const groundPerCssPx = img.proj === 'EPSG:3857' ? img.resolution * Math.cos((img.centerLonLat[1] * Math.PI) / 180) : img.resolution;
  const exactDenom = (groundPerCssPx * 96) / 0.0254;
  const scaleDenominator = o.scale || (() => {
    const p = Math.pow(10, Math.floor(Math.log10(exactDenom)) - 1);
    return Math.round(exactDenom / p) * p;
  })();

  // 5. the panel: a band at the bottom, or a column on the left or right
  if (panelH || side) {
    const py = mm(ph - margin - panelH);
    const phh = mm(panelH);
    const left = mm(margin);
    const totalW = mm(pw - 2 * margin);
    const gap = mm(3);
    // widths: legend | locators | about | scale
    const parts: { key: string; w: number }[] = [];
    if (o.legend) parts.push({ key: 'legend', w: portrait ? 0.36 : 0.33 });
    if (o.locator) parts.push({ key: 'locator', w: portrait ? 0.22 : 0.26 });
    if (o.about) parts.push({ key: 'about', w: portrait ? 0.24 : 0.25 });
    if (o.north || o.scaleBar) parts.push({ key: 'scale', w: portrait ? 0.18 : 0.16 });
    const sum = parts.reduce((a, p) => a + p.w, 0);
    let x = left;
    const avail = totalW - gap * (parts.length - 1);
    const boxes: Record<string, [number, number, number, number]> = {};
    if (side) {
      // stacked top to bottom beside the map, from the top of the map frame (with its grid) to its bottom
      const cx = side === 'left' ? mm(margin) : mm(pw - margin - panelW);
      const top = mm(frameY - gutter);
      const colH = mm(frameH + 2 * gutter);
      const heights: Record<string, number> = { legend: 0.36, locator: portrait ? 0.2 : 0.24, about: 0.26, scale: 0.16 };
      const hs = parts.reduce((a, p) => a + heights[p.key], 0);
      const availH = colH - gap * (parts.length - 1);
      let y = top;
      for (const p of parts) {
        const h = (heights[p.key] / hs) * availH;
        boxes[p.key] = [cx, y, mm(panelW), h];
        y += h + gap;
      }
    } else
      for (const p of parts) {
        const w = (p.w / sum) * avail;
        boxes[p.key] = [x, py, w, phh];
        x += w + gap;
      }

    // legend
    if (boxes.legend) {
      const [lx, ly, lw, lh] = boxes.legend;
      const headH = mm(6);
      ctx.fillStyle = BLUE;
      ctx.fillRect(lx, ly, lw, headH);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = display(10);
      ctx.fillText('Legend', lx + mm(3), ly + headH / 2 + pt(3.4));
      ctx.strokeStyle = LINE;
      ctx.lineWidth = Math.max(1, mm(0.2));
      ctx.strokeRect(lx, ly, lw, lh);
      const groups = engine
        .printables()
        .slice()
        .reverse()
        .filter((p) => !img.left.has(p.def?.title || p.title))
        .map((p) => legendFor(p.def, p.title))
        .filter((g): g is { title: string; items: Swatch[] } => !!g);
      // rows: a header for multi-item layers, then the items
      const rows: ({ head: string } | { sw: Swatch })[] = [];
      for (const g of groups) {
        if (g.items.length > 1) rows.push({ head: g.title });
        g.items.forEach((it) => rows.push({ sw: it }));
      }
      const innerTop = ly + headH + mm(2);
      const innerH = lh - headH - mm(3);
      let size = 7.5;
      let cols = 2;
      let rowH = pt(size) * 1.55;
      // shrink until everything fits, down to 5.5 pt and three columns
      for (;;) {
        rowH = pt(size) * 1.55;
        const perCol = Math.max(1, Math.floor(innerH / rowH));
        cols = Math.min(3, Math.ceil(rows.length / perCol));
        if (cols <= (lw > mm(70) ? 3 : 2) && rows.length <= perCol * cols) break;
        if (size <= 5.5) break;
        size -= 0.5;
      }
      const perCol = Math.max(1, Math.floor(innerH / rowH));
      const maxCols = lw > mm(70) ? 3 : 2;
      cols = Math.max(1, Math.min(maxCols, Math.ceil(rows.length / perCol)));
      const colW = (lw - mm(4)) / cols;
      const shown = rows.slice(0, perCol * cols);
      shown.forEach((r, i) => {
        const c = Math.floor(i / perCol);
        const rr = i % perCol;
        const rx = lx + mm(2.5) + c * colW;
        const ry = innerTop + rr * rowH;
        if ('head' in r) {
          ctx.font = sans(size, 700);
          ctx.fillStyle = NAVY;
          ctx.fillText(r.head, rx, ry + rowH * 0.7, colW - mm(2));
        } else {
          const sw = pt(size) * 1.8;
          drawSwatch(ctx, r.sw, rx, ry + rowH * 0.15, sw, rowH * 0.62, mm(1));
          ctx.font = sans(size);
          ctx.fillStyle = INK;
          ctx.fillText(r.sw.label, rx + sw + mm(1.5), ry + rowH * 0.7, colW - sw - mm(3));
        }
      });
      if (rows.length > shown.length) notes.push(`The legend had room for ${shown.length} of ${rows.length} entries; hide some layers or use a larger paper size.`);
      if (!rows.length) {
        ctx.font = sans(7);
        ctx.fillStyle = MUTED;
        ctx.fillText('Basemap only', lx + mm(3), innerTop + pt(8));
      }
    }

    // locator maps
    if (boxes.locator) {
      const [bx, by, bw, bh] = boxes.locator;
      const b = await loadBounds();
      if (b) {
        const center = img.centerLonLat;
        const pt0 = { type: 'Point' as const, coordinates: center };
        const district = (b.adm2.features as GFeature<GPolygon | GMultiPolygon>[]).find((f) => booleanPointInPolygon(pt0, f));
        const two = !!district && bw > mm(40);
        const iw = two ? (bw - mm(2)) / 2 : bw;
        const inMw = bboxOf(b.adm0.features);
        drawLocator(
          ctx,
          [bx, by, iw, bh],
          [
            { fs: b.adm1.features, fill: '#EEF3F9', stroke: '#9FB6D6', width: 0.15 },
            { fs: district ? [district] : [], fill: BLUE, stroke: NAVY, width: 0.15 },
            { fs: b.adm0.features, fill: 'none', stroke: NAVY, width: 0.25 },
          ],
          frameCornersLonLat,
          inMw,
          mm(1)
        );
        const caption = (t: string, x0: number, maxW: number) => {
          ctx.font = sans(6, 600);
          const w = Math.min(ctx.measureText(t).width, maxW);
          ctx.fillStyle = 'rgba(255,255,255,0.92)';
          ctx.fillRect(x0 - mm(0.8), by + bh - mm(1.5) - pt(6), w + mm(1.6), pt(6) + mm(1));
          ctx.fillStyle = MUTED;
          ctx.fillText(t, x0, by + bh - mm(1.5), maxW);
        };
        caption('Malawi', bx + mm(1.5), iw - mm(3));
        if (two && district) {
          const tas = (b.adm3.features as AnyFeature[]).filter((t) => {
            const p = representativePoint(t);
            return p && booleanPointInPolygon({ type: 'Point', coordinates: p }, district);
          });
          drawLocator(
            ctx,
            [bx + iw + mm(2), by, iw, bh],
            [
              { fs: tas as GFeature[], fill: '#F7FAFD', stroke: '#9FB6D6', width: 0.12 },
              { fs: [district], fill: 'none', stroke: NAVY, width: 0.3 },
            ],
            frameCornersLonLat,
            bboxOf([district]),
            mm(1)
          );
          caption(`${String(district.properties?.name || '')} district`, bx + iw + mm(3.5), iw - mm(4));
        }
      } else notes.push('The locator map could not load the boundary files.');
    }

    // about the map
    if (boxes.about) {
      const [ax, ay, aw, ah] = boxes.about;
      ctx.fillStyle = BLUE;
      ctx.fillRect(ax, ay, aw, ah);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = display(10);
      ctx.fillText('About the map', ax + mm(3), ay + mm(5.5));
      const conv = img.proj === 'EPSG:32736' ? (img.centerLonLat[0] - 33) * Math.sin((img.centerLonLat[1] * Math.PI) / 180) : 0;
      const lines =
        img.proj === 'EPSG:32736'
          ? [
              'Coordinate system: WGS 1984 UTM Zone 36S (EPSG:32736)',
              'Projection: Transverse Mercator · Datum: WGS 1984',
              'False Easting: 500,000 m · False Northing: 10,000,000 m',
              'Central Meridian: 33° E · Scale Factor: 0.9996 · Latitude of Origin: 0°',
              `Grid north is ${Math.abs(conv).toFixed(2)}° ${conv < 0 ? 'west' : 'east'} of true north at the centre.`,
              ...gridAbout(o),
            ]
          : ['Map projection: WGS 1984 Web Mercator (EPSG:3857)', ...gridAbout(o), 'The scale is exact at the map centre only.'];
      const srcs = new Set<string>();
      const bm = engine.basemapInfo();
      if (bm?.attributions && engine.printables().some((p) => !p.def && p.title === 'Basemap')) srcs.add(`Basemap: ${stripHtml(bm.attributions)}`);
      for (const p of engine.printables()) if (p.def && !img.left.has(p.def.title)) srcs.add(`${p.def.title}: ${stripHtml(p.def.attribution)}`);
      const derived = engine.printables().filter((p) => p.def && (p.def.nature === 'Derived in your browser' || p.def.nature === 'Model output'));
      let size = 6.4;
      let y = 0;
      for (;;) {
        ctx.font = sans(size);
        const lh = pt(size) * 1.32;
        y = ay + mm(9);
        const all = [...lines, ...(derived.length ? [`Screening layers (${derived.map((d) => d.def!.title).join(', ')}) are not validated.`] : []), 'Sources:', ...srcs];
        const wrapped = all.flatMap((t) => wrap(ctx, t, aw - mm(6)));
        if (y + wrapped.length * lh <= ay + ah - mm(2) || size <= 4.8) {
          for (const t of wrapped) {
            if (y > ay + ah - mm(2)) break;
            ctx.font = t === 'Sources:' ? sans(size, 700) : sans(size);
            ctx.fillText(t, ax + mm(3), y);
            y += lh;
          }
          break;
        }
        size -= 0.3;
      }
    }

    // scale and north arrow
    if (boxes.scale) {
      const [sx, sy, sw, sh] = boxes.scale;
      const headH = sh * 0.42;
      ctx.fillStyle = NAVY;
      ctx.fillRect(sx, sy, sw, headH);
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.font = display(11);
      ctx.fillText('SCALE', sx + sw / 2, sy + headH * 0.42);
      ctx.font = display(12);
      ctx.fillText(`1:${fmtInt(scaleDenominator)}`, sx + sw / 2, sy + headH * 0.82, sw - mm(2));
      ctx.textAlign = 'left';
      const restY = sy + headH + mm(2);
      const restH = sh - headH - mm(2);
      // wide box: arrow beside the bar; narrow box: arrow above the bar
      const stacked = sw < mm(42) && o.north && o.scaleBar;
      const arrowW = o.north && !stacked ? Math.min(mm(9), sw * 0.3) : 0;
      if (o.scaleBar) {
        const barMaxW = sw - arrowW - mm(6);
        const metresPerPx = groundPerCssPx * (96 / o.dpi); // ground metres per output pixel
        const maxM = barMaxW * metresPerPx;
        const pow = Math.pow(10, Math.floor(Math.log10(maxM)));
        const lenM = [5, 2, 1].map((k) => k * pow).find((v) => v <= maxM) || pow;
        const barW = lenM / metresPerPx;
        const bx = sx + mm(3);
        const by = stacked ? restY + restH * 0.82 : restY + restH * 0.55;
        const bh = mm(1.4);
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = i % 2 ? '#FFFFFF' : INK;
          ctx.fillRect(bx + (barW / 4) * i, by, barW / 4, bh);
        }
        ctx.strokeStyle = INK;
        ctx.lineWidth = Math.max(1, mm(0.15));
        ctx.strokeRect(bx, by, barW, bh);
        const unit = lenM >= 1000 ? 'km' : 'm';
        const f = (m: number) => (unit === 'km' ? `${+(m / 1000).toFixed(2)}` : `${Math.round(m)}`);
        ctx.font = sans(6);
        ctx.fillStyle = INK;
        ctx.textAlign = 'center';
        const endTxt = `${f(lenM)} ${unit}`;
        ctx.fillText('0', bx, by - mm(0.8));
        // the middle label only when there is room for it
        if (barW / 2 > ctx.measureText(f(lenM / 2)).width + ctx.measureText(endTxt).width / 2 + mm(2)) ctx.fillText(f(lenM / 2), bx + barW / 2, by - mm(0.8));
        ctx.textAlign = 'left';
        ctx.fillText(endTxt, bx + barW - ctx.measureText(endTxt).width / 2, by - mm(0.8));
      }
      // north arrow pointing to true north
      if (o.north) {
        const conv = img.proj === 'EPSG:32736' ? (img.centerLonLat[0] - 33) * Math.sin((img.centerLonLat[1] * Math.PI) / 180) : 0;
        const ang = img.rotation - (conv * Math.PI) / 180;
        const cx = stacked || !o.scaleBar ? sx + sw / 2 : sx + sw - arrowW / 2 - mm(1.5);
        const cy = stacked ? restY + restH * 0.36 : restY + restH * 0.58;
        const len = Math.min(stacked ? restH * 0.45 : restH * 0.75, mm(11));
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.moveTo(0, -len / 2);
        ctx.lineTo(len * 0.22, len / 2);
        ctx.lineTo(0, len * 0.28);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = INK;
        ctx.lineWidth = Math.max(1, mm(0.15));
        ctx.beginPath();
        ctx.moveTo(0, -len / 2);
        ctx.lineTo(-len * 0.22, len / 2);
        ctx.lineTo(0, len * 0.28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.font = display(9);
        ctx.fillStyle = INK;
        ctx.textAlign = 'center';
        ctx.fillText('N', 0, -len / 2 - mm(1));
        ctx.restore();
        ctx.textAlign = 'left';
      }
      ctx.strokeStyle = LINE;
      ctx.lineWidth = Math.max(1, mm(0.2));
      ctx.strokeRect(sx, sy, sw, sh);
    }
  }

  // 6. footer
  ctx.font = sans(5.6);
  ctx.fillStyle = MUTED;
  ctx.textAlign = 'right';
  ctx.fillText('Made with EstemGIS · estemsol.cc.cd/estemgis · Map data sources are listed under About the map', mm(pw - margin), mm(ph - margin + 4.5));
  ctx.textAlign = 'left';
  if (Math.abs(exactDenom - scaleDenominator) / exactDenom > 0.02 && !o.scale) notes.push(`The scale ratio is rounded: the exact scale is 1:${fmtInt(exactDenom)}.`);
  return { canvas, scaleDenominator, notes };
}

// ---------------- coordinate grids ----------------
function gridAbout(o: LayoutOptions): string[] {
  const ll = o.gridLabels === 'dd' ? 'decimal degrees' : 'degrees and minutes';
  if (o.grid === 'latlon') return [`Grid: latitude and longitude, WGS 1984 (${ll})`];
  if (o.grid === 'utm') return ['Grid: UTM Zone 36S, metres (Eastings and Northings)'];
  if (o.grid === 'both') return [`Grid: latitude and longitude in black, top and left (${ll}); UTM Zone 36S metres in blue, bottom and right`];
  return [];
}

const pad2 = (n: number) => String(n).padStart(2, '0');
function degLabel(v: number, axis: 'x' | 'y', step: number, style: GridLabels) {
  const hemi = Math.abs(v) < 1e-9 ? '' : axis === 'x' ? (v < 0 ? 'W' : 'E') : v < 0 ? 'S' : 'N';
  const a = Math.abs(v);
  if (style === 'dd') {
    const dec = step >= 1 - 1e-9 ? 0 : step >= 0.1 - 1e-9 ? 1 : step >= 0.01 - 1e-9 ? 2 : 3;
    return `${a.toFixed(dec)}°${hemi}`;
  }
  const total = Math.round(a * 3600);
  const d = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  if (step >= 1 - 1e-9) return `${d}°${hemi}`;
  if (step >= 1 / 60 - 1e-9) return `${d}°${pad2(m)}′${hemi}`;
  return `${d}°${pad2(m)}′${pad2(sec)}″${hemi}`;
}
const AUTO_DEG = [1 / 360, 1 / 120, 1 / 60, 1 / 30, 1 / 12, 1 / 6, 0.25, 0.5, 1, 2, 5, 10];

type Side = 'top' | 'bottom' | 'left' | 'right';
interface Family {
  xs: { v: number; label: string }[];
  ys: { v: number; label: string }[];
  line: (axis: 'x' | 'y', v: number) => number[][]; // page pixels
  point: (vx: number, vy: number) => number[]; // page pixels
  sides: Side[];
  color: string;
  dash: boolean;
  utm: boolean;
}

function drawGrid(
  ctx: CanvasRenderingContext2D,
  o: LayoutOptions,
  img: MapImage,
  [fx, fy, fw, fh]: number[],
  u: { mm: (v: number) => number; pt: (v: number) => number; sans: (size: number, weight?: number) => string; portrait: boolean }
): string[] {
  const notes: string[] = [];
  const e = img.extent;
  const toPx = (p: number[]) => [fx + ((p[0] - e[0]) / (e[2] - e[0])) * fw, fy + ((e[3] - p[1]) / (e[3] - e[1])) * fh];
  // points around the frame edge, to find the coordinate range shown
  const edge: number[][] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const x = e[0] + t * (e[2] - e[0]);
    const y = e[1] + t * (e[3] - e[1]);
    edge.push([x, e[1]], [x, e[3]], [e[0], y], [e[2], y]);
  }
  const range = (pts: number[][]) => [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
  const ticks = (min: number, max: number, step: number) => {
    const out: number[] = [];
    for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + 1e-9; v += step) out.push(Math.round(v / step) * step);
    return out;
  };
  const families: Family[] = [];
  const both = o.grid === 'both';

  if (o.grid === 'latlon' || both) {
    const ll = edge.map((p) => toLonLat(p, img.proj));
    const [lonA, latA, lonB, latB] = range(ll);
    const auto = (span: number, n: number) => AUTO_DEG.find((st) => span / st <= n) || 10;
    let sx = o.gridStepDeg || auto(lonB - lonA, u.portrait ? 5 : 7);
    let sy = o.gridStepDeg || auto(latB - latA, 5);
    if ((lonB - lonA) / sx > 40 || (latB - latA) / sy > 40) {
      notes.push('The chosen latitude/longitude spacing is too close for this area, so an automatic spacing was used.');
      sx = auto(lonB - lonA, u.portrait ? 5 : 7);
      sy = auto(latB - latA, 5);
    }
    const padLon = (lonB - lonA) * 0.1;
    const padLat = (latB - latA) * 0.1;
    families.push({
      xs: ticks(lonA, lonB, sx).map((v) => ({ v, label: degLabel(v, 'x', sx, o.gridLabels) })),
      ys: ticks(latA, latB, sy).map((v) => ({ v, label: degLabel(v, 'y', sy, o.gridLabels) })),
      line: (axis, v) =>
        Array.from({ length: 49 }, (_, i) => {
          const t = i / 48;
          const c = axis === 'x' ? [v, latA - padLat + t * (latB - latA + 2 * padLat)] : [lonA - padLon + t * (lonB - lonA + 2 * padLon), v];
          return toPx(fromLonLat(c, img.proj));
        }),
      point: (vx, vy) => toPx(fromLonLat([vx, vy], img.proj)),
      sides: both ? ['top', 'left'] : ['top', 'bottom', 'left', 'right'],
      color: INK,
      dash: false,
      utm: false,
    });
  }
  if (o.grid === 'utm' || both) {
    const um = edge.map((p) => transform(p, img.proj, 'EPSG:32736'));
    const [eA, nA, eB, nB] = range(um);
    let sx = o.gridStepM || niceSteps(eB - eA, u.portrait ? 4 : 6, [1, 2, 2.5, 5]);
    let sy = o.gridStepM || niceSteps(nB - nA, 4, [1, 2, 2.5, 5]);
    if ((eB - eA) / sx > 40 || (nB - nA) / sy > 40) {
      notes.push('The chosen UTM spacing is too close for this area, so an automatic spacing was used.');
      sx = niceSteps(eB - eA, u.portrait ? 4 : 6, [1, 2, 2.5, 5]);
      sy = niceSteps(nB - nA, 4, [1, 2, 2.5, 5]);
    }
    const padE = (eB - eA) * 0.1;
    const padN = (nB - nA) * 0.1;
    const xs = ticks(eA, eB, sx).map((v) => ({ v, label: String(Math.round(v)) }));
    const ys = ticks(nA, nB, sy).map((v) => ({ v, label: String(Math.round(v)) }));
    families.push({
      xs,
      ys,
      line: (axis, v) =>
        Array.from({ length: 17 }, (_, i) => {
          const t = i / 16;
          const c = axis === 'x' ? [v, nA - padN + t * (nB - nA + 2 * padN)] : [eA - padE + t * (eB - eA + 2 * padE), v];
          return toPx(transform(c, 'EPSG:32736', img.proj));
        }),
      point: (vx, vy) => toPx(transform([vx, vy], 'EPSG:32736', img.proj)),
      sides: both ? ['bottom', 'right'] : ['top', 'bottom', 'left', 'right'],
      color: both ? BLUE : INK,
      dash: both,
      utm: true,
    });
  }

  // where a grid line crosses a frame edge
  const crossAt = (pts: number[][], side: Side): number | null => {
    const horiz = side === 'top' || side === 'bottom';
    const k = side === 'top' ? fy : side === 'bottom' ? fy + fh : side === 'left' ? fx : fx + fw;
    for (let i = 1; i < pts.length; i++) {
      const a = horiz ? pts[i - 1][1] : pts[i - 1][0];
      const b = horiz ? pts[i][1] : pts[i][0];
      if ((a - k) * (b - k) > 0 || a === b) continue;
      const t = (k - a) / (b - a);
      const v = horiz ? pts[i - 1][0] + t * (pts[i][0] - pts[i - 1][0]) : pts[i - 1][1] + t * (pts[i][1] - pts[i - 1][1]);
      const lo = horiz ? fx : fy;
      const hi = horiz ? fx + fw : fy + fh;
      if (v > lo + 1 && v < hi - 1) return v;
    }
    return null;
  };

  const tick = u.mm(1.6);
  const cross = u.mm(1.4);
  const halo = (col: string, w: number, path: () => void, dash: boolean, light = false) => {
    for (const [c, lw] of [
      [light ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.8)', Math.max(light ? 1.5 : 2, u.mm(light ? 0.35 : 0.6))],
      [col, w],
    ] as const) {
      ctx.strokeStyle = c;
      ctx.lineWidth = lw;
      ctx.setLineDash(dash && c === col ? [u.mm(1.6), u.mm(1)] : []);
      ctx.beginPath();
      path();
      ctx.stroke();
    }
    ctx.setLineDash([]);
  };

  // lines or crosses inside the frame
  ctx.save();
  ctx.beginPath();
  ctx.rect(fx, fy, fw, fh);
  ctx.clip();
  for (const f of families) {
    if (o.gridStyle === 'lines') {
      for (const [axis, list] of [['x', f.xs], ['y', f.ys]] as const)
        for (const t of list) {
          const pts = f.line(axis, t.v);
          halo(f.color, Math.max(1, u.mm(0.18)), () => pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))), f.dash, true);
        }
    } else {
      for (const tx of f.xs)
        for (const ty of f.ys) {
          const [x, y] = f.point(tx.v, ty.v);
          if (x < fx || x > fx + fw || y < fy || y > fy + fh) continue;
          halo(f.color, Math.max(1, u.mm(0.2)), () => {
            ctx.moveTo(x - cross, y);
            ctx.lineTo(x + cross, y);
            ctx.moveTo(x, y - cross);
            ctx.lineTo(x, y + cross);
          }, false);
        }
    }
  }
  ctx.restore();

  // ticks and labels on the frame edges
  ctx.font = u.sans(6);
  for (const f of families) {
    ctx.fillStyle = f.color;
    ctx.strokeStyle = f.color;
    ctx.lineWidth = Math.max(1, u.mm(0.2));
    for (const side of f.sides) {
      const horiz = side === 'top' || side === 'bottom';
      let lastEnd = -Infinity;
      const list = (horiz ? f.xs : f.ys).map((t) => ({ t, at: crossAt(f.line(horiz ? 'x' : 'y', t.v), side) })).filter((x): x is { t: { v: number; label: string }; at: number } => x.at !== null);
      list.sort((a, b) => a.at - b.at);
      list.forEach(({ t, at }, idx) => {
        const label = f.utm && idx === 0 ? `${t.label}${horiz ? 'mE' : 'mN'}` : t.label;
        ctx.beginPath();
        if (side === 'top') (ctx.moveTo(at, fy), ctx.lineTo(at, fy - tick));
        if (side === 'bottom') (ctx.moveTo(at, fy + fh), ctx.lineTo(at, fy + fh + tick));
        if (side === 'left') (ctx.moveTo(fx, at), ctx.lineTo(fx - tick, at));
        if (side === 'right') (ctx.moveTo(fx + fw, at), ctx.lineTo(fx + fw + tick, at));
        ctx.stroke();
        const w = ctx.measureText(label).width;
        if (at - w / 2 < lastEnd + u.mm(1.5)) return; // too close to the last label
        lastEnd = at + w / 2;
        ctx.textAlign = 'center';
        if (side === 'top') ctx.fillText(label, at, fy - tick - u.mm(0.6));
        else if (side === 'bottom') ctx.fillText(label, at, fy + fh + tick + u.pt(6));
        else {
          ctx.save();
          ctx.translate(side === 'left' ? fx - tick - u.mm(0.8) : fx + fw + tick + u.mm(0.8), at);
          ctx.rotate(side === 'left' ? -Math.PI / 2 : Math.PI / 2);
          ctx.fillText(label, 0, 0);
          ctx.restore();
        }
      });
    }
  }
  ctx.textAlign = 'left';
  return notes;
}

// ---------------- saving ----------------
const slug = (s: string) => (s || 'map').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'map';

const r0 = (c: HTMLCanvasElement) => c.width / c.height;

export async function saveLayout(r: LayoutResult, o: LayoutOptions) {
  const name = o.sheet === 'map' ? `${slug(o.title)}-map-${o.dpi}dpi` : `${slug(o.title)}-${o.paper}-${o.orientation}-${o.dpi}dpi`;
  if (o.format === 'pdf') {
    const { jsPDF } = await import('jspdf');
    let [w, h] = pageSizeMm(o);
    if (o.sheet === 'map') {
      // the page takes the picture's shape, with the paper's long side
      const long = Math.max(...PAPERS[o.paper]);
      const ratio = r0(r.canvas);
      [w, h] = ratio >= 1 ? [long, long / ratio] : [long * ratio, long];
    }
    const pdf = new jsPDF({ orientation: w >= h ? 'landscape' : 'portrait', unit: 'mm', format: [w, h], compress: true });
    pdf.setProperties({ title: o.title, author: o.author, creator: 'EstemGIS (estemsol)', subject: o.subtitle });
    pdf.addImage(r.canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, w, h, undefined, 'FAST');
    pdf.save(`${name}.pdf`);
    return;
  }
  const type = o.format === 'png' ? 'image/png' : 'image/jpeg';
  const blob: Blob | null = await new Promise((res) => r.canvas.toBlob(res, type, 0.92));
  if (!blob) throw new Error('The image could not be created.');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}.${o.format === 'png' ? 'png' : 'jpg'}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
