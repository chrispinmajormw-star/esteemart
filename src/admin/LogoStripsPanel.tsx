import React from 'react';
import { ExternalLink, Ruler } from 'lucide-react';
import { CollectionEditor } from './CollectionEditor';

const SizeGuide: React.FC = () => (
  <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-5 text-sm text-slate-700">
    <p className="font-semibold flex items-center gap-2 text-[#071C41]">
      <Ruler className="w-4 h-4 text-[#0690CF]" /> Logo size guide (keeps every logo the same size)
    </p>
    <ul className="mt-2 space-y-1 list-disc pl-5">
      <li>
        <b>Canvas: 400 × 160 px</b> (wide, 5 : 2). Every logo is shown in the same 160 × 64 box, so this shape fills it
        perfectly.
      </li>
      <li>
        <b>Transparent background PNG</b> (or SVG). Avoid white boxes around the logo.
      </li>
      <li>
        <b>Centre the logo</b> and leave about <b>20 px of empty space</b> on every side. Trim any extra empty space
        first so all logos look equally big.
      </li>
      <li>
        <b>Square app icons:</b> place the icon (about 120 × 120 px) in the centre of the 400 × 160 canvas, or add the
        app name to the right of the icon.
      </li>
      <li>
        Keep each file <b>under 200 KB</b>. Client logos show in grey and turn to full colour when someone points at
        them.
      </li>
    </ul>
  </div>
);

export const LogoStripsPanel: React.FC = () => (
  <div className="space-y-10">
    <SizeGuide />

    <CollectionEditor
      table="app_logos"
      title="Our Apps & Platforms"
      description="Shown under the top banner on the Home page, scrolling left to right. Visitors click a logo to open the app."
      imageFolder="logos"
      blank={{ name: '', logo_url: '', link_url: '', tagline: '', published: true }}
      fields={[
        { key: 'name', label: 'App name', type: 'text', required: true, hint: 'e.g. SafeCom' },
        { key: 'link_url', label: 'Link (opens when clicked)', type: 'url', required: true, hint: 'e.g. https://safecom.web.app' },
        { key: 'logo_url', label: 'Logo (400 × 160 px, transparent PNG)', type: 'image', required: true },
        { key: 'tagline', label: 'Short description (optional)', type: 'text', wide: true, hint: 'Shown when someone points at the logo, e.g. Community safety GIS platform' },
        { key: 'published', label: 'Visible', type: 'bool', hint: 'Show on the website' },
      ]}
      rowTitle={(r) => r.name}
      rowSubtitle={(r) => r.link_url}
      rowImage={(r) => r.logo_url}
      rowActions={(r) =>
        r.link_url ? (
          <a
            href={r.link_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-50 text-[#0690CF] text-xs font-semibold hover:bg-sky-100"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Open
          </a>
        ) : null
      }
    />

    <CollectionEditor
      table="client_logos"
      title="Our Clients"
      description="Shown on every page just above the footer, scrolling right to left. Logos only, no links. Until you add logos here, the client names from Site Settings are shown as text."
      imageFolder="logos"
      blank={{ name: '', logo_url: '', published: true }}
      fields={[
        { key: 'name', label: 'Client name', type: 'text', required: true, hint: 'Used for screen readers and the tooltip' },
        { key: 'logo_url', label: 'Logo (400 × 160 px, transparent PNG)', type: 'image', required: true },
        { key: 'published', label: 'Visible', type: 'bool', hint: 'Show on the website' },
      ]}
      rowTitle={(r) => r.name}
      rowImage={(r) => r.logo_url}
    />
  </div>
);
