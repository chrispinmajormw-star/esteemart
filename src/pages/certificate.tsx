import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Copy, Linkedin, Loader2, Printer, ShieldAlert, ShieldCheck } from 'lucide-react';
import QRCode from 'qrcode';
import { mountPage } from '../site/mount';
import { supabase } from '../lib/supabase';
import { DEFAULT_SETTINGS, mergeSettings, SiteSettings } from '../lib/content';
import { assetUrl } from '../utils/assets';
import { siteLink, certificateUrl } from '../lib/courses';

// =====================================================================
// Certificate of completion (certificate.html?no=EST-2026-0001)
// Also works as the public check: if the number is real, it shows.
// A4 landscape; "Download" uses the browser's Save as PDF.
// =====================================================================

const no = (new URLSearchParams(window.location.search).get('no') || '').trim().toUpperCase();

interface Cert {
  certificate_no: string;
  full_name: string;
  course_title: string;
  duration: string | null;
  category?: string | null;
  issued_at: string;
  grade?: string;
  signatory?: string;
  instructor?: string;
  academy?: string;
  revoked?: boolean;
  revoked_at?: string | null;
  revoke_reason?: string;
}

const W = 1123; // A4 landscape at 96 dpi
const H = 794;

const prettyDate = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/** the logo's open arcs, used as a corner ornament */
const Orbit: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 600 600" className={className} aria-hidden="true">
    <circle cx="300" cy="300" r="128" fill="none" stroke="#5CD6FF" strokeOpacity="0.55" strokeWidth="4" strokeLinecap="round" strokeDasharray="620 180" />
    <circle cx="300" cy="300" r="194" fill="none" stroke="#0690CF" strokeWidth="12" strokeLinecap="round" strokeDasharray="980 240" transform="rotate(70 300 300)" />
    <circle cx="300" cy="300" r="262" fill="none" stroke="#5CD6FF" strokeOpacity="0.45" strokeWidth="4" strokeLinecap="round" strokeDasharray="1300 350" transform="rotate(105 300 300)" />
  </svg>
);

