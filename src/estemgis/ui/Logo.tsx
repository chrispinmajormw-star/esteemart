import React from 'react';

/** the EstemGIS name in text: no separate logo, no tagline */
export const GisWordmark: React.FC<{ dark?: boolean; size?: 'sm' | 'md' }> = ({ dark, size = 'md' }) => (
  <span className={`block leading-none font-display font-bold tracking-tight ${size === 'sm' ? 'text-[16px]' : 'text-[21px]'} ${dark ? 'text-white' : 'text-[#071C41]'}`}>
    Estem<span className={dark ? 'text-[#5CD6FF]' : 'text-[#0690CF]'}>GIS</span>
  </span>
);
