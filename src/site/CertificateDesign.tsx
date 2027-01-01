import React, { useState } from 'react';
import { assetUrl } from '../utils/assets';

// =====================================================================
// The estemsol edu certificate: A4 landscape (1123 × 794 at 96 dpi).
// A blue-to-navy band with the estemsol edu logo, a seal, the name and
// course on a white sheet with fine guilloche lines, the signature, the
// number and a QR code to check it. Used by certificate.html (real
// certificates) and by the sample shown on the website.
// =====================================================================

export const CERT_W = 1123;
export const CERT_H = 794;
const BLUE = '#0690CF';
const NAVY = '#071C41';

export interface CertificateData {
  name: string;
  course: string;
  issued: string;
  number: string;
  academy?: string;
  durationLine?: string;
  grade?: string;
  instructor?: string;
  signerName?: string;
  signerRole?: string;
  /** picture of the signature (from Site Settings) */
  signature?: string;
  verifyText: string;
  qrSvg?: string;
  revoked?: boolean;
  sample?: boolean;
}

/** fine wavy lines, like the security pattern on printed certificates */
const Guilloche: React.FC = () => {
  const rows = Array.from({ length: 22 }, (_, i) => i);
  return (
    <svg className="absolute inset-0 w-full h-full" viewBox={`0 0 ${CERT_W} ${CERT_H}`} preserveAspectRatio="none" aria-hidden="true">
      {rows.map((i) => {
        const y = 210 + i * 26;
        const a = 9 + (i % 4) * 2;
        let d = `M 0 ${y}`;
        for (let x = 0; x <= CERT_W; x += 40) d += ` Q ${x + 20} ${(x / 40) % 2 === 0 ? y - a : y + a} ${x + 40} ${y}`;
        return <path key={i} d={d} fill="none" stroke={BLUE} strokeOpacity={0.055} strokeWidth={1.2} />;
      })}
    </svg>
  );
};

/** the round seal with the estemsol edu mark */
const Seal: React.FC = () => (
  <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
    <defs>
      <linearGradient id="seal-g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={BLUE} />
        <stop offset="1" stopColor={NAVY} />
      </linearGradient>
      <path id="seal-top" d="M 30 100 A 70 70 0 0 1 170 100" />
      <path id="seal-bottom" d="M 36 100 A 64 64 0 0 0 164 100" />
    </defs>
    <circle cx="100" cy="100" r="97" fill="#fff" />
    <circle cx="100" cy="100" r="92" fill="url(#seal-g)" />
    <circle cx="100" cy="100" r="84" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.2" strokeDasharray="2 3" />
    <circle cx="100" cy="100" r="50" fill="#fff" />
    <text fontFamily="'IBM Plex Sans', sans-serif" fontWeight="700" fontSize="13.5" letterSpacing="3" fill="#fff">
      <textPath href="#seal-top" startOffset="50%" textAnchor="middle">ESTEMSOL EDU</textPath>
    </text>
    <text fontFamily="'IBM Plex Sans', sans-serif" fontWeight="600" fontSize="11" letterSpacing="3" fill="#fff">
      <textPath href="#seal-bottom" startOffset="50%" textAnchor="middle">CERTIFIED · MALAWI</textPath>
    </text>
    <image href={assetUrl('images/brand/estemedu-mark-blue.png')} x="70" y="71" width="60" height="58" />
  </svg>
);

