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
  grid: boolean;
  locator: boolean;
  about: boolean;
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
}

function cloneLayer(layer: BaseLayer, proj: string, engine: MapEngine): BaseLayer | null {
  const common = { opacity: layer.getOpacity(), zIndex: layer.getZIndex() };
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
    // map services draw in the view's projection unless told otherwise: ask for Web Mercator and let OpenLayers reproject
    if (src instanceof TileWMS) {
      src = new TileWMS({ url: src.getUrls()?.[0], params: src.getParams(), projection: 'EPSG:3857', attributions: src.getAttributions() ?? undefined, crossOrigin: (src as unknown as { crossOrigin_?: string }).crossOrigin_ ?? undefined, transition: 0 });
    } else if (src instanceof TileArcGISRest) {
      src = new TileArcGISRest({ url: src.getUrls()?.[0], params: src.getParams(), projection: 'EPSG:3857', transition: 0 });
    }
    return new TileLayer({ ...common, source: src as never });
  }
  return null;
}

async function renderMap(engine: MapEngine, o: LayoutOptions, cssW: number, cssH: number, onStatus?: (s: string) => void): Promise<MapImage> {
  const proj = o.projection === 'utm36s' ? 'EPSG:32736' : 'EPSG:3857';
  const pr = o.dpi / 96;
  const view0 = engine.map.getView();
  const rotation = view0.getRotation();
  const center3857 = view0.getCenter()!;
  const centerLonLat = toLonLat(center3857) as [number, number];
  const center = transform(center3857, 'EPSG:3857', proj);
  const viewExtent = transformExtent(engine.extent3857(), 'EPSG:3857', proj);
  const cosLat = Math.cos((centerLonLat[1] * Math.PI) / 180);
  const resolution = o.scale
    ? (o.scale * 0.0254) / 96 / (proj === 'EPSG:3857' ? cosLat : 1)
    : Math.max((viewExtent[2] - viewExtent[0]) / cssW, (viewExtent[3] - viewExtent[1]) / cssH);

  const div = document.createElement('div');
  Object.assign(div.style, { position: 'fixed', left: '-30000px', top: '0', width: `${cssW}px`, height: `${cssH}px` });
  document.body.appendChild(div);
  const layers = engine
    .printables()
    .map((p) => cloneLayer(p.layer, proj, engine))
    .filter((l): l is BaseLayer => !!l);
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
  div.querySelectorAll<HTMLCanvasElement>('.ol-layer canvas, canvas.ol-layer').forEach((c) => {
    if (!c.width) return;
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
  try {
    ctx.getImageData(0, 0, 1, 1);
  } catch {
    throw new Error('A layer from another server does not allow its images to be saved (usually an added WMS or ArcGIS service). Hide it and export again, or use Print.');
  }
  return { canvas, extent, proj, resolution, rotation, centerLonLat, timedOut };
}

// ---------------- helpers ----------------
const niceSteps = (span: number, target: number, steps: number[]) => {
  const raw = span / target;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  for (const s of steps) if (s * pow >= raw) return s * pow;
  return 10 * pow;
};
const fmtInt = (n: number) => Math.round(n).toLocaleString('en-US');
const dmsLabel = (v: number, pos: string, neg: string) => {
  const a = Math.abs(v);
  let d = Math.floor(a);
  let m = Math.round((a - d) * 60);
  if (m === 60) {
    d += 1;
    m = 0;
  }
  return `${d}°${m ? `${String(m).padStart(2, '0')}′` : ''}${v === 0 ? '' : v < 0 ? neg : pos}`;
};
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

export async function renderLayout(engine: MapEngine, o: LayoutOptions, onStatus?: (s: string) => void): Promise<LayoutResult> {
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
  const gutter = o.grid ? 5.5 : 1.5;
  const portrait = o.orientation === 'portrait';
  const panelH = o.legend || o.locator || o.about || o.north || o.scaleBar ? (portrait ? 58 : 42) : 0;
  const frameX = margin + gutter;
  const frameY = margin + titleH + 2 + gutter;
  const frameW = pw - 2 * margin - 2 * gutter;
  const frameH = ph - frameY - gutter - (panelH ? panelH + 3 : 0) - margin - 3;

  // 1. the map
  const cssW = Math.round((frameW / 25.4) * 96);
  const cssH = Math.round((frameH / 25.4) * 96);
  const img = await renderMap(engine, o, cssW, cssH, onStatus);
  if (img.timedOut) notes.push('Some map tiles were still loading after 45 seconds and may be missing.');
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
  ctx.fillText(`${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} · EstemGIS, an estemsol division`, mm(pw - margin - 4), mm(margin + titleH / 2 + 3.6));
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
  const toPx = (x: number, y: number) => [fx + ((x - e[0]) / (e[2] - e[0])) * fw, fy + ((e[3] - y) / (e[3] - e[1])) * fh];
  const lonlatOf = (x: number, y: number) => toLonLat([x, y], img.proj) as [number, number];
  const frameCornersLonLat: [number, number][] = [
    lonlatOf(e[0], e[1]),
    lonlatOf(e[2], e[1]),
    lonlatOf(e[2], e[3]),
    lonlatOf(e[0], e[3]),
  ];

  // 4. coordinate grid: ticks and labels on all four sides, crosses inside
  if (o.grid && Math.abs(img.rotation) < 1e-6) {
    ctx.font = sans(6);
    ctx.fillStyle = INK;
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1, mm(0.2));
    const tick = mm(1.6);
    const cross = mm(1.4);
    let xs: { v: number; label: string }[] = [];
    let ys: { v: number; label: string }[] = [];
    if (img.proj === 'EPSG:32736') {
      const sx = niceSteps(e[2] - e[0], portrait ? 4 : 6, [1, 2, 2.5, 5]);
      const sy = niceSteps(e[3] - e[1], 4, [1, 2, 2.5, 5]);
      for (let v = Math.ceil(e[0] / sx) * sx; v <= e[2]; v += sx) xs.push({ v, label: `${fmtInt(v).replace(/,/g, '')}` });
      for (let v = Math.ceil(e[1] / sy) * sy; v <= e[3]; v += sy) ys.push({ v, label: `${fmtInt(v).replace(/,/g, '')}` });
    } else {
      const lonA = lonlatOf(e[0], e[1])[0];
      const lonB = lonlatOf(e[2], e[1])[0];
      const latA = lonlatOf(e[0], e[1])[1];
      const latB = lonlatOf(e[0], e[3])[1];
      const DEG = [1 / 60, 2 / 60, 5 / 60, 10 / 60, 15 / 60, 0.5, 1, 2, 5, 10];
      const pick = (span: number, n: number) => DEG.find((s) => span / s <= n) || 10;
      const sx = pick(lonB - lonA, portrait ? 5 : 7);
      const sy = pick(latB - latA, 5);
      for (let v = Math.ceil(lonA / sx) * sx; v <= lonB; v += sx) xs.push({ v: fromLonLat([v, 0])[0], label: dmsLabel(v, 'E', 'W') });
      for (let v = Math.ceil(latA / sy) * sy; v <= latB; v += sy) ys.push({ v: fromLonLat([0, v])[1], label: dmsLabel(v, 'N', 'S') });
    }
    xs = xs.filter((t) => t.v > e[0] && t.v < e[2]);
    ys = ys.filter((t) => t.v > e[1] && t.v < e[3]);
    for (const t of xs) {
      const [x] = toPx(t.v, e[1]);
      ctx.beginPath();
      ctx.moveTo(x, fy);
      ctx.lineTo(x, fy - tick);
      ctx.moveTo(x, fy + fh);
      ctx.lineTo(x, fy + fh + tick);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillText(t.label, x, fy - tick - mm(0.6));
      ctx.fillText(t.label, x, fy + fh + tick + pt(6));
    }
    for (const t of ys) {
      const [, y] = toPx(e[0], t.v);
      ctx.beginPath();
      ctx.moveTo(fx, y);
      ctx.lineTo(fx - tick, y);
      ctx.moveTo(fx + fw, y);
      ctx.lineTo(fx + fw + tick, y);
      ctx.stroke();
      for (const [x0, rot] of [
        [fx - tick - mm(0.8), -Math.PI / 2],
        [fx + fw + tick + mm(0.8), Math.PI / 2],
      ] as const) {
        ctx.save();
        ctx.translate(x0, y);
        ctx.rotate(rot);
        ctx.textAlign = 'center';
        ctx.fillText(t.label, 0, 0);
        ctx.restore();
      }
    }
    // crosses where grid lines meet, on a white halo so they read on dark imagery
    for (const tx of xs)
      for (const ty of ys) {
        const [x, y] = toPx(tx.v, ty.v);
        for (const [col, wdt] of [
          ['rgba(255,255,255,0.85)', Math.max(2, mm(0.6))],
          [INK, Math.max(1, mm(0.2))],
        ] as const) {
          ctx.strokeStyle = col;
          ctx.lineWidth = wdt;
          ctx.beginPath();
          ctx.moveTo(x - cross, y);
          ctx.lineTo(x + cross, y);
          ctx.moveTo(x, y - cross);
          ctx.lineTo(x, y + cross);
          ctx.stroke();
        }
      }
    ctx.textAlign = 'left';
  } else if (o.grid) notes.push('The grid is left out when the map is rotated.');

  // scale of the printed map
  const groundPerCssPx = img.proj === 'EPSG:3857' ? img.resolution * Math.cos((img.centerLonLat[1] * Math.PI) / 180) : img.resolution;
  const exactDenom = (groundPerCssPx * 96) / 0.0254;
  const scaleDenominator = o.scale || (() => {
    const p = Math.pow(10, Math.floor(Math.log10(exactDenom)) - 1);
    return Math.round(exactDenom / p) * p;
  })();

  // 5. bottom panel
  if (panelH) {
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
              `Grid: UTM metres. Grid north is ${Math.abs(conv).toFixed(2)}° ${conv < 0 ? 'west' : 'east'} of true north at the centre.`,
            ]
          : [
              'Map projection: WGS 1984 Web Mercator (EPSG:3857)',
              'Grid: geographic coordinates, WGS 1984 (degrees)',
              'The scale is exact at the map centre only.',
            ];
      const srcs = new Set<string>();
      const bm = engine.basemapInfo();
      if (bm?.attributions && engine.printables().some((p) => !p.def && p.title === 'Basemap')) srcs.add(`Basemap: ${stripHtml(bm.attributions)}`);
      for (const p of engine.printables()) if (p.def) srcs.add(`${p.def.title}: ${stripHtml(p.def.attribution)}`);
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

// ---------------- saving ----------------
const slug = (s: string) => (s || 'map').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'map';

export async function saveLayout(r: LayoutResult, o: LayoutOptions) {
  const name = `${slug(o.title)}-${o.paper}-${o.orientation}-${o.dpi}dpi`;
  if (o.format === 'pdf') {
    const { jsPDF } = await import('jspdf');
    const [w, h] = pageSizeMm(o);
    const pdf = new jsPDF({ orientation: o.orientation, unit: 'mm', format: [w, h], compress: true });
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
