// Local place search from the bundled Malawi data: works offline and is
// tried before OpenStreetMap Nominatim (which is only asked on Enter).
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import bbox from '@turf/bbox';
import type { Place } from '../lib/connectors/live';

interface Entry extends Place {
  key: string;
  /** the outline (districts and traditional authorities), for the focus area */
  shapes?: Geometry[];
}
let entries: Promise<Entry[]> | null = null;

async function load(): Promise<Entry[]> {
  const get = (f: string) => fetch(`/estemgis/data/${f}`).then((r) => (r.ok ? (r.json() as Promise<FeatureCollection<Geometry, Record<string, unknown>>>) : null)).catch(() => null);
  const [adm2, adm3, towns] = await Promise.all([get('mwi_adm2.geojson'), get('mwi_adm3.geojson'), get('mwi_towns_ne.geojson')]);
  const out: Entry[] = [];
  const add = (f: Feature<Geometry, Record<string, unknown>>, kind: string, detail: string) => {
    const name = String(f.properties?.name || '').trim();
    if (!name || !f.geometry) return;
    const b = bbox(f) as [number, number, number, number];
    const key = `${kind}|${name}`;
    const prev = out.find((e) => e.key === key);
    if (prev && kind !== 'Town') prev.shapes = [...(prev.shapes || []), f.geometry];
    if (prev && prev.bbox) {
      prev.bbox = [Math.min(prev.bbox[0], b[0]), Math.min(prev.bbox[1], b[1]), Math.max(prev.bbox[2], b[2]), Math.max(prev.bbox[3], b[3])];
      prev.lon = (prev.bbox[0] + prev.bbox[2]) / 2;
      prev.lat = (prev.bbox[1] + prev.bbox[3]) / 2;
      return;
    }
    out.push({ key, name, detail, kind, lon: (b[0] + b[2]) / 2, lat: (b[1] + b[3]) / 2, bbox: kind === 'Town' ? undefined : b, source: 'Malawi boundaries', shapes: kind === 'Town' ? undefined : [f.geometry] });
  };
  adm2?.features.forEach((f) => add(f, 'District', 'District, Malawi'));
  adm3?.features.forEach((f) => add(f, 'Traditional Authority', 'Traditional Authority or area, Malawi'));
  towns?.features.forEach((f) => add(f, 'Town', `Town, ${String(f.properties?.region || 'Malawi')}`));
  return out;
}

export async function localPlaces(q: string, limit = 8): Promise<Place[]> {
  const s = q.trim().toLowerCase();
  if (s.length < 2) return [];
  entries ??= load();
  const all = await entries;
  const scored = all
    .map((e) => {
      const n = e.name.toLowerCase();
      const score = n === s ? 0 : n.startsWith(s) ? 1 : n.includes(s) ? 2 : 9;
      return { e, score: score + (e.kind === 'District' ? 0 : e.kind === 'Town' ? 0.1 : 0.2) };
    })
    .filter((x) => x.score < 9)
    .sort((a, b) => a.score - b.score || a.e.name.localeCompare(b.e.name));
  return scored.slice(0, limit).map((x) => x.e);
}

export async function districtNames(): Promise<{ name: string; bbox: [number, number, number, number] }[]> {
  entries ??= load();
  return (await entries).filter((e) => e.kind === 'District' && e.bbox).map((e) => ({ name: e.name, bbox: e.bbox! })).sort((a, b) => a.name.localeCompare(b.name));
}

/** the outline of a district or traditional authority, as GeoJSON in longitude/latitude (for the focus area) */
export async function placeShape(kind: string, name: string): Promise<Geometry | null> {
  entries ??= load();
  const e = (await entries).find((x) => x.kind === kind && x.name.toLowerCase() === name.toLowerCase());
  if (!e?.shapes?.length) return null;
  const parts: number[][][][] = [];
  e.shapes.forEach((g) => {
    if (g.type === 'Polygon') parts.push(g.coordinates as number[][][]);
    else if (g.type === 'MultiPolygon') parts.push(...(g.coordinates as number[][][][]));
  });
  return parts.length === 1 ? { type: 'Polygon', coordinates: parts[0] } : { type: 'MultiPolygon', coordinates: parts };
}
