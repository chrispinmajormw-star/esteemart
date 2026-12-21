import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, ExternalLink, FileText, Globe, Loader2, Lock, Mail, MapPin, MessageCircle, Phone, ShieldCheck } from 'lucide-react';
import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { supabase } from '../lib/supabase';
import { useAccount } from '../lib/auth';
import { whatsappLink } from '../lib/content';
import { Freelancer, loadDirectory, marketError } from '../lib/market';
import { btnBlue, btnLine, field, Initials, label, ProtectionNoteShort } from '../components/market/ui';
import { Stars } from '../components/Stars';
import { ReviewList } from '../components/Reviews';

const id = new URLSearchParams(window.location.search).get('id') || '';
const here = () => window.location.pathname.split('/').pop() + window.location.search;

// ---------------------------------------------------------------------
// "Request this freelancer" form
// ---------------------------------------------------------------------
const RequestForm: React.FC<{ f: Freelancer; onClose: () => void }> = ({ f, onClose }) => {
  const [v, setV] = useState({ title: '', details: '', budget: '', deadline: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV((x) => ({ ...x, [k]: e.target.value }));

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { data, error: err } = await supabase!.rpc('request_freelancer', {
      p_freelancer: f.id,
      p_title: v.title,
      p_details: v.details,
      p_budget: v.budget,
      p_deadline: v.deadline || null,
    });
    setBusy(false);
    if (err) return setError(marketError(err.message, 'Your request was not sent. Please try again.'));
    setDone(String(data));
  };

  if (done) {
    return (
      <div className="rounded-2xl border border-[#D6E4F3] bg-white p-6">
        <CheckCircle2 className="w-8 h-8 text-emerald-600" />
        <h3 className="mt-3 font-display font-bold text-[20px] text-[#071C41]">Request sent</h3>
        <p className="mt-1 text-[14.5px] text-slate-600">
          {f.display_name} will review your request and send you a quote. You can follow it and message them in My marketplace.
        </p>
        <a href={`market.html#request-${done}`} className={`${btnBlue} mt-4`}>
          Open My marketplace
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={send} className="rounded-2xl border border-[#0690CF]/40 bg-sky-50/40 p-5 space-y-4 lg:space-y-3 form-compact">
      <p className="font-display font-semibold text-[17px] text-[#071C41]">Request {f.display_name.split(' ')[0]}</p>
      <div>
        <label className={label} htmlFor="r-title">What do you need?</label>
        <input id="r-title" required value={v.title} onChange={set('title')} className={field} placeholder="e.g. Logo and signboard for my shop" />
      </div>
      <div>
        <label className={label} htmlFor="r-details">Details</label>
        <textarea id="r-details" required rows={5} value={v.details} onChange={set('details')} className={`${field} resize-y lg:h-24`} placeholder="Describe the work, what you already have, and anything the freelancer should know." />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={label} htmlFor="r-budget">
            Budget <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input id="r-budget" value={v.budget} onChange={set('budget')} className={field} placeholder="e.g. MWK 150,000" />
        </div>
        <div>
          <label className={label} htmlFor="r-deadline">
            Needed by <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input id="r-deadline" type="date" value={v.deadline} onChange={set('deadline')} className={field} />
        </div>
      </div>
      <ProtectionNoteShort />
      {error && <p className="text-[14px] text-rose-600">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className={btnBlue}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} Send request
        </button>
        <button type="button" onClick={onClose} className={btnLine}>
          Cancel
        </button>
      </div>
    </form>
  );
};

// ---------------------------------------------------------------------
const Profile: React.FC = () => {
  const { session, loading: authLoading } = useAccount();
  const [f, setF] = useState<Freelancer | null | undefined>(undefined);
  const [requesting, setRequesting] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    loadDirectory(id).then((l) => setF(l[0] || null));
  }, [authLoading, session]);

  useEffect(() => {
    if (f) document.title = `${f.display_name} | Freelancer | estemsol`;
  }, [f]);

  if (f === undefined) {
    return (
      <div className="py-24 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#0690CF]" />
      </div>
    );
  }
  if (!f) {
    return (
      <div className="max-w-xl mx-auto px-5 py-20 text-center">
        <h2 className="font-display font-bold text-[24px] text-[#071C41]">This freelancer isn't available</h2>
        <p className="mt-3 text-slate-600">The profile may be under review or no longer listed.</p>
        <a href="freelancers.html" className={`${btnBlue} mt-6`}>
          See all freelancers
        </a>
      </div>
    );
  }

  const isMe = session?.user.id === f.id;
  const wa = f.whatsapp ? whatsappLink(f.whatsapp, `Hello ${f.display_name}, I found you on the estemsol marketplace.`) : '';
  const site = /^https?:\/\//i.test(f.website) ? f.website : f.website ? `https://${f.website}` : '';

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10 sm:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
      {/* main */}
      <div className="lg:col-span-8 space-y-8">
        <div className="flex flex-col sm:flex-row gap-5 sm:items-center">
          {f.photo_url ? (
            <img src={f.photo_url} alt={f.display_name} className="w-28 h-28 rounded-3xl object-cover object-top shrink-0" />
          ) : (
            <Initials name={f.display_name} className="w-28 h-28 rounded-3xl text-[34px] shrink-0" />
          )}
          <div>
            <h2 className="font-display font-bold text-[28px] sm:text-[32px] leading-tight text-[#071C41]">{f.display_name}</h2>
            <p className="mt-1 text-[16px] text-[#1F2E4A]">{f.headline}</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              <Stars value={Number(f.rating_avg || 0)} count={f.rating_count ?? 0} size={16} />
              {!!f.completed_projects && (
                <span className="text-[13.5px] text-slate-500">
                  {f.completed_projects} project{f.completed_projects === 1 ? '' : 's'} completed through estemsol
                </span>
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13.5px] text-slate-500">
              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                <ShieldCheck className="w-4 h-4" /> Reviewed by estemsol
              </span>
              {f.category && <span>{f.category}</span>}
              {f.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> {f.location}
                </span>
              )}
            </div>
          </div>
        </div>

        <section>
          <h3 className="font-display font-semibold text-[18px] text-[#071C41]">About</h3>
          <p className="mt-2 text-[15.5px] leading-[1.75] text-[#1F2E4A] whitespace-pre-line">{f.bio}</p>
          {f.skills.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {f.skills.map((s) => (
                <span key={s} className="px-2.5 py-1 rounded-lg bg-[#F2F6FB] text-[13px] text-[#1F2E4A]">
                  {s}
                </span>
              ))}
            </div>
          )}
        </section>

        <section>
          <h3 className="font-display font-semibold text-[18px] text-[#071C41]">Services</h3>
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {f.services.map((s, i) => (
              <div key={i} className="rounded-2xl border border-[#D6E4F3] p-5">
                <p className="font-semibold text-[15.5px] text-[#071C41]">{s.title}</p>
                {s.description && <p className="mt-1.5 text-[14px] leading-[1.6] text-slate-600">{s.description}</p>}
                {s.price && <p className="mt-3 font-display font-bold text-[16px] text-[#071C41]">{s.price}</p>}
              </div>
            ))}
          </div>
        </section>

        <section>
          <h3 className="font-display font-semibold text-[18px] text-[#071C41]">Client reviews</h3>
          <p className="mt-1 text-[13.5px] text-slate-500">Only clients who paid through estemsol and approved the work can leave a review.</p>
          <div className="mt-4">
            <ReviewList reviews={f.reviews || []} showProject empty="No reviews yet." />
          </div>
        </section>

        {f.portfolio_url && (
          <section>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display font-semibold text-[18px] text-[#071C41]">Portfolio</h3>
              <div className="flex gap-2">
                <a href={f.portfolio_url} target="_blank" rel="noopener noreferrer" className={btnLine}>
                  <ExternalLink className="w-4 h-4" /> Open
                </a>
                <a href={f.portfolio_url} download className={btnLine}>
                  <Download className="w-4 h-4" /> Download PDF
                </a>
              </div>
            </div>
            <object data={`${f.portfolio_url}#view=FitH`} type="application/pdf" className="mt-4 w-full h-[640px] rounded-2xl border border-[#D6E4F3] bg-[#F7FAFD] hidden md:block">
              <p className="p-6 text-sm text-slate-600">Your browser can't show the PDF here. Use Open or Download above.</p>
            </object>
            <a href={f.portfolio_url} target="_blank" rel="noopener noreferrer" className="md:hidden mt-3 flex items-center gap-3 rounded-2xl border border-[#D6E4F3] p-4">
              <FileText className="w-6 h-6 text-[#0690CF]" />
              <span className="text-[14.5px] font-semibold text-[#071C41]">View portfolio (PDF)</span>
            </a>
          </section>
        )}
      </div>

      {/* side: hire + contacts */}
      <aside className="lg:col-span-4 lg:sticky lg:top-28 space-y-4">
        {isMe ? (
          <div className="rounded-2xl bg-sky-50 p-5 text-[14.5px] text-[#1F2E4A]">
            This is your public profile.{' '}
            <a href="market.html#profile" className="font-semibold text-[#0690CF] hover:underline">
              Edit it in My marketplace
            </a>
            .
          </div>
        ) : requesting ? (
          <RequestForm f={f} onClose={() => setRequesting(false)} />
        ) : (
          <div className="rounded-2xl border border-[#D6E4F3] bg-white p-5">
            <p className="font-display font-semibold text-[17px] text-[#071C41]">Hire {f.display_name.split(' ')[0]}</p>
            <p className="mt-1 text-[14px] text-slate-600">Describe your project and get a quote. Payment is held by estemsol until you approve the work.</p>
            {session ? (
              <button type="button" onClick={() => setRequesting(true)} className={`${btnBlue} mt-4 w-full`}>
                Request this freelancer
              </button>
            ) : (
              <a href={`account.html?next=${encodeURIComponent(here())}`} className={`${btnBlue} mt-4 w-full`}>
                Sign in to send a request
              </a>
            )}
          </div>
        )}

        <div className="rounded-2xl border border-[#D6E4F3] bg-white p-5">
          <p className="font-display font-semibold text-[16px] text-[#071C41]">Contacts</p>
          {f.contacts_visible ? (
            <ul className="mt-3 space-y-2.5 text-[14.5px]">
              {f.phone && (
                <li>
                  <a href={`tel:${f.phone.replace(/\s/g, '')}`} className="inline-flex items-center gap-2 text-[#1F2E4A] hover:text-[#0690CF]">
                    <Phone className="w-4 h-4 text-[#0690CF]" /> {f.phone}
                  </a>
                </li>
              )}
              {f.email && (
                <li>
                  <a href={`mailto:${f.email}`} className="inline-flex items-center gap-2 text-[#1F2E4A] hover:text-[#0690CF] break-all">
                    <Mail className="w-4 h-4 text-[#0690CF] shrink-0" /> {f.email}
                  </a>
                </li>
              )}
              {wa && (
                <li>
                  <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-[#1F2E4A] hover:text-[#0690CF]">
                    <MessageCircle className="w-4 h-4 text-emerald-600" /> WhatsApp
                  </a>
                </li>
              )}
              {site && (
                <li>
                  <a href={site} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-[#1F2E4A] hover:text-[#0690CF] break-all">
                    <Globe className="w-4 h-4 text-[#0690CF] shrink-0" /> {f.website.replace(/^https?:\/\//, '')}
                  </a>
                </li>
              )}
              <li className="pt-2 text-[12.5px] text-slate-500">To keep your payment protected, agree and pay through a quote on estemsol.</li>
            </ul>
          ) : (
            <p className="mt-2 flex gap-2 text-[14px] text-slate-600">
              <Lock className="w-4 h-4 mt-0.5 shrink-0 text-slate-400" />
              <span>
                <a href={`account.html?next=${encodeURIComponent(here())}`} className="font-semibold text-[#0690CF] hover:underline">
                  Sign in
                </a>{' '}
                to see phone, email and WhatsApp.
              </span>
            </p>
          )}
        </div>
      </aside>
    </div>
  );
};

mountPage(
  <Layout page="freelancers" title="Freelancer">
    <PageHeader title="Freelancer profile" parent={{ label: 'Find freelancers', href: 'freelancers.html' }} />
    <Profile />
  </Layout>
);
