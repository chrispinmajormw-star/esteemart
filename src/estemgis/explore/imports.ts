// =====================================================================
// Bringing your own data into the explorer: files (GeoJSON, KML, GPX,
// CSV with coordinates, zipped shapefiles, GeoTIFF/COG) and services by
// address (WMS, XYZ tiles, ArcGIS REST, WFS / OGC API Features, COG).
// Files are read in your browser only: nothing is uploaded or stored.
// =====================================================================

import VectorLayer from 'ol/layer/Vector';
import TileLayer from 'ol/layer/Tile';
import WebGLTileLayer from 'ol/layer/WebGLTile';
import VectorSource from 'ol/source/Vector';
import XYZ from 'ol/source/XYZ';
import TileArcGISRest from 'ol/source/TileArcGISRest';
import GeoTIFF from 'ol/source/GeoTIFF';
import KML from 'ol/format/KML';
import GPX from 'ol/format/GPX';
import WMSCapabilities from 'ol/format/WMSCapabilities';
import { Fill, Stroke, Style, Circle as CircleStyle } from 'ol/style';
import type Feature from 'ol/Feature';
import type { Geometry } from 'ol/geom';
import type BaseLayer from 'ol/layer/Base';
import { FMT } from './engine';
import type { LayerDef } from '../data/layers';
import { csvToPoints } from '../lib/analysis';
import { fetchText, netError } from '../lib/net';

export const MAX_VECTOR_MB = 25;
export const MAX_RASTER_MB = 150;
const PALETTE = ['#7C3AED', '#DB2777', '#0891B2', '#CA8A04', '#4D7C0F', '#9A3412'];
let colour = 0;

export interface Imported {
  def: LayerDef;
  layer: BaseLayer;
  count?: number;
  note?: string;
}

function userDef(id: string, title: string, kind: string, note: string, spec: LayerDef['spec'] = { kind: 'xyz', url: '' }): LayerDef {
  return {
    id,
    title,
    category: 'Places',
    source: 'user',
    description: note,
    nature: 'Published dataset',
    period: 'Not stated',
    licence: 'As set by the data owner',
    attribution: kind,
    limitations: 'Brought in by you; EstemGIS has not checked this data.',
    spec,
    dynamic: true,
  };
}

function vectorLayer(features: Feature<Geometry>[]) {
  const c = PALETTE[colour++ % PALETTE.length];
  const style = new Style({
    stroke: new Stroke({ color: c, width: 2 }),
    fill: new Fill({ color: `${c}33` }),
    image: new CircleStyle({ radius: 5, fill: new Fill({ color: c }), stroke: new Stroke({ color: '#fff', width: 1.5 }) }),
  });
  return new VectorLayer({ source: new VectorSource({ features }), style });
}

const slug = (s: string) => s.replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '-').slice(0, 40);

