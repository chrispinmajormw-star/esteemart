import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Loader2, Mail, MessageCircle, Phone, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { whatsappLink } from '../lib/content';
import { btnDanger, btnGhost, btnPrimary, inputCls, Notice } from './ui';
import { SourceStatus } from '../estemgis/ui/blocks';

// =====================================================================
// EstemGIS: project requests from the GIS pages, saved-map numbers and
// the live status of every connected data service.
// =====================================================================

type Status = 'new' | 'in_discussion' | 'quoted' | 'won' | 'declined' | 'archived';
interface Inquiry {
  id: string;
  organisation: string;
  contact_name: string;
  email: string;
  phone: string;
  project_title: string;
  service: string;
  area: string;
  available_data: string;
  desired_output: string;
  timeline: string;
  budget: string;
  description: string;
  source_page: string;
  status: Status;
  notes: string;
  created_at: string;
}
interface Stats { inquiries_new: number; inquiries_total: number; maps_total: number; map_makers: number; favorites_total: number }

const STATUS: Record<Status, [string, string]> = {
  new: ['New', 'bg-sky-100 text-sky-700'],
  in_discussion: ['In discussion', 'bg-amber-100 text-amber-700'],
  quoted: ['Quoted', 'bg-violet-100 text-violet-700'],
  won: ['Won', 'bg-emerald-100 text-emerald-700'],
  declined: ['Declined', 'bg-slate-200 text-slate-600'],
  archived: ['Archived', 'bg-slate-100 text-slate-500'],
};
const when = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export const EstemGisPanel: React.FC<{ isOwner: boolean; onCount?: (n: number) => void }> = ({ isOwner, onCount }) => {
  const [view, setView] = useState<'requests' | 'status' | 'community'>('requests');
  const [rows, setRows] = useState<Inquiry[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [filter, setFilter] = useState<Status | 'open' | 'all'>('open');
  const [openId, setOpenId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    const [{ data, error: err }, st] = await Promise.all([
      supabase!.from('gis_inquiries').select('*').order('created_at', { ascending: false }),
      supabase!.rpc('gis_admin_stats'),
    ]);
    if (err) setError(/relation|does not exist|schema cache/i.test(err.message) ? 'EstemGIS is not set up in the database yet. Run supabase/estemgis.sql and then lms-phase4.sql in Supabase → SQL Editor, then reload.' : err.message);
    else {
      const list = (data as Inquiry[]) || [];
      setRows(list);
      setError('');
      onCount?.(list.filter((r) => r.status === 'new').length);
    }
    if (!st.error && st.data) setStats(st.data as Stats);
    setLoading(false);
  }, [onCount]);
  useEffect(() => {
    load();
  }, [load]);

  const update = async (r: Inquiry, patch: Partial<Inquiry>) => {
    setBusy(r.id);
    const { error: err } = await supabase!.from('gis_inquiries').update(patch).eq('id', r.id);
    setBusy('');
    if (err) setError(err.message);
    else load();
  };
  const remove = async (r: Inquiry) => {
    if (!window.confirm(`Delete the request "${r.project_title}"? This cannot be undone.`)) return;
    const { error: err } = await supabase!.from('gis_inquiries').delete().eq('id', r.id);
    if (err) setError(err.message);
    else load();
  };

  if (loading) return <div className="py-16 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-accent-ink" /></div>;
  const shown = rows.filter((r) => (filter === 'all' ? true : filter === 'open' ? ['new', 'in_discussion', 'quoted'].includes(r.status) : r.status === filter));
  const count = (s: Status) => rows.filter((r) => r.status === s).length;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          ['New requests', stats?.inquiries_new ?? count('new')],
          ['All requests', stats?.inquiries_total ?? rows.length],
          ['Saved maps', stats?.maps_total ?? '–'],
          ['People saving maps', stats?.map_makers ?? '–'],
        ].map(([l, v]) => (
          <div key={String(l)} className="bg-white border border-slate-200 p-4">
            <p className="text-xs text-slate-500">{l}</p>
            <p className="mt-1 text-2xl font-bold text-[#0B1220]">{v}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {(['requests', 'community', 'status'] as const).map((v) => (
          <button key={v} type="button" onClick={() => setView(v)} className={`px-3 py-1.5 text-sm font-semibold ${view === v ? 'bg-[#071C41] text-white' : 'bg-white border border-slate-200 text-slate-600'}`}>
            {v === 'requests' ? 'Project requests' : v === 'community' ? 'Community data' : 'Data source status'}
          </button>
        ))}
        <a href="estemgis/" target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex items-center gap-1 text-sm text-accent-ink font-semibold hover:underline">Open EstemGIS <ExternalLink className="w-3.5 h-3.5" /></a>
      </div>
      {error && <Notice kind="error">{error}</Notice>}

      {view === 'community' ? (
        <CommunityData />
      ) : view === 'status' ? (
        <div className="space-y-3">
          <Notice kind="info">Checked live from this browser. If MASDAP or HDX show "Not responding", first make sure the gis-proxy edge function is deployed with Verify JWT off (see ESTEMGIS-SETUP.md).</Notice>
          <SourceStatus />
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {([
              ['open', `To handle ${count('new') + count('in_discussion') + count('quoted')}`],
              ['new', `New ${count('new')}`],
              ['in_discussion', `In discussion ${count('in_discussion')}`],
              ['quoted', `Quoted ${count('quoted')}`],
              ['won', `Won ${count('won')}`],
              ['declined', `Declined ${count('declined')}`],
              ['archived', `Archived ${count('archived')}`],
              ['all', `All ${rows.length}`],
            ] as const).map(([id, l]) => (
              <button key={id} type="button" onClick={() => setFilter(id)} className={`px-3 py-1.5 text-xs font-semibold cursor-pointer ${filter === id ? 'bg-[#0B1220] text-white' : 'bg-white border border-slate-200 text-slate-600'}`}>{l}</button>
            ))}
          </div>
          {shown.length === 0 ? (
            <div className="border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">{rows.length ? 'Nothing in this list.' : 'No GIS project requests yet. They arrive from the EstemGIS services, contact and solution pages.'}</div>
          ) : (
            <ul className="space-y-2.5">
              {shown.map((r) => {
                const open = openId === r.id;
                const [sl, sc] = STATUS[r.status];
                const wa = whatsappLink(r.phone, `Hello ${r.contact_name.split(' ')[0]}, thank you for your GIS project request to EstemGIS.`);
                const detail: [string, string][] = [['Organisation', r.organisation], ['Service', r.service], ['Area', r.area], ['Output wanted', r.desired_output], ['Timeline', r.timeline], ['Budget', r.budget], ['Data they have', r.available_data], ['Sent from', r.source_page]];
                return (
                  <li key={r.id} className={`bg-white border ${r.status === 'new' ? 'border-sky-300' : 'border-slate-200'}`}>
                    <button type="button" onClick={() => setOpenId(open ? null : r.id)} className="w-full text-left p-4 flex flex-wrap items-center gap-3 cursor-pointer" aria-expanded={open}>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-[#0B1220]">{r.project_title}</p>
                        <p className="text-xs text-slate-500">{r.contact_name}{r.organisation ? `, ${r.organisation}` : ''} • {r.service || 'GIS project'} • {when(r.created_at)}</p>
                      </div>
                      <span className={`px-2.5 py-1 text-[11px] font-bold ${sc}`}>{sl}</span>
                    </button>
                    {open && (
                      <div className="px-4 pb-4 space-y-4 border-t border-slate-100 pt-4 text-sm">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-slate-600">
                          {detail.filter(([, v]) => v).map(([k, v]) => <p key={k}><span className="text-slate-400">{k}:</span> {v}</p>)}
                        </div>
                        <div className="bg-slate-50 p-4">
                          <p className="text-xs font-semibold text-slate-500">Project description</p>
                          <p className="mt-1.5 text-[#0B1220] whitespace-pre-line leading-relaxed">{r.description}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <a href={`mailto:${r.email}?subject=${encodeURIComponent(`EstemGIS: ${r.project_title}`)}`} className={btnGhost}><Mail className="w-4 h-4" /> {r.email}</a>
                          {r.phone && <a href={`tel:${r.phone.replace(/\s+/g, '')}`} className={btnGhost}><Phone className="w-4 h-4" /> {r.phone}</a>}
                          {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className={btnGhost}><MessageCircle className="w-4 h-4" /> WhatsApp</a>}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-2 items-start">
                          <select aria-label="Status" className={inputCls} value={r.status} disabled={busy === r.id} onChange={(e) => update(r, { status: e.target.value as Status })}>
                            {(Object.keys(STATUS) as Status[]).map((s) => <option key={s} value={s}>{STATUS[s][0]}</option>)}
                          </select>
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input aria-label="Notes" className={inputCls} placeholder="Notes for the team" value={notes[r.id] ?? r.notes} onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))} />
                            <button type="button" className={`${btnPrimary} shrink-0 whitespace-nowrap`} disabled={busy === r.id || (notes[r.id] ?? r.notes) === r.notes} onClick={() => update(r, { notes: notes[r.id] ?? r.notes })}>Save note</button>
                          </div>
                        </div>
                        {isOwner && <button type="button" className={btnDanger} onClick={() => remove(r)}><Trash2 className="w-4 h-4" /> Delete</button>}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
};

// ---------- public "My data" layers people have shared, with Hide / Unhide ----------
interface PublicLayer { id: string; name: string; org_name: string; description: string; geom_type: string; feature_count: number; hidden_by_admin: boolean; updated_at: string }
const CommunityData: React.FC = () => {
  const [rows, setRows] = useState<PublicLayer[] | null>(null);
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    const { data, error } = await supabase!.from('gis_datasets').select('id,name,org_name,description,geom_type,feature_count,hidden_by_admin,updated_at').eq('visibility', 'public').order('updated_at', { ascending: false }).limit(300);
    if (error) setErr(/does not exist|schema cache/.test(error.message) ? 'My data is not set up yet: run supabase/gis-mydata.sql, then lms-phase4.sql.' : error.message);
    setRows((data as PublicLayer[]) || []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const setHidden = async (r: PublicLayer, hidden: boolean) => {
    if (hidden && !window.confirm(`Hide “${r.name}” from everyone except its owner? Do this for layers that are misleading, offensive or expose private information.`)) return;
    const { error } = await supabase!.rpc('gis_dataset_set_hidden', { p_id: r.id, p_hidden: hidden });
    if (error) return setErr(error.message);
    load();
  };
  if (rows === null) return <p className="text-sm text-slate-500"><Loader2 className="inline w-4 h-4 animate-spin mr-1" /> Loading…</p>;
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">Layers people and organisations made <b>public</b> from My data in the EstemGIS Explorer. They are marked “not checked by EstemGIS”. Hide any that are misleading, offensive or show private information; the owner keeps their data. Private and link-only layers are not listed here.</p>
      {err && <Notice kind="error">{err}</Notice>}
      {rows.length === 0 ? <p className="text-sm text-slate-500">No public layers yet.</p> : (
        <ul className="bg-white border border-slate-200 divide-y divide-slate-100">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="flex-1 min-w-[220px]">
                <p className="font-semibold text-[#0B1220]">{r.name} {r.hidden_by_admin && <span className="ml-1 px-1.5 py-0.5 text-[11px] font-bold bg-rose-100 text-rose-700">Hidden</span>}</p>
                <p className="text-xs text-slate-500">{r.org_name || 'No organisation given'} · {r.feature_count} {r.geom_type === 'Point' ? 'points' : r.geom_type === 'LineString' ? 'lines' : 'areas'} · updated {when(r.updated_at)}</p>
                {r.description && <p className="text-xs text-slate-600 mt-1 line-clamp-2">{r.description}</p>}
              </div>
              <a href={`estemgis/explore/?data=${r.id}`} target="_blank" rel="noopener noreferrer" className={btnGhost}><ExternalLink className="w-4 h-4" /> View</a>
              {r.hidden_by_admin ? <button type="button" className={btnPrimary} onClick={() => setHidden(r, false)}>Unhide</button> : <button type="button" className={btnDanger} onClick={() => setHidden(r, true)}>Hide</button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
