import React from 'react';
import { ArrowRight } from 'lucide-react';
import { mountPage } from '../../site/mount';
import { GisLayout, SectionHead, btnGreen } from '../ui/GisLayout';
import { PRESETS } from '../explore/state';
import { layerById } from '../data/layers';

const Projects: React.FC = () => (
  <GisLayout page="projects">
    <section className="bg-[#123B2A] text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <h1 className="font-display font-extrabold text-[34px] sm:text-[48px] leading-tight">Projects and demonstrations</h1>
        <p className="mt-4 text-[17px] text-[#C7D6CD] max-w-2xl leading-relaxed">Open-data maps you can open and use now. Each one is built only from public sources, listed with every layer. Client work will be added here when clients agree to it being shown.</p>
      </div>
    </section>
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
      <ul className="grid md:grid-cols-2 gap-6">
        {PRESETS.map((p) => (
          <li key={p.id} className="bg-white border border-[#C9D4CE] flex flex-col">
            <div className="p-6 flex-1">
              <p className="text-[12.5px] font-semibold text-[#2E8B57]">Open-data demonstration</p>
              <h2 className="mt-1 font-display font-bold text-[20px] text-[#123B2A] leading-snug">{p.title}</h2>
              <p className="mt-2 text-[15px] text-[#55635C] leading-relaxed">{p.summary}</p>
              <h3 className="mt-4 text-[13px] font-semibold text-[#3B4642]">Layers and sources</h3>
              <ul className="mt-1.5 space-y-0.5 text-[13.5px] text-[#55635C]">
                {p.layers.map((id) => {
                  const l = layerById(id);
                  return l ? <li key={id}>{l.title} <span className="text-[#8A9893]">({l.attribution})</span></li> : null;
                })}
              </ul>
            </div>
            <a href={`/estemgis/explore/?preset=${p.id}`} className="flex items-center justify-between px-6 py-3.5 border-t border-[#C9D4CE] font-semibold text-[#123B2A] hover:bg-[#F2F6F3]">
              Open this map <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </section>
    <section className="bg-white border-t border-[#C9D4CE]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <SectionHead title="Have a project like these?" lead="We can extend any of these maps with your own data, field collection and analysis." />
        <a href="/estemgis/services/#start" className={`mt-6 ${btnGreen}`}>Start a project</a>
      </div>
    </section>
  </GisLayout>
);

mountPage(<Projects />);