export const CertificateSheet: React.FC<{ d: CertificateData }> = ({ d }) => {
  const [sigOk, setSigOk] = useState(true);
  return (
    <div className="relative overflow-hidden bg-white" style={{ width: CERT_W, height: CERT_H, fontFamily: "'IBM Plex Sans', sans-serif" }}>
      {/* band */}
      <div className="absolute inset-x-0 top-0 h-[150px]" style={{ background: `linear-gradient(100deg, ${NAVY} 0%, #0B3A6B 45%, ${BLUE} 100%)` }}>
        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 1123 150" preserveAspectRatio="none" aria-hidden="true">
          <circle cx="980" cy="-40" r="170" fill="none" stroke="#fff" strokeOpacity="0.12" strokeWidth="2" />
          <circle cx="980" cy="-40" r="230" fill="none" stroke="#fff" strokeOpacity="0.08" strokeWidth="2" />
          <circle cx="120" cy="190" r="140" fill="#fff" fillOpacity="0.04" />
        </svg>
        <div className="relative h-full flex items-center justify-between pl-[72px] pr-[250px]">
          <div>
            <img src={assetUrl('images/brand/estemedu-wordmark-white.png')} alt="estemsol edu" className="h-[46px] w-auto" />
            <p className="mt-3 text-[13px] font-medium tracking-[0.04em] text-white/80">{d.academy || 'Estemsol Academy'} · Blantyre, Malawi</p>
          </div>
        </div>
      </div>
      <div className="absolute inset-x-0 top-[150px] h-[5px]" style={{ background: `linear-gradient(90deg, ${BLUE}, #5CD6FF, ${BLUE})` }} />

      {/* sheet */}
      <Guilloche />
      <div className="absolute inset-[16px] top-[171px] border border-[#CFE0F1] pointer-events-none" />

      {/* the estemsol edu mark, faint, balancing the right side */}
      <img src={assetUrl('images/brand/estemedu-mark-blue.png')} alt="" aria-hidden="true" className="absolute right-[96px] top-[282px] w-[300px] h-auto opacity-[0.045] pointer-events-none" />

      {/* seal, overlapping the band */}
      <div className="absolute right-[70px] top-[62px] w-[170px] h-[170px] drop-shadow-[0_10px_20px_rgba(7,28,65,0.25)]">
        <Seal />
      </div>

      {/* words */}
      <div className="absolute left-[72px] right-[72px] top-[200px] bottom-[60px] flex flex-col">
        <p className="text-[14px] font-bold tracking-[0.22em] uppercase" style={{ color: BLUE }}>Certificate of completion</p>
        <p className="mt-6 text-[16px] text-slate-500">This is to certify that</p>
        <p className="mt-2 font-display font-bold leading-[1.05] tracking-[-0.015em] max-w-[760px]" style={{ color: NAVY, fontSize: d.name.length > 28 ? 46 : 58 }}>
          {d.name}
        </p>
        <div className="mt-4 h-[3px] w-[96px]" style={{ background: BLUE }} />
        <p className="mt-5 text-[16px] text-slate-500">has successfully completed the online course</p>
        <p className="mt-1.5 font-display font-semibold leading-snug max-w-[800px]" style={{ color: '#0B3A6B', fontSize: d.course.length > 55 ? 25 : 30 }}>
          {d.course}
        </p>
        {(d.durationLine || d.grade || d.instructor) && (
          <p className="mt-2 text-[14.5px] text-slate-500">
            {[d.durationLine, d.grade ? `Final grade ${d.grade}` : '', d.instructor ? `Instructor: ${d.instructor}` : ''].filter(Boolean).join(' · ')}
          </p>
        )}

        {/* bottom row */}
        <div className="mt-auto flex items-end justify-between gap-8">
          <div className="flex items-end gap-14">
            <div className="w-[270px]">
              <div className="h-[64px] flex items-end">
                {d.signature && sigOk ? (
                  <img src={d.signature} alt="Signature" className="max-h-[64px] max-w-[240px] object-contain object-left-bottom" onError={() => setSigOk(false)} />
                ) : null}
              </div>
              <div className="mt-1 border-t-[1.5px]" style={{ borderColor: NAVY }} />
              <p className="mt-2 font-semibold text-[15px]" style={{ color: NAVY }}>{d.signerName || `For ${d.academy || 'Estemsol Academy'}`}</p>
              <p className="text-[12.5px] text-slate-500">{d.signerRole || 'Authorised signature'}</p>
            </div>
            <dl className="pb-1 space-y-3 text-[12px]">
              <div>
                <dt className="text-slate-500">Date issued</dt>
                <dd className="mt-0.5 font-semibold text-[15px]" style={{ color: NAVY }}>{d.issued}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Certificate no.</dt>
                <dd className="mt-0.5 font-mono font-medium text-[15px]" style={{ color: NAVY }}>{d.number}</dd>
              </div>
            </dl>
          </div>
          <div className="flex items-end gap-3 text-right">
            <p className="max-w-[190px] text-[11px] leading-snug text-slate-500">
              Scan the code or visit<br />
              <span className="font-medium" style={{ color: NAVY }}>{d.verifyText}</span>
              <br />to check this certificate.
            </p>
            <div className="w-[92px] h-[92px] p-1.5 bg-white border border-[#CFE0F1] shrink-0 [&>svg]:w-full [&>svg]:h-full" role="img" aria-label="QR code to check this certificate" dangerouslySetInnerHTML={{ __html: d.qrSvg || '' }} />
          </div>
        </div>
      </div>

      {/* footer */}
      <div className="absolute inset-x-0 bottom-0 h-[34px] flex items-center justify-between px-[72px] text-[10.5px]" style={{ background: NAVY, color: 'rgba(255,255,255,0.75)' }}>
        <span>estemsol · Digital ideas. Practical solutions.</span>
        <span>This certificate confirms completion of an estemsol edu course. It is not a university award.</span>
      </div>

      {d.sample && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="font-display font-bold tracking-[0.3em] -rotate-[18deg] text-[150px]" style={{ color: 'rgba(6,144,207,0.09)' }}>SAMPLE</span>
        </div>
      )}
      {d.revoked && (
        <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
          <span className="px-10 py-4 border-[6px] border-rose-600 text-rose-600 font-display font-bold text-[64px] tracking-[0.08em] -rotate-12 bg-white/70">REVOKED</span>
        </div>
      )}
    </div>
  );
};
