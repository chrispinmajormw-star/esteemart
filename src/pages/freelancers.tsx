import React, { useEffect, useMemo, useState } from 'react';
import { FileText, MapPin, Search, ShieldCheck, UserPlus } from 'lucide-react';
import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { Freelancer, freelancerUrl, loadDirectory, MARKET_CATEGORIES } from '../lib/market';
import { NodeLabel } from '../components/VisionMission';
import { Initials } from '../components/market/ui';
import { Stars } from '../components/Stars';
import { HowHiringWorks } from '../components/market/HowItWorks';

const ALL = 'All categories';
type SortKey = 'recommended' | 'rating' | 'reviews' | 'price';

const parsePrice = (raw?: string): number => {
  if (!raw) return Number.POSITIVE_INFINITY;
  const digits = raw.replace(/[^0-9]/g, '');
  return digits ? Number(digits) : Number.POSITIVE_INFINITY;
};

const Directory: React.FC = () => {
  const [list, setList] = useState<Freelancer[] | null>(null);
  const [cat, setCat] = useState(() => new URLSearchParams(window.location.search).get('category') || ALL);
  const [q, setQ] = useState(() => new URLSearchParams(window.location.search).get('q') || '');
  const [sort, setSort] = useState<SortKey>(() => {
    const s = new URLSearchParams(window.location.search).get('sort') as SortKey | null;
    return s && ['recommended', 'rating', 'reviews', 'price'].includes(s) ? s : 'recommended';
  });

  useEffect(() => {
    loadDirectory().then(setList);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (cat !== ALL) params.set('category', cat);
    else params.delete('category');
    if (q.trim()) params.set('q', q.trim());
    else params.delete('q');
    if (sort !== 'recommended') params.set('sort', sort);
    else params.delete('sort');
    const qs = params.toString();
    history.replaceState(null, '', qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
  }, [cat, q, sort]);

  const cats = useMemo(() => {
    const used = new Set((list || []).map((f) => f.category).filter(Boolean));
    return MARKET_CATEGORIES.filter((c) => used.has(c));
  }, [list]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    const filtered = (list || []).filter(
      (f) =>
        (cat === ALL || f.category === cat) &&
        (!t || `${f.display_name} ${f.headline} ${f.skills.join(' ')} ${f.services.map((s) => s.title).join(' ')} ${f.location}`.toLowerCase().includes(t))
    );
    if (sort === 'rating') {
      return [...filtered].sort((a, b) => Number(b.rating_avg || 0) - Number(a.rating_avg || 0) || (b.rating_count || 0) - (a.rating_count || 0));
    }
    if (sort === 'reviews') {
      return [...filtered].sort((a, b) => (b.rating_count || 0) - (a.rating_count || 0) || Number(b.rating_avg || 0) - Number(a.rating_avg || 0));
    }
    if (sort === 'price') {
      return [...filtered].sort((a, b) => parsePrice(a.services[0]?.price) - parsePrice(b.services[0]?.price));
    }
    return filtered;
  }, [list, cat, q, sort]);

  return (
    <section className="bg-white py-12 sm:py-16">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-8">
            <NodeLabel>estemsol marketplace</NodeLabel>
            <h2 className="mt-4 font-display font-bold text-[28px] sm:text-[34px] leading-[1.15] tracking-[-0.02em] text-[#071C41]">
              Hire skilled freelancers in Malawi
            </h2>
            <p className="mt-3 text-[16px] leading-[1.7] text-[#1F2E4A] max-w-2xl">
              Every freelancer here is reviewed by our team. Send a request, get a clear quote, and pay through estemsol: the
              freelancer is paid when you approve the finished work.
            </p>
          </div>
          <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-2">
            <a href="jobs.html" className="px-4 py-2.5 rounded-xl border border-[#D6E4F3] text-[14px] font-semibold text-[#071C41] hover:border-[#0690CF]">
              Joboard
            </a>
            <a href="account.html?as=freelancer" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0690CF] text-white text-[14px] font-semibold hover:bg-[#057bb1]">
              <UserPlus className="w-4 h-4" /> Join as a freelancer
            </a>
          </div>
        </div>

        <div className="mt-10 flex flex-col lg:flex-row lg:items-center gap-3 border-y border-[#D6E4F3] py-4">
          <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-wrap" role="tablist" aria-label="Categories">
            {[ALL, ...cats].map((c) => (
              <button
                key={c}
                type="button"
                role="tab"
                aria-selected={cat === c}
                onClick={() => setCat(c)}
                className={`shrink-0 px-3.5 py-2 rounded-lg text-[13px] font-medium cursor-pointer ${
                  cat === c ? 'bg-[#071C41] text-white' : 'bg-[#F2F6FB] text-[#1F2E4A] hover:bg-[#E3EEF9]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="flex flex-col sm:flex-row gap-2 lg:ml-auto">
            <label className="relative sm:w-64">
              <span className="sr-only">Search freelancers</span>
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search skills, services or names"
                className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-[#D6E4F3] text-[14px] focus:outline-none focus:border-[#0690CF]"
              />
            </label>
            <label className="shrink-0">
              <span className="sr-only">Sort freelancers</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                className="w-full sm:w-auto px-3 py-2.5 rounded-lg border border-[#D6E4F3] bg-white text-[13.5px] font-medium text-[#071C41] focus:outline-none focus:border-[#0690CF]"
              >
                <option value="recommended">Sort: Recommended</option>
                <option value="rating">Highest rated</option>
                <option value="reviews">Most reviews</option>
                <option value="price">Lowest starting price</option>
              </select>
            </label>
          </div>
        </div>

        {list !== null && list.length > 0 && (
          <p className="mt-4 text-xs font-medium text-slate-500">
            Showing {shown.length} of {list.length} reviewed freelancers
          </p>
        )}

        {list === null ? (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" aria-label="Loading freelancers">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="rounded-2xl border border-[#D6E4F3] bg-white p-5 animate-pulse space-y-4">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-slate-200 shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-2/3 rounded bg-slate-200" />
                    <div className="h-3 w-full rounded bg-slate-100" />
                  </div>
                </div>
                <div className="flex gap-2">
                  <div className="h-5 w-16 rounded bg-slate-100" />
                  <div className="h-5 w-20 rounded bg-slate-100" />
                </div>
                <div className="h-3 w-1/2 rounded bg-slate-100 pt-2" />
              </div>
            ))}
          </div>
        ) : shown.length === 0 ? (
          <div className="mt-10 rounded-3xl border border-dashed border-[#C9D7E8] p-10 text-center">
            <p className="font-display font-semibold text-[18px] text-[#071C41]">
              {list.length === 0 ? 'Freelancers are joining now' : 'No freelancer matches your search'}
            </p>
            <p className="mt-2 text-[14.5px] text-slate-600">
              {list.length === 0 ? 'Be among the first: create your profile and start getting requests.' : 'Try another word, category, or reset your filters.'}
            </p>
            {list.length === 0 ? (
              <a href="account.html?as=freelancer" className="mt-5 inline-flex px-5 py-3 rounded-xl bg-[#0690CF] text-white font-semibold">
                Join as a freelancer
              </a>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setCat(ALL);
                  setQ('');
                  setSort('recommended');
                }}
                className="mt-5 inline-flex px-5 py-2.5 rounded-xl bg-[#071C41] text-white text-xs font-semibold hover:bg-[#0690CF] transition-colors cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {shown.map((f) => (
              <a
                key={f.id}
                href={freelancerUrl(f.id)}
                className="group flex flex-col rounded-2xl border border-[#D6E4F3] bg-white p-5 hover:border-[#0690CF]/60 hover:shadow-[0_14px_30px_-18px_rgba(7,28,65,0.35)] transition-[border-color,box-shadow]"
              >
                <div className="flex items-center gap-4">
                  {f.photo_url ? (
                    <img src={f.photo_url} alt="" loading="lazy" className="w-16 h-16 rounded-2xl object-cover object-top shrink-0" />
                  ) : (
                    <Initials name={f.display_name} className="w-16 h-16 rounded-2xl text-[20px] shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="font-display font-semibold text-[17px] text-[#071C41] truncate">{f.display_name}</p>
                    <p className="text-[13.5px] text-slate-600 line-clamp-2">{f.headline || f.category}</p>
                    {!!f.rating_count && <Stars value={Number(f.rating_avg)} count={f.rating_count} className="mt-1" />}
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {f.skills.slice(0, 5).map((s) => (
                    <span key={s} className="px-2 py-0.5 rounded-md bg-[#F2F6FB] text-[12px] text-[#1F2E4A]">
                      {s}
                    </span>
                  ))}
                </div>
                <div className="mt-auto pt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-slate-500">
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" /> Reviewed
                  </span>
                  {f.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" /> {f.location}
                    </span>
                  )}
                  {f.portfolio_url && (
                    <span className="inline-flex items-center gap-1">
                      <FileText className="w-3.5 h-3.5" /> Portfolio
                    </span>
                  )}
                  {f.services[0]?.price && <span className="ml-auto font-semibold text-[#071C41]">{f.services[0].price}</span>}
                </div>
              </a>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

mountPage(
  <Layout page="freelancers" title="Find freelancers">
    <PageHeader title="Find freelancers" subtitle="Reviewed designers, developers, GIS analysts and more, ready to work on your project." />
    <Directory />
    <HowHiringWorks />
  </Layout>
);
