// =====================================================================
// Spatial analysis used by the EstemGIS explorer. Pure functions on
// GeoJSON (lon/lat, WGS 84) so they can be unit tested without a map:
// see tests/estemgis/analysis.test.mjs. Areas and lengths are geodesic.
// =====================================================================

import area from '@turf/area';
import buffer from '@turf/buffer';
import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import intersect from '@turf/intersect';
import length from '@turf/length';
import along from '@turf/along';
import bbox from '@turf/bbox';
import { featureCollection, lineString } from '@turf/helpers';
import proj4 from 'proj4';
import type { Feature, FeatureCollection, Geometry, LineString, MultiPolygon, Point, Polygon, Position } from 'geojson';

export type AnyFeature = Feature<Geometry, Record<string, unknown>>;
export type Poly = Feature<Polygon | MultiPolygon, Record<string, unknown>>;

proj4.defs('EPSG:32736', '+proj=utm +zone=36 +south +datum=WGS84 +units=m +no_defs');

export const isPoly = (f: AnyFeature): f is Poly => !!f.geometry && (f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon');
export const isLine = (f: AnyFeature) => !!f.geometry && (f.geometry.type === 'LineString' || f.geometry.type === 'MultiLineString');
export const isPoint = (f: AnyFeature) => !!f.geometry && f.geometry.type === 'Point';

/** geodesic area in square kilometres */
export function areaKm2(f: AnyFeature): number {
  return isPoly(f) ? area(f) / 1e6 : 0;
}

/** geodesic length in kilometres */
export function lengthKm(f: AnyFeature): number {
  return isLine(f) ? length(f as Feature<LineString>, { units: 'kilometers' }) : 0;
}

export function fmtArea(km2: number): string {
  if (km2 < 0.01) return `${Math.round(km2 * 1e6).toLocaleString('en-US')} m²`;
  if (km2 < 1) return `${(km2 * 100).toFixed(2)} ha (${Math.round(km2 * 1e6).toLocaleString('en-US')} m²)`;
  return `${km2.toLocaleString('en-US', { maximumFractionDigits: km2 < 100 ? 2 : 0 })} km² (${Math.round(km2 * 100).toLocaleString('en-US')} ha)`;
}
export function fmtLength(km: number): string {
  return km < 1 ? `${Math.round(km * 1000).toLocaleString('en-US')} m` : `${km.toLocaleString('en-US', { maximumFractionDigits: 2 })} km`;
}

/** buffer any feature by a distance in kilometres (1 to 500 km, or down to 1 m) */
export function bufferKm(f: AnyFeature, km: number): Poly | null {
  if (!(km > 0) || km > 500) throw new Error('Choose a buffer distance between 0.001 and 500 km.');
  const out = buffer(f as Feature<Geometry>, km, { units: 'kilometers', steps: 16 });
  return (out as Poly) || null;
}

/** points of a layer that fall inside a polygon (lines/polygons use their first vertex) */
export function pointsInPolygon(points: AnyFeature[], polygon: Poly): AnyFeature[] {
  const [w, s, e, n] = bbox(polygon);
  return points.filter((p) => {
    const c = representativePoint(p);
    if (!c) return false;
    if (c[0] < w || c[0] > e || c[1] < s || c[1] > n) return false;
    return booleanPointInPolygon(c, polygon);
  });
}

export function representativePoint(f: AnyFeature): Position | null {
  const g = f.geometry;
  if (!g) return null;
  if (g.type === 'Point') return (g as Point).coordinates;
  if (g.type === 'MultiPoint' || g.type === 'LineString') return (g.coordinates as Position[])[0] || null;
  if (g.type === 'Polygon' || g.type === 'MultiPolygon') {
    const [w, s, e, n] = bbox(f);
    return [(w + e) / 2, (s + n) / 2];
  }
  if (g.type === 'MultiLineString') return (g.coordinates as Position[][])[0]?.[0] || null;
  return null;
}

/** overlap of two polygons, or null when they do not overlap */
export function overlap(a: Poly, b: Poly): Poly | null {
  return (intersect(featureCollection([a, b]) as FeatureCollection<Polygon | MultiPolygon>) as Poly | null) || null;
}

export interface ZoneSummary {
  name: string;
  count: number;
  areaKm2: number;
  per1000Km2: number;
}

/** count features of one layer inside each polygon of another (e.g. health facilities per district) */
export function summarizeByZones(points: AnyFeature[], zones: Poly[], nameField = 'name'): ZoneSummary[] {
  const rows = zones.map((z) => {
    const count = pointsInPolygon(points, z).length;
    const a = areaKm2(z);
    return { name: String(z.properties?.[nameField] ?? 'Unnamed'), count, areaKm2: a, per1000Km2: a ? (count / a) * 1000 : 0 };
  });
  // a zone split into several parts (e.g. TAs) is reported once
  const merged = new Map<string, ZoneSummary>();
  for (const r of rows) {
    const m = merged.get(r.name);
    if (m) {
      m.count += r.count;
      m.areaKm2 += r.areaKm2;
      m.per1000Km2 = m.areaKm2 ? (m.count / m.areaKm2) * 1000 : 0;
    } else merged.set(r.name, { ...r });
  }
  return [...merged.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** lon/lat to UTM zone 36S (EPSG:32736), the usual projected system for Malawi */
export function toUtm36S(lon: number, lat: number): { e: number; n: number } {
  const [e, n] = proj4('EPSG:4326', 'EPSG:32736', [lon, lat]);
  return { e, n };
}
export function fromUtm36S(e: number, n: number): { lon: number; lat: number } {
  const [lon, lat] = proj4('EPSG:32736', 'EPSG:4326', [e, n]);
  return { lon, lat };
}

export function toDms(v: number, pos: string, neg: string): string {
  const h = v < 0 ? neg : pos;
  // work in tenths of a second so 59.96″ rounds up into the next minute
  const t = Math.round(Math.abs(v) * 36000);
  const d = Math.floor(t / 36000);
  const m = Math.floor((t % 36000) / 600);
  const s = (t % 600) / 10;
  return `${d}°${String(m).padStart(2, '0')}′${s.toFixed(1).padStart(4, '0')}″ ${h}`;
}

const DMS_PART = /(\d+(?:\.\d+)?)\s*[°d:\s]\s*(?:(\d+(?:\.\d+)?)\s*['′m:\s]\s*)?(?:(\d+(?:\.\d+)?)\s*["″s]?\s*)?([NSEW])/gi;

/** "lat, lon" (or "lon, lat") in decimal degrees, or degrees-minutes-seconds with N/S/E/W */
export function parseLatLon(text: string): { lon: number; lat: number } | null {
  const t = text.trim();
  const m = t.match(/^(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)$/);
  if (m) {
    const a = parseFloat(m[1]);
    const b = parseFloat(m[2]);
    // Malawi-friendly guess: a value over 30 is a longitude here
    if (Math.abs(a) <= 90 && Math.abs(b) <= 180 && !(Math.abs(a) > 30 && Math.abs(b) <= 30)) return { lat: a, lon: b };
    if (Math.abs(b) <= 90 && Math.abs(a) <= 180) return { lat: b, lon: a };
    return null;
  }
  const parts = [...t.replace(/[’']{2}/g, '″').matchAll(DMS_PART)];
  if (parts.length !== 2) return null;
  let lat: number | null = null;
  let lon: number | null = null;
  for (const p of parts) {
    const deg = parseFloat(p[1]) + (p[2] ? parseFloat(p[2]) / 60 : 0) + (p[3] ? parseFloat(p[3]) / 3600 : 0);
    const hemi = p[4].toUpperCase();
    if (hemi === 'N' || hemi === 'S') lat = hemi === 'S' ? -deg : deg;
    else lon = hemi === 'W' ? -deg : deg;
  }
  if (lat == null || lon == null || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon };
}

/** evenly spaced points along a line, for elevation profiles */
export function samplesAlong(line: Feature<LineString>, n = 100): { km: number; pos: Position }[] {
  const total = length(line, { units: 'kilometers' });
  const out: { km: number; pos: Position }[] = [];
  for (let i = 0; i <= n; i++) {
    const km = (total * i) / n;
    out.push({ km, pos: along(line, km, { units: 'kilometers' }).geometry.coordinates });
  }
  return out;
}

export function profileStats(heights: (number | null)[], kms: number[]) {
  const v = heights.map((h, i) => ({ h, km: kms[i] })).filter((x): x is { h: number; km: number } => x.h != null && Number.isFinite(x.h));
  if (!v.length) return null;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i < v.length; i++) {
    const d = v[i].h - v[i - 1].h;
    if (d > 0) gain += d;
    else loss -= d;
  }
  const hs = v.map((x) => x.h);
  return { min: Math.min(...hs), max: Math.max(...hs), start: v[0].h, end: v[v.length - 1].h, gain, loss, length: kms[kms.length - 1] };
}

export { lineString };

// ---------------------------------------------------------------------
// CSV with coordinates
// ---------------------------------------------------------------------
function splitCsvLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === sep) {
      out.push(cur);
      cur = '';
    } else cur += c;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

const LAT = /^(lat|latitude|y|gps_latitude|_gps_latitude|lat_dd)$/i;
const LON = /^(lon|lng|long|longitude|x|gps_longitude|_gps_longitude|lon_dd)$/i;

export interface CsvResult {
  collection: FeatureCollection<Point, Record<string, unknown>>;
  latField: string;
  lonField: string;
  skipped: number;
  total: number;
}

/** read a CSV with latitude and longitude columns into points; rows with bad coordinates are skipped and counted */
export function csvToPoints(text: string, maxRows = 50_000): CsvResult {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) throw new Error('The CSV file has no data rows.');
  const sep = [',', ';', '\t'].sort((a, b) => lines[0].split(b).length - lines[0].split(a).length)[0];
  const head = splitCsvLine(lines[0], sep);
  const li = head.findIndex((h) => LAT.test(h.replace(/[^\w]/g, '_').replace(/^_+|_+$/g, '')));
  const lo = head.findIndex((h) => LON.test(h.replace(/[^\w]/g, '_').replace(/^_+|_+$/g, '')));
  if (li < 0 || lo < 0) throw new Error('Could not find latitude and longitude columns. Name them "latitude" and "longitude" (or lat/lon, x/y).');
  if (lines.length - 1 > maxRows) throw new Error(`The file has more than ${maxRows.toLocaleString('en-US')} rows. Split it or use a GIS package.`);
  let skipped = 0;
  const features: Feature<Point, Record<string, unknown>>[] = [];
  for (const line of lines.slice(1)) {
    const cells = splitCsvLine(line, sep);
    const lat = parseFloat(cells[li]);
    const lon = parseFloat(cells[lo]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || (lat === 0 && lon === 0)) {
      skipped++;
      continue;
    }
    const props: Record<string, unknown> = {};
    head.forEach((h, i) => {
      if (i !== li && i !== lo) props[h || `column_${i + 1}`] = cells[i] ?? '';
    });
    features.push({ type: 'Feature', properties: props, geometry: { type: 'Point', coordinates: [lon, lat] } });
  }
  return { collection: { type: 'FeatureCollection', features }, latField: head[li], lonField: head[lo], skipped, total: lines.length - 1 };
}
