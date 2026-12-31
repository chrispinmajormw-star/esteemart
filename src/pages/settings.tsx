import React, { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { AccountSettings } from '../site/AccountSettings';
import { useAccount } from '../lib/auth';

// =====================================================================
// settings.html: account settings in the look of the area you came from
// (?side=edu for estemsol edu, ?side=market for estemart). EstemGIS has
// its own page at /estemgis/account/#settings.
// =====================================================================

const params = new URLSearchParams(location.search);
const raw = params.get('side');
if (raw === 'gis') location.replace('/estemgis/account/#settings');
const side: 'main' | 'edu' | 'market' = raw === 'edu' || raw === 'market' ? raw : 'main';
const NAMES = { main: 'estemsol', edu: 'estemsol edu', market: 'estemart' };

const Settings: React.FC = () => {
  const { session, loading } = useAccount();
  useEffect(() => {
    if (!loading && !session) {
      const next = `settings.html${side === 'main' ? '' : `?side=${side}`}`;
      location.replace(`account.html${side === 'main' ? '?' : `?side=${side}&`}next=${encodeURIComponent(next)}`);
    }
  }, [loading, session]);
  return (
    <Layout page="account" side={side} title="Account settings" hideCta>
      <PageHeader compact title="Account settings" subtitle={`Your details, password and ${NAMES[side]} settings. The same account works across estemsol.`} />
      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-10">
        {loading || !session ? (
          <div className="py-16 flex justify-center" role="status">
            <Loader2 className="w-6 h-6 animate-spin text-accent-ink" />
          </div>
        ) : (
          <AccountSettings area={side} />
        )}
      </div>
    </Layout>
  );
};

mountPage(<Settings />);
