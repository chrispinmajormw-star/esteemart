import { sourceById } from '../../data/sources';
// =====================================================================
// Dataset discovery across catalogues: MASDAP (GeoNode), HDX (CKAN),
// NASA CMR and the curated EstemGIS layers. Every record keeps its real
// source link, owner, licence and dates as published by the provider;
// missing values are shown as "not stated", never filled in.
// =====================================================================

import WMSCapabilities from 'ol/format/WMSCapabilities';
import { fetchJson, fetchText, proxied, PROXY_URL } from '../net';
import { CATEGORIES, LAYERS, type Category, type LayerDef } from '../../data/layers';
import { MALAWI_EXTENT } from '../../brand';

export type CatalogueSource = 'estemgis' | 'masdap' | 'hdx' | 'nasa-cmr';
export const CATALOGUE_LABEL: Record<CatalogueSource, string> = {
  estemgis: 'EstemGIS curated',
  masdap: 'MASDAP',
  hdx: 'HDX',
  'nasa-cmr': 'NASA Earthdata',
};

export type DataType = 'Vector' | 'Raster' | 'Imagery' | 'Table' | 'Service' | 'Document' | 'Not stated';

export interface Dataset {
  key: string;
  source: CatalogueSource;
  title: string;
  abstract: string;
  categories: Category[];
  owner: string;
  date: string; // as published
  licence: string;
  coverage: string;
  bbox?: [number, number, number, number];
  dataType: DataType;
  formats: string[];
  download: 'Yes' | 'No' | 'Needs login' | 'Not stated';
  link: string;
  /** set when the dataset can be shown on the map */
  layer?: LayerDef;
}

export interface SearchResult {
  items: Dataset[];
  total: number | null;
  error?: string;
  method?: string;
}

const MASDAP = 'https://masdap.gov.mw';
const MASDAP_WMS = `${MASDAP}/geoserver/ows`;

// ISO topic categories (GeoNode) and keywords to EstemGIS categories
const TOPIC: Record<string, Category> = {
  boundaries: 'Administrative boundaries',
  farming: 'Agriculture',
  climatologyMeteorologyAtmosphere: 'Climate',
  health: 'Health',
  society: 'Population',
  environment: 'Environment',
  inlandWaters: 'Water resources',
  transportation: 'Transport',
  structure: 'Infrastructure',
  utilitiesCommunication: 'Infrastructure',
  elevation: 'Elevation',
  imageryBaseMapsEarthCover: 'Land cover',
  planningCadastre: 'Land use',
  biota: 'Environment',
  geoscientificInformation: 'Natural resources',
  location: 'Places',
  economy: 'Population',
};
const KEYWORDS: [RegExp, Category][] = [
  [/flood/i, 'Flooding'],
  [/drought|dry spell/i, 'Drought'],
  [/hazard|disaster|risk|vulnerab|cyclone|landslide/i, 'Disaster risk'],
  [/population|census|household|demograph/i, 'Population'],
  [/health|hospital|clinic|malaria/i, 'Health'],
  [/school|education/i, 'Education'],
  [/road|highway/i, 'Roads'],
  [/rail|transport|airport/i, 'Transport'],
  [/building|settlement/i, 'Buildings'],
  [/land ?use|zoning/i, 'Land use'],
  [/land ?cover|forest|vegetation/i, 'Land cover'],
  [/river|lake|water|wetland|hydro/i, 'Water resources'],
  [/rain|climate|temperature/i, 'Climate'],
  [/crop|agric|farm|soil/i, 'Agriculture'],
  [/dem|elevation|slope|contour|srtm/i, 'Elevation'],
  [/urban|city|town/i, 'Urban development'],
  [/boundar|district|admin|ta\b|traditional authorit/i, 'Administrative boundaries'],
  [/imagery|satellite|landsat|sentinel|orthophoto/i, 'Satellite imagery'],
  [/protected|park|reserve|biodiversity/i, 'Environment'],
  [/mineral|mining|geolog/i, 'Natural resources'],
  [/electric|power|telecom|infrastructure|bridge/i, 'Infrastructure'],
];

