import React, { useEffect, useMemo, useState } from 'react';
import {
  Globe,
  Smartphone,
  Map,
  Building2,
  BarChart3,
  Palette,
  BrainCircuit,
  GraduationCap,
  ArrowUpRight, ArrowRight,
  CheckCircle2,
  ExternalLink,
  ImageIcon,
  Layers,
} from 'lucide-react';
import { useSiteContent } from '../lib/SiteContentContext';
import { projectUrl } from '../site/pages';
import { GraphicsServiceTabs } from './GraphicsServiceTabs';
import { GRAPHICS_SERVICES, isGraphicsCategory } from '../data/graphicsServices';
import { SERVICE_RATES } from './PricingSection';

interface ConsultancyAreasProps {
  onOpenInquiry: (presetPackage?: string) => void;
  /** grid: the service cards (home). detail: one service at a time with what's included, prices and work (services page) */
  mode?: 'grid' | 'detail';
}

const PRICING_TAB_FOR: Record<string, string> = {
  websites: 'websites',
  mobile: 'mobile',
  gis: 'gis',
  management: 'systems',
  dashboards: 'dashboards',
  graphics: 'graphics',
  training: 'training',
  mentorship: 'training',
};

// typical price range per service (same order as the Service Rate Guide on the pricing page)
const RATE_FOR: Record<string, string> = Object.fromEntries(
  ['websites', 'mobile', 'gis', 'management', 'dashboards', 'graphics', 'training', 'mentorship'].map((id, i) => [id, SERVICE_RATES[i]?.range ?? ''])
);

interface AreaDef {
  id: string;
  icon: React.ElementType;
  title: string;
  summary: string;
  inquiryKey: string;
  projectCategory: string;
  keywords: string[];
  specificWork: string[];
  /** a division that specialises in this area */
  division?: { href: string; label: string; text: string };
}

