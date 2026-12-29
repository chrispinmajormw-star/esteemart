// =====================================================================
// Live connectors used by the explorer: place search (Nominatim),
// OpenStreetMap features (Overpass), elevation (Terrain Tiles),
// Sentinel-2 scene search (Copernicus STAC) and World Bank figures.
// =====================================================================

import type { Feature, FeatureCollection, Geometry } from 'geojson';
import { fetchJson, fetchText } from '../net';

// ---------------- place search ----------------
export interface Place {
  name: string;
  detail: string;
  lon: number;
  lat: number;
  bbox?: [number, number, number, number];
  kind: string;
  source: 'Malawi boundaries' | 'OpenStreetMap';
}

let lastNominatim = 0;
export async function searchPlaces(q: string, malawiOnly: boolean): Promise<Place[]> {
  // Nominatim usage policy: at most one request per second
  const wait = 1100 - (Date.now() - lastNominatim);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastNominatim = Date.now();
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=jsonv2&limit=8&addressdetails=0${malawiOnly ? '&countrycodes=mw' : ''}`;
  const { data } = await fetchJson<{ display_name: string; name?: string; lat: string; lon: string; boundingbox?: string[]; type?: string; category?: string }[]>(url, {
    mode: 'direct',
    ttlMs: 24 * 3600_000,
  });
  return data.map((d) => ({
    name: d.name || d.display_name.split(',')[0],
    detail: d.display_name,
    lon: +d.lon,
    lat: +d.lat,
    bbox: d.boundingbox ? [+d.boundingbox[2], +d.boundingbox[0], +d.boundingbox[3], +d.boundingbox[1]] : undefined,
    kind: [d.category, d.type].filter(Boolean).join(' / '),
    source: 'OpenStreetMap',
  }));
}

// ---------------- OpenStreetMap features via Overpass ----------------
interface OsmElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  geometry?: { lat: number; lon: number }[];
  tags?: Record<string, string>;
}

export function overpassToGeoJSON(elements: OsmElement[]): FeatureCollection<Geometry, Record<string, unknown>> {
  const features: Feature<Geometry, Record<string, unknown>>[] = [];
  for (const e of elements) {
    const props: Record<string, unknown> = { osm_id: `${e.type}/${e.id}`, ...(e.tags || {}) };
    let geometry: Geometry | null = null;
    if (e.type === 'node' && e.lat != null) geometry = { type: 'Point', coordinates: [e.lon!, e.lat] };
    else if (e.geometry && e.geometry.length > 1) {
      const coords = e.geometry.map((p) => [p.lon, p.lat]);
      const closed = coords.length > 3 && coords[0][0] === coords[coords.length - 1][0] && coords[0][1] === coords[coords.length - 1][1];
      geometry = closed && (e.tags?.building || e.tags?.area === 'yes' || e.tags?.landuse) ? { type: 'Polygon', coordinates: [coords] } : { type: 'LineString', coordinates: coords };
    } else if (e.center) geometry = { type: 'Point', coordinates: [e.center.lon, e.center.lat] };
    if (geometry) features.push({ type: 'Feature', id: `${e.type}/${e.id}`, properties: props, geometry });
  }
  return { type: 'FeatureCollection', features };
}

export async function overpass(query: string, bbox: [number, number, number, number]) {
  const [w, s, e, n] = bbox.map((v) => +v.toFixed(4));
  const q = query.replace(/\{\{bbox\}\}/g, `${s},${w},${n},${e}`);
  const { data, via } = await fetchJson<{ elements: OsmElement[]; remark?: string }>(
    `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(q)}`,
    { ttlMs: 30 * 60_000, timeoutMs: 30_000 }
  );
  if (data.remark && /runtime error|timed out/i.test(data.remark)) throw new Error('OpenStreetMap could not answer for an area this large. Zoom in and try again.');
  return { collection: overpassToGeoJSON(data.elements || []), via, truncated: (data.elements || []).length >= 2900 };
}

// ---------------- elevation from Terrain Tiles (terrarium encoding) ----------------
const TERRAIN = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
const tileCache = new Map<string, Promise<ImageData>>();

function loadTile(z: number, x: number, y: number): Promise<ImageData> {
  const key = `${z}/${x}/${y}`;
  if (!tileCache.has(key)) {
    tileCache.set(
      key,
      new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          const c = document.createElement('canvas');
          c.width = c.height = 256;
          const ctx = c.getContext('2d', { willReadFrequently: true })!;
          ctx.drawImage(img, 0, 0);
          try {
            resolve(ctx.getImageData(0, 0, 256, 256));
          } catch {
            reject(new Error('Elevation tiles could not be read (blocked by the browser).'));
          }
        };
        img.onerror = () => reject(new Error('Elevation tiles could not be loaded.'));
        img.src = `${TERRAIN}/${key}.png`;
      })
    );
    if (tileCache.size > 200) tileCache.delete(tileCache.keys().next().value!);
  }
  return tileCache.get(key)!;
}

/** ground height in metres at a point (zoom 12 is about 30 m per pixel at the equator, close to the source data) */
export async function elevationAt(lon: number, lat: number, z = 12): Promise<number | null> {
  const n = 2 ** z;
  const xf = ((lon + 180) / 360) * n;
  const latR = (lat * Math.PI) / 180;
  const yf = ((1 - Math.log(Math.tan(latR) + 1 / Math.cos(latR)) / Math.PI) / 2) * n;
  const x = Math.floor(xf);
  const y = Math.floor(yf);
  const img = await loadTile(z, x, y);
  const px = Math.min(255, Math.floor((xf - x) * 256));
  const py = Math.min(255, Math.floor((yf - y) * 256));
  const i = (py * 256 + px) * 4;
  const h = img.data[i] * 256 + img.data[i + 1] + img.data[i + 2] / 256 - 32768;
  return h < -1000 ? null : Math.round(h * 10) / 10;
}

// ---------------- Copernicus STAC: Sentinel-2 scenes ----------------
export interface Scene {
  id: string;
  datetime: string;
  cloud: number | null;
  platform: string;
  geometry: Geometry;
  thumbnail?: string;
}

export async function searchSentinel2(bbox: [number, number, number, number], from: string, to: string, maxCloud: number): Promise<Scene[]> {
  const body = JSON.stringify({
    collections: ['sentinel-2-l2a'],
    bbox,
    datetime: `${from}T00:00:00Z/${to}T23:59:59Z`,
    limit: 50,
    filter: { op: '<=', args: [{ property: 'eo:cloud_cover' }, maxCloud] },
    'filter-lang': 'cql2-json',
    sortby: [{ field: 'properties.datetime', direction: 'desc' }],
  });
  const { data } = await fetchJson<{ features: { id: string; geometry: Geometry; properties: Record<string, unknown>; assets?: Record<string, { href: string }> }[] }>(
    'https://stac.dataspace.copernicus.eu/v1/search',
    { init: { method: 'POST', body, headers: { 'Content-Type': 'application/json' } }, ttlMs: 30 * 60_000 }
  );
  return (data.features || []).map((f) => ({
    id: f.id,
    datetime: String(f.properties.datetime || ''),
    cloud: typeof f.properties['eo:cloud_cover'] === 'number' ? (f.properties['eo:cloud_cover'] as number) : null,
    platform: String(f.properties.platform || 'Sentinel-2'),
    geometry: f.geometry,
    thumbnail: f.assets?.thumbnail?.href,
  }));
}

// ---------------- World Bank ----------------
export interface Indicator {
  label: string;
  value: number | null;
  year: string;
  unit: string;
}
export async function malawiIndicators(): Promise<Indicator[]> {
  const ids: [string, string, string][] = [
    ['SP.POP.TOTL', 'Population', 'people'],
    ['SP.RUR.TOTL.ZS', 'Rural population', '% of total'],
    ['AG.LND.TOTL.K2', 'Land area', 'km²'],
    ['AG.LND.FRST.ZS', 'Forest area', '% of land'],
  ];
  return Promise.all(
    ids.map(async ([id, label, unit]) => {
      try {
        const { data } = await fetchJson<[unknown, { value: number | null; date: string }[] | null]>(
          `https://api.worldbank.org/v2/country/MWI/indicator/${id}?format=json&mrnev=1`,
          { ttlMs: 24 * 3600_000 }
        );
        const v = data[1]?.[0];
        return { label, value: v?.value ?? null, year: v?.date || '', unit };
      } catch {
        return { label, value: null, year: '', unit };
      }
    })
  );
}

/** text from any URL through the connectors (used for WMS capabilities of added services) */
export const getText = fetchText;
