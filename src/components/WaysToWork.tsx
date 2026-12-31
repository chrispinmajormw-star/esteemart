import React from 'react';
import { ArrowRight, Briefcase, GraduationCap, Handshake, Map as MapIcon, Users } from 'lucide-react';

// =====================================================================
// Home: the ways people work with estemsol, right under the hero, so every
// visitor (client, student, freelancer, map user, partner) finds their way in.
// =====================================================================

const WAYS = [
  {
    icon: Briefcase,
    title: 'Hire our team',
    text: 'Websites, apps, GIS and maps, management systems, dashboards and design, delivered through a private review room.',
    cta: 'Explore services',
    href: 'services.html',
  },
  {
    icon: GraduationCap,
    title: 'Learn with us',
    text: 'Live online courses in GIS, data, design and digital skills, with assignments and a certificate you can verify.',
    cta: 'Browse courses',
    href: 'training.html',
  },
  {
    icon: Users,
    title: 'Hire or become a freelancer',
    text: 'Reviewed freelancers, clear quotes, and payment held by estemsol until the client approves the work.',
    cta: 'Visit the marketplace',
    href: 'freelancers.html',
  },
  {
    icon: MapIcon,
    title: 'Explore maps and data',
    text: 'EstemGIS: a free Malawi map explorer with open data, AI maps and analysis tools, plus GIS work done for you.',
    cta: 'Open EstemGIS',
    href: 'estemgis/',
  },
  {
    icon: Handshake,
    title: 'Partner with us',
    text: 'Universities, NGOs, companies and communities working with us on training, mapping and digital systems.',
    cta: 'Become a partner',
    href: 'partner.html',
  },
];

export const WaysToWork: React.FC = () => (
  <section aria-labelledby="ways-title" className="py-14 sm:py-20 bg-white">
    <div className="max-w-6xl mx-auto px-5 sm:px-8">
      <h2 id="ways-title" className="font-display font-bold text-[24px] sm:text-[32px] tracking-[-0.02em] text-[#071C41]">
        Five ways to work with estemsol
      </h2>
      <div className="mt-6 sm:mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-px overflow-hidden bg-[#E3ECF6] border border-[#E3ECF6]">
        {WAYS.map(({ icon: Icon, title, text, cta, href }) => (
          <a
            key={title}
            href={href}
            className="group bg-white px-5 py-4 sm:p-6 flex items-center gap-4 sm:flex-col sm:items-start sm:gap-0 hover:bg-[#F7FAFD] transition-colors focus-visible:outline-2 focus-visible:outline-accent focus-visible:-outline-offset-2"
          >
            <span className="w-11 h-11 shrink-0 bg-[#071C41] text-accent-bright grid place-items-center">
              <Icon className="w-5 h-5" />
            </span>
            <span className="min-w-0 flex-1 sm:flex sm:flex-col sm:w-full">
              <span className="block sm:mt-5 font-display font-semibold text-[17px] sm:text-[18px] text-[#071C41]">{title}</span>
              {/* phones: title + link only, to keep the page short */}
              <span className="hidden sm:block mt-2 text-[14.5px] text-slate-600 leading-[1.65] flex-1">{text}</span>
              <span className="mt-0.5 sm:mt-5 inline-flex items-center gap-1.5 text-[14px] font-semibold text-accent-ink">
                {cta}
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </span>
          </a>
        ))}
      </div>
    </div>
  </section>
);