export function guessCategories(text: string, topic?: string): Category[] {
  const set = new Set<Category>();
  if (topic && TOPIC[topic]) set.add(TOPIC[topic]);
  for (const [re, c] of KEYWORDS) if (re.test(text)) set.add(c);
  return [...set].filter((c) => CATEGORIES.includes(c));
}

const strip = (s: unknown) =>
  String(s ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function masdapLayer(name: string, title: string, owner: string, licence: string, link: string, bbox?: Dataset['bbox']): LayerDef {
  return {
    id: `masdap:${name}`,
    title,
    category: 'Administrative boundaries',
    source: 'masdap-wms',
    description: `MASDAP layer ${name}.`,
    nature: 'Published dataset',
    period: 'See the dataset page on MASDAP',
    licence: licence || 'See MASDAP',
    attribution: `MASDAP${owner ? ` / ${owner}` : ''}`,
    limitations: 'Published by its owner on MASDAP; check the dataset page for method, date and accuracy.',
    spec: { kind: 'wms', url: MASDAP_WMS, layers: name, version: '1.3.0', featureInfo: true },
    dynamic: true,
    detailUrl: link,
    bbox,
  };
}

function bboxFromPolygon(p: unknown): Dataset['bbox'] {
  try {
    const coords = (p as { coordinates: number[][][] }).coordinates[0];
    const xs = coords.map((c) => c[0]);
    const ys = coords.map((c) => c[1]);
    const b: Dataset['bbox'] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    return b.every(Number.isFinite) && Math.abs(b[0]) <= 180 ? b : undefined;
  } catch {
    return undefined;
  }
}

// ---------------- MASDAP ----------------
let masdapMethod: 'v2-datasets' | 'v2-layers' | 'v1' | 'wms' | null = null;
let masdapWmsCache: Dataset[] | null = null;

async function masdapWmsList(): Promise<Dataset[]> {
  if (masdapWmsCache) return masdapWmsCache;
  const { data } = await fetchText(`${MASDAP_WMS}?service=WMS&version=1.3.0&request=GetCapabilities`, { ttlMs: 60 * 60_000, timeoutMs: 30_000 });
  const caps = new WMSCapabilities().read(data) as { Capability?: { Layer?: { Layer?: Record<string, unknown>[] } } };
  const flat: Record<string, unknown>[] = [];
  const walk = (ls?: Record<string, unknown>[]) =>
    (ls || []).forEach((l) => {
      if (l.Name) flat.push(l);
      walk(l.Layer as Record<string, unknown>[] | undefined);
    });
  walk(caps.Capability?.Layer?.Layer);
  if (!flat.length) throw new Error('The map service did not return a layer list');
  masdapWmsCache = flat.map((l) => {
    const name = String(l.Name);
    const title = strip(l.Title) || name;
    const abstract = strip(l.Abstract);
    const ex = l.EX_GeographicBoundingBox as number[] | undefined;
    const bbox = ex && ex.length === 4 ? ([ex[0], ex[1], ex[2], ex[3]] as Dataset['bbox']) : undefined;
    const kw = ((l.KeywordList as string[]) || []).join(' ');
    const link = `${MASDAP}/catalogue/#/search?q=${encodeURIComponent(title)}`;
    return {
      key: `masdap:${name}`,
      source: 'masdap' as const,
      title,
      abstract,
      categories: guessCategories(`${title} ${abstract} ${kw}`),
      owner: 'Not stated in the map service',
      date: 'Not stated in the map service',
      licence: 'See MASDAP',
      coverage: 'Malawi',
      bbox,
      dataType: 'Service' as const,
      formats: ['WMS'],
      download: 'Not stated' as const,
      link,
      layer: masdapLayer(name, title, '', '', link, bbox),
    };
  });
  return masdapWmsCache;
}

interface GeoNodeV2 {
  pk: number | string;
  title?: string;
  abstract?: string;
  raw_abstract?: string;
  alternate?: string;
  subtype?: string;
  owner?: { username?: string; first_name?: string; last_name?: string };
  date?: string;
  date_type?: string;
  category?: { identifier?: string; gn_description?: string } | null;
  license?: { identifier?: string } | null;
  ll_bbox_polygon?: unknown;
  bbox_polygon?: unknown;
  detail_url?: string;
  resource_type?: string;
  keywords?: { name?: string }[];
}

function fromGeoNode(d: GeoNodeV2): Dataset {
  const title = strip(d.title) || String(d.alternate || d.pk);
  const abstract = strip(d.raw_abstract || d.abstract);
  const owner = d.owner ? [d.owner.first_name, d.owner.last_name].filter(Boolean).join(' ') || d.owner.username || '' : '';
  const link = d.detail_url ? (d.detail_url.startsWith('http') ? d.detail_url : `${MASDAP}${d.detail_url}`) : `${MASDAP}/catalogue/`;
  const bbox = bboxFromPolygon(d.ll_bbox_polygon) || undefined;
  const licence = d.license?.identifier || '';
  const isRaster = /raster|grid|coverage/i.test(d.subtype || '');
  const ds: Dataset = {
    key: `masdap:${d.alternate || d.pk}`,
    source: 'masdap',
    title,
    abstract,
    categories: guessCategories(`${title} ${abstract} ${(d.keywords || []).map((k) => k.name).join(' ')}`, d.category?.identifier),
    owner: owner || 'Not stated',
    date: d.date ? `${d.date.slice(0, 10)}${d.date_type ? ` (${d.date_type})` : ''}` : 'Not stated',
    licence: licence || 'Not stated',
    coverage: 'Malawi',
    bbox,
    dataType: d.subtype ? (isRaster ? 'Raster' : 'Vector') : 'Not stated',
    formats: ['WMS', isRaster ? 'GeoTIFF (WCS)' : 'Shapefile / GeoJSON (WFS)'],
    download: 'Yes',
    link,
  };
  if (d.alternate) ds.layer = masdapLayer(d.alternate, title, owner, licence, link, bbox);
  return ds;
}

export async function searchMasdap(q: string, page = 1, pageSize = 24): Promise<SearchResult> {
  const qs = (extra: string) => `search=${encodeURIComponent(q)}&page=${page}&page_size=${pageSize}${extra}`;
  const tries: [typeof masdapMethod, () => Promise<SearchResult>][] = [
    [
      'v2-datasets',
      async () => {
        const { data } = await fetchJson<{ datasets?: GeoNodeV2[]; total?: number }>(`${MASDAP}/api/v2/datasets?${qs('')}`);
        if (!Array.isArray(data.datasets)) throw new Error('No datasets list');
        return { items: data.datasets.map(fromGeoNode), total: data.total ?? null, method: 'GeoNode API v2 (datasets)' };
      },
    ],
    [
      'v2-layers',
      async () => {
        const { data } = await fetchJson<{ layers?: GeoNodeV2[]; total?: number }>(`${MASDAP}/api/v2/layers?${qs('')}`);
        if (!Array.isArray(data.layers)) throw new Error('No layers list');
        return { items: data.layers.map(fromGeoNode), total: data.total ?? null, method: 'GeoNode API v2 (layers)' };
      },
    ],
    [
      'v1',
      async () => {
        const { data } = await fetchJson<{ objects?: Record<string, unknown>[]; meta?: { total_count?: number } }>(
          `${MASDAP}/api/layers/?limit=${pageSize}&offset=${(page - 1) * pageSize}${q ? `&title__icontains=${encodeURIComponent(q)}` : ''}`
        );
        if (!Array.isArray(data.objects)) throw new Error('No objects list');
        const items = data.objects.map((o) =>
          fromGeoNode({
            pk: String(o.id),
            title: String(o.title || ''),
            abstract: String(o.abstract || ''),
            alternate: String(o.typename || o.alternate || ''),
            owner: { username: String(o.owner__username || '') },
            date: String(o.date || ''),
            date_type: String(o.date_type || ''),
            category: o.category__gn_description ? { identifier: '', gn_description: String(o.category__gn_description) } : null,
            detail_url: String(o.detail_url || ''),
            subtype: String(o.storeType || ''),
            ll_bbox_polygon:
              o.bbox_x0 != null
                ? { coordinates: [[[+o.bbox_x0, +o.bbox_y0!], [+o.bbox_x1!, +o.bbox_y0!], [+o.bbox_x1!, +o.bbox_y1!], [+o.bbox_x0, +o.bbox_y1!]]] }
                : undefined,
          })
        );
        return { items, total: data.meta?.total_count ?? null, method: 'GeoNode API v1' };
      },
    ],
    [
      'wms',
      async () => {
        const all = await masdapWmsList();
        const t = q.toLowerCase();
        const hits = t ? all.filter((d) => `${d.title} ${d.abstract} ${d.key}`.toLowerCase().includes(t)) : all;
        return { items: hits.slice((page - 1) * pageSize, page * pageSize), total: hits.length, method: 'WMS capabilities (layer list)' };
      },
    ],
  ];
  const order = masdapMethod ? [...tries.filter((t) => t[0] === masdapMethod), ...tries.filter((t) => t[0] !== masdapMethod)] : tries;
  const errors: string[] = [];
  for (const [id, run] of order) {
    try {
      const r = await run();
      masdapMethod = id;
      return r;
    } catch (e) {
      errors.push(`${id}: ${e instanceof Error ? e.message : e}`);
    }
  }
  return { items: [], total: null, error: `MASDAP could not be reached right now. (${errors[errors.length - 1] || 'no answer'})` };
}

// ---------------- HDX (CKAN) ----------------
interface CkanPackage {
  name: string;
  title: string;
  notes?: string;
  organization?: { title?: string };
  license_title?: string;
  metadata_modified?: string;
  dataset_date?: string;
  tags?: { name: string }[];
  groups?: { title?: string }[];
  resources?: { format?: string; url?: string; name?: string; size?: number | null }[];
}

export async function searchHdx(q: string, page = 1, pageSize = 24): Promise<SearchResult> {
  try {
    const url = `https://data.humdata.org/api/3/action/package_search?q=${encodeURIComponent(q)}&fq=groups:mwi&rows=${pageSize}&start=${(page - 1) * pageSize}&sort=${q ? 'score desc' : 'metadata_modified desc'}`;
    const { data } = await fetchJson<{ success: boolean; result: { count: number; results: CkanPackage[] } }>(url);
    if (!data.success) throw new Error('HDX returned an error');
    const items = data.result.results.map((p): Dataset => {
      const formats = [...new Set((p.resources || []).map((r) => (r.format || '').toUpperCase()).filter(Boolean))];
      const geo = formats.some((f) => /GEOJSON|SHP|KML|GEOPACKAGE|GPKG|GEOTIFF|TIF|ZIPPED SHAPEFILE|EMF/.test(f));
      const dataType: DataType = geo ? (formats.some((f) => /TIF/.test(f)) ? 'Raster' : 'Vector') : formats.some((f) => /CSV|XLS/.test(f)) ? 'Table' : formats.length ? 'Document' : 'Not stated';
      const gj = (p.resources || []).find((r) => /geojson/i.test(r.format || '') && r.url && (!r.size || r.size < 8_000_000));
      const link = `https://data.humdata.org/dataset/${p.name}`;
      const ds: Dataset = {
        key: `hdx:${p.name}`,
        source: 'hdx',
        title: p.title,
        abstract: strip(p.notes).slice(0, 600),
        categories: guessCategories(`${p.title} ${(p.tags || []).map((t) => t.name).join(' ')}`),
        owner: p.organization?.title || 'Not stated',
        date: p.dataset_date ? p.dataset_date.replace(/[[\]]/g, '').replace('T00:00:00', '').replace(' TO ', ' to ') : p.metadata_modified ? `Updated ${p.metadata_modified.slice(0, 10)}` : 'Not stated',
        licence: p.license_title || 'Not stated',
        coverage: (p.groups || []).map((g) => g.title).filter(Boolean).join(', ') || 'Malawi',
        dataType,
        formats,
        download: (p.resources || []).length ? 'Yes' : 'No',
        link,
      };
      if (gj?.url) {
        ds.layer = {
          id: `hdx:${p.name}`,
          title: p.title,
          category: ds.categories[0] || 'Population',
          source: 'hdx',
          description: strip(p.notes).slice(0, 300),
          nature: 'Published dataset',
          period: ds.date,
          licence: ds.licence,
          attribution: `HDX / ${ds.owner}`,
          limitations: 'Published by its contributor on HDX; check the dataset page for method and date.',
          spec: { kind: 'geojson', url: PROXY_URL ? proxied(gj.url) : gj.url, style: { stroke: '#7A4E1D', width: 1.2, fill: 'rgba(214,164,77,0.25)', point: { radius: 4, fill: '#D6A44D', stroke: '#182320' } } },
          dynamic: true,
          detailUrl: link,
        };
      }
      return ds;
    });
    return { items, total: data.result.count, method: 'HDX CKAN API' };
  } catch (e) {
    return { items: [], total: null, error: `HDX could not be reached right now. (${e instanceof Error ? e.message : e})` };
  }
}

// ---------------- NASA CMR ----------------
interface CmrEntry {
  id: string;
  title: string;
  summary?: string;
  short_name?: string;
  version_id?: string;
  data_center?: string;
  time_start?: string;
  time_end?: string;
  original_format?: string;
  online_access_flag?: boolean;
}

export async function searchCmr(q: string, page = 1, pageSize = 24): Promise<SearchResult> {
  try {
    const [w, s, e, n] = MALAWI_EXTENT;
    const url = `https://cmr.earthdata.nasa.gov/search/collections.json?keyword=${encodeURIComponent(q || 'land')}&bounding_box=${w},${s},${e},${n}&page_size=${pageSize}&page_num=${page}&sort_key=-usage_score`;
    const { data } = await fetchJson<{ feed: { entry: CmrEntry[] } }>(url);
    const items = (data.feed?.entry || []).map(
      (c): Dataset => ({
        key: `cmr:${c.id}`,
        source: 'nasa-cmr',
        title: c.title,
        abstract: strip(c.summary).slice(0, 600),
        categories: guessCategories(`${c.title} ${c.summary || ''}`),
        owner: c.data_center || 'NASA',
        date: c.time_start ? `${c.time_start.slice(0, 10)} to ${c.time_end ? c.time_end.slice(0, 10) : 'present'}` : 'Not stated',
        licence: 'NASA open data policy',
        coverage: 'Covers Malawi (global or regional collection)',
        dataType: 'Imagery',
        formats: c.original_format ? [c.original_format] : [],
        download: 'Needs login',
        link: `https://search.earthdata.nasa.gov/search?q=${encodeURIComponent(c.short_name || c.title)}`,
      })
    );
    return { items, total: null, method: 'NASA CMR API' };
  } catch (e) {
    return { items: [], total: null, error: `NASA Earthdata could not be reached right now. (${e instanceof Error ? e.message : e})` };
  }
}

// ---------------- curated ----------------
export function curatedDatasets(): Dataset[] {
  return LAYERS.map((l) => ({
    key: `estemgis:${l.id}`,
    source: 'estemgis' as const,
    title: l.title,
    abstract: `${l.description} ${l.limitations}`,
    categories: [l.category],
    owner: l.attribution,
    date: l.period,
    licence: l.licence,
    coverage: l.source === 'geoboundaries' || l.source === 'naturalearth' ? 'Malawi' : 'Global (shown for Malawi)',
    dataType: l.spec.kind === 'geojson' || l.spec.kind === 'overpass' ? 'Vector' : l.spec.kind === 'gibs' ? 'Imagery' : 'Raster',
    formats: [l.spec.kind === 'geojson' ? 'GeoJSON' : l.spec.kind === 'wms' ? 'WMS' : l.spec.kind === 'overpass' ? 'OSM JSON' : 'Map tiles'],
    download: l.spec.kind === 'geojson' ? 'Yes' : 'Not stated',
    link: sourceById(l.source)?.home || (l.spec.kind === 'geojson' ? l.spec.url : '/estemgis/data/'),
    layer: l,
  }));
}
