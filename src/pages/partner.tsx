import React, { useState } from 'react';
import { Building2, CheckCircle2, Cpu, GraduationCap, HeartHandshake, Loader2, Megaphone, MessageCircle, Share2 } from 'lucide-react';
import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { supabase } from '../lib/supabase';
import { whatsappLink } from '../lib/content';
import { useSiteContent } from '../lib/SiteContentContext';

// =====================================================================
// Partner with us: who we partner with, how it works, and the application
// form (stored in public.partner_applications; see supabase/partners.sql)
// =====================================================================

const TYPES = [
  {
    id: 'Academic & training',
    icon: GraduationCap,
    who: 'Universities, colleges and schools',
    what: 'Co-host short courses, offer certified training to your students and staff, and create internships and real projects for graduates.',
  },
  {
    id: 'NGO & development',
    icon: HeartHandshake,
    who: 'NGOs, programmes and development agencies',
    what: 'GIS, data and digital systems for your programmes, disaster-risk and community mapping, and capacity building for your teams and partners.',
  },
  {
    id: 'Technology',
    icon: Cpu,
    who: 'Software, cloud, data and hardware companies',
    what: 'Bring your tools to Malawian organisations with local setup, training and support, or build integrations together.',
  },
  {
    id: 'Corporate',
    icon: Building2,
    who: 'Businesses and institutions',
    what: 'Ongoing staff training, sponsored scholarships for our courses, and a long-term technology partner for your organisation.',
  },
  {
    id: 'Referral',
    icon: Share2,
    who: 'Consultants, agencies and individuals',
    what: 'Introduce clients who need websites, systems, maps or training. Referral terms are agreed in writing before any work.',
  },
  {
    id: 'Community & media',
    icon: Megaphone,
    who: 'Hubs, associations, events and media',
    what: 'Workshops, hackathons, talks and digital-skills outreach that reach young people and communities.',
  },
];

const BRINGS = [
  'A team that builds websites, apps, management systems, dashboards and GIS',
  'A training academy with live online courses, instructors and verifiable certificates',
  'A marketplace of reviewed freelancers for extra capacity',
  'Clear agreements, quotes and receipts for everything we do together',
];

const ORG_TYPES = ['University, college or school', 'NGO or development programme', 'Government or public body', 'Company or business', 'Hub, association or community group', 'Media', 'Individual or consultant', 'Other'];

const field =
  'w-full px-3.5 py-3 rounded-xl border border-[#D6E4F3] bg-white text-[15px] text-[#071C41] placeholder:text-slate-400 focus:outline-none focus:border-[#0690CF] focus:ring-2 focus:ring-sky-100';

const Label: React.FC<{ htmlFor: string; optional?: boolean; children: React.ReactNode }> = ({ htmlFor, optional, children }) => (
  <label htmlFor={htmlFor} className="block mb-1.5 text-[14px] font-semibold text-[#071C41]">
    {children} {optional && <span className="font-normal text-slate-400">(optional)</span>}
  </label>
);