const AREAS: AreaDef[] = [
  {
    id: 'websites',
    icon: Globe,
    title: 'Websites & Web Platforms',
    summary: 'Custom business websites, portals, and web applications engineered for speed, clarity, and growth.',
    inquiryKey: 'Websites & Web Platforms',
    projectCategory: 'Websites & Web Apps',
    keywords: ['web', 'website', 'portal', 'platform'],
    specificWork: [
      'Responsive corporate, NGO, and consultancy websites',
      'Custom client portals, booking flows, and CMS dashboards',
      'Fast static & cloud-hosted web applications with SEO setup',
      'Domain, SSL, analytics, and ongoing maintenance support',
    ],
  },
  {
    id: 'mobile',
    icon: Smartphone,
    title: 'Mobile Applications',
    summary: 'Android and cross-platform mobile apps built for field operations, customers, and digital services.',
    inquiryKey: 'Mobile App Development',
    projectCategory: 'Mobile Apps',
    keywords: ['mobile', 'android', 'ios', 'app'],
    specificWork: [
      'Android & cross-platform customer and service apps',
      'Offline-ready field data collection & survey apps',
      'Push notifications, authentication & cloud sync',
      'Play Store packaging, testing & release support',
    ],
  },
  {
    id: 'gis',
    icon: Map,
    title: 'Map Creation & GIS Systems',
    summary: 'Spatial data analysis, custom cartography, interactive web maps, and GIS decision-support tools.',
    inquiryKey: 'Map Creation & GIS Systems',
    projectCategory: 'GIS & Mapping',
    keywords: ['gis', 'map', 'spatial', 'qgis', 'mapping'],
    specificWork: [
      'Thematic cartography, project area & boundary maps',
      'Interactive web GIS portals for field & planning teams',
      'Spatial data cleaning, digitizing & shapefile/GeoJSON prep',
      'QGIS workflows, GPS survey integration & spatial analysis',
    ],
    division: {
      href: 'estemgis/',
      label: 'Visit EstemGIS',
      text: 'EstemGIS, our geospatial division, also runs a free Malawi map explorer with open data, an AI map maker and analysis tools you can try before you commission work.',
    },
  },
  {
    id: 'management',
    icon: Building2,
    title: 'Organisation Management Systems',
    summary: 'Tailored HR, inventory, member, school, or workflow systems designed around how your team works.',
    inquiryKey: 'Organisation Management System',
    projectCategory: 'Management Systems',
    keywords: ['management', 'system', 'suite', 'hr', 'inventory', 'school', 'workflow'],
    specificWork: [
      'Staff, member, student, and client record management',
      'Inventory, procurement, invoicing & approval workflows',
      'Role-based access control & audit-ready activity logs',
      'Automated PDF/Excel reporting & cloud database backups',
    ],
  },
  {
    id: 'dashboards',
    icon: BarChart3,
    title: 'Dashboards & Analytics',
    summary: 'Live operational and executive dashboards turning raw organisational data into clear decisions.',
    inquiryKey: 'Dashboards & Analytics',
    projectCategory: 'Dashboards & Analytics',
    keywords: ['dashboard', 'analytics', 'kpi', 'data', 'report'],
    specificWork: [
      'Executive KPI scorecards & real-time operational views',
      'Automated data pipelines from spreadsheets & databases',
      'Interactive charts, filters & drill-down reporting',
      'Scheduled summary exports for leadership & donors',
    ],
  },
  {
    id: 'graphics',
    icon: Palette,
    title: 'Graphics Designing',
    summary: 'Custom logos, visual identities, packaging, flyers, and campaign collateral that build instant trust.',
    inquiryKey: 'Graphics Designing',
    projectCategory: 'Graphics & Branding',
    keywords: ['graphics', 'brand', 'logo', 'packaging', 'design', 'print'],
    specificWork: [
      'Custom logos, typography & complete brand identity kits',
      'Product packaging, labels & print-ready collateral',
      'Social media campaign visuals, flyers & company profiles',
      'Editable source files & brand usage guidelines',
    ],
  },
  {
    id: 'training',
    icon: BrainCircuit,
    title: 'IT & AI Trainings',
    summary: 'Practical, hands-on workshops for teams and professionals on modern IT tools, automation, and applied AI.',
    inquiryKey: 'IT & AI Training',
    projectCategory: 'IT & AI Training',
    keywords: ['training', 'ai', 'workshop', 'bootcamp', 'automation'],
    specificWork: [
      'Applied AI & prompt workflows for daily team productivity',
      'QGIS, web mapping & spatial data bootcamps',
      'Modern web systems, Excel/data & dashboard workshops',
      'Custom in-house corporate & NGO team upskilling',
    ],
  },
  {
    id: 'mentorship',
    icon: GraduationCap,
    title: 'Mentorship & Advisory',
    summary: '1-on-1 technical mentorship, project architecture reviews, and digital transformation guidance.',
    inquiryKey: 'Mentorship & Advisory',
    projectCategory: 'IT & AI Training',
    keywords: ['mentorship', 'advisory', 'coaching', 'review'],
    specificWork: [
      '1-on-1 coaching for developers, analysts & founders',
      'System architecture, tech stack & vendor selection reviews',
      'Digital transformation roadmaps for growing organisations',
      'Hands-on code, GIS, or AI workflow troubleshooting',
    ],
  },
];

type ServiceTab = 'request' | 'view';

