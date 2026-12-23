import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Circle } from 'lucide-react';
import { certificateUrl } from '../../lib/courses';
import { rpc } from '../../lib/lms';

// =====================================================================
// What the student still needs for the certificate (the course's
// completion rules, checked by the database). The certificate is
// issued automatically when every rule is met.
// =====================================================================

export interface CertCheck {
  lms: boolean;
  eligible: boolean | null;
  checks: { label: string; ok: boolean; detail?: string }[];
  scores: { overall?: number | null; quiz_avg?: number | null; assignments_avg?: number | null; project?: number | null; exam?: number | null };
  certificate_no: string | null;
  revoked: boolean;
}

export const CertificateProgress: React.FC<{ course: string; refreshKey?: unknown; compact?: boolean }> = ({ course, refreshKey, compact }) => {
  const [c, setC] = useState<CertCheck | null>(null);
  useEffect(() => {
    rpc<CertCheck | null>('lms_my_cert_status', { p_course: course })
      .then(setC)
      .catch(() => setC(null));
  }, [course, refreshKey]);
  if (!c || !c.lms) return null;

  if (c.certificate_no && !c.revoked)
    return (
      <div className="rounded-2xl bg-emerald-50 border border-emerald-100 p-4">
        <p className="flex items-center gap-2 font-display font-semibold text-[15px] text-emerald-900">
          <Award className="w-5 h-5" /> Certificate issued
        </p>
        <p className="mt-1 text-[13px] text-emerald-900/80">
          No. {c.certificate_no}
          {c.scores.overall != null ? ` · final grade ${c.scores.overall}%` : ''}
        </p>
        <a href={certificateUrl(c.certificate_no)} className="mt-3 inline-flex px-4 py-2 rounded-lg bg-emerald-600 text-white text-[13.5px] font-semibold">
          View and download
        </a>
      </div>
    );

  const done = c.checks.filter((x) => x.ok).length;
  return (
    <details className="rounded-2xl bg-white border border-[#E3EBF5] group" open={!compact}>
      <summary className="list-none cursor-pointer px-4 py-3 flex items-center gap-2">
        <Award className="w-5 h-5 text-[#0690CF]" />
        <span className="flex-1">
          <span className="block font-display font-semibold text-[14px] text-[#071C41]">Certificate</span>
          <span className="block text-[12px] text-slate-500">
            {done} of {c.checks.length} requirements met{c.scores.overall != null ? ` · grade so far ${c.scores.overall}%` : ''}
          </span>
        </span>
      </summary>
      <ul className="px-4 pb-4 space-y-2">
        {c.checks.map((x) => (
          <li key={x.label} className="flex gap-2 text-[13px]">
            {x.ok ? <CheckCircle2 className="w-4 h-4 mt-0.5 text-emerald-600 shrink-0" /> : <Circle className="w-4 h-4 mt-0.5 text-slate-300 shrink-0" />}
            <span className={x.ok ? 'text-[#1F2E4A]' : 'text-slate-600'}>
              {x.label}
              {x.detail && <span className="block text-[12px] text-slate-400">{x.detail}</span>}
            </span>
          </li>
        ))}
      </ul>
      <p className="px-4 pb-4 -mt-1 text-[12px] text-slate-500">Your certificate is issued automatically when every requirement is met.</p>
    </details>
  );
};