export async function importFile(file: File): Promise<Imported> {
  const name = file.name;
  const ext = (name.split('.').pop() || '').toLowerCase();
  const mb = file.size / 1048576;
  const id = `file:${slug(name)}-${Date.now().toString(36)}`;
  if (['tif', 'tiff'].includes(ext)) {
    if (mb > MAX_RASTER_MB) throw new Error(`Raster files up to ${MAX_RASTER_MB} MB can be opened in the browser. Use a COG link for larger files.`);
    const src = new GeoTIFF({ sources: [{ blob: file }], normalize: true });
    const layer = new WebGLTileLayer({ source: src });
    return { def: userDef(id, name, 'Your GeoTIFF', 'GeoTIFF read in your browser (first bands shown as an image).'), layer, note: 'GeoTIFF files must be georeferenced (ideally Cloud Optimised GeoTIFF).' };
  }
  if (mb > MAX_VECTOR_MB) throw new Error(`Vector files up to ${MAX_VECTOR_MB} MB can be opened in the browser. Simplify the data or split it.`);
  let features: Feature<Geometry>[] = [];
  let note = '';
  if (['geojson', 'json'].includes(ext)) {
    let json: unknown;
    try {
      json = JSON.parse(await file.text());
    } catch {
      throw new Error('This is not valid GeoJSON.');
    }
    features = FMT.readFeatures(json) as Feature<Geometry>[];
  } else if (ext === 'kml') {
    features = new KML({ extractStyles: false }).readFeatures(await file.text(), { featureProjection: 'EPSG:3857' }) as Feature<Geometry>[];
  } else if (ext === 'gpx') {
    features = new GPX().readFeatures(await file.text(), { featureProjection: 'EPSG:3857' }) as Feature<Geometry>[];
  } else if (ext === 'xlsx' || ext === 'xlsm' || ext === 'xls') {
    const { readTable, guessColumns, buildFeatures } = await import('../lib/table');
    const t = (await readTable(file)).sheets[0];
    const g = guessColumns(t.headers);
    const two = g.lat >= 0 && g.lon >= 0;
    if (!two && g.geom < 0) throw new Error('Could not find the coordinates. Name the columns "latitude" and "longitude" (or put WKT in a "geometry" column), or import the file into a layer in My data to choose the columns yourself.');
    const keep = t.headers.map((_, i) => i).filter((i) => (two ? i !== g.lat && i !== g.lon : i !== g.geom));
    const b = buildFeatures(t.rows, { coords: two ? { mode: 'two', lat: g.lat, lon: g.lon } : { mode: 'one', col: g.geom }, mapped: {}, keep, keys: Object.fromEntries(keep.map((i) => [i, t.headers[i]])) });
    features = FMT.readFeatures({ type: 'FeatureCollection', features: b.features.map((f) => ({ type: 'Feature', properties: f.props, geometry: f.geometry })) }) as Feature<Geometry>[];
    note = `Sheet "${t.name}"${two ? `, coordinates from "${t.headers[g.lat]}" and "${t.headers[g.lon]}"` : `, shapes from "${t.headers[g.geom]}"`}.${b.skipped ? ` ${b.skipped} of ${b.total} rows skipped (missing or invalid coordinates).` : ''}`;
  } else if (ext === 'csv' || ext === 'txt') {
    const r = csvToPoints(await file.text());
    features = FMT.readFeatures(r.collection) as Feature<Geometry>[];
    note = `Coordinates from "${r.latField}" and "${r.lonField}".${r.skipped ? ` ${r.skipped} of ${r.total} rows skipped (missing or invalid coordinates).` : ''}`;
  } else if (ext === 'zip') {
    const shp = (await import('shpjs')).default;
    let geo: unknown;
    try {
      geo = await shp(await file.arrayBuffer());
    } catch {
      throw new Error('This ZIP does not contain a readable shapefile (.shp, .shx, .dbf, and .prj for the coordinate system).');
    }
    const list = Array.isArray(geo) ? geo : [geo];
    features = list.flatMap((g) => FMT.readFeatures(g) as Feature<Geometry>[]);
    if (list.length > 1) note = `${list.length} shapefiles combined.`;
  } else if (['shp', 'dbf', 'prj', 'shx'].includes(ext)) {
    throw new Error('A shapefile is several files: choose the .shp, .dbf and .prj files together (hold Ctrl), or a .zip containing them.');
  } else if (ext === 'kmz') {
    throw new Error('KMZ is not supported yet. In Google Earth or QGIS, save it as KML and open that.');
  } else if (ext === 'gpkg') {
    throw new Error('GeoPackage is not supported in the browser yet. Export the layer to GeoJSON or a zipped shapefile in QGIS.');
  } else throw new Error('Supported files: shapefiles (.shp with .dbf and .prj, or a .zip of them), GeoJSON, KML, GPX, Excel (.xlsx) or CSV with coordinates, GeoTIFF.');
  if (!features.length) throw new Error('The file opened but contains no features with geometry.');
  return { def: userDef(id, name, 'Your file', `${features.length} features from ${name}. Read in your browser only.`), layer: vectorLayer(features), count: features.length, note };
}

