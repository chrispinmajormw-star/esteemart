import 'ol/ol.css';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarRange, ExternalLink, Globe, Layers as LayersIcon, Loader2, MapPin, RefreshCw, Search, Users } from 'lucide-react';
import OlMap from 'ol/Map';
import View from 'ol/View';
import TileLayer from 'ol/layer/Tile';
import XYZ from 'ol/source/XYZ';
import VectorLayer from 'ol/layer/Vector';
import VectorSource from 'ol/source/Vector';
import Feature from 'ol/Feature';
import type { Geometry } from 'ol/geom';
import GeoJSON from 'ol/format/GeoJSON';
import { fromLonLat, transformExtent } from 'ol/proj';
import { createEmpty, extend, isEmpty } from 'ol/extent';
import { defaults as defaultControls } from 'ol/control/defaults';
import { mountPage } from '../../site/mount';
import { supabase } from '../../lib/supabase';
import { GisLayout } from '../ui/GisLayout';
import { DivisionLogo } from '../../site/DivisionLogo';
import { STATUSES, NO_STATUS, pct, projectStats, projectStyle, statusColor, type ProjectInfo } from '../lib/projects';
import type { DataField } from '../explore/mydataStore';

// =====================================================================
// A project implementation map, for the organisation and the people it
// shares it with: its sites coloured by status, totals, a site list and
// the latest updates. Refreshes by itself while the team works.
// /estemgis/project/?id=<layer id>   (&embed=1 for other websites)
// =====================================================================

interface Site { id: string; geom: object; props: Record<string, unknown>; updated_at?: string }
interface Update { feature_id: string; site_name: string; status: string; progress: number | null; note: string; created_at: string; by_name?: string | null }
interface ProjectData {
  id: string; name: string; description: string; org_name: string; geom_type: 'Point' | 'LineString' | 'Polygon'; color: string; fields: DataField[];
  visibility: 'private' | 'link' | 'public'; kind: 'data' | 'project'; project: ProjectInfo; updated_at: string; feature_count: number; can_edit: boolean;
  features: Site[]; updates: Update[];
}

