import React, { useEffect, useState } from 'react';
import { Check, ArrowUpRight } from 'lucide-react';
import { useSiteContent } from '../lib/SiteContentContext';
import { Tier } from '../lib/content';

type ServiceTabKey =
  | 'all'
  | 'websites'
  | 'mobile'
  | 'gis'
  | 'systems'
  | 'dashboards'
  | 'graphics'
  | 'training';

/** the service choices offered in the dashboard (Packages & Prices → Service) */
export const PACKAGE_SERVICES = [
  'All Services',
  'Websites',
  'Mobile Apps',
  'GIS & Maps',
  'Management Systems',
  'Dashboards',
  'Graphics Designing',
  'IT, AI & Mentorship',
];

const SERVICE_TABS: { key: ServiceTabKey; label: string }[] = [
  { key: 'all', label: 'All Services' },
  { key: 'websites', label: 'Websites' },
  { key: 'mobile', label: 'Mobile Apps' },
  { key: 'gis', label: 'GIS & Maps' },
  { key: 'systems', label: 'Management Systems' },
  { key: 'dashboards', label: 'Dashboards' },
  { key: 'graphics', label: 'Graphics Designing' },
  { key: 'training', label: 'IT, AI & Mentorship' },
];

const TAB_TIERS: Record<Exclude<ServiceTabKey, 'all'>, Tier[]> = {
  websites: [
    {
      id: 'web-starter',
      name: 'Business Landing Site',
      subtitle: 'Fast, mobile-first presence for startups & professionals',
      projectPrice: 'MWK 650,000',
      retainerPrice: 'MWK 120,000',
      popular: false,
      ctaLabel: 'Start Website',
      features: [
        'Up to 5 custom responsive pages',
        'Contact form, WhatsApp & map integration',
        'SEO setup & fast cloud hosting deployment',
        'Post-launch handover & editing guide',
      ],
    },
    {
      id: 'web-portal',
      name: 'Custom Web Portal',
      subtitle: 'Dynamic website with database, admin dashboard & forms',
      projectPrice: 'MWK 1,500,000',
      retainerPrice: 'MWK 250,000',
      popular: true,
      ctaLabel: 'Build Web Portal',
      features: [
        'Custom React / modern web architecture',
        'Admin CMS dashboard for live content updates',
        'User authentication & database integration',
        '30-day post-launch support & training',
      ],
    },
    {
      id: 'web-enterprise',
      name: 'E-Commerce / Web App',
      subtitle: 'Full-featured web application with payments & workflows',
      projectPrice: 'MWK 3,000,000+',
      retainerPrice: 'MWK 450,000',
      popular: false,
      ctaLabel: 'Request Proposal',
      features: [
        'Custom web app or online store architecture',
        'Local payment / API integrations & analytics',
        'Role-based access & automated notifications',
        'Ongoing maintenance & priority SLA',
      ],
    },
  ],
  mobile: [
    {
      id: 'mob-mvp',
      name: 'Mobile App MVP',
      subtitle: 'Focused Android / cross-platform app to launch fast',
      projectPrice: 'MWK 2,500,000',
      retainerPrice: 'MWK 350,000',
      popular: false,
      ctaLabel: 'Start App MVP',
      features: [
        'Android & cross-platform UI/UX build',
        'Core user flows & cloud backend sync',
        'Play Store / APK build & testing',
        'Source code & deployment handover',
      ],
    },
    {
      id: 'mob-pro',
      name: 'Business & Field App',
      subtitle: 'Offline-capable mobile app for teams, clients & operations',
      projectPrice: 'MWK 5,500,000',
      retainerPrice: 'MWK 650,000',
      popular: true,
      ctaLabel: 'Build Business App',
      features: [
        'Offline-first local storage & auto-sync',
        'GPS / location capture & push notifications',
        'Admin web dashboard & API integration',
        'Team training & 60-day launch support',
      ],
    },
    {
      id: 'mob-enterprise',
      name: 'Enterprise Mobile Suite',
      subtitle: 'High-scale iOS & Android ecosystem with custom integrations',
      projectPrice: 'MWK 10,000,000+',
      retainerPrice: 'MWK 1,200,000',
      popular: false,
      ctaLabel: 'Book Consultation',
      features: [
        'iOS & Android builds with advanced security',
        'Mobile money / ERP / GIS system integration',
        'Automated testing & release pipeline',
        'Dedicated support & feature roadmap',
      ],
    },
  ],
  gis: [
    {
      id: 'gis-maps',
      name: 'Custom Map Creation',
      subtitle: 'Publication-grade thematic maps & spatial analysis',
      projectPrice: 'MWK 450,000',
      retainerPrice: 'MWK 150,000',
      popular: false,
      ctaLabel: 'Order Custom Map',
      features: [
        'Data cleaning, geocoding & spatial joins',
        'High-resolution print & PDF/PNG map exports',
        'Shapefile / GeoJSON deliverables included',
        'Up to 2 revision rounds',
      ],
    },
    {
      id: 'gis-portal',
      name: 'Interactive Web GIS',
      subtitle: 'Online interactive map portal with layers, search & filters',
      projectPrice: 'MWK 1,800,000',
      retainerPrice: 'MWK 350,000',
      popular: true,
      ctaLabel: 'Build Web GIS',
      features: [
        'Interactive web map with custom spatial layers',
        'Attribute popups, filtering & location search',
        'Field data / CSV / PostGIS integration',
        'Hosting setup & staff walkthrough',
      ],
    },
    {
      id: 'gis-enterprise',
      name: 'Full GIS & M&E System',
      subtitle: 'End-to-end spatial database, field collection & dashboards',
      projectPrice: 'MWK 4,500,000+',
      retainerPrice: 'MWK 750,000',
      popular: false,
      ctaLabel: 'Request Proposal',
      features: [
        'Spatial database + mobile field data collection',
        'Live GIS monitoring & analytics dashboard',
        'Custom reporting exports for stakeholders',
        'Team GIS training & ongoing support',
      ],
    },
  ],
  systems: [
    {
      id: 'sys-team',
      name: 'Departmental System',
      subtitle: 'Streamline inventory, bookings, or records for a single team',
      projectPrice: 'MWK 2,000,000',
      retainerPrice: 'MWK 350,000',
      popular: false,
      ctaLabel: 'Start System',
      features: [
        'Custom database & web workflow interface',
        'Role-based staff login & activity logs',
        'CSV / PDF report generation',
        'User guide & onboarding session',
      ],
    },
    {
      id: 'sys-org',
      name: 'Organisation MIS',
      subtitle: 'Complete management system tailored to your operations',
      projectPrice: 'MWK 4,500,000',
      retainerPrice: 'MWK 650,000',
      popular: true,
      ctaLabel: 'Build Org System',
      features: [
        'Modules for HR, operations, members, or finance',
        'Automated approvals, alerts & audit trails',
        'Built-in executive reporting dashboard',
        'Staff training & 90-day support SLA',
      ],
    },
    {
      id: 'sys-enterprise',
      name: 'Multi-Branch Enterprise',
      subtitle: 'Organisation-wide platform with external APIs & integrations',
      projectPrice: 'MWK 9,500,000+',
      retainerPrice: 'MWK 1,400,000',
      popular: false,
      ctaLabel: 'Book Consultation',
      features: [
        'Multi-branch / multi-tenant architecture',
        'Accounting, mobile app, or payment integrations',
        'Automated backups & security hardening',
        'Dedicated consultancy & continuous updates',
      ],
    },
  ],
  dashboards: [
    {
      id: 'dash-single',
      name: 'KPI Starter Dashboard',
      subtitle: 'Clean interactive dashboard from your spreadsheets or DB',
      projectPrice: 'MWK 650,000',
      retainerPrice: 'MWK 180,000',
      popular: false,
      ctaLabel: 'Order Dashboard',
      features: [
        '1–2 data sources (Excel, CSV, or database)',
        'Interactive charts, filters & KPI cards',
        'Exportable summary reports',
        'Team walkthrough & handover',
      ],
    },
    {
      id: 'dash-live',
      name: 'Live Operations Dashboard',
      subtitle: 'Automated multi-source reporting for managers & teams',
      projectPrice: 'MWK 1,500,000',
      retainerPrice: 'MWK 350,000',
      popular: true,
      ctaLabel: 'Build Live Dashboard',
      features: [
        'Up to 5 automated live data pipelines',
        'Drill-down views by region, team, or period',
        'Scheduled email / WhatsApp summary alerts',
        'Monthly check-ins & metric refinements',
      ],
    },
    {
      id: 'dash-bi',
      name: 'Executive BI & Spatial Suite',
      subtitle: 'Organisation-wide analytics combining KPIs & GIS maps',
      projectPrice: 'MWK 3,200,000+',
      retainerPrice: 'MWK 600,000',
      popular: false,
      ctaLabel: 'Request Proposal',
      features: [
        'Unified BI warehouse & custom web portal',
        'Geo-spatial map overlays & trend forecasting',
        'Role-based executive & donor views',
        'Staff data literacy training included',
      ],
    },
  ],
  graphics: [
    {
      id: 'gfx-logo',
      name: 'Logo & Starter Kit',
      subtitle: 'Custom logo identity for new businesses & initiatives',
      projectPrice: 'MWK 150,000',
      retainerPrice: 'MWK 120,000',
      popular: false,
      ctaLabel: 'Select Logo Kit',
      features: [
        '3 custom logo concepts & revisions',
        'Curated color palette & typography system',
        'Business card & social profile kit',
        'Vector source files (SVG, AI, PDF, PNG)',
      ],
    },
    {
      id: 'gfx-brand',
      name: 'Complete Brand Identity',
      subtitle: 'Full visual brand system, guidelines & collateral',
      projectPrice: 'MWK 350,000',
      retainerPrice: 'MWK 280,000',
      popular: true,
      ctaLabel: 'Build Brand Kit',
      features: [
        'Full logo suite & brand guidelines book',
        'Letterhead, invoice, ID & social templates',
        'Company profile or pitch deck design',
        'Print-ready & editable master files',
      ],
    },
    {
      id: 'gfx-campaign',
      name: 'Packaging, Flyers & Retainer',
      subtitle: 'Product packaging, event posters & ongoing creative design',
      projectPrice: 'MWK 250,000+',
      retainerPrice: 'MWK 200,000',
      popular: false,
      ctaLabel: 'Book Design',
      features: [
        'Product packaging, labels & print-ready flyers',
        'Monthly social media & campaign graphics',
        'Fast turnaround for urgent promotions',
        'Direct designer collaboration',
      ],
    },
  ],
  training: [
    {
      id: 'trn-mentor',
      name: '1-on-1 Mentorship & Advisory',
      subtitle: 'Personalised technical coaching, project review & career guidance',
      projectPrice: 'MWK 150,000',
      retainerPrice: 'MWK 400,000',
      popular: false,
      ctaLabel: 'Book Mentorship',
      features: [
        'Focused 1-on-1 coaching or architecture review',
        'Practical roadmap for web, GIS, or AI projects',
        'Hands-on code, tool, or workflow feedback',
        'Follow-up resources & action checklist',
      ],
    },
    {
      id: 'trn-workshop',
      name: 'Team IT & AI Workshop',
      subtitle: 'Practical 1–3 day training for organisations & departments',
      projectPrice: 'MWK 650,000',
      retainerPrice: 'MWK 520,000',
      popular: true,
      ctaLabel: 'Book Team Workshop',
      features: [
        'Applied AI productivity & automation tools',
        'Modern IT, data & digital workflow skills',
        'Tailored exercises using your real tasks',
        'Training slides, prompts & templates included',
      ],
    },
    {
      id: 'trn-bootcamp',
      name: 'Corporate Technical Program',
      subtitle: 'Multi-week upskilling in software, GIS, data & AI',
      projectPrice: 'MWK 2,000,000+',
      retainerPrice: 'MWK 1,600,000',
      popular: false,
      ctaLabel: 'Request Curriculum',
      features: [
        'Custom multi-module cohort training (up to 15 staff)',
        'Web, GIS, dashboards, or AI automation tracks',
        'Capstone project & skill assessments',
        'Post-training advisory & Q&A support',
      ],
    },
  ],
};

