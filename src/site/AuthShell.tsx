import React, { useEffect } from 'react';
import { ArrowLeft, Award, BookOpenCheck, Briefcase, Database, FolderKanban, GraduationCap, Map as MapIcon, MessagesSquare, ShieldCheck, Store, Users, Video, Wallet } from 'lucide-react';
import { DivisionLogo } from './DivisionLogo';
import { CertificateSample } from './CertificateSample';

// =====================================================================
// The sign-in and create-account screen for every division: a page of
// its own, outside the website (no menus or footer), like the admin
// console's sign-in. A brand panel on the left in the division's look,
// the form on the right.
// =====================================================================

export type AuthSide = 'main' | 'edu' | 'market' | 'gis';
const DIV = { main: 'web', edu: 'edu', market: 'market', gis: 'gis' } as const;

const COPY: Record<AuthSide, { kicker: string; title: string; items: [React.ElementType, string][]; home: string; homeLabel: string }> = {
  main: {
    kicker: 'One estemsol account',
    title: 'Learn, hire, map and follow your projects, with one account.',
    items: [
      [GraduationCap, 'Courses, assignments and certificates on estemsol edu'],
      [Store, 'Hire reviewed freelancers or sell your skills on estemart'],
      [MapIcon, 'Saved maps and project maps on EstemGIS'],
      [Briefcase, 'Quotes, invoices and updates on your projects'],
    ],
    home: './',
    homeLabel: 'Back to estemsol',
  },
  edu: {
    kicker: 'estemsol edu',
    title: 'Learn practical skills, and finish with a certificate.',
    items: [
      [Video, 'Video lessons, notes and quizzes, one step at a time'],
      [MessagesSquare, 'Feedback from your instructor and live classes'],
      [Award, 'A certificate anyone can check by its QR code'],
      [BookOpenCheck, 'Teach with us once you are approved as an instructor'],
    ],
    home: 'training.html',
    homeLabel: 'Back to estemsol edu',
  },
  market: {
    kicker: 'estemart',
    title: 'Hire reviewed freelancers, or sell your skills safely.',
    items: [
      [Users, 'Every freelancer is reviewed before they appear'],
      [Wallet, 'Payment is held by estemsol until you approve the work'],
      [Briefcase, 'Post jobs, get quotes and agree a price first'],
      [Store, 'A reviewed profile and portfolio for freelancers'],
    ],
    home: 'freelancers.html',
    homeLabel: 'Back to estemart',
  },
  gis: {
    kicker: 'EstemGIS',
    title: 'Maps and data for Malawi, saved to your account.',
    items: [
      [MapIcon, 'Save explorer views with their layers and open them anywhere'],
      [Database, 'Your own layers: facilities, sites, boreholes'],
      [FolderKanban, 'Project maps your team updates from the field'],
      [Briefcase, 'Follow the GIS project requests you have sent'],
    ],
    home: '/estemgis/',
    homeLabel: 'Back to EstemGIS',
  },
};

const SHORT = { edu: 'Courses and certificates', market: 'Hire or sell skills', gis: 'Maps and data' } as const;

export const AuthShell: React.FC<{ side: AuthSide; title: string; children: React.ReactNode }> = ({ side, title, children }) => {
  const c = COPY[side];
  useEffect(() => {
    document.documentElement.dataset.division = DIV[side];
    const site = side === 'main' ? 'estemsol' : side === 'edu' ? 'estemsol edu' : side === 'market' ? 'estemart' : 'EstemGIS';
    document.title = `${title} | ${site}`;
  }, [side, title]);

  return (
    <div className="min-h-[100dvh] grid lg:grid-cols-2 bg-white">
      {/* brand panel */}
      <section aria-label={c.kicker} className="relative hidden lg:flex flex-col justify-between gap-10 overflow-hidden bg-[#071C41] text-white p-12 xl:p-14">
        <div aria-hidden="true" className="absolute -right-32 -top-32 w-[30rem] h-[30rem] rounded-full border border-white/10" />
        <div aria-hidden="true" className="absolute -right-12 -top-12 w-[20rem] h-[20rem] rounded-full border border-white/10" />
        <div aria-hidden="true" className="absolute -left-40 bottom-[-10rem] w-[28rem] h-[28rem] rounded-full bg-accent/25 blur-3xl" />
        <a href={c.home} className="relative self-start" aria-label={c.homeLabel}>
          <DivisionLogo division={DIV[side]} on="dark" className="h-9 w-auto" />
        </a>
        <div className="relative max-w-md">
          <p className="text-[13px] font-semibold text-accent-bright">{c.kicker}</p>
          <h2 className="mt-2 font-display font-bold text-[32px] xl:text-[34px] leading-[1.15]">{c.title}</h2>
          <ul className="mt-8 space-y-3.5 text-[15px] text-slate-200">
            {c.items.map(([Icon, t]) => (
              <li key={t} className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                  <Icon className="w-[18px] h-[18px] text-accent-bright" aria-hidden="true" />
                </span>
                {t}
              </li>
            ))}
          </ul>
          {side === 'edu' && (
            <div className="mt-8 max-w-[340px] -rotate-2 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.6)]">
              <CertificateSample compact />
            </div>
          )}
        </div>
        <p className="relative flex items-center gap-2 text-[13px] text-slate-400">
          <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" /> Your connection is encrypted and your password is stored only as a secure hash.
        </p>
      </section>

      {/* form */}
      <main className="flex flex-col justify-center px-5 py-10 sm:px-12 bg-slate-50 lg:bg-white">
        <div className="w-full max-w-md mx-auto">
          <a href={c.home} className="lg:hidden inline-block mb-8" aria-label={c.homeLabel}>
            <DivisionLogo division={DIV[side]} on="light" className="h-8 w-auto" />
          </a>
          {children}
          <nav aria-label="One account for every estemsol division" className="mt-8">
            <p className="text-[12.5px] font-semibold text-slate-500">One account works on all three</p>
            <ul className="mt-2 grid grid-cols-3 gap-2">
              {(['edu', 'market', 'gis'] as const).map((k) => {
                const here = side === k;
                return (
                  <li key={k}>
                    <a
                      href={`account.html?side=${k}`}
                      data-division={k}
                      aria-current={here ? 'page' : undefined}
                      className={`h-full flex flex-col items-center justify-center gap-1.5 px-2 py-3 border bg-white text-center transition-colors ${here ? 'border-accent ring-2 ring-accent/20' : 'border-slate-200 hover:border-accent'}`}
                    >
                      <DivisionLogo division={k} on="auto" className="h-5 w-auto max-w-full" />
                      <span className="text-[11px] leading-tight text-slate-500">{SHORT[k]}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="mt-8 space-y-3 text-[14px]">
            <a href={c.home} className="inline-flex items-center gap-2 font-medium text-slate-600 hover:text-[#071C41]">
              <ArrowLeft className="w-4 h-4" aria-hidden="true" /> {c.homeLabel}
            </a>
            <p className="text-[13px] text-slate-500">estemsol staff? <a className="font-semibold text-slate-600 hover:text-accent-ink hover:underline" href="admin.html">Admin sign-in</a></p>
          </div>
        </div>
      </main>
    </div>
  );
};
