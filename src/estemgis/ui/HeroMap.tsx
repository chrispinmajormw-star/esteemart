import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, MousePointerClick } from 'lucide-react';

// =====================================================================
// Home page hero map: Malawi's 28 districts drawn over the background
// video. Pointing at a district fills the card beside the map with its
// region and area; clicking it (or choosing it in the list) opens the
// explorer focused on that district.
// =====================================================================

interface District {
  name: string;
  region: string;
  areaKm2: number;
}

/** the explorer, focused on a district, with TAs, districts and towns on */
export const explorerForDistrict = (name: string) => `/estemgis/explore/#l=${encodeURIComponent('mwi-adm3|mwi-adm2|mwi-towns')}&f=${encodeURIComponent(`District:${name}`)}`;

const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

export const HeroMap: React.FC = () => {
  const el = useRef<HTMLDivElement>(null);
  const [districts, setDistricts] = useState<District[]>([]);
  const [hover, setHover] = useState<District | null>(null);
  const [failed, setFailed] = useState(false);
  const total = useMemo(() => districts.reduce((a, d) => a + d.areaKm2, 0), [districts]);

  useEffect(() => {
    let map: { setTarget: (t?: HTMLElement) => void } | null = null;
    let alive = true;
    (async () => {
      try {
        const [{ default: OlMap }, { default: View }, { default: VectorLayer }, { default: VectorSource }, { default: GeoJSON }, { Style, Stroke, Fill, Circle, Text }, { transformExtent }, { defaults }] = await Promise.all([
          import('ol/Map'), import('ol/View'), import('ol/layer/Vector'), import('ol/source/Vector'), import('ol/format/GeoJSON'), import('ol/style'), import('ol/proj'), import('ol/interaction/defaults'),
        ]);
        await import('ol/ol.css');
        const get = async (f: string) => {
          const r = await fetch(`/estemgis/data/${f}`);
          if (!r.ok) throw new Error(f);
          return r.json();
        };
        const [adm1, adm2, lakes, towns] = await Promise.all([get('mwi_adm1.geojson'), get('mwi_adm2.geojson'), get('mwi_lakes_ne.geojson'), get('mwi_towns_ne.geojson')]);
        if (!alive || !el.current) return;
        const gj = new GeoJSON({ featureProjection: 'EPSG:3857' });
        const regions = gj.readFeatures(adm1);
        const dists = gj.readFeatures(adm2);
        // each district's region: the region that contains a point inside the district
        const list: District[] = dists.map((f) => {
          const g = f.getGeometry() as unknown as { getType: () => string; getInteriorPoint?: () => { getCoordinates: () => number[] }; getPolygons?: () => { getArea: () => number; getInteriorPoint: () => { getCoordinates: () => number[] } }[] };
          let pt: number[] | undefined;
          if (g.getType() === 'Polygon') pt = g.getInteriorPoint!().getCoordinates();
          else if (g.getPolygons) pt = g.getPolygons().sort((a, b) => b.getArea() - a.getArea())[0]?.getInteriorPoint().getCoordinates();
          const region = pt ? regions.find((r) => r.getGeometry()?.intersectsCoordinate(pt!))?.get('name') : '';
          const d = { name: String(f.get('name') || ''), region: String(region || ''), areaKm2: Number(f.get('area_km2')) || 0 };
          f.set('district', d);
          return d;
        });
        setDistricts([...list].sort((a, b) => a.name.localeCompare(b.name)));

        const adm2Style = new Style({ stroke: new Stroke({ color: 'rgba(92,214,255,0.9)', width: 1.2 }), fill: new Fill({ color: 'rgba(7,28,65,0.35)' }) });
        const hot = new Style({ stroke: new Stroke({ color: '#FFFFFF', width: 2.5 }), fill: new Fill({ color: 'rgba(92,214,255,0.40)' }), zIndex: 2 });
        const adm = new VectorLayer({ source: new VectorSource({ features: dists }), style: adm2Style });
        const lake = new VectorLayer({ source: new VectorSource({ features: gj.readFeatures(lakes) }), style: new Style({ fill: new Fill({ color: 'rgba(92,214,255,0.30)' }), stroke: new Stroke({ color: 'rgba(92,214,255,0.8)', width: 1 }) }) });
        const town = new VectorLayer({
          source: new VectorSource({ features: gj.readFeatures(towns) }),
          style: ((f: { get: (k: string) => unknown }) =>
            new Style({
              image: new Circle({ radius: 3.5, fill: new Fill({ color: '#FFD166' }), stroke: new Stroke({ color: 'rgba(4,14,36,0.9)', width: 1.2 }) }),
              text: new Text({ text: String(f.get('name') || ''), offsetY: -10, font: '600 11px "IBM Plex Sans", sans-serif', fill: new Fill({ color: '#FFFFFF' }), stroke: new Stroke({ color: 'rgba(4,14,36,0.9)', width: 3 }) }),
            })) as never,
        });
        const m = new OlMap({
          target: el.current,
          layers: [lake, adm, town],
          controls: [],
          interactions: defaults({ mouseWheelZoom: false, dragPan: false, pinchZoom: false, doubleClickZoom: false, keyboard: false }),
          view: new View({ center: [0, 0], zoom: 2 }),
        });
        const fit = () => {
          // on wide screens the card sits on the right, so Malawi is drawn left of it
          const wide = window.matchMedia('(min-width: 640px)').matches;
          m.getView().fit(transformExtent([32.67, -17.13, 35.92, -9.36], 'EPSG:4326', 'EPSG:3857'), { padding: [16, wide ? 300 : 16, 16, 16] });
        };
        fit();
        m.on('change:size', fit);
        let last: { setStyle: (s?: unknown) => void } | null = null;
        const at = (px: number[]) => m.forEachFeatureAtPixel(px, (x, l) => (l === adm ? x : undefined)) as unknown as { get: (k: string) => unknown; setStyle: (s?: unknown) => void } | undefined;
        m.on('pointermove', (e) => {
          const f = at(e.pixel);
          if (last && last !== f) last.setStyle(undefined);
          (m.getTargetElement() as HTMLElement).style.cursor = f ? 'pointer' : '';
          if (f) {
            f.setStyle(hot);
            last = f;
            setHover(f.get('district') as District);
          } else {
            last = null;
            setHover(null);
          }
        });
        m.on('click', (e) => {
          const f = at(e.pixel);
          if (f) window.location.href = explorerForDistrict((f.get('district') as District).name);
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
  }, []);

  return (
    <div className="relative sm:h-[560px] lg:h-[620px]">
      <div ref={el} className="relative h-[440px] sm:absolute sm:inset-0 sm:h-auto" role="img" aria-label="Map of Malawi's 28 districts. Point at a district to see it; click to open it in the explorer." />
      {failed && <div className="absolute inset-0 flex items-center justify-center text-[14px] text-[#C9D7E8]">The map could not load.</div>}
      {/* the card: beside Malawi on wide screens, under it on narrow ones */}
      <div className="relative mt-2 sm:mt-0 sm:absolute sm:right-0 sm:top-1/2 sm:-translate-y-1/2 w-full sm:w-[272px] border border-white/15 bg-[#040E24]/75 backdrop-blur-sm p-5" aria-live="polite">
        {hover ? (
          <>
            <p className="text-[13px] text-[#9FB6D6]">{hover.region || 'District'}</p>
            <h2 className="mt-0.5 font-display font-bold text-[26px] leading-tight">{hover.name}</h2>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-[13px]">
              <div>
                <dt className="text-[#9FB6D6]">Area</dt>
                <dd className="font-semibold text-[15px]">{fmt(hover.areaKm2)} km²</dd>
              </div>
              <div>
                <dt className="text-[#9FB6D6]">Share of Malawi</dt>
                <dd className="font-semibold text-[15px]">{total ? ((hover.areaKm2 / total) * 100).toFixed(1) : '–'}%</dd>
              </div>
            </dl>
            <p className="mt-4 flex items-center gap-2 text-[13px] text-accent-bright"><MousePointerClick className="w-4 h-4" aria-hidden="true" /> Click to open {hover.name} in the explorer</p>
          </>
        ) : (
          <>
            <h2 className="font-display font-bold text-[22px] leading-tight">Start with a district</h2>
            <p className="mt-2 text-[13.5px] leading-relaxed text-[#C9D7E8]">Point at a district to see it. Click it to open the explorer with that district in focus, its Traditional Authorities and towns ready to study.</p>
            {districts.length > 0 && (
              <dl className="mt-4 grid grid-cols-3 gap-2 text-[12.5px]">
                <div><dt className="text-[#9FB6D6]">Regions</dt><dd className="font-semibold text-[17px]">3</dd></div>
                <div><dt className="text-[#9FB6D6]">Districts</dt><dd className="font-semibold text-[17px]">{districts.length}</dd></div>
                <div><dt className="text-[#9FB6D6]">TAs</dt><dd className="font-semibold text-[17px]">245</dd></div>
              </dl>
            )}
          </>
        )}
        {districts.length > 0 && (
          <div className="mt-4">
            <label htmlFor="hero-district" className="block text-[12.5px] text-[#9FB6D6] mb-1">Or choose a district</label>
            <div className="flex rounded-lg overflow-hidden">
              <select id="hero-district" className="rounded-none min-w-0 flex-1 bg-white text-[#0B1220] px-2.5 py-2 text-[14px]" defaultValue="" onChange={(e) => e.target.value && (window.location.href = explorerForDistrict(e.target.value))}>
                <option value="" disabled>Choose…</option>
                {districts.map((d) => <option key={d.name} value={d.name}>{d.name}</option>)}
              </select>
              <span className="flex items-center px-2.5 bg-accent text-on-accent" aria-hidden="true"><ArrowRight className="w-4 h-4" /></span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
