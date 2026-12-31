import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Layers, Library, Wrench, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, Search, Save, Share2, Download, X,
  LocateFixed, Home, Hand, MousePointer2, Printer, Image as ImageIcon, FileImage, FileJson, MapPin, Loader2, Sparkles, Undo2, Database, Focus as FocusIcon, Crop, ChartNetwork, Map as MapIcon, Info, Ruler, Pentagon, MapPinPlus, Eraser, Maximize, Minimize, CircleHelp, Keyboard } from 'lucide-react';
import type Feature from 'ol/Feature';
import type { Geometry } from 'ol/geom';
import { getArea, getLength } from 'ol/sphere';
import { fromLonLat } from 'ol/proj';
import type { Polygon, LineString } from 'ol/geom';
import { MapEngine, BASEMAPS, FMT, FOCUS_STRENGTHS, featureName, type EditState, type Focus, type LayerState, type Tool } from './engine';
import { LayersPanel, CataloguePanel, AddDataPanel, DatasetDetails } from './panels';
import { LayerProperties, ShapeEditor } from './layerprops';
import { ToolsPanel } from './Tools';
import { AnalysisPanel } from './Analysis';
import { ExportDialog } from './ExportDialog';
import { localPlaces, placeShape } from './gazetteer';
import { decodeState, encodeState, PRESETS, type ViewState } from './state';
import { layerById } from '../data/layers';
import type { Dataset } from '../lib/connectors/catalogue';
import { elevationAt, searchPlaces, type Place } from '../lib/connectors/live';
import { toUtm36S, toDms, fmtArea, fmtLength } from '../lib/analysis';
import { netError } from '../lib/net';
import { wmsDef } from './imports';
import { AiMapPanel, findPlaceIn, type PlanResult } from './AiMap';
import { MyDataPanel, MyFeatureForm, useMyData } from './MyData';
import { mapInfo, openShared, projectJoin } from './mydataStore';
import { useAccount } from '../../site/useAccount';
import { AccountMenu } from '../ui/AccountMenu';
import { readGisPrefs } from '../../site/AccountSettings';
import { supabase } from '../../lib/supabase';
import { btn, btnPrimary, input, Msg, Field, FieldValue, prettyKey, downloadText, toCsv, type Result } from './ui';
import { DivisionLogo } from '../../site/DivisionLogo';

// =====================================================================
// The Malawi GIS Explorer. Left: search, layers, catalogue, add data,
// tools. Centre: the map. Right: feature details, metadata and results.
// Top: search, basemap, coordinates, save, share, export and account.
// =====================================================================

type LeftTab = 'ai' | 'layers' | 'catalogue' | 'add' | 'analysis' | 'tools';
type Right =
  | { kind: 'welcome' }
  | { kind: 'identify'; lonlat: [number, number]; features: { layerId?: string; layerTitle: string; feature: Feature<Geometry> }[]; elevation: number | null | 'loading'; wms: { layerTitle: string; properties: Record<string, unknown>[]; error?: string }[] | 'loading' }
  | { kind: 'props'; id: string }
  | { kind: 'shape'; layerId: string; feature: Feature<Geometry>; isNew: boolean }
  | { kind: 'dataset'; d: Dataset }
  | { kind: 'result'; r: Result };

interface SavedMap { id: string; title: string; state: ViewState; saved: string; cloud?: boolean }
const LS_KEY = 'estemgis.saved-maps';
const readLocal = (): SavedMap[] => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || '[]');
  } catch {
    return [];
  }
};
const writeLocal = (m: SavedMap[]) => {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(m.slice(0, 30)));
  } catch {
    /* storage can be unavailable (private mode) */
  }
};

const HIDDEN_KEYS = new Set(['geometry', 'measure', 'kind', '_fid']);
const attrs = (f: Feature<Geometry>) => Object.entries(f.getProperties()).filter(([k, v]) => !HIDDEN_KEYS.has(k) && v !== null && v !== undefined && v !== '' && typeof v !== 'object');

