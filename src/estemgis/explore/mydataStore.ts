import Feature from 'ol/Feature';
import type { Geometry } from 'ol/geom';
import type VectorSource from 'ol/source/Vector';
import VectorLayer from 'ol/layer/Vector';
import { supabase } from '../../lib/supabase';
import { FMT, type MapEngine } from './engine';
import type { DrawType } from '../data/layers';

// =====================================================================
// "My data": layers people and organisations keep in their EstemGIS
// account. On the map they are ordinary editable layers ("mine:<id>");
// every change is saved to the account by itself a moment later.
// Shared layers opened by others are read-only ("shared:<id>").
// =====================================================================

export type FieldType = 'text' | 'number' | 'date' | 'yesno' | 'choice' | 'phone' | 'email' | 'url';
export interface DataField { key: string; label: string; type: FieldType; options?: string[] }
export type Visibility = 'private' | 'link' | 'public';
export interface Dataset {
  id: string;
  owner: string;
  name: string;
  description: string;
  org_name: string;
  geom_type: DrawType;
  color: string;
  fields: DataField[];
  visibility: Visibility;
  auto_show: boolean;
  hidden_by_admin: boolean;
  feature_count: number;
  updated_at: string;
}

export const FIELD_TYPES: Record<FieldType, string> = {
  text: 'Text', number: 'Number', date: 'Date', yesno: 'Yes / no', choice: 'Choice list', phone: 'Phone', email: 'Email', url: 'Website',
};
export const VISIBILITY: Record<Visibility, [string, string]> = {
  private: ['Private', 'Only you (and EstemGIS admins, for support).'],
  link: ['Anyone with the link', 'Not listed anywhere; people you send the link to can view it.'],
  public: ['Public on EstemGIS', 'Listed as community data for everyone, marked as added by you and not checked by EstemGIS.'],
};
export const SHAPES: Record<DrawType, string> = { Point: 'Points (facilities, boreholes, sites)', LineString: 'Lines (roads, pipes, routes)', Polygon: 'Areas (zones, farms, catchments)' };

