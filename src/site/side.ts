import { createContext, useContext } from 'react';
import type { PageKey } from './pages';

/**
 * The site has three "sides" that share the estemsol look:
 *  - main:   the consultancy (services, portfolio, about…)
 *  - edu:    estemsol edu, the training academy
 *  - market: estemart, the online marketplace for freelancers and the Joboard
 * Each side gets its own header, search scope and breadcrumb root.
 */
export type Side = 'main' | 'edu' | 'market';

export const sideFor = (page: PageKey): Side => {
  if (page === 'training') return 'edu';
  if (page === 'freelancers' || page === 'jobs' || page === 'market') return 'market';
  return 'main';
};

export const SIDE_HOME: Record<Side, { label: string; href: string }> = {
  main: { label: 'Home', href: './' },
  edu: { label: 'estemsol edu', href: 'training.html' },
  market: { label: 'estemart', href: 'freelancers.html' },
};

export const SideContext = createContext<Side>('main');
export const useSide = () => useContext(SideContext);
