import React, { useEffect, useState } from 'react';
import { BadgeCheck, Check, ExternalLink, KeyRound, Loader2, LogOut, Map as MapIcon, GraduationCap, Store, SunMoon, UserRound } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { authError, rpcError, signOut, useAccount as useProfile } from '../lib/auth';
import { PasswordField } from './authFields';
import { ACCOUNT_CHANGED, type Area } from './useAccount';
import { WhatsAppOptIn } from '../components/market/WhatsAppOptIn';
import { hasRole, teaches, type Membership, type RoleArea } from '../lib/roles';
import { ThemeChooser } from './ThemeChooser';
import { DivisionLogo } from './DivisionLogo';

// =====================================================================
// Account settings: one account for all of estemsol, but each division
// (estemsol, estemsol edu, estemart, EstemGIS and the admin dashboard)
// shows its own short version in its own look: profile, password, look,
// that division's own settings and signing out. One section at a time.
// =====================================================================

const field = 'w-full border border-[#D6E4F3] bg-white px-3 py-2.5 text-[15px] text-[#0B1220] focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25';
const lbl = 'block text-[13.5px] font-semibold text-[#1F2E4A] mb-1.5';
const btnP = 'inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-accent text-on-accent text-[14.5px] font-semibold hover:bg-accent-strong disabled:opacity-50 cursor-pointer';
const btnL = 'inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-[#D6E4F3] text-[#071C41] text-[14.5px] font-semibold hover:border-accent disabled:opacity-50 cursor-pointer';

export type SettingsArea = Area | 'admin';
const AREA_NAME: Record<SettingsArea, string> = { main: 'estemsol', edu: 'estemsol edu', market: 'estemart', gis: 'EstemGIS', admin: 'the admin dashboard' };

const Card: React.FC<{ id: string; title: string; lead?: string; children: React.ReactNode }> = ({ id, title, lead, children }) => (
  <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-28">
    <h2 id={`${id}-h`} className="font-display font-bold text-[19px] text-[#071C41]">{title}</h2>
    {lead && <p className="mt-1 text-[14px] text-[#52627A]">{lead}</p>}
    <div className="mt-5">{children}</div>
  </section>
);

const Done: React.FC<{ text: string }> = ({ text }) => (
  <p role="status" className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#0F7A5C]">
    <Check className="w-4 h-4" /> {text}
  </p>
);
const Err: React.FC<{ text: string }> = ({ text }) => (
  <p role="alert" className="border border-[#F1B0A8] bg-[#FDECEA] text-[#8A1C12] px-3 py-2 text-[14px]">{text}</p>
);

// ---------------- EstemGIS preferences (kept on this device) ----------------
export const GIS_PREFS_KEY = 'estemgis.prefs';
export interface GisPrefs { basemap: string; coords: 'dd' | 'dms' | 'utm' }
export const readGisPrefs = (): GisPrefs => {
  try {
    return { basemap: 'osm', coords: 'dd', ...JSON.parse(localStorage.getItem(GIS_PREFS_KEY) || '{}') };
  } catch {
    return { basemap: 'osm', coords: 'dd' };
  }
};
const EXPORT_KEY = 'estemgis.export-options';

