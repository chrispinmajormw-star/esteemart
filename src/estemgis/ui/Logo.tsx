import React from 'react';

/** EstemGIS name in text, set like the other estemsol divisions (no separate logo) */
export const GisWordmark: React.FC<{ dark?: boolean; sub?: boolean; size?: 'sm' | 'md' }> = ({ dark, sub = true, size = 'md' }) => (
  <span className="block leading-none">
    <span className={`block font-display font-bold tracking-tight ${size === 'sm' ? 'text-[16px]' : 'text-[20px]'} ${dark ? 'text-white' : 'text-[#071C41]'}`}>
      Estem<span className={dark ? 'text-[#5CD6FF]' : 'text-[#0690CF]'}>GIS</span>
    </span>
    {sub && <span className={`block mt-1 text-[11px] font-medium ${dark ? 'text-[#9FB6D6]' : 'text-[#52627A]'}`}>An estemsol division</span>}
  </span>
);
