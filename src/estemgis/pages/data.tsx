import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Map as MapIcon, Search } from 'lucide-react';
import { mountPage } from '../../site/mount';
import { GisLayout, SectionHead, btnGreen } from '../ui/GisLayout';
import { SourceStatus } from '../ui/blocks';
import { CATEGORIES } from '../data/layers';
import { CATALOGUE_LABEL, curatedDatasets, searchCmr, searchHdx, searchMasdap, type CatalogueSource, type Dataset, type SearchResult } from '../lib/connectors/catalogue';
import { malawiIndicators, type Indicator } from '../lib/connectors/live';
import { encodeState } from '../explore/state';
import { netError } from '../lib/net';

const field = 'w-full border border-[#D6E4F3] bg-white px-3 py-2.5 text-[15px] focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25';

/** where "Open in the explorer" goes for a dataset */
function explorerLink(d: Dataset): string | null {
  const l = d.layer;
  if (!l) return null;
  if (d.source === 'estemgis') return `/estemgis/explore/#${encodeState({ l: [{ id: l.id }], b: 'light' })}`;
  if (l.spec.kind === 'wms') return `/estemgis/explore/?wms=${encodeURIComponent(l.spec.url)}&layers=${encodeURIComponent(l.spec.layers)}&title=${encodeURIComponent(l.title)}`;
  if (l.spec.kind === 'geojson') return `/estemgis/explore/?geojson=${encodeURIComponent(l.spec.url)}&title=${encodeURIComponent(l.title)}`;
  return null;
}

type Run = { source: CatalogueSource; busy: boolean; result?: SearchResult };

