import React, { useMemo } from 'react';
import { GraduationCap } from 'lucide-react';
import { COURSE_CATEGORY_ICONS } from '../SideNavbar';

// =====================================================================
// Course cover art: each category has its own colour, and every course
// gets its own set of contour lines (like a topographic map), drawn from
// the course id so the same course always looks the same. No photos needed.
// =====================================================================

export const CATEGORY_COLOR: Record<string, string> = {
  'GIS & Geospatial Technology': '#0690CF',
  'Remote Sensing & Earth Observation': '#3949AB',
  'Data Analysis & Research': '#0F8F6C',
  'Disaster Risk & Environment': '#C25A1E',
  'Graphic Design & Visual Communication': '#AD3A6E',
  'Web, Dashboards & Digital Technology': '#0B2A5C',
  'Professional Development': '#6B4FBB',
};
export const colorFor = (category: string) => CATEGORY_COLOR[category] ?? '#0690CF';

/** small deterministic random numbers from a string */
const seeded = (key: string) => {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
};

const contours = (key: string) => {
  const rnd = seeded(key);
  const cx = 180 + rnd() * 140;
  const cy = 40 + rnd() * 120;
  const f1 = 2 + Math.floor(rnd() * 3);
  const f2 = 4 + Math.floor(rnd() * 3);
  const p1 = rnd() * Math.PI * 2;
  const p2 = rnd() * Math.PI * 2;
  const rings: string[] = [];
  for (let k = 1; k <= 7; k++) {
    const base = 18 + k * 26;
    const wob = 0.1 + k * 0.012;
    const pts: string[] = [];
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const r = base * (1 + wob * Math.sin(a * f1 + p1 + k * 0.35) + wob * 0.6 * Math.sin(a * f2 + p2 - k * 0.2));
      pts.push(`${(cx + r * Math.cos(a) * 1.25).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
    }
    rings.push(`M${pts.join('L')}Z`);
  }
  return { rings, cx, cy };
};

interface CourseCoverProps {
  id: string;
  category: string;
  className?: string;
  /** hide the category icon (for very small covers) */
  plain?: boolean;
}

export const CourseCover: React.FC<CourseCoverProps> = ({ id, category, className = '', plain }) => {
  const { rings, cx, cy } = useMemo(() => contours(id), [id]);
  const Icon = COURSE_CATEGORY_ICONS[category] ?? GraduationCap;
  const color = colorFor(category);
  return (
    <div className={`${className.includes('absolute') ? '' : 'relative'} overflow-hidden ${className}`} style={{ backgroundColor: color }} aria-hidden="true">
      <svg viewBox="0 0 400 225" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 w-full h-full">
        {rings.map((d, i) => (
          <path key={i} d={d} fill="none" stroke="#fff" strokeOpacity={i % 3 === 2 ? 0.34 : 0.17} strokeWidth={i % 3 === 2 ? 1.6 : 1} />
        ))}
        <circle cx={cx} cy={cy} r="3.5" fill="#fff" fillOpacity="0.55" />
      </svg>
      {!plain && (
        <span className="absolute left-4 bottom-4 w-11 h-11 rounded-xl bg-white/15 backdrop-blur-[2px] border border-white/25 flex items-center justify-center">
          <Icon className="w-5.5 h-5.5 text-white" />
        </span>
      )}
    </div>
  );
};
