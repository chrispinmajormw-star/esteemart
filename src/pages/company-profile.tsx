import React, { useEffect, useMemo, useState } from 'react';
import { mountPage } from '../site/mount';
import { FALLBACK_CONTENT, loadSiteContent, type SiteContent } from '../lib/content';
import { loadCourses, type Course } from '../lib/courses';
import { GRAPHICS_SERVICES } from '../data/graphicsServices';
import { assetUrl } from '../utils/assets';
import { BLUE, Cover, Denied, Empty, H2, H3, NAVY, Paper, PrintStyles, Spinner, Stat, Toolbar, siteLabel, todayLong, useAdminGate } from './branddoc/BrandDoc';
import { siteUrl, todayISO } from './portfolio/shared';

// =====================================================================
// Company profile: a branded A4 PDF made from the website's own content
// (Admin → Site Settings, Portfolio, Apps & Client Logos, Courses).
// Change the content there and the profile follows.
// =====================================================================

const OPTIONS = [
  { key: 'about', label: 'About us' },
  { key: 'divisions', label: 'Our divisions' },
  { key: 'services', label: 'What we do' },
  { key: 'systems', label: 'Systems we built' },
  { key: 'work', label: 'Selected work' },
  { key: 'training', label: 'Training' },
  { key: 'prices', label: 'Training prices' },
  { key: 'clients', label: 'Clients' },
  { key: 'team', label: 'Our team' },
  { key: 'contact', label: 'Contact page' },
];
const DEFAULT_ON: Record<string, boolean> = { about: true, divisions: true, services: true, systems: true, work: true, training: true, prices: false, clients: true, team: true, contact: true };

const DIVISIONS = [
  { name: 'estemsol', what: 'Consultancy', text: 'Websites, mobile apps, GIS maps, management systems, dashboards, graphics design and branding for organisations and businesses.', href: '' },
  { name: 'estemsol edu', what: 'Training', text: 'Online and in-person courses and workshops in GIS, remote sensing, data, design, digital technology and AI, with certificates.', href: 'training.html' },
  { name: 'estemart', what: 'Freelancer marketplace', text: 'A marketplace where clients find and hire reviewed freelancers, post projects on the Joboard, and pay through protected payment with project rooms.', href: 'freelancers.html' },
  { name: 'EstemGIS', what: 'Geospatial division', text: 'A free Malawi map explorer with open data, an AI map maker, analysis tools and your own data on the map, plus GIS mapping, analysis and field data services.', href: 'estemgis/' },
];

const paras = (t: string) => t.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

