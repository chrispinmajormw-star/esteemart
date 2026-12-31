import React, { useCallback, useEffect, useState } from 'react';
import { Copy, ExternalLink, Loader2, LogOut, Map as MapIcon, Trash2 } from 'lucide-react';
import { mountPage } from '../../site/mount';
import { GisLayout, btnGreen } from '../ui/GisLayout';
import { supabase } from '../../lib/supabase';
import { signOut, useAccount } from '../../lib/auth';
import { encodeState, type ViewState } from '../explore/state';
import { AccountSettings } from '../../site/AccountSettings';

// =====================================================================
// /estemgis/account/: My EstemGIS. Saved maps and the GIS project
// requests sent while signed in. Signed-out visitors go to the EstemGIS
// sign-in page and come back here.
// =====================================================================

interface SavedMap { id: string; title: string; state: ViewState; updated_at: string; is_public: boolean }
interface Request { id: string; project_title: string; service: string; area: string; status: string; created_at: string }

const STATUS: Record<string, [string, string]> = {
  new: ['Received', 'bg-sky-100 text-sky-800'],
  in_discussion: ['In discussion', 'bg-amber-100 text-amber-800'],
  quoted: ['Quote sent', 'bg-violet-100 text-violet-800'],
  won: ['In progress', 'bg-emerald-100 text-emerald-800'],
  declined: ['Closed', 'bg-slate-200 text-slate-700'],
  archived: ['Closed', 'bg-slate-200 text-slate-700'],
};
const when = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const mapLink = (m: SavedMap) => `/estemgis/explore/#${encodeState(m.state)}`;

const OTHER: Record<string, [string, string][]> = {
  student: [['/learn.html', 'My courses on estemsol edu']],
  instructor: [['/teach.html', 'My classroom on estemsol edu']],
  freelancer: [['/market.html', 'My estemart marketplace']],
  client: [['/market.html', 'My estemart marketplace'], ['/training.html', 'Courses on estemsol edu']],
};