export const fieldKey = (label: string, taken: string[]) => {
  let k = label.toLowerCase().normalize('NFKD').replace(/[^\w]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'field';
  if (['name', 'notes', 'geometry', '_fid'].includes(k)) k = `${k}_2`;
  let n = k;
  for (let i = 2; taken.includes(n); i++) n = `${k}_${i}`;
  return n;
};
export const shareUrl = (id: string) => `${location.origin}/estemgis/explore/?data=${id}`;

const COLS = 'id,owner,name,description,org_name,geom_type,color,fields,visibility,auto_show,hidden_by_admin,feature_count,updated_at';

// ---------- reading and writing layers ----------
export async function listMine(uid: string): Promise<Dataset[]> {
  const { data, error } = await supabase!.from('gis_datasets').select(COLS).eq('owner', uid).order('updated_at', { ascending: false });
  if (error) throw new Error(/does not exist|schema cache/.test(error.message) ? 'My data is not set up in the database yet (run supabase/gis-mydata.sql).' : error.message);
  return (data as Dataset[]) || [];
}
export async function listPublic(): Promise<Dataset[]> {
  const { data } = await supabase!.from('gis_datasets').select(COLS).eq('visibility', 'public').eq('hidden_by_admin', false).order('updated_at', { ascending: false }).limit(100);
  return (data as Dataset[]) || [];
}
export async function createDataset(d: Pick<Dataset, 'name' | 'description' | 'org_name' | 'geom_type' | 'color' | 'fields'>): Promise<Dataset> {
  const { data, error } = await supabase!.from('gis_datasets').insert(d).select(COLS).single();
  if (error || !data) throw new Error(error?.message || 'The layer could not be created.');
  return data as Dataset;
}
export async function updateDataset(id: string, patch: Partial<Pick<Dataset, 'name' | 'description' | 'org_name' | 'color' | 'fields' | 'visibility' | 'auto_show'>>) {
  const { data, error } = await supabase!.from('gis_datasets').update(patch).eq('id', id).select(COLS).maybeSingle();
  if (error) throw new Error(error.message);
  if (data && (data as Dataset).feature_count !== undefined) return data as Dataset;
  // read it back when the reply did not include the whole layer
  const again = await supabase!.from('gis_datasets').select(COLS).eq('id', id).single();
  if (again.error || !again.data) throw new Error(again.error?.message || 'The layer could not be read back.');
  return again.data as Dataset;
}
export async function deleteDataset(id: string) {
  const { error } = await supabase!.from('gis_datasets').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// ---------- features: geometry is stored as GeoJSON in longitude/latitude ----------
const geomOf = (f: Feature<Geometry>) => FMT.writeGeometryObject(f.getGeometry()!, { decimals: 7 });
const propsOf = (f: Feature<Geometry>) => {
  const p: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(f.getProperties())) {
    if (k === 'geometry' || k === '_fid' || k === 'measure' || v === undefined || v === null || v === '' || typeof v === 'object') continue;
    p[k] = v;
  }
  return p;
};
const keyOf = (f: Feature<Geometry>) => JSON.stringify([geomOf(f), propsOf(f)]);
const toFeature = (row: { id: string; geom: object; props: Record<string, unknown> }) => {
  const f = new Feature<Geometry>({ ...row.props, _fid: row.id });
  f.setGeometry(FMT.readGeometry(row.geom) as Geometry);
  return f;
};

async function loadFeatures(id: string) {
  const out: { id: string; geom: object; props: Record<string, unknown> }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase!.from('gis_features').select('id,geom,props').eq('dataset_id', id).range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...((data as typeof out) || []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

// ---------- what is on the map, and its save state ----------
export type SaveState = 'saved' | 'saving' | 'error';
interface OnMap { dataset: Dataset; readOnly: boolean; baseline: Map<string, string>; state: SaveState; error?: string; timer?: number; busy?: boolean; again?: boolean; detach?: () => void }
const onMap = new Map<string, OnMap>();
const listeners = new Set<() => void>();
const ping = () => listeners.forEach((l) => l());
export const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const mapInfo = (layerId: string) => onMap.get(layerId);
export const layerIdOf = (datasetId: string, readOnly = false) => `${readOnly ? 'shared' : 'mine'}:${datasetId}`;

const def = (d: Dataset, readOnly: boolean) => ({
  title: d.name,
  description: d.description || (readOnly ? `Shared on EstemGIS${d.org_name ? ` by ${d.org_name}` : ''}.` : 'Your own layer, saved in your EstemGIS account.'),
  nature: (readOnly ? 'Community data' : 'Your data') as 'Community data' | 'Your data',
  period: `Updated ${new Date(d.updated_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`,
  licence: readOnly ? 'As set by the owner' : 'Yours',
  attribution: readOnly ? `Added by ${d.org_name || 'an EstemGIS user'}` : `${d.org_name || 'You'} (My data)`,
  limitations: readOnly ? 'Added by its owner; not checked by EstemGIS.' : 'Entered by you; positions are as accurate as the way they were added.',
});

/** put a layer from My data (or a shared one) on the map */
export async function showOnMap(engine: MapEngine, d: Dataset, readOnly = false, rows?: { id: string; geom: object; props: Record<string, unknown> }[]) {
  const lid = layerIdOf(d.id, readOnly);
  const list = rows || (await loadFeatures(d.id));
  const features = list.map(toFeature);
  onMap.get(lid)?.detach?.();
  engine.addDrawLayer(d.name, d.geom_type, d.color, features, { id: lid, def: def(d, readOnly), readOnly });
  const entry: OnMap = { dataset: d, readOnly, baseline: new Map(features.map((f) => [String(f.get('_fid')), keyOf(f)])), state: 'saved' };
  onMap.set(lid, entry);
  if (!readOnly) {
    const src = (engine.get(lid)?.layer as VectorLayer<VectorSource>).getSource()!;
    const changed = () => queueSave(lid, src);
    src.on('addfeature', changed);
    src.on('removefeature', changed);
    src.on('changefeature', changed);
    entry.detach = () => {
      src.un('addfeature', changed);
      src.un('removefeature', changed);
      src.un('changefeature', changed);
    };
  }
  ping();
  return lid;
}
export function forget(layerId: string) {
  onMap.get(layerId)?.detach?.();
  onMap.delete(layerId);
  ping();
}
export function refreshDataset(engine: MapEngine, d: Dataset) {
  const lid = layerIdOf(d.id);
  const e = onMap.get(lid);
  if (!e) return;
  e.dataset = d;
  engine.updateDrawLayer(lid, { title: d.name, color: d.color });
  const m = engine.get(lid);
  if (m) Object.assign(m.def, def(d, false), { title: d.name });
  ping();
}

/** save changes a moment after the last edit */
function queueSave(lid: string, src: VectorSource) {
  const e = onMap.get(lid);
  if (!e) return;
  window.clearTimeout(e.timer);
  e.state = 'saving';
  ping();
  e.timer = window.setTimeout(() => save(lid, src), 1200);
}
async function save(lid: string, src: VectorSource) {
  const e = onMap.get(lid);
  if (!e) return;
  if (e.busy) {
    e.again = true;
    return;
  }
  e.busy = true;
  try {
    const now = src.getFeatures() as Feature<Geometry>[];
    const seen = new Set<string>();
    const fresh = now.filter((f) => !f.get('_fid') && f.getGeometry());
    if (fresh.length) {
      for (let i = 0; i < fresh.length; i += 500) {
        const part = fresh.slice(i, i + 500);
        const { data, error } = await supabase!.from('gis_features').insert(part.map((f) => ({ dataset_id: e.dataset.id, geom: geomOf(f), props: propsOf(f) }))).select('id');
        if (error) throw new Error(error.message);
        (data as { id: string }[]).forEach((r, j) => {
          part[j].set('_fid', r.id, true); // silent: does not count as another change
          e.baseline.set(r.id, keyOf(part[j]));
        });
      }
    }
    for (const f of now) {
      const fid = f.get('_fid') as string | undefined;
      if (!fid) continue;
      seen.add(fid);
      const k = keyOf(f);
      if (e.baseline.get(fid) !== k) {
        const { error } = await supabase!.from('gis_features').update({ geom: geomOf(f), props: propsOf(f) }).eq('id', fid);
        if (error) throw new Error(error.message);
        e.baseline.set(fid, k);
      }
    }
    const gone = Array.from(e.baseline.keys()).filter((fid) => !seen.has(fid));
    if (gone.length) {
      const { error } = await supabase!.from('gis_features').delete().in('id', gone);
      if (error) throw new Error(error.message);
      gone.forEach((g) => e.baseline.delete(g));
    }
    e.dataset = { ...e.dataset, feature_count: now.length, updated_at: new Date().toISOString() };
    e.state = 'saved';
    e.error = undefined;
  } catch (err) {
    e.state = 'error';
    e.error = err instanceof Error ? err.message : 'Not saved';
  } finally {
    e.busy = false;
    ping();
    if (e.again) {
      e.again = false;
      save(lid, src);
    }
  }
}

// ---------- opening a shared layer from its link ----------
export async function openShared(engine: MapEngine, id: string): Promise<Dataset | null> {
  const { data, error } = await supabase!.rpc('gis_shared_dataset', { p_id: id });
  if (error || !data) return null;
  const d = data as Dataset & { features: { id: string; geom: object; props: Record<string, unknown> }[] };
  await showOnMap(engine, d, true, d.features);
  return d;
}

// ---------- import: features from a file read by Explorer's file reader ----------
export function featuresFromImported(layer: unknown, type: DrawType): { features: Feature<Geometry>[]; skipped: number; columns: { key: string; numeric: boolean }[] } {
  const src = layer instanceof VectorLayer ? (layer.getSource() as VectorSource | null) : null;
  const all = (src?.getFeatures() || []) as Feature<Geometry>[];
  const ok = all.filter((f) => {
    const t = f.getGeometry()?.getType() || '';
    return t === type || t === `Multi${type}`;
  });
  const cols = new Map<string, boolean>();
  ok.forEach((f) =>
    Object.entries(f.getProperties()).forEach(([k, v]) => {
      if (k === 'geometry' || v === null || v === undefined || typeof v === 'object') return;
      cols.set(k, (cols.get(k) ?? true) && Number.isFinite(Number(v)) && String(v).trim() !== '');
    })
  );
  return { features: ok.map((f) => new Feature<Geometry>({ ...f.getProperties() })), skipped: all.length - ok.length, columns: Array.from(cols.entries()).map(([key, numeric]) => ({ key, numeric })) };
}
