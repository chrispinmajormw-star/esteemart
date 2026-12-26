import React, { useState } from 'react';
import { AlertTriangle, Eye, EyeOff } from 'lucide-react';

// =====================================================================
// Shared sign-in fields: password with show/hide and a Caps Lock
// warning, an optional strength meter, and an email field that spots
// common typing mistakes in the domain (gmial.com → gmail.com).
// Used by account.html and the admin sign-in.
// =====================================================================

const DOMAINS = ['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'icloud.com', 'live.com', 'ymail.com', 'protonmail.com'];

/** edit distance, small strings only */
function distance(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/** "chris@gmial.com" → "chris@gmail.com"; null when it looks fine */
export function emailSuggestion(email: string): string | null {
  const m = email.trim().toLowerCase().match(/^([^@\s]+)@([^@\s]+\.[a-z]{2,})$/);
  if (!m) return null;
  const [, user, domain] = m;
  if (DOMAINS.includes(domain)) return null;
  let best: string | null = null;
  let bestD = 3;
  for (const d of DOMAINS) {
    const k = distance(domain, d);
    if (k < bestD) {
      best = d;
      bestD = k;
    }
  }
  return best && bestD <= 2 ? `${user}@${best}` : null;
}

export const EmailField: React.FC<{
  id: string;
  value: string;
  onChange: (v: string) => void;
  className: string;
  placeholder?: string;
  autoFocus?: boolean;
  describedBy?: string;
}> = ({ id, value, onChange, className, placeholder = 'you@example.com', autoFocus, describedBy }) => {
  const [touched, setTouched] = useState(false);
  const tip = touched ? emailSuggestion(value) : null;
  return (
    <>
      <input
        id={id}
        type="email"
        required
        autoComplete="email"
        inputMode="email"
        autoCapitalize="none"
        spellCheck={false}
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => setTouched(true)}
        className={className}
        placeholder={placeholder}
        aria-describedby={[describedBy, tip ? `${id}-tip` : ''].filter(Boolean).join(' ') || undefined}
      />
      {tip && (
        <p id={`${id}-tip`} className="mt-1.5 text-[13px] text-slate-600">
          Did you mean{' '}
          <button type="button" onClick={() => onChange(tip)} className="font-semibold text-[#0577AD] underline underline-offset-2 cursor-pointer">
            {tip}
          </button>
          ?
        </p>
      )}
    </>
  );
};

export function passwordStrength(p: string): { score: 0 | 1 | 2 | 3 | 4; label: string } {
  if (!p) return { score: 0, label: '' };
  let s = 0;
  if (p.length >= 8) s++;
  if (p.length >= 12) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  else if (/\d/.test(p) || /[^A-Za-z0-9]/.test(p)) s += 0.5;
  if (p.length < 8) s = Math.min(s, 1);
  if (/^(.)\1+$/.test(p) || /^(password|12345678|qwerty)/i.test(p)) s = 1;
  const score = Math.max(1, Math.min(4, Math.floor(s))) as 1 | 2 | 3 | 4;
  return { score, label: ['', 'Too weak', 'Fair', 'Good', 'Strong'][score] };
}

export const PasswordField: React.FC<{
  id: string;
  value: string;
  onChange: (v: string) => void;
  className: string;
  autoComplete: 'current-password' | 'new-password';
  minLength?: number;
  placeholder?: string;
  showStrength?: boolean;
  autoFocus?: boolean;
  /** dark backgrounds use lighter helper text */
  tone?: 'light' | 'dark';
}> = ({ id, value, onChange, className, autoComplete, minLength, placeholder, showStrength, autoFocus, tone = 'light' }) => {
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const strength = passwordStrength(value);
  const bars = ['bg-rose-500', 'bg-amber-500', 'bg-sky-500', 'bg-emerald-500'];
  const checkCaps = (e: React.KeyboardEvent<HTMLInputElement>) => setCaps(e.getModifierState?.('CapsLock') ?? false);
  const helpers = [caps ? `${id}-caps` : '', showStrength && value ? `${id}-strength` : ''].filter(Boolean).join(' ');
  return (
    <>
      <div className="relative">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          required
          minLength={minLength}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={checkCaps}
          onKeyUp={checkCaps}
          onBlur={() => setCaps(false)}
          className={`${className} pr-12`}
          placeholder={placeholder}
          aria-describedby={helpers || undefined}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-lg text-slate-500 hover:text-[#071C41] hover:bg-slate-100 cursor-pointer"
          aria-label={show ? 'Hide password' : 'Show password'}
          aria-pressed={show}
          aria-controls={id}
        >
          {show ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
        </button>
      </div>
      {caps && (
        <p id={`${id}-caps`} className="mt-1.5 flex items-center gap-1.5 text-[13px] text-amber-700" role="status">
          <AlertTriangle className="w-3.5 h-3.5" /> Caps Lock is on
        </p>
      )}
      {showStrength && value && (
        <div id={`${id}-strength`} className="mt-2" aria-live="polite">
          <div className="flex gap-1" aria-hidden="true">
            {[1, 2, 3, 4].map((i) => (
              <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= strength.score ? bars[strength.score - 1] : tone === 'dark' ? 'bg-white/15' : 'bg-slate-200'}`} />
            ))}
          </div>
          <p className={`mt-1 text-[12.5px] ${tone === 'dark' ? 'text-slate-300' : 'text-slate-600'}`}>
            Password strength: <b>{strength.label}</b>
            {strength.score < 3 && ' · use 12+ characters, mixing words, numbers and symbols'}
          </p>
        </div>
      )}
    </>
  );
};
