import React, { useEffect, useState } from 'react';
import { ArrowLeft, Award, CalendarDays, CheckCircle2, Clock, Copy, Loader2, MessageCircle, Package, Signal, Tag, Video } from 'lucide-react';
import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { useSiteContent } from '../lib/SiteContentContext';
import { supabase } from '../lib/supabase';
import { whatsappLink } from '../lib/content';
import { Course, loadCourse, siteLink, studentUrl } from '../lib/courses';
import { TermsCheckbox, agreementNote } from '../site/legal';
import { rpcError, useAccount } from '../lib/auth';

const params = new URLSearchParams(window.location.search);
const courseId = params.get('course') || '';
const bundleId = params.get('bundle') || '';

interface Cohort {
  id: string;
  name: string;
  starts_on: string | null;
  ends_on: string | null;
  capacity: number | null;
}
interface Bundle {
  id: string;
  title: string;
  description: string;
  course_ids: string[];
  price: number;
}
interface CouponResult {
  code?: string;
  discount?: number;
  amount_due?: number;
  label?: string;
  error?: string;
  price?: number;
}
const mwk = (n: number) => (n === 0 ? 'Free' : `MWK ${Math.round(n).toLocaleString('en-US')}`);
const priceNum = (p: string) => (/free/i.test(p) ? 0 : Number((p || '').replace(/[^0-9.]/g, '')) || 0);
const fmtDay = (d: string | null) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

const EXPERIENCE = ['New to this topic', 'Some experience', 'Use it regularly at work or study'];

const input =
  'w-full px-3.5 py-3 rounded-xl border border-[#D6E4F3] bg-white text-[15px] text-[#071C41] placeholder:text-slate-400 focus:outline-none focus:border-[#0690CF] focus:ring-2 focus:ring-sky-100';

const Label: React.FC<{ htmlFor: string; children: React.ReactNode; optional?: boolean }> = ({ htmlFor, children, optional }) => (
  <label htmlFor={htmlFor} className="block text-[13.5px] font-semibold text-[#071C41] mb-1.5">
    {children}
    {optional && <span className="font-normal text-slate-400"> (optional)</span>}
  </label>
);

interface Done {
  token: string;
  course_title?: string;
  bundle_title?: string;
  courses?: string[];
  course_price?: string;
  amount_label: string;
  free: boolean;
  approval?: string;
  full_name?: string;
  linked?: boolean;
}

const PriceBox: React.FC<{ list: number; coupon: CouponResult | null; label: string }> = ({ list, coupon, label }) => (
  <div className="mt-6 pt-5 border-t border-[#D6E4F3] space-y-1.5">
    <div className="flex items-baseline justify-between">
      <span className="text-[13.5px] text-slate-500">{label}</span>
      <span className={`font-display font-bold text-[22px] ${coupon?.code ? 'text-slate-400 line-through text-[16px]' : 'text-[#071C41]'}`}>{mwk(list)}</span>
    </div>
    {coupon?.code && (
      <>
        <div className="flex items-baseline justify-between text-[13.5px] text-emerald-700">
          <span>Coupon {coupon.code} ({coupon.label})</span>
          <span>− {mwk(coupon.discount || 0)}</span>
        </div>
        <div className="flex items-baseline justify-between">
          <span className="text-[13.5px] font-semibold text-[#071C41]">You pay</span>
          <span className="font-display font-bold text-[22px] text-[#071C41]">{mwk(coupon.amount_due ?? list)}</span>
        </div>
      </>
    )}
  </div>
);

