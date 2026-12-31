import React, { useEffect, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { getTheme, setTheme, type ThemeChoice } from '../lib/theme';

// The "Look" setting: Light, Dark or System (follows the device). Used in
// every account menu and on the account settings pages of all four areas.

const OPTIONS: [ThemeChoice, string, React.ElementType][] = [
  ['light', 'Light', Sun],
  ['dark', 'Dark', Moon],
  ['system', 'System', Monitor],
];

/**
 * menu: a small "Look" row for account menus (onDark for navy menus);
 * page: a labelled setting for account settings pages;
 * footer: three icon buttons for site footers (dark backgrounds).
 */
export const ThemeChooser: React.FC<{ variant?: 'menu' | 'page' | 'footer'; onDark?: boolean; className?: string }> = ({ variant = 'menu', onDark = false, className = '' }) => {
  const [t, setT] = useState<ThemeChoice>(getTheme);
  useEffect(() => {
    const on = (e: Event) => setT((e as CustomEvent<ThemeChoice>).detail);
    window.addEventListener('estemsol-theme', on);
    return () => window.removeEventListener('estemsol-theme', on);
  }, []);
  const choose = (e: React.MouseEvent, v: ThemeChoice) => {
    e.stopPropagation();
    setTheme(v);
    setT(v);
  };
  if (variant === 'footer')
    return (
      <span role="radiogroup" aria-label="Look: light, dark or system" className={`inline-flex border border-white/15 ${className}`}>
        {OPTIONS.map(([v, l, Icon]) => (
          <button key={v} type="button" role="radio" aria-checked={t === v} aria-label={l} title={l} onClick={(e) => choose(e, v)} className={`p-1.5 ${t === v ? 'bg-white/15 text-white' : 'text-white/60 hover:text-white'}`}>
            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        ))}
      </span>
    );
  const page = variant === 'page';
  return (
    <div className={className}>
      {page ? (
        <p className="text-[14px] text-[#52627A] mb-3">Light, dark, or the same as your device. Applies to estemsol, estemsol edu, estemart and EstemGIS on this device.</p>
      ) : (
        <p className={`px-3 pt-1 pb-1 text-[11.5px] font-semibold ${onDark ? 'text-slate-300' : 'text-slate-500'}`}>Look</p>
      )}
      <div role="radiogroup" aria-label="Look: light, dark or system" className={`grid grid-cols-3 gap-1 ${page ? 'max-w-sm' : 'px-2 pb-1.5'}`}>
        {OPTIONS.map(([v, l, Icon]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={t === v}
            onClick={(e) => choose(e, v)}
            className={`flex items-center justify-center gap-1.5 border px-2 ${page ? 'py-2 text-[13.5px]' : 'py-1.5 text-[12.5px]'} font-semibold ${
              t === v ? 'bg-[#0690CF] border-[#0690CF] text-white' : onDark ? 'border-white/20 text-slate-200 hover:border-white/50' : 'bg-white border-slate-200 text-slate-700 hover:border-[#0690CF]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" aria-hidden="true" /> {l}
          </button>
        ))}
      </div>
    </div>
  );
};
