import React from 'react';

/** EstemGIS mark: contour lines (terrain) and a gold survey point, in a square */
export const GisMark: React.FC<{ className?: string; title?: string }> = ({ className = 'w-9 h-9', title }) => (
  <svg viewBox="0 0 64 64" className={className} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
    <rect width="64" height="64" fill="#123B2A" />
    <path d="M8 44c8-2 12-10 20-12s14 4 20 1 8-9 8-9" fill="none" stroke="#2E8B57" strokeWidth="3" />
    <path d="M8 34c7-2 10-9 17-11s12 3 18 0 7-8 7-8" fill="none" stroke="#7FC29B" strokeWidth="2.5" />
    <path d="M8 54c9-1 14-8 22-9s15 3 22 1" fill="none" stroke="#2E8B57" strokeWidth="2.5" opacity=".7" />
    <rect x="38" y="10" width="14" height="14" fill="#D6A44D" />
    <rect x="43" y="15" width="4" height="4" fill="#123B2A" />
  </svg>
);

export const GisWordmark: React.FC<{ dark?: boolean; sub?: boolean }> = ({ dark, sub = true }) => (
  <span className="flex items-center gap-2.5">
    <GisMark className="w-9 h-9 shrink-0" />
    <span className="leading-none">
      <span className={`block font-display font-bold text-[19px] tracking-tight ${dark ? 'text-white' : 'text-[#123B2A]'}`}>
        Estem<span className={dark ? 'text-[#D6A44D]' : 'text-[#2E8B57]'}>GIS</span>
      </span>
      {sub && <span className={`block mt-1 text-[10.5px] ${dark ? 'text-[#B8CABF]' : 'text-[#55635C]'}`}>Geospatial intelligence · estemsol</span>}
    </span>
  </span>
);
