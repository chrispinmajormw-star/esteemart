import React from 'react';

const PARTNER_LOGOS = [
  { name: 'Solaris', color: '#1E88E5', shape: 'circle' },
  { name: 'Aether', color: '#059669', shape: 'diamond' },
  { name: 'NordicForm', color: '#7C3AED', shape: 'ring' },
  { name: 'Lumina', color: '#2563EB', shape: 'spark' },
  { name: 'Kinetix', color: '#0D9488', shape: 'grid' },
  { name: 'VerveCo', color: '#0284C7', shape: 'wave' },
];

export const ClientLogos: React.FC = () => {
  return (
    <section className="py-10 bg-white">
      <div className="max-w-5xl mx-auto px-5 sm:px-8 text-center">
        <p className="text-xs font-semibold text-slate-500 tracking-wide">
          Trusted by Ambitious Brands &amp; Creative Partners
        </p>

        <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-6 items-center justify-items-center">
          {PARTNER_LOGOS.map((partner) => (
            <div
              key={partner.name}
              className="flex items-center gap-2 text-slate-700 opacity-85 hover:opacity-100 transition-opacity"
            >
              <span
                className="w-6 h-6 rounded-lg flex items-center justify-center text-white font-display font-bold text-xs shadow-xs"
                style={{ backgroundColor: partner.color }}
              >
                {partner.name[0]}
              </span>
              <span className="font-display font-bold text-base tracking-tight text-[#0B1220]">
                {partner.name}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
