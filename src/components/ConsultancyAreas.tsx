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
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  ImageIcon,
  Layers,
} from 'lucide-react';
import { useSiteContent } from '../lib/SiteContentContext';
import { projectUrl } from '../site/pages';
import { GraphicsServiceTabs } from './GraphicsServiceTabs';
import { GRAPHICS_SERVICES, isGraphicsCategory } from '../data/graphicsServices';

interface ConsultancyAreasProps {
  onOpenInquiry: (presetPackage?: string) => void;
}

interface AreaDef {
  id: string;
  icon: React.ElementType;
  title: string;
  summary: string;
  inquiryKey: string;
  projectCategory: string;
  keywords: string[];
  specificWork: string[];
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
    title: 'Graphics & Brand Design',
    summary: 'Custom logos, visual identities, packaging, flyers, and campaign collateral that build instant trust.',
    inquiryKey: 'Graphics & Brand Design',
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

export const ConsultancyAreas: React.FC<ConsultancyAreasProps> = ({ onOpenInquiry }) => {
  const { content } = useSiteContent();
  const [activeTab, setActiveTab] = useState<ServiceTab>('request');
  const [selectedAreaId, setSelectedAreaId] = useState<string>(AREAS[0]!.id);
  const [graphicsTab, setGraphicsTab] = useState<string>(GRAPHICS_SERVICES[0]!.id);

  // Deep links: services.html#graphics-logos, #graphics-flyers, … or #view-websites
  useEffect(() => {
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
  }, []);

  const selectedArea = useMemo(
    () => AREAS.find((a) => a.id === selectedAreaId) ?? AREAS[0]!,
    [selectedAreaId]
  );

  const matchingProjects = useMemo(() => {
    const cat = selectedArea.projectCategory.toLowerCase();
    return content.projects.filter(
      (p) =>
        // graphics work only shows under Graphics & Brand Design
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
            <span className="inline-block px-3.5 py-1 rounded-full bg-[#EBF4FF] text-[#0690CF] text-xs font-semibold border border-[#CDE3FE]">
              Consultancy Practice Areas
            </span>
            <h2 className="mt-3 font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#071C41]">
              More than graphics—complete digital, spatial &amp; AI solutions
            </h2>
            <p className="mt-3 text-sm sm:text-[15px] text-slate-500 leading-relaxed">
              {activeTab === 'request'
                ? 'Choose a service below to request a consultation or book a session.'
                : 'Select any service to see specific deliverables, systems, and completed work.'}
            </p>
          </div>

          {/* Two Tabs: Request & View Service */}
          <div
            role="tablist"
            aria-label="Service mode"
            className="inline-flex p-1.5 rounded-full bg-white border border-slate-200 shadow-xs self-start lg:self-auto shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'request'}
              onClick={() => setActiveTab('request')}
              className={`px-5 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                activeTab === 'request'
                  ? 'bg-[#071C41] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#071C41]'
              }`}
            >
              Request
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'view'}
              onClick={() => setActiveTab('view')}
              className={`px-5 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                activeTab === 'view'
                  ? 'bg-[#0690CF] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#071C41]'
              }`}
            >
              View Service
            </button>
          </div>
        </div>

        {/* TAB 1: REQUEST */}
        {activeTab === 'request' && (
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {AREAS.map(({ id, icon: Icon, title, summary, inquiryKey }) => (
              <div
                key={id}
                className="group bg-white rounded-3xl p-6 border border-slate-200/80 shadow-card hover:shadow-float hover:-translate-y-0.5 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="w-11 h-11 rounded-2xl bg-[#EBF4FF] text-[#0690CF] flex items-center justify-center group-hover:bg-[#0690CF] group-hover:text-white transition-colors">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="mt-4 font-display font-bold text-base text-[#071C41] leading-snug">
                    {title}
                  </h3>
                  <p className="mt-2 text-xs text-slate-500 leading-relaxed">{summary}</p>
                  {id === 'graphics' && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {GRAPHICS_SERVICES.map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => openViewFor('graphics', g.id)}
                          className="px-2.5 py-1 rounded-full bg-[#F8FBFF] border border-sky-100 text-[10.5px] font-semibold text-[#071C41] hover:border-[#0690CF] hover:text-[#0690CF] transition-colors cursor-pointer"
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                  {inquiryKey === 'IT & AI Training' || inquiryKey === 'Mentorship & Advisory' ? (
                    <a
                      href="training.html#booking-calendar"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#0690CF] hover:text-[#071C41] transition-colors"
                    >
                      Book Session
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenInquiry(inquiryKey)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#0690CF] hover:text-[#071C41] transition-colors cursor-pointer"
                    >
                      Request
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openViewFor(id)}
                    className="text-[11px] font-semibold text-slate-500 hover:text-[#071C41] transition-colors cursor-pointer"
                  >
                    View work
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
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-semibold border transition-all cursor-pointer ${
                      active
                        ? 'bg-[#071C41] text-white border-[#071C41] shadow-sm'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-sky-300 hover:text-[#071C41]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-[#38BDF8]' : 'text-[#0690CF]'}`} />
                    {area.title}
                  </button>
                );
              })}
            </div>

            {/* Selected Service Detail Card */}
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 sm:p-8">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 pb-6 border-b border-slate-100">
                <div className="flex items-start gap-4 max-w-2xl">
                  <div className="w-12 h-12 rounded-2xl bg-[#EBF4FF] text-[#0690CF] flex items-center justify-center shrink-0">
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

                {selectedArea.inquiryKey === 'IT & AI Training' ||
                selectedArea.inquiryKey === 'Mentorship & Advisory' ? (
                  <a
                    href="training.html#booking-calendar"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0690CF] text-white text-xs sm:text-sm font-semibold hover:bg-[#071C41] transition-colors shrink-0 self-start"
                  >
                    Book This Service
                    <ArrowUpRight className="w-4 h-4" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenInquiry(selectedArea.inquiryKey)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0690CF] text-white text-xs sm:text-sm font-semibold hover:bg-[#071C41] transition-colors shrink-0 self-start cursor-pointer"
                  >
                    Request This Service
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                )}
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
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Specific Things Done Under {selectedArea.title}
                </h4>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {selectedArea.specificWork.map((item) => (
                    <div
                      key={item}
                      className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-[#F8FBFF] border border-sky-100/80"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#0690CF] shrink-0 mt-0.5" />
                      <span className="text-sm text-[#071C41] font-medium">{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Matching Live Systems */}
              {matchingSystems.length > 0 && (
                <div className="mt-8">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                    Live Systems &amp; Platforms Built
                  </h4>
                  <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4">
                    {matchingSystems.map((sys) => (
                      <div
                        key={sys.name}
                        className="flex items-start justify-between gap-4 p-4 rounded-2xl border border-slate-200/80 bg-white"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-[#EBF4FF] text-[#0690CF] flex items-center justify-center shrink-0 overflow-hidden">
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
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#EBF4FF] text-[#0690CF] text-xs font-bold hover:bg-[#0690CF] hover:text-white transition-colors shrink-0"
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
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                    Completed Portfolio Projects ({matchingProjects.length})
                  </h4>
                  <a
                    href="portfolio.html"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0690CF] hover:text-[#071C41] transition-colors"
                  >
                    All portfolio work
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                </div>

                {matchingProjects.length === 0 ? (
                  <div className="mt-3 rounded-2xl border border-dashed border-sky-200 bg-[#F8FBFF] p-6 text-center">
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
                        className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden flex flex-col sm:flex-row"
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
                            <p className="text-[11px] font-semibold text-[#0690CF]">
                              {[project.client, project.year].filter(Boolean).join(' • ') || project.category}
                            </p>
                            <a href={projectUrl(project.id)} className="block">
                              <h5 className="mt-0.5 font-display font-bold text-base text-[#071C41] hover:text-[#0690CF] transition-colors truncate">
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
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EBF4FF] text-[#0690CF] text-[11px] font-bold hover:bg-[#0690CF] hover:text-white transition-colors"
                              >
                                Visit Live
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                            <a
                              href={projectUrl(project.id)}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#071C41] hover:text-[#0690CF] transition-colors"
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
