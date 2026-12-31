import React from 'react';
import { ArrowRight } from 'lucide-react';
import { DIVISIONS, DivisionLogo, type Division } from '../site/DivisionLogo';

// =====================================================================
// "One company, four divisions": each with its logo, what it does and a
// way in. Each card is marked by its own division colour.
// =====================================================================

const CARDS: { d: Division; what: string; text: string; links: [string, string][] }[] = [
  {
    d: 'web',
    what: 'Consultancy and projects',
    text: 'Websites, mobile apps, management systems, dashboards, graphics design and GIS projects, delivered through a private review room with written quotes.',
    links: [['services.html', 'Our services'], ['portfolio.html', 'Our work']],
  },
  {
    d: 'edu',
    what: 'Training academy',
    text: 'Live online courses and workshops in GIS, remote sensing, data, design, digital technology and AI, with assignments and certificates you can verify.',
    links: [['training.html', 'Browse courses'], ['training.html#corporate', 'For organisations']],
  },
  {
    d: 'market',
    what: 'Freelancer marketplace',
    text: 'Reviewed freelancers, clear quotes and protected payment held by estemsol until the client approves the work. Clients post projects on the Joboard.',
    links: [['freelancers.html', 'Find freelancers'], ['jobs.html', 'Joboard']],
  },
  {
    d: 'gis',
    what: 'Geospatial division',
    text: 'A free Malawi map explorer with open data, an AI map maker and analysis tools, your own data on the map, and GIS work done for you. Every layer shows its source.',
    links: [['estemgis/explore/', 'Open the explorer'], ['estemgis/services/', 'GIS services']],
  },
];

export const DivisionsSection: React.FC<{ title?: string }> = ({ title = 'One company, four divisions' }) => (
  <section aria-labelledby="divisions-title" className="py-14 sm:py-20 bg-[#F7FAFD] border-y border-[#E3ECF6]">
    <div className="max-w-6xl mx-auto px-5 sm:px-8">
      <h2 id="divisions-title" className="font-display font-bold text-[24px] sm:text-[32px] tracking-[-0.02em] text-[#071C41]">{title}</h2>
      <p className="mt-2 max-w-2xl text-[15.5px] text-slate-600 leading-relaxed">One account works across all of them, and each has its own part of our Terms of Service.</p>
      <ul className="mt-8 grid sm:grid-cols-2 gap-5">
        {CARDS.map(({ d, what, text, links }) => (
          <li key={d} className="bg-white border border-[#E3ECF6] border-t-4 p-6 flex flex-col" style={{ borderTopColor: DIVISIONS[d].color }}>
            <DivisionLogo division={d} className="h-8 w-auto self-start" />
            <p className="mt-4 text-[13px] font-semibold text-slate-500">{what}</p>
            <p className="mt-1.5 text-[15px] text-slate-600 leading-[1.65] flex-1">{text}</p>
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
              {links.map(([href, label]) => (
                <a key={href} href={href} className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#071C41] hover:underline underline-offset-2">
                  {label} <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </a>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </div>
  </section>
);
