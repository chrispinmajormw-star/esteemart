import React, { useState } from 'react';
import { Star } from 'lucide-react';

// =====================================================================
// Star ratings: a read-only row (with partial stars) and a 1–5 picker
// =====================================================================

const GOLD = '#F2A900';

/** ★★★★☆ 4.5 (12). Shows "New" when nothing is rated yet (or nothing at all with hideEmpty). */
export const Stars: React.FC<{ value: number; count?: number; size?: number; showNumber?: boolean; hideEmpty?: boolean; className?: string }> = ({
  value,
  count,
  size = 14,
  showNumber = true,
  hideEmpty = false,
  className = '',
}) => {
  if (count === 0) {
    return hideEmpty ? null : <span className={`text-[12.5px] font-semibold text-slate-400 ${className}`}>New, not rated yet</span>;
  }
  const label = `Rated ${value.toFixed(1)} out of 5${count ? ` by ${count} ${count === 1 ? 'person' : 'people'}` : ''}`;
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`} title={label}>
      <span className="sr-only">{label}</span>
      <span className="inline-flex" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => {
          const fill = Math.max(0, Math.min(1, value - i));
          return (
            <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
              <Star className="absolute inset-0 text-slate-300" style={{ width: size, height: size }} />
              {fill > 0 && (
                <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                  <Star style={{ width: size, height: size, color: GOLD, fill: GOLD }} />
                </span>
              )}
            </span>
          );
        })}
      </span>
      {showNumber && (
        <span className="text-[13px] font-semibold text-[#071C41]" aria-hidden="true">
          {value.toFixed(1)}
          {count !== undefined && <span className="font-normal text-slate-500"> ({count})</span>}
        </span>
      )}
    </span>
  );
};

const WORDS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

/** 1–5 picker, keyboard friendly (radio group) */
export const StarPicker: React.FC<{ value: number; onChange: (n: number) => void; size?: number; name: string }> = ({ value, onChange, size = 30, name }) => {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className="flex items-center gap-3">
      <div role="radiogroup" aria-label="Your rating" className="inline-flex" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="cursor-pointer p-0.5" onMouseEnter={() => setHover(n)}>
            <input type="radio" name={name} value={n} checked={value === n} onChange={() => onChange(n)} className="sr-only peer" aria-label={`${n} star${n === 1 ? '' : 's'}, ${WORDS[n]}`} />
            <Star
              className="transition-transform peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-[#0690CF] rounded"
              style={{ width: size, height: size, color: n <= shown ? GOLD : '#CBD5E1', fill: n <= shown ? GOLD : 'transparent' }}
            />
          </label>
        ))}
      </div>
      <span className="text-[14px] font-semibold text-[#071C41] min-w-[5.5rem]">{WORDS[shown]}</span>
    </div>
  );
};