export const ExplorerApp: React.FC = () => {
  const mapEl = useRef<HTMLDivElement>(null);
  const [engine, setEngine] = useState<MapEngine | null>(null);
  const [states, setStates] = useState<LayerState[]>([]);
  const [version, setVersion] = useState(0);
  const [left, setLeft] = useState<LeftTab>('layers');
  const [leftOpen, setLeftOpen] = useState(() => window.innerWidth >= 900);
  const [rightOpen, setRightOpen] = useState(false); // opens when there is something to show
  const [right, setRight] = useState<Right>({ kind: 'welcome' });
  const [pointer, setPointer] = useState<[number, number] | null>(null);
  const [coordFmt, setCoordFmt] = useState<'dd' | 'dms' | 'utm'>(() => readGisPrefs().coords);
  const [basemap, setBasemap] = useState('light');
  const [selected, setSelected] = useState<Feature<Geometry> | null>(null);
  const [toast, setToast] = useState<{ m: string; tone: 'ok' | 'error' } | null>(null);
  const [menu, setMenu] = useState<'' | 'save' | 'export' | 'basemap'>('');
  const [gibsDate, setGibsDateS] = useState('');
  const [lowland, setLowlandS] = useState(120);
  const [zoom, setZoom] = useState(6.6);
  const [tool, setTool] = useState<Tool>('select');
  const [fullscreen, setFullscreen] = useState(false);
  useEffect(() => {
    const on = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  const [editing, setEditing] = useState<EditState | null>(null);
  const [exportOpen, setExportOpen] = useState<false | 'layout' | 'snip'>(false);
  const [mapTitle, setMapTitle] = useState('Map of Malawi');
  const [hover, setHover] = useState<{ name: string; layerTitle: string; pixel: [number, number] } | null>(null);
  const [focus, setFocusS] = useState<Focus | null>(null);
  const [suggest, setSuggest] = useState<Place | null>(null);
  const account = useAccount('gis');
  const my = useMyData(engine, account.signedIn);
  const catalogueQuery = useRef(new URLSearchParams(location.search).get('q') || '');

  // ---------- joining a project team from an invitation link (?join=…) ----------
  useEffect(() => {
    const token = new URLSearchParams(location.search).get('join');
    if (!token || !supabase || !/^[0-9a-f]{20,80}$/i.test(token)) return;
    (async () => {
      const { data } = await supabase!.auth.getSession();
      if (!data.session) {
        setRight({
          kind: 'result',
          r: {
            title: 'Join a project team',
            body: (
              <div className="space-y-2 text-[13px] leading-relaxed">
                <p>You have been invited to update a project map on EstemGIS.</p>
                <p>Sign in with your estemsol account, or make a free one, and you will come back here to join.</p>
                <a className={btnPrimary} href={`/account.html?side=gis&next=${encodeURIComponent(location.pathname + location.search)}`}>Sign in to join</a>
              </div>
            ),
            note: 'Only the project owner can see who has joined.',
          },
        });
        setRightOpen(true);
        return;
      }
      try {
        const p = await projectJoin(token);
        const qs = new URLSearchParams(location.search);
        qs.delete('join');
        history.replaceState(null, '', `${location.pathname}${qs.toString() ? `?${qs}` : ''}${location.hash}`);
        setLeft('add');
        setLeftOpen(true);
        notify(`You joined “${p.name}”${p.org_name ? ` (${p.org_name})` : ''}. It is now in My data: show it and add or update sites.`);
        window.dispatchEvent(new Event('estemgis:mydata-reload'));
      } catch (e) {
        notify((e as Error).message, 'error');
      }
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const notify = useCallback((m: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ m, tone });
    window.setTimeout(() => setToast((t) => (t?.m === m ? null : t)), 4500);
  }, []);

  const openRight = (r: Right) => {
    setRight(r);
    setRightOpen(true);
  };

  // ---------- create the map ----------
  useEffect(() => {
    if (!mapEl.current) return;
    const e = new MapEngine(mapEl.current, {
      onLayers: setStates,
      onPointer: setPointer,
      onView: () => {
        setZoom(e.zoom());
        if (!restoring.current) history.replaceState(null, '', `${location.pathname}${location.search}#${encodeState(stateOf(e))}`);
      },
      onDrawEnd: () => setVersion((v) => v + 1),
      onHover: setHover,
      onFocus: (f) => {
        setFocusS(f);
        if (f) setSuggest(null);
        if (!restoring.current) window.setTimeout(() => history.replaceState(null, '', `${location.pathname}${location.search}#${encodeState(stateOf(e))}`), 0);
      },
      onTool: setTool,
      onEdit: setEditing,
      onShape: ({ layerId, feature, isNew }) => {
        setRight({ kind: 'shape', layerId, feature, isNew });
        setRightOpen(true);
      },
      onClick: ({ coordinate, lonlat, features }) => {
        const vec = features;
        const top = vec[0]?.feature ?? null;
        // a shape in one of your drawn layers: open it for naming and notes
        if (vec[0]?.layerId.startsWith('drawn:') || vec[0]?.layerId.startsWith('mine:')) {
          setSelected(top);
          setRight({ kind: 'shape', layerId: vec[0].layerId, feature: vec[0].feature, isNew: false });
          setRightOpen(true);
          return;
        }
        setSelected(top);
        e.setHighlight(top ? [top] : []);
        const hasWms = e.states().some((s) => s.def.spec.kind === 'wms' && s.def.spec.featureInfo && s.visible);
        setRight({ kind: 'identify', lonlat, features: vec.slice(0, 10), elevation: 'loading', wms: hasWms ? 'loading' : [] });
        setRightOpen(true);
        elevationAt(lonlat[0], lonlat[1]).then(
          (h) => setRight((r) => (r.kind === 'identify' && r.lonlat === lonlat ? { ...r, elevation: h } : r)),
          () => setRight((r) => (r.kind === 'identify' && r.lonlat === lonlat ? { ...r, elevation: null } : r))
        );
        if (hasWms) e.wmsInfo(coordinate).then((w) => setRight((r) => (r.kind === 'identify' && r.lonlat === lonlat ? { ...r, wms: w } : r)));
      },
    });
    e.sketch.on(['addfeature', 'removefeature', 'clear'] as never, () => setVersion((v) => v + 1));
    setEngine(e);
    setGibsDateS(e.gibsDate);
    applyStart(e);
    return () => e.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const restoring = useRef(true);
  const stateOf = (e: MapEngine): ViewState => ({
    c: e.centerLonLat(),
    z: e.zoom(),
    b: e.basemap,
    l: e.states().filter((s) => layerById(s.def.id)).map((s) => ({ id: s.def.id, o: s.opacity, v: s.visible })),
    d: e.states().some((s) => s.def.spec.kind === 'gibs') ? e.gibsDate : undefined,
    f: e.focus?.ref,
    fs: e.focus?.ref ? e.focus.strength : undefined,
  });

  // ---------- focus area ----------
  const focusPlace = async (e: MapEngine, kind: string, name: string, opts: { strength?: number; zoom?: boolean } = {}) => {
    const g = await placeShape(kind, name);
    if (!g) return false;
    e.setFocus(FMT.readGeometry(g) as Geometry, name, { ...opts, ref: `${kind}:${name}` });
    return true;
  };
  const focusFeature = (feature: Feature<Geometry>, layerId?: string) => {
    if (!engine) return;
    const g = feature.getGeometry();
    if (!g) return;
    const name = featureName(feature) || 'Selected area';
    const kind = layerId === 'mwi-adm2' ? 'District' : layerId === 'mwi-adm3' ? 'Traditional Authority' : '';
    engine.setFocus(g, name, kind ? { ref: `${kind}:${name}` } : {});
  };

  const applyState = (e: MapEngine, s: ViewState) => {
    e.states().forEach((x) => e.remove(x.def.id));
    if (s.b) {
      e.setBasemap(s.b);
      setBasemap(s.b);
    }
    if (s.d) {
      e.gibsDate = s.d;
      setGibsDateS(s.d);
    }
    s.l?.forEach((x) => {
      const def = layerById(x.id);
      if (def) e.add(def, { opacity: x.o, visible: x.v });
    });
    if (s.f) {
      const [kind, ...rest] = s.f.split(':');
      // a link that names only the area (e.g. from the home page map) zooms to it
      focusPlace(e, kind, rest.join(':'), { strength: s.fs, zoom: !(s.c && s.z !== undefined) });
    } else e.setFocus(null);
    s.u?.forEach((d) => {
      try {
        e.addDrawLayer(d.name, d.type, d.color, FMT.readFeatures(d.geojson) as Feature<Geometry>[]);
      } catch {
        /* a damaged drawn layer is skipped */
      }
    });
    if (s.c && s.z !== undefined) {
      e.map.getView().setCenter(fromLonLat(s.c));
      e.map.getView().setZoom(s.z);
    }
  };

  const applyPreset = (e: MapEngine, id: string) => {
    const p = PRESETS.find((x) => x.id === id);
    if (!p) return false;
    setMapTitle(p.id === 'malawi' ? 'Map of Malawi' : p.title);
    e.states().forEach((x) => e.remove(x.def.id));
    e.setBasemap(p.basemap);
    setBasemap(p.basemap);
    p.layers.forEach((l) => {
      const def = layerById(l);
      if (def) e.add(def);
    });
    if (p.bbox) e.zoomToLonLatExtent(p.bbox, 13);
    else e.zoomToMalawi();
    return true;
  };

  // ---------- AI map maker: turn a plan into the map ----------
  interface Snapshot { basemap: string; layers: { id: string; o: number; v: boolean }[]; c: [number, number]; z: number; title: string }
  const restoreSnapshot = (e: MapEngine, s: Snapshot) => {
    e.states().filter((x) => layerById(x.def.id)).forEach((x) => e.remove(x.def.id));
    e.setBasemap(s.basemap);
    setBasemap(s.basemap);
    s.layers.forEach((x) => {
      const def = layerById(x.id);
      if (def) e.add(def, { opacity: x.o, visible: x.v });
    });
    e.map.getView().setCenter(fromLonLat(s.c));
    e.map.getView().setZoom(s.z);
    setMapTitle(s.title);
  };
  const applyPlan = async ({ plan, by, note, detail }: PlanResult) => {
    const e = engine;
    if (!e) return;
    // remember the map as it was, for Undo (your drawn and imported layers are kept as they are)
    const before: Snapshot = {
      basemap: e.basemap,
      layers: e.states().filter((x) => layerById(x.def.id)).map((x) => ({ id: x.def.id, o: x.opacity, v: x.visible })),
      c: e.centerLonLat(),
      z: e.zoom(),
      title: mapTitle,
    };
    e.states().filter((x) => layerById(x.def.id)).forEach((x) => e.remove(x.def.id));
    if (BASEMAPS.some((b) => b.id === plan.basemap)) {
      e.setBasemap(plan.basemap);
      setBasemap(plan.basemap);
    }
    const used = plan.layers.map((l) => ({ ...l, def: layerById(l.id) })).filter((l) => l.def);
    // add the most important last, so it sits on top
    [...used].reverse().forEach((l) => e.add(l.def!));
    // the place: our own Malawi place list first, then OpenStreetMap
    let placeNote = '';
    let found: Place | null = null;
    if (plan.place) {
      const local = await localPlaces(plan.place, 3);
      found = local.find((p) => p.name.toLowerCase() === plan.place!.toLowerCase()) || local[0] || null;
      if (!found) {
        try {
          found = (await searchPlaces(plan.place, true))[0] || null;
        } catch {
          found = null;
        }
      }
      if (!found) placeNote = `“${plan.place}” was not found in Malawi, so the map shows the whole country.`;
    }
    if (found) {
      if (found.bbox) e.zoomToLonLatExtent(found.bbox, 13);
      else e.zoomToPoint(found.lon, found.lat, 12);
    } else e.zoomToMalawi();
    setMapTitle(plan.title);
    const undo = () => {
      restoreSnapshot(e, before);
      setRightOpen(false);
      notify('The map is back as it was.');
    };
    openRight({
      kind: 'result',
      r: {
        title: plan.title,
        body: (
          <div className="space-y-3 text-[13px]">
            <p className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11.5px] font-semibold ${by === 'ai' ? 'bg-[#E6F4FB] text-accent-ink' : 'bg-[#F1F5F9] text-[#475569]'}`}>
              <Sparkles className="w-3.5 h-3.5" /> {by === 'ai' ? 'Made with AI from EstemGIS layers' : 'Matched from your words (no AI)'}
            </p>
            {note && <Msg tone="info">{note}</Msg>}
            {detail && (
              <details className="text-[11.5px] text-[#5A6B85]">
                <summary className="cursor-pointer font-semibold">Technical detail (shown to admins)</summary>
                <p className="mt-1 break-words font-mono">{detail}</p>
              </details>
            )}
            {plan.explanation && <p className="leading-relaxed">{plan.explanation}</p>}
            {found && <p className="text-[12.5px] text-[#5A6B85]">Area: <b className="text-[#071C41]">{found.name}</b> ({found.kind})</p>}
            {found && (found.kind === 'District' || found.kind === 'Traditional Authority') && (
              <button type="button" className={btn} onClick={() => focusPlace(e, found!.kind, found!.name)}><FocusIcon className="w-3.5 h-3.5" /> Focus on {found.name} (whiten the rest)</button>
            )}
            {placeNote && <Msg tone="info">{placeNote}</Msg>}
            {used.length > 0 && (
              <div>
                <p className="font-bold text-[#071C41] mb-1">Layers on this map</p>
                <ul className="space-y-1.5">
                  {used.map((l) => (
                    <li key={l.id} className="border border-[#E3EBF5] bg-white px-2.5 py-1.5">
                      <span className="block font-semibold text-[#071C41]">{l.def!.title}</span>
                      {l.why && <span className="block text-[12px] text-[#33415C]">{l.why}</span>}
                      <span className="block text-[11px] text-[#7A8AA3]">{l.def!.nature} · {l.def!.attribution}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {plan.unavailable.length > 0 && (
              <div className="border border-amber-300 bg-amber-50 px-3 py-2">
                <p className="font-bold text-amber-900 text-[12.5px]">Not available in EstemGIS</p>
                <ul className="list-disc pl-4 text-[12.5px] text-amber-900">{plan.unavailable.map((u) => <li key={u}>{u}</li>)}</ul>
              </div>
            )}
            <button type="button" className={btn} onClick={undo}><Undo2 className="w-3.5 h-3.5" /> Undo: put the map back</button>
          </div>
        ),
        note: 'Check each layer’s details (i) in Layers for its source, date, licence and limitations. AI can make mistakes; the layers themselves are unchanged.',
      },
    });
  };

  const applyStart = (e: MapEngine) => {
    const qs = new URLSearchParams(location.search);
    const fromHash = decodeState(location.hash);
    if (fromHash?.l || fromHash?.c) applyState(e, fromHash);
    else if (!(qs.get('preset') && applyPreset(e, qs.get('preset')!))) {
      applyPreset(e, 'malawi');
      // the basemap chosen in EstemGIS settings
      const pref = readGisPrefs().basemap;
      if (BASEMAPS.some((b) => b.id === pref)) {
        e.setBasemap(pref);
        setBasemap(pref);
      }
    }
    // a MASDAP or other WMS layer opened from the Data page
    const wms = qs.get('wms');
    const lyr = qs.get('layers');
    if (wms && lyr && /^https:\/\//.test(wms)) e.add(wmsDef(wms, { name: lyr, title: qs.get('title') || lyr, abstract: '' }));
    const gj = qs.get('geojson');
    if (gj && /^https:\/\//.test(gj)) {
      const title = qs.get('title') || 'GeoJSON layer';
      e.add({
        id: `geojson:${gj}`, title, category: 'Places', source: 'hdx', description: `GeoJSON opened from ${new URL(gj).hostname}.`, nature: 'Published dataset',
        period: 'Not stated', licence: 'See the dataset page', attribution: new URL(gj).hostname, limitations: 'Opened from a link; EstemGIS has not checked this data.', dynamic: true,
        spec: { kind: 'geojson', url: gj, style: { stroke: '#7C3AED', width: 2, fill: 'rgba(124,58,237,0.15)', point: { radius: 5, fill: '#7C3AED' } } },
      });
    }
    if (qs.get('tab') === 'catalogue' || qs.get('q')) setLeft('catalogue');
    else if (['analysis', 'tools', 'ai', 'layers', 'add'].includes(qs.get('tab') || '')) setLeft(qs.get('tab') as LeftTab);
    else if (qs.get('tab') === 'mydata') setLeft('add');
    const dataId = qs.get('data');
    if (dataId && /^[0-9a-f-]{36}$/i.test(dataId)) {
      openShared(e, dataId).then((d) => {
        if (!d) return notify('This shared layer is private, hidden or no longer exists.', 'error');
        setMapTitle(d.name);
        window.setTimeout(() => e.zoomToLayer(`shared:${d.id}`), 300);
        setRight({
          kind: 'result',
          r: {
            title: d.name,
            body: (
              <div className="space-y-2 text-[13px]">
                <p><span className="inline-block px-1.5 py-0.5 text-[11px] font-semibold bg-[#FEF3C7] text-[#92400E]">Community data</span></p>
                <p>Shared by <b>{d.org_name || 'an EstemGIS user'}</b> · {d.feature_count} features.</p>
                {d.description && <p className="leading-relaxed">{d.description}</p>}
                <p className="text-[12px] text-[#5A6B85]">Click any feature for its details.</p>
              </div>
            ),
            note: 'Added by its owner and not checked by EstemGIS.',
          },
        });
        setRightOpen(true);
      });
    }
    window.setTimeout(() => {
      restoring.current = false;
      history.replaceState(null, '', `${location.pathname}${location.search}#${encodeState(stateOf(e))}`);
    }, 1200);
  };

  // ---------- place search ----------
  const [q, setQ] = useState('');
  const [places, setPlaces] = useState<Place[]>([]);
  const [osmBusy, setOsmBusy] = useState(false);
  const [osmErr, setOsmErr] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  /** the search box is an icon in the top bar until it is opened */
  const [searchUi, setSearchUi] = useState(false);
  useEffect(() => {
    let live = true;
    setOsmErr('');
    localPlaces(q).then((p) => live && setPlaces(p));
    return () => {
      live = false;
    };
  }, [q]);
  const searchOsm = async () => {
    if (q.trim().length < 3) return;
    setOsmBusy(true);
    setOsmErr('');
    try {
      const local = await localPlaces(q);
      const osm = await searchPlaces(q.trim(), true);
      setPlaces([...local, ...osm.filter((o) => !local.some((l) => l.name === o.name))]);
      if (!osm.length && !local.length) setOsmErr('No places found in Malawi.');
    } catch (e) {
      setOsmErr(`OpenStreetMap search is not available right now (${netError(e)}).`);
    } finally {
      setOsmBusy(false);
    }
  };
  const goPlace = (p: Place) => {
    if (!engine) return;
    setSuggest(p.kind === 'District' || p.kind === 'Traditional Authority' ? p : null);
    if (p.bbox) engine.zoomToLonLatExtent(p.bbox, 14);
    else engine.zoomToPoint(p.lon, p.lat, 13);
    setSearchOpen(false);
    setQ(p.name);
  };

  // ---------- save / share / export ----------
  const [saved, setSaved] = useState<SavedMap[]>(readLocal);
  const [saveTitle, setSaveTitle] = useState('');
  const [saveBusy, setSaveBusy] = useState(false);
  const loadCloud = useCallback(async () => {
    if (!supabase || !account.signedIn) return;
    const { data, error } = await supabase.from('gis_maps').select('id,title,state,updated_at').order('updated_at', { ascending: false }).limit(30);
    if (error || !data) return;
    setSaved((prev) => [...data.map((d) => ({ id: d.id as string, title: d.title as string, state: d.state as ViewState, saved: d.updated_at as string, cloud: true })), ...prev.filter((p) => !p.cloud)]);
  }, [account.signedIn]);
  useEffect(() => {
    if (menu === 'save') loadCloud();
  }, [menu, loadCloud]);

  const save = async () => {
    if (!engine) return;
    const title = saveTitle.trim() || `Map ${new Date().toLocaleString()}`;
    const state: ViewState = { ...stateOf(engine), u: engine.drawnLayers() };
    if (JSON.stringify(state).length > 240_000) {
      notify('Your drawn layers are too large to save with the map. Download them as GeoJSON from each layer’s properties.', 'error');
      return;
    }
    setSaveBusy(true);
    if (supabase && account.signedIn) {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from('gis_maps').insert({ owner: u.user?.id, title, state });
      if (error) notify(`Could not save to your account (${error.message}). Saved on this device instead.`, 'error');
      else {
        notify('Saved to your account', 'ok');
        setSaveTitle('');
        setSaveBusy(false);
        loadCloud();
        return;
      }
    }
    const local: SavedMap = { id: `local-${Date.now()}`, title, state, saved: new Date().toISOString() };
    const next = [local, ...readLocal()];
    writeLocal(next);
    setSaved((prev) => [local, ...prev]);
    setSaveTitle('');
    setSaveBusy(false);
    if (!account.signedIn) notify('Saved on this device. Sign in to keep maps across devices.', 'ok');
  };
  const removeSaved = async (m: SavedMap) => {
    if (m.cloud && supabase) await supabase.from('gis_maps').delete().eq('id', m.id);
    else writeLocal(readLocal().filter((x) => x.id !== m.id));
    setSaved((prev) => prev.filter((x) => x.id !== m.id));
  };

  const share = async () => {
    if (!engine) return;
    const url = `${location.origin}${location.pathname}#${encodeState(stateOf(engine))}`;
    const custom = engine.states().some((s) => !layerById(s.def.id));
    try {
      await navigator.clipboard.writeText(url);
      notify(custom ? 'Link copied. Your own files and services are not included in links.' : 'Link to this map copied', 'ok');
    } catch {
      window.prompt('Copy this link', url);
    }
  };

  const exportPng = () => {
    if (!engine) return;
    setMenu('');
    engine.map.once('rendercomplete', () => {
      const url = engine.exportPng();
      if (!url) {
        notify('A layer on the map does not allow image export (its server blocks it). Hide MASDAP or other outside layers and try again, or use Print.', 'error');
        return;
      }
      const a = document.createElement('a');
      a.href = url;
      a.download = `estemgis-map-${new Date().toISOString().slice(0, 10)}.png`;
      a.click();
    });
    engine.map.renderSync();
  };

  // ---------- keyboard ----------
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setMenu('');
        setSearchOpen(false);
        setSearchUi(false);
        engine?.setTool('select');
      }
      // H for the hand, V for select, when not typing
      const typing = ev.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName);
      if (!typing && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
        if (ev.key === 'h' || ev.key === 'H') engine?.setTool('pan');
        if (ev.key === 'v' || ev.key === 'V') engine?.setTool('select');
        if (ev.key === '/') { ev.preventDefault(); setSearchUi(true); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [engine]);

  const coordText = (() => {
    if (!pointer) return 'Move over the map';
    const [lon, lat] = pointer;
    if (coordFmt === 'dms') return `${toDms(lat, 'N', 'S')} ${toDms(lon, 'E', 'W')}`;
    if (coordFmt === 'utm') {
      const u = toUtm36S(lon, lat);
      return `UTM 36S ${Math.round(u.e)} E ${Math.round(u.n)} N`;
    }
    return `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
  })();

  const locate = () => {
    if (!navigator.geolocation) return notify('Your browser cannot share its location.', 'error');
    navigator.geolocation.getCurrentPosition(
      (p) => engine?.zoomToPoint(p.coords.longitude, p.coords.latitude, 15),
      () => notify('Location was not shared.', 'error'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };
  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => undefined);
    else document.documentElement.requestFullscreen?.().catch(() => notify('Full screen is not available here.', 'error'));
  };

  const TABS: [LeftTab, string, React.ElementType][] = [
    ['ai', 'AI map', Sparkles],
    ['layers', 'Layers', Layers],
    ['catalogue', 'Catalogue', Library],
    ['add', 'My data', Database],
    ['analysis', 'Analysis', ChartNetwork],
    ['tools', 'Tools', Wrench],
  ];

  return (
    <div className="h-[100dvh] relative bg-[#DCE5EF] text-[#0B1220] overflow-hidden gis-explorer">
      <a href="#map" className="sr-only focus:not-sr-only focus:absolute focus:z-[60] focus:bg-white focus:px-3 focus:py-2">Skip to the map</a>
      {/* ---------- top bar: a square bar along the top, icons only (names in tooltips) ---------- */}
      <header className="absolute top-0 left-0 right-0 h-12 z-30 flex items-center gap-0.5 px-1.5 sm:px-2 bg-[#071C41] text-white border-b border-white/10 rounded-none print:hidden">
        <a href="/estemgis/" className="flex items-center pl-1 pr-2 shrink-0" aria-label="EstemGIS home">
          <DivisionLogo division="gis" on="dark" className={`h-5 sm:h-6 w-auto ${searchUi ? 'hidden md:block' : ''}`} />
        </a>
        <TopBtn label={leftOpen ? 'Hide side panel' : 'Show side panel'} onClick={() => setLeftOpen(!leftOpen)} expanded={leftOpen} className="hidden sm:flex">
          {leftOpen ? <PanelLeftClose className="w-[18px] h-[18px]" /> : <PanelLeftOpen className="w-[18px] h-[18px]" />}
        </TopBtn>
        <Sep className="hidden sm:block" />
        {searchUi ? (
          <div className="relative flex-1 min-w-0 max-w-[460px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-white/70" aria-hidden="true" />
            <input
              autoFocus
              value={q}
              onChange={(e) => { setQ(e.target.value); setSearchOpen(true); }}
              onFocus={() => setSearchOpen(true)}
              onBlur={() => window.setTimeout(() => { if (!q) setSearchUi(false); }, 200)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); searchOsm(); } }}
              className="w-full h-9 rounded-xl bg-white/15 text-white placeholder:text-white/60 pl-9 pr-9 text-[14px] border border-white/20 focus:outline-none focus:bg-white/25 focus:border-white/50"
              placeholder="Districts, TAs, towns, places"
              aria-label="Search for a place in Malawi"
              role="combobox"
              aria-expanded={searchOpen && (places.length > 0 || !!osmErr)}
              aria-controls="place-results"
            />
            {osmBusy
              ? <Loader2 className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-white/80 animate-spin" aria-label="Searching" />
              : <button type="button" className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-white/80 hover:bg-white/15" aria-label="Close search" onClick={() => { setQ(''); setSearchOpen(false); setSearchUi(false); }}><X className="w-4 h-4" /></button>}
          {searchOpen && q.length >= 2 && (
            <div id="place-results" className="absolute left-0 right-0 top-full mt-2 bg-white text-[#0B1220] border border-[#D6E4F3] shadow-xl max-h-80 overflow-auto z-40 rounded-xl">
              <ul role="listbox" aria-label="Places">
                {places.map((p, i) => (
                  <li key={`${p.source}-${p.name}-${i}`} role="option" aria-selected="false">
                    <button type="button" onClick={() => goPlace(p)} className="w-full text-left px-3 py-2 hover:bg-[#F2F6FB] flex items-start gap-2">
                      <MapPin className="w-4 h-4 mt-0.5 text-accent-ink shrink-0" aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block text-[13.5px] font-semibold">{p.name}</span>
                        <span className="block text-[11.5px] text-[#5A6B85] truncate">{p.kind} · {p.source === 'OpenStreetMap' ? p.detail : p.detail}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="px-3 py-2 border-t border-[#E3EBF5] text-[12px] text-[#5A6B85] flex items-center justify-between gap-2">
                <span>{osmErr || 'Press Enter to also search OpenStreetMap.'}</span>
                <button type="button" className="p-1" aria-label="Close results" onClick={() => setSearchOpen(false)}><X className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          )}
          </div>
        ) : (
          <TopBtn label="Search places (/)" onClick={() => setSearchUi(true)} id="search-btn"><Search className="w-[18px] h-[18px]" /></TopBtn>
        )}
        <TopBtn label="Make a map with AI" onClick={() => { setLeft('ai'); setLeftOpen(true); }} accent className="hidden sm:flex"><Sparkles className="w-[18px] h-[18px]" /></TopBtn>
        <div className="relative">
          <TopBtn label="Basemap" id="basemap" data-value={basemap} onClick={() => setMenu(menu === 'basemap' ? '' : 'basemap')} expanded={menu === 'basemap'} popup="menu"><MapIcon className="w-[18px] h-[18px]" /></TopBtn>
          {menu === 'basemap' && (
            <div role="menu" aria-label="Basemap" className="absolute left-0 top-full mt-2 w-60 bg-white text-[#0B1220] border border-[#D6E4F3] shadow-xl p-1 z-40">
              {BASEMAPS.map((b) => (
                <button key={b.id} type="button" role="menuitemradio" data-id={b.id} aria-checked={basemap === b.id} onClick={() => { setBasemap(b.id); engine?.setBasemap(b.id); setMenu(''); }}
                  className={`w-full flex items-center gap-2 px-2.5 py-2 text-left text-[13px] rounded-lg ${basemap === b.id ? 'bg-accent-soft font-semibold' : 'hover:bg-[#F2F6FB]'}`}>
                  <span className={`w-3.5 h-3.5 rounded-full border-2 shrink-0 ${basemap === b.id ? 'border-[var(--accent-ink)] bg-[var(--accent-ink)]' : 'border-[#B8C9DD]'}`} aria-hidden="true" />
                  <span className="min-w-0"><span className="block truncate">{b.label}</span>{b.note && <span className="block text-[11px] text-[#5A6B85] font-normal">{b.note}</span>}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <Sep className="hidden lg:block" />
        <div className="hidden lg:flex items-center gap-0.5" role="radiogroup" aria-label="Map tool">
          <TopBtn label="Hand tool: move the map" radio checked={tool === 'pan'} onClick={() => engine?.setTool('pan')}><Hand className="w-[18px] h-[18px]" /></TopBtn>
          <TopBtn label="Select tool: click for details" radio checked={tool === 'select'} onClick={() => engine?.setTool('select')}><MousePointer2 className="w-[18px] h-[18px]" /></TopBtn>
          <TopBtn label="Measure a distance" radio checked={tool === 'line'} onClick={() => { engine?.setTool('line'); notify('Click to add points; double-click to finish. The distance is shown on the line.'); }}><Ruler className="w-[18px] h-[18px]" /></TopBtn>
          <TopBtn label="Measure an area" radio checked={tool === 'polygon'} onClick={() => { engine?.setTool('polygon'); notify('Click around the area; double-click to finish. The area is shown inside.'); }}><Pentagon className="w-[18px] h-[18px]" /></TopBtn>
          <TopBtn label="Drop a point" radio checked={tool === 'point'} onClick={() => { engine?.setTool('point'); notify('Click the map to drop a point and see its coordinates.'); }}><MapPinPlus className="w-[18px] h-[18px]" /></TopBtn>
        </div>
        <Sep className="hidden md:block" />
        <div className="hidden md:flex items-center gap-0.5">
          <TopBtn label="All of Malawi" onClick={() => engine?.zoomToMalawi()}><Home className="w-[18px] h-[18px]" /></TopBtn>
          <TopBtn label="My location" onClick={locate}><LocateFixed className="w-[18px] h-[18px]" /></TopBtn>
          <TopBtn label="Clear drawings and results" onClick={() => { engine?.sketch.clear(); engine?.results.clear(); engine?.setTool('select'); notify('Drawings and results cleared.'); }}><Eraser className="w-[18px] h-[18px]" /></TopBtn>
          <TopBtn label={fullscreen ? 'Leave full screen' : 'Full screen'} onClick={toggleFullscreen}>{fullscreen ? <Minimize className="w-[18px] h-[18px]" /> : <Maximize className="w-[18px] h-[18px]" />}</TopBtn>
        </div>
        <div className="ml-auto flex items-center gap-0.5">
          <div className="relative">
            <TopBtn label="Save" onClick={() => setMenu(menu === 'save' ? '' : 'save')} expanded={menu === 'save'} popup="dialog"><Save className="w-[18px] h-[18px]" /></TopBtn>
            {menu === 'save' && (
              <div role="dialog" aria-label="Saved maps" className="absolute right-0 top-full mt-2 w-80 max-w-[90vw] bg-white text-[#0B1220] border border-[#D6E4F3] shadow-xl p-3 space-y-2 z-40">
                <div className="text-[13px] font-bold">Save this map</div>
                <div className="flex gap-2">
                  <input value={saveTitle} onChange={(e) => setSaveTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} className={input} placeholder="Name, e.g. Chikwawa health access" aria-label="Map name" />
                  <button type="button" className={btnPrimary} onClick={save} disabled={saveBusy}>Save</button>
                </div>
                <p className="text-[11.5px] text-[#5A6B85]">{account.signedIn ? 'Saved to My EstemGIS (your estemsol account).' : 'Saved on this device. Sign in to keep maps across devices.'} Saves the view, basemap, EstemGIS layers and your drawn layers. Files you added are not saved.</p>
                {saved.length > 0 && (
                  <ul className="border-t border-[#E3EBF5] pt-2 max-h-56 overflow-auto divide-y divide-[#EEF3F9]">
                    {saved.map((m) => (
                      <li key={m.id} className="flex items-center gap-2 py-1.5">
                        <button type="button" className="flex-1 text-left min-w-0" onClick={() => { if (engine) applyState(engine, m.state); setMenu(''); }}>
                          <span className="block text-[13px] font-semibold truncate">{m.title}</span>
                          <span className="block text-[11px] text-[#5A6B85]">{m.cloud ? 'Account' : 'This device'} · {new Date(m.saved).toLocaleDateString()}</span>
                        </button>
                        <button type="button" className="p-1 text-[#5A6B85] hover:text-[#B42318]" aria-label={`Delete ${m.title}`} onClick={() => removeSaved(m)}><X className="w-3.5 h-3.5" /></button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
          <TopBtn label="Share" onClick={share} className="hidden sm:flex"><Share2 className="w-[18px] h-[18px]" /></TopBtn>
          <TopBtn label="Snip an area" onClick={() => setExportOpen('snip')} className="hidden md:flex"><Crop className="w-[18px] h-[18px]" /></TopBtn>
          <TopBtn label="Print" onClick={() => window.print()} className="hidden xl:flex"><Printer className="w-[18px] h-[18px]" /></TopBtn>
          <div className="relative">
            <TopBtn label="Export" onClick={() => setMenu(menu === 'export' ? '' : 'export')} expanded={menu === 'export'} popup="menu"><Download className="w-[18px] h-[18px]" /></TopBtn>
            {menu === 'export' && (
              <div role="menu" className="absolute right-0 top-full mt-2 w-64 bg-white text-[#0B1220] border border-[#D6E4F3] shadow-xl py-1 z-40">
                <button role="menuitem" type="button" className="w-full text-left px-3 py-2 text-[13px] hover:bg-[#F2F6FB] flex items-start gap-2" onClick={() => { setMenu(''); setExportOpen('snip'); }}>
                  <Crop className="w-4 h-4 mt-0.5" />
                  <span><span className="block font-semibold">Snip an area…</span><span className="block text-[11.5px] text-[#5A6B85]">Drag a box over the map, like a screenshot, then export it</span></span>
                </button>
                <button role="menuitem" type="button" className="w-full text-left px-3 py-2 text-[13px] hover:bg-[#F2F6FB] flex items-start gap-2" onClick={() => { setMenu(''); setExportOpen('layout'); }}>
                  <FileImage className="w-4 h-4 mt-0.5" />
                  <span><span className="block font-semibold">Map layout…</span><span className="block text-[11.5px] text-[#5A6B85]">Title, legend, north arrow, scale, grid. PDF, PNG or JPEG</span></span>
                </button>
                <button role="menuitem" type="button" className="w-full text-left px-3 py-2 text-[13px] hover:bg-[#F2F6FB] flex items-center gap-2" onClick={exportPng}><ImageIcon className="w-4 h-4" /> Map picture only (PNG)</button>
                <button role="menuitem" type="button" className="w-full text-left px-3 py-2 text-[13px] hover:bg-[#F2F6FB] flex items-center gap-2" onClick={() => { setMenu(''); window.print(); }}><Printer className="w-4 h-4" /> Print or save as PDF</button>
                <button
                  role="menuitem"
                  type="button"
                  className="w-full text-left px-3 py-2 text-[13px] hover:bg-[#F2F6FB] flex items-center gap-2 disabled:opacity-40"
                  disabled={!engine || engine.sketch.getFeatures().length + engine.results.getFeatures().length === 0}
                  onClick={() => { if (!engine) return; setMenu(''); downloadText('estemgis-drawings-and-results.geojson', FMT.writeFeatures([...engine.sketch.getFeatures(), ...engine.results.getFeatures()], { decimals: 6 }), 'application/geo+json'); }}
                >
                  <FileJson className="w-4 h-4" /> Drawings and results (GeoJSON)
                </button>
                <p className="px-3 py-1.5 text-[11px] text-[#5A6B85] border-t border-[#E3EBF5]">Exports keep the source credits shown on the map.</p>
              </div>
            )}
          </div>
          <TopBtn label="Help and shortcuts" onClick={() => openRight({ kind: 'welcome' })} className="hidden md:flex"><CircleHelp className="w-[18px] h-[18px]" /></TopBtn>
          <Sep className="hidden sm:block" />
          <AccountMenu account={account} dark next="/estemgis/explore/" />
          <TopBtn label={rightOpen ? 'Hide details panel' : 'Show details panel'} onClick={() => setRightOpen(!rightOpen)} expanded={rightOpen}>
            {rightOpen ? <PanelRightClose className="w-[18px] h-[18px]" /> : <PanelRightOpen className="w-[18px] h-[18px]" />}
          </TopBtn>
        </div>
      </header>

      <div className="absolute inset-0">
        {/* ---------- tools down the left: icons only ---------- */}
        <nav
          role="tablist"
          aria-label="Side panel"
          aria-orientation="vertical"
          className="absolute left-2 top-[56px] sm:top-[calc(50%+24px)] sm:-translate-y-1/2 flex flex-col gap-1 p-1.5 rounded-2xl gis-panel-dark z-30 print:hidden"
          onKeyDown={(e) => {
            if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
            e.preventDefault();
            const i = TABS.findIndex(([t]) => t === left);
            const next = TABS[(i + (e.key === 'ArrowDown' ? 1 : TABS.length - 1)) % TABS.length][0];
            setLeft(next);
            setLeftOpen(true);
            document.getElementById(`tabbtn-${next}`)?.focus();
          }}
        >
          {TABS.map(([t, l, Icon]) => {
            const on = left === t && leftOpen;
            return (
              <button
                key={t}
                role="tab"
                type="button"
                aria-selected={left === t}
                aria-controls={`tab-${t}`}
                id={`tabbtn-${t}`}
                tabIndex={left === t ? 0 : -1}
                data-tip={l}
                onClick={() => {
                  setLeft(t);
                  setLeftOpen(true);
                }}
                className={`gis-tip relative w-10 h-10 flex items-center justify-center rounded-xl transition-colors ${on ? 'bg-accent text-on-accent shadow-md' : 'text-white/80 hover:text-white hover:bg-white/15'}`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span className="sr-only">{l}</span>
              </button>
            );
          })}
        </nav>
        {/* ---------- left sidebar ---------- */}
        <aside className={`${leftOpen ? 'flex' : 'hidden'} flex-col w-[300px] max-w-[calc(100vw-76px)] absolute left-[64px] top-[56px] bottom-2 z-20 rounded-2xl gis-panel overflow-hidden print:hidden`} aria-label="Layers and tools">
          <button type="button" onClick={() => setLeftOpen(false)} className="absolute top-2 right-2 z-10 p-1.5 rounded-lg text-[#5A6B85] hover:text-[#071C41] hover:bg-white/70" aria-label="Close side panel"><X className="w-4 h-4" /></button>
          <div className="flex-1 overflow-y-auto" role="tabpanel" id={`tab-${left}`} aria-labelledby={`tabbtn-${left}`}>
            {engine && left === 'layers' && (
              <>
                <section className="p-4 border-b border-[#E3EBF5]">
                  <label htmlFor="preset" className="block text-[13px] font-bold text-[#071C41] mb-1.5">Ready-made maps</label>
                  <select id="preset" defaultValue="" onChange={(e) => { if (e.target.value) { applyPreset(engine, e.target.value); const p = PRESETS.find((x) => x.id === e.target.value); if (p) openRight({ kind: 'result', r: { title: p.title, body: <p className="text-[13.5px] leading-relaxed">{p.summary}</p>, note: 'Open each layer’s details (i) to see its source, date, licence and limitations.' } }); } }} className={input}>
                    <option value="" disabled>Choose a theme…</option>
                    {PRESETS.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                  </select>
                </section>
                <LayersPanel engine={engine} states={states} editing={editing} onProps={(id) => openRight({ kind: 'props', id })} onAddData={() => setLeft('add')} />
              </>
            )}
            {engine && left === 'ai' && <AiMapPanel signedIn={account.signedIn} onPlan={applyPlan} findPlace={(t) => findPlaceIn(t, localPlaces)} />}
            {engine && left === 'catalogue' && <CataloguePanel engine={engine} onDataset={(d) => openRight({ kind: 'dataset', d })} initialQuery={catalogueQuery.current} />}
            {engine && left === 'add' && (
              <>
                <MyDataPanel engine={engine} signedIn={account.signedIn} my={my} openLayer={(id) => openRight({ kind: 'props', id })} notify={notify} />
                <h3 className="px-4 pt-4 text-[13px] font-bold text-[#071C41]">Add a file or web service <span className="font-normal text-[#5A6B85]">(this visit only)</span></h3>
                <AddDataPanel engine={engine} notify={notify} />
              </>
            )}
            {engine && left === 'analysis' && <AnalysisPanel engine={engine} selected={selected} version={version + states.length} show={(r) => openRight({ kind: 'result', r })} />}
            {engine && left === 'tools' && <ToolsPanel engine={engine} selected={selected} version={version + states.length} show={(r) => openRight({ kind: 'result', r })} />}
          </div>
        </aside>

        {/* ---------- map ---------- */}
        <main className={`absolute inset-x-0 bottom-0 top-12 ${rightOpen ? 'gis-right-open' : ''} ${leftOpen ? 'gis-left-open' : ''}`}>
          <div id="map" ref={mapEl} className="absolute inset-0 gis-map" tabIndex={0} aria-label="Map of Malawi. Use arrow keys to pan and plus or minus to zoom." />
          {(focus || suggest) && (
            <div className="absolute top-2 left-1/2 -translate-x-1/2 z-20 max-w-[calc(100%-140px)] rounded-full gis-panel flex flex-wrap items-center gap-x-2 gap-y-1 px-3.5 py-1.5 text-[12.5px] print:hidden" role="region" aria-label="Focus area">
              <FocusIcon className="w-4 h-4 text-accent-ink shrink-0" aria-hidden="true" />
              {focus ? (
                <>
                  <span className="font-semibold text-[#071C41] truncate max-w-[180px]" title={focus.name}>Focus: {focus.name}</span>
                  <span className="text-[#5A6B85]">Outside:</span>
                  <div className="flex border border-[#D6E4F3] rounded-full overflow-hidden bg-white/60" role="radiogroup" aria-label="How strongly the outside is whitened">
                    {FOCUS_STRENGTHS.map(([v, l]) => (
                      <button key={l} type="button" role="radio" aria-checked={Math.abs(focus.strength - v) < 0.01} onClick={() => engine?.setFocusStrength(v)} className={`px-2 py-0.5 font-semibold ${Math.abs(focus.strength - v) < 0.01 ? 'bg-[#071C41] text-white' : 'text-[#33415C] hover:bg-[#F2F6FB]'}`}>{l}</button>
                    ))}
                  </div>
                  <button type="button" onClick={() => engine?.setFocus(null)} className="font-semibold text-accent-ink hover:underline">Clear</button>
                </>
              ) : suggest ? (
                <>
                  <span className="text-[#071C41]"><b>{suggest.name}</b> <span className="text-[#5A6B85]">({suggest.kind})</span></span>
                  <button type="button" onClick={() => engine && focusPlace(engine, suggest.kind, suggest.name)} className="font-semibold text-accent-ink hover:underline">Focus on this area</button>
                  <button type="button" onClick={() => setSuggest(null)} className="p-0.5 text-[#5A6B85]" aria-label="Dismiss"><X className="w-3.5 h-3.5" /></button>
                </>
              ) : null}
            </div>
          )}
          {hover && (
            <div className="pointer-events-none absolute z-20 max-w-[260px] gis-panel-dark text-white px-2.5 py-1.5 rounded-lg print:hidden" style={{ left: hover.pixel[0] + 14, top: hover.pixel[1] + 14 }} role="status" aria-live="off">
              <span className="block text-[12.5px] font-semibold leading-tight truncate">{hover.name || 'Feature'}</span>
              <span className="block text-[11px] text-white/70 truncate">{hover.layerTitle} · click for details</span>
            </div>
          )}
          <div className={`lg:hidden absolute top-2 right-2 ${rightOpen ? 'md:right-[330px]' : ''} flex flex-col gap-1.5 z-10 print:hidden`}>
            <div className="flex flex-col p-1 gap-0.5 rounded-xl gis-panel" role="radiogroup" aria-label="Map tool">
              <button type="button" role="radio" aria-checked={tool === 'pan'} onClick={() => engine?.setTool('pan')} className={`gis-tip gis-tip-left w-8 h-8 flex items-center justify-center rounded-lg ${tool === 'pan' ? 'bg-[#071C41] text-white' : 'hover:bg-white/70'}`} data-tip="Hand: move the map (H)" aria-label="Move the map">
                <Hand className="w-4 h-4" />
              </button>
              <button type="button" role="radio" aria-checked={tool === 'select'} onClick={() => engine?.setTool('select')} className={`gis-tip gis-tip-left w-8 h-8 flex items-center justify-center rounded-lg ${tool === 'select' ? 'bg-[#071C41] text-white' : 'hover:bg-white/70'}`} data-tip="Select: click for details (V)" aria-label="Click for details">
                <MousePointer2 className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-col p-1 gap-0.5 rounded-xl gis-panel">
              <button type="button" onClick={() => engine?.zoomToMalawi()} className="gis-tip gis-tip-left w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/70" data-tip="All of Malawi" aria-label="All of Malawi"><Home className="w-4 h-4" /></button>
              <button
                type="button"
                onClick={locate}
                className="gis-tip gis-tip-left w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/70"
                data-tip="My location"
                aria-label="My location"
              >
                <LocateFixed className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className={`absolute bottom-2 left-1/2 -translate-x-1/2 z-10 rounded-full gis-panel px-3 py-1 hidden sm:flex items-center gap-2 text-[12px] whitespace-nowrap print:hidden`}>
            <MapPin className="w-3.5 h-3.5 text-accent-ink" aria-hidden="true" />
            <button type="button" onClick={() => setCoordFmt(coordFmt === 'dd' ? 'dms' : coordFmt === 'dms' ? 'utm' : 'dd')} className="font-mono text-[#0B1220] hover:underline" title="Change coordinate format" aria-label={`Pointer position ${coordText}. Change coordinate format`}>
              {coordText}
            </button>
            <span className="text-[#8A9AB3]" aria-hidden="true">·</span>
            <span className="text-[#33415C]">Zoom {zoom.toFixed(1)}</span>
          </div>
          <div className="hidden print:block absolute top-2 left-2 bg-white px-3 py-2 border border-[#0B1220]">
            <div className="font-display font-bold">EstemGIS: Malawi GIS Explorer</div>
            <div className="text-[11px]">{new Date().toLocaleString()} · estemsol.cc.cd/estemgis · Sources are credited on the map</div>
          </div>
        </main>

        {/* ---------- right sidebar ---------- */}
        <aside className={`${rightOpen ? 'flex' : 'hidden'} flex-col w-[320px] max-w-[calc(100vw-16px)] absolute right-2 top-[56px] bottom-2 z-20 rounded-2xl gis-panel overflow-hidden print:hidden`} aria-label="Details and results">
          <div className="flex items-center justify-between pl-4 pr-2 h-11 border-b border-[#D6E4F3]/70 shrink-0">
            <h2 className="text-[14px] font-bold text-[#071C41] truncate">
              {right.kind === 'identify' ? 'What is here' : right.kind === 'props' ? (states.find((s) => s.def.id === right.id)?.def.title || layerById(right.id)?.title || 'Layer') : right.kind === 'shape' ? 'Shape' : right.kind === 'dataset' ? 'Dataset' : right.kind === 'result' ? right.r.title : 'Details'}
            </h2>
            <button type="button" onClick={() => setRightOpen(false)} className="p-1.5 rounded-lg text-[#5A6B85] hover:text-[#071C41] hover:bg-white/70" aria-label="Close details"><X className="w-4 h-4" /></button>
          </div>
          <div className="flex-1 overflow-y-auto p-4" aria-live="polite">
            {right.kind === 'welcome' && <Welcome />}
            {right.kind === 'props' && engine && (
              <LayerProperties
                engine={engine}
                id={right.id}
                states={states}
                editing={editing}
                gibsDate={gibsDate}
                setGibsDate={(d) => { setGibsDateS(d); engine.setGibsDate(d); }}
                lowland={lowland}
                setLowland={(m) => { setLowlandS(m); engine.setLowland(m); }}
                onShape={(layerId, feature) => openRight({ kind: 'shape', layerId, feature, isNew: false })}
              />
            )}
            {right.kind === 'shape' && engine && (right.layerId.startsWith('mine:')
              ? <MyFeatureForm engine={engine} layerId={right.layerId} feature={right.feature} isNew={right.isNew} onDone={() => openRight({ kind: 'props', id: right.layerId })} />
              : <ShapeEditor engine={engine} layerId={right.layerId} feature={right.feature} isNew={right.isNew} onDone={() => openRight({ kind: 'props', id: right.layerId })} />)}
            {right.kind === 'dataset' && engine && (
              <>
                <h3 className="font-display font-bold text-[16px] leading-snug mb-2">{right.d.title}</h3>
                <DatasetDetails d={right.d} engine={engine} />
              </>
            )}
            {right.kind === 'result' && (
              <div className="space-y-3">
                {right.r.body}
                {right.r.csv && (
                  <button type="button" className={btn} onClick={() => downloadText(right.r.csv!.name, toCsv(right.r.csv!.rows), 'text/csv')}>
                    <Download className="w-3.5 h-3.5" /> Download CSV
                  </button>
                )}
                {right.r.note && <Msg tone="info">{right.r.note}</Msg>}
              </div>
            )}
            {right.kind === 'identify' && <Identify r={right} engine={engine} onFocus={focusFeature} />}
          </div>
        </aside>
      </div>
      {exportOpen && engine && <ExportDialog engine={engine} author={account.name || ''} defaultTitle={mapTitle} snipFirst={exportOpen === 'snip'} onClose={() => setExportOpen(false)} />}
      {toast && (
        <div role="status" className={`fixed bottom-12 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl text-[13px] font-semibold shadow-xl max-w-[92vw] backdrop-blur-md ${toast.tone === 'ok' ? 'bg-[#071C41]/90 text-white' : 'bg-[#B42318]/95 text-white'}`}>
          {toast.m}
        </div>
      )}
    </div>
  );
};

/** an icon button for the top bar: the name is the tooltip and the accessible label */
const TopBtn: React.FC<{
  label: string; onClick: () => void; children: React.ReactNode; expanded?: boolean; popup?: 'menu' | 'dialog'; accent?: boolean; className?: string; id?: string; 'data-value'?: string;
  radio?: boolean; checked?: boolean;
}> = ({ label, onClick, children, expanded, popup, accent, className = '', id, radio, checked, ...rest }) => (
  <button
    type="button"
    id={id}
    onClick={onClick}
    aria-label={label}
    aria-expanded={radio ? undefined : expanded}
    aria-haspopup={popup}
    role={radio ? 'radio' : undefined}
    aria-checked={radio ? !!checked : undefined}
    data-tip={label}
    data-value={rest['data-value']}
    className={`gis-tip gis-tip-down w-8 h-8 shrink-0 ${className.includes('hidden') ? '' : 'flex'} items-center justify-center rounded-none transition-colors ${accent ? 'bg-accent text-on-accent hover:bg-accent-strong' : checked || expanded ? 'bg-white/20 text-white' : 'text-white/85 hover:text-white hover:bg-white/10'} ${className}`}
  >
    {children}
    <span className="sr-only">{label}</span>
  </button>
);
const Sep: React.FC<{ className?: string }> = ({ className = '' }) => <span className={`w-px h-5 bg-white/15 mx-1 ${className}`} aria-hidden="true" />;

const Welcome: React.FC = () => (
  <div className="space-y-3 text-[13px] leading-snug">
    <p className="font-display font-bold text-[17px] text-[#071C41]">Explore Malawi</p>
    <ul className="space-y-2">
      {([
        [MousePointer2, 'Click the map', 'what is there, height and coordinates'],
        [Layers, 'Layers', 'boundaries, land cover, water, imagery'],
        [Library, 'Catalogue', 'MASDAP and HDX datasets'],
        [Database, 'My data', 'your own layers and project maps'],
        [ChartNetwork, 'Analysis', 'buffers, overlays, statistics'],
        [Wrench, 'Tools', 'measure, profile, count per district'],
      ] as [React.ElementType, string, string][]).map(([Icon, t, sub]) => (
        <li key={t} className="flex items-start gap-2.5">
          <span className="w-8 h-8 shrink-0 rounded-lg bg-accent-soft flex items-center justify-center"><Icon className="w-4 h-4 text-accent-ink" aria-hidden="true" /></span>
          <span><b className="block text-[#071C41]">{t}</b><span className="text-[12px] text-[#5A6B85]">{sub}</span></span>
        </li>
      ))}
    </ul>
    <p className="flex items-start gap-1.5 text-[11.5px] text-[#5A6B85]"><Info className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" /> Every layer shows its source, date, licence and limits under (i).</p>
    <div>
      <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#071C41]"><Keyboard className="w-3.5 h-3.5" aria-hidden="true" /> Shortcuts</p>
      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12px]">
        {[['/', 'Search places'], ['H', 'Hand: move the map'], ['V', 'Select: click for details'], ['Esc', 'Stop drawing, close menus'], ['↑ ↓', 'Move between the side tabs']].map(([k, t]) => (
          <React.Fragment key={k}><dt><kbd className="inline-block min-w-[22px] text-center px-1.5 py-0.5 rounded border border-[#D6E4F3] bg-white font-mono text-[11px]">{k}</kbd></dt><dd className="text-[#33415C]">{t}</dd></React.Fragment>
        ))}
      </dl>
    </div>
  </div>
);

const Identify: React.FC<{ r: Extract<Right, { kind: 'identify' }>; engine: MapEngine | null; onFocus: (f: Feature<Geometry>, layerId?: string) => void }> = ({ r, engine, onFocus }) => {
  const [lon, lat] = r.lonlat;
  const u = toUtm36S(lon, lat);
  return (
    <div className="space-y-4">
      <dl className="bg-white border border-[#E3EBF5] px-3 py-1">
        <Field label="Latitude, longitude"><span className="font-mono">{lat.toFixed(6)}, {lon.toFixed(6)}</span></Field>
        <Field label="DMS"><span className="font-mono">{toDms(lat, 'N', 'S')} {toDms(lon, 'E', 'W')}</span></Field>
        <Field label="UTM 36S"><span className="font-mono">{Math.round(u.e)} E, {Math.round(u.n)} N</span></Field>
        <Field label="Elevation">{r.elevation === 'loading' ? 'Reading…' : r.elevation == null ? 'Not available' : <>about <strong>{Math.round(r.elevation)} m</strong> <span className="text-[11.5px] text-[#5A6B85]">(Terrain Tiles, SRTM-based, approximate)</span></>}</Field>
      </dl>
      {r.features.length === 0 && r.wms !== 'loading' && (!Array.isArray(r.wms) || r.wms.length === 0) && <p className="text-[13px] text-[#5A6B85]">No features from the visible layers at this spot.</p>}
      {r.features.map(({ layerId, layerTitle, feature }, i) => {
        const fieldLabel = (k: string) => mapInfo(layerId || '')?.dataset.fields.find((f) => f.key === k)?.label || prettyKey(k);
        const g = feature.getGeometry();
        const t = g?.getType();
        const a = attrs(feature);
        return (
          <section key={i} className="bg-white border border-[#E3EBF5]">
            <div className="px-3 py-2 border-b border-[#E3EBF5] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11.5px] text-[#5A6B85]">{layerTitle}</div>
                <div className="text-[14px] font-semibold truncate">{featureName(feature) || t || 'Feature'}</div>
              </div>
              <div className="flex gap-1 shrink-0">
                {engine && t?.includes('Polygon') && <button type="button" className={btn} onClick={() => onFocus(feature, layerId)} title="Whiten everything outside this area">Focus here</button>}
                {engine && <button type="button" className={btn} onClick={() => engine.zoomToFeature(feature)}>Zoom</button>}
              </div>
            </div>
            <dl className="px-3 py-1">
              {t?.includes('Polygon') && g && <Field label="Area (computed)">{fmtArea(getArea(g as Polygon) / 1e6)}</Field>}
              {t?.includes('LineString') && g && <Field label="Length (computed)">{fmtLength(getLength(g as LineString) / 1000)}</Field>}
              {a.slice(0, 40).map(([k, v]) => (
                <Field key={k} label={fieldLabel(k)}><FieldValue k={k} v={v} /></Field>
              ))}
              {a.length === 0 && <p className="py-1.5 text-[12.5px] text-[#5A6B85]">No attributes.</p>}
            </dl>
          </section>
        );
      })}
      {r.wms === 'loading' && <p className="text-[13px] text-[#5A6B85]">Asking map services about this spot…</p>}
      {Array.isArray(r.wms) &&
        r.wms.map((w, i) => (
          <section key={`w${i}`} className="bg-white border border-[#E3EBF5]">
            <div className="px-3 py-2 border-b border-[#E3EBF5] text-[13px] font-semibold">{w.layerTitle}</div>
            <div className="px-3 py-1">
              {w.error ? <p className="py-1.5 text-[12.5px] text-[#B42318]">The service did not answer: {w.error}</p> : w.properties.length === 0 ? <p className="py-1.5 text-[12.5px] text-[#5A6B85]">Nothing from this layer here.</p> : w.properties.map((p, j) => (
                <dl key={j} className="py-1 border-b border-[#EEF3F9] last:border-0">
                  {Object.entries(p).filter(([, v]) => v !== null && typeof v !== 'object').slice(0, 30).map(([k, v]) => <Field key={k} label={prettyKey(k)}><FieldValue k={k} v={v} /></Field>)}
                </dl>
              ))}
            </div>
          </section>
        ))}
    </div>
  );
};