export const SERVICE_RATES = [
  { service: 'Websites & Web Portals', scope: 'Responsive multi-page site, CMS, or custom web portal', range: 'MWK 650,000 – 3,000,000+' },
  { service: 'Mobile Applications', scope: 'Android / cross-platform app with API & offline sync', range: 'MWK 2,500,000 – 12,000,000+' },
  { service: 'Map Creation & GIS Systems', scope: 'Custom cartography, spatial layers, or interactive web GIS', range: 'MWK 450,000 – 5,000,000+' },
  { service: 'Organisation Management Systems', scope: 'Custom HR, inventory, member, or workflow MIS', range: 'MWK 2,000,000 – 15,000,000+' },
  { service: 'Dashboards & Analytics', scope: 'Automated KPI tracking & live reporting dashboards', range: 'MWK 650,000 – 3,500,000+' },
  { service: 'Graphics Designing', scope: 'Logos, brand identity kits, packaging, flyers & social visuals', range: 'MWK 150,000 – 500,000+' },
  { service: 'IT & AI Training Workshops', scope: 'Team workshops on IT tools, automation & applied AI', range: 'MWK 650,000 – 2,500,000+' },
  { service: 'Technical Mentorship & Advisory', scope: '1-on-1 mentorship, architecture & digital strategy', range: 'MWK 150,000+ / session' },
];

