import React from 'react';
import { useSiteContent } from '../lib/SiteContentContext';

const COLORS = ['#1E88E5', '#059669', '#7C3AED', '#2563EB', '#0D9488', '#0284C7'];

/** "Trusted by" strip — lists the client names you add in Dashboard → Site Settings. Hidden when empty. */
export const ClientLogos: React.FC = () => {
  const { content } = useSiteContent();
  const clients = content.settings.clients.filter((c) => c.trim());
  if (clients.length === 0) return null;

  return (
    <section className="py-10 bg-white">
      <div className="max-w-5xl mx-auto px-5 sm:px-8 text-center">
        <p className="text-xs font-semibold text-slate-500 tracking-wide">
          Trusted by Businesses &amp; Creative Partners
        </p>

        <div className="mt-6 flex flex-wrap gap-x-10 gap-y-5 items-center justify-center">
          {clients.map((name, i) => (
            <div
              key={name}
              className="flex items-center gap-2 text-slate-700 opacity-85 hover:opacity-100 transition-opacity"
            >
              <span
                className="w-6 h-6 rounded-lg flex items-center justify-center text-white font-display font-bold text-xs shadow-xs"
                style={{ backgroundColor: COLORS[i % COLORS.length] }}
              >
                {name.trim()[0]?.toUpperCase()}
              </span>
              <span className="font-display font-bold text-base tracking-tight text-[#0B1220]">
                {name}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