const GisSettings: React.FC = () => {
  const [p, setP] = useState<GisPrefs>(readGisPrefs);
  const [exp, setExp] = useState<{ projection?: string; paper?: string; format?: string; dpi?: number }>(() => {
    try {
      return JSON.parse(localStorage.getItem(EXPORT_KEY) || '{}');
    } catch {
      return {};
    }
  });
  const [saved, setSaved] = useState(false);
  const save = () => {
    try {
      localStorage.setItem(GIS_PREFS_KEY, JSON.stringify(p));
      localStorage.setItem(EXPORT_KEY, JSON.stringify({ ...JSON.parse(localStorage.getItem(EXPORT_KEY) || '{}'), ...exp }));
      setSaved(true);
      window.setTimeout(() => setSaved(false), 3000);
    } catch {
      /* storage not available */
    }
  };
  return (
    <div className="space-y-4">
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className={lbl} htmlFor="gp-base">Basemap when the explorer opens</label>
          <select id="gp-base" className={field} value={p.basemap} onChange={(e) => setP({ ...p, basemap: e.target.value })}>
            <option value="osm">Streets (OpenStreetMap)</option>
            <option value="hot">Humanitarian (OSM)</option>
            <option value="light">Light grey (Esri)</option>
            <option value="dark">Dark grey (Esri)</option>
            <option value="topo">Terrain (OpenTopoMap)</option>
            <option value="imagery">Satellite (Esri World Imagery)</option>
          </select>
        </div>
        <div>
          <label className={lbl} htmlFor="gp-coord">Coordinates under the pointer</label>
          <select id="gp-coord" className={field} value={p.coords} onChange={(e) => setP({ ...p, coords: e.target.value as GisPrefs['coords'] })}>
            <option value="dd">Decimal degrees (-15.78600, 35.00500)</option>
            <option value="dms">Degrees, minutes, seconds</option>
            <option value="utm">UTM zone 36S (metres)</option>
          </select>
        </div>
        <div>
          <label className={lbl} htmlFor="gp-proj">Map export coordinate system</label>
          <select id="gp-proj" className={field} value={exp.projection || 'utm36s'} onChange={(e) => setExp({ ...exp, projection: e.target.value })}>
            <option value="utm36s">WGS 1984 UTM Zone 36S (EPSG:32736)</option>
            <option value="webmercator">Web Mercator, degree grid (EPSG:3857)</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={lbl} htmlFor="gp-paper">Export paper</label>
            <select id="gp-paper" className={field} value={exp.paper || 'A4'} onChange={(e) => setExp({ ...exp, paper: e.target.value })}>
              {['A4', 'A3', 'A2', 'Letter'].map((x) => <option key={x}>{x}</option>)}
            </select>
          </div>
          <div>
            <label className={lbl} htmlFor="gp-fmt">Export format</label>
            <select id="gp-fmt" className={field} value={exp.format || 'pdf'} onChange={(e) => setExp({ ...exp, format: e.target.value })}>
              <option value="pdf">PDF</option>
              <option value="png">PNG</option>
              <option value="jpeg">JPEG</option>
            </select>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={btnP} onClick={save}>Save EstemGIS settings</button>
        {saved && <Done text="Saved on this device" />}
      </div>
      <p className="text-[13px] text-[#52627A]">These settings are kept in this browser. Saved maps and project requests are kept in your account and appear on every device.</p>
    </div>
  );
};

// ---------------- roles in each area ----------------
const ROLE_ROWS: { area: RoleArea; role: string; title: string; what: string; join: string }[] = [
  { area: 'edu', role: 'student', title: 'Student', what: 'Take courses and earn certificates on estemsol edu.', join: 'Start learning' },
  { area: 'edu', role: 'instructor', title: 'Instructor', what: 'Teach courses on estemsol edu. estemsol checks and approves instructors.', join: 'Apply to teach' },
  { area: 'market', role: 'client', title: 'Client', what: 'Hire reviewed freelancers and post jobs on estemart.', join: 'Hire on estemart' },
  { area: 'market', role: 'freelancer', title: 'Freelancer', what: 'Sell your services on estemart. Your profile is reviewed before clients see it.', join: 'Become a freelancer' },
  { area: 'gis', role: 'member', title: 'EstemGIS', what: 'Save maps and follow GIS project requests.', join: 'Use EstemGIS' },
];
const AREA_TITLE: Record<RoleArea, string> = { edu: 'estemsol edu', market: 'estemart', gis: 'EstemGIS' };

