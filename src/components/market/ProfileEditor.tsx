import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ExternalLink, FileText, ImagePlus, Loader2, Plus, Upload, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { freelancerUrl, FreelancerService, MARKET_CATEGORIES, marketError, MyFreelancer, uploadMarketFile } from '../../lib/market';
import { btnBlue, btnLine, field, Initials, label } from './ui';

const STATUS: Record<MyFreelancer['status'], [string, string]> = {
  pending: ['Waiting for review', 'bg-amber-50 text-amber-800'],
  approved: ['Approved and public', 'bg-emerald-50 text-emerald-800'],
  rejected: ['Not approved', 'bg-rose-50 text-rose-700'],
  suspended: ['Suspended', 'bg-rose-50 text-rose-700'],
};

const blank = {
  display_name: '',
  headline: '',
  category: MARKET_CATEGORIES[0]!,
  skills: '',
  bio: '',
  location: '',
  phone: '',
  email: '',
  whatsapp: '',
  website: '',
  photo_url: '',
  portfolio_url: '',
};

/** Freelancer profile: create or edit; first save sends it for review. */
export const ProfileEditor: React.FC<{ me: MyFreelancer | null; defaults: { name: string; email: string; phone: string }; onSaved: () => void }> = ({
  me,
  defaults,
  onSaved,
}) => {
  const [v, setV] = useState(blank);
  const [services, setServices] = useState<FreelancerService[]>([{ title: '', description: '', price: '' }]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const photoRef = useRef<HTMLInputElement>(null);
  const pdfRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (me) {
      setV({
        display_name: me.display_name,
        headline: me.headline,
        category: me.category || MARKET_CATEGORIES[0]!,
        skills: (me.skills || []).join(', '),
        bio: me.bio,
        location: me.location,
        phone: me.phone,
        email: me.email,
        whatsapp: me.whatsapp,
        website: me.website,
        photo_url: me.photo_url,
        portfolio_url: me.portfolio_url,
      });
      setServices(me.services?.length ? me.services : [{ title: '', description: '', price: '' }]);
    } else {
      setV((x) => ({ ...x, display_name: x.display_name || defaults.name, email: x.email || defaults.email, phone: x.phone || defaults.phone }));
    }
  }, [me, defaults.name, defaults.email, defaults.phone]);

  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setV((x) => ({ ...x, [k]: e.target.value }));

  const upload = async (file: File | undefined, kind: 'photo' | 'portfolio') => {
    if (!file) return;
    setBusy(kind);
    setError('');
    try {
      const url = await uploadMarketFile(file, kind);
      setV((x) => ({ ...x, [kind === 'photo' ? 'photo_url' : 'portfolio_url']: url }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy('');
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaved('');
    const list = services.map((s) => ({ title: s.title.trim(), description: s.description.trim(), price: s.price.trim() })).filter((s) => s.title);
    if (!v.portfolio_url && !me) return setError('Please upload your portfolio as a PDF. It helps clients trust you and is needed for review.');
    setBusy('save');
    const { error: err } = await supabase!.rpc('save_freelancer_profile', {
      p_display_name: v.display_name,
      p_headline: v.headline,
      p_category: v.category,
      p_skills: v.skills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      p_services: list,
      p_bio: v.bio,
      p_location: v.location,
      p_phone: v.phone,
      p_email: v.email,
      p_whatsapp: v.whatsapp,
      p_website: v.website,
      p_photo_url: v.photo_url,
      p_portfolio_url: v.portfolio_url,
    });
    setBusy('');
    if (err) return setError(marketError(err.message, 'Your profile was not saved. Please try again.'));
    setSaved(me ? 'Profile saved.' : 'Profile sent for review. We will let you know once it is approved.');
    onSaved();
  };

  return (
    <form onSubmit={save} className="space-y-8 lg:space-y-5 form-compact">
      {me ? (
        <div className={`rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3 ${STATUS[me.status][1]}`}>
          <div>
            <p className="font-semibold text-[15px]">{STATUS[me.status][0]}</p>
            <p className="text-[13.5px] opacity-90">
              {me.status === 'pending'
                ? 'Our team is reviewing your profile and portfolio. It becomes public once approved.'
                : me.status === 'approved'
                  ? 'Clients can find you, send requests, and you can apply to jobs.'
                  : me.status === 'rejected'
                    ? 'Update your profile and save to send it for review again.'
                    : 'Your profile is hidden. Please contact estemsol.'}
              {me.review_note ? ` Note from the reviewer: ${me.review_note}` : ''}
            </p>
          </div>
          {me.status === 'approved' && (
            <a href={freelancerUrl(me.id)} target="_blank" rel="noopener noreferrer" className={`${btnLine} bg-white`}>
              <ExternalLink className="w-4 h-4" /> View public profile
            </a>
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-sky-50 p-5">
          <p className="font-display font-semibold text-[18px] text-[#071C41]">Become a freelancer on estemsol</p>
          <p className="mt-1 text-[14.5px] text-slate-600">
            Show your services, background and portfolio. Once our team approves your profile, clients can find you, send you
            requests, and you can apply to jobs. Payments go through estemsol, so you are paid for approved work.
          </p>
        </div>
      )}

      {/* desktop: two columns (about you | services, portfolio, contacts) */}
      <div className="space-y-8 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-8 lg:items-start">
      <div className="space-y-8 lg:space-y-4">
      {/* photo + basics */}
      <section className="grid grid-cols-1 sm:grid-cols-12 gap-5 lg:gap-x-4 lg:gap-y-3">
        <div className="sm:col-span-3 lg:col-span-4">
          <p className={label}>Photo</p>
          <button type="button" onClick={() => photoRef.current?.click()} className="relative w-32 h-32 lg:w-[6.5rem] lg:h-[6.5rem] rounded-3xl overflow-hidden group cursor-pointer" aria-label="Upload photo">
            {v.photo_url ? <img src={v.photo_url} alt="" className="w-full h-full object-cover object-top" /> : <Initials name={v.display_name || '?'} className="w-full h-full text-[34px]" />}
            <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
              {busy === 'photo' ? <Loader2 className="w-5 h-5 animate-spin" /> : <ImagePlus className="w-6 h-6" />}
            </span>
          </button>
          <input ref={photoRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => upload(e.target.files?.[0], 'photo')} />
          <p className="mt-2 text-[12px] text-slate-500 lg:hidden">A clear, friendly headshot.</p>
        </div>
        <div className="sm:col-span-9 lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4 lg:gap-3 content-start">
          <div>
            <label className={label} htmlFor="p-name">Name shown to clients</label>
            <input id="p-name" required value={v.display_name} onChange={set('display_name')} className={field} />
          </div>
          <div>
            <label className={label} htmlFor="p-cat">Main category</label>
            <select id="p-cat" value={v.category} onChange={set('category')} className={field}>
              {MARKET_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
          <div className="sm:col-span-12">
            <label className={label} htmlFor="p-head">Headline</label>
            <input id="p-head" value={v.headline} onChange={set('headline')} className={field} placeholder="e.g. Brand designer for NGOs and small businesses" />
          </div>
          <div className="sm:col-span-6">
            <label className={label} htmlFor="p-loc">Location</label>
            <input id="p-loc" value={v.location} onChange={set('location')} className={field} placeholder="e.g. Blantyre, Malawi" />
          </div>
          <div className="sm:col-span-6">
            <label className={label} htmlFor="p-skills">Skills <span className="font-normal text-slate-400">(comma separated)</span></label>
            <input id="p-skills" value={v.skills} onChange={set('skills')} className={field} placeholder="Illustrator, Canva, Logo design" />
          </div>
      </section>

      <section>
        <label className={label} htmlFor="p-bio">Your background</label>
        <textarea id="p-bio" required rows={5} value={v.bio} onChange={set('bio')} className={`${field} resize-y lg:h-32`} placeholder="Your experience, education, the kind of clients you've worked with, and what makes your work reliable." />
      </section>

      </div>

      <div className="space-y-8 lg:space-y-4">
      {/* services */}
      <section>
        <p className={label}>Services you offer</p>
        <div className="space-y-3">
          {services.map((s, i) => (
            <div key={i} className="rounded-2xl border border-[#D6E4F3] p-4 lg:p-2.5 grid grid-cols-1 sm:grid-cols-12 gap-3 lg:gap-2 items-start">
              <input
                className={`${field} sm:col-span-4 lg:col-span-7`}
                aria-label="Service"
                placeholder="Service, e.g. Logo design"
                value={s.title}
                onChange={(e) => setServices((l) => l.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))}
              />
              <input
                className={`${field} sm:col-span-4 lg:col-span-12 lg:order-last`}
                aria-label="What's included"
                placeholder="What's included"
                value={s.description}
                onChange={(e) => setServices((l) => l.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))}
              />
              <input
                className={`${field} sm:col-span-3 lg:col-span-4`}
                aria-label="Price"
                placeholder="From MWK 150,000"
                value={s.price}
                onChange={(e) => setServices((l) => l.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))}
              />
              <button
                type="button"
                aria-label="Remove service"
                disabled={services.length === 1}
                onClick={() => setServices((l) => l.filter((_, j) => j !== i))}
                className="sm:col-span-1 justify-self-end p-2.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
        {services.length < 8 && (
          <button type="button" onClick={() => setServices((l) => [...l, { title: '', description: '', price: '' }])} className={`${btnLine} mt-3 lg:mt-2 lg:py-1.5`}>
            <Plus className="w-4 h-4" /> Add a service
          </button>
        )}
      </section>

      {/* portfolio */}
      <section>
        <p className={label}>Portfolio (PDF, up to 10 MB)</p>
        <div className="rounded-2xl border border-dashed border-[#C9D7E8] p-5 lg:px-4 lg:py-3 flex flex-wrap items-center gap-4 lg:gap-3">
          <FileText className={`w-8 h-8 ${v.portfolio_url ? 'text-[#0690CF]' : 'text-slate-300'}`} />
          <div className="flex-1 min-w-[12rem]">
            {v.portfolio_url ? (
              <a href={v.portfolio_url} target="_blank" rel="noopener noreferrer" className="text-[14.5px] font-semibold text-[#0690CF] hover:underline">
                Your portfolio PDF
              </a>
            ) : (
              <p className="text-[14.5px] text-slate-600">Collect your best work into one PDF.</p>
            )}
          </div>
          <button type="button" onClick={() => pdfRef.current?.click()} className={btnLine} disabled={busy === 'portfolio'}>
            {busy === 'portfolio' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />} {v.portfolio_url ? 'Replace PDF' : 'Upload PDF'}
          </button>
          <input ref={pdfRef} type="file" accept="application/pdf" className="hidden" onChange={(e) => upload(e.target.files?.[0], 'portfolio')} />
        </div>
      </section>

      {/* contacts */}
      <section>
        <p className={label}>Contacts</p>
        <p className="-mt-1 mb-3 lg:mb-2 text-[12.5px] text-slate-500">Shown only to signed-in members, not to anonymous visitors.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 lg:gap-3">
          <input className={field} type="tel" placeholder="Phone" value={v.phone} onChange={set('phone')} aria-label="Phone" />
          <input className={field} type="email" placeholder="Email" value={v.email} onChange={set('email')} aria-label="Email" />
          <input className={field} type="tel" placeholder="WhatsApp number" value={v.whatsapp} onChange={set('whatsapp')} aria-label="WhatsApp" />
          <input className={field} placeholder="Website or LinkedIn (optional)" value={v.website} onChange={set('website')} aria-label="Website" />
        </div>
      </section>

      </div>
      </div>

      {error && <p role="alert" className="text-[14px] text-rose-600 font-medium">{error}</p>}
      {saved && (
        <p className="flex gap-2 rounded-xl bg-emerald-50 p-4 text-[14.5px] text-emerald-800">
          <CheckCircle2 className="w-5 h-5 shrink-0" /> {saved}
        </p>
      )}
      {/* desktop: the save bar stays at the bottom of the screen */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-6 lg:sticky lg:bottom-0 lg:z-10 lg:px-4 lg:py-3 lg:rounded-t-2xl lg:bg-white/95 lg:backdrop-blur lg:border lg:border-b-0 lg:border-[#D6E4F3] lg:shadow-[0_-10px_24px_-16px_rgba(7,28,65,0.35)]">
      <p className="text-[13px] text-slate-500 lg:flex-1">
        By {me ? 'saving' : 'sending'} your profile you agree to the{' '}
        <a href="terms.html#14-rules-for-freelancers" target="_blank" rel="noopener" className="font-semibold text-[#0690CF] hover:underline">
          rules for freelancers
        </a>{' '}
        in our Terms of Service, and confirm that your profile and portfolio are true and your own work.
      </p>
      <button type="submit" disabled={!!busy} className={`${btnBlue} shrink-0`}>
        {busy === 'save' && <Loader2 className="w-4 h-4 animate-spin" />} {me ? 'Save profile' : 'Send profile for review'}
      </button>
      </div>
    </form>
  );
};