const Profile: React.FC = () => {
  const [content, setContent] = useState<SiteContent | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [on, setOn] = useState<Record<string, boolean>>(DEFAULT_ON);
  const [count, setCount] = useState(6);

  useEffect(() => {
    Promise.all([loadSiteContent().catch(() => FALLBACK_CONTENT), loadCourses().then((r) => r.courses).catch(() => [] as Course[])]).then(([c, cs]) => {
      setContent(c);
      setCourses(cs.filter((x) => x.published !== false));
    });
  }, []);

  const work = useMemo(() => {
    if (!content) return [];
    const ps = [...content.projects];
    ps.sort((a, b) => Number(b.featured) - Number(a.featured) || (b.year || '').localeCompare(a.year || ''));
    return ps.slice(0, count);
  }, [content, count]);

  if (!content) return <Spinner />;
  const s = content.settings;
  const brand = s.brandName || 'estemsol';
  const year = new Date().getFullYear();
  const fileName = `${brand}-Company-Profile-${todayISO}`;
  const courseCats = Array.from(new Set(courses.map((c) => c.category))).map((cat) => ({ cat, n: courses.filter((c) => c.category === cat).length }));
  const contacts = [
    ['Website', siteLabel],
    ['Email', s.email],
    ['Phone', s.phone],
    ['WhatsApp', s.whatsapp],
    ['Address', s.businessAddress || s.location],
    ['Registration no.', s.registrationNo],
    ['Facebook', s.facebookUrl.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')],
    ['Instagram', s.instagramUrl.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')],
  ].filter(([, v]) => v && v.trim()) as [string, string][];
  const systems = [
    ...s.liveSystems.map((l) => ({ name: l.name, tag: l.category, text: l.description, url: l.url, logo: l.logo })),
    ...content.appLogos.filter((a) => !s.liveSystems.some((l) => l.name.toLowerCase() === a.name.toLowerCase())).map((a) => ({ name: a.name, tag: 'App', text: a.tagline, url: a.link, logo: a.logo })),
  ];
  const clients = [...content.clientLogos.map((c) => ({ name: c.name, logo: c.logo })), ...s.clients.filter((n) => !content.clientLogos.some((c) => c.name === n)).map((n) => ({ name: n, logo: '' }))];

  let first = true;
  const heading = (label: string, title: string) => {
    const el = <H2 first={first} label={label}>{title}</H2>;
    first = false;
    return el;
  };

  return (
    <div className="min-h-screen bg-slate-200 print:bg-white">
      <PrintStyles footer={`${brand} · Company profile ${year} · ${siteLabel}`} />
      <Toolbar
        back={{ href: 'admin.html', label: 'Admin' }}
        title="Company profile"
        fileName={fileName}
        options={OPTIONS}
        on={on}
        setOn={setOn}
        extra={
          on.work && content.projects.length > 0 ? (
            <select value={count} onChange={(e) => setCount(+e.target.value)} className="px-3 py-2 border border-slate-200 text-sm" aria-label="How many projects">
              {[3, 6, 9, 12].map((n) => <option key={n} value={n}>{n} projects</option>)}
            </select>
          ) : null
        }
      />
      <div className="doc py-6 print:py-0">
        <Cover
          kicker={`Company profile ${year}`}
          title={s.heroTitleLine1 && s.heroTitleLine2 ? `${s.heroTitleLine1} ${s.heroTitleLine2}` : brand}
          subtitle={s.heroSubtitle || s.footerTagline}
          lines={[siteLabel, s.email, s.location]}
        />
        <Paper>
          {on.about && (
            <section>
              {heading('About us', s.aboutTitle || `About ${brand}`)}
              <div className="grid grid-cols-[1fr_58mm] gap-[7mm]">
                <div className="space-y-[3mm] text-[10.5pt]">{paras(s.aboutText).map((p, i) => <p key={i}>{p}</p>)}</div>
                <div className="space-y-[3mm]">
                  {s.aboutImage && <img src={s.aboutImage} alt="" className="w-full h-[42mm] object-cover" />}
                  <div className="border border-slate-200 p-[3.5mm] text-[8.8pt] keep">
                    <p className="font-display font-bold text-[10pt] mb-[1.5mm]" style={{ color: NAVY }}>At a glance</p>
                    {contacts.slice(0, 5).map(([k, v]) => <p key={k}><span className="text-slate-500">{k}:</span> {v}</p>)}
                  </div>
                </div>
              </div>
              {s.stats.length > 0 && <div className="mt-[6mm] grid grid-cols-4 gap-[3mm]">{s.stats.slice(0, 4).map((st) => <Stat key={st.label} value={st.value} label={st.label} />)}</div>}
              {(s.visionText || s.missionText) && (
                <div className="mt-[7mm] grid grid-cols-2 gap-[4mm]">
                  {s.visionText && <div className="keep p-[5mm] text-white" style={{ background: NAVY }}><p className="font-display font-bold text-[12pt]" style={{ color: '#7cc8ec' }}>Our vision</p><p className="mt-[2mm] text-[10pt] leading-relaxed text-white/90">{s.visionText}</p></div>}
                  {s.missionText && <div className="keep p-[5mm] text-white" style={{ background: BLUE }}><p className="font-display font-bold text-[12pt] text-white">Our mission</p><p className="mt-[2mm] text-[10pt] leading-relaxed text-white/95">{s.missionText}</p></div>}
                </div>
              )}
              {s.values.length > 0 && (
                <>
                  <H3>Our values</H3>
                  <div className="grid grid-cols-2 gap-[3mm]">
                    {s.values.map((v) => <div key={v.title} className="keep border border-slate-200 p-[3.5mm]"><p className="font-semibold" style={{ color: NAVY }}>{v.title}</p><p className="text-[9pt] mt-[1mm]">{v.text}</p></div>)}
                  </div>
                </>
              )}
            </section>
          )}

          {on.divisions && (
            <section>
              {heading('Our divisions', `One company, four areas`)}
              <p className="mb-[5mm] text-[10.5pt]">{brand} works through four areas that share one team, one account system and one standard of work.</p>
              <div className="grid grid-cols-2 gap-[4mm]">
                {DIVISIONS.map((d) => (
                  <div key={d.name} className="keep border border-slate-200 p-[5mm]">
                    <p className="text-[8.5pt] font-semibold" style={{ color: BLUE }}>{d.what}</p>
                    <p className="font-display font-bold text-[14pt]" style={{ color: NAVY }}>{d.name}</p>
                    <p className="mt-[2mm] text-[9.5pt]">{d.text}</p>
                    <p className="mt-[2.5mm] text-[8.5pt] text-slate-500">{(siteUrl + d.href).replace(/^https?:\/\//, '').replace(/\/$/, '')}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {on.services && (
            <section>
              {heading('What we do', s.servicesTitle || 'What we do')}
              {s.servicesText && <p className="mb-[4mm] text-[10.5pt]">{s.servicesText}</p>}
              <ul className="space-y-[2mm]">
                {s.services.map((x) => <li key={x} className="keep flex gap-[3mm] items-start"><span className="mt-[1.6mm] w-[2mm] h-[2mm] shrink-0" style={{ background: BLUE }} /><span className="text-[10pt]">{x}</span></li>)}
              </ul>
              <H3>Graphics design and branding</H3>
              <div className="grid grid-cols-2 gap-[3mm]">
                {GRAPHICS_SERVICES.map((g) => <div key={g.id} className="keep border border-slate-200 p-[3mm]"><p className="font-semibold text-[9.5pt]" style={{ color: NAVY }}>{g.label}</p><p className="text-[8.8pt] mt-[0.5mm]">{g.summary}</p></div>)}
              </div>
            </section>
          )}

          {on.systems && (
            <section>
              {heading('Systems we built', 'Systems and apps we have built')}
              {systems.length === 0 ? <Empty>Add your apps under Admin → Apps & Client Logos or Site Settings → Live systems.</Empty> : (
                <div className="grid grid-cols-2 gap-[4mm]">
                  {systems.map((x) => (
                    <div key={x.name} className="keep border border-slate-200 p-[4mm] flex gap-[3mm]">
                      {x.logo && <img src={x.logo} alt="" className="w-[13mm] h-[13mm] object-contain shrink-0" />}
                      <div className="min-w-0">
                        <p className="font-semibold text-[10pt]" style={{ color: NAVY }}>{x.name}</p>
                        {x.tag && <p className="text-[8pt]" style={{ color: BLUE }}>{x.tag}</p>}
                        {x.text && <p className="text-[9pt] mt-[1mm]">{x.text}</p>}
                        {x.url && <p className="text-[8pt] text-slate-500 mt-[1mm] break-all">{x.url.replace(/^https?:\/\//, '')}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {on.work && (
            <section>
              {heading('Selected work', 'Selected work')}
              {work.length === 0 ? <Empty>Add projects under Admin → Portfolio.</Empty> : (
                <div className="grid grid-cols-2 gap-[5mm]">
                  {work.map((p) => (
                    <div key={p.id} className="keep">
                      <div className="h-[48mm] bg-slate-50 border border-slate-100 flex items-center justify-center overflow-hidden">
                        {p.image ? <img src={p.image} alt={p.title} className="max-w-full max-h-full object-contain" /> : <span className="text-slate-300 text-[9pt]">No picture</span>}
                      </div>
                      <p className="mt-[2mm] text-[8pt] font-semibold" style={{ color: BLUE }}>{[p.category, p.client, p.year].filter(Boolean).join(' · ')}</p>
                      <p className="font-display font-bold text-[11pt] leading-tight" style={{ color: NAVY }}>{p.title}</p>
                      {(p.tagline || p.description) && <p className="text-[8.8pt] mt-[1mm]">{(p.tagline || p.description).slice(0, 220)}{!p.tagline && p.description.length > 220 ? '…' : ''}</p>}
                    </div>
                  ))}
                </div>
              )}
              <p className="mt-[5mm] text-[8.5pt] text-slate-500">More work: {siteLabel}/portfolio.html</p>
            </section>
          )}

          {on.training && (
            <section>
              {heading('Training', 'Training with estemsol edu')}
              {s.trainingPrograms.length > 0 && (
                <>
                  <H3 className="!mt-0">Programmes for teams</H3>
                  <div className="space-y-[3mm]">
                    {s.trainingPrograms.map((t) => (
                      <div key={t.title} className="keep border border-slate-200 p-[3.5mm]">
                        <p className="text-[8pt] font-semibold" style={{ color: BLUE }}>{[t.track, t.duration, t.format].filter(Boolean).join(' · ')}</p>
                        <p className="font-semibold text-[10.5pt]" style={{ color: NAVY }}>{t.title}</p>
                        {t.summary && <p className="text-[9pt] mt-[1mm]">{t.summary}</p>}
                        {on.prices && t.price && <p className="text-[8.8pt] mt-[1mm] font-semibold">{t.price}</p>}
                      </div>
                    ))}
                  </div>
                </>
              )}
              {courseCats.length > 0 && (
                <>
                  <H3>Online courses ({courses.length})</H3>
                  <div className="grid grid-cols-2 gap-[2mm]">
                    {courseCats.map((c) => <div key={c.cat} className="border border-slate-200 px-[3mm] py-[2mm] text-[9pt]"><b style={{ color: NAVY }}>{c.cat}</b> <span className="text-slate-500">· {c.n} course{c.n === 1 ? '' : 's'}</span></div>)}
                  </div>
                  <p className="mt-[2mm] text-[8.5pt] text-slate-500">Full list and registration: {siteLabel}/training.html</p>
                </>
              )}
              {s.trainingPrograms.length === 0 && courseCats.length === 0 && <Empty>No training listed yet.</Empty>}
            </section>
          )}

          {on.clients && clients.length > 0 && (
            <section>
              {heading('Clients', 'Clients and partners')}
              <div className="grid grid-cols-4 gap-[3mm]">
                {clients.map((c) => (
                  <div key={c.name} className="keep border border-slate-200 h-[24mm] flex flex-col items-center justify-center p-[2mm] text-center">
                    {c.logo ? <img src={c.logo} alt={c.name} className="max-h-[13mm] max-w-full object-contain" /> : null}
                    <span className="text-[7.5pt] mt-[1mm] text-slate-600">{c.name}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {on.team && s.team.length > 0 && (
            <section>
              {heading('Our team', 'Our team')}
              <div className="space-y-[5mm]">
                {s.team.map((m) => (
                  <div key={m.name} className="keep flex gap-[5mm]">
                    {m.photo && <img src={m.photo} alt={m.name} className="w-[32mm] h-[38mm] object-cover shrink-0" />}
                    <div>
                      <p className="font-display font-bold text-[13pt]" style={{ color: NAVY }}>{m.name}</p>
                      <p className="text-[9pt] font-semibold" style={{ color: BLUE }}>{m.role}</p>
                      {m.bio && <p className="text-[9.5pt] mt-[2mm]">{m.bio}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
          {!OPTIONS.some((o) => on[o.key] && o.key !== 'prices' && o.key !== 'contact') && <Empty>Choose at least one section above.</Empty>}
        </Paper>
        {on.contact && (
          <section className="back relative mx-auto my-6 shadow-xl overflow-hidden" style={{ width: '210mm', height: '297mm', background: NAVY }}>
            <div className="absolute inset-x-0 top-0 h-[3mm]" style={{ background: `linear-gradient(90deg, ${BLUE}, #7cc8ec)` }} />
            <div className="absolute left-[20mm] right-[20mm] top-[70mm]">
              <p className="text-[11pt] font-semibold" style={{ color: '#7cc8ec' }}>Work with us</p>
              <h2 className="mt-[4mm] font-display font-extrabold text-white text-[28pt] leading-tight">{s.ctaTitle || "Let's work together"}</h2>
              {s.ctaText && <p className="mt-[6mm] text-[11.5pt] text-white/80 leading-relaxed max-w-[150mm]">{s.ctaText}</p>}
              <div className="mt-[14mm] grid grid-cols-2 gap-x-[8mm] gap-y-[4mm] max-w-[160mm]">
                {contacts.map(([k, v]) => <div key={k}><p className="text-[8.5pt] text-white/50">{k}</p><p className="text-[11pt] text-white font-semibold break-all">{v}</p></div>)}
              </div>
            </div>
            <img src={assetUrl('images/brand/logo-horizontal-white.png')} alt="estemsol" className="absolute left-[20mm] bottom-[22mm] h-[11mm] w-auto" />
            <p className="absolute right-[20mm] bottom-[24mm] text-[9pt] text-white/50">{todayLong}</p>
          </section>
        )}
      </div>
    </div>
  );
};

const Page: React.FC = () => {
  const gate = useAdminGate();
  if (gate.status === 'checking') return <Spinner />;
  if (gate.status === 'denied') return <Denied title="Company profile" />;
  return <Profile />;
};

mountPage(<Page />);
