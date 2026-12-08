import React from 'react';
import {
  Globe,
  Smartphone,
  Map,
  Building2,
  BarChart3,
  Palette,
  BrainCircuit,
  GraduationCap,
  ArrowUpRight,
} from 'lucide-react';

interface ConsultancyAreasProps {
  onOpenInquiry: (presetPackage?: string) => void;
}

const AREAS = [
  {
    icon: Globe,
    title: 'Websites & Web Platforms',
    summary: 'Custom business websites, portals, and web applications engineered for speed, clarity, and growth.',
    inquiryKey: 'Websites & Web Platforms',
  },
  {
    icon: Smartphone,
    title: 'Mobile Applications',
    summary: 'Android and cross-platform mobile apps built for field operations, customers, and digital services.',
    inquiryKey: 'Mobile App Development',
  },
  {
    icon: Map,
    title: 'Map Creation & GIS Systems',
    summary: 'Spatial data analysis, custom cartography, interactive web maps, and GIS decision-support tools.',
    inquiryKey: 'Map Creation & GIS Systems',
  },
  {
    icon: Building2,
    title: 'Organisation Management Systems',
    summary: 'Tailored HR, inventory, member, school, or workflow systems designed around how your team works.',
    inquiryKey: 'Organisation Management System',
  },
  {
    icon: BarChart3,
    title: 'Dashboards & Analytics',
    summary: 'Live operational and executive dashboards turning raw organisational data into clear decisions.',
    inquiryKey: 'Dashboards & Analytics',
  },
  {
    icon: Palette,
    title: 'Graphics & Brand Design',
    summary: 'Custom logos, visual identities, packaging, flyers, and campaign collateral that build instant trust.',
    inquiryKey: 'Graphics & Brand Design',
  },
  {
    icon: BrainCircuit,
    title: 'IT & AI Trainings',
    summary: 'Practical, hands-on workshops for teams and professionals on modern IT tools, automation, and applied AI.',
    inquiryKey: 'IT & AI Training',
  },
  {
    icon: GraduationCap,
    title: 'Mentorship & Advisory',
    summary: '1-on-1 technical mentorship, project architecture reviews, and digital transformation guidance.',
    inquiryKey: 'Mentorship & Advisory',
  },
];

export const ConsultancyAreas: React.FC<ConsultancyAreasProps> = ({ onOpenInquiry }) => {
  return (
    <section id="consultancy" className="py-16 sm:py-24 bg-[#F8FBFF] border-y border-sky-100/70">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-block px-3.5 py-1 rounded-full bg-[#EBF4FF] text-[#1E88E5] text-xs font-semibold border border-[#CDE3FE]">
              Consultancy Practice Areas
            </span>
            <h2 className="mt-3 font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#0B1220]">
              More than graphics—complete digital, spatial &amp; AI solutions
            </h2>
            <p className="mt-3 text-sm sm:text-[15px] text-slate-500 leading-relaxed">
              Engage us for any of the services below on a clear project fee or retainer basis.
            </p>
          </div>
          <a
            href="services.html"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E88E5] hover:text-[#0B1220] transition-colors shrink-0"
          >
            Explore all services
            <ArrowUpRight className="w-4 h-4" />
          </a>
        </div>

        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {AREAS.map(({ icon: Icon, title, summary, inquiryKey }) => (
            <div
              key={title}
              className="group bg-white rounded-3xl p-6 border border-slate-200/80 shadow-card hover:shadow-float hover:-translate-y-0.5 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="w-11 h-11 rounded-2xl bg-[#EBF4FF] text-[#1E88E5] flex items-center justify-center group-hover:bg-[#1E88E5] group-hover:text-white transition-colors">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="mt-4 font-display font-bold text-base text-[#0B1220] leading-snug">
                  {title}
                </h3>
                <p className="mt-2 text-xs text-slate-500 leading-relaxed">{summary}</p>
              </div>

              {inquiryKey === 'IT & AI Training' || inquiryKey === 'Mentorship & Advisory' ? (
                <a
                  href="training.html#booking-calendar"
                  className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-[#1E88E5] hover:text-[#0B1220] transition-colors"
                >
                  Book Session / Calendar
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenInquiry(inquiryKey)}
                  className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-[#1E88E5] hover:text-[#0B1220] transition-colors cursor-pointer"
                >
                  Request Consultation
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
