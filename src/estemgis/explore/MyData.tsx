import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Database, Download, Eye, EyeOff, Loader2, PenLine, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import type Feature from 'ol/Feature';
import type { Geometry, Point } from 'ol/geom';
import { toLonLat } from 'ol/proj';
import VectorLayer from 'ol/layer/Vector';
import type VectorSource from 'ol/source/Vector';
import { getArea, getLength } from 'ol/sphere';
import type { LineString, Polygon } from 'ol/geom';
import { FMT, type MapEngine } from './engine';
import { importFile } from './imports';
import { DRAW_COLORS } from './panels';
import { btn, btnPrimary, downloadText, input, label, Msg, toCsv } from './ui';
import { fmtArea, fmtLength, toUtm36S } from '../lib/analysis';
import type { DrawType } from '../data/layers';
import { supabase } from '../../lib/supabase';
import {
  FIELD_TYPES, SHAPES, VISIBILITY, createDataset, deleteDataset, featuresFromImported, fieldKey, forget, layerIdOf, listMine, listPublic,
  mapInfo, refreshDataset, shareUrl, showOnMap, subscribe, updateDataset,
  type DataField, type Dataset, type FieldType, type Visibility,
} from './mydataStore';

// =====================================================================
// The "My data" tab: your own layers (saved in your account), the form
// to make one with your own fields, sharing, import and export, and the
// public community layers others have shared.
// =====================================================================

const useTick = () => {
  const [, set] = useState(0);
  useEffect(() => {
    const off = subscribe(() => set((n) => n + 1));
    return () => {
      off();
    };
  }, []);
};

/** loads your layers once you are signed in, and puts the "show when Explorer opens" ones on the map */
export const useMyData = (engine: MapEngine | null, signedIn: boolean) => {
  const [uid, setUid] = useState<string | null>(null);
  const [list, setList] = useState<Dataset[] | null>(null);
  const [error, setError] = useState('');
  const shown = useRef(false);
  const reload = async () => {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    const id = data.session?.user.id || null;
    setUid(id);
    if (!id) return setList([]);
    try {
      setList(await listMine(id));
      setError('');
    } catch (e) {
      setError((e as Error).message);
      setList([]);
    }
  };
  useEffect(() => {
    if (signedIn) reload();
    else {
      setUid(null);
      setList(null);
    }
  }, [signedIn]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!engine || !list || shown.current) return;
    shown.current = true;
    list.forEach((d) => {
      // your own layer opened from its share link: show it as yours (editable), not twice
      const sharedId = layerIdOf(d.id, true);
      const ownLink = engine.has(sharedId);
      if (ownLink) {
        engine.remove(sharedId);
        forget(sharedId);
      }
      if (d.auto_show || ownLink) showOnMap(engine, d).catch(() => undefined);
    });
  }, [engine, list]);
  return { uid, list, setList, error, reload };
};

// ---------- the form for a new layer, or a layer's settings ----------
interface Draft { name: string; org_name: string; description: string; geom_type: DrawType; color: string; fields: DataField[]; visibility: Visibility; auto_show: boolean }
const blank = (): Draft => ({ name: '', org_name: '', description: '', geom_type: 'Point', color: DRAW_COLORS[0], fields: [], visibility: 'private', auto_show: true });

