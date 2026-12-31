import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { mountPage } from '../../site/mount';
import { GisLayout, SectionHead, btnGreen } from '../ui/GisLayout';
import { PRESETS } from '../explore/state';
import { layerById } from '../data/layers';
import { supabase } from '../../lib/supabase';

interface LiveProject { id: string; name: string; org_name: string; description: string; sites: number; completed: number; in_progress: number; avg_progress: number | null; updated_at: string; project: { programme?: string; sector?: string } }

/** project maps organisations have made public on EstemGIS (their own information, not checked by EstemGIS) */
const LiveProjects: React.FC = () => {
  const [list, setList] = useState<LiveProject[] | null>(null);
  useEffect(() => {
    if (!supabase) return setList([]);
    supabase.rpc('gis_public_projects').then(({ data, error }) => setList(error ? [] : ((data as LiveProject[]) || [])));
  }, []);
  return (
    <section className="bg-white border-t border-[#D6E4F3]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <SectionHead title="Live project maps" lead="NGOs, government agencies and companies show where their programmes are working and how far each site has got. Each map is kept by the organisation and its field staff; EstemGIS hosts it and has not checked it." />
        {list === null ? <p className="mt-6 text-[14px] text-[#52627A]">Loading…</p> : list.length === 0 ? (
          <p className="mt-6 text-[15px] text-[#52627A]">None are public yet.</p>
        ) : (
          <ul className="mt-6 grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {list.map((x) => (
              <li key={x.id} className="border border-[#D6E4F3] flex flex-col">
                <a href={`/estemgis/project/?id=${x.id}`} className="p-5 flex-1 hover:bg-[#F7FAFD]">
                  <p className="text-[12.5px] font-semibold text-accent-ink">{x.org_name || 'An organisation on EstemGIS'}</p>
                  <h3 className="mt-1 font-display font-bold text-[17px] text-[#071C41] leading-snug">{x.name}</h3>
                  {(x.project?.programme || x.project?.sector) && <p className="mt-1 text-[13.5px] text-[#52627A]">{[x.project.programme, x.project.sector].filter(Boolean).join(' · ')}</p>}
                  <p className="mt-3 text-[13px] text-[#33415C]">{x.sites} {x.sites === 1 ? 'site' : 'sites'} · {x.completed} completed · {x.in_progress} in progress{x.avg_progress !== null ? ` · ${x.avg_progress}% average progress` : ''}</p>
                </a>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-6 text-[14px] text-[#52627A]">Running a programme? <a className="font-semibold text-accent-ink underline" href="/estemgis/explore/?tab=mydata">Make a project map</a> in My data, invite your field team and share its page or put it on your website.</p>
      </div>
    </section>
  );
};

const Projects: React.FC = () => (
  <GisLayout page="projects">
    <section className="bg-[#071C41] text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <h1 className="font-display font-extrabold text-[34px] sm:text-[48px] leading-tight">Projects and demonstrations</h1>
        <p className="mt-4 text-[17px] text-[#C9D7E8] max-w-2xl leading-relaxed">Open-data maps you can open and use now. Each one is built only from public sources, listed with every layer. Client work will be added here when clients agree to it being shown.</p>
      </div>
    </section>
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
      <ul className="grid md:grid-cols-2 gap-6">
        {PRESETS.map((p) => (
          <li key={p.id} className="bg-white border border-[#D6E4F3] flex flex-col">
            <div className="p-6 flex-1">
              <p className="text-[12.5px] font-semibold text-accent-ink">Open-data demonstration</p>
              <h2 className="mt-1 font-display font-bold text-[20px] text-[#071C41] leading-snug">{p.title}</h2>
              <p className="mt-2 text-[15px] text-[#52627A] leading-relaxed">{p.summary}</p>
              <h3 className="mt-4 text-[13px] font-semibold text-[#33415C]">Layers and sources</h3>
              <ul className="mt-1.5 space-y-0.5 text-[13.5px] text-[#52627A]">
                {p.layers.map((id) => {
                  const l = layerById(id);
                  return l ? <li key={id}>{l.title} <span className="text-[#8A9AB3]">({l.attribution})</span></li> : null;
                })}
              </ul>
            </div>
            <a href={`/estemgis/explore/?preset=${p.id}`} className="flex items-center justify-between px-6 py-3.5 border-t border-[#D6E4F3] font-semibold text-[#071C41] hover:bg-[#F2F6FB]">
              Open this map <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </section>
    <LiveProjects />
    <section className="bg-white border-t border-[#D6E4F3]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <SectionHead title="Have a project like these?" lead="We can extend any of these maps with your own data, field collection and analysis." />
        <a href="/estemgis/services/#start" className={`mt-6 ${btnGreen}`}>Start a project</a>
      </div>
    </section>
  </GisLayout>
);

mountPage(<Projects />);
