// Map state in the address (so a link reopens the same view) and presets.

export interface ViewState {
  c?: [number, number]; // lon, lat
  z?: number;
  b?: string; // basemap
  l?: { id: string; o?: number; v?: boolean }[];
  d?: string; // NASA imagery date
  f?: string; // focus area: "District:Zomba" or "Traditional Authority:…"
  fs?: number; // how strongly the outside is whitened (0–1)
  /** drawn layers (saved maps only, never put in share links) */
  u?: { name: string; type: 'Point' | 'LineString' | 'Polygon'; color: string; geojson: object }[];
}

export function encodeState(s: ViewState): string {
  const p = new URLSearchParams();
  if (s.c) p.set('c', `${s.c[0].toFixed(4)},${s.c[1].toFixed(4)}`);
  if (s.z !== undefined) p.set('z', s.z.toFixed(2));
  if (s.b) p.set('b', s.b);
  if (s.l?.length) p.set('l', s.l.map((x) => `${x.id}${x.o !== undefined && x.o !== 1 ? `~${Math.round(x.o * 100)}` : ''}${x.v === false ? '~h' : ''}`).join('|'));
  if (s.d) p.set('d', s.d);
  if (s.f) p.set('f', s.f);
  if (s.f && s.fs !== undefined) p.set('fs', s.fs.toFixed(2));
  return p.toString();
}

export function decodeState(hash: string): ViewState | null {
  const raw = hash.replace(/^#/, '');
  if (!raw) return null;
  const p = new URLSearchParams(raw);
  const s: ViewState = {};
  const c = p.get('c')?.split(',').map(Number);
  if (c && c.length === 2 && c.every(Number.isFinite)) s.c = [c[0], c[1]];
  const z = Number(p.get('z'));
  if (p.has('z') && Number.isFinite(z)) s.z = Math.max(1, Math.min(20, z));
  if (p.get('b')) s.b = p.get('b')!;
  if (p.get('d') && /^\d{4}-\d{2}-\d{2}$/.test(p.get('d')!)) s.d = p.get('d')!;
  if (/^(District|Traditional Authority):.{1,80}$/.test(p.get('f') || '')) s.f = p.get('f')!;
  const fs = Number(p.get('fs'));
  if (p.has('fs') && Number.isFinite(fs)) s.fs = Math.max(0.2, Math.min(1, fs));
  const l = p.get('l');
  if (l)
    s.l = l.split('|').filter(Boolean).map((part) => {
      const [id, ...mods] = part.split('~');
      const o = mods.find((m) => /^\d+$/.test(m));
      return { id, o: o ? Math.max(0, Math.min(1, Number(o) / 100)) : undefined, v: mods.includes('h') ? false : undefined };
    });
  return s;
}

export interface Preset {
  id: string;
  title: string;
  summary: string;
  basemap: string;
  layers: string[];
  bbox?: [number, number, number, number];
}

export const PRESETS: Preset[] = [
  { id: 'malawi', title: 'Malawi overview', summary: 'National, regional and district boundaries with towns, rivers and lakes.', basemap: 'osm', layers: ['mwi-lakes', 'mwi-rivers', 'mwi-adm2', 'mwi-adm1', 'mwi-towns'] },
  {
    id: 'disaster-risk',
    title: 'Flood exposure screening: Lower Shire',
    summary: 'Historic surface water (observed 1984–2021), low-lying land below a height you choose (derived, screening only), health facilities and roads from OpenStreetMap.',
    basemap: 'topo',
    layers: ['gsw-occurrence', 'terrain-lowland', 'mwi-adm3', 'mwi-rivers', 'osm-health'],
    bbox: [34.6, -17.15, 35.6, -15.9],
  },
  { id: 'environment', title: 'Land cover and vegetation', summary: 'ESA WorldCover 10 m land cover (2021) and the NASA 8-day vegetation index (NDVI).', basemap: 'light', layers: ['worldcover-2021', 'mwi-adm2', 'mwi-lakes'] },
  { id: 'agriculture', title: 'Cropland and vegetation condition', summary: 'Cropland from ESA WorldCover with recent MODIS vegetation index for comparison.', basemap: 'light', layers: ['gibs-ndvi', 'worldcover-2021', 'mwi-adm2'], bbox: [33.3, -14.6, 35.0, -12.9] },
  { id: 'land-planning', title: 'Settlements and terrain: Blantyre', summary: 'Elevation, buildings and roads from OpenStreetMap around Blantyre for site screening.', basemap: 'topo', layers: ['terrain-elevation', 'mwi-adm3', 'osm-roads', 'osm-buildings'], bbox: [34.95, -15.86, 35.1, -15.72] },
  { id: 'infrastructure', title: 'Roads, health and schools: Lilongwe', summary: 'OpenStreetMap roads, health facilities and schools for access analysis.', basemap: 'light', layers: ['mwi-adm3', 'osm-roads', 'osm-health', 'osm-schools'], bbox: [33.65, -14.1, 33.9, -13.85] },
  { id: 'satellite', title: 'Satellite view', summary: 'Sentinel-2 cloudless mosaic with NASA daily true colour you can step through by date.', basemap: 's2', layers: ['mwi-adm2', 'mwi-towns'] },
];