const DatasetForm: React.FC<{ initial?: Dataset; onSaved: (d: Dataset) => void; onCancel: () => void }> = ({ initial, onSaved, onCancel }) => {
  const [d, setD] = useState<Draft>(initial ? { ...initial, fields: initial.fields.map((f) => ({ ...f })) } : blank());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const setField = (i: number, patch: Partial<DataField>) => set('fields', d.fields.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  const addField = () => set('fields', [...d.fields, { key: '', label: '', type: 'text' }]);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (d.name.trim().length < 2) return setErr('Give the layer a name, for example “Our clinics”.');
    const fields: DataField[] = [];
    for (const f of d.fields) {
      if (!f.label.trim()) continue;
      const key = f.key || fieldKey(f.label, fields.map((x) => x.key));
      const options = f.type === 'choice' ? (f.options || []).map((o) => o.trim()).filter(Boolean).slice(0, 40) : undefined;
      if (f.type === 'choice' && !options?.length) return setErr(`Add the choices for “${f.label}”, separated by commas.`);
      fields.push({ key, label: f.label.trim().slice(0, 60), type: f.type, ...(options ? { options } : {}) });
    }
    setBusy(true);
    setErr('');
    try {
      const base = { name: d.name.trim(), org_name: d.org_name.trim(), description: d.description.trim(), color: d.color, fields };
      const saved = initial ? await updateDataset(initial.id, { ...base, visibility: d.visibility, auto_show: d.auto_show }) : await createDataset({ ...base, geom_type: d.geom_type });
      onSaved(saved);
    } catch (x) {
      setErr((x as Error).message);
    }
    setBusy(false);
  };
  return (
    <form onSubmit={save} className="space-y-3 border border-[#C9D8EA] bg-white p-3">
      <p className="text-[13px] font-bold text-[#071C41]">{initial ? 'Layer settings' : 'New layer'}</p>
      <div>
        <label className={label} htmlFor="ds-name">Name</label>
        <input id="ds-name" autoFocus={!initial} className={input} value={d.name} onChange={(e) => set('name', e.target.value)} maxLength={120} placeholder="e.g. Our clinics" />
      </div>
      <div>
        <label className={label} htmlFor="ds-org">Organisation or name shown as “Added by”</label>
        <input id="ds-org" className={input} value={d.org_name} onChange={(e) => set('org_name', e.target.value)} maxLength={120} placeholder="e.g. Kalibu Health Trust" />
      </div>
      {!initial ? (
        <div>
          <span className={label}>What it holds</span>
          <div className="space-y-1" role="radiogroup" aria-label="Shape type">
            {(Object.keys(SHAPES) as DrawType[]).map((t) => (
              <label key={t} className="flex items-center gap-2 text-[13px]"><input type="radio" name="ds-type" checked={d.geom_type === t} onChange={() => set('geom_type', t)} className="accent-[var(--accent-ink)]" /> {SHAPES[t]}</label>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-[12px] text-[#5A6B85]">Holds {SHAPES[initial.geom_type].toLowerCase()}. This cannot change.</p>
      )}
      <div>
        <span className={label}>Colour</span>
        <div className="flex gap-1.5">
          {DRAW_COLORS.map((c) => <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={d.color === c} onClick={() => set('color', c)} className={`w-6 h-6 border-2 ${d.color === c ? 'border-[#0B1220]' : 'border-transparent'}`} style={{ background: c }} />)}
        </div>
      </div>
      <div>
        <span className={label}>Fields (every feature gets a name and notes; add your own)</span>
        <ul className="space-y-2">
          {d.fields.map((f, i) => (
            <li key={i} className="border border-[#E3EBF5] p-2 space-y-1.5">
              <div className="flex gap-1.5">
                <label className="sr-only" htmlFor={`fl-${i}`}>Field name</label>
                <input id={`fl-${i}`} className={input} value={f.label} onChange={(e) => setField(i, { label: e.target.value })} maxLength={60} placeholder="e.g. Opening hours" />
                <button type="button" className="px-2 text-[#B42318]" aria-label="Remove field" onClick={() => set('fields', d.fields.filter((_, j) => j !== i))}><X className="w-4 h-4" /></button>
              </div>
              <label className="sr-only" htmlFor={`ft-${i}`}>Field type</label>
              <select id={`ft-${i}`} className={input} value={f.type} onChange={(e) => setField(i, { type: e.target.value as FieldType })}>
                {(Object.keys(FIELD_TYPES) as FieldType[]).map((t) => <option key={t} value={t}>{FIELD_TYPES[t]}</option>)}
              </select>
              {f.type === 'choice' && (
                <>
                  <label className="sr-only" htmlFor={`fo-${i}`}>Choices</label>
                  <input id={`fo-${i}`} className={input} value={(f.options || []).join(', ')} onChange={(e) => setField(i, { options: e.target.value.split(',') })} placeholder="Choices, separated by commas: Clinic, Hospital, Health post" />
                </>
              )}
            </li>
          ))}
        </ul>
        <button type="button" className={`${btn} mt-1.5`} onClick={addField} disabled={d.fields.length >= 30}><Plus className="w-3.5 h-3.5" /> Add a field</button>
      </div>
      <div>
        <label className={label} htmlFor="ds-desc">Description (optional)</label>
        <textarea id="ds-desc" rows={2} className={input} value={d.description} onChange={(e) => set('description', e.target.value)} maxLength={2000} />
      </div>
      {initial && (
        <>
          <div>
            <span className={label}>Who can see it</span>
            <div className="space-y-1.5" role="radiogroup" aria-label="Who can see it">
              {(Object.keys(VISIBILITY) as Visibility[]).map((v) => (
                <label key={v} className="flex items-start gap-2 text-[13px]">
                  <input type="radio" name="ds-vis" checked={d.visibility === v} onChange={() => set('visibility', v)} className="accent-[var(--accent-ink)] mt-1" />
                  <span><b>{VISIBILITY[v][0]}</b><span className="block text-[11.5px] text-[#5A6B85]">{VISIBILITY[v][1]}</span></span>
                </label>
              ))}
            </div>
            {initial.visibility !== 'private' && d.visibility !== 'private' && (
              <button type="button" className={`${btn} mt-2`} onClick={() => navigator.clipboard?.writeText(shareUrl(initial.id)).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); })}>
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copied ? 'Link copied' : 'Copy the link'}
              </button>
            )}
            {initial.visibility === 'private' && d.visibility !== 'private' && <p className="mt-1 text-[11.5px] text-[#5A6B85]">Save, then the link can be copied.</p>}
            {initial.hidden_by_admin && <Msg tone="error">An EstemGIS admin has hidden this layer from others. You still see it; contact EstemGIS if you think this is a mistake.</Msg>}
          </div>
          <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={d.auto_show} onChange={(e) => set('auto_show', e.target.checked)} className="accent-[var(--accent-ink)]" /> Show on the map when Explorer opens</label>
        </>
      )}
      {err && <Msg tone="error">{err}</Msg>}
      <div className="flex gap-1.5">
        <button type="submit" className={btnPrimary} disabled={busy}>{busy && <Loader2 className="w-4 h-4 animate-spin" />}{initial ? 'Save settings' : 'Create layer'}</button>
        <button type="button" className={btn} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
};

// ---------- the panel ----------
export const MyDataPanel: React.FC<{
  engine: MapEngine;
  signedIn: boolean;
  my: ReturnType<typeof useMyData>;
  openLayer: (layerId: string) => void;
  notify: (m: string, tone?: 'ok' | 'error') => void;
}> = ({ engine, signedIn, my, openLayer, notify }) => {
  useTick();
  const [mode, setMode] = useState<'' | 'new' | string>('');
  const [busy, setBusy] = useState('');
  const [pub, setPub] = useState<Dataset[] | null>(null);
  const [q, setQ] = useState('');
  const fileFor = useRef<Dataset | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  useEffect(() => {
    listPublic().then(setPub, () => setPub([]));
  }, []);
  const replace = (d: Dataset) => my.setList((l) => (l ? [d, ...l.filter((x) => x.id !== d.id)] : [d]));
  const onMap = (d: Dataset) => engine.has(layerIdOf(d.id));
  const toggle = async (d: Dataset) => {
    const lid = layerIdOf(d.id);
    if (engine.has(lid)) {
      engine.remove(lid);
      forget(lid);
      return;
    }
    setBusy(d.id);
    try {
      await showOnMap(engine, d);
    } catch (e) {
      notify((e as Error).message, 'error');
    }
    setBusy('');
  };
  const addFeatures = async (d: Dataset) => {
    const lid = layerIdOf(d.id);
    if (!engine.has(lid)) await showOnMap(engine, d);
    engine.startEditing(lid, 'add');
    openLayer(lid);
  };
  const remove = async (d: Dataset) => {
    if (!window.confirm(`Delete “${d.name}” and its ${d.feature_count} features from your account? This cannot be undone. Export it first if you may need it.`)) return;
    try {
      await deleteDataset(d.id);
      const lid = layerIdOf(d.id);
      if (engine.has(lid)) engine.remove(lid);
      forget(lid);
      my.setList((l) => (l || []).filter((x) => x.id !== d.id));
      notify(`Deleted “${d.name}”.`);
    } catch (e) {
      notify((e as Error).message, 'error');
    }
  };
  const exportAs = (d: Dataset, kind: 'csv' | 'geojson') => {
    const lid = layerIdOf(d.id);
    const fs = ((engine.get(lid)?.layer as VectorLayer<VectorSource> | undefined)?.getSource()?.getFeatures() || []) as Feature<Geometry>[];
    if (!fs.length) return notify('Show the layer on the map first, then export it.', 'error');
    const name = d.name.replace(/[^\w-]+/g, '-').slice(0, 40) || 'my-data';
    const clean = (f: Feature<Geometry>) => { const c = f.clone(); c.unset('_fid'); return c; };
    if (kind === 'geojson') return downloadText(`${name}.geojson`, FMT.writeFeatures(fs.map(clean), { decimals: 7 }), 'application/geo+json');
    const cols = ['name', ...d.fields.map((f) => f.key), 'notes'];
    const rows: (string | number)[][] = [[...(d.geom_type === 'Point' ? ['longitude', 'latitude'] : []), 'Name', ...d.fields.map((f) => f.label), 'Notes']];
    fs.forEach((f) => {
      const ll = d.geom_type === 'Point' ? toLonLat((f.getGeometry() as Point).getCoordinates()).map((n) => +n.toFixed(6)) : [];
      rows.push([...ll, ...cols.map((k) => String(f.get(k) ?? ''))]);
    });
    downloadText(`${name}.csv`, toCsv(rows), 'text/csv');
  };
  const importInto = async (file: File) => {
    const d = fileFor.current;
    if (!d) return;
    setBusy(d.id);
    try {
      const r = await importFile(file);
      const got = featuresFromImported(r.layer, d.geom_type);
      if (!got.features.length) throw new Error(`No ${d.geom_type === 'Point' ? 'points' : d.geom_type === 'LineString' ? 'lines' : 'areas'} were found in “${file.name}”.`);
      if (d.feature_count + got.features.length > 5000) throw new Error(`That would take the layer over 5000 features (it has ${d.feature_count}).`);
      // columns from the file become fields of the layer
      const known = new Set(['name', 'notes', ...d.fields.map((f) => f.key)]);
      const extra = got.columns.filter((c) => !known.has(c.key) && !/^(lat|latitude|lon|lng|long|longitude|x|y|_fid|geometry)$/i.test(c.key)).slice(0, 30 - d.fields.length);
      let ds = d;
      if (extra.length) {
        ds = await updateDataset(d.id, { fields: [...d.fields, ...extra.map((c) => ({ key: c.key, label: c.key.replace(/[_:]+/g, ' ').replace(/^./, (x) => x.toUpperCase()), type: (c.numeric ? 'number' : 'text') as FieldType }))] });
        replace(ds);
      }
      const lid = layerIdOf(d.id);
      if (!engine.has(lid)) await showOnMap(engine, ds);
      else refreshDataset(engine, ds);
      const src = (engine.get(lid)?.layer as VectorLayer<VectorSource>).getSource()!;
      src.addFeatures(got.features); // saved to the account by itself
      notify(`Added ${got.features.length} features from ${file.name}${got.skipped ? ` (${got.skipped} of other shapes skipped)` : ''}. Saving…`);
      openLayer(lid);
    } catch (e) {
      notify((e as Error).message, 'error');
    }
    setBusy('');
  };
  const openPublic = async (d: Dataset) => {
    const lid = layerIdOf(d.id, true);
    if (engine.has(lid)) return openLayer(lid);
    try {
      await showOnMap(engine, d, true);
      openLayer(lid);
    } catch (e) {
      notify((e as Error).message, 'error');
    }
  };

  const mine = my.list || [];
  const community = (pub || []).filter((d) => !mine.some((m) => m.id === d.id) && (!q || `${d.name} ${d.org_name} ${d.description}`.toLowerCase().includes(q.toLowerCase())));

  return (
    <div className="p-4 space-y-4 border-b border-[#E3EBF5]">
      <div>
        <h2 className="flex items-center gap-1.5 text-[14px] font-bold text-[#071C41]"><Database className="w-4 h-4 text-accent-ink" /> My data</h2>
        <p className="mt-1 text-[12.5px] leading-relaxed text-[#5A6B85]">Your own layers (facilities, boreholes, project sites…) with your own fields. Saved in your account and shown every time you open Explorer. Private unless you share them.</p>
      </div>
      {!signedIn ? (
        <Msg tone="info"><a href="/account.html?side=gis" className="font-semibold underline">Sign in</a> to keep your own layers in My data.</Msg>
      ) : (
        <>
          {my.error && <Msg tone="error">{my.error}</Msg>}
          {my.list === null && <p className="text-[12.5px] text-[#5A6B85]"><Loader2 className="inline w-3.5 h-3.5 animate-spin mr-1" /> Loading your layers…</p>}
          {mode === 'new' ? (
            <DatasetForm onCancel={() => setMode('')} onSaved={async (d) => { replace(d); setMode(''); await addFeatures(d); notify(`Created “${d.name}”. Click the map to add ${d.geom_type === 'Point' ? 'points' : 'shapes'}.`); }} />
          ) : (
            <button type="button" className={`${btnPrimary} w-full justify-center`} onClick={() => setMode('new')}><Plus className="w-4 h-4" /> New layer</button>
          )}
          {mine.length > 0 && (
            <ul className="space-y-2">
              {mine.map((d) => {
                const info = mapInfo(layerIdOf(d.id));
                const shown = onMap(d);
                return (
                  <li key={d.id} className="border border-[#D6E4F3] bg-white">
                    {mode === d.id ? (
                      <DatasetForm initial={d} onCancel={() => setMode('')} onSaved={(n) => { replace(n); refreshDataset(engine, n); setMode(''); notify('Layer settings saved.'); }} />
                    ) : (
                      <>
                        <div className="flex items-center gap-2 px-2.5 pt-2">
                          <span className="w-3 h-3 shrink-0" style={{ background: d.color }} aria-hidden="true" />
                          <button type="button" className="flex-1 min-w-0 text-left text-[13px] font-semibold text-[#071C41] truncate" onClick={() => (shown ? openLayer(layerIdOf(d.id)) : toggle(d))} title={d.name}>{d.name}</button>
                          <button type="button" onClick={() => toggle(d)} className="p-1 text-[#071C41] hover:text-accent-ink" aria-label={shown ? `Hide ${d.name}` : `Show ${d.name}`} aria-pressed={shown}>
                            {busy === d.id ? <Loader2 className="w-4 h-4 animate-spin" /> : shown ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4 text-[#8A9AB3]" />}
                          </button>
                        </div>
                        <p className="px-2.5 text-[11.5px] text-[#5A6B85]">
                          {(() => { const n = Number(info?.dataset.feature_count ?? d.feature_count ?? 0); return `${n.toLocaleString()} ${n === 1 ? 'feature' : 'features'}`; })()} · {VISIBILITY[d.visibility][0]}
                          {d.hidden_by_admin && <span className="text-[#B42318]"> · hidden by an admin</span>}
                          {info && !info.readOnly && <span className={info.state === 'error' ? 'text-[#B42318]' : ''}> · {info.state === 'saving' ? 'Saving…' : info.state === 'error' ? `Not saved: ${info.error}` : 'Saved'}</span>}
                        </p>
                        <div className="flex flex-wrap gap-1 p-2">
                          <button type="button" className={`${btn} px-2 py-1 text-[12px]`} onClick={() => addFeatures(d)}><PenLine className="w-3.5 h-3.5" /> Add</button>
                          <button type="button" className={`${btn} px-2 py-1 text-[12px]`} onClick={() => { fileFor.current = d; picker.current?.click(); }}><Upload className="w-3.5 h-3.5" /> Import</button>
                          <button type="button" className={`${btn} px-2 py-1 text-[12px]`} onClick={() => exportAs(d, d.geom_type === 'Point' ? 'csv' : 'geojson')}><Download className="w-3.5 h-3.5" /> {d.geom_type === 'Point' ? 'CSV' : 'GeoJSON'}</button>
                          <button type="button" className={`${btn} px-2 py-1 text-[12px]`} onClick={() => setMode(d.id)}>Settings</button>
                          <button type="button" className={`${btn} px-2 py-1 text-[12px] text-[#B42318]`} onClick={() => remove(d)} aria-label={`Delete ${d.name}`}><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {my.list && mine.length === 0 && mode !== 'new' && <p className="text-[12.5px] text-[#5A6B85]">No layers yet. Make one for your facilities or sites, or import a spreadsheet with latitude and longitude columns.</p>}
          <input ref={picker} type="file" className="hidden" accept=".csv,.txt,.geojson,.json,.kml,.zip,.gpx" aria-label="Choose a file to import" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) importInto(f); }} />
          <p className="text-[11px] text-[#7A8AA3]">Import: CSV with latitude and longitude columns, GeoJSON, KML or a zipped shapefile. Columns become fields.</p>
        </>
      )}

      <section>
        <h3 className="text-[13px] font-bold text-[#071C41] mb-1">Community data</h3>
        <p className="text-[11.5px] text-[#5A6B85] mb-2">Layers organisations and people have made public on EstemGIS. Not checked by EstemGIS.</p>
        {pub === null ? <p className="text-[12px] text-[#5A6B85]">Loading…</p> : (pub.filter((d) => !mine.some((m) => m.id === d.id)).length === 0 ? (
          <p className="text-[12px] text-[#5A6B85]">None yet.</p>
        ) : (
          <>
            <div className="relative mb-2">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#8A9AB3]" aria-hidden="true" />
              <input value={q} onChange={(e) => setQ(e.target.value)} className={`${input} pl-8`} placeholder="Search community data" aria-label="Search community data" />
            </div>
            <ul className="relative divide-y divide-[#E3EBF5] border border-[#E3EBF5] bg-white max-h-64 overflow-y-auto">
              {community.map((d) => (
                <li key={d.id} className="flex items-center gap-2 px-2.5 py-2">
                  <span className="w-2.5 h-2.5 shrink-0" style={{ background: d.color }} aria-hidden="true" />
                  <span className="flex-1 min-w-0">
                    <span className="block text-[12.5px] font-semibold truncate">{d.name}</span>
                    <span className="block text-[11px] text-[#5A6B85] truncate">{d.org_name || 'An EstemGIS user'} · {d.feature_count} {d.feature_count === 1 ? 'feature' : 'features'}</span>
                  </span>
                  <button type="button" className={`${btn} px-2 py-1 text-[12px]`} onClick={() => openPublic(d)}>{engine.has(layerIdOf(d.id, true)) ? 'Open' : 'Add'}</button>
                </li>
              ))}
              {community.length === 0 && <li className="px-2.5 py-2 text-[12px] text-[#5A6B85]">No matches.</li>}
            </ul>
          </>
        ))}
      </section>
    </div>
  );
};

// ---------- the form for one feature of a My data layer ----------
export const MyFeatureForm: React.FC<{ engine: MapEngine; layerId: string; feature: Feature<Geometry>; isNew: boolean; onDone: () => void }> = ({ engine, layerId, feature, isNew, onDone }) => {
  useTick();
  const info = mapInfo(layerId);
  const fields = info?.dataset.fields || [];
  const read = () => Object.fromEntries(['name', 'notes', ...fields.map((f) => f.key)].map((k) => [k, String(feature.get(k) ?? '')]));
  const [v, setV] = useState<Record<string, string>>(read);
  useEffect(() => {
    setV(read());
    engine.setHighlight([feature]);
  }, [feature]); // eslint-disable-line react-hooks/exhaustive-deps
  const commit = (k: string, val: string) => {
    const cur = String(feature.get(k) ?? '');
    if (cur === val) return;
    if (val === '') feature.unset(k);
    else feature.set(k, val);
  };
  const change = (k: string, val: string, now = false) => {
    setV((x) => ({ ...x, [k]: val }));
    if (now) commit(k, val);
  };
  const g = feature.getGeometry();
  const t = g?.getType();
  let measure = '';
  if (t === 'Polygon') measure = `Area ${fmtArea(getArea(g as Polygon) / 1e6)}`;
  else if (t === 'LineString') measure = `Length ${fmtLength(getLength(g as LineString) / 1000)}`;
  else if (t === 'Point') {
    const [lon, lat] = toLonLat((g as Point).getCoordinates());
    const u = toUtm36S(lon, lat);
    measure = `${lat.toFixed(6)}, ${lon.toFixed(6)} · UTM 36S ${Math.round(u.e)} E ${Math.round(u.n)} N`;
  }
  const del = () => {
    if (!window.confirm('Delete this feature?')) return;
    ((engine.get(layerId)?.layer as VectorLayer<VectorSource>).getSource())?.removeFeature(feature);
    engine.setHighlight([]);
    onDone();
  };
  const control = (f: DataField) => {
    const id = `mf-${f.key}`;
    const common = { id, className: input, value: v[f.key] ?? '' };
    switch (f.type) {
      case 'choice':
        return <select {...common} onChange={(e) => change(f.key, e.target.value, true)}><option value="">—</option>{(f.options || []).map((o) => <option key={o} value={o}>{o}</option>)}</select>;
      case 'yesno':
        return <select {...common} onChange={(e) => change(f.key, e.target.value, true)}><option value="">—</option><option value="yes">Yes</option><option value="no">No</option></select>;
      case 'date':
        return <input {...common} type="date" onChange={(e) => change(f.key, e.target.value, true)} />;
      case 'number':
        return <input {...common} inputMode="decimal" onChange={(e) => change(f.key, e.target.value.replace(/[^\d.,-]/g, ''))} onBlur={(e) => commit(f.key, e.target.value)} />;
      default:
        return <input {...common} type={f.type === 'email' ? 'email' : f.type === 'url' ? 'url' : f.type === 'phone' ? 'tel' : 'text'} maxLength={500} onChange={(e) => change(f.key, e.target.value)} onBlur={(e) => commit(f.key, e.target.value.trim())} />;
    }
  };
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); Object.entries(v).forEach(([k, val]) => commit(k, val.trim())); onDone(); }}>
      <p className="text-[12.5px] text-[#5A6B85]">{isNew ? 'Added to' : 'In'} <strong className="text-[#071C41]">{info?.dataset.name || 'your layer'}</strong>{info && <> · {info.state === 'saving' ? 'Saving…' : info.state === 'error' ? <span className="text-[#B42318]">Not saved: {info.error}</span> : 'Saved'}</>}</p>
      <div>
        <label className={label} htmlFor="mf-name">Name</label>
        <input id="mf-name" autoFocus={isNew} className={input} value={v.name} maxLength={120} onChange={(e) => change('name', e.target.value)} onBlur={(e) => commit('name', e.target.value.trim())} placeholder="Shown as a label on the map" />
      </div>
      {fields.map((f) => (
        <div key={f.key}>
          <label className={label} htmlFor={`mf-${f.key}`}>{f.label}</label>
          {control(f)}
        </div>
      ))}
      <div>
        <label className={label} htmlFor="mf-notes">Notes</label>
        <textarea id="mf-notes" rows={3} className={input} value={v.notes} maxLength={2000} onChange={(e) => change('notes', e.target.value)} onBlur={(e) => commit('notes', e.target.value.trim())} />
      </div>
      {measure && <p className="text-[11.5px] text-[#5A6B85] font-mono">{measure}</p>}
      <div className="flex gap-1.5">
        <button type="submit" className={btnPrimary}>Done</button>
        {g && (t === 'Polygon' || t === 'MultiPolygon') && <button type="button" className={btn} onClick={() => engine.setFocus(g, v.name || 'Selected area')} title="Whiten everything outside this area">Focus here</button>}
        <button type="button" className={`${btn} text-[#B42318]`} onClick={del}><Trash2 className="w-3.5 h-3.5" /> Delete</button>
      </div>
      <p className="text-[11px] text-[#7A8AA3]">Changes save to your account by themselves. To move it, use “Edit shapes” in the layer.</p>
    </form>
  );
};