const MyGis: React.FC = () => {
  const { session, profile, loading } = useAccount();
  const [maps, setMaps] = useState<SavedMap[] | null>(null);
  const [requests, setRequests] = useState<Request[] | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  const [view, setView] = useState<'overview' | 'settings'>(['#settings', '#look'].includes(location.hash) ? 'settings' : 'overview');
  useEffect(() => {
    const onHash = () => setView(['#settings', '#look'].includes(location.hash) ? 'settings' : 'overview');
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const load = useCallback(async () => {
    if (!supabase) return;
    const uid = session?.user.id;
    const [m, r] = await Promise.all([
      supabase.from('gis_maps').select('id,title,state,updated_at,is_public').eq('owner', uid).order('updated_at', { ascending: false }),
      supabase.from('gis_inquiries').select('id,project_title,service,area,status,created_at').eq('user_id', uid).order('created_at', { ascending: false }),
    ]);
    if (m.error || r.error) setError(/does not exist|schema cache|column/i.test((m.error || r.error)!.message) ? 'EstemGIS accounts are being set up. Please try again later.' : (m.error || r.error)!.message);
    setMaps((m.data as SavedMap[]) || []);
    setRequests((r.data as Request[]) || []);
  }, [session]);

  useEffect(() => {
    if (loading) return;
    if (session && profile && !profile.memberships?.some((m) => m.area === 'gis')) supabase?.rpc('join_area', { p_area: 'gis', p_role: 'member' }).then(() => undefined, () => undefined);
    if (!session) {
      window.location.replace(`/account.html?side=gis&next=${encodeURIComponent(`/estemgis/account/${location.hash}`)}`);
      return;
    }
    load();
  }, [loading, session, load, profile]);

  const remove = async (m: SavedMap) => {
    if (!window.confirm(`Delete the saved map "${m.title}"?`)) return;
    const { error: err } = await supabase!.from('gis_maps').delete().eq('id', m.id);
    if (err) setError(err.message);
    else load();
  };
  const copy = async (m: SavedMap) => {
    try {
      await navigator.clipboard.writeText(location.origin + mapLink(m));
      setCopied(m.id);
      window.setTimeout(() => setCopied(''), 2500);
    } catch {
      window.prompt('Copy this link', location.origin + mapLink(m));
    }
  };

  if (loading || !session || maps === null) {
    return (
      <div className="py-24 flex flex-col items-center gap-3 text-[14px] text-[#52627A]" role="status">
        <Loader2 className="w-6 h-6 animate-spin text-accent-ink" />
        Opening My EstemGIS…
      </div>
    );
  }

  const others = profile ? OTHER[profile.role] || [] : [];
  return (
    <>
      <section className="bg-[#071C41] text-white">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[14px] text-[#9FB6D6]">{profile?.email || session.user.email}</p>
            <h1 className="mt-1 font-display font-extrabold text-[30px] sm:text-[38px] leading-tight">{profile?.full_name || 'My EstemGIS'}</h1>
          </div>
          <button type="button" onClick={() => signOut('/estemgis/')} className="inline-flex items-center gap-2 px-4 py-2.5 border border-white/30 text-[14px] font-semibold hover:bg-white hover:text-[#071C41] cursor-pointer">
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>
        <nav aria-label="My EstemGIS" className="max-w-6xl mx-auto px-5 sm:px-8 flex gap-1">
          {([['overview', 'Maps and requests'], ['settings', 'Account settings']] as const).map(([v, l]) => (
            <a
              key={v}
              href={v === 'overview' ? '#' : '#settings'}
              onClick={(e) => { e.preventDefault(); setView(v); history.replaceState(null, '', v === 'overview' ? location.pathname : '#settings'); }}
              aria-current={view === v ? 'page' : undefined}
              className={`px-4 py-3 text-[14.5px] font-semibold ${view === v ? 'bg-[#F7FAFD] text-[#071C41]' : 'text-[#C9D7E8] hover:text-white'}`}
            >
              {l}
            </a>
          ))}
        </nav>
      </section>
      {view === 'settings' ? (
        <div className="max-w-4xl mx-auto px-5 sm:px-8 py-10"><AccountSettings area="gis" /></div>
      ) : (
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10 grid lg:grid-cols-[1fr_320px] gap-10">
        <div className="space-y-10 min-w-0">
          {error && <p role="alert" className="border border-[#F1B0A8] bg-[#FDECEA] text-[#8A1C12] px-3 py-2 text-[14px]">{error}</p>}
          <section aria-labelledby="maps-h">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="maps-h" className="font-display font-bold text-[22px] text-[#071C41]">Saved maps</h2>
              <a href="/estemgis/explore/" className="text-[14px] font-semibold text-accent-ink hover:underline">Make a new map in the explorer</a>
            </div>
            {maps.length === 0 ? (
              <p className="mt-4 border border-dashed border-[#C9D7E8] p-6 text-[15px] text-[#52627A]">
                No saved maps yet. In the explorer, set up your layers and press <strong>Save</strong> at the top: the map is kept here and you can open it on any device.
              </p>
            ) : (
              <ul className="mt-4 border border-[#D6E4F3] bg-white divide-y divide-[#E3EBF5]">
                {maps.map((m) => (
                  <li key={m.id} className="p-4 flex flex-wrap items-center gap-3">
                    <MapIcon className="w-5 h-5 text-accent-ink shrink-0" aria-hidden="true" />
                    <div className="flex-1 min-w-0">
                      <a href={mapLink(m)} className="block font-semibold text-[15.5px] text-[#071C41] hover:underline truncate">{m.title}</a>
                      <span className="text-[13px] text-[#52627A]">Saved {when(m.updated_at)} · {m.state.l?.length || 0} layers</span>
                    </div>
                    <a href={mapLink(m)} className="inline-flex items-center gap-1.5 px-3 py-2 bg-accent text-on-accent text-[13.5px] font-semibold hover:bg-accent-strong">Open</a>
                    <button type="button" onClick={() => copy(m)} className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#D6E4F3] text-[13.5px] font-semibold hover:border-accent cursor-pointer">
                      <Copy className="w-4 h-4" /> {copied === m.id ? 'Link copied' : 'Copy link'}
                    </button>
                    <button type="button" onClick={() => remove(m)} aria-label={`Delete ${m.title}`} className="p-2 text-[#52627A] hover:text-[#B42318] cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="req-h">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="req-h" className="font-display font-bold text-[22px] text-[#071C41]">My project requests</h2>
              <a href="/estemgis/services/#start" className="text-[14px] font-semibold text-accent-ink hover:underline">Request a GIS project</a>
            </div>
            {(requests || []).length === 0 ? (
              <p className="mt-4 border border-dashed border-[#C9D7E8] p-6 text-[15px] text-[#52627A]">
                No requests yet. Requests you send while signed in appear here so you can see where each one stands.
              </p>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {requests!.map((r) => {
                  const [l, c] = STATUS[r.status] || [r.status, 'bg-slate-100 text-slate-700'];
                  return (
                    <li key={r.id} className="bg-white border border-[#D6E4F3] p-4 flex flex-wrap items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-[15.5px] text-[#071C41]">{r.project_title}</p>
                        <p className="text-[13px] text-[#52627A]">{[r.service, r.area].filter(Boolean).join(' · ') || 'GIS project'} · sent {when(r.created_at)}</p>
                      </div>
                      <span className={`px-2.5 py-1 text-[12px] font-bold ${c}`}>{l}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
        <aside className="space-y-6">
          <div className="border border-[#D6E4F3] bg-white p-5">
            <h2 className="font-display font-bold text-[17px] text-[#071C41]">Quick links</h2>
            <div className="mt-4 flex flex-col gap-2">
              <a href="/estemgis/explore/" className={btnGreen}>Open the explorer</a>
              <a href="/estemgis/data/" className="px-4 py-2.5 border border-[#D6E4F3] text-[14.5px] font-semibold text-[#071C41] hover:border-accent">Data catalogue</a>
              <a href="/estemgis/learn/" className="px-4 py-2.5 border border-[#D6E4F3] text-[14.5px] font-semibold text-[#071C41] hover:border-accent">GIS courses</a>
            </div>
          </div>
          <div className="border border-[#D6E4F3] bg-white p-5">
            <h2 className="font-display font-bold text-[17px] text-[#071C41]">Your estemsol account</h2>
            <p className="mt-2 text-[14px] text-[#52627A]">The same sign-in works across estemsol.</p>
            <ul className="mt-3 space-y-2 text-[14.5px]">
              {profile?.is_admin && (
                <li><a className="inline-flex items-center gap-1 font-semibold text-accent-ink hover:underline" href="/admin.html#estemgis">EstemGIS admin: requests and data status <ExternalLink className="w-3.5 h-3.5" /></a></li>
              )}
              {others.map(([href, label]) => (
                <li key={href}><a className="font-semibold text-accent-ink hover:underline" href={href}>{label}</a></li>
              ))}
              <li><a className="font-semibold text-accent-ink hover:underline" href="/">estemsol home</a></li>
            </ul>
          </div>
        </aside>
      </div>
      )}
    </>
  );
};

mountPage(
  <GisLayout page="account">
    <MyGis />
  </GisLayout>
);
