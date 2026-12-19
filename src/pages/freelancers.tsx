import React, { useEffect, useMemo, useState } from 'react';
import { FileText, Loader2, MapPin, Search, ShieldCheck, UserPlus } from 'lucide-react';
import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { Freelancer, freelancerUrl, loadDirectory, MARKET_CATEGORIES } from '../lib/market';
import { NodeLabel } from '../components/VisionMission';
import { Initials } from '../components/market/ui';
import { Stars } from '../components/Stars';
import { HowHiringWorks } from '../components/market/HowItWorks';

const ALL = 'All categories';

const Directory: React.FC = () => {
  const [list, setList] = useState<Freelancer[] | null>(null);
  const [cat, setCat] = useState(ALL);
  const [q, setQ] = useState('');

  useEffect(() => {
    loadDirectory().then(setList);
  }, []);

  const cats = useMemo(() => {
    const used = new Set((list || []).map((f) => f.category).filter(Boolean));
    return MARKET_CATEGORIES.filter((c) => used.has(c));
  }, [list]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (list || []).filter(
      (f) =>
        (cat === ALL || f.category === cat) &&
        (!t || `${f.display_name} ${f.headline} ${f.skills.join(' ')} ${f.services.map((s) => s.title).join(' ')} ${f.location}`.toLowerCase().includes(t))
    );
  }, [list, cat, q]);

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
              Job board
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
          <label className="relative lg:ml-auto lg:w-72">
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
        </div>

        {list === null ? (
          <div className="py-20 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#0690CF]" />
          </div>
        ) : shown.length === 0 ? (
          <div className="mt-10 rounded-3xl border border-dashed border-[#C9D7E8] p-10 text-center">
            <p className="font-display font-semibold text-[18px] text-[#071C41]">
              {list.length === 0 ? 'Freelancers are joining now' : 'No freelancer matches your search'}
            </p>
            <p className="mt-2 text-[14.5px] text-slate-600">
              {list.length === 0 ? 'Be among the first: create your profile and start getting requests.' : 'Try another word or category.'}
            </p>
            {list.length === 0 && (
              <a href="account.html?as=freelancer" className="mt-5 inline-flex px-5 py-3 rounded-xl bg-[#0690CF] text-white font-semibold">
                Join as a freelancer
              </a>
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
