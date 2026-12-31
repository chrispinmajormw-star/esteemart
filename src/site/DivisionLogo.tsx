import React from 'react';
import { assetUrl } from '../utils/assets';

// =====================================================================
// The four estemsol divisions: one symbol, each with its own name in the
// logo and its own accent colour (the accent itself is applied by CSS,
// see src/index.css). estemsol keeps its corporate logo.
// =====================================================================

export type Division = 'web' | 'edu' | 'market' | 'gis';

export const DIVISIONS: Record<Division, { name: string; color: string; href: string; logo: string; logoWhite: string }> = {
  web: { name: 'estemsol', color: '#3BCBF2', href: '/', logo: 'images/brand/logo-horizontal-color.png', logoWhite: 'images/brand/logo-horizontal-white.png' },
  edu: { name: 'estemsol edu', color: '#7C63D6', href: '/training.html', logo: 'images/brand/estemedu-color.png', logoWhite: 'images/brand/estemedu-white.png' },
  market: { name: 'estemart', color: '#E5A323', href: '/freelancers.html', logo: 'images/brand/estemart-color.png', logoWhite: 'images/brand/estemart-white.png' },
  gis: { name: 'EstemGIS', color: '#159B83', href: '/estemgis/', logo: 'images/brand/estemgis-color.png', logoWhite: 'images/brand/estemgis-white.png' },
};

/**
 * on="light": the coloured logo (white header); on="dark": the white logo (navy bars, footers);
 * on="auto": coloured in the light look, white in the dark look.
 */
export const DivisionLogo: React.FC<{ division: Division; on?: 'light' | 'dark' | 'auto'; className?: string }> = ({ division, on = 'auto', className = 'h-7 w-auto' }) => {
  const d = DIVISIONS[division];
  const abs = assetUrl;
  if (on === 'dark') return <img src={abs(d.logoWhite)} alt={d.name} className={className} />;
  if (on === 'light') return <img src={abs(d.logo)} alt={d.name} className={className} />;
  return (
    <>
      <img src={abs(d.logo)} alt={d.name} className={`logo-on-light ${className}`} />
      <img src={abs(d.logoWhite)} alt={d.name} className={`logo-on-dark ${className}`} />
    </>
  );
};

/** a small square in a division's colour, used in the division strip to tell them apart */
export const DivisionDot: React.FC<{ division: Division }> = ({ division }) => <span aria-hidden="true" className="inline-block w-2 h-2 shrink-0" style={{ backgroundColor: DIVISIONS[division].color }} />;