const Catalogue: React.FC = () => {
  const [q, setQ] = useState(new URLSearchParams(location.search).get('q') || '');
  const [sources, setSources] = useState<CatalogueSource[]>(['estemgis', 'masdap', 'hdx']);
  const [cat, setCat] = useState('');
  const [type, setType] = useState('');
  const [runs, setRuns] = useState<Run[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const seq = useRef(0);

  const run = async (query = q, list = sources) => {
    const my = ++seq.current;
    setRuns(list.map((s) => ({ source: s, busy: true })));
    await Promise.all(list.map(async (s) => {
      let result: SearchResult;
      try {
        if (s === 'estemgis') {
          const t = query.toLowerCase();
          const items = curatedDatasets().filter((d) => !t || `${d.title} ${d.abstract} ${d.categories.join(' ')}`.toLowerCase().includes(t));
          result = { items, total: items.length };
        } else result = s === 'masdap' ? await searchMasdap(query, 1, 40) : s === 'hdx' ? await searchHdx(query, 1, 40) : await searchCmr(query, 1, 30);
      } catch (e) {
        result = { items: [], total: null, error: netError(e) };
      }
      if (my === seq.current) setRuns((prev) => prev.map((r) => (r.source === s ? { ...r, busy: false, result } : r)));
    }));
  };
  useEffect(() => {
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const items = useMemo(() => runs.flatMap((r) => r.result?.items || []).filter((d) => (!cat || d.categories.includes(cat as never)) && (!type || d.dataType === type)), [runs, cat, type]);
  const toggle = (s: CatalogueSource) => {
    const next = sources.includes(s) ? sources.filter((x) => x !== s) : [...sources, s];
    if (!next.length) return;
    setSources(next);
    run(q, next);
  };

  return (
    <div className="grid lg:grid-cols-[280px_1fr] gap-8">
      <form onSubmit={(e) => { e.preventDefault(); history.replaceState(null, '', q ? `?q=${encodeURIComponent(q)}` : location.pathname); run(); }} className="space-y-5 lg:sticky lg:top-24 self-start" aria-label="Search the data catalogue">
        <div>
          <label htmlFor="cq" className="block text-[14px] font-semibold mb-1.5">Search</label>
          <div className="flex">
            <input id="cq" value={q} onChange={(e) => setQ(e.target.value)} className={field} placeholder="flood, roads, Zomba…" />
            <button type="submit" className="px-3 bg-accent text-on-accent" aria-label="Search"><Search className="w-4 h-4" /></button>
          </div>
        </div>
        <fieldset>
          <legend className="block text-[14px] font-semibold mb-1.5">Catalogues</legend>
          {(['estemgis', 'masdap', 'hdx', 'nasa-cmr'] as CatalogueSource[]).map((s) => (
            <label key={s} className="flex items-center gap-2 py-1 text-[14.5px]">
              <input type="checkbox" checked={sources.includes(s)} onChange={() => toggle(s)} className="w-4 h-4 accent-[var(--accent-ink)]" />
              {CATALOGUE_LABEL[s]}
            </label>
          ))}
        </fieldset>
        <div>
          <label htmlFor="ccat" className="block text-[14px] font-semibold mb-1.5">Topic</label>
          <select id="ccat" value={cat} onChange={(e) => setCat(e.target.value)} className={field}>
            <option value="">All topics</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="ctype" className="block text-[14px] font-semibold mb-1.5">Data type</label>
          <select id="ctype" value={type} onChange={(e) => setType(e.target.value)} className={field}>
            <option value="">Any</option>
            {['Vector', 'Raster', 'Imagery', 'Table', 'Service', 'Document'].map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>
      </form>
      <div>
        <ul className="mb-4 space-y-1" aria-live="polite">
          {runs.map((r) => (
            <li key={r.source} className="text-[13.5px] flex items-start gap-2">
              <span className={`mt-1.5 w-2 h-2 shrink-0 ${r.busy ? 'bg-[#8A9AB3] animate-pulse' : r.result?.error ? 'bg-[#B42318]' : 'bg-accent'}`} aria-hidden="true" />
              <span><strong>{CATALOGUE_LABEL[r.source]}</strong>: {r.busy ? 'searching…' : r.result?.error ? <>could not be reached just now ({r.result.error}). Try again later, or visit the catalogue directly.</> : <>{(r.result?.total ?? r.result?.items.length ?? 0).toLocaleString()} found{r.result?.method ? <span className="text-[#5A6B85]"> · via {r.result.method}</span> : null}</>}</span>
            </li>
          ))}
        </ul>
        <p className="text-[14px] text-[#52627A] mb-3">{items.length} datasets shown</p>
        <ul className="space-y-3">
          {items.map((d) => {
            const link = explorerLink(d);
            const isOpen = open === d.key;
            return (
              <li key={d.key} className="bg-white border border-[#D6E4F3]">
                <div className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-[#5A6B85]">
                    <span className="px-1.5 py-0.5 bg-accent-soft text-[#071C41] font-semibold">{CATALOGUE_LABEL[d.source]}</span>
                    <span>{d.dataType}</span>
                    <span>·</span>
                    <span>{d.date}</span>
                  </div>
                  <h3 className="mt-2 font-display font-bold text-[17px] text-[#071C41] leading-snug">{d.title}</h3>
                  <p className="mt-1 text-[14px] text-[#52627A]">{d.owner} · Licence: {d.licence}</p>
                  {d.abstract && <p className={`mt-2 text-[14.5px] leading-relaxed text-[#1F2E4A] ${isOpen ? '' : 'line-clamp-2'}`}>{d.abstract}</p>}
                  {isOpen && (
                    <dl className="mt-3 grid sm:grid-cols-2 gap-x-6 gap-y-1 text-[13.5px]">
                      <div><dt className="inline text-[#5A6B85]">Coverage: </dt><dd className="inline">{d.coverage}</dd></div>
                      <div><dt className="inline text-[#5A6B85]">Formats: </dt><dd className="inline">{d.formats.join(', ') || 'Not stated'}</dd></div>
                      <div><dt className="inline text-[#5A6B85]">Download: </dt><dd className="inline">{d.download}</dd></div>
                      <div><dt className="inline text-[#5A6B85]">Topics: </dt><dd className="inline">{d.categories.join(', ') || 'Not stated'}</dd></div>
                    </dl>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {link ? (
                      <a href={link} className="inline-flex items-center gap-1.5 px-3 py-2 bg-accent text-on-accent text-[13.5px] font-semibold hover:bg-accent-strong"><MapIcon className="w-4 h-4" aria-hidden="true" /> Open in the explorer</a>
                    ) : (
                      <span className="inline-flex items-center px-3 py-2 text-[13px] text-[#5A6B85] border border-dashed border-[#D6E4F3]">No map service to display</span>
                    )}
                    <button type="button" onClick={() => setOpen(isOpen ? null : d.key)} aria-expanded={isOpen} className="px-3 py-2 border border-[#D6E4F3] text-[13.5px] font-semibold hover:border-accent">{isOpen ? 'Less' : 'Metadata'}</button>
                    {d.link && <a href={d.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#D6E4F3] text-[13.5px] font-semibold hover:border-accent"><ExternalLink className="w-4 h-4" aria-hidden="true" /> At the source</a>}
                  </div>
                </div>
              </li>
            );
          })}
          {!runs.some((r) => r.busy) && items.length === 0 && <li className="border border-dashed border-[#D6E4F3] p-6 text-[15px] text-[#52627A]">No datasets match. Try a broader word or another catalogue.</li>}
        </ul>
      </div>
    </div>
  );
};

const Glance: React.FC = () => {
  const [ind, setInd] = useState<Indicator[] | null>(null);
  useEffect(() => {
    malawiIndicators().then(setInd).catch(() => setInd([]));
  }, []);
  const fmt = (i: Indicator) => (i.value == null ? 'Not available' : i.unit === 'people' ? `${(i.value / 1e6).toFixed(1)} million` : i.unit === 'km²' ? `${Math.round(i.value).toLocaleString()} km²` : `${i.value.toFixed(1)}%`);
  return (
    <div>
      <ul className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#D6E4F3] border border-[#D6E4F3]">
        {(ind || [{ label: 'Population' }, { label: 'Rural population' }, { label: 'Land area' }, { label: 'Forest area' }]).map((i) => (
          <li key={i.label} className="bg-white p-5">
            <div className="text-[13.5px] text-[#52627A]">{i.label}</div>
            <div className="mt-1 font-display font-bold text-[24px] text-[#071C41]">{ind ? fmt(i as Indicator) : '…'}</div>
            <div className="text-[12.5px] text-[#5A6B85]">{ind && (i as Indicator).year ? `${(i as Indicator).year}, ${(i as Indicator).unit}` : ind ? '' : 'Loading'}</div>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[12.5px] text-[#5A6B85]">World Bank World Development Indicators (CC BY 4.0), latest year reported, loaded live.</p>
    </div>
  );
};

const DataPage: React.FC = () => (
  <GisLayout page="data">
    <section className="bg-[#071C41] text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <h1 className="font-display font-extrabold text-[34px] sm:text-[44px] leading-tight">Data catalogue</h1>
        <p className="mt-3 text-[17px] text-[#C9D7E8] max-w-3xl leading-relaxed">Search Malawi’s national spatial data platform (MASDAP), the Humanitarian Data Exchange, NASA Earthdata and the layers EstemGIS curates. Records come straight from each catalogue with their own owners, dates and licences; EstemGIS does not alter them.</p>
      </div>
    </section>
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14"><Catalogue /></section>
    <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-12">
      <SectionHead kicker="Malawi at a glance" title="Headline figures" />
      <div className="mt-6"><Glance /></div>
    </section>
    <section id="status" className="bg-white border-t border-[#D6E4F3] scroll-mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <SectionHead kicker="Source status" title="Which services are responding right now" lead="EstemGIS checks each service live from your browser when you open this page. Some government and research services go offline for maintenance; when one is down, the explorer says so instead of showing old or made-up data." />
        <div className="mt-8"><SourceStatus /></div>
        <div className="mt-8 flex flex-wrap gap-3">
          <a href="/estemgis/explore/" className={btnGreen}>Open the explorer</a>
          <a href="/estemgis/platform/" className="inline-flex items-center px-5 py-3 border border-[#071C41] text-[#071C41] font-semibold text-[15px] hover:bg-[#071C41] hover:text-white">What the platform can and cannot do</a>
        </div>
      </div>
    </section>
  </GisLayout>
);

mountPage(<DataPage />);
