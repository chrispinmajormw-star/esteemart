import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  FileText,
  Globe2,
  Map as MapIcon,
  MapPin,
  Palette,
  Search,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { Freelancer, freelancerUrl, loadDirectory, MARKET_CATEGORIES } from '../lib/market';
import { MARKET_ICONS } from '../components/SideNavbar';
import { Initials } from '../components/market/ui';
import { Stars } from '../components/Stars';
import { HowHiringWorks } from '../components/market/HowItWorks';
import { useAccount } from '../site/useAccount';

const ALL = 'All categories';
type SortKey = 'recommended' | 'rating' | 'reviews' | 'price';

const parsePrice = (raw?: string): number => {
  if (!raw) return Number.POSITIVE_INFINITY;
  const digits = raw.replace(/[^0-9]/g, '');
  return digits ? Number(digits) : Number.POSITIVE_INFINITY;
};

const TRENDING_TERMS = [
  { label: 'Logo & Brand', category: 'Graphics Designing', q: '' },
  { label: 'Website Design', category: 'Websites', q: '' },
  { label: 'GIS & Maps', category: 'GIS & Maps', q: '' },
  { label: 'Dashboards', category: 'Dashboards', q: '' },
  { label: 'Mobile Apps', category: 'Mobile Apps', q: '' },
];

const SHOWCASE_TILES = [
  {
    title: 'Graphics & Logos',
    price: 'Logos, flyers & brand kits',
    category: 'Graphics Designing',
    icon: Palette,
    gradient: 'from-[#071C41] via-[#0B3066] to-[#0690CF]',
  },
  {
    title: 'Websites & Apps',
    price: 'Business sites & portals',
    category: 'Websites',
    icon: Globe2,
    gradient: 'from-[#040E24] via-[#0D3B7A] to-[#0EA5E9]',
  },
  {
    title: 'GIS & Spatial Maps',
    price: 'Cartography & web maps',
    category: 'GIS & Maps',
    icon: MapIcon,
    gradient: 'from-[#064E3B] via-[#0F766E] to-[#0F9D76]',
  },
];

const catAccent = (category?: string): string => {
  const c = (category || '').toLowerCase();
  if (c.includes('graphic') || c.includes('video')) return 'from-[#071C41] to-[#1D4ED8]';
  if (c.includes('gis') || c.includes('data')) return 'from-[#064E3B] to-[#0F9D76]';
  if (c.includes('web') || c.includes('mobile') || c.includes('system')) return 'from-[#040E24] to-[#0690CF]';
  return 'from-[#071C41] to-[#0B3B75]';
};

