import React, { useEffect, useState } from 'react';
import { Award, CalendarClock, Check, ExternalLink, Loader2, Lock, MessageCircle, RotateCcw, Video } from 'lucide-react';
import { rpcError } from '../lib/auth';
import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { useSiteContent } from '../lib/SiteContentContext';
import { supabase } from '../lib/supabase';
import { whatsappLink } from '../lib/content';
import { certificateUrl, EnrollmentView, STATUS_LABEL } from '../lib/courses';

const token = new URLSearchParams(window.location.search).get('t') || '';

const prettyDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

const Step: React.FC<{ done: boolean; current?: boolean; title: string; children?: React.ReactNode; last?: boolean }> = ({
  done,
  current,
  title,
  children,
  last,
}) => (
  <li className="relative flex gap-4 pb-8 last:pb-0">
    {!last && <span aria-hidden="true" className={`absolute left-[15px] top-9 bottom-1 w-0.5 ${done ? 'bg-[#0690CF]' : 'bg-[#D6E4F3]'}`} />}
    <span
      className={`relative shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
        done ? 'bg-[#0690CF] text-white' : current ? 'bg-white border-2 border-[#0690CF] text-[#0690CF]' : 'bg-[#F2F6FB] text-slate-400'
      }`}
    >
      {done ? <Check className="w-4 h-4" /> : <span className="w-2 h-2 rounded-full bg-current" />}
    </span>
    <div className="pt-1 min-w-0 flex-1">
      <p className={`font-display font-semibold text-[16px] ${done || current ? 'text-[#071C41]' : 'text-slate-400'}`}>{title}</p>
      {children && <div className="mt-2">{children}</div>}
    </div>
  </li>
);

const mwk = (n?: number | null) => (!n ? 'Free' : `MWK ${Math.round(n).toLocaleString('en-US')}`);
const field = 'w-full px-3.5 py-2.5 rounded-xl border border-[#D6E4F3] bg-white text-[14.5px] focus:outline-none focus:border-[#0690CF]';

/** the student tells us they paid (Airtel Money, Mpamba, bank…); the admin checks and confirms */
const ReportPayment: React.FC<{ e: EnrollmentView; onDone: () => void }> = ({ e, onDone }) => {
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState('Airtel Money');
  const [ref, setRef] = useState('');
  const [amount, setAmount] = useState(String(e.amount_due ?? ''));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (e.payment_status === 'reported')
    return (
      <p className="rounded-xl bg-sky-50 p-4 text-[14px] text-[#0B3A6B]">
        You reported paying {mwk(e.payment_amount)} by {e.payment_method} (reference <b>{e.payment_ref}</b>). We are checking it and will confirm it here.
      </p>
    );
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="inline-flex px-5 py-3 rounded-xl bg-[#0690CF] text-white text-[14.5px] font-semibold cursor-pointer">
        I have paid: report my payment
      </button>
    );
  return (
    <form
      className="rounded-2xl border border-[#D6E4F3] p-5 space-y-3"
      onSubmit={async (ev) => {
        ev.preventDefault();
        setBusy(true);
        setError('');
        const { error: err } = await supabase!.rpc('lms_report_payment', { p_token: token, p_method: method, p_ref: ref, p_amount: Number(amount) });
        setBusy(false);
        if (err) return setError(rpcError(err.message));
        onDone();
      }}
    >
      <div className="grid sm:grid-cols-3 gap-3">
        <label className="block">
          <span className="block text-[13px] font-semibold text-[#071C41] mb-1">Paid with</span>
          <select className={field} value={method} onChange={(x) => setMethod(x.target.value)}>
            {['Airtel Money', 'TNM Mpamba', 'Bank transfer', 'Cash', 'Other'].map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="block text-[13px] font-semibold text-[#071C41] mb-1">Amount (MWK)</span>
          <input className={field} type="number" min={1} value={amount} onChange={(x) => setAmount(x.target.value)} required />
        </label>
        <label className="block">
          <span className="block text-[13px] font-semibold text-[#071C41] mb-1">Transaction reference</span>
          <input className={field} value={ref} onChange={(x) => setRef(x.target.value)} placeholder="From your payment message" required />
        </label>
      </div>
      {error && <p className="text-[14px] text-rose-600">{error}</p>}
      <button type="submit" disabled={busy} className="px-5 py-2.5 rounded-xl bg-[#071C41] text-white text-[14px] font-semibold cursor-pointer disabled:opacity-60">
        {busy ? 'Sending…' : 'Send to estemsol'}
      </button>
    </form>
  );
};

