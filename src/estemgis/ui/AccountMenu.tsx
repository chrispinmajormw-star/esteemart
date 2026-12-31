import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, CircleUserRound, LogOut, Map as MapIcon, Settings, User } from 'lucide-react';
import type { AccountInfo } from '../../site/useAccount';
import { signOut } from '../../lib/auth';
import { hasRole, teaches } from '../../lib/roles';
import { ThemeChooser } from '../../site/ThemeChooser';

// =====================================================================
// The signed-in person's name in EstemGIS headers. Clicking it opens
// their account: maps and requests, account settings, other areas.
// =====================================================================

export const AccountMenu: React.FC<{ account: AccountInfo; dark?: boolean; next?: string }> = ({ account, dark, next = '/estemgis/account/' }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  if (!account.signedIn)
    return (
      <a href={`/account.html?side=gis&next=${encodeURIComponent(next)}`} className={`inline-flex items-center gap-1.5 px-2 py-2 text-[14px] font-semibold ${dark ? 'text-white hover:bg-white/10' : 'text-[#33415C] hover:text-[#071C41]'}`}>
        {dark ? <User className="w-4.5 h-4.5" /> : <CircleUserRound className="w-5 h-5 text-accent-ink" />}
        <span className={dark ? 'hidden lg:inline' : ''}>Sign in</span>
      </a>
    );

  const name = account.name || account.email || 'My account';
  const item = 'flex items-center gap-2.5 px-3 py-2 text-[14px] text-[#1F2E4A] hover:bg-[#F2F6FB]';
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`inline-flex items-center gap-1.5 px-2 py-2 text-[14px] font-semibold max-w-[240px] ${dark ? 'text-white hover:bg-white/10' : 'text-[#071C41] hover:bg-[#F2F6FB]'}`}
      >
        {dark ? <User className="w-4.5 h-4.5 shrink-0" /> : <CircleUserRound className="w-5 h-5 text-accent-ink shrink-0" />}
        <span className={`truncate ${dark ? 'hidden lg:inline' : ''}`}>{name}</span>
        <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full mt-1 w-72 bg-white border border-[#D6E4F3] shadow-[0_24px_60px_-24px_rgba(7,28,65,0.45)] z-50 text-left">
          <div className="px-4 py-3 bg-[#071C41] text-white">
            <p className="font-semibold text-[15px] truncate">{account.name || 'Your account'}</p>
            {account.email && <p className="text-[12.5px] text-[#9FB6D6] truncate">{account.email}</p>}
          </div>
          <div className="p-1.5">
            <a role="menuitem" href="/estemgis/account/" className={item}><MapIcon className="w-4 h-4 text-accent-ink" /> My maps and requests</a>
            <a role="menuitem" href="/estemgis/account/#settings" className={item}><Settings className="w-4 h-4 text-accent-ink" /> Account settings</a>
            <div className="my-1.5 border-t border-[#E3EBF5]" />
            <p className="px-3 pt-1 pb-0.5 text-[11.5px] font-semibold text-[#5A6B85]">Your other areas</p>
            <a role="menuitem" href={account.role === 'instructor' || (teaches(account.roles) && !hasRole(account.roles, 'edu', 'student')) ? '/teach.html' : '/learn.html'} className={item}>estemsol edu</a>
            <a role="menuitem" href="/market.html" className={item}>estemart</a>
            <a role="menuitem" href="/" className={item}>estemsol</a>
            <div className="my-1.5 border-t border-[#E3EBF5]" />
            <ThemeChooser />
            <div className="my-1.5 border-t border-[#E3EBF5]" />
            <button role="menuitem" type="button" onClick={() => signOut('/estemgis/')} className={`${item} w-full text-[#B42318] hover:bg-[#FDECEA]`}>
              <LogOut className="w-4 h-4" /> Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
