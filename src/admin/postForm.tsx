import React from 'react';
import { supabase } from '../lib/supabase';
import { graphicsServiceFor } from '../data/graphicsServices';
import type { FieldDef, Row } from './CollectionEditor';
import { portfolioFields } from './portfolioForm';

// =====================================================================
// "Updates & Facebook" form that can also create a Portfolio project.
// The post's title, message, picture and link are written once and
// reused for the portfolio. Portfolio-only details live in row._p
// (temporary form fields, not saved to the posts table).
// =====================================================================

const SHARED_WITH_POST = new Set(['title', 'image_url', 'link_url', 'description', 'published']);
const DEFAULT_CATEGORY = 'Flyers & Posters';

export const blankPost = (): Row => ({
  title: '',
  body: '',
  image_url: '',
  link_url: '',
  published: true,
  _portfolio: true,
  _p: { category: DEFAULT_CATEGORY, year: String(new Date().getFullYear()), details: {}, gallery: [] },
});

/** Form fields for a post, plus the Portfolio section when switched on */
export function postFields(row: Row): FieldDef[] {
  const inPortfolio = Boolean(row._portfolio);
  const p: Row = row._p ?? {};
  const svc = graphicsServiceFor(String(p.category ?? ''));
  const form = svc?.form;
  const videoLinkNeeded = inPortfolio && Boolean(form?.linkRequired);
  const imageNeeded = inPortfolio && (form ? Boolean(form.imageRequired) : false);

  const fields: FieldDef[] = [
    {
      key: 'title',
      label: inPortfolio ? 'Title' : 'Title (website only, optional)',
      type: 'text',
      wide: true,
      required: inPortfolio,
      hint: inPortfolio ? 'Also used as the portfolio project title' : undefined,
    },
    {
      key: 'body',
      label: 'Message',
      type: 'textarea',
      required: true,
      hint: inPortfolio ? 'Shown in Updates and on Facebook, and used as the portfolio description' : undefined,
    },
    {
      key: 'image_url',
      label: imageNeeded ? 'Picture' : 'Picture (optional)',
      type: 'image',
      required: imageNeeded,
    },
    {
      key: 'link_url',
      label: videoLinkNeeded ? form!.linkLabel ?? 'Video link' : 'Link (optional)',
      type: 'url',
      wide: true,
      required: videoLinkNeeded,
      hint: videoLinkNeeded ? form?.linkHint : undefined,
    },
    { key: 'published', label: 'Visible', type: 'bool', hint: 'Show on the website' },
    {
      key: '_portfolio',
      label: 'Portfolio',
      type: 'bool',
      hint: 'Also add this to my Portfolio',
    },
  ];

  if (!inPortfolio) return fields;

  fields.push({
    key: '_p_section',
    label: 'Portfolio details',
    type: 'section',
    hint: 'Only what the portfolio needs. The title, message, picture and link above are reused.',
  });

  // The normal portfolio form for this category, minus what the post already has
  for (const f of portfolioFields(p)) {
    if (SHARED_WITH_POST.has(f.key)) continue;
    fields.push({ ...f, key: `_p.${f.key}`, required: f.key === 'category' ? true : f.required });
  }
  return fields;
}

/** When opening an existing post: load its linked portfolio project into the form */
export async function preparePostEdit(row: Row): Promise<Row> {
  if (!supabase || !row.project_id) {
    return {
      ...row,
      _portfolio: false,
      _p: { category: DEFAULT_CATEGORY, year: String(new Date().getFullYear()), details: {}, gallery: [] },
    };
  }
  const { data } = await supabase.from('projects').select('*').eq('id', row.project_id).maybeSingle();
  if (!data) return { ...row, _portfolio: false, _p: { category: DEFAULT_CATEGORY, details: {}, gallery: [] } };
  return {
    ...row,
    _portfolio: data.published !== false,
    _p: {
      client: data.client ?? '',
      category: data.category ?? DEFAULT_CATEGORY,
      year: data.year ?? '',
      tagline: data.tagline ?? '',
      gallery: data.gallery ?? [],
      deliverables: data.deliverables ?? [],
      palette: data.palette ?? [],
      metric_value: data.metric_value ?? '',
      metric_label: data.metric_label ?? '',
      details: data.details ?? {},
      featured: Boolean(data.featured),
    },
  };
}

const firstLine = (text: string) =>
  (text || '')
    .split('\n')
    .map((l) => l.trim())
    .find(Boolean)
    ?.slice(0, 120) ?? 'Untitled';

/**
 * After a post is saved: create or update its portfolio project.
 * Switching "Also add to Portfolio" off hides the project (it is not deleted).
 * Returns a short message for the dashboard, or '' if nothing changed.
 */
export async function syncPostToPortfolio(post: Row, draft: Row): Promise<string> {
  if (!supabase) return '';
  const p: Row = draft._p ?? {};

  if (!draft._portfolio) {
    if (post.project_id) {
      await supabase.from('projects').update({ published: false }).eq('id', post.project_id);
      return 'The portfolio project was hidden (not deleted). Switch it back on to show it again.';
    }
    return '';
  }

  const project: Row = {
    title: String(post.title || '').trim() || firstLine(post.body),
    description: post.body ?? '',
    image_url: post.image_url ?? '',
    link_url: post.link_url ?? '',
    published: post.published !== false,
    client: p.client ?? '',
    category: p.category || DEFAULT_CATEGORY,
    year: p.year ?? '',
    tagline: p.tagline ?? '',
    gallery: p.gallery ?? [],
    deliverables: p.deliverables ?? [],
    palette: p.palette ?? [],
    metric_value: p.metric_value ?? '',
    metric_label: p.metric_label ?? '',
    details: p.details ?? {},
    featured: Boolean(p.featured),
  };

  // Update the linked project if it still exists
  if (post.project_id) {
    const { data, error } = await supabase.from('projects').update(project).eq('id', post.project_id).select('id');
    if (error) throw new Error(`Portfolio: ${error.message}`);
    if (data && data.length) return 'Portfolio project updated too.';
  }

  // Otherwise create it (sort 0 = shows first) and remember the link on the post
  const { data: created, error } = await supabase
    .from('projects')
    .insert({ ...project, sort_order: 0 })
    .select('id')
    .single();
  if (error) throw new Error(`Portfolio: ${error.message}`);
  const { error: linkErr } = await supabase.from('posts').update({ project_id: created.id }).eq('id', post.id);
  if (linkErr) {
    throw new Error(
      linkErr.message.includes('project_id')
        ? 'Saved to the portfolio, but could not link it to this post. Run supabase/posts-to-portfolio.sql in Supabase, then edit and save the post again.'
        : linkErr.message
    );
  }
  return 'Added to your Portfolio too.';
}

/** Small badge in the posts list for posts that are in the portfolio */
export const PortfolioBadge: React.FC<{ projectId?: string | null }> = ({ projectId }) =>
  projectId ? (
    <a
      href={`project.html?id=${encodeURIComponent(projectId)}`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100"
    >
      In Portfolio
    </a>
  ) : null;