const MarketplaceHome: React.FC = () => {
  const account = useAccount();
  const [list, setList] = useState<Freelancer[] | null>(null);
  const [cat, setCat] = useState(() => new URLSearchParams(window.location.search).get('category') || ALL);
  const [q, setQ] = useState(() => new URLSearchParams(window.location.search).get('q') || '');
  const [heroSearch, setHeroSearch] = useState(() => new URLSearchParams(window.location.search).get('q') || '');
  const [sort, setSort] = useState<SortKey>(() => {
    const s = new URLSearchParams(window.location.search).get('sort') as SortKey | null;
    return s && ['recommended', 'rating', 'reviews', 'price'].includes(s) ? s : 'recommended';
  });

  useEffect(() => {
    loadDirectory().then(setList);
  }, []);

  useEffect(() => {
    const onBar = (e: Event) => {
      const val = (e as CustomEvent<string>).detail ?? '';
      setQ(val);
      setHeroSearch(val);
      document.getElementById('directory')?.scrollIntoView({ behavior: 'smooth' });
    };
    window.addEventListener('estemsol-bar-search', onBar);
    return () => window.removeEventListener('estemsol-bar-search', onBar);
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

  const browseCategories = useMemo(
    () => (cats.length ? cats : MARKET_CATEGORIES.filter((c) => c !== 'Other').slice(0, 8)),
    [cats]
  );

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    const filtered = (list || []).filter(
      (f) =>
        (cat === ALL || f.category === cat) &&
        (!t ||
          `${f.display_name} ${f.headline} ${f.category} ${f.skills.join(' ')} ${f.services.map((s) => s.title).join(' ')} ${f.location}`
            .toLowerCase()
            .includes(t))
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

  const pickCategory = (category: string, searchQuery = '') => {
    setCat(category);
    setQ(searchQuery);
    setHeroSearch(searchQuery);
    document.getElementById('directory')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setQ(heroSearch);
    document.getElementById('directory')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <>
      {/* Storefront Hero */}
      <section className="bg-gradient-to-br from-[#ECF7F4] via-[#F3F8FD] to-[#E6F1FB] pt-[100px] overflow-hidden border-b border-[#DCE9F4]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 sm:py-14 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#CDE6DE] text-[12px] font-semibold text-[#0B6E53] shadow-xs">
              <Sparkles className="w-3.5 h-3.5 text-[#0F9D76]" />
              estemart &bull; Online Talent &amp; Services Marketplace
            </span>

            <h1 className="mt-4 font-display font-bold text-[32px] sm:text-[44px] leading-[1.08] tracking-[-0.03em] text-[#071C41] text-balance">
              Hire vetted talent &amp; buy digital services online
            </h1>

            <p className="mt-4 text-[15.5px] sm:text-[17px] leading-[1.65] text-[#1F2E4A] max-w-xl">
              Compare reviewed designers, developers, GIS experts, and analysts across Malawi. Request itemised quotes in
              MWK and pay safely through estemart escrow.
            </p>

            {/* Hero Search Bar */}
            <form onSubmit={handleHeroSearch} className="mt-6 flex flex-col sm:flex-row gap-2.5 max-w-xl">
              <label className="relative flex-1">
                <span className="sr-only">Search services or freelancers</span>
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-400" />
                <input
                  type="search"
                  value={heroSearch}
                  onChange={(e) => setHeroSearch(e.target.value)}
                  placeholder="Try “logo design”, “website”, “QGIS”…"
                  className="w-full pl-10 pr-4 py-3.5 rounded-xl border border-[#C9D7E8] bg-white text-[14.5px] text-[#071C41] placeholder:text-slate-400 focus:outline-none focus:border-[#0F9D76] focus:ring-2 focus:ring-emerald-100"
                />
              </label>
              <button
                type="submit"
                className="px-6 py-3.5 rounded-xl bg-[#0F9D76] text-white text-[14.5px] font-semibold hover:bg-[#0B7D5E] transition-colors shrink-0 cursor-pointer"
              >
                Search market
              </button>
            </form>

            {/* Popular Tags */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-[12px] font-semibold text-slate-500">Popular:</span>
              {TRENDING_TERMS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => pickCategory(item.category, item.q)}
                  className="px-3 py-1 rounded-full bg-white/90 border border-[#D6E4F3] text-[12px] font-medium text-[#071C41] hover:border-[#0F9D76] hover:text-[#0B6E53] transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Trust bullets */}
            <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-[13.5px] text-[#1F2E4A]">
              <li className="inline-flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="w-4 h-4 text-[#0F9D76]" /> Reviewed freelancers
              </li>
              <li className="inline-flex items-center gap-1.5 font-medium">
                <ShieldCheck className="w-4 h-4 text-[#0F9D76]" /> Escrow protected in MWK
              </li>
              <li className="inline-flex items-center gap-1.5 font-medium">
                <Briefcase className="w-4 h-4 text-[#0690CF]" />
                <a href="jobs.html" className="hover:underline">
                  Browse open jobs →
                </a>
              </li>
            </ul>
          </div>

          {/* Right: 2x2 Online Storefront Showcase Tiles */}
          <div className="lg:col-span-6 grid grid-cols-2 gap-3 sm:gap-4 pb-4 lg:pb-0">
            {SHOWCASE_TILES.map((tile, i) => {
              const Icon = tile.icon;
              return (
                <button
                  key={tile.title}
                  type="button"
                  onClick={() => pickCategory(tile.category)}
                  className={`group text-left rounded-2xl bg-white border border-[#DCE6F2] overflow-hidden shadow-[0_18px_40px_-24px_rgba(7,28,65,0.45)] hover:-translate-y-0.5 transition-transform cursor-pointer ${
                    i % 2 === 1 ? 'sm:translate-y-4' : ''
                  }`}
                >
                  <div className={`h-20 sm:h-24 bg-gradient-to-br ${tile.gradient} p-3.5 sm:p-4 flex items-end justify-between text-white`}>
                    <span className="w-9 h-9 rounded-xl bg-white/15 backdrop-blur flex items-center justify-center">
                      <Icon className="w-4.5 h-4.5 text-white" />
                    </span>
                    <ArrowRight className="w-4 h-4 text-white/75 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                  <div className="p-3.5 sm:p-4">
                    <p className="font-display font-semibold text-[14px] sm:text-[15px] text-[#071C41] group-hover:text-[#0F9D76] transition-colors">
                      {tile.title}
                    </p>
                    <p className="mt-0.5 text-[12px] text-slate-500 line-clamp-1">{tile.price}</p>
                  </div>
                </button>
              );
            })}
            <a
              href="jobs.html"
              className="group rounded-2xl bg-[#071C41] text-white overflow-hidden shadow-[0_18px_40px_-24px_rgba(7,28,65,0.55)] hover:-translate-y-0.5 transition-transform sm:translate-y-4 flex flex-col justify-between p-4 sm:p-5"
            >
              <div className="flex items-center justify-between">
                <span className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center">
                  <Briefcase className="w-4.5 h-4.5 text-[#5CD6FF]" />
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#0F9D76] text-white text-[10.5px] font-bold uppercase tracking-wider">
                  Live feed
                </span>
              </div>
              <div className="mt-4">
                <p className="font-display font-semibold text-[14px] sm:text-[15px] group-hover:text-[#5CD6FF] transition-colors">
                  Open Client Joboard
                </p>
                <p className="mt-0.5 text-[12px] text-[#9FB6D6]">Browse projects or post yours →</p>
              </div>
            </a>
          </div>
        </div>
      </section>

      {/* Shop by Service Category */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-12 pb-2">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display font-bold text-[22px] sm:text-[26px] tracking-[-0.02em] text-[#071C41]">
              Browse marketplace by skill
            </h2>
            <p className="mt-1 text-[14px] text-slate-500">Pick a service category to jump straight to specialists.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href="jobs.html" className="px-4 py-2 rounded-xl border border-[#D6E4F3] text-[13.5px] font-semibold text-[#071C41] hover:border-[#0690CF]">
              Open Joboard
            </a>
            <a
              href={account.signedIn ? 'market.html#post-job' : 'account.html?as=client'}
              className="px-4 py-2 rounded-xl bg-[#071C41] text-white text-[13.5px] font-semibold hover:bg-[#0690CF] transition-colors"
            >
              Post a job
            </a>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {browseCategories.map((c) => {
            const Icon = MARKET_ICONS[c] ?? Users;
            const count = (list || []).filter((f) => f.category === c).length;
            const active = cat === c;
            return (
              <button
                key={c}
                type="button"
                onClick={() => pickCategory(active ? ALL : c)}
                className={`flex items-center gap-3 text-left p-3 sm:p-3.5 rounded-2xl border transition-all cursor-pointer ${
                  active
                    ? 'border-[#0F9D76] bg-[#ECF7F4] shadow-sm'
                    : 'border-[#DCE6F2] bg-white hover:border-[#0690CF]/60 hover:shadow-xs'
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    active ? 'bg-[#0F9D76] text-white' : 'bg-[#EBF4FF] text-[#0690CF]'
                  }`}
                >
                  <Icon className="w-4.5 h-4.5" />
                </span>
                <span className="min-w-0">
                  <span className="block font-display font-semibold text-[13px] leading-snug text-[#071C41] truncate">{c}</span>
                  <span className="block text-[11.5px] text-slate-500">
                    {list === null ? 'Loading…' : count > 0 ? `${count} available` : 'Explore'}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Directory & Filters */}
      <section id="directory" className="scroll-mt-[6.5rem] bg-white py-10 sm:py-14">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="flex flex-col lg:flex-row lg:items-center gap-3 border-y border-[#D6E4F3] py-4">
            <div className="flex gap-2 overflow-x-auto pb-1 lg:pb-0 lg:flex-wrap" role="tablist" aria-label="Categories">
              {[ALL, ...cats].map((c) => (
                <button
                  key={c}
                  type="button"
                  role="tab"
                  aria-selected={cat === c}
                  onClick={() => setCat(c)}
                  className={`shrink-0 px-3.5 py-2 rounded-lg text-[13px] font-medium cursor-pointer transition-colors ${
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
                  onChange={(e) => {
                    setQ(e.target.value);
                    setHeroSearch(e.target.value);
                  }}
                  placeholder="Search skills, services or names"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-[#D6E4F3] text-[14px] focus:outline-none focus:border-[#0F9D76]"
                />
              </label>
              <label className="shrink-0">
                <span className="sr-only">Sort freelancers</span>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortKey)}
                  className="w-full sm:w-auto px-3 py-2.5 rounded-lg border border-[#D6E4F3] bg-white text-[13.5px] font-medium text-[#071C41] focus:outline-none focus:border-[#0F9D76]"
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
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-500">
              <span>
                Showing {shown.length} of {list.length} reviewed professionals on estemart
              </span>
              {(cat !== ALL || q.trim() || sort !== 'recommended') && (
                <button
                  type="button"
                  onClick={() => {
                    setCat(ALL);
                    setQ('');
                    setHeroSearch('');
                    setSort('recommended');
                  }}
                  className="text-[#0690CF] font-semibold hover:underline cursor-pointer"
                >
                  Clear filters
                </button>
              )}
            </div>
          )}

          {list === null ? (
            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" aria-label="Loading marketplace listings">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="rounded-2xl border border-[#D6E4F3] bg-white overflow-hidden animate-pulse">
                  <div className="h-14 bg-slate-200" />
                  <div className="p-5 space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-slate-200 shrink-0" />
                      <div className="flex-1 space-y-2">
                        <div className="h-4 w-2/3 rounded bg-slate-200" />
                        <div className="h-3 w-full rounded bg-slate-100" />
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <div className="h-5 w-16 rounded bg-slate-100" />
                      <div className="h-5 w-20 rounded bg-slate-100" />
                    </div>
                    <div className="h-8 w-full rounded bg-slate-100" />
                  </div>
                </div>
              ))}
            </div>
          ) : shown.length === 0 ? (
            <div className="mt-10 rounded-3xl border border-dashed border-[#C9D7E8] p-10 text-center">
              <p className="font-display font-semibold text-[18px] text-[#071C41]">
                {list.length === 0 ? 'Freelancers are joining estemart now' : 'No listing matches your search'}
              </p>
              <p className="mt-2 text-[14.5px] text-slate-600">
                {list.length === 0
                  ? 'Be among the first: create your profile and start receiving client orders.'
                  : 'Try another keyword, category, or reset your filters.'}
              </p>
              {list.length === 0 ? (
                <a href="account.html?as=freelancer" className="mt-5 inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0F9D76] text-white font-semibold hover:bg-[#0B7D5E]">
                  <UserPlus className="w-4 h-4" /> Join as a freelancer
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setCat(ALL);
                    setQ('');
                    setHeroSearch('');
                    setSort('recommended');
                  }}
                  className="mt-5 inline-flex px-5 py-2.5 rounded-xl bg-[#071C41] text-white text-xs font-semibold hover:bg-[#0690CF] transition-colors cursor-pointer"
                >
                  Reset filters
                </button>
              )}
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {shown.map((f) => {
                const CatIcon = MARKET_ICONS[f.category] ?? Users;
                const startingService = f.services[0];
                return (
                  <a
                    key={f.id}
                    href={freelancerUrl(f.id)}
                    className="group flex flex-col rounded-2xl border border-[#D6E4F3] bg-white overflow-hidden hover:border-[#0F9D76]/70 hover:shadow-[0_18px_38px_-18px_rgba(7,28,65,0.35)] transition-all"
                  >
                    {/* Storefront Header Bar */}
                    <div className={`bg-gradient-to-r ${catAccent(f.category)} px-4 py-3 flex items-center justify-between gap-2 text-white`}>
                      <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold truncate">
                        <CatIcon className="w-3.5 h-3.5 text-[#5CD6FF] shrink-0" />
                        <span className="truncate">{f.category || 'Digital Services'}</span>
                      </span>
                      <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 backdrop-blur text-[10.5px] font-semibold text-emerald-200">
                        <ShieldCheck className="w-3 h-3" /> Reviewed
                      </span>
                    </div>

                    <div className="p-5 flex-1 flex flex-col">
                      <div className="flex items-center gap-3.5">
                        {f.photo_url ? (
                          <img src={f.photo_url} alt="" loading="lazy" className="w-14 h-14 rounded-2xl object-cover object-top shrink-0 border border-[#E3EBF5]" />
                        ) : (
                          <Initials name={f.display_name} className="w-14 h-14 rounded-2xl text-[18px] shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="font-display font-semibold text-[16.5px] text-[#071C41] group-hover:text-[#0F9D76] transition-colors truncate">
                            {f.display_name}
                          </p>
                          <p className="text-[13px] text-slate-600 line-clamp-2">{f.headline || f.category}</p>
                          {!!f.rating_count && <Stars value={Number(f.rating_avg)} count={f.rating_count} className="mt-1" />}
                        </div>
                      </div>

                      {/* Metadata & Skills */}
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {f.skills.slice(0, 4).map((s) => (
                          <span key={s} className="px-2 py-0.5 rounded-md bg-[#F2F6FB] text-[11.5px] font-medium text-[#1F2E4A]">
                            {s}
                          </span>
                        ))}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-slate-500">
                        {f.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#0690CF]" /> {f.location}
                          </span>
                        )}
                        {f.portfolio_url && (
                          <span className="inline-flex items-center gap-1">
                            <FileText className="w-3.5 h-3.5 text-[#0690CF]" /> Portfolio
                          </span>
                        )}
                      </div>

                      {/* Storefront Price & CTA Footer */}
                      <div className="mt-auto pt-4 mt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 truncate">
                            {startingService?.title || 'Starting from'}
                          </span>
                          <span className="block font-display font-bold text-[15.5px] text-[#071C41] truncate">
                            {startingService?.price || 'Custom quote'}
                          </span>
                        </div>
                        <span className="shrink-0 inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#ECF7F4] text-[#0B6E53] group-hover:bg-[#0F9D76] group-hover:text-white text-[12.5px] font-semibold transition-colors">
                          View &amp; Hire
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  </a>
                );
              })}
            </div>
          )}

          {/* Two-sided Marketplace Banner */}
          <div className="mt-12 rounded-3xl bg-[#071C41] text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-xl">
              <p className="text-[12px] font-semibold uppercase tracking-wider text-[#5CD6FF]">estemart Joboard</p>
              <h3 className="mt-1.5 font-display font-bold text-[22px] sm:text-[26px] leading-tight">
                Want reviewed pros to pitch for your project?
              </h3>
              <p className="mt-2 text-[14.5px] text-[#B9CCE6] leading-relaxed">
                Post your budget and deadline on the Joboard, compare applications, and pay only when you approve the delivered work.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <a
                href="market.html#post-job"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0F9D76] text-white text-[14px] font-semibold hover:bg-[#0B7D5E] transition-colors"
              >
                Post a job free <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="jobs.html"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-white/25 text-white text-[14px] font-semibold hover:bg-white/10 transition-colors"
              >
                Browse Joboard
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};

mountPage(
  <Layout page="freelancers" title="estemart — Online Talent & Services Marketplace">
    <MarketplaceHome />
    <HowHiringWorks />
  </Layout>
);