/** cancel an unpaid registration, or ask for a refund within the refund window */
const CancelOrRefund: React.FC<{ e: EnrollmentView; onDone: () => void }> = ({ e, onDone }) => {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const paid = e.payment_status === 'verified';
  if (e.refund_status === 'requested')
    return <p className="text-[14px] text-amber-700">Your refund request is with estemsol. We will reply here and by message.</p>;
  if (e.refund_status === 'rejected')
    return <p className="text-[14px] text-slate-600">Your refund request was declined{e.refund_note ? `: ${e.refund_note}` : '.'}</p>;
  if (e.certificate_no) return null;
  return (
    <div>
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-slate-500 hover:text-rose-600 cursor-pointer">
          <RotateCcw className="w-4 h-4" /> {paid ? 'Request a refund' : 'Cancel this registration'}
        </button>
      ) : (
        <form
          className="rounded-2xl border border-[#D6E4F3] p-5 space-y-3"
          onSubmit={async (ev) => {
            ev.preventDefault();
            setBusy(true);
            setError('');
            const { error: err } = await supabase!.rpc('lms_cancel_or_refund', { p_token: token, p_reason: reason });
            setBusy(false);
            if (err) return setError(rpcError(err.message));
            onDone();
          }}
        >
          <p className="text-[14px] text-slate-600">
            {paid
              ? `Refunds can be requested within ${e.refund_window_days ?? 14} days of payment, before a certificate is issued. See the `
              : 'Your registration will be cancelled. See the '}
            <a href="refund.html" className="text-[#0690CF] underline">refund policy</a>.
          </p>
          <textarea className={field} rows={3} value={reason} onChange={(x) => setReason(x.target.value)} placeholder="Please tell us why" required />
          {error && <p className="text-[14px] text-rose-600">{error}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className="px-5 py-2.5 rounded-xl bg-rose-600 text-white text-[14px] font-semibold cursor-pointer disabled:opacity-60">
              {busy ? 'Sending…' : paid ? 'Send refund request' : 'Cancel registration'}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2.5 rounded-xl text-[14px] font-semibold text-slate-600 cursor-pointer">
              Keep it
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

const StudentPage: React.FC = () => {
  const { settings } = useSiteContent().content;
  const [e, setE] = useState<EnrollmentView | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = async () => {
    if (supabase && token.length >= 20) {
      const { data } = await supabase.rpc('enrollment_open', { p_token: token });
      if (data) setE(data as EnrollmentView);
    }
    setLoading(false);
  };
  useEffect(() => {
    reload();
  }, []);

  if (loading) {
    return (
      <div className="py-24 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#0690CF]" />
      </div>
    );
  }

  if (!e) {
    return (
      <div className="max-w-xl mx-auto px-5 py-20 text-center">
        <h2 className="font-display font-bold text-[24px] text-[#071C41]">This student link isn't valid</h2>
        <p className="mt-3 text-slate-600">Check that you copied the whole link. If it still doesn't open, contact us and we'll send it again.</p>
        <a href="training.html" className="mt-6 inline-flex px-5 py-3 rounded-xl bg-[#0690CF] text-white font-semibold">
          See all courses
        </a>
      </div>
    );
  }

  const cancelled = e.status === 'cancelled';
  const wa = whatsappLink(settings.whatsapp, `Hello ${settings.brandName}, this is ${e.full_name} about my course "${e.course_title}".`);

  return (
    <div className="max-w-3xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[14px] text-slate-500">Welcome, {e.full_name}</p>
          <h2 className="mt-1 font-display font-bold text-[26px] sm:text-[30px] leading-tight text-[#071C41]">{e.course_title}</h2>
          <p className="mt-2 text-[14px] text-slate-600">
            {[e.duration, e.format, e.cohort ? `${e.cohort.name}${e.cohort.starts_on ? ` (starts ${prettyDate(e.cohort.starts_on)})` : ''}` : ''].filter(Boolean).join(', ')}. Registered on {prettyDate(e.created_at)}.
          </p>
          {e.bundle && <p className="mt-1 text-[13.5px] text-slate-500">Part of the bundle “{e.bundle.title}”: {e.bundle.courses.join(', ')}.</p>}
        </div>
        <span
          className={`px-3 py-1.5 rounded-full text-[13px] font-semibold ${
            cancelled ? 'bg-rose-50 text-rose-600' : e.status === 'registered' ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'
          }`}
        >
          {STATUS_LABEL[e.status]}
        </span>
      </div>

      {cancelled ? (
        <div className="mt-10 rounded-2xl bg-rose-50 p-6 text-rose-700">
          {e.refund_status === 'refunded'
            ? `This registration was refunded and cancelled.${e.refund_note ? ` ${e.refund_note}` : ''}`
            : 'This registration was cancelled. If you think this is a mistake, please contact us.'}
        </div>
      ) : (
        <ol className="mt-10">
          <Step done title="Registered" />

          <Step done={e.paid} current={!e.paid} title={e.paid ? 'Payment confirmed' : 'Waiting for payment'}>
            {!e.paid && (
              <div className="text-[14.5px] text-slate-600 space-y-3">
                <p>
                  Pay <b className="text-[#071C41]">{e.amount_due != null ? mwk(e.amount_due) : e.course_price}</b>
                  {e.discount ? ` (after your ${e.coupon_code} discount)` : ''}{e.bundle ? ' for the whole bundle' : ''}. Once we confirm it, the course opens here and in My courses.
                </p>
                {e.payment_instructions && <p>{e.payment_instructions}</p>}
                <ReportPayment e={e} onDone={reload} />
                {settings.paymentDetails && (
                  <div className="rounded-xl bg-[#F2F6FB] p-4">
                    <p className="text-[13px] font-semibold text-[#071C41]">How to pay</p>
                    <p className="mt-1 whitespace-pre-line">{settings.paymentDetails}</p>
                    <p className="mt-2 text-[13px] text-slate-500">Use your full name as the payment reference.</p>
                  </div>
                )}
              </div>
            )}
          </Step>

          {e.approval === 'pending' && (
            <Step done={false} current title="Waiting for approval">
              <p className="text-[14.5px] text-slate-600">This course needs approval from estemsol or the instructor. We will let you know.</p>
            </Step>
          )}
          {e.approval === 'rejected' && (
            <Step done={false} current title="Registration not approved">
              <p className="text-[14.5px] text-slate-600">Please contact us if you have questions.</p>
            </Step>
          )}

          <Step done={e.paid && !!e.training_link} current={e.paid && !e.training_link} title="Your online training">
            {e.paid ? (
              e.training_link ? (
                <div className="rounded-2xl border border-[#D6E4F3] p-5">
                  {e.session_info && (
                    <p className="flex gap-2.5 text-[14.5px] text-[#1F2E4A] whitespace-pre-line">
                      <CalendarClock className="w-4 h-4 mt-0.5 text-[#0690CF] shrink-0" />
                      {e.session_info}
                    </p>
                  )}
                  <a
                    href={e.training_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${e.session_info ? 'mt-4' : ''} inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0690CF] text-white text-[15px] font-semibold hover:bg-[#057bb1] transition-colors`}
                  >
                    <Video className="w-4 h-4" /> Join the training <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                  </a>
                  <p className="mt-3 text-[12.5px] text-slate-500 break-all">{e.training_link}</p>
                </div>
              ) : (
                <p className="text-[14.5px] text-slate-600">
                  Your payment is confirmed. The training link and schedule will appear here before the first session.
                </p>
              )
            ) : (
              <p className="flex items-center gap-2 text-[14px] text-slate-400">
                <Lock className="w-4 h-4" /> Unlocks after payment
              </p>
            )}
          </Step>

          <Step done={!!e.certificate_no} title="Certificate of completion" last>
            {e.certificate_no ? (
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={certificateUrl(e.certificate_no)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#071C41] text-white text-[15px] font-semibold hover:bg-[#0690CF] transition-colors"
                >
                  <Award className="w-4 h-4" /> View and download certificate
                </a>
                <span className="text-[13px] text-slate-500">
                  No. {e.certificate_no}, issued {prettyDate(e.certificate_issued_at)}
                </span>
              </div>
            ) : (
              <p className="text-[14px] text-slate-500">Issued here when you complete the course.</p>
            )}
          </Step>
        </ol>
      )}

      {!cancelled && (
        <div className="mt-8">
          <CancelOrRefund e={e} onDone={reload} />
        </div>
      )}

      {!cancelled && (
        <div className="mt-12 rounded-2xl bg-sky-50 p-5">
          {e.linked ? (
            <p className="text-[14.5px] text-[#1F2E4A]">
              This course is saved to a student account.{' '}
              <a href="learn.html" className="font-semibold text-[#0690CF] hover:underline">
                Open My courses
              </a>{' '}
              for assignments, grades and chat.
            </p>
          ) : (
            <>
              <p className="text-[14.5px] font-semibold text-[#071C41]">Save this course to a student account</p>
              <p className="mt-1 text-[13.5px] text-slate-600">Submit assignments, see grades and chat with your instructor.</p>
              <a
                href={`account.html?claim=${encodeURIComponent(token)}`}
                className="mt-3 inline-flex px-5 py-3 rounded-xl bg-[#0690CF] text-white text-[14.5px] font-semibold hover:bg-[#057bb1]"
              >
                Save to my account
              </a>
            </>
          )}
        </div>
      )}

      {wa && (
        <a
          href={wa}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-12 inline-flex items-center gap-2 text-[14.5px] font-semibold text-emerald-700 hover:underline"
        >
          <MessageCircle className="w-4 h-4" /> Questions? Message us on WhatsApp
        </a>
      )}
    </div>
  );
};

mountPage(
  <Layout page="training" title="My training" hideCta>
    <PageHeader compact title="My training" subtitle="Your course, training link and certificate in one place." parent={{ label: 'Training', href: 'training.html' }} />
    <StudentPage />
  </Layout>
);
