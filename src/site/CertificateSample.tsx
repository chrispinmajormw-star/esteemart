import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { assetUrl } from '../utils/assets';

// =====================================================================
// A sample of the estemsol edu certificate, drawn like the real one
// (certificate.html) and marked SAMPLE, for showing on the website.
// It scales to the width it is given. The QR code opens the courses.
// =====================================================================

const W = 1123;
const H = 794;

const Orbit: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 600 600" className={className} aria-hidden="true">
    <circle cx="300" cy="300" r="128" fill="none" stroke="#5CD6FF" strokeOpacity="0.55" strokeWidth="4" strokeLinecap="round" strokeDasharray="620 180" />
    <circle cx="300" cy="300" r="194" fill="none" stroke="#0690CF" strokeWidth="12" strokeLinecap="round" strokeDasharray="980 240" transform="rotate(70 300 300)" />
    <circle cx="300" cy="300" r="262" fill="none" stroke="#5CD6FF" strokeOpacity="0.45" strokeWidth="4" strokeLinecap="round" strokeDasharray="1300 350" transform="rotate(105 300 300)" />
  </svg>
);

export const CertificateSample: React.FC<{ compact?: boolean; name?: string; course?: string }> = ({
  compact,
  name = 'Your Name Here',
  course = 'GIS and Remote Sensing with QGIS',
}) => {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);
  const [qr, setQr] = useState('');
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(el.clientWidth / W);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    QRCode.toString(`${location.origin}/training.html`, { type: 'svg', margin: 0, color: { dark: '#071C41', light: '#FFFFFF' } }).then(setQr, () => setQr(''));
  }, []);

  return (
    <figure ref={box} className="w-full" role="img" aria-label={`Sample estemsol edu certificate of completion for the course ${course}, with a QR code to check it`}>
      <div style={{ height: H * scale }} className="relative overflow-hidden">
        <div className="absolute top-0 left-0 bg-white" style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: 'top left' }} aria-hidden="true">
          <div className="absolute inset-[22px] border-[1.5px] border-[#071C41]" />
          <div className="absolute inset-[30px] border border-[#0690CF]/40" />
          <Orbit className="absolute -right-[170px] -top-[170px] w-[460px] h-[460px] opacity-90" />
          <div
            className="absolute inset-[30px]"
            style={{ backgroundImage: 'linear-gradient(rgba(6,144,207,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(6,144,207,0.05) 1px, transparent 1px)', backgroundSize: '40px 40px' }}
          />
          <div className="relative h-full flex flex-col items-center text-center px-[110px] pt-[70px] pb-[58px]">
            <img src={assetUrl('images/brand/logo-horizontal-color.png')} alt="" className="h-[54px] w-auto" />
            <p className="mt-2 text-[13px] font-semibold text-[#071C41]/70">Estemsol Academy</p>
            <div className="my-auto flex flex-col items-center">
              <p className="text-[15px] tracking-[0.06em] text-[#0690CF] font-semibold">Certificate of Completion</p>
              <p className="mt-[26px] text-[17px] text-slate-600">This is to certify that</p>
              <p className="mt-[14px] font-display font-bold text-[#071C41] leading-[1.1] tracking-[-0.02em] text-[56px]">{name}</p>
              <div className="mt-[18px] w-[120px] h-[3px] bg-[#0690CF]" />
              <p className="mt-[22px] text-[17px] text-slate-600">has successfully completed the online course</p>
              <p className="mt-[12px] font-display font-semibold text-[#071C41] text-[28px]">{course}</p>
              <p className="mt-[10px] text-[15px] text-slate-500">An instructor-led programme</p>
            </div>
            <div className="w-full flex items-end justify-between text-left">
              <div>
                <p className="text-[12px] text-slate-500">Date issued</p>
                <p className="mt-1 font-semibold text-[16px] text-[#071C41]">When you finish</p>
              </div>
              <div className="text-center">
                <div className="w-[240px] border-t border-[#071C41]" />
                <p className="mt-2 font-semibold text-[15px] text-[#071C41]">For Estemsol Academy</p>
              </div>
              <div className="flex items-end gap-4 text-right">
                <div>
                  <p className="text-[12px] text-slate-500">Certificate no.</p>
                  <p className="mt-1 font-mono font-medium text-[16px] text-[#071C41]">EST-SAMPLE</p>
                  <p className="mt-1 text-[11px] text-slate-400">Checked by its QR code</p>
                </div>
                {qr ? <div className="w-[84px] h-[84px] shrink-0 [&>svg]:w-full [&>svg]:h-full" dangerouslySetInnerHTML={{ __html: qr }} /> : <div className="w-[84px] h-[84px] bg-slate-100" />}
              </div>
            </div>
          </div>
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className={`font-display font-bold tracking-[0.3em] text-[#0690CF]/10 -rotate-[18deg] ${compact ? 'text-[190px]' : 'text-[150px]'}`}>SAMPLE</span>
          </div>
        </div>
      </div>
    </figure>
  );
};
