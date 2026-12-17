import React, { useEffect, useState } from 'react';
import { Building2, User } from 'lucide-react';
import { CourseCatalog } from './CourseCatalog';
import { TrainingSection } from '../TrainingSection';

type TabId = 'individual' | 'corporate';

const TABS: { id: TabId; label: string; note: string; icon: React.ElementType }[] = [
  { id: 'individual', label: 'Individual', note: 'Online courses you join on your own', icon: User },
  { id: 'corporate', label: 'Corporate', note: 'Workshops for groups of more than 10', icon: Building2 },
];

const fromHash = (): TabId => (window.location.hash === '#corporate' ? 'corporate' : 'individual');

/** Training page: Individual (default) and Corporate tabs. Links: training.html#corporate */
export const TrainingTabs: React.FC = () => {
  const [tab, setTab] = useState<TabId>(fromHash);

  useEffect(() => {
    const onHash = () => {
      if (window.location.hash === '#corporate' || window.location.hash === '#individual') setTab(fromHash());
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const choose = (id: TabId) => {
    setTab(id);
    history.replaceState(null, '', `#${id}`);
  };

  return (
    <section className="bg-white pb-16 sm:pb-24">
      {/* Tab bar, sitting on the edge of the page header */}
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <div
          role="tablist"
          aria-label="Training type"
          className="relative -mt-8 grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-white border border-[#D6E4F3] shadow-[0_18px_40px_-22px_rgba(7,28,65,0.45)] max-w-2xl"
        >
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={active}
                aria-controls={`panel-${t.id}`}
                onClick={() => choose(t.id)}
                className={`flex items-center gap-3 text-left px-4 py-3 rounded-xl transition-colors cursor-pointer ${
                  active ? 'bg-[#071C41] text-white' : 'text-[#071C41] hover:bg-[#F2F6FB]'
                }`}
              >
                <span
                  className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center ${
                    active ? 'bg-[#0690CF]' : 'bg-[#E3EEF9] text-[#0690CF]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <span className="min-w-0">
                  <span className="block font-display font-semibold text-[15.5px] leading-tight">{t.label}</span>
                  <span className={`hidden sm:block text-[12.5px] leading-snug mt-0.5 ${active ? 'text-[#B9CCE6]' : 'text-slate-500'}`}>
                    {t.note}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div
        role="tabpanel"
        id={`panel-${tab}`}
        aria-labelledby={`tab-${tab}`}
        className="max-w-6xl mx-auto px-5 sm:px-8 pt-12 sm:pt-14"
      >
        {tab === 'individual' ? <CourseCatalog /> : <TrainingSection />}
      </div>
    </section>
  );
};