/** a shapefile chosen as separate files (.shp with .dbf, .prj, .cpg; .shx is optional) */
export async function importShapefileParts(parts: File[]): Promise<Imported> {
  const by = (ext: string) => parts.find((f) => f.name.toLowerCase().endsWith(ext));
  const shpFile = by('.shp');
  if (!shpFile) throw new Error('Choose the .shp file together with its .dbf and .prj files.');
  const base = shpFile.name.replace(/\.shp$/i, '');
  const mb = parts.reduce((a, f) => a + f.size, 0) / 1048576;
  if (mb > MAX_VECTOR_MB) throw new Error(`Shapefiles up to ${MAX_VECTOR_MB} MB can be opened in the browser. Simplify the data or split it.`);
  const dbf = by('.dbf');
  const prj = by('.prj');
  const cpg = by('.cpg');
  const shp = (await import('shpjs')).default;
  let geo: unknown;
  try {
    geo = await shp({ shp: await shpFile.arrayBuffer(), dbf: dbf ? await dbf.arrayBuffer() : undefined, prj: prj ? await prj.text() : undefined, cpg: cpg ? await cpg.text() : undefined });
  } catch {
    throw new Error(`${shpFile.name} could not be read. Check that the .shp file is complete.`);
  }
  const features = FMT.readFeatures(geo) as Feature<Geometry>[];
  if (!features.length) throw new Error(`${shpFile.name} has no features with geometry.`);
  const missing = [!dbf && 'attributes (.dbf)', !prj && 'coordinate system (.prj)'].filter(Boolean);
  const note = missing.length
    ? `${base}: no ${missing.join(' or ')} file was chosen.${!prj ? ' Without the .prj the coordinates are read as longitude/latitude (WGS 1984); if the layer lands in the wrong place, add the .prj file too.' : ''}`
    : '';
  const id = `file:${slug(base)}-${Date.now().toString(36)}`;
  return { def: userDef(id, base, 'Your shapefile', `${features.length} features from ${base}.shp. Read in your browser only.`), layer: vectorLayer(features), count: features.length, note };
}

/** split a set of chosen files into shapefile groups (by name) and single files */
export function groupFiles(list: File[]): { shapefiles: File[][]; singles: File[] } {
  const parts = new Map<string, File[]>();
  const singles: File[] = [];
  for (const f of list) {
    const m = f.name.match(/^(.*)\.(shp|shx|dbf|prj|cpg|sbn|sbx|qix|xml|qmd)$/i);
    if (m) {
      const key = m[1].toLowerCase();
      parts.set(key, [...(parts.get(key) || []), f]);
    } else singles.push(f);
  }
  const shapefiles: File[][] = [];
  for (const [, fs] of parts) {
    if (fs.some((f) => /\.shp$/i.test(f.name))) shapefiles.push(fs);
    else singles.push(...fs.filter((f) => /\.(dbf|prj)$/i.test(f.name))); // will report "choose the .shp"
  }
  return { shapefiles, singles };
}

// ---------------- services by address ----------------
export interface WmsLayerChoice {
  name: string;
  title: string;
  abstract: string;
}

export async function wmsCapabilities(url: string): Promise<{ base: string; title: string; layers: WmsLayerChoice[] }> {
  const base = url.split('?')[0];
  const { data } = await fetchText(`${base}?service=WMS&version=1.3.0&request=GetCapabilities`, { timeoutMs: 25_000 });
  const caps = new WMSCapabilities().read(data) as { Service?: { Title?: string }; Capability?: { Layer?: Record<string, unknown> } };
  const layers: WmsLayerChoice[] = [];
  const walk = (l?: Record<string, unknown>) => {
    if (!l) return;
    if (l.Name) layers.push({ name: String(l.Name), title: String(l.Title || l.Name), abstract: String(l.Abstract || '') });
    ((l.Layer as Record<string, unknown>[]) || []).forEach(walk);
  };
  walk(caps.Capability?.Layer);
  if (!layers.length) throw new Error('The service answered but lists no layers.');
  return { base, title: caps.Service?.Title || base, layers };
}

