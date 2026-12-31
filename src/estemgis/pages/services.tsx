import React from 'react';
import { mountPage } from '../../site/mount';
import { GisLayout, SectionHead, btnGold } from '../ui/GisLayout';
import { InquiryForm } from '../ui/blocks';

const SERVICES = [
  { t: 'GIS mapping and cartography', d: 'Clear, print-ready and digital maps for reports, proposals, boards and communities, with proper legends, scales, sources and coordinate systems.' },
  { t: 'Spatial analysis and modelling', d: 'Buffers, overlays, suitability and accessibility analysis, terrain and catchment analysis, and statistics by district, TA or village.' },
  { t: 'Remote sensing', d: 'Land cover and change mapping, vegetation and water indices, and before-and-after imagery from Sentinel-2, Landsat and other open sources.' },
  { t: 'Disaster risk and hazard mapping', d: 'Flood exposure screening, evacuation and preparedness maps, and post-event mapping that separates observed data from modelled estimates.' },
  { t: 'Field data collection', d: 'Mobile GIS forms (KoboToolbox, ODK, QField), enumerator training, GPS point collection and quality checks on the data that comes back.' },
  { t: 'Web maps and dashboards', d: 'Interactive web maps and monitoring dashboards your team and partners can open in a browser, built on open-source tools.' },
  { t: 'Data cleaning and spatial databases', d: 'Fixing projections, geometry errors and attribute tables; PostGIS databases and data standards so your maps stay consistent.' },
  { t: 'GIS training for teams', d: 'Practical QGIS and ArcGIS Pro training for staff, delivered with estemsol edu, using your own data where possible.' },
];

const STEPS = [
  ['Tell us what you need', 'Send the form below. We reply within two working days with questions.'],
  ['Agree the scope', 'We confirm the area, data, outputs, timeline and fee in a written quote.'],
  ['We do the work', 'You see drafts in your estemsol review room and comment before anything is final.'],
  ['Final delivery', 'Maps, data and a short method note with every source and licence listed.'],
];

const Services: React.FC = () => (
  <GisLayout page="services">
    <section className="bg-[#071C41] text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <h1 className="font-display font-extrabold text-[34px] sm:text-[48px] leading-tight">GIS services</h1>
        <p className="mt-4 text-[17px] text-[#C9D7E8] max-w-2xl leading-relaxed">Maps, analysis, field data and web maps for NGOs, government departments, researchers and businesses, from a team based in Blantyre.</p>
        <a href="#start" className={`mt-7 ${btnGold}`}>Request a quote</a>
      </div>
    </section>
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
      <ul className="grid sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[#D6E4F3] border border-[#D6E4F3]">
        {SERVICES.map((s) => (
          <li key={s.t} className="bg-white p-6">
            <h2 className="font-display font-bold text-[17px] text-[#071C41] leading-snug">{s.t}</h2>
            <p className="mt-2 text-[14.5px] text-[#52627A] leading-relaxed">{s.d}</p>
          </li>
        ))}
      </ul>
    </section>
    <section className="bg-white border-y border-[#D6E4F3]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <SectionHead kicker="How it works" title="From request to final maps" />
        <ol className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="border-t-2 border-accent pt-4">
              <span className="font-display font-bold text-accent-bright text-[15px]">Step {i + 1}</span>
              <h3 className="mt-1 font-display font-bold text-[17px] text-[#071C41]">{t}</h3>
              <p className="mt-2 text-[14.5px] text-[#52627A] leading-relaxed">{d}</p>
            </li>
          ))}
        </ol>
        <p className="mt-8 text-[14px] text-[#52627A] max-w-3xl">Our <a href="/terms.html?d=web" className="underline">terms</a> cover ownership, data licences and payment. Maps and measurements from EstemGIS are not land surveys and have no legal standing for boundaries.</p>
      </div>
    </section>
    <section id="start" className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16 scroll-mt-20">
      <SectionHead kicker="Request a quote" title="Tell us about your project" lead="The more you tell us about the area, the data you have and the decision the maps will support, the more useful our reply will be." />
      <div className="mt-6"><InquiryForm sourcePage="services" /></div>
    </section>
  </GisLayout>
);

mountPage(<Services />);
