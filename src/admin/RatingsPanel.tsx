import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Stars } from '../components/Stars';
import { btnGhost, Notice } from './ui';

// =====================================================================
// Ratings & reviews: every course and freelancer review, newest first.
// Admins can hide a review (it disappears publicly and its stars stop counting).
// =====================================================================

interface Row {
  id: string;
  kind: 'course' | 'freelancer';
  subject: string;
  author: string;
  rating: number;
  comment: string;
  hidden: boolean;
  date: string;
  extra?: string;
}

const when = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export const RatingsPanel: React.FC = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [filter, setFilter] = useState<'all' | 'course' | 'freelancer' | 'low' | 'hidden'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    const [cr, fr, cs, fl] = await Promise.all([
      supabase!.from('course_reviews').select('*').order('updated_at', { ascending: false }),
      supabase!.from('freelancer_reviews').select('*').order('updated_at', { ascending: false }),
      supabase!.from('courses').select('id, title'),
      supabase!.from('freelancers').select('id, display_name'),
    ]);
    if (cr.error) {
      setError(/relation|does not exist|schema cache/i.test(cr.error.message) ? 'Ratings are not set up yet. Run supabase/ratings.sql in Supabase → SQL Editor, then reload.' : cr.error.message);
      setLoading(false);
      return;
    }
    const title = new Map(((cs.data as { id: string; title: string }[]) || []).map((c) => [c.id, c.title]));
    const name = new Map(((fl.data as { id: string; display_name: string }[]) || []).map((f) => [f.id, f.display_name]));
    type CR = { id: string; course_id: string; author_name: string; rating: number; comment: string; hidden: boolean; updated_at: string };
    type FR = CR & { freelancer_id: string; project_title: string };
    const all: Row[] = [
      ...((cr.data as CR[]) || []).map((r) => ({
        id: r.id, kind: 'course' as const, subject: title.get(r.course_id) || r.course_id, author: r.author_name,
        rating: r.rating, comment: r.comment, hidden: r.hidden, date: r.updated_at,
      })),
      ...((fr.data as FR[]) || []).map((r) => ({
        id: r.id, kind: 'freelancer' as const, subject: name.get(r.freelancer_id) || 'Freelancer', author: r.author_name,
        rating: r.rating, comment: r.comment, hidden: r.hidden, date: r.updated_at, extra: r.project_title,
      })),
    ].sort((a, b) => b.date.localeCompare(a.date));
    setRows(all);
    setError('');
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (r: Row) => {
    setBusy(r.id);
    const { error: err } = await supabase!.rpc('set_review_hidden', { p_kind: r.kind, p_id: r.id, p_hidden: !r.hidden });
    setBusy('');
    if (err) setError(err.message);
    else load();
  };

  const stats = useMemo(() => {
    const avg = (k: Row['kind']) => {
      const v = rows.filter((r) => r.kind === k && !r.hidden);
      return v.length ? (v.reduce((s, r) => s + r.rating, 0) / v.length).toFixed(1) : '–';
    };
    return [
      ['Course reviews', rows.filter((r) => r.kind === 'course').length, `average ${avg('course')}★`],
      ['Freelancer reviews', rows.filter((r) => r.kind === 'freelancer').length, `average ${avg('freelancer')}★`],
      ['2★ or lower', rows.filter((r) => r.rating <= 2 && !r.hidden).length, 'worth a look'],
      ['Hidden', rows.filter((r) => r.hidden).length, 'not shown publicly'],
    ] as const;
  }, [rows]);

  if (loading) {
    return (
      <div className="py-16 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#1E88E5]" />
      </div>
    );
  }

  const shown = rows.filter((r) =>
    filter === 'all' ? true : filter === 'low' ? r.rating <= 2 && !r.hidden : filter === 'hidden' ? r.hidden : r.kind === filter
  );

  return (
    <div className="space-y-5">
      <Notice kind="info">
        Only students with a paid course and clients who approved a freelancer's work can leave reviews. Hiding a review removes it from the website and its stars stop counting
        towards the ranking. Use it for abuse, not for honest criticism.
      </Notice>
      {error && <Notice kind="error">{error}</Notice>}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {stats.map(([l, n, sub]) => (
          <div key={l} className="rounded-2xl bg-white border border-slate-200 p-4">
            <p className="text-2xl font-extrabold text-[#0B1220]">{n}</p>
            <p className="text-xs text-slate-500">
              {l} • {sub}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['all', 'All'],
            ['course', 'Courses'],
            ['freelancer', 'Freelancers'],
            ['low', '2★ or lower'],
            ['hidden', 'Hidden'],
          ] as const
        ).map(([id, l]) => (
          <button key={id} type="button" onClick={() => setFilter(id)} className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${filter === id ? 'bg-[#0B1220] text-white' : 'bg-white border border-slate-200 text-slate-600'}`}>
            {l}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">No reviews here yet.</div>
      ) : (
        <ul className="space-y-2.5">
          {shown.map((r) => (
            <li key={r.id} className={`bg-white border rounded-2xl p-4 ${r.hidden ? 'border-slate-200 opacity-60' : r.rating <= 2 ? 'border-amber-300' : 'border-slate-200'}`}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[11px] font-semibold text-slate-600">{r.kind === 'course' ? 'Course' : 'Freelancer'}</span>
                <span className="font-semibold text-[#0B1220]">{r.subject}</span>
                <Stars value={r.rating} showNumber={false} size={13} />
                <span className="ml-auto text-xs text-slate-400">{when(r.date)}</span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                By {r.author}
                {r.extra ? ` • project: ${r.extra}` : ''}
                {r.hidden ? ' • hidden' : ''}
              </p>
              {r.comment && <p className="mt-2 text-sm text-slate-700 whitespace-pre-line">{r.comment}</p>}
              <button type="button" className={`${btnGhost} mt-3`} disabled={busy === r.id} onClick={() => toggle(r)}>
                {r.hidden ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />} {r.hidden ? 'Show on website' : 'Hide from website'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
