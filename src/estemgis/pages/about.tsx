import React from 'react';
import { mountPage } from '../../site/mount';
import { GisLayout, SectionHead, btnGreen } from '../ui/GisLayout';
import { POSITIONING, TAGLINE } from '../brand';

const PRINCIPLES = [
  ['Show the source', 'Every layer carries its publisher, date, licence and limitations. If you cannot trace it, we do not show it.'],
  ['Say what kind of data it is', 'Observed, modelled, community-mapped or worked out in your browser: the label is always visible.'],
  ['Be honest when a service is down', 'Government and research services go offline. The explorer tells you, rather than showing stale or invented results.'],
  ['Open first', 'We build on open data and open-source software so Malawian institutions can keep and reuse what we make.'],
];

const About: React.FC = () => (
  <GisLayout page="about">
    <section className="bg-[#071C41] text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <p className="text-[14px] font-semibold text-accent-bright">{TAGLINE}</p>
        <h1 className="mt-3 font-display font-extrabold text-[34px] sm:text-[48px] leading-tight max-w-3xl">About EstemGIS</h1>
        <p className="mt-4 text-[17px] text-[#C9D7E8] max-w-2xl leading-relaxed">{POSITIONING}</p>
      </div>
    </section>
    <section className="max-w-3xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-5 text-[16.5px] leading-relaxed text-[#1F2E4A]">
      <p>EstemGIS is the geospatial division of estemsol, a Malawian company that also runs estemsol edu (training) and estemart (a freelancer marketplace). It brings together a public map explorer for Malawi and a GIS practice that makes maps and analysis for organisations.</p>
      <p>Good spatial data about Malawi exists, in MASDAP, in national statistics, in OpenStreetMap and in global satellite records, but it is scattered, often hard to open without desktop GIS software, and easy to misread. The explorer puts it in one place that works in a browser, including on a phone, and keeps the context next to every layer.</p>
      <p>The practice is led by people trained in earth sciences and cartography and working in disaster risk management, which is why flood preparedness is the first theme we built.</p>
    </section>
    <section className="bg-white border-y border-[#D6E4F3]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <SectionHead kicker="How we work" title="Principles" />
        <ul className="mt-8 grid sm:grid-cols-2 gap-px bg-[#D6E4F3] border border-[#D6E4F3]">
          {PRINCIPLES.map(([t, d]) => (
            <li key={t} className="bg-white p-6">
              <h3 className="font-display font-bold text-[18px] text-[#071C41]">{t}</h3>
              <p className="mt-2 text-[15px] text-[#52627A] leading-relaxed">{d}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 flex flex-wrap gap-3">
      <a href="/estemgis/explore/" className={btnGreen}>Open the explorer</a>
      <a href="/estemgis/platform/" className="inline-flex items-center px-5 py-3 border border-[#071C41] text-[#071C41] font-semibold text-[15px] hover:bg-[#071C41] hover:text-white">How the platform works</a>
      <a href="/index.html" className="inline-flex items-center px-5 py-3 border border-[#071C41] text-[#071C41] font-semibold text-[15px] hover:bg-[#071C41] hover:text-white">About estemsol</a>
    </section>
  </GisLayout>
);

mountPage(<About />);
