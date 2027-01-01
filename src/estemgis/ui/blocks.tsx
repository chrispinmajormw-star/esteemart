import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { SOURCES, checkSource, type Health, type Source } from '../data/sources';
import { btnGreen } from './GisLayout';
import { DEFAULT_SETTINGS, mergeSettings, whatsappLink, type SiteSettings } from '../../lib/content';


// =====================================================================
// Building blocks shared by EstemGIS pages.
// =====================================================================

const fieldCls = 'w-full border border-[#D6E4F3] bg-white px-3 py-2.5 text-[15px] text-[#0B1220] focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25';
const labelCls = 'block text-[13.5px] font-semibold text-[#1F2E4A] mb-1.5';

export const GIS_SERVICES = [
  'GIS mapping and cartography',
  'Spatial analysis and modelling',
  'Remote sensing and satellite imagery',
  'Disaster risk and hazard mapping',
  'Field data collection (mobile GIS)',
  'Web maps and dashboards',
  'Data cleaning and database design',
  'Land use and planning support',
  'GIS training for a team',
  'Something else',
];

// ---------------- GIS project inquiry ----------------
export const InquiryForm: React.FC<{ sourcePage: string; defaultService?: string }> = ({ sourcePage, defaultService = '' }) => {
  const [f, setF] = useState({
    organisation: '', contact_name: '', email: '', phone: '', project_title: '', service: defaultService, area: '',
    available_data: '', desired_output: '', timeline: '', budget: '', description: '',
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  const [trap, setTrap] = useState('');
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const [signedIn, setSignedIn] = useState(false);
  // signed in: fill in the name and email, and the request shows on My EstemGIS
  useEffect(() => {
    supabase?.auth.getSession().then(({ data }) => {
      const u = data.session?.user;
      if (!u) return;
      setSignedIn(true);
      const name = String((u.user_metadata as { full_name?: string } | undefined)?.full_name || '');
      setF((x) => ({ ...x, email: x.email || u.email || '', contact_name: x.contact_name || name }));
    });
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (trap) return setDone(true); // a bot filled the hidden field
    if (f.contact_name.trim().length < 2) return setErr('Please tell us your name.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) return setErr('Please check your email address.');
    if (f.project_title.trim().length < 3) return setErr('Please give the project a short title.');
    if (f.description.trim().length < 20) return setErr('Please describe the project in a few sentences (at least 20 characters).');
    if (!supabase) return setErr('The form is not connected right now. Please use the email address on the contact page instead.');
    setBusy(true);
    const { error } = await supabase.from('gis_inquiries').insert({ ...f, email: f.email.trim(), source_page: sourcePage });
    setBusy(false);
    if (error) {
      setErr(/rate|too many/i.test(error.message) ? 'We have received several requests from you already. We will reply soon.' : `The request could not be sent (${error.message}). Please try again or email us.`);
      return;
    }
    setDone(true);
  };

  if (done)
    return (
      <div className="bg-white border border-[#D6E4F3] p-6 sm:p-8" role="status">
        <CheckCircle2 className="w-8 h-8 text-accent-ink" aria-hidden="true" />
        <h3 className="mt-3 font-display font-bold text-[22px] text-[#071C41]">Thank you. Your request is with the EstemGIS team.</h3>
        <p className="mt-2 text-[15px] text-[#52627A] leading-relaxed">We will reply by email within two working days with questions or a proposed scope. If it is urgent, call or WhatsApp estemsol from the contact page.</p>
        {signedIn && <a href="/estemgis/account/" className="mt-4 inline-block text-[15px] font-semibold text-accent-ink underline">Follow it on My EstemGIS</a>}
      </div>
    );

  return (
    <form onSubmit={submit} className="bg-white border border-[#D6E4F3] p-5 sm:p-7 space-y-4" noValidate>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label className={labelCls} htmlFor="q-name">Your name *</label>
          <input id="q-name" className={fieldCls} value={f.contact_name} onChange={set('contact_name')} autoComplete="name" required />
        </div>
        <div>
          <label className={labelCls} htmlFor="q-org">Organisation</label>
          <input id="q-org" className={fieldCls} value={f.organisation} onChange={set('organisation')} autoComplete="organization" />
        </div>
        <div>
          <label className={labelCls} htmlFor="q-email">Email *</label>
          <input id="q-email" type="email" className={fieldCls} value={f.email} onChange={set('email')} autoComplete="email" required />
        </div>
        <div>
          <label className={labelCls} htmlFor="q-phone">Phone or WhatsApp</label>
          <input id="q-phone" type="tel" className={fieldCls} value={f.phone} onChange={set('phone')} autoComplete="tel" placeholder="+265" />
        </div>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="sm:col-span-2">
          <label className={labelCls} htmlFor="q-title">Project title *</label>
          <input id="q-title" className={fieldCls} value={f.project_title} onChange={set('project_title')} placeholder="e.g. Flood exposure map for Nsanje district" required />
        </div>
        <div>
          <label className={labelCls} htmlFor="q-service">Service needed</label>
          <select id="q-service" className={fieldCls} value={f.service} onChange={set('service')}>
            <option value="">Choose one</option>
            {GIS_SERVICES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className={labelCls} htmlFor="q-area">Geographic area</label>
          <input id="q-area" className={fieldCls} value={f.area} onChange={set('area')} placeholder="District, TA, catchment or coordinates" />
        </div>
        <div>
          <label className={labelCls} htmlFor="q-output">What you need at the end</label>
          <input id="q-output" className={fieldCls} value={f.desired_output} onChange={set('desired_output')} placeholder="Printed maps, web map, report, data files…" />
        </div>
        <div>
          <label className={labelCls} htmlFor="q-time">When you need it</label>
          <input id="q-time" className={fieldCls} value={f.timeline} onChange={set('timeline')} placeholder="e.g. by end of March" />
        </div>
        <div className="sm:col-span-2">
          <label className={labelCls} htmlFor="q-data">Data you already have</label>
          <input id="q-data" className={fieldCls} value={f.available_data} onChange={set('available_data')} placeholder="Shapefiles, GPS points, survey forms, none yet…" />
        </div>
        <div className="sm:col-span-2 lg:col-span-3">
          <label className={labelCls} htmlFor="q-desc">Describe the project *</label>
          <textarea id="q-desc" rows={3} className={fieldCls} value={f.description} onChange={set('description')} placeholder="What decision will the maps or analysis support? Who will use them?" required />
        </div>
        <div>
          <label className={labelCls} htmlFor="q-budget">Budget range (optional)</label>
          <input id="q-budget" className={fieldCls} value={f.budget} onChange={set('budget')} placeholder="MWK or USD" />
        </div>
      </div>
      <div className="hidden" aria-hidden="true">
        <label>Leave this empty <input tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} /></label>
      </div>
      {err && <p role="alert" className="border border-[#F1B0A8] bg-[#FDECEA] text-[#8A1C12] px-3 py-2 text-[14px]">{err}</p>}
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className={btnGreen} disabled={busy}>{busy ? 'Sending…' : 'Send project request'}</button>
        <p className="text-[13px] text-[#52627A]">{signedIn ? 'You will see this request on My EstemGIS. ' : ''}We use your details only to reply. See our <a className="underline" href="/privacy.html">privacy policy</a>.</p>
      </div>
    </form>
  );
};

// ---------------- live source status ----------------
const STATE: Record<Health['state'], [string, string]> = {
  ok: ['Responding', 'bg-[#0F9D76]'],
  down: ['Not responding', 'bg-[#B42318]'],
  unchecked: ['Checking…', 'bg-[#8A9AB3] animate-pulse'],
  'not-applicable': ['No live check', 'bg-[#D6E4F3]'],
};
const AVAIL: Record<Source['availability'], string> = {
  connected: 'Connected',
  credentials: 'Needs an account or key',
  reference: 'Reference only',
};

export const SourceStatus: React.FC<{ compact?: boolean }> = ({ compact }) => {
  const [health, setHealth] = useState<Record<string, Health>>({});
  const [at, setAt] = useState<number | null>(null);
  const run = async () => {
    setHealth(Object.fromEntries(SOURCES.map((s) => [s.id, { state: s.check ? 'unchecked' : 'not-applicable', detail: s.check ? undefined : s.kind === 'Bundled file' ? 'Shipped with the website' : '' } as Health])));
    await Promise.all(SOURCES.map(async (s) => {
      const h = await checkSource(s);
      setHealth((prev) => ({ ...prev, [s.id]: h }));
    }));
    setAt(Date.now());
  };
  useEffect(() => {
    run();
  }, []);
  const ok = Object.values(health).filter((h) => h.state === 'ok').length;
  const checked = Object.values(health).filter((h) => h.state === 'ok' || h.state === 'down').length;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <p className="text-[14px] text-[#52627A]" aria-live="polite">
          {at ? <>Checked from your browser at {new Date(at).toLocaleTimeString()}: <strong className="text-[#0B1220]">{ok} of {checked}</strong> services responding.</> : 'Checking each service from your browser…'}
        </p>
        <button type="button" onClick={run} className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#D6E4F3] bg-white text-[13.5px] font-semibold hover:border-accent">
          <RefreshCw className="w-4 h-4" aria-hidden="true" /> Check again
        </button>
      </div>
      <div className="overflow-x-auto border border-[#D6E4F3] bg-white">
        <table className="w-full text-[13.5px] min-w-[720px]">
          <thead className="bg-[#F2F6FB] text-left text-[#33415C]">
            <tr>
              <th scope="col" className="px-3 py-2.5 font-semibold">Service</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Status now</th>
              {!compact && <th scope="col" className="px-3 py-2.5 font-semibold">Used for</th>}
              <th scope="col" className="px-3 py-2.5 font-semibold">Access</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Licence</th>
            </tr>
          </thead>
          <tbody>
            {SOURCES.map((s) => {
              const h = health[s.id] || { state: 'unchecked' };
              return (
                <tr key={s.id} className="border-t border-[#E3EBF5] align-top">
                  <td className="px-3 py-2.5">
                    <a href={s.home} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#071C41] hover:underline">{s.name}</a>
                    <div className="text-[12px] text-[#5A6B85]">{s.owner} · {s.kind}</div>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="inline-flex items-center gap-1.5">
                      <span className={`w-2.5 h-2.5 ${STATE[h.state][1]}`} aria-hidden="true" />
                      {STATE[h.state][0]}
                      {h.ms !== undefined && <span className="text-[12px] text-[#5A6B85]">{h.ms} ms{h.via === 'proxy' ? ' via proxy' : ''}</span>}
                    </span>
                    {h.detail && <div className="text-[12px] text-[#5A6B85] mt-0.5 max-w-[240px]">{h.detail}</div>}
                    {h.state === 'down' && <div className="text-[12px] text-[#5A6B85] mt-0.5">{s.retry}</div>}
                  </td>
                  {!compact && <td className="px-3 py-2.5 text-[#33415C] max-w-[260px]">{s.uses}</td>}
                  <td className="px-3 py-2.5 text-[#33415C]">{AVAIL[s.availability]}{s.auth !== 'None' && <div className="text-[12px] text-[#5A6B85]">{s.auth}</div>}</td>
                  <td className="px-3 py-2.5 text-[#33415C] max-w-[200px]">{s.licence}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ---------------- Malawi preview map (lazy-loaded OpenLayers) ----------------
export const MalawiPreview: React.FC<{ className?: string; layers?: ('adm2' | 'towns' | 'lakes' | 'rivers')[]; transparent?: boolean; bare?: boolean }> = ({ className = 'h-[420px]', layers = ['lakes', 'rivers', 'adm2', 'towns'], transparent = false, bare = false }) => {
  const el = useRef<HTMLDivElement>(null);
  const [name, setName] = useState<string>('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let map: { setTarget: (t?: HTMLElement) => void } | null = null;
    let alive = true;
    (async () => {
      try {
        const [{ default: OlMap }, { default: View }, { default: VectorLayer }, { default: VectorSource }, { default: GeoJSON }, { Style, Stroke, Fill, Circle, Text }, { transformExtent }, { defaults }] = await Promise.all([
          import('ol/Map'), import('ol/View'), import('ol/layer/Vector'), import('ol/source/Vector'), import('ol/format/GeoJSON'), import('ol/style'), import('ol/proj'), import('ol/interaction/defaults'),
        ]);
        await import('ol/ol.css');
        if (!alive || !el.current) return;
        const fmt = new GeoJSON({ featureProjection: 'EPSG:3857' });
        const v = (file: string, style: InstanceType<typeof Style> | ((f: unknown) => InstanceType<typeof Style>)) => new VectorLayer({ source: new VectorSource({ url: `/estemgis/data/${file}`, format: fmt }), style: style as never });
        // transparent: drawn straight over a dark background (the home page video), so light lines and labels
        const t = transparent;
        const adm2Style = new Style({ stroke: new Stroke({ color: t ? 'rgba(92,214,255,0.9)' : '#0690CF', width: t ? 1.2 : 1 }), fill: new Fill({ color: t ? 'rgba(7,28,65,0.35)' : 'rgba(6,144,207,0.10)' }) });
        const hot = new Style({ stroke: new Stroke({ color: t ? '#FFFFFF' : '#071C41', width: 2.5 }), fill: new Fill({ color: t ? 'rgba(92,214,255,0.40)' : 'rgba(92,214,255,0.45)' }) });
        const ink = t ? '#FFFFFF' : '#0B1220';
        const halo = t ? 'rgba(4,14,36,0.9)' : '#fff';
        const ls: InstanceType<typeof VectorLayer>[] = [];
        if (layers.includes('lakes')) ls.push(v('mwi_lakes_ne.geojson', new Style({ fill: new Fill({ color: t ? 'rgba(92,214,255,0.30)' : '#9CC3DA' }), stroke: new Stroke({ color: t ? 'rgba(92,214,255,0.8)' : '#6FA3C2', width: 1 }) })));
        if (layers.includes('rivers')) ls.push(v('mwi_rivers_ne.geojson', new Style({ stroke: new Stroke({ color: t ? 'rgba(156,195,218,0.55)' : '#6FA3C2', width: 1.2 }) })));
        const adm = v('mwi_adm2.geojson', adm2Style);
        if (layers.includes('adm2')) ls.push(adm);
        if (layers.includes('towns'))
          ls.push(v('mwi_towns_ne.geojson', ((f: { get: (k: string) => unknown }) => new Style({ image: new Circle({ radius: 3.5, fill: new Fill({ color: t ? '#FFD166' : '#0B1220' }), stroke: new Stroke({ color: halo, width: 1.2 }) }), text: new Text({ text: String(f.get('name') || ''), offsetY: -10, font: '600 11px "IBM Plex Sans", sans-serif', fill: new Fill({ color: ink }), stroke: new Stroke({ color: halo, width: 3 }) }) })) as never));
        const m = new OlMap({
          target: el.current,
          layers: ls,
          controls: [],
          interactions: defaults({ mouseWheelZoom: false, dragPan: false, pinchZoom: false, doubleClickZoom: false, keyboard: false }),
          view: new View({ center: [0, 0], zoom: 2 }),
        });
        m.getView().fit(transformExtent([32.67, -17.13, 35.92, -9.36], 'EPSG:4326', 'EPSG:3857'), { padding: [12, 12, 12, 12] });
        let last: { setStyle: (s?: unknown) => void } | null = null;
        m.on('pointermove', (e) => {
          const f = m.forEachFeatureAtPixel(e.pixel, (x, l) => (l === adm ? x : undefined));
          if (last && last !== f) last.setStyle(undefined);
          if (f) {
            (f as unknown as { setStyle: (s: unknown) => void }).setStyle(hot);
            last = f as unknown as { setStyle: (s?: unknown) => void };
            setName(String(f.get('name') || ''));
          } else {
            last = null;
            setName('');
          }
        });
        map = m;
      } catch {
        if (alive) setFailed(true);
      }
    })();
    return () => {
      alive = false;
      map?.setTarget(undefined);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className={`relative ${transparent ? '' : 'bg-[#EEF3F9]'} ${className}`}>
      <div ref={el} className="absolute inset-0" role="img" aria-label="Map of Malawi's 28 districts with main towns, lakes and rivers" />
      {name && <div className="absolute left-3 top-3 border border-white/20 bg-[#071C41] text-white px-3 py-1.5 text-[13px] font-semibold">{name} district</div>}
      {failed && <div className={`absolute inset-0 flex items-center justify-center text-[14px] ${transparent ? 'text-[#C9D7E8]' : 'text-[#52627A]'}`}>The preview map could not load.</div>}
      {!bare && (
        <div className={`absolute right-1 bottom-1 px-1.5 py-0.5 text-[10.5px] ${transparent ? 'bg-[#040E24]/60 text-[#C9D7E8]' : 'bg-white/85 text-[#33415C]'}`}>Boundaries: geoBoundaries (NSO/OCHA, CC BY 3.0 IGO) · Natural Earth</div>
      )}
    </div>
  );
};

// ---------------- estemsol contact details (from the website settings) ----------------
export function useSiteContact(): SiteSettings {
  const [s, setS] = useState<SiteSettings>(DEFAULT_SETTINGS);
  useEffect(() => {
    if (!supabase) return;
    supabase.from('site_settings').select('data').eq('id', 1).maybeSingle().then(({ data }) => {
      if (data?.data) setS(mergeSettings(data.data));
    });
  }, []);
  return s;
}
export { whatsappLink };