const ApplyForm: React.FC = () => {
  const { settings } = useSiteContent().content;
  const [f, setF] = useState({ organisation: '', org_type: '', website: '', contact_name: '', contact_role: '', email: '', phone: '', location: '', proposal: '', heard_from: '' });
  const [types, setTypes] = useState<string[]>([]);
  const [agreed, setAgreed] = useState(false);
  const [trap, setTrap] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const toggle = (t: string) => setTypes((v) => (v.includes(t) ? v.filter((x) => x !== t) : [...v, t]));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (trap) return setDone(true); // filled by bots only
    if (!types.length) return setError('Choose at least one kind of partnership.');
    if (f.proposal.trim().length < 20) return setError('Tell us a little more about what you would like to do together (at least a sentence or two).');
    if (!supabase) return setError('Applications are not available right now. Please email us instead.');
    setBusy(true);
    setError('');
    const { error: err } = await supabase.from('partner_applications').insert({ ...f, partnership_types: types });
    setBusy(false);
    if (err) {
      return setError(
        /too many attempts/i.test(err.message)
          ? 'Please wait a few minutes and try again.'
          : /already have your application/i.test(err.message)
          ? 'We already have your application. We\u2019ll be in touch soon.'
          : /relation|does not exist|schema cache/i.test(err.message)
            ? `Applications are not switched on yet. Please email ${settings.email || 'us'} instead.`
            : 'Your application was not sent. Please check the form and try again.'
      );
    }
    setDone(true);
  };

  const wa = whatsappLink(settings.whatsapp, `Hello ${settings.brandName}, I have just applied to partner with you on behalf of ${f.organisation || 'my organisation'}.`);

  if (done) {
    return (
      <div className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-8 sm:p-10 text-center" role="status">
        <CheckCircle2 className="mx-auto w-12 h-12 text-emerald-600" />
        <h3 className="mt-4 font-display font-bold text-[24px] text-[#071C41]">Thank you, we have your application</h3>
        <p className="mt-2 max-w-md mx-auto text-[15.5px] text-slate-600 leading-[1.65]">
          We read every application and reply within 3 working days, usually to arrange a short call.
        </p>
        {wa && (
          <a href={wa} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-emerald-300 bg-white text-emerald-800 text-[15px] font-semibold hover:bg-emerald-50">
            <MessageCircle className="w-4 h-4" /> Say hello on WhatsApp
          </a>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-6 lg:space-y-0 lg:grid lg:grid-cols-12 lg:gap-x-10 form-compact" noValidate={false}>
      {/* hidden from people, filled by spam bots */}
      <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={trap} onChange={(e) => setTrap(e.target.value)} name="company_website" />

      {/* left: what you have in mind */}
      <div className="space-y-6 lg:space-y-4 lg:col-span-5">
        <fieldset>
          <legend className="mb-3 lg:mb-2 text-[14px] font-semibold text-[#071C41]">How would you like to partner? <span className="font-normal text-slate-400">Choose one or more</span></legend>
          <div className="flex flex-wrap gap-2">
            {TYPES.map((t) => {
              const on = types.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(t.id)}
                  className={`px-4 py-2.5 lg:px-3 lg:py-1.5 rounded-full text-[14px] lg:text-[13.5px] font-semibold border transition-colors cursor-pointer ${
                    on ? 'bg-[#071C41] border-[#071C41] text-white' : 'bg-white border-[#D6E4F3] text-[#1F2E4A] hover:border-[#0690CF]'
                  }`}
                >
                  {on && <CheckCircle2 className="inline w-4 h-4 mr-1.5 -mt-0.5" />}
                  {t.id}
                </button>
              );
            })}
          </div>
        </fieldset>
        <div>
          <Label htmlFor="p-proposal">What would you like to do together?</Label>
          <textarea
            id="p-proposal"
            required
            rows={6}
            className={`${field} resize-y lg:h-[8.5rem]`}
            value={f.proposal}
            onChange={set('proposal')}
            placeholder="Tell us about your organisation, the idea, who it would reach, and any timing. A few sentences is enough to start."
          />
        </div>
        <div>
          <Label htmlFor="p-heard" optional>
            How did you hear about us?
          </Label>
          <input id="p-heard" className={field} value={f.heard_from} onChange={set('heard_from')} />
        </div>
      </div>

      {/* right: who you are, then send */}
      <div className="space-y-6 lg:space-y-4 lg:col-span-7 mt-6 lg:mt-0">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 lg:gap-3">
          <div>
            <Label htmlFor="p-org">Organisation</Label>
            <input id="p-org" required minLength={2} className={field} value={f.organisation} onChange={set('organisation')} placeholder="e.g. Mzuzu University" />
          </div>
          <div>
            <Label htmlFor="p-type">Type of organisation</Label>
            <select id="p-type" required className={field} value={f.org_type} onChange={set('org_type')}>
              <option value="" disabled>
                Choose one
              </option>
              {ORG_TYPES.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="p-name">Your name</Label>
            <input id="p-name" required minLength={2} autoComplete="name" className={field} value={f.contact_name} onChange={set('contact_name')} />
          </div>
          <div>
            <Label htmlFor="p-role" optional>
              Your role
            </Label>
            <input id="p-role" className={field} value={f.contact_role} onChange={set('contact_role')} placeholder="e.g. Head of Department" />
          </div>
          <div>
            <Label htmlFor="p-email">Email</Label>
            <input id="p-email" type="email" required autoComplete="email" className={field} value={f.email} onChange={set('email')} placeholder="you@organisation.org" />
          </div>
          <div>
            <Label htmlFor="p-phone">Phone / WhatsApp</Label>
            <input id="p-phone" type="tel" required minLength={6} autoComplete="tel" className={field} value={f.phone} onChange={set('phone')} placeholder="+265 ..." />
          </div>
          <div>
            <Label htmlFor="p-web" optional>
              Website
            </Label>
            <input id="p-web" className={field} value={f.website} onChange={set('website')} placeholder="www.organisation.org" />
          </div>
          <div>
            <Label htmlFor="p-loc" optional>
              City and country
            </Label>
            <input id="p-loc" className={field} value={f.location} onChange={set('location')} placeholder="e.g. Lilongwe, Malawi" />
          </div>
        </div>
        <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
          <input type="checkbox" required checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 w-4 h-4 accent-[#0690CF] shrink-0 cursor-pointer" />
          <span className="text-[13px] text-slate-600 leading-relaxed">
            estemsol may contact me about this application, as described in the{' '}
            <a href="privacy.html" target="_blank" rel="noopener" className="font-semibold text-[#0690CF] hover:underline">
              Privacy Policy
            </a>
            .
          </span>
        </label>

        {error && (
          <p role="alert" className="text-[14px] font-medium text-rose-600">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-7 py-3.5 rounded-xl bg-[#0690CF] text-white text-[15px] font-semibold hover:bg-[#0aa3e6] transition-colors disabled:opacity-60 cursor-pointer"
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} Send application
        </button>
      </div>
    </form>
  );
};

const Partner: React.FC = () => (
  <>
    <PageHeader title="Partner with us" subtitle="Work with estemsol to train people, map communities and build systems that last." parent={{ label: 'About', href: 'about.html' }} />

    {/* why + how it works */}
    <section className="py-16 sm:py-20 bg-white">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14">
        <div className="lg:col-span-7">
          <h2 className="font-display font-bold text-[30px] sm:text-[36px] leading-[1.12] tracking-[-0.02em] text-[#071C41]">
            Partnerships that put digital skills to work
          </h2>
          <p className="mt-5 text-[16.5px] text-[#1F2E4A] leading-[1.75]">
            We partner with universities, NGOs, companies and communities that share our aim: people and organisations in Malawi and across Africa using AI, maps
            and digital tools to solve real problems. Some partnerships are a single course or project, others run for years.
          </p>
          <p className="mt-6 text-[14px] font-semibold text-[#071C41]">What estemsol brings</p>
          <ul className="mt-3 space-y-2.5">
            {BRINGS.map((b) => (
              <li key={b} className="flex gap-2.5 text-[15.5px] text-[#1F2E4A] leading-[1.6]">
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-[#0690CF]" /> {b}
              </li>
            ))}
          </ul>
          <a href="#apply" className="mt-8 inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#071C41] text-white text-[15px] font-semibold hover:bg-[#0690CF] transition-colors">
            Apply to partner
          </a>
        </div>
        <aside className="lg:col-span-5">
          <div className="rounded-3xl bg-[#F2F6FB] border border-[#E3ECF6] p-7">
            <p className="font-display font-semibold text-[18px] text-[#071C41]">How it works</p>
            <ol className="mt-5 space-y-6">
              {[
                ['Apply', 'Tell us who you are and what you would like to do together. It takes about five minutes.'],
                ['We talk', 'We reply within 3 working days to arrange a call and shape the idea with you.'],
                ['Agree and start', 'We put the scope, roles and any costs in writing, then start, often with a small pilot.'],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-4">
                  <span className="w-9 h-9 shrink-0 rounded-full bg-[#071C41] text-white grid place-items-center font-display font-bold text-[15px]">{i + 1}</span>
                  <div>
                    <p className="font-semibold text-[15.5px] text-[#071C41]">{t}</p>
                    <p className="mt-0.5 text-[14.5px] text-slate-600 leading-[1.6]">{d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </section>

    {/* kinds of partnership */}
    <section className="py-16 sm:py-20 bg-[#F7FAFD] border-y border-[#E3ECF6]">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <h2 className="font-display font-bold text-[26px] sm:text-[30px] tracking-[-0.02em] text-[#071C41]">Ways to partner</h2>
        <p className="mt-2 max-w-2xl text-[15.5px] text-slate-600">Not sure where you fit? Choose the closest one; we&apos;ll work out the details together.</p>
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {TYPES.map((t) => {
            const Icon = t.icon;
            return (
              <article key={t.id} className="rounded-2xl bg-white border border-[#E3ECF6] p-6">
                <span className="w-11 h-11 rounded-xl bg-sky-50 text-[#0690CF] grid place-items-center">
                  <Icon className="w-5 h-5" />
                </span>
                <h3 className="mt-4 font-display font-semibold text-[17px] text-[#071C41]">{t.id}</h3>
                <p className="mt-0.5 text-[13.5px] font-medium text-[#0690CF]">{t.who}</p>
                <p className="mt-2.5 text-[14.5px] text-slate-600 leading-[1.65]">{t.what}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>

    {/* application */}
    <section id="apply" className="py-16 sm:py-20 lg:py-10 bg-white scroll-mt-16">
      <div className="max-w-3xl lg:max-w-6xl mx-auto px-5 sm:px-8">
        <h2 className="font-display font-bold text-[26px] sm:text-[30px] lg:text-[26px] tracking-[-0.02em] text-[#071C41]">Apply to partner</h2>
        <p className="mt-2 mb-8 lg:mt-1 lg:mb-5 text-[15.5px] text-slate-600">We reply to every application within 3 working days.</p>
        <ApplyForm />
      </div>
    </section>
  </>
);

mountPage(
  <Layout page="partner" title="Partner with us" hideCta>
    <Partner />
  </Layout>
);
