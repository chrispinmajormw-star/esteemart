import React, { createContext, useContext, useEffect, useState } from 'react';
import { FALLBACK_CONTENT, loadSiteContent, SiteContent } from './content';

interface ContextValue {
  content: SiteContent;
  loading: boolean;
}

const SiteContentContext = createContext<ContextValue>({
  content: FALLBACK_CONTENT,
  loading: true,
});

export const SiteContentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [content, setContent] = useState<SiteContent>(FALLBACK_CONTENT);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    loadSiteContent()
      .then((c) => {
        if (!cancelled) setContent(c);
      })
      .catch((err) => console.warn('[Esteemart] content load failed', err))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <SiteContentContext.Provider value={{ content, loading }}>
      {children}
    </SiteContentContext.Provider>
  );
};

export const useSiteContent = () => useContext(SiteContentContext);
