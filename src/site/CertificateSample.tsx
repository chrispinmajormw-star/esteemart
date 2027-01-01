import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { CERT_H, CERT_W, CertificateSheet } from './CertificateDesign';

// =====================================================================
// A sample of the estemsol edu certificate (the real design, marked
// SAMPLE) for showing on the website. It scales to the width it is
// given. Its QR code opens the course list, not a certificate check.
// =====================================================================

export const CertificateSample: React.FC<{ compact?: boolean; name?: string; course?: string }> = ({ name = 'Your Name Here', course = 'GIS and Remote Sensing with QGIS' }) => {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);
  const [qr, setQr] = useState('');
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(el.clientWidth / CERT_W);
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
      <div style={{ height: CERT_H * scale }} className="relative overflow-hidden">
        <div className="absolute top-0 left-0" style={{ width: CERT_W, height: CERT_H, transform: `scale(${scale})`, transformOrigin: 'top left' }} aria-hidden="true">
          <CertificateSheet
            d={{ name, course, issued: 'When you finish', number: 'EST-SAMPLE', durationLine: 'An instructor-led programme', signerRole: 'Authorised signature', verifyText: 'estemsol.cc.cd/certificate.html', qrSvg: qr, sample: true }}
          />
        </div>
      </div>
    </figure>
  );
};
