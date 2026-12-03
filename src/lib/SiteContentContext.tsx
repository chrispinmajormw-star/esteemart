import React, { createContext, useContext, useEffect, useState } from 'react';
import { FALLBACK_CONTENT, loadSiteContent, SiteContent } from './content';

interface ContextValue {
  content: SiteContent;
  loading: boolean;
}

const CACHE_KEY = 'esteemart-content-v1';
const TIMEOUT_MS = 8000;

// Last loaded content is kept in the browser so the next page opens instantly
const readCache = (): SiteContent | null => {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as SiteContent) : null;
  } catch {
    return null;
  }
};
const writeCache = (c: SiteContent) => {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(c));
  } catch {
    /* storage full or blocked — ignore */
  }
};

const SiteContentContext = createContext<ContextValue>({
  content: FALLBACK_CONTENT,
  loading: true,
});

export const SiteContentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [cached] = useState(readCache);
  const [content, setContent] = useState<SiteContent>(cached ?? FALLBACK_CONTENT);
  const [loading, setLoading] = useState(!cached);

  useEffect(() => {
    let cancelled = false;
    // Never leave visitors on the spinner: after 8 s show what we have
    const timer = setTimeout(() => {
      if (!cancelled) setLoading(false);
    }, TIMEOUT_MS);

    loadSiteContent()
      .then((c) => {
        if (cancelled) return;
        // loadSiteContent returns the fallback on errors: keep the good cached copy instead
        if (c === FALLBACK_CONTENT && cached) return;
        setContent(c);
        writeCache(c);
      })
      .catch((err) => console.warn('[Esteemart] content load failed', err))
      .finally(() => {
        clearTimeout(timer);
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <SiteContentContext.Provider value={{ content, loading }}>
      {children}
    </SiteContentContext.Provider>
  );
};

export const useSiteContent = () => useContext(SiteContentContext);
