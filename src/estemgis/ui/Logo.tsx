import React from 'react';
import { DivisionLogo } from '../../site/DivisionLogo';

/** the estemgis logo: coloured on white headers, white on dark bars and footers */
export const GisWordmark: React.FC<{ dark?: boolean; size?: 'sm' | 'md' }> = ({ dark, size = 'md' }) => (
  <DivisionLogo division="gis" on={dark ? 'dark' : 'auto'} className={`block w-auto ${size === 'sm' ? 'h-5' : 'h-7'}`} />
);
