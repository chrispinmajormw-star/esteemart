import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Droplets, Layers3, Ruler, Search, Satellite, Mountain } from 'lucide-react';
import { mountPage } from '../../site/mount';
import { GisLayout, SectionHead, SOLUTIONS, btnGreen, btnGold, btnLine } from '../ui/GisLayout';
import { MalawiPreview } from '../ui/blocks';
import { TAGLINE } from '../brand';

const CAN_DO = [
  { icon: Layers3, title: 'Districts, TAs and towns', text: 'All 28 districts and 245 Traditional Authority areas with their computed areas, plus towns, rivers and lakes.', href: '/estemgis/explore/?preset=malawi' },
  { icon: Search, title: 'MASDAP and HDX datasets', text: 'Search Malawi’s national spatial data platform and the Humanitarian Data Exchange, and add their layers to the map.', href: '/estemgis/explore/?tab=catalogue' },
  { icon: Droplets, title: 'Surface water since 1984', text: 'Where Landsat has seen water, how often and in which seasons, from the JRC Global Surface Water record.', href: '/estemgis/explore/?preset=disaster-risk' },
  { icon: Satellite, title: 'Satellite imagery by date', text: 'Sentinel-2 cloudless mosaic, Esri imagery and NASA daily true colour you can step through day by day.', href: '/estemgis/explore/?preset=satellite' },
  { icon: Ruler, title: 'Measure, buffer, count', text: 'Geodesic distance and area, buffers, features per district, overlaps and CSV exports, all in your browser.', href: '/estemgis/explore/' },
  { icon: Mountain, title: 'Heights and profiles', text: 'Click for the height above sea level, or draw a line for an elevation profile. Coordinates in UTM 36S too.', href: '/estemgis/explore/?preset=land-planning' },
];

const SOURCES = ['MASDAP', 'geoBoundaries', 'OpenStreetMap', 'ESA WorldCover', 'JRC Global Surface Water', 'NASA GIBS', 'Copernicus Sentinel-2', 'HDX'];

// Background video for the hero. Put the file at public/estemgis/background.mp4.
// Not loaded on phones, with Data Saver on, or when the visitor asks for reduced motion
// (the navy background shows instead), so it never costs mobile data.
const HERO_VIDEO = '/estemgis/background.mp4';

const HeroVideo: React.FC = () => {
  const ref = useRef<HTMLVideoElement>(null);
  const [use, setUse] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 640px)');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    const check = () => setUse(wide.matches && !still.matches && !saveData);
    check();
    wide.addEventListener('change', check);
    still.addEventListener('change', check);
    return () => {
      wide.removeEventListener('change', check);
      still.removeEventListener('change', check);
    };
  }, []);
  useEffect(() => {
    if (use) ref.current?.play().catch(() => undefined);
  }, [use]);
  if (!use) return null;
  return (
    <video
      ref={ref}
      className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-0'}`}
      src={HERO_VIDEO}
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      aria-hidden="true"
      tabIndex={-1}
      onCanPlay={() => setReady(true)}
      onError={() => setUse(false)}
    />
  );
};

