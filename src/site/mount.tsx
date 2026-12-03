import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';

/** Starts a page: mountPage(<HomePage />) */
export function mountPage(page: React.ReactElement) {
  createRoot(document.getElementById('root')!).render(<StrictMode>{page}</StrictMode>);
}