const RegisterForm: React.FC = () => {
  const { settings } = useSiteContent().content;
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    location: '',
    occupation: '',
    experience: EXPERIENCE[0]!,
    goals: '',
  });
  const [agreed, setAgreed] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<Done | null>(null);
  const [copied, setCopied] = useState(false);
  const { profile } = useAccount();
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [bundleCourses, setBundleCourses] = useState<{ id: string; title: string; price: string }[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [cohort, setCohort] = useState('');
  const [coupon, setCoupon] = useState('');
  const [couponResult, setCouponResult] = useState<CouponResult | null>(null);
  const [checking, setChecking] = useState(false);

  // signed-in students: fill in what we already know
  useEffect(() => {
    if (!profile) return;
    setForm((f) => ({
      ...f,
      full_name: f.full_name || profile.full_name || '',
      email: f.email || profile.email || '',
      phone: f.phone || profile.phone || '',
    }));
  }, [profile]);

  useEffect(() => {
    if (bundleId && supabase) {
      // a bundle of courses sold together
      supabase
        .from('lms_bundles')
        .select('*')
        .eq('id', bundleId)
        .maybeSingle()
        .then(async ({ data }) => {
          const b = data as Bundle | null;
          setBundle(b);
          if (b?.course_ids?.length) {
            const { data: cs } = await supabase!.from('courses').select('id,title,price').in('id', b.course_ids);
            setBundleCourses((cs as { id: string; title: string; price: string }[]) || []);
          }
          setLoading(false);
        });
      return;
    }
    loadCourse(courseId).then(({ course: c }) => {
      setCourse(c);
      setLoading(false);
    });
    supabase
      ?.from('lms_cohorts')
      .select('id,name,starts_on,ends_on,capacity')
      .eq('course_id', courseId)
      .eq('enrol_open', true)
      .order('starts_on', { ascending: true })
      .then(({ data }) => setCohorts((data as Cohort[]) || []));
  }, []);

  const listPrice = bundle ? Number(bundle.price) : course ? priceNum(course.price) : 0;
  const due = couponResult?.amount_due ?? listPrice;

  const applyCoupon = async () => {
    if (!coupon.trim() || !supabase) return;
    setChecking(true);
    const { data } = await supabase.rpc('lms_check_coupon', { p_code: coupon.trim(), p_course: bundle ? null : courseId, p_bundle: bundle ? bundle.id : null });
    setChecking(false);
    setCouponResult((data as CouponResult) || { error: 'Could not check the coupon. Please try again.' });
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!course && !bundle) return;
    setError('');
    if (!agreed) {
      setError('Please read and accept the Terms of Service and Cancellation Policy first.');
      return;
    }
    if (!supabase) {
      setError('Registration is offline right now. Please register on WhatsApp instead.');
      return;
    }
    if (cohorts.length && !cohort && !bundle) {
      setError('Please choose a start date.');
      return;
    }
    if (couponResult?.error) {
      setError('Remove the coupon code or enter a valid one.');
      return;
    }
    setSending(true);
    const common = {
      p_full_name: form.full_name,
      p_email: form.email,
      p_phone: form.phone,
      p_location: form.location,
      p_occupation: form.occupation,
      p_goals: form.goals,
      p_agreement: agreementNote(settings).trim(),
      p_coupon: couponResult?.code || '',
    };
    const { data, error: err } = bundle
      ? await supabase.rpc('enroll_bundle', { p_bundle: bundle.id, ...common })
      : await supabase.rpc('enroll2', { p_course_id: course!.id, p_experience: form.experience, p_cohort: cohort || null, ...common });
    setSending(false);
    if (err || !data) {
      // our own checks come back as plain sentences; anything else is a connection problem
      setError(rpcError(err?.message || '', 'We could not complete your registration right now. Please try again, or register on WhatsApp.'));
      return;
    }
    setDone(data as Done);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const waRegister = course || bundle
    ? whatsappLink(
        settings.whatsapp,
        `Hello ${settings.brandName}, I'd like to register for ${bundle ? `the bundle "${bundle.title}"` : `the online course "${course!.title}"`} (${bundle ? mwk(Number(bundle.price)) : course!.price}).${
          form.full_name ? `\nName: ${form.full_name}` : ''
        }`
      )
    : '';

  if (loading) {
    return (
      <div className="py-24 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#0690CF]" />
      </div>
    );
  }

  if (!course && !bundle) {
    return (
      <div className="max-w-xl mx-auto px-5 py-20 text-center">
        <h2 className="font-display font-bold text-[24px] text-[#071C41]">Choose a course first</h2>
        <p className="mt-3 text-slate-600">This registration link doesn't point to a course that is open right now.</p>
        <a href="training.html" className="mt-6 inline-flex px-5 py-3 rounded-xl bg-[#0690CF] text-white font-semibold">
          See all courses
        </a>
      </div>
    );
  }

  // ---------- Registered ----------
  if (done) {
    const myLink = siteLink(studentUrl(done.token));
    const waConfirm = whatsappLink(
      settings.whatsapp,
      `Hello ${settings.brandName}, I have just registered for "${done.bundle_title || done.course_title}" (${done.amount_label}). My name is ${form.full_name}. Please send me the payment details.`
    );
    return (
      <div className="max-w-2xl mx-auto px-5 sm:px-8 py-14 sm:py-20">
        <div className="rounded-3xl border border-[#D6E4F3] bg-white p-7 sm:p-10 shadow-[0_24px_50px_-30px_rgba(7,28,65,0.4)]">
          <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="mt-5 font-display font-bold text-[30px] text-[#071C41]">Registered</h2>
          <p className="mt-2 text-[16px] leading-[1.7] text-[#1F2E4A]">
            Thank you, {form.full_name.split(' ')[0]}. You are registered for <b>{done.bundle_title || done.course_title}</b>
            {done.courses?.length ? <> ({done.courses.join(', ')})</> : null}. Your details have been sent to our team.
          </p>
          {done.free && <p className="mt-3 rounded-xl bg-emerald-50 p-4 text-[15px] text-emerald-800 font-medium">This course is free: you have access now{done.approval === 'pending' ? ', once your registration is approved' : ''}.</p>}
          {done.approval === 'pending' && !done.free && <p className="mt-3 rounded-xl bg-amber-50 p-4 text-[14.5px] text-amber-800">This course needs approval: we will review your registration and let you know.</p>}

          <h3 className="mt-8 font-display font-semibold text-[17px] text-[#071C41]">What happens next</h3>
          <ol className="mt-3 space-y-3 text-[15px] text-slate-700">
            <li className="flex gap-3">
              <span className="shrink-0 w-6 h-6 rounded-full bg-[#E3EEF9] text-[#0690CF] text-[12.5px] font-semibold flex items-center justify-center">1</span>
              <span>
                {done.free ? <>Nothing to pay.</> : <>Pay <b>{done.amount_label}</b>, then press <b>Report my payment</b> on your student page with the transaction reference.</>}
              </span>
            </li>
            <li className="flex gap-3">
              <span className="shrink-0 w-6 h-6 rounded-full bg-[#E3EEF9] text-[#0690CF] text-[12.5px] font-semibold flex items-center justify-center">2</span>
              <span>Once we confirm your payment, the course opens in My courses and on your student page.</span>
            </li>
            <li className="flex gap-3">
              <span className="shrink-0 w-6 h-6 rounded-full bg-[#E3EEF9] text-[#0690CF] text-[12.5px] font-semibold flex items-center justify-center">3</span>
              <span>Complete the course and download your certificate from the same page.</span>
            </li>
          </ol>

          {settings.paymentDetails && !done.free && (
            <div className="mt-6 rounded-2xl bg-[#F2F6FB] p-5">
              <p className="text-[13px] font-semibold text-[#071C41]">How to pay</p>
              <p className="mt-1.5 text-[14.5px] text-slate-700 whitespace-pre-line">{settings.paymentDetails}</p>
              <p className="mt-2 text-[13px] text-slate-500">Use your full name as the payment reference.</p>
            </div>
          )}

          {done.linked ? (
            <div className="mt-7 rounded-2xl bg-sky-50 p-5">
              <p className="text-[14px] font-semibold text-[#071C41]">Saved to your account</p>
              <p className="mt-1 text-[13.5px] text-slate-600">Find this course, your training link, assignments and certificate in My courses.</p>
              <a href="learn.html" className="mt-3 inline-flex items-center justify-center px-5 py-3 rounded-xl bg-[#0690CF] text-white text-[14.5px] font-semibold hover:bg-[#057bb1]">
                Go to My courses
              </a>
            </div>
          ) : (
            <div className="mt-7 rounded-2xl bg-sky-50 p-5">
              <p className="text-[14px] font-semibold text-[#071C41]">Create your student account</p>
              <p className="mt-1 text-[13.5px] text-slate-600">
                With an account you can submit assignments, see your grades, chat with your instructor and keep all your courses in one place.
              </p>
              <a
                href={`account.html?claim=${encodeURIComponent(done.token)}`}
                className="mt-3 inline-flex items-center justify-center px-5 py-3 rounded-xl bg-[#0690CF] text-white text-[14.5px] font-semibold hover:bg-[#057bb1]"
              >
                Create account or sign in
              </a>
            </div>
          )}

          <div className="mt-4 rounded-2xl border border-[#D6E4F3] p-5">
            <p className="text-[14px] font-semibold text-[#071C41]">Your student page</p>
            <p className="mt-1 text-[13.5px] text-slate-600">
              Save this link. It's private to you, and it's where your training link and certificate will appear.
            </p>
            <div className="mt-3 flex flex-col sm:flex-row gap-2">
              <a
                href={studentUrl(done.token)}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#071C41] text-white text-[14.5px] font-semibold hover:bg-[#0690CF] transition-colors"
              >
                Open my student page
              </a>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(myLink).then(() => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2500);
                  });
                }}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-[#D6E4F3] text-[#071C41] text-[14.5px] font-semibold hover:border-[#0690CF] transition-colors cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                {copied ? 'Link copied' : 'Copy link'}
              </button>
            </div>
          </div>

          {waConfirm && (
            <a
              href={waConfirm}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-[14.5px] font-semibold hover:bg-emerald-100 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              {settings.paymentDetails ? 'Questions? Message us on WhatsApp' : 'Ask for payment details on WhatsApp'}
            </a>
          )}
        </div>
      </div>
    );
  }

  // ---------- Form ----------
  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-12 sm:py-16 lg:py-8">
      <a href="training.html" className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#0690CF] hover:underline">
        <ArrowLeft className="w-4 h-4" /> All courses
      </a>

      <div className="mt-6 lg:mt-4 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Course summary */}
        <aside className="lg:col-span-5 lg:sticky lg:top-28 rounded-3xl overflow-hidden border border-[#D6E4F3]">
          <div className="tech-surface relative isolate px-6 py-7 text-white">
            <div className="relative z-10">
              <p className="inline-flex items-center gap-1.5 text-[13px] text-[#9CC9F0]">{bundle ? <><Package className="w-4 h-4" /> Course bundle</> : course!.category}</p>
              <h2 className="mt-2 font-display font-bold text-[22px] leading-snug">{bundle ? bundle.title : course!.title}</h2>
            </div>
          </div>
          {bundle ? (
            <div className="p-6 bg-white">
              {bundle.description && <p className="text-[14.5px] leading-[1.65] text-slate-600">{bundle.description}</p>}
              <ul className="mt-4 space-y-2">
                {bundleCourses.map((c) => (
                  <li key={c.id} className="flex items-start justify-between gap-3 text-[14px]">
                    <span className="flex gap-2 text-[#1F2E4A]"><CheckCircle2 className="w-4 h-4 mt-0.5 text-[#0690CF] shrink-0" />{c.title}</span>
                    <span className="text-slate-400 line-through shrink-0">{c.price}</span>
                  </li>
                ))}
              </ul>
              <PriceBox list={listPrice} coupon={couponResult} label="Bundle price" />
            </div>
          ) : (
          <div className="p-6 bg-white">
            <p className="text-[14.5px] leading-[1.65] text-slate-600">{course!.summary}</p>
            <ul className="mt-5 space-y-2.5 text-[14px] text-[#1F2E4A]">
              {course!.level && (
                <li className="flex items-center gap-2.5">
                  <Signal className="w-4 h-4 text-[#0690CF]" /> {course!.level}
                </li>
              )}
              {course!.duration && (
                <li className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-[#0690CF]" /> {course!.duration}
                </li>
              )}
              {course!.format && (
                <li className="flex items-center gap-2.5">
                  <Video className="w-4 h-4 text-[#0690CF]" /> {course!.format}
                </li>
              )}
              <li className="flex items-center gap-2.5">
                <Award className="w-4 h-4 text-[#0690CF]" /> Certificate of completion
              </li>
            </ul>
            <PriceBox list={listPrice} coupon={couponResult} label="Course fee, per person" />
          </div>
          )}
        </aside>

        {/* Details form */}
        <form onSubmit={submit} className="lg:col-span-7 space-y-5 lg:space-y-3.5 form-compact" noValidate={false}>
          <div>
            <h2 className="font-display font-bold text-[26px] lg:text-[22px] text-[#071C41]">Your details</h2>
            <p className="mt-1.5 lg:mt-1 text-[15px] lg:text-[14px] text-slate-600">
              Fill in the form to register. We'll contact you with payment details, and your training link follows once
              payment is confirmed.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 lg:gap-4">
            <div>
              <Label htmlFor="full_name">Full name</Label>
              <input id="full_name" required autoComplete="name" value={form.full_name} onChange={set('full_name')} className={input} placeholder="As it should appear on your certificate" />
            </div>
            <div>
              <Label htmlFor="email">Email address</Label>
              <input id="email" type="email" required autoComplete="email" value={form.email} onChange={set('email')} className={input} placeholder="you@example.com" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 lg:gap-4">
            <div className="sm:col-span-2 lg:col-span-1">
              <Label htmlFor="phone">Phone / WhatsApp</Label>
              <input id="phone" type="tel" required minLength={6} autoComplete="tel" value={form.phone} onChange={set('phone')} className={input} placeholder="+265 ..." />
            </div>
            <div>
              <Label htmlFor="location" optional>
                City and country
              </Label>
              <input id="location" value={form.location} onChange={set('location')} className={input} placeholder="e.g. Blantyre, Malawi" />
            </div>
            <div>
              <Label htmlFor="occupation" optional>
                Occupation
              </Label>
              <input id="occupation" value={form.occupation} onChange={set('occupation')} className={input} placeholder="e.g. Student at MUST, GIS officer" />
            </div>
          </div>

          <div>
            <Label htmlFor="experience">Your experience with this topic</Label>
            <select id="experience" value={form.experience} onChange={set('experience')} className={input}>
              {EXPERIENCE.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>

          <div>
            <Label htmlFor="goals" optional>
              What do you want to achieve?
            </Label>
            <textarea id="goals" rows={3} value={form.goals} onChange={set('goals')} className={`${input} resize-none lg:h-[4.25rem]`} placeholder="e.g. Map my research area, get a GIS job, analyse my thesis data" />
          </div>

          {!bundle && cohorts.length > 0 && (
            <div>
              <Label htmlFor="cohort">Start date (class group)</Label>
              <div className="grid sm:grid-cols-2 gap-2" role="radiogroup" id="cohort">
                {cohorts.map((h) => (
                  <label key={h.id} className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer ${cohort === h.id ? 'border-[#0690CF] bg-[#EBF4FF]' : 'border-[#D6E4F3] hover:border-[#9CC9F0]'}`}>
                    <input type="radio" name="cohort" checked={cohort === h.id} onChange={() => setCohort(h.id)} className="mt-1 accent-[#0690CF]" />
                    <span>
                      <span className="flex items-center gap-1.5 font-semibold text-[14.5px] text-[#071C41]"><CalendarDays className="w-4 h-4 text-[#0690CF]" />{h.name}</span>
                      <span className="block text-[12.5px] text-slate-500">
                        {h.starts_on ? `Starts ${fmtDay(h.starts_on)}` : 'Date to be confirmed'}
                        {h.capacity ? ` · limited to ${h.capacity} places` : ''}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {listPrice > 0 && (
            <div>
              <Label htmlFor="coupon" optional>Coupon code</Label>
              <div className="flex gap-2">
                <input
                  id="coupon"
                  value={coupon}
                  onChange={(e) => {
                    setCoupon(e.target.value.toUpperCase());
                    setCouponResult(null);
                  }}
                  className={`${input} uppercase max-w-[14rem]`}
                  placeholder="e.g. EARLY20"
                  autoComplete="off"
                />
                <button type="button" onClick={applyCoupon} disabled={!coupon.trim() || checking} className="px-4 rounded-xl border border-[#D6E4F3] text-[14px] font-semibold text-[#071C41] hover:border-[#0690CF] cursor-pointer disabled:opacity-50">
                  {checking ? 'Checking…' : 'Apply'}
                </button>
              </div>
              {couponResult?.error && <p className="mt-1.5 text-[13.5px] text-rose-600">{couponResult.error}</p>}
              {couponResult?.code && <p className="mt-1.5 inline-flex items-center gap-1.5 text-[13.5px] text-emerald-700 font-medium"><Tag className="w-4 h-4" />{couponResult.label}: you pay {mwk(due)}</p>}
            </div>
          )}

          <TermsCheckbox checked={agreed} onChange={setAgreed} variant="training" />

          {error && (
            <p role="alert" className="text-[14px] text-rose-600 font-medium">
              {error}
            </p>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-[#0690CF] text-white text-[15.5px] font-semibold hover:bg-[#057bb1] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {sending && <Loader2 className="w-4 h-4 animate-spin" />}
              {sending ? 'Registering…' : due === 0 ? 'Register for free' : `Register · ${mwk(due)}`}
            </button>
            {waRegister && (
              <a
                href={waRegister}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 text-[14.5px] font-semibold hover:bg-emerald-100 transition-colors"
              >
                <MessageCircle className="w-4 h-4" /> Register on WhatsApp instead
              </a>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

mountPage(
  <Layout page="training" title="Register for a course" hideCta>
    <PageHeader compact title="Register for a course" subtitle="Live online training with a certificate of completion." parent={{ label: 'Training', href: 'training.html' }} />
    <RegisterForm />
  </Layout>
);