export function wmsDef(base: string, layer: WmsLayerChoice): LayerDef {
  return {
    ...userDef(`wms:${base}#${layer.name}`, layer.title, new URL(base).hostname, layer.abstract || `WMS layer ${layer.name}`),
    spec: { kind: 'wms', url: base, layers: layer.name, version: '1.3.0', featureInfo: true },
  };
}

export function xyzDef(template: string, title: string): LayerDef {
  if (!/\{z\}/.test(template) || !/\{x\}/.test(template) || !/\{y\}/.test(template)) throw new Error('A tile address needs {z}, {x} and {y}.');
  return { ...userDef(`xyz:${template}`, title || new URL(template.replace(/\{[a-z-]+\}/g, '0')).hostname, 'Tile service', 'Tiles from an address you added.'), spec: { kind: 'xyz', url: template, maxZoom: 19 } };
}

export async function arcgisLayer(url: string): Promise<Imported> {
  const base = url.split('?')[0].replace(/\/$/, '');
  if (!/\/(MapServer|ImageServer)$/i.test(base)) throw new Error('Use the address of an ArcGIS MapServer or ImageServer (ending in /MapServer or /ImageServer).');
  let title = base.split('/').slice(-2, -1)[0] || 'ArcGIS service';
  let note = '';
  try {
    const { data } = await fetchText(`${base}?f=json`, { mode: 'direct', timeoutMs: 15_000 });
    const meta = JSON.parse(data) as { documentInfo?: { Title?: string }; mapName?: string; name?: string; copyrightText?: string; error?: { message: string } };
    if (meta.error) throw new Error(meta.error.message);
    title = meta.documentInfo?.Title || meta.mapName || meta.name || title;
    note = meta.copyrightText ? `Copyright: ${meta.copyrightText}` : '';
  } catch (e) {
    note = `Service details could not be read (${netError(e)}); the map images may still load.`;
  }
  const layer = new TileLayer({ source: new TileArcGISRest({ url: base }) });
  return { def: userDef(`arcgis:${base}`, title, new URL(base).hostname, `ArcGIS REST service ${base}`), layer, note };
}

/** WFS (GeoJSON output) or OGC API Features items */
export async function featuresFromUrl(url: string): Promise<Imported> {
  let u = url.trim();
  if (/service=wfs/i.test(u)) {
    if (!/request=getfeature/i.test(u)) throw new Error('For WFS, paste a GetFeature address with typeName (or typeNames).');
    if (!/outputformat=/i.test(u)) u += '&outputFormat=application/json';
    if (!/(count|maxfeatures)=/i.test(u)) u += '&count=5000';
  } else if (/\/collections\/[^/]+\/?$/.test(u)) u = `${u.replace(/\/$/, '')}/items?f=json&limit=5000`;
  const { data } = await fetchText(u, { timeoutMs: 30_000 });
  if (data.length > MAX_VECTOR_MB * 1048576) throw new Error('The response is too large for the browser. Add a filter or bounding box.');
  let json: unknown;
  try {
    json = JSON.parse(data);
  } catch {
    throw new Error('The service did not return GeoJSON. For WFS, add outputFormat=application/json.');
  }
  const features = FMT.readFeatures(json) as Feature<Geometry>[];
  if (!features.length) throw new Error('The service returned no features.');
  return { def: userDef(`features:${u}`, new URL(u).hostname, 'Feature service', `${features.length} features from ${u}`), layer: vectorLayer(features), count: features.length };
}

export function cogLayer(url: string): Imported {
  if (!/^https:\/\//.test(url)) throw new Error('Use an https:// address.');
  const layer = new WebGLTileLayer({ source: new GeoTIFF({ sources: [{ url }], normalize: true }) });
  return {
    def: userDef(`cog:${url}`, url.split('/').pop() || 'GeoTIFF', new URL(url).hostname, 'Cloud Optimised GeoTIFF read in your browser.'),
    layer,
    note: 'The server must allow browser access (CORS) and range requests.',
  };
}

export const xyzLayer = (def: LayerDef) => new TileLayer({ source: new XYZ({ url: (def.spec as { url: string }).url }) });
