import type { FeatureLike } from 'ol/Feature';
import { Circle as CircleStyle, Fill, Stroke, Style, Text } from 'ol/style';

// =====================================================================
// Project implementation maps (My data layers of kind "project").
// Each site carries a status, progress, dates, beneficiaries and the
// latest update. Shared by Explorer and the project page.
// =====================================================================

export type ProjectStatus = 'Planned' | 'In progress' | 'Completed' | 'On hold' | 'Cancelled';
export const STATUSES: { value: ProjectStatus; color: string }[] = [
  { value: 'Planned', color: '#64748B' },
  { value: 'In progress', color: '#D97706' },
  { value: 'Completed', color: '#15803D' },
  { value: 'On hold', color: '#7C3AED' },
  { value: 'Cancelled', color: '#B91C1C' },
];
export const NO_STATUS = '#94A3B8';
export const statusColor = (s: unknown) => STATUSES.find((x) => x.value === s)?.color || NO_STATUS;

/** project details kept on the layer (gis_datasets.project) */
export interface ProjectInfo {
  programme?: string;
  sector?: string;
  donor?: string;
  implementer?: string;
  start?: string;
  end?: string;
  website?: string;
  contact?: string;
  target_sites?: string;
  target_beneficiaries?: string;
}
export const PROJECT_INFO: { key: keyof ProjectInfo; label: string; type: 'text' | 'date' | 'url' | 'number'; hint?: string }[] = [
  { key: 'programme', label: 'Programme or project name', type: 'text', hint: 'e.g. Rural Water Access 2026–2028' },
  { key: 'sector', label: 'Sector', type: 'text', hint: 'e.g. Water and sanitation' },
  { key: 'implementer', label: 'Implementing organisation', type: 'text' },
  { key: 'donor', label: 'Funded by', type: 'text', hint: 'Donors or government programme' },
  { key: 'start', label: 'Starts', type: 'date' },
  { key: 'end', label: 'Ends', type: 'date' },
  { key: 'target_sites', label: 'Target number of sites', type: 'number' },
  { key: 'target_beneficiaries', label: 'Target beneficiaries', type: 'number' },
  { key: 'website', label: 'Website', type: 'url' },
  { key: 'contact', label: 'Public contact (shown on the project page)', type: 'text', hint: 'An office email or phone, not a personal one' },
];

/** fields every site of a project map has; they come first and cannot be removed */
export const PROJECT_FIELDS = [
  { key: 'status', label: 'Status', type: 'choice' as const, options: STATUSES.map((s) => s.value) },
  { key: 'progress', label: 'Progress (%)', type: 'number' as const },
  { key: 'start_date', label: 'Start date', type: 'date' as const },
  { key: 'end_date', label: 'End date', type: 'date' as const },
  { key: 'district', label: 'District', type: 'text' as const },
  { key: 'beneficiaries', label: 'Beneficiaries', type: 'number' as const },
  { key: 'partner', label: 'Partner or contractor', type: 'text' as const },
  { key: 'update_note', label: 'Latest update', type: 'text' as const },
];
export const PROJECT_KEYS = new Set(PROJECT_FIELDS.map((f) => f.key));

export const pct = (v: unknown) => {
  const n = Number(v);
  return v === '' || v === undefined || v === null || !Number.isFinite(n) ? null : Math.max(0, Math.min(100, Math.round(n)));
};

/** totals for a set of sites (props objects) */
export function projectStats(sites: Record<string, unknown>[]) {
  const by = Object.fromEntries(STATUSES.map((s) => [s.value, 0])) as Record<ProjectStatus, number>;
  let none = 0;
  let beneficiaries = 0;
  const progress: number[] = [];
  for (const p of sites) {
    const s = p.status as ProjectStatus;
    if (s in by) by[s]++;
    else none++;
    const b = Number(p.beneficiaries);
    if (Number.isFinite(b) && b > 0) beneficiaries += b;
    const g = pct(p.progress);
    if (g !== null) progress.push(g);
    else if (s === 'Completed') progress.push(100);
  }
  return {
    sites: sites.length,
    by,
    none,
    beneficiaries,
    avgProgress: progress.length ? Math.round(progress.reduce((a, b) => a + b, 0) / progress.length) : null,
  };
}

export const statusLegend = (shape: 'point' | 'line' | 'fill') => [
  ...STATUSES.map((s) => ({ color: s.color, label: s.value, shape })),
  { color: NO_STATUS, label: 'No status yet', shape },
];

/** map style: colour by status, name as a label, a ring for progress on points */
export function projectStyle(opts: { labels?: boolean; dim?: (f: FeatureLike) => boolean } = {}) {
  const cache = new Map<string, Style>();
  return (feature: FeatureLike) => {
    const type = feature.getGeometry()?.getType() || '';
    const pointLike = type === 'Point' || type === 'MultiPoint';
    const lineLike = type === 'LineString' || type === 'MultiLineString';
    const dim = opts.dim?.(feature) || false;
    const c = statusColor(feature.get('status'));
    const key = `${c}|${type}|${dim}`;
    let st = cache.get(key);
    if (!st) {
      const a = dim ? '40' : '';
      st = new Style({
        stroke: new Stroke({ color: `${c}${dim ? '55' : ''}`, width: pointLike ? 1 : lineLike ? 3.5 : 2.5 }),
        fill: new Fill({ color: `${c}${dim ? '14' : '38'}` }),
        image: new CircleStyle({ radius: dim ? 5 : 7, fill: new Fill({ color: `${c}${a}` }), stroke: new Stroke({ color: dim ? 'rgba(255,255,255,0.5)' : '#FFFFFF', width: 2 }) }),
      });
      cache.set(key, st);
    }
    const name = opts.labels === false || dim ? '' : String(feature.get('name') || '');
    if (!name) return st;
    return [
      st,
      new Style({
        text: new Text({
          text: name,
          font: '600 12px "IBM Plex Sans", sans-serif',
          fill: new Fill({ color: '#0B1220' }),
          stroke: new Stroke({ color: 'rgba(255,255,255,0.95)', width: 3 }),
          offsetY: pointLike ? -15 : 0,
          overflow: false,
        }),
      }),
    ];
  };
}

export const projectPageUrl = (id: string, embed = false) => `${location.origin}/estemgis/project/?id=${id}${embed ? '&embed=1' : ''}`;
export const joinUrl = (token: string) => `${location.origin}/estemgis/explore/?join=${token}`;
export const embedCode = (id: string, name: string) =>
  `<iframe src="${projectPageUrl(id, true)}" title="${name.replace(/"/g, '&quot;')} – project map" width="100%" height="560" style="border:0" loading="lazy" allowfullscreen></iframe>`;
