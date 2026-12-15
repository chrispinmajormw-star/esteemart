import React from 'react';
import { PROJECT_CATEGORIES } from '../lib/content';
import { graphicsServiceFor } from '../data/graphicsServices';
import type { FieldDef, Row } from './CollectionEditor';

const common = {
  title: { key: 'title', label: 'Project title', type: 'text', required: true } as FieldDef,
  client: { key: 'client', label: 'Client name', type: 'text' } as FieldDef,
  category: {
    key: 'category',
    label: 'Category',
    type: 'select',
    options: PROJECT_CATEGORIES,
    hint: 'The form below changes to fit the kind of work you choose.',
  } as FieldDef,
  year: { key: 'year', label: 'Year', type: 'text' } as FieldDef,
  featured: { key: 'featured', label: 'Featured', type: 'bool', hint: 'Show at the top of the website' } as FieldDef,
  published: { key: 'published', label: 'Visible', type: 'bool', hint: 'Show on the website' } as FieldDef,
};

/** The full form used for websites, apps, GIS, systems, dashboards and training */
const fullForm: FieldDef[] = [
  { key: 'image_url', label: 'Main picture', type: 'image' },
  { key: 'gallery', label: 'More pictures (optional)', type: 'gallery' },
  {
    key: 'link_url',
    label: 'External project link (optional)',
    type: 'url',
    wide: true,
    hint: 'e.g. https://clientsite.com — visitors can click to open the live work outside this site',
  },
  { key: 'tagline', label: 'Short line (shown on the card)', type: 'text', wide: true },
  { key: 'description', label: 'Full description', type: 'textarea' },
  { key: 'deliverables', label: 'What was delivered', type: 'lines' },
  { key: 'palette', label: 'Brand colours (optional)', type: 'colors' },
  { key: 'metric_value', label: 'Result number (optional)', type: 'text', hint: 'e.g. +40%' },
  { key: 'metric_label', label: 'Result label (optional)', type: 'text', hint: 'e.g. More users' },
];

/** Fields for the "Add new / Edit portfolio" form, based on the chosen category */
export function portfolioFields(row: Row): FieldDef[] {
  const head = [common.title, common.client, common.category, common.year];
  const tail = [common.featured, common.published];
  const svc = graphicsServiceFor(String(row.category ?? ''));
  if (!svc) return [...head, ...fullForm, ...tail];

  const f = svc.form;
  const out: FieldDef[] = [];
  // Video link first for videos (it's the main thing)
  if (f.linkLabel && f.linkRequired) {
    out.push({ key: 'link_url', label: f.linkLabel, type: 'url', wide: true, required: true, hint: f.linkHint });
  }
  out.push({ key: 'image_url', label: f.imageLabel, type: 'image', required: f.imageRequired });
  if (f.galleryLabel) out.push({ key: 'gallery', label: f.galleryLabel, type: 'gallery' });
  for (const d of f.details) out.push({ key: `details.${d.key}`, label: d.label, type: 'text', hint: d.hint });
  out.push({ key: 'tagline', label: f.taglineLabel, type: 'text', wide: true });
  out.push({ key: 'description', label: f.descriptionLabel, type: 'textarea' });
  if (f.deliverablesLabel) out.push({ key: 'deliverables', label: f.deliverablesLabel, type: 'lines', hint: f.deliverablesHint });
  if (f.paletteLabel) out.push({ key: 'palette', label: f.paletteLabel, type: 'colors' });
  if (f.linkLabel && !f.linkRequired) {
    out.push({ key: 'link_url', label: f.linkLabel, type: 'url', wide: true, hint: f.linkHint });
  }
  if (f.metric) {
    out.push({ key: 'metric_value', label: f.metric.valueLabel, type: 'text', hint: f.metric.valueHint });
    out.push({ key: 'metric_label', label: f.metric.labelLabel, type: 'text', hint: f.metric.labelHint });
  }
  return [...head, ...out, ...tail];
}

/** Small note at the top of the form */
export function portfolioFormNote(row: Row): React.ReactNode {
  const svc = graphicsServiceFor(String(row.category ?? ''));
  if (!svc) return null;
  const Icon = svc.icon;
  return (
    <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-sky-50 border border-sky-100 px-3.5 py-2.5 text-xs text-slate-600">
      <Icon className="w-4 h-4 text-[#0690CF] shrink-0 mt-0.5" />
      <span>
        This form is set up for <b>{svc.label}</b>. It shows on the Services page under Graphics &amp; Brand Design →{' '}
        {svc.label}.
      </span>
    </div>
  );
}