const Home: React.FC = () => (
  <GisLayout page="home">
    <section className="relative overflow-hidden bg-[#071C41] text-white">
      <HeroVideo />
      {/* keeps the words readable over any video */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#071C41]/90 via-[#071C41]/70 to-[#071C41]/45" aria-hidden="true" />
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-[1fr_1.05fr] gap-10 items-center py-12 lg:py-16">
        <div>
          <h1 className="font-display font-extrabold text-[38px] sm:text-[52px] leading-[1.05]">Malawi, mapped and open to explore.</h1>
          <p className="mt-5 text-[17px] leading-relaxed text-[#C9D7E8] max-w-xl">
            A Malawian geospatial explorer and GIS practice. Open boundaries, national and global data and simple analysis tools in one map, with every source, date and limit shown.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href="/estemgis/explore/" className={btnGold}>Open the explorer <ArrowRight className="w-4 h-4" aria-hidden="true" /></a>
            <a href="/estemgis/services/#start" className={`${btnLine} text-white hover:bg-white hover:text-[#071C41]`}>Start a GIS project</a>
          </div>
          <p className="mt-6 text-[13px] text-[#9FB6D6]">{TAGLINE}</p>
        </div>
        <div>
          <MalawiPreview transparent className="h-[360px] sm:h-[460px]" />
          <div className="px-1 pt-2 text-[13px] text-[#C9D7E8] flex items-center justify-between gap-3">
            <span>Point at a district to see its name.</span>
            <a href="/estemgis/explore/?preset=malawi" className="font-semibold text-white underline underline-offset-2">Explore in full</a>
          </div>
        </div>
      </div>
    </section>

    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
      <SectionHead kicker="Available today" title="What you can do in the explorer" lead="No account and no software needed. It runs in your browser and works on a phone." />
      <ul className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-px bg-[#D6E4F3] border border-[#D6E4F3]">
        {CAN_DO.map(({ icon: Icon, title, text, href }) => (
          <li key={title} className="bg-white">
            <a href={href} className="block h-full p-6 hover:bg-[#F2F6FB] group">
              <Icon className="w-6 h-6 text-[#0690CF]" aria-hidden="true" />
              <h3 className="mt-4 font-display font-bold text-[18px] text-[#071C41] group-hover:underline">{title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-[#52627A]">{text}</p>
            </a>
          </li>
        ))}
      </ul>
    </section>

    <section className="bg-[#0B1220] text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 grid lg:grid-cols-2 gap-10">
        <SectionHead dark kicker="Disaster risk first" title="Evidence for flood preparedness, labelled honestly" lead="See observed surface water since 1984, low-lying land you set the height for, and the health facilities, schools and roads nearby, by district and TA. EstemGIS marks what was observed, what was modelled and what was worked out in your browser. It does not forecast floods." />
        <div className="flex flex-col justify-center gap-4">
          <ul className="space-y-3 text-[15px] text-[#C9D7E8]">
            <li className="border-l-2 border-[#5B9BD5] pl-3"><strong className="text-white">Observed:</strong> JRC Global Surface Water occurrence and seasonality, NASA daily imagery.</li>
            <li className="border-l-2 border-[#5CD6FF] pl-3"><strong className="text-white">Derived in your browser, screening only:</strong> land below a height you choose, from SRTM-based elevation.</li>
            <li className="border-l-2 border-[#0690CF] pl-3"><strong className="text-white">Community-mapped:</strong> health facilities, schools and roads from OpenStreetMap.</li>
          </ul>
          <div className="flex flex-wrap gap-3 pt-2">
            <a href="/estemgis/explore/?preset=disaster-risk" className={btnGold}>Open the Lower Shire map</a>
            <a href="/estemgis/solutions/disaster-risk/" className={`${btnLine} text-white hover:bg-white hover:text-[#0B1220]`}>About disaster risk work</a>
          </div>
        </div>
      </div>
    </section>

    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
      <SectionHead kicker="Solutions" title="Built around the questions Malawi asks" />
      <ul className="mt-8 grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {SOLUTIONS.map((s) => (
          <li key={s.slug}>
            <a href={`/estemgis/solutions/${s.slug}/`} className="flex h-full flex-col justify-between border border-[#D6E4F3] bg-white p-5 hover:border-[#0690CF]">
              <span className="font-display font-bold text-[17px] text-[#071C41] leading-snug">{s.label}</span>
              <span className="mt-6 text-[14px] font-semibold text-[#0690CF] inline-flex items-center gap-1">Read more <ArrowRight className="w-4 h-4" aria-hidden="true" /></span>
            </a>
          </li>
        ))}
      </ul>
    </section>

    <section className="border-y border-[#D6E4F3] bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid md:grid-cols-[260px_1fr] gap-6 items-center">
        <div>
          <h2 className="font-display font-bold text-[20px] text-[#071C41]">Open data we connect to</h2>
          <a href="/estemgis/data/#status" className="mt-1 inline-block text-[14px] font-semibold text-[#0690CF] underline underline-offset-2">See which are responding now</a>
        </div>
        <ul className="flex flex-wrap gap-2">
          {SOURCES.map((s) => <li key={s} className="border border-[#D6E4F3] px-3 py-1.5 text-[14px] text-[#1F2E4A]">{s}</li>)}
        </ul>
      </div>
    </section>

    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 grid lg:grid-cols-2 gap-10">
      <div>
        <SectionHead kicker="Services" title="Need maps or analysis done for you?" lead="The EstemGIS team designs maps, runs spatial analysis, collects field data and builds web maps and dashboards for organisations in Malawi and the region." />
        <div className="mt-6 flex flex-wrap gap-3">
          <a href="/estemgis/services/" className={btnGreen}>See GIS services</a>
          <a href="/estemgis/services/#start" className={`${btnLine} text-[#071C41] hover:bg-[#071C41] hover:text-white`}>Request a quote</a>
        </div>
      </div>
      <div>
        <SectionHead kicker="Learn" title="Build GIS skills with estemsol edu" lead="QGIS, ArcGIS Pro, cartography, spatial analysis and GIS for disaster risk management, taught live online." />
        <div className="mt-6">
          <a href="/estemgis/learn/" className={btnGreen}>See GIS courses</a>
        </div>
      </div>
    </section>
  </GisLayout>
);

mountPage(<Home />);
