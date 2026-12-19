import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Loader2, Mail, MessageCircle, Phone, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { whatsappLink } from '../lib/content';
import { btnDanger, btnGhost, btnPrimary, inputCls, Notice } from './ui';

// =====================================================================
// Partnerships: applications from partner.html
// =====================================================================

type Status = 'new' | 'in_discussion' | 'accepted' | 'declined' | 'archived';

interface Application {
  id: string;
  organisation: string;
  org_type: string;
  website: string;
  contact_name: string;
  contact_role: string;
  email: string;
  phone: string;
  location: string;
  partnership_types: string[];
  proposal: string;
  heard_from: string;
  status: Status;
  notes: string;
  created_at: string;
}

const STATUS: Record<Status, [string, string]> = {
  new: ['New', 'bg-sky-100 text-sky-700'],
  in_discussion: ['In discussion', 'bg-amber-100 text-amber-700'],
  accepted: ['Partner', 'bg-emerald-100 text-emerald-700'],
  declined: ['Declined', 'bg-slate-200 text-slate-600'],
  archived: ['Archived', 'bg-slate-100 text-slate-500'],
};
const when = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const site = (w: string) => (/^https?:\/\//i.test(w) ? w : `https://${w}`);

export const PartnersPanel: React.FC<{ isOwner: boolean; onCount?: (n: number) => void }> = ({ isOwner, onCount }) => {
  const [rows, setRows] = useState<Application[]>([]);
  const [filter, setFilter] = useState<Status | 'open' | 'all'>('open');
  const [openId, setOpenId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    const { data, error: err } = await supabase!.from('partner_applications').select('*').order('created_at', { ascending: false });
    if (err) {
      setError(/relation|does not exist|schema cache/i.test(err.message) ? 'Partnerships are not set up yet. Run supabase/partners.sql in Supabase → SQL Editor, then reload.' : err.message);
    } else {
      const list = (data as Application[]) || [];
      setRows(list);
      setError('');
      onCount?.(list.filter((r) => r.status === 'new').length);
    }
    setLoading(false);
  }, [onCount]);

  useEffect(() => {
    load();
  }, [load]);

  const update = async (r: Application, patch: Partial<Application>) => {
    setBusy(r.id);
    const { error: err } = await supabase!.from('partner_applications').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', r.id);
    setBusy('');
    if (err) setError(err.message);
    else load();
  };

  const remove = async (r: Application) => {
    if (!window.confirm(`Delete the application from ${r.organisation}? This cannot be undone.`)) return;
    const { error: err } = await supabase!.from('partner_applications').delete().eq('id', r.id);
    if (err) setError(err.message);
    else load();
  };

  if (loading) {
    return (
      <div className="py-16 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#1E88E5]" />
      </div>
    );
  }

  const shown = rows.filter((r) => (filter === 'all' ? true : filter === 'open' ? r.status === 'new' || r.status === 'in_discussion' : r.status === filter));
  const count = (s: Status) => rows.filter((r) => r.status === s).length;

  return (
    <div className="space-y-5">
      <Notice kind="info">
        Applications from the <a href="partner.html" target="_blank" rel="noopener noreferrer" className="font-semibold underline">Partner with us</a> page. The page promises a reply within 3 working days.
      </Notice>
      {error && <Notice kind="error">{error}</Notice>}

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['open', `To handle ${count('new') + count('in_discussion')}`],
            ['new', `New ${count('new')}`],
            ['in_discussion', `In discussion ${count('in_discussion')}`],
            ['accepted', `Partners ${count('accepted')}`],
            ['declined', `Declined ${count('declined')}`],
            ['archived', `Archived ${count('archived')}`],
            ['all', `All ${rows.length}`],
          ] as const
        ).map(([id, l]) => (
          <button key={id} type="button" onClick={() => setFilter(id)} className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${filter === id ? 'bg-[#0B1220] text-white' : 'bg-white border border-slate-200 text-slate-600'}`}>
            {l}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
          {rows.length ? 'Nothing in this list.' : 'No applications yet. Share partner.html with universities, NGOs and companies you would like to work with.'}
        </div>
      ) : (
        <ul className="space-y-2.5">
          {shown.map((r) => {
            const open = openId === r.id;
            const [sl, sc] = STATUS[r.status];
            const wa = whatsappLink(r.phone, `Hello ${r.contact_name.split(' ')[0]}, thank you for applying to partner with estemsol.`);
            return (
              <li key={r.id} className={`bg-white border rounded-2xl ${r.status === 'new' ? 'border-sky-300' : 'border-slate-200'}`}>
                <button type="button" onClick={() => setOpenId(open ? null : r.id)} className="w-full text-left p-4 flex flex-wrap items-center gap-3 cursor-pointer" aria-expanded={open}>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[#0B1220]">{r.organisation}</p>
                    <p className="text-xs text-slate-500">
                      {r.contact_name}
                      {r.contact_role ? `, ${r.contact_role}` : ''} • {r.partnership_types.join(', ') || 'Partnership'} • {when(r.created_at)}
                    </p>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${sc}`}>{sl}</span>
                </button>
                {open && (
                  <div className="px-4 pb-4 space-y-4 border-t border-slate-100 pt-4 text-sm">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-slate-600">
                      <p>
                        <span className="text-slate-400">Organisation type:</span> {r.org_type || '–'}
                      </p>
                      <p>
                        <span className="text-slate-400">Location:</span> {r.location || '–'}
                      </p>
                      <p>
                        <span className="text-slate-400">Heard about us:</span> {r.heard_from || '–'}
                      </p>
                      {r.website && (
                        <p>
                          <a href={site(r.website)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[#1E88E5] hover:underline">
                            {r.website} <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </p>
                      )}
                    </div>
                    <div className="rounded-xl bg-slate-50 p-4">
                      <p className="text-xs font-semibold text-slate-500">What they would like to do together</p>
                      <p className="mt-1.5 text-[#0B1220] whitespace-pre-line leading-relaxed">{r.proposal}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <a href={`mailto:${r.email}?subject=${encodeURIComponent('Partnership with estemsol')}`} className={btnGhost}>
                        <Mail className="w-4 h-4" /> {r.email}
                      </a>
                      {r.phone && (
                        <a href={`tel:${r.phone.replace(/\s+/g, '')}`} className={btnGhost}>
                          <Phone className="w-4 h-4" /> {r.phone}
                        </a>
                      )}
                      {wa && (
                        <a href={wa} target="_blank" rel="noopener noreferrer" className={btnGhost}>
                          <MessageCircle className="w-4 h-4" /> WhatsApp
                        </a>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-2 items-start">
                      <select aria-label="Status" className={inputCls} value={r.status} disabled={busy === r.id} onChange={(e) => update(r, { status: e.target.value as Status })}>
                        {(Object.keys(STATUS) as Status[]).map((s) => (
                          <option key={s} value={s}>
                            {STATUS[s][0]}
                          </option>
                        ))}
                      </select>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input aria-label="Notes" className={inputCls} placeholder="Notes for the team, e.g. call booked for Monday" value={notes[r.id] ?? r.notes} onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))} />
                        <button type="button" className={`${btnPrimary} shrink-0 whitespace-nowrap`} disabled={busy === r.id || (notes[r.id] ?? r.notes) === r.notes} onClick={() => update(r, { notes: notes[r.id] ?? r.notes })}>
                          Save note
                        </button>
                      </div>
                    </div>
                    {isOwner && (
                      <button type="button" className={btnDanger} onClick={() => remove(r)}>
                        <Trash2 className="w-4 h-4" /> Delete
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