export const ConsultancyAreas: React.FC<ConsultancyAreasProps> = ({ onOpenInquiry, mode = 'grid' }) => {
  const { content } = useSiteContent();
  const [activeTab, setActiveTab] = useState<ServiceTab>(mode === 'detail' ? 'view' : 'request');
  const [selectedAreaId, setSelectedAreaId] = useState<string>(AREAS[0]!.id);
  const [graphicsTab, setGraphicsTab] = useState<string>(GRAPHICS_SERVICES[0]!.id);

  // Deep links: services.html#graphics-logos, #graphics-flyers, … or #view-websites
  useEffect(() => {
    if (mode !== 'detail') return;
    const apply = () => {
      const h = decodeURIComponent(window.location.hash.slice(1));
      const g = h.match(/^graphics-(.+)$/);
      if (g && GRAPHICS_SERVICES.some((x) => x.id === g[1])) {
        setSelectedAreaId('graphics');
        setGraphicsTab(g[1]!);
        setActiveTab('view');
      } else if (h === 'graphics' || AREAS.some((a) => `view-${a.id}` === h)) {
        setSelectedAreaId(h === 'graphics' ? 'graphics' : h.slice(5));
        setActiveTab('view');
      } else return;
      document.getElementById('consultancy')?.scrollIntoView({ behavior: 'smooth' });
    };
    apply();
    window.addEventListener('hashchange', apply);
    return () => window.removeEventListener('hashchange', apply);
  }, [mode]);

  const selectedArea = useMemo(
    () => AREAS.find((a) => a.id === selectedAreaId) ?? AREAS[0]!,
    [selectedAreaId]
  );

  const matchingProjects = useMemo(() => {
    const cat = selectedArea.projectCategory.toLowerCase();
    return content.projects.filter(
      (p) =>
        // graphics work only shows under Graphics Designing
        (selectedArea.id === 'graphics' || !isGraphicsCategory(p.category)) &&
        (p.category.toLowerCase() === cat ||
        (selectedArea.id === 'graphics' && isGraphicsCategory(p.category)) ||
        selectedArea.keywords.some(
          (kw) =>
            p.category.toLowerCase().includes(kw) ||
            p.title.toLowerCase().includes(kw) ||
            p.tagline.toLowerCase().includes(kw)
        ))
    );
  }, [content.projects, selectedArea]);

  const matchingSystems = useMemo(() => {
    return content.settings.liveSystems.filter(
      (sys) =>
        sys.name &&
        selectedArea.keywords.some(
          (kw) =>
            sys.category.toLowerCase().includes(kw) ||
            sys.name.toLowerCase().includes(kw) ||
            sys.description.toLowerCase().includes(kw)
        )
    );
  }, [content.settings.liveSystems, selectedArea]);

  const openViewFor = (areaId: string, graphicsId?: string) => {
    // on the home page, open the service on the Services page
    if (mode === 'grid') {
      window.location.href = `services.html#${graphicsId ? `graphics-${graphicsId}` : `view-${areaId}`}`;
      return;
    }
    setSelectedAreaId(areaId);
    if (graphicsId) setGraphicsTab(graphicsId);
    setActiveTab('view');
    document.getElementById('consultancy')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section id="consultancy" className="py-16 sm:py-24 bg-[#F8FBFF] border-y border-sky-100/70">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <h2 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#071C41]">
              {mode === 'detail' ? 'Explore each service' : 'Digital, spatial and AI solutions'}
            </h2>
            <p className="mt-3 text-[15px] sm:text-base text-slate-600 leading-relaxed">
              {mode === 'detail'
                ? 'Choose a service to see what\u2019s included, typical prices, and work we have delivered.'
                : 'Request a quote for any service, or open it to see what\u2019s included and work we have delivered.'}
            </p>
          </div>

        </div>

        {/* TAB 1: REQUEST */}
        {activeTab === 'request' && (
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {AREAS.map(({ id, icon: Icon, title, summary, inquiryKey }) => (
              <div
                key={id}
                className="group bg-white p-5 sm:p-6 border border-slate-200/80 shadow-card hover:shadow-float hover:-translate-y-0.5 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="w-11 h-11 bg-accent-soft text-accent-ink flex items-center justify-center group-hover:bg-accent group-hover:text-on-accent transition-colors">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="mt-4 font-display font-bold text-base text-[#071C41] leading-snug">
                    {title}
                  </h3>
                  <p className="mt-2 text-[13.5px] text-slate-600 leading-relaxed line-clamp-2 sm:line-clamp-none">{summary}</p>
                  {id === 'graphics' && mode === 'detail' && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {GRAPHICS_SERVICES.map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => openViewFor('graphics', g.id)}
                          className="px-2.5 py-1 bg-[#F8FBFF] border border-sky-100 text-[10.5px] font-semibold text-[#071C41] hover:border-accent hover:text-accent-ink transition-colors cursor-pointer"
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 sm:mt-5 pt-3 sm:pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                  {id === 'training' ? (
                    <a href="training.html" className="inline-flex items-center gap-1 text-[13px] font-bold text-accent-ink hover:text-[#071C41] transition-colors">
                      See courses
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenInquiry(inquiryKey)}
                      className="inline-flex items-center gap-1 text-[13px] font-bold text-accent-ink hover:text-[#071C41] transition-colors cursor-pointer"
                    >
                      Request a quote
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openViewFor(id)}
                    className="text-[13px] font-semibold text-slate-500 hover:text-[#071C41] transition-colors cursor-pointer"
                  >
                    Details
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TAB 2: VIEW SERVICE */}
        {activeTab === 'view' && (
          <div className="mt-10 space-y-8">
            {/* Service Selector Pills */}
            <div className="flex flex-wrap gap-2">
              {AREAS.map((area) => {
                const Icon = area.icon;
                const active = area.id === selectedArea.id;
                return (
                  <button
                    key={area.id}
                    type="button"
                    onClick={() => setSelectedAreaId(area.id)}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border transition-all cursor-pointer ${
                      active
                        ? 'bg-[#071C41] text-white border-[#071C41] shadow-sm'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-sky-300 hover:text-[#071C41]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-[#38BDF8]' : 'text-accent-ink'}`} />
                    {area.title}
                  </button>
                );
              })}
            </div>

            {/* Selected Service Detail Card */}
            <div className="bg-white border border-slate-200/80 shadow-card p-6 sm:p-8">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 pb-6 border-b border-slate-100">
                <div className="flex items-start gap-4 max-w-2xl">
                  <div className="w-12 h-12 bg-accent-soft text-accent-ink flex items-center justify-center shrink-0">
                    <selectedArea.icon className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-display font-extrabold text-2xl text-[#071C41]">
                      {selectedArea.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">
                      {selectedArea.summary}
                    </p>
                  </div>
                </div>

                <div className="shrink-0 self-start flex flex-col items-start md:items-end gap-2">
                  {RATE_FOR[selectedArea.id] && (
                    <p className="text-[13px] text-slate-500 md:text-right">
                      Typical investment
                      <span className="block font-display font-bold text-[17px] text-[#071C41]">{RATE_FOR[selectedArea.id]}</span>
                    </p>
                  )}
                  {selectedArea.id === 'training' ? (
                    <a
                      href="training.html"
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-accent text-on-accent text-sm font-semibold hover:bg-[#071C41] transition-colors"
                    >
                      See courses and workshops
                      <ArrowUpRight className="w-4 h-4" />
                    </a>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      {PRICING_TAB_FOR[selectedArea.id] && (
                        <a
                          href={`pricing.html?tab=${PRICING_TAB_FOR[selectedArea.id]}`}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-[#D6E4F3] text-[#071C41] text-xs font-semibold hover:border-accent hover:text-accent-ink transition-colors"
                        >
                          See packages
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenInquiry(selectedArea.inquiryKey)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-accent text-on-accent text-sm font-semibold hover:bg-[#071C41] transition-colors cursor-pointer"
                      >
                        Request a quote
                        <ArrowUpRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {selectedArea.id === 'graphics' ? (
                <GraphicsServiceTabs
                  projects={content.projects}
                  activeId={graphicsTab}
                  onChange={setGraphicsTab}
                  onRequest={onOpenInquiry}
                />
              ) : (
              <>
              {/* Specific Things Done */}
              <div className="mt-6">
                <h4 className="text-[14px] font-semibold text-[#071C41]">
                  What&apos;s included
                </h4>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {selectedArea.specificWork.map((item) => (
                    <div
                      key={item}
                      className="flex items-start gap-2.5 p-3.5 bg-[#F8FBFF] border border-sky-100/80"
                    >
                      <CheckCircle2 className="w-4 h-4 text-accent-ink shrink-0 mt-0.5" />
                      <span className="text-sm text-[#071C41] font-medium">{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              {selectedArea.division && (
                <div className="mt-6 flex flex-col sm:flex-row sm:items-center gap-3 justify-between border-l-4 border-accent bg-accent-soft px-4 py-3.5">
                  <p className="text-sm text-[#071C41]">{selectedArea.division.text}</p>
                  <a href={selectedArea.division.href} className="shrink-0 inline-flex items-center gap-1.5 text-sm font-semibold text-accent-ink hover:underline">
                    {selectedArea.division.label} <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </a>
                </div>
              )}

              {/* Matching Live Systems */}
              {matchingSystems.length > 0 && (
                <div className="mt-8">
                  <h4 className="text-[14px] font-semibold text-[#071C41]">
                    Live systems we have built
                  </h4>
                  <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4">
                    {matchingSystems.map((sys) => (
                      <div
                        key={sys.name}
                        className="flex items-start justify-between gap-4 p-4 border border-slate-200/80 bg-white"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="w-10 h-10 bg-accent-soft text-accent-ink flex items-center justify-center shrink-0 overflow-hidden">
                            {sys.logo ? (
                              <img src={sys.logo} alt={sys.name} className="w-full h-full object-contain p-1.5" />
                            ) : (
                              <Layers className="w-5 h-5" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-display font-bold text-sm text-[#071C41] truncate">{sys.name}</p>
                            <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{sys.description}</p>
                          </div>
                        </div>
                        {sys.url && (
                          <a
                            href={sys.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-accent-soft text-accent-ink text-xs font-bold hover:bg-accent hover:text-on-accent transition-colors shrink-0"
                          >
                            Open
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Matching Portfolio Work */}
              <div className="mt-8">
                <div className="flex items-center justify-between gap-4">
                  <h4 className="text-[14px] font-semibold text-[#071C41]">
                    Completed projects ({matchingProjects.length})
                  </h4>
                  <a
                    href="portfolio.html"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-accent-ink hover:text-[#071C41] transition-colors"
                  >
                    All portfolio work
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                </div>

                {matchingProjects.length === 0 ? (
                  <div className="mt-3 border border-dashed border-sky-200 bg-[#F8FBFF] p-6 text-center">
                    <p className="text-sm font-semibold text-[#071C41]">
                      No public case studies tagged under {selectedArea.projectCategory} yet.
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Request a consultation and we&apos;ll share relevant private samples during your briefing.
                    </p>
                  </div>
                ) : (
                  <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4">
                    {matchingProjects.map((project) => (
                      <div
                        key={project.id}
                        className="border border-slate-200/80 bg-white overflow-hidden flex flex-col sm:flex-row"
                      >
                        <a
                          href={projectUrl(project.id)}
                          className="sm:w-36 aspect-[4/3] sm:aspect-auto bg-slate-100 shrink-0 block overflow-hidden"
                        >
                          {project.image ? (
                            <img
                              src={project.image}
                              alt={project.title}
                              className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <span className="w-full h-full flex items-center justify-center text-slate-300">
                              <ImageIcon className="w-8 h-8" />
                            </span>
                          )}
                        </a>
                        <div className="p-4 flex-1 flex flex-col justify-between min-w-0">
                          <div>
                            <p className="text-[11px] font-semibold text-accent-ink">
                              {[project.client, project.year].filter(Boolean).join(' • ') || project.category}
                            </p>
                            <a href={projectUrl(project.id)} className="block">
                              <h5 className="mt-0.5 font-display font-bold text-base text-[#071C41] hover:text-accent-ink transition-colors truncate">
                                {project.title}
                              </h5>
                            </a>
                            <p className="mt-1 text-xs text-slate-500 line-clamp-2">{project.tagline}</p>
                          </div>
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            {project.linkUrl && (
                              <a
                                href={project.linkUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-accent-soft text-accent-ink text-[11px] font-bold hover:bg-accent hover:text-on-accent transition-colors"
                              >
                                Visit Live
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                            <a
                              href={projectUrl(project.id)}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#071C41] hover:text-accent-ink transition-colors"
                            >
                              View Details
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              </>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