const CertificatePage: React.FC = () => {
  const [cert, setCert] = useState<Cert | null>(null);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [scale, setScale] = useState(1);
  const wrap = useRef<HTMLDivElement>(null);
  const [qr, setQr] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    (async () => {
      if (supabase && no) {
        const [{ data: s }, { data }] = await Promise.all([
          supabase.from('site_settings').select('data').eq('id', 1).maybeSingle(),
          supabase.rpc('certificate_verify', { p_no: no }),
        ]);
        setSettings(mergeSettings(s?.data));
        if (data) setCert(data as Cert);
      }
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    if (!cert) return;
    document.title = `Certificate ${cert.certificate_no} - ${cert.full_name}`;
    // QR code that opens this verification page
    QRCode.toString(siteLink(certificateUrl(cert.certificate_no)), { type: 'svg', margin: 0, color: { dark: '#071C41', light: '#00000000' }, errorCorrectionLevel: 'M' })
      .then(setQr)
      .catch(() => setQr(''));
  }, [cert]);

  useLayoutEffect(() => {
    const fit = () => setScale(Math.min(1, ((wrap.current?.clientWidth || W) - 0) / W));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [cert]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#EEF3F9]">
        <Loader2 className="w-6 h-6 animate-spin text-[#0690CF]" />
      </div>
    );
  }

  if (!cert) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#EEF3F9] p-6">
        <div className="max-w-md bg-white rounded-3xl p-8 text-center border border-[#D6E4F3]">
          <h1 className="font-display font-bold text-[22px] text-[#071C41]">{no ? 'Certificate not found' : 'Check a certificate'}</h1>
          <p className="mt-3 text-slate-600">
            {no ? (
              <>
                There is no certificate with the number <b>{no}</b>. Check the number and try again.
              </>
            ) : (
              'Type the number printed on the certificate, or scan its QR code.'
            )}
          </p>
          <form action="certificate.html" method="get" className="mt-5 flex gap-2 text-left">
            <label htmlFor="cert-no" className="sr-only">Certificate number</label>
            <input id="cert-no" name="no" required defaultValue={no} placeholder="EST-2026-0001" className="flex-1 min-w-0 px-3.5 py-3 rounded-xl border border-[#D6E4F3] text-[15px] uppercase focus:outline-none focus:border-[#0690CF]" />
            <button type="submit" className="px-5 py-3 rounded-xl bg-[#071C41] text-white font-semibold cursor-pointer">Check</button>
          </form>
          <a href="training.html" className="mt-5 inline-flex text-[14px] font-semibold text-[#0690CF]">
            Browse estemsol edu courses
          </a>
        </div>
      </div>
    );
  }

  const brand = settings.brandName || 'estemsol';
  const academy = cert.academy || 'Estemsol Academy';
  // signatory saved on the certificate when it was issued ("Name, Title"); older ones use the site settings
  const [signer, ...roleParts] = (cert.signatory || '').split(', ');
  const signerName = signer || settings.ownerName || '';
  const signerRole = cert.signatory ? roleParts.join(', ') : settings.ownerName ? `${settings.ownerRole || 'Director'}, ${brand}` : '';
  const verifyFull = siteLink(certificateUrl(cert.certificate_no));
  const issued = new Date(cert.issued_at);
  const linkedIn = `https://www.linkedin.com/profile/add?${new URLSearchParams({
    startTask: 'CERTIFICATION_NAME',
    name: cert.course_title,
    organizationName: academy,
    issueYear: String(issued.getFullYear()),
    issueMonth: String(issued.getMonth() + 1),
    certUrl: verifyFull,
    certId: cert.certificate_no,
  }).toString()}`;
  const verifyAt = siteLink(certificateUrl(cert.certificate_no)).replace(/^https?:\/\//, '');

  return (
    <div className="cert-page min-h-screen bg-[#EEF3F9] py-6 sm:py-10 px-3 sm:px-6">
      {/* toolbar (not printed) */}
      <div className="cert-toolbar max-w-[1123px] mx-auto mb-5 flex flex-wrap items-center justify-between gap-3">
        {cert.revoked ? (
          <p className="inline-flex items-center gap-2 text-[14.5px] text-rose-700 font-semibold">
            <ShieldAlert className="w-5 h-5" /> This certificate was revoked{cert.revoked_at ? ` on ${prettyDate(cert.revoked_at)}` : ''} and is no longer valid.
          </p>
        ) : (
          <p className="inline-flex items-center gap-2 text-[14px] text-emerald-700 font-medium">
            <ShieldCheck className="w-4 h-4" /> Verified: issued by {academy} to {cert.full_name} on {prettyDate(cert.issued_at)}
          </p>
        )}
        {!cert.revoked && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText(verifyFull).then(() => setCopied(true))}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#D6E4F3] bg-white text-[14px] font-semibold text-[#071C41] cursor-pointer"
            >
              <Copy className="w-4 h-4" /> {copied ? 'Link copied' : 'Copy verification link'}
            </button>
            <a href={linkedIn} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#D6E4F3] bg-white text-[14px] font-semibold text-[#071C41]">
              <Linkedin className="w-4 h-4 text-[#0A66C2]" /> Add to LinkedIn
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#071C41] text-white text-[14px] font-semibold hover:bg-[#0690CF] transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" /> Download PDF
            </button>
          </div>
        )}
      </div>
      {cert.revoked && cert.revoke_reason && <p className="cert-toolbar max-w-[1123px] mx-auto -mt-2 mb-5 text-[13.5px] text-rose-700">Reason: {cert.revoke_reason}</p>}
      <p className="cert-toolbar max-w-[1123px] mx-auto -mt-3 mb-5 text-[12.5px] text-slate-500">
        Download PDF opens your browser's print window: choose “Save as PDF” as the printer, landscape.
      </p>

      <div ref={wrap} className="max-w-[1123px] mx-auto">
        <div style={{ height: H * scale }} className="cert-holder">
          <div
            className="cert-sheet relative overflow-hidden bg-white shadow-[0_30px_60px_-30px_rgba(7,28,65,0.45)]"
            style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: 'top left' }}
          >
            {/* frame */}
            <div className="absolute inset-[22px] border-[1.5px] border-[#071C41]" />
            <div className="absolute inset-[30px] border border-[#0690CF]/40" />

            {cert.revoked && (
              <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
                <span className="px-10 py-4 border-[6px] border-rose-600 text-rose-600 font-display font-bold text-[64px] tracking-[0.08em] -rotate-12 bg-white/70">REVOKED</span>
              </div>
            )}
            {/* corner ornaments from the logo */}
            <Orbit className="absolute -right-[170px] -top-[170px] w-[460px] h-[460px] opacity-90" />

            {/* faint map grid */}
            <div
              className="absolute inset-[30px] pointer-events-none"
              style={{
                backgroundImage:
                  'linear-gradient(rgba(6,144,207,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(6,144,207,0.05) 1px, transparent 1px)',
                backgroundSize: '40px 40px',
              }}
            />

            <div className="relative h-full flex flex-col items-center text-center px-[110px] pt-[70px] pb-[58px]">
              <img src={assetUrl('images/brand/logo-horizontal-color.png')} alt={brand} className="h-[54px] w-auto" />
              <p className="mt-2 text-[13px] font-semibold text-[#071C41]/70">{academy}</p>

              <div className="my-auto flex flex-col items-center">
              <p className="text-[15px] tracking-[0.06em] text-[#0690CF] font-semibold">Certificate of Completion</p>
              <p className="mt-[26px] text-[17px] text-slate-600">This is to certify that</p>
              <h1
                className="mt-[14px] font-display font-bold text-[#071C41] leading-[1.1] tracking-[-0.02em] max-w-[860px]"
                style={{ fontSize: cert.full_name.length > 28 ? 46 : 56 }}
              >
                {cert.full_name}
              </h1>
              <div className="mt-[18px] w-[120px] h-[3px] rounded-full bg-[#0690CF]" />
              <p className="mt-[22px] text-[17px] text-slate-600">has successfully completed the online course</p>
              <p
                className="mt-[12px] font-display font-semibold text-[#071C41] leading-snug max-w-[820px]"
                style={{ fontSize: cert.course_title.length > 55 ? 24 : 28 }}
              >
                {cert.course_title}
              </p>
              {cert.duration && (
                <p className="mt-[10px] text-[15px] text-slate-500">
                  A {cert.duration.toLowerCase().replace(/(\d+)\s*(week|month|day)s?/, '$1-$2')} instructor-led programme
                  {cert.grade ? <> · final grade <b className="text-[#071C41]">{cert.grade}</b></> : null}
                </p>
              )}
              {!cert.duration && cert.grade && <p className="mt-[10px] text-[15px] text-slate-500">Final grade <b className="text-[#071C41]">{cert.grade}</b></p>}
              {cert.instructor && <p className="mt-[6px] text-[14px] text-slate-500">Instructor: {cert.instructor}</p>}
              </div>

              <div className="w-full flex items-end justify-between text-left">
                <div>
                  <p className="text-[12px] text-slate-500">Date issued</p>
                  <p className="mt-1 font-semibold text-[16px] text-[#071C41]">{prettyDate(cert.issued_at)}</p>
                </div>

                <div className="text-center">
                  <div className="w-[240px] border-t border-[#071C41]" />
                  <p className="mt-2 font-semibold text-[15px] text-[#071C41]">{signerName || `For ${academy}`}</p>
                  {signerRole && <p className="text-[12.5px] text-slate-500">{signerRole}</p>}
                </div>

                <div className="flex items-end gap-4 text-right">
                  <div>
                    <p className="text-[12px] text-slate-500">Certificate no.</p>
                    <p className="mt-1 font-mono font-medium text-[16px] text-[#071C41]">{cert.certificate_no}</p>
                    <p className="mt-1 text-[11px] text-slate-400 max-w-[250px] break-words">Verify at {verifyAt}</p>
                  </div>
                  {qr && <div className="w-[84px] h-[84px] shrink-0 [&>svg]:w-full [&>svg]:h-full" role="img" aria-label="QR code to verify this certificate" dangerouslySetInnerHTML={{ __html: qr }} />}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @page { size: A4 landscape; margin: 0; }
        @media print {
          .cert-toolbar { display: none !important; }
          .cert-page { background: #fff !important; padding: 0 !important; min-height: 0 !important; }
          .cert-holder { height: auto !important; }
          .cert-sheet { transform: none !important; box-shadow: none !important; width: 297mm !important; height: 210mm !important; }
          html, body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>
    </div>
  );
};

mountPage(<CertificatePage />);
