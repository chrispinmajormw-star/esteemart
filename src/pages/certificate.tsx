import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Copy, Linkedin, Loader2, Printer, ShieldAlert, ShieldCheck } from 'lucide-react';
import QRCode from 'qrcode';
import { mountPage } from '../site/mount';
import { supabase } from '../lib/supabase';
import { DEFAULT_SETTINGS, mergeSettings, SiteSettings } from '../lib/content';
import { CERT_H, CERT_W, CertificateSheet } from '../site/CertificateDesign';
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

const W = CERT_W; // A4 landscape at 96 dpi
const H = CERT_H;

const prettyDate = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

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
        <div className="max-w-md bg-white p-8 text-center border border-[#D6E4F3]">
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
            <input id="cert-no" name="no" required defaultValue={no} placeholder="EST-2026-0001" className="flex-1 min-w-0 px-3.5 py-3 border border-[#D6E4F3] text-[15px] uppercase focus:outline-none focus:border-[#0690CF]" />
            <button type="submit" className="px-5 py-3 bg-[#071C41] text-white font-semibold cursor-pointer">Check</button>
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
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#D6E4F3] bg-white text-[14px] font-semibold text-[#071C41] cursor-pointer"
            >
              <Copy className="w-4 h-4" /> {copied ? 'Link copied' : 'Copy verification link'}
            </button>
            <a href={linkedIn} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#D6E4F3] bg-white text-[14px] font-semibold text-[#071C41]">
              <Linkedin className="w-4 h-4 text-[#0A66C2]" /> Add to LinkedIn
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#071C41] text-white text-[14px] font-semibold hover:bg-[#0690CF] transition-colors cursor-pointer"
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
          <div className="cert-sheet shadow-[0_30px_60px_-30px_rgba(7,28,65,0.45)]" style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
            <CertificateSheet
              d={{
                name: cert.full_name,
                course: cert.course_title,
                issued: prettyDate(cert.issued_at),
                number: cert.certificate_no,
                academy,
                durationLine: cert.duration ? `A ${cert.duration.toLowerCase().replace(/(\d+)\s*(week|month|day)s?/, '$1-$2')} instructor-led programme` : undefined,
                grade: cert.grade,
                instructor: cert.instructor,
                signerName,
                signerRole,
                signature: settings.certificateSignature && (!cert.signatory || signerName === settings.ownerName) ? settings.certificateSignature : undefined,
                verifyText: verifyAt,
                qrSvg: qr,
                revoked: cert.revoked,
              }}
            />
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