interface PricingSectionProps {
  onOpenInquiry: (presetPackage?: string) => void;
}

export const PricingSection: React.FC<PricingSectionProps> = ({ onOpenInquiry }) => {
  const { content } = useSiteContent();
  const [activeTab, setActiveTab] = useState<ServiceTabKey>(() => {
    const t = new URLSearchParams(window.location.search).get('tab') as ServiceTabKey | null;
    return t && SERVICE_TABS.some((s) => s.key === t) ? t : 'all';
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (activeTab !== 'all') params.set('tab', activeTab);
    else params.delete('tab');
    const qs = params.toString();
    history.replaceState(null, '', qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
  }, [activeTab]);
  // "All Services": key packages on top, every other dashboard package under "More packages"
  const keyTiers = content.tiers.filter((t) => t.isKey);
  const tabLabelOf = (key: ServiceTabKey) => SERVICE_TABS.find((t) => t.key === key)?.label ?? '';
  // "All Services" lists every added package; a service tab lists the ones added for that service
  const moreTiers = !keyTiers.length
    ? []
    : content.tiers.filter((t) => !t.isKey && (activeTab === 'all' || (t.service || 'All Services') === tabLabelOf(activeTab)));
  const tiers = activeTab === 'all' ? (keyTiers.length ? keyTiers : content.tiers) : TAB_TIERS[activeTab];
  const hasRetainer = [...tiers, ...moreTiers].some((t) => t.retainerPrice);
  const [retainer, setRetainer] = useState(false);
  const renderCard = (tier: (typeof tiers)[number], showService = false) => {
    const price = (retainer && tier.retainerPrice) || tier.projectPrice;
    const serviceTag = showService && tier.service && tier.service !== 'All Services' ? tier.service : '';
    return (
      <div
        key={tier.id}
        className={`bg-white rounded-3xl p-7 flex flex-col justify-between transition-all ${
          tier.popular
            ? 'border-2 border-[#0690CF] shadow-float relative'
            : 'border border-[#D6E4F3] shadow-card'
        }`}
      >
        <div>
          {serviceTag && <p className="mb-1.5 text-[11px] font-semibold text-[#0690CF]">{serviceTag}</p>}
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display font-bold text-lg text-[#071C41]">{tier.name}</h3>
            {tier.popular && (
              <span className="px-3 py-0.5 rounded-full bg-[#EBF4FF] text-[#0690CF] text-[11px] font-bold">
                Popular
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">{tier.subtitle}</p>

          <div className="mt-5 flex items-baseline gap-1.5 flex-wrap">
            <span className="font-display font-extrabold text-2xl sm:text-[28px] text-[#071C41] tracking-tight whitespace-nowrap">
              {price}
            </span>
            <span className="text-xs text-slate-400 font-medium whitespace-nowrap">
              {retainer && tier.retainerPrice ? '/ month' : '/ project'}
            </span>
          </div>

          <button
            type="button"
            onClick={() =>
              onOpenInquiry(activeTab === 'all' ? tier.name : `${activeTabLabel} — ${tier.name}`)
            }
            className={`mt-6 w-full py-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              tier.popular
                ? 'bg-[#071C41] text-white hover:bg-[#0690CF] shadow-sm'
                : 'bg-white text-[#071C41] border border-[#D6E4F3] hover:border-[#0690CF] hover:text-[#0690CF]'
            }`}
          >
            {tier.ctaLabel}
          </button>

          <ul className="mt-6 pt-5 border-t border-slate-100 space-y-3">
            {tier.features.map((feat) => (
              <li key={feat} className="flex items-start gap-2.5 text-xs text-slate-600">
                <span className="w-4 h-4 rounded-full bg-[#EBF4FF] text-[#0690CF] flex items-center justify-center shrink-0 mt-0.5">
                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                </span>
                <span>{feat}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  };

  if (tiers.length === 0) return null;

  const activeTabLabel = SERVICE_TABS.find((t) => t.key === activeTab)?.label ?? 'All Services';

  return (
    <section id="pricing" className="py-16 sm:py-24 bg-[#F8FBFF] border-t border-sky-100/70">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        {/* Header + Billing Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div>
            <span className="inline-block px-3.5 py-1 rounded-full bg-[#EBF4FF] text-[#0690CF] text-xs font-semibold border border-[#CDE3FE]">
              Consultancy Packages
            </span>
            <h2 className="mt-3 font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#071C41]">
              Pick your engagement model
            </h2>
          </div>

          {hasRetainer && (
          <div className="flex items-center gap-3 self-start sm:self-auto shrink-0 whitespace-nowrap">
            <span
              className={`text-xs font-semibold whitespace-nowrap ${
                !retainer ? 'text-[#071C41]' : 'text-slate-400'
              }`}
            >
              One-Time
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={retainer}
              aria-label="Monthly retainer pricing"
              onClick={() => setRetainer((prev) => !prev)}
              className="relative w-12 h-6 rounded-full bg-[#071C41] transition-colors p-0.5 cursor-pointer shrink-0"
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                  retainer ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
            <span
              className={`text-xs font-semibold whitespace-nowrap ${
                retainer ? 'text-[#071C41]' : 'text-slate-400'
              }`}
            >
              Retainer
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[#EBF4FF] text-[#0690CF] text-[10px] font-bold whitespace-nowrap">
              20% OFF
            </span>
          </div>
          )}
        </div>

        {/* Service Category Tabs */}
        <div className="mt-8 flex flex-wrap gap-2" role="tablist" aria-label="Service packages">
          {SERVICE_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                activeTab === tab.key
                  ? 'bg-[#071C41] text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-[#D6E4F3] hover:border-[#0690CF] hover:text-[#0690CF]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Key packages for the selected service */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">{tiers.map((t) => renderCard(t))}</div>

        {/* More packages added in the dashboard */}
        {moreTiers.length > 0 && (
          <div className="mt-14">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h3 className="font-display font-extrabold text-xl sm:text-2xl text-[#0B1220]">More packages</h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-500">
                  {activeTab === 'all' ? 'Focused packages for specific needs.' : `More ${activeTabLabel} packages.`}
                </p>
              </div>
            </div>
            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">{moreTiers.map((t) => renderCard(t, activeTab === 'all'))}</div>
          </div>
        )}

        {/* Service-by-Service Consultancy Rate Guide */}
        <div className="mt-14 bg-white rounded-3xl border border-[#D6E4F3] shadow-card p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-100">
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-[#EBF4FF] text-[#0690CF] text-[11px] font-semibold">
                Service Rate Guide
              </span>
              <h3 className="mt-2 font-display font-extrabold text-xl sm:text-2xl text-[#071C41]">
                Typical Investment by Service Line
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-slate-500">
                Benchmarked for Malawi &amp; regional engagements. Final quotes depend on scope, integrations, and timeline.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenInquiry()}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#071C41] text-white text-xs font-semibold hover:bg-[#0690CF] transition-colors cursor-pointer shrink-0"
            >
              Request Custom Quote
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {SERVICE_RATES.map((item) => (
              <div
                key={item.service}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-6"
              >
                <div>
                  <p className="font-display font-bold text-sm text-[#071C41]">{item.service}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{item.scope}</p>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                  <span className="font-display font-bold text-sm text-[#0690CF]">{item.range}</span>
                  <button
                    type="button"
                    onClick={() => onOpenInquiry(item.service)}
                    className="text-xs font-semibold text-slate-600 hover:text-[#0690CF] transition-colors cursor-pointer"
                  >
                    Inquire →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
