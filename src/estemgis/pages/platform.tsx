import React from 'react';
import { mountPage } from '../../site/mount';
import { GisLayout, SectionHead } from '../ui/GisLayout';
import { SourceStatus } from '../ui/blocks';

type St = 'Available' | 'Needs sign-in' | 'Planned';
const CAPS: { area: string; items: [string, St, string][] }[] = [
  { area: 'Map and layers', items: [
    ['Basemaps: streets, humanitarian, light, dark, terrain, satellite, Sentinel-2 cloudless', 'Available', 'All free with no API key: OpenStreetMap, Humanitarian OSM, OpenTopoMap, Esri, EOX'],
    ['Malawi boundaries: country, regions, 28 districts, 245 TA areas', 'Available', 'Bundled geoBoundaries files, work offline'],
    ['Layer order, opacity, legends, source and licence for every layer', 'Available', ''],
    ['NASA daily imagery and vegetation index by date', 'Available', 'NASA GIBS'],
    ['Land cover 2020 and 2021, surface water 1984–2021', 'Available', 'ESA WorldCover, JRC'],
    ['OpenStreetMap health, schools, roads, buildings for the area in view', 'Available', 'Overpass API, loads when zoomed in'],
  ] },
  { area: 'Data', items: [
    ['MASDAP search and WMS layers with feature details', 'Available', 'Depends on MASDAP being online'],
    ['HDX and NASA Earthdata search', 'Available', 'NASA downloads need a free Earthdata login'],
    ['Your files: GeoJSON, KML, GPX, CSV, zipped shapefile, GeoTIFF', 'Available', 'Read in your browser, never uploaded'],
    ['Services: WMS, XYZ, ArcGIS REST, WFS / OGC API Features, COG', 'Available', 'The service must allow browser access'],
    ['GeoPackage, KMZ, file geodatabase', 'Planned', 'Convert to GeoJSON or shapefile for now'],
    ['Sentinel-2 scene search (footprints)', 'Available', 'Copernicus Data Space; imagery download needs an account'],
    ['OpenTopography high-resolution elevation', 'Needs sign-in', 'Requires an API key held on the server'],
  ] },
  { area: 'Tools', items: [
    ['Distance and area (geodesic), drawing, GeoJSON export', 'Available', ''],
    ['Buffer, features in an area, overlap, summary by district or TA with CSV', 'Available', 'Runs on the features loaded on the map'],
    ['Point elevation and elevation profiles', 'Available', 'Terrain Tiles (SRTM-based), approximate'],
    ['Coordinates: decimal, DMS, UTM 36S; go to a point', 'Available', ''],
    ['Share link, save maps (device or account), PNG export, print', 'Available', 'Some outside layers block PNG export'],
    ['Travel-time (road network) analysis', 'Planned', ''],
    ['Flood hazard modelling and forecasts', 'Planned', 'Not offered: we will only add validated models with clear labels'],
  ] },
];
const tone: Record<St, string> = { Available: 'bg-[#E7F3EC] text-[#14532D]', 'Needs sign-in': 'bg-[#FBF3E2] text-[#6B4A06]', Planned: 'bg-[#EEF0EF] text-[#33415C]' };

const Platform: React.FC = () => (
  <GisLayout page="platform">
    <section className="bg-[#071C41] text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <h1 className="font-display font-extrabold text-[34px] sm:text-[48px] leading-tight">The platform</h1>
        <p className="mt-4 text-[17px] text-[#C9D7E8] max-w-2xl leading-relaxed">What the EstemGIS explorer can do today, what needs an account, and what is still planned. Nothing on this list is a mock-up.</p>
      </div>
    </section>
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-10">
      {CAPS.map((g) => (
        <div key={g.area}>
          <h2 className="font-display font-bold text-[22px] text-[#071C41] mb-4">{g.area}</h2>
          <div className="border border-[#D6E4F3] bg-white overflow-x-auto">
            <table className="w-full text-[14.5px] min-w-[600px]">
              <thead className="bg-[#F2F6FB] text-left">
                <tr><th scope="col" className="px-4 py-2.5 font-semibold">Capability</th><th scope="col" className="px-4 py-2.5 font-semibold w-36">Status</th><th scope="col" className="px-4 py-2.5 font-semibold">Notes</th></tr>
              </thead>
              <tbody>
                {g.items.map(([c, st, n]) => (
                  <tr key={c} className="border-t border-[#E3EBF5]">
                    <td className="px-4 py-2.5">{c}</td>
                    <td className="px-4 py-2.5"><span className={`px-2 py-0.5 text-[12.5px] font-semibold ${tone[st]}`}>{st}</span></td>
                    <td className="px-4 py-2.5 text-[#52627A]">{n}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </section>
    <section className="bg-white border-y border-[#D6E4F3]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 grid lg:grid-cols-2 gap-10">
        <div>
          <SectionHead kicker="Under the hood" title="How it is built" />
          <ul className="mt-6 space-y-2 text-[15px] text-[#1F2E4A] list-disc pl-5">
            <li>OpenLayers in the browser, in Web Mercator (EPSG:3857) for display; measurements are geodesic on WGS84.</li>
            <li>Analysis with Turf.js and coordinate conversion with proj4, all on your device.</li>
            <li>Services that block browsers are reached through a small estemsol proxy that only forwards to a fixed list of public hosts. It adds no keys and does not bypass any sign-in.</li>
            <li>We follow the OpenStreetMap tile and Nominatim policies: place search runs only when you press Enter, at most once a second.</li>
            <li>Saved maps and project requests are stored in estemsol’s database with row-level security.</li>
          </ul>
        </div>
        <div>
          <SectionHead kicker="Not universal" title="What EstemGIS is not" />
          <p className="mt-6 text-[15px] leading-relaxed text-[#1F2E4A]">EstemGIS does not hold copies of every geographic database, and it does not have special access to restricted government data. It connects to the open services listed below, shows what they publish, and tells you when they are not responding.</p>
        </div>
      </div>
    </section>
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
      <SectionHead kicker="Live" title="Connected services" />
      <div className="mt-6"><SourceStatus compact /></div>
    </section>
  </GisLayout>
);

mountPage(<Platform />);
