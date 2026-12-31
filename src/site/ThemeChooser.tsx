import React, { useEffect, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { getTheme, setTheme, type ThemeChoice } from '../lib/theme';

// The "Look" setting: Light, Dark or System (follows the device). It is
// only on the Account settings page (estemsol, edu, estemart and EstemGIS).

const OPTIONS: [ThemeChoice, string, React.ElementType][] = [
  ['light', 'Light', Sun],
  ['dark', 'Dark', Moon],
  ['system', 'System', Monitor],
];

/** the Look setting on the Account settings page (the only place it appears) */
export const ThemeChooser: React.FC<{ variant?: 'page'; className?: string }> = ({ className = '' }) => {
  const [t, setT] = useState<ThemeChoice>(getTheme);
  useEffect(() => {
    const on = (e: Event) => setT((e as CustomEvent<ThemeChoice>).detail);
    window.addEventListener('estemsol-theme', on);
    return () => window.removeEventListener('estemsol-theme', on);
  }, []);
  return (
    <div className={className}>
      <p className="text-[14px] text-[#52627A] mb-3">Light, dark, or the same as your device. Applies to estemsol, estemsol edu, estemart and EstemGIS on this device.</p>
      <div role="radiogroup" aria-label="Look: light, dark or system" className="grid grid-cols-3 gap-1 max-w-sm">
        {OPTIONS.map(([v, l, Icon]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={t === v}
            onClick={() => {
              setTheme(v);
              setT(v);
            }}
            className={`flex items-center justify-center gap-1.5 border px-2 py-2 text-[13.5px] font-semibold ${t === v ? 'bg-accent border-accent text-on-accent' : 'bg-white border-slate-200 text-slate-700 hover:border-accent'}`}
          >
            <Icon className="w-3.5 h-3.5" aria-hidden="true" /> {l}
          </button>
        ))}
      </div>
    </div>
  );
};