const Roles: React.FC<{ memberships: Membership[]; onChanged: () => void; only?: RoleArea }> = ({ memberships, onChanged, only }) => {
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const join = async (area: RoleArea, role: string) => {
    setErr('');
    setMsg('');
    // becoming a freelancer means filling in a profile for clients
    if (area === 'market' && role === 'freelancer') {
      window.location.href = '/market.html#profile';
      return;
    }
    setBusy(`${area}:${role}`);
    const { data, error } = await supabase!.rpc('join_area', { p_area: area, p_role: role });
    setBusy('');
    if (error) return setErr(/join_area|function/i.test(error.message) ? 'Adding roles is being set up. Please try again later.' : rpcError(error.message));
    setMsg(data === 'pending' ? 'Thank you. estemsol will review your application to teach. Choose the courses you want to teach in My classroom.' : 'Added to your account.');
    onChanged();
    window.dispatchEvent(new Event(ACCOUNT_CHANGED));
  };
  return (
    <div className="space-y-4">
      {!only && <p className="text-[14px] text-[#52627A]">Your one account can have a role in each area. Add a role any time; you keep the ones you have.</p>}
      {(only ? [only] : (['edu', 'market', 'gis'] as RoleArea[])).map((area) => (
        <div key={area}>
          {!only && <h3 className="text-[13px] font-bold text-[#071C41] mb-1.5">{AREA_TITLE[area]}</h3>}
          <ul className="border border-[#E3EBF5] divide-y divide-[#E3EBF5]">
            {ROLE_ROWS.filter((r) => r.area === area).map((r) => {
              const m = memberships.find((x) => x.area === r.area && x.role === r.role);
              const key = `${r.area}:${r.role}`;
              return (
                <li key={key} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="flex-1 min-w-[200px]">
                    <p className="font-semibold text-[15px] text-[#071C41]">{r.title}</p>
                    <p className="text-[13px] text-[#52627A]">{r.what}</p>
                  </div>
                  {m?.status === 'active' ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[12.5px] font-bold bg-[#E7F5EF] text-[#0F7A5C]"><BadgeCheck className="w-4 h-4" /> {r.role === 'instructor' ? 'Approved' : 'You have this role'}</span>
                  ) : m?.status === 'pending' ? (
                    <span className="px-2.5 py-1 text-[12.5px] font-bold bg-[#FBF3E2] text-[#7A4D06]">Waiting for approval</span>
                  ) : (
                    <div className="flex items-center gap-2">
                      {m?.status === 'rejected' && <span className="text-[12.5px] text-[#B42318]">Not approved last time</span>}
                      <button type="button" className={btnL} onClick={() => join(r.area, r.role)} disabled={busy === key}>
                        {busy === key && <Loader2 className="w-4 h-4 animate-spin" />}
                        {m?.status === 'rejected' ? 'Apply again' : r.join}
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {msg && <Done text={msg} />}
      {err && <Err text={err} />}
    </div>
  );
};

// ---------------- the page body ----------------
type Section = 'details' | 'password' | 'look' | 'division' | 'roles' | 'areas' | 'signout';
const DIVISION_OF: Record<SettingsArea, 'web' | 'edu' | 'market' | 'gis'> = { main: 'web', admin: 'web', edu: 'edu', market: 'market', gis: 'gis' };
const DIVISION_TAB: Partial<Record<SettingsArea, [string, React.ElementType]>> = {
  edu: ['Learning', GraduationCap],
  market: ['Marketplace', Store],
  gis: ['Map settings', MapIcon],
};
const sectionsFor = (area: SettingsArea): Section[] =>
  area === 'main' ? ['details', 'password', 'look', 'roles', 'areas', 'signout']
    : area === 'admin' ? ['details', 'password', 'look', 'signout']
      : ['details', 'password', 'look', 'division', 'signout'];
const fromHash = (area: SettingsArea): Section => {
  const h = location.hash.replace('#', '');
  const all = sectionsFor(area);
  if (all.includes(h as Section)) return h as Section;
  if (['gis', 'market', 'edu'].includes(h) || (h === 'roles' && area !== 'main')) return all.includes('division') ? 'division' : 'details';
  return 'details';
};

export const AccountSettings: React.FC<{ area: SettingsArea; onSignOut?: () => void }> = ({ area, onSignOut }) => {
  const { session, profile, loading, refresh } = useProfile();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [busy, setBusy] = useState('');
  const [ok, setOk] = useState('');
  const [err, setErr] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [sec, setSec] = useState<Section>(() => fromHash(area));

  useEffect(() => {
    const on = () => setSec(fromHash(area));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, [area]);
  useEffect(() => {
    if (!profile) return;
    setName(profile.full_name || '');
    setPhone(profile.phone || '');
    setBio(profile.bio || '');
  }, [profile]);

  const go = (s: Section) => {
    setSec(s);
    setErr('');
    setOk('');
    // EstemGIS keeps "#settings" in its address for the settings view
    if (area !== 'gis' && area !== 'admin') history.replaceState(null, '', `${location.pathname}${location.search}#${s}`);
  };

  const saveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setOk('');
    if (name.trim().length < 2) return setErr('Please enter your full name.');
    setBusy('details');
    const { error } = await supabase!.rpc('update_my_profile', { p_full_name: name.trim(), p_phone: phone.trim(), p_bio: bio });
    setBusy('');
    if (error) return setErr(rpcError(error.message));
    setOk('details');
    window.dispatchEvent(new Event(ACCOUNT_CHANGED));
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setOk('');
    if (pw.length < 8) return setErr('Use at least 8 characters for your new password.');
    if (pw !== pw2) return setErr('The two passwords are not the same.');
    setBusy('password');
    const { error } = await supabase!.auth.updateUser({ password: pw });
    setBusy('');
    if (error) return setErr(authError(error.message));
    setPw('');
    setPw2('');
    setOk('password');
  };

  if (loading)
    return (
      <div className="py-20 flex justify-center" role="status">
        <Loader2 className="w-6 h-6 animate-spin text-accent-ink" />
      </div>
    );
  if (!session || !profile) return null;

  const ms = profile.memberships || [];
  const isTeacher = teaches(ms) || (profile.role === 'instructor' && profile.instructor_status !== 'rejected');
  const isSeller = hasRole(ms, 'market', 'freelancer') || profile.role === 'freelancer';
  const areas: [string, string, string][] = [
    [isTeacher ? '/teach.html' : '/learn.html', isTeacher ? 'My classroom' : 'My learning', 'estemsol edu'],
    ['/market.html', 'My marketplace', 'estemart'],
    ['/estemgis/account/', 'My EstemGIS', 'Saved maps and GIS requests'],
  ];
  if (profile.is_admin) areas.unshift(['/admin.html', 'Admin dashboard', 'estemsol'] as [string, string, string]);
  const signOutTo = area === 'gis' ? '/estemgis/' : area === 'main' || area === 'admin' ? '/account.html' : `/account.html?side=${area}`;

  const TABS: Record<Section, [string, React.ElementType]> = {
    details: ['Profile', UserRound],
    password: ['Password', KeyRound],
    look: ['Look', SunMoon],
    division: DIVISION_TAB[area] || ['Settings', BadgeCheck],
    roles: ['Roles', BadgeCheck],
    areas: ['Your areas', ExternalLink],
    signout: ['Sign out', LogOut],
  };
  const list = sectionsFor(area);

  return (
    <div data-account-settings={area} className="bg-white border border-[#D6E4F3] grid md:grid-cols-[220px_1fr]">
      <nav aria-label="Account settings" className="border-b md:border-b-0 md:border-r border-[#E3EBF5] bg-[#F7FAFD]">
        <div className="hidden md:flex items-center gap-2 px-4 py-4 border-b border-[#E3EBF5]">
          <DivisionLogo division={DIVISION_OF[area]} className="h-6 w-auto" />
        </div>
        <ul className="flex md:flex-col overflow-x-auto md:overflow-visible p-2 gap-1" role="tablist" aria-orientation="vertical">
          {list.map((k) => {
            const [label, Icon] = TABS[k];
            const on = sec === k;
            return (
              <li key={k} className="shrink-0">
                <button type="button" role="tab" id={`as-tab-${k}`} aria-selected={on} aria-controls="as-panel" onClick={() => go(k)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-[14.5px] font-semibold text-left whitespace-nowrap border-l-[3px] ${on ? 'border-accent bg-white text-[#071C41]' : 'border-transparent text-[#52627A] hover:text-[#071C41] hover:bg-white/70'}`}>
                  <Icon className={`w-4 h-4 ${on ? 'text-accent-ink' : ''}`} aria-hidden="true" /> {label}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
      <div id="as-panel" role="tabpanel" aria-labelledby={`as-tab-${sec}`} className="p-5 sm:p-7 min-w-0 space-y-5">
        {err && <Err text={err} />}

        {sec === 'details' && (
          <Card id="details" title="Profile" lead={`One estemsol account. Your name shows at the top of ${AREA_NAME[area]}${area === 'edu' ? ' and on certificates' : area === 'market' ? ' and on quotes' : ''}.`}>
            <form onSubmit={saveDetails} className="space-y-4 max-w-xl">
              <div>
                <label className={lbl} htmlFor="as-name">Full name</label>
                <input id="as-name" className={field} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={120} required />
              </div>
              <div>
                <label className={lbl} htmlFor="as-phone">Phone or WhatsApp</label>
                <input id="as-phone" className={field} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" maxLength={40} placeholder="+265" />
              </div>
              <div>
                <span className={lbl}>Email</span>
                <p className="px-3 py-2.5 bg-[#F2F6FB] border border-[#E3EBF5] text-[15px] text-[#1F2E4A] break-all">{profile.email || session.user.email}</p>
                <p className="mt-1 text-[12.5px] text-[#52627A]">To change your sign-in email, contact estemsol.</p>
              </div>
              {(area === 'edu' ? isTeacher : area === 'market' ? isSeller : area === 'main' && (isTeacher || isSeller)) && (
                <div>
                  <label className={lbl} htmlFor="as-bio">About you</label>
                  <textarea id="as-bio" rows={4} className={field} value={bio} onChange={(e) => setBio(e.target.value)} maxLength={2000} placeholder={isTeacher && area !== 'market' ? 'Your experience and what you teach' : 'Your skills and the work you do'} />
                </div>
              )}
              <div className="flex flex-wrap items-center gap-3">
                <button type="submit" className={btnP} disabled={busy === 'details'}>
                  {busy === 'details' && <Loader2 className="w-4 h-4 animate-spin" />} Save profile
                </button>
                {ok === 'details' && <Done text="Your profile is saved" />}
              </div>
            </form>
          </Card>
        )}

        {sec === 'password' && (
          <Card id="password" title="Password" lead="Changes the password for your estemsol account everywhere.">
            <form onSubmit={savePassword} className="space-y-4 max-w-md">
              <div>
                <label className={lbl} htmlFor="as-pw">New password</label>
                <PasswordField id="as-pw" value={pw} onChange={setPw} className={field} autoComplete="new-password" minLength={8} showStrength />
              </div>
              <div>
                <label className={lbl} htmlFor="as-pw2">Type it again</label>
                <PasswordField id="as-pw2" value={pw2} onChange={setPw2} className={field} autoComplete="new-password" minLength={8} />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button type="submit" className={btnP} disabled={busy === 'password' || !pw}>
                  {busy === 'password' && <Loader2 className="w-4 h-4 animate-spin" />} Change password
                </button>
                {ok === 'password' && <Done text="Password changed" />}
              </div>
            </form>
          </Card>
        )}

        {sec === 'look' && (
          <Card id="look" title="Look">
            <ThemeChooser variant="page" />
          </Card>
        )}

        {sec === 'division' && area === 'gis' && (
          <Card id="gis" title="Map settings" lead="How EstemGIS opens and exports maps on this device.">
            <GisSettings />
          </Card>
        )}
        {sec === 'division' && area === 'market' && (
          <Card id="market" title="Marketplace" lead="Your roles and messages on estemart.">
            <div className="space-y-6">
              <Roles memberships={ms} onChanged={refresh} only="market" />
              <WhatsAppOptIn side={isSeller ? 'freelancer' : 'client'} />
              <div className="flex flex-wrap gap-2">
                <a href="/market.html#profile" className={btnL}>{isSeller ? 'Edit my freelancer profile' : 'Become a freelancer'}</a>
                <a href="/market.html#requests" className={btnL}>My requests and quotes</a>
              </div>
            </div>
          </Card>
        )}
        {sec === 'division' && area === 'edu' && (
          <Card id="edu" title="Learning" lead="Your roles and courses on estemsol edu.">
            <div className="space-y-5">
              <Roles memberships={ms} onChanged={refresh} only="edu" />
              <div className="flex flex-wrap gap-2">
                <a href={isTeacher ? '/teach.html' : '/learn.html'} className={btnL}>{isTeacher ? 'My classroom' : 'My courses and certificates'}</a>
                <a href="/training.html" className={btnL}>Browse courses</a>
                {isTeacher && profile.courses?.length ? <span className="self-center text-[13.5px] text-[#52627A]">Teaching {profile.courses.length} course{profile.courses.length === 1 ? '' : 's'}</span> : null}
              </div>
              <p className="text-[13px] text-[#52627A]">Class announcements and messages appear under the bell at the top of estemsol edu.</p>
            </div>
          </Card>
        )}

        {sec === 'roles' && (
          <Card id="roles" title="Roles">
            <Roles memberships={ms} onChanged={refresh} />
          </Card>
        )}

        {sec === 'areas' && (
          <Card id="areas" title="Your areas" lead="One account works everywhere. Open any of your areas:">
            <ul className="grid sm:grid-cols-2 gap-2">
              {areas.map(([href, l, sub]) => (
                <li key={href}>
                  <a href={href} className="block border border-[#D6E4F3] px-4 py-3 hover:border-accent">
                    <span className="block font-semibold text-[15px] text-[#071C41]">{l}</span>
                    <span className="block text-[13px] text-[#52627A]">{sub}</span>
                  </a>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {sec === 'signout' && (
          <Card id="security" title="Sign out">
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btnL} onClick={() => (onSignOut ? onSignOut() : signOut(signOutTo))}>
                <LogOut className="w-4 h-4" /> Sign out
              </button>
              <button
                type="button"
                className={btnL}
                onClick={async () => {
                  await supabase?.auth.signOut({ scope: 'global' });
                  if (onSignOut) onSignOut();
                  else window.location.href = signOutTo;
                }}
              >
                Sign out on every device
              </button>
            </div>
            <p className="mt-3 text-[13px] text-[#52627A]">
              Use "every device" if you signed in on a shared or lost computer or phone. To close your account and remove your details, <a href="/contact.html" className="underline">contact estemsol</a>.
            </p>
          </Card>
        )}
      </div>
    </div>
  );
};