const qs = new URLSearchParams(location.search);
const ID = qs.get('id') || '';
const EMBED = qs.get('embed') === '1';
const REFRESH_MS = 60_000;
const FMT = new GeoJSON({ featureProjection: 'EPSG:3857', dataProjection: 'EPSG:4326' });
const MALAWI = transformExtent([32.67, -17.13, 35.92, -9.36], 'EPSG:4326', 'EPSG:3857');
const BASES = {
  streets: { label: 'Streets', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', att: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors', max: 19 },
  imagery: { label: 'Satellite', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', att: 'Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community', max: 19 },
};
const fmtDate = (s?: string) => (s ? new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const ago = (s: string, now: number) => {
  const m = Math.round((now - new Date(s).getTime()) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return fmtDate(s);
};
const num = (n: number) => n.toLocaleString('en-GB');

async function load(): Promise<ProjectData | null | 'setup'> {
  const { data, error } = await supabase!.rpc('gis_project_page', { p_id: ID });
  if (error) {
    if (/function .* does not exist|schema cache/.test(error.message)) return 'setup';
    throw new Error(error.message);
  }
  return (data as ProjectData) || null;
}

const ProjectPage: React.FC = () => {
  const [d, setD] = useState<ProjectData | null | undefined | 'setup'>(undefined);
  const [err, setErr] = useState('');
  const [loadedAt, setLoadedAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState<Record<string, boolean>>({});
  const [q, setQ] = useState('');
  const [district, setDistrict] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const [base, setBase] = useState<keyof typeof BASES>('streets');
  const mapEl = useRef<HTMLDivElement>(null);
  const map = useRef<OlMap | null>(null);
  const src = useRef(new VectorSource<Feature<Geometry>>());
  const layer = useRef<VectorLayer<VectorSource<Feature<Geometry>>> | null>(null);
  const baseLayer = useRef<TileLayer<XYZ> | null>(null);
  const fitted = useRef(false);
  const filterRef = useRef<(f: Feature<Geometry>) => boolean>(() => true);

  const refresh = async (manual = false) => {
    if (!supabase || !/^[0-9a-f-]{36}$/i.test(ID)) return setD(null);
    if (manual) setBusy(true);
    try {
      const r = await load();
      setD(r);
      setErr('');
      setLoadedAt(Date.now());
    } catch (e) {
      setErr((e as Error).message);
      setD((x) => (x === undefined ? null : x));
    }
    setBusy(false);
  };

  // first load, then every minute while the page is open and visible
  useEffect(() => {
    refresh();
    const t = window.setInterval(() => {
      setNow(Date.now());
      if (document.visibilityState === 'visible') refresh();
    }, REFRESH_MS);
    const vis = () => document.visibilityState === 'visible' && Date.now() - loadedAtRef.current > REFRESH_MS && refresh();
    document.addEventListener('visibilitychange', vis);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', vis);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const loadedAtRef = useRef(0);
  loadedAtRef.current = loadedAt;
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(t);
  }, []);

  const project = d && d !== 'setup' ? d : null;
  const sites = project?.features || [];
  const stats = useMemo(() => projectStats(sites.map((s) => s.props)), [sites]);
  const districts = useMemo(() => Array.from(new Set(sites.map((s) => String(s.props.district || '').trim()).filter(Boolean))).sort(), [sites]);
  const visible = (p: Record<string, unknown>) => {
    const st = STATUSES.some((x) => x.value === p.status) ? String(p.status) : '';
    if (show[st || 'none'] === false) return false;
    if (district && String(p.district || '').trim() !== district) return false;
    if (q && !`${p.name || ''} ${p.district || ''} ${p.partner || ''} ${p.update_note || ''}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  };
  filterRef.current = (f) => visible(f.getProperties());
  const list = sites.filter((s) => visible(s.props)).sort((a, b) => String(a.props.name || '').localeCompare(String(b.props.name || '')));
  const selected = sites.find((s) => s.id === sel) || null;

  // the map
  useEffect(() => {
    if (!project || !mapEl.current || map.current) return;
    baseLayer.current = new TileLayer({ source: new XYZ({ url: BASES.streets.url, attributions: BASES.streets.att, maxZoom: BASES.streets.max, crossOrigin: 'anonymous' }) });
    layer.current = new VectorLayer({ source: src.current, style: projectStyle({ dim: (f) => !filterRef.current(f as Feature<Geometry>) }) });
    map.current = new OlMap({
      target: mapEl.current,
      layers: [baseLayer.current, layer.current],
      view: new View({ center: fromLonLat([34.3, -13.25]), zoom: 6, maxZoom: 19 }),
      controls: defaultControls({ attributionOptions: { collapsible: true } }),
    });
    map.current.on('singleclick', (e) => {
      const f = map.current!.forEachFeatureAtPixel(e.pixel, (x) => x, { hitTolerance: 6 }) as Feature<Geometry> | undefined;
      setSel(f ? String(f.getId()) : null);
    });
    map.current.on('pointermove', (e) => {
      const hit = map.current!.hasFeatureAtPixel(e.pixel, { hitTolerance: 6 });
      const el = map.current!.getTargetElement();
      if (el) el.style.cursor = hit ? 'pointer' : '';
    });
  }, [project]);
  // sites onto the map whenever the data changes
  useEffect(() => {
    if (!project) return;
    const fs = project.features.map((s) => {
      const f = new Feature<Geometry>({ ...s.props });
      f.setGeometry(FMT.readGeometry(s.geom) as Geometry);
      f.setId(s.id);
      return f;
    });
    src.current.clear(true);
    src.current.addFeatures(fs);
    if (!fitted.current && map.current) {
      fitted.current = true;
      const ext = (src.current.getFeatures().length && src.current.getExtent()) || MALAWI;
      map.current.getView().fit(ext, { padding: [48, 48, 48, 48], maxZoom: 14 });
    }
  }, [project]);
  useEffect(() => layer.current?.changed(), [show, district, q]);
  useEffect(() => {
    const b = BASES[base];
    baseLayer.current?.setSource(new XYZ({ url: b.url, attributions: b.att, maxZoom: b.max, crossOrigin: 'anonymous' }));
  }, [base]);
  useEffect(() => {
    if (!sel || !map.current) return;
    const f = src.current.getFeatureById(sel);
    if (!f) return;
    const g = f.getGeometry();
    if (!g) return;
    const ext = extend(createEmpty(), g.getExtent());
    if (!isEmpty(ext)) map.current.getView().fit(ext, { padding: [80, 80, 80, 80], maxZoom: Math.max(map.current.getView().getZoom() || 0, 13), duration: 350 });
  }, [sel]);
  // tell an embedding page how tall to make the frame
  useEffect(() => {
    if (EMBED) window.parent?.postMessage({ estemgisProjectHeight: document.documentElement.scrollHeight }, '*');
  });

  // ---------- states with no map ----------
  if (d === undefined || d === 'setup' || d === null || project?.kind !== 'project') {
    const msg =
      d === undefined ? null
        : d === 'setup' ? 'Project maps are not set up on this site yet.'
          : !supabase ? 'This copy of the site is not connected to its database.'
            : err ? `The project could not be loaded: ${err}`
              : d && d.kind !== 'project' ? 'This layer is not a project map. Open it in Explorer instead.'
                : 'This project map is private, hidden or no longer exists. If it is yours or your team’s, sign in and open it again.';
    const body = (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        {msg === null ? (
          <p className="text-[15px] text-[#52627A]"><Loader2 className="inline w-5 h-5 animate-spin mr-2" /> Loading the project…</p>
        ) : (
          <>
            <h1 className="font-display font-bold text-[24px] text-[#071C41]">Project map not available</h1>
            <p className="mt-3 text-[15px] text-[#52627A] leading-relaxed">{msg}</p>
            {d && d !== 'setup' && d.kind !== 'project' && <a className="mt-5 inline-block font-semibold text-accent-ink underline" href={`/estemgis/explore/?data=${ID}`}>Open in Explorer</a>}
            {!EMBED && (d === null || d === 'setup') && <a className="mt-5 inline-block font-semibold text-accent-ink underline" href={`/account.html?side=gis&next=${encodeURIComponent(location.pathname + location.search)}`}>Sign in</a>}
          </>
        )}
      </div>
    );
    return EMBED ? body : <GisLayout page="projects">{body}</GisLayout>;
  }

  const p = project.project || {};
  const targetSites = Number(p.target_sites) || 0;
  const targetBen = Number(p.target_beneficiaries) || 0;
  const meta = [p.programme, p.sector].filter(Boolean).join(' · ');
  const site = (s: Site) => String(s.props.name || 'Unnamed site');
  const tiles: { label: string; value: string; sub?: string }[] = [
    { label: 'Sites', value: num(stats.sites), sub: targetSites ? `of ${num(targetSites)} planned` : undefined },
    { label: 'Completed', value: num(stats.by.Completed), sub: stats.sites ? `${Math.round((stats.by.Completed / stats.sites) * 100)}% of sites` : undefined },
    { label: 'In progress', value: num(stats.by['In progress']) },
    { label: 'Average progress', value: stats.avgProgress === null ? '—' : `${stats.avgProgress}%`, sub: stats.avgProgress === null ? 'No progress entered yet' : undefined },
    { label: 'Beneficiaries', value: stats.beneficiaries ? num(stats.beneficiaries) : '—', sub: targetBen ? `of ${num(targetBen)} targeted` : stats.beneficiaries ? 'As entered for each site' : 'Not entered yet' },
  ];

  const live = (
    <p className="flex items-center gap-1.5 text-[12px] text-[#5A6B85]" aria-live="polite">
      <span className="relative flex w-2 h-2" aria-hidden="true"><span className="absolute inline-flex w-full h-full rounded-full bg-[#15803D] opacity-60 motion-safe:animate-ping" /><span className="relative inline-flex w-2 h-2 rounded-full bg-[#15803D]" /></span>
      Checked {ago(new Date(loadedAt).toISOString(), now)} · refreshes every minute
      <button type="button" onClick={() => refresh(true)} className="ml-1 p-1 hover:text-[#071C41]" aria-label="Refresh now">{busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}</button>
    </p>
  );

  const legend = (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Show sites by status">
      {[...STATUSES.map((s) => ({ key: s.value, label: s.value, color: s.color, n: stats.by[s.value] })), { key: 'none', label: 'No status', color: NO_STATUS, n: stats.none }]
        .filter((x) => x.n > 0 || x.key !== 'none')
        .map((x) => {
          const on = show[x.key] !== false;
          return (
            <button key={x.key} type="button" aria-pressed={on} onClick={() => setShow((m) => ({ ...m, [x.key]: !on }))}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[12.5px] border bg-white ${on ? 'border-[#B8C9DD] text-[#0B1220]' : 'border-[#E3EBF5] text-[#8A9AB3] line-through'}`}>
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: on ? x.color : '#CBD5E1' }} aria-hidden="true" /> {x.label} <span className="text-[#5A6B85] no-underline">{x.n}</span>
            </button>
          );
        })}
    </div>
  );

  const detail = selected && (
    <div className="border border-[#D6E4F3] bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-display font-bold text-[16px] text-[#071C41] leading-snug">{site(selected)}</h3>
        <button type="button" className="text-[12px] text-[#5A6B85] underline" onClick={() => setSel(null)}>Close</button>
      </div>
      <p className="mt-1 inline-flex items-center gap-1.5 text-[13px] font-semibold" style={{ color: statusColor(selected.props.status) }}>
        <span className="w-2.5 h-2.5 rounded-full" style={{ background: statusColor(selected.props.status) }} aria-hidden="true" /> {String(selected.props.status || 'No status yet')}
      </p>
      {pct(selected.props.progress) !== null && (
        <div className="mt-2">
          <div className="h-2 bg-[#E3EBF5]" role="progressbar" aria-valuenow={pct(selected.props.progress)!} aria-valuemin={0} aria-valuemax={100} aria-label="Progress">
            <div className="h-full" style={{ width: `${pct(selected.props.progress)}%`, background: statusColor(selected.props.status) }} />
          </div>
          <p className="mt-0.5 text-[12px] text-[#5A6B85]">{pct(selected.props.progress)}% done</p>
        </div>
      )}
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
        {[
          ['District', selected.props.district],
          ['Dates', [fmtDate(selected.props.start_date as string), fmtDate(selected.props.end_date as string)].filter(Boolean).join(' – ')],
          ['Beneficiaries', selected.props.beneficiaries ? num(Number(selected.props.beneficiaries)) : ''],
          ['Partner', selected.props.partner],
          ...project.fields.filter((f) => !['status', 'progress', 'start_date', 'end_date', 'district', 'beneficiaries', 'partner', 'update_note'].includes(f.key)).map((f) => [f.label, selected.props[f.key]]),
        ].filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '').map(([k, v]) => (
          <React.Fragment key={String(k)}><dt className="text-[#5A6B85]">{String(k)}</dt><dd className="text-[#0B1220] break-words">{String(v)}</dd></React.Fragment>
        ))}
      </dl>
      {!!selected.props.update_note && <p className="mt-3 text-[13px] leading-relaxed bg-[#F2F6FB] p-2.5"><b className="block text-[12px] text-[#33415C]">Latest update</b>{String(selected.props.update_note)}</p>}
      {!!selected.props.notes && <p className="mt-2 text-[13px] text-[#52627A] leading-relaxed">{String(selected.props.notes)}</p>}
      {selected.updated_at && <p className="mt-2 text-[11.5px] text-[#7A8AA3]">Last changed {ago(selected.updated_at, now)}</p>}
    </div>
  );

  const siteList = (
    <div className="border border-[#D6E4F3] bg-white flex flex-col min-h-0">
      <div className="p-3 border-b border-[#E3EBF5] space-y-2">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#8A9AB3]" aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search sites" aria-label="Search sites" className="w-full pl-8 pr-3 py-2 text-[13.5px] border border-[#C9D8EA] bg-white focus:outline-none focus:border-[var(--accent-ink)]" />
        </div>
        {districts.length > 1 && (
          <select value={district} onChange={(e) => setDistrict(e.target.value)} aria-label="District" className="w-full px-2.5 py-2 text-[13.5px] border border-[#C9D8EA] bg-white">
            <option value="">All districts</option>
            {districts.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        )}
      </div>
      <ul className="overflow-y-auto divide-y divide-[#EEF3F9]" style={{ maxHeight: EMBED ? 260 : 420 }}>
        {list.map((s) => (
          <li key={s.id}>
            <button type="button" onClick={() => setSel(s.id)} aria-current={sel === s.id ? 'true' : undefined}
              className={`w-full text-left px-3 py-2.5 flex items-start gap-2.5 hover:bg-[#F7FAFD] ${sel === s.id ? 'bg-[#F2F6FB]' : ''}`}>
              <span className="mt-1.5 w-2.5 h-2.5 rounded-full shrink-0" style={{ background: statusColor(s.props.status) }} aria-hidden="true" />
              <span className="flex-1 min-w-0">
                <span className="block text-[13.5px] font-semibold text-[#071C41] truncate">{site(s)}</span>
                <span className="block text-[12px] text-[#5A6B85] truncate">{[String(s.props.status || 'No status'), pct(s.props.progress) !== null ? `${pct(s.props.progress)}%` : '', String(s.props.district || '')].filter(Boolean).join(' · ')}</span>
              </span>
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="px-3 py-4 text-[13px] text-[#5A6B85]">{sites.length ? 'No sites match.' : 'No sites have been added yet.'}</li>}
      </ul>
    </div>
  );

  const updates = (
    <section aria-labelledby="upd-h">
      <h2 id="upd-h" className="font-display font-bold text-[17px] text-[#071C41]">Recent updates</h2>
      {project.updates.length === 0 ? <p className="mt-2 text-[13.5px] text-[#5A6B85]">No updates yet. They appear here as the team changes a site’s status, progress or latest update.</p> : (
        <ol className="mt-3 space-y-3 border-l-2 border-[#D6E4F3] pl-4">
          {project.updates.slice(0, EMBED ? 6 : 20).map((u, i) => (
            <li key={i} className="relative">
              <span className="absolute -left-[22px] top-1.5 w-2.5 h-2.5 rounded-full ring-2 ring-white" style={{ background: statusColor(u.status) }} aria-hidden="true" />
              <p className="text-[12px] text-[#5A6B85]">{ago(u.created_at, now)}{u.by_name ? ` · ${u.by_name}` : ''}</p>
              <p className="text-[13.5px] text-[#0B1220]">
                <button type="button" className="font-semibold text-[#071C41] hover:underline" onClick={() => setSel(u.feature_id)}>{u.site_name || 'A site'}</button>
                {' '}{u.status ? <>is <b style={{ color: statusColor(u.status) }}>{u.status.toLowerCase()}</b></> : 'was updated'}{u.progress !== null ? ` (${u.progress}%)` : ''}
              </p>
              {u.note && <p className="text-[13px] text-[#52627A] leading-relaxed">{u.note}</p>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );

  const mapBox = (
    <div className="relative border border-[#D6E4F3] bg-[#E8EEF5]">
      <div ref={mapEl} className="w-full" style={{ height: EMBED ? 380 : 'min(68vh, 640px)', minHeight: 320 }} role="application" aria-label={`Map of ${project.name}`} />
      <div className="absolute top-2 right-2 flex bg-white border border-[#C9D8EA] text-[12px]" role="group" aria-label="Basemap">
        {(Object.keys(BASES) as (keyof typeof BASES)[]).map((k) => (
          <button key={k} type="button" aria-pressed={base === k} onClick={() => setBase(k)} className={`inline-flex items-center gap-1 px-2.5 py-1.5 ${base === k ? 'bg-[#071C41] text-white' : 'text-[#33415C]'}`}>
            {k === 'imagery' ? <Globe className="w-3.5 h-3.5" /> : <LayersIcon className="w-3.5 h-3.5" />} {BASES[k].label}
          </button>
        ))}
      </div>
    </div>
  );

  if (EMBED) {
    return (
      <div className="bg-[#F7FAFD] min-h-screen p-3 space-y-3">
        <header className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[12px] font-semibold text-[#33415C]">{project.org_name}</p>
            <h1 className="font-display font-bold text-[19px] text-[#071C41] leading-tight">{project.name}</h1>
          </div>
          {live}
        </header>
        <p className="text-[13px] text-[#33415C]">{tiles.filter((t) => t.value !== '—').map((t) => `${t.label}: ${t.value}`).join(' · ')}</p>
        {legend}
        <div className="grid md:grid-cols-[1fr_300px] gap-3">
          {mapBox}
          <div className="space-y-3">{detail || siteList}</div>
        </div>
        <footer className="flex items-center justify-between text-[11.5px] text-[#5A6B85]">
          <span>Entered by {project.org_name || 'the project team'}; not checked by EstemGIS.</span>
          <a href={`/estemgis/project/?id=${project.id}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 font-semibold text-accent-ink">Map by EstemGIS <ExternalLink className="w-3 h-3" /></a>
        </footer>
      </div>
    );
  }

  return (
    <GisLayout page="projects">
      <section className="bg-[#071C41] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
          <p className="text-[14px] font-semibold text-[#9FE3D2]">{project.org_name || 'Project map'}</p>
          <h1 className="mt-1 font-display font-extrabold text-[30px] sm:text-[42px] leading-tight max-w-4xl">{project.name}</h1>
          {meta && <p className="mt-2 text-[16px] text-[#C9D7E8]">{meta}</p>}
          {project.description && <p className="mt-3 text-[15.5px] text-[#C9D7E8] max-w-3xl leading-relaxed">{project.description}</p>}
          <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-2 text-[14px]">
            {(p.start || p.end) && <div className="flex items-center gap-2"><CalendarRange className="w-4 h-4 text-[#9FE3D2]" aria-hidden="true" /><dt className="sr-only">Dates</dt><dd>{[fmtDate(p.start), fmtDate(p.end)].filter(Boolean).join(' – ')}</dd></div>}
            {p.implementer && <div className="flex items-center gap-2"><Users className="w-4 h-4 text-[#9FE3D2]" aria-hidden="true" /><dt className="text-[#9FB3CC]">Implemented by</dt><dd>{p.implementer}</dd></div>}
            {p.donor && <div className="flex items-center gap-2"><dt className="text-[#9FB3CC]">Funded by</dt><dd>{p.donor}</dd></div>}
            {p.website && /^https?:\/\//.test(p.website) && <div><dt className="sr-only">Website</dt><dd><a href={p.website} target="_blank" rel="noopener nofollow" className="inline-flex items-center gap-1 underline">{new URL(p.website).hostname} <ExternalLink className="w-3.5 h-3.5" /></a></dd></div>}
            {p.contact && <div className="flex items-center gap-2"><dt className="text-[#9FB3CC]">Contact</dt><dd>{p.contact}</dd></div>}
          </dl>
        </div>
      </section>

      <section className="bg-white border-b border-[#D6E4F3]">
        <dl className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-2 md:grid-cols-5 divide-x divide-[#E3EBF5]">
          {tiles.map((t) => (
            <div key={t.label} className="py-5 px-4 first:pl-0">
              <dt className="text-[13px] text-[#52627A]">{t.label}</dt>
              <dd className="font-display font-bold text-[26px] text-[#071C41] leading-tight tabular-nums">{t.value}</dd>
              {t.sub && <dd className="text-[12px] text-[#7A8AA3]">{t.sub}</dd>}
            </div>
          ))}
        </dl>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {legend}
          {live}
        </div>
        <div className="grid lg:grid-cols-[1fr_360px] gap-4 items-start">
          {mapBox}
          <div className="space-y-4">
            {detail}
            {siteList}
          </div>
        </div>
        <div className="grid lg:grid-cols-[1fr_360px] gap-8 pt-4">
          {updates}
          <aside className="text-[13px] text-[#52627A] leading-relaxed space-y-3">
            <h2 className="font-display font-bold text-[17px] text-[#071C41]">About this map</h2>
            <p>Sites, status and progress are entered by {project.org_name || 'the project team'} and their field staff. EstemGIS hosts the map; it has not checked the information.</p>
            <p className="flex items-start gap-2"><MapPin className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" /> Positions are as accurate as the way they were captured (phone GPS, a map click or an imported file).</p>
            <p>Last change to the project: {fmtDate(project.updated_at)}.</p>
            {project.can_edit
              ? <a className="inline-flex items-center gap-1.5 px-4 py-2.5 font-semibold bg-accent text-on-accent" href={`/estemgis/explore/?tab=mydata`}>Update sites in Explorer</a>
              : <a className="font-semibold text-accent-ink underline" href="/estemgis/explore/?tab=mydata">Make a project map for your organisation</a>}
            <p className="pt-2"><DivisionLogo division="gis" className="h-5 opacity-80" /></p>
          </aside>
        </div>
      </section>
    </GisLayout>
  );
};

mountPage(<ProjectPage />);
