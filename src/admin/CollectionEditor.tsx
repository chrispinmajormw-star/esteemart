import React, { useCallback, useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  btnDanger,
  btnGhost,
  btnPrimary,
  ColorsInput,
  Field,
  GalleryInput,
  ImageInput,
  inputCls,
  LinesInput,
  Notice,
  Toggle,
} from './ui';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Row = Record<string, any>;

export type FieldType = 'section' | 'text' | 'textarea' | 'image' | 'gallery' | 'lines' | 'colors' | 'bool' | 'select' | 'url';

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  hint?: string;
  options?: string[];
  required?: boolean;
  wide?: boolean;
}

interface Props {
  table: string;
  title: string;
  description?: string;
  /** Fixed list, or a function so the form can change with the row (e.g. its category).
   *  Keys like "details.size" are stored inside the row's "details" object. */
  fields: FieldDef[] | ((row: Row) => FieldDef[]);
  /** Optional note shown at the top of the form */
  formNote?: (row: Row) => React.ReactNode;
  /** blank row for "Add new" */
  blank: Row;
  /** what to show as the row title in the list */
  rowTitle: (r: Row) => string;
  rowSubtitle?: (r: Row) => string;
  rowImage?: (r: Row) => string;
  imageFolder: string;
  /** newest first instead of manual sort order */
  orderByCreated?: boolean;
  /** extra buttons per row (e.g. "Post to Facebook") */
  rowActions?: (r: Row, reload: () => void) => React.ReactNode;
  /** called after a successful save, with the saved row */
  /** Runs after saving. `draft` is the full form, including temporary "_" fields that are not saved to this table. */
  afterSave?: (r: Row, isNew: boolean, draft: Row) => Promise<void> | void;
  /** Prepare a row for editing (e.g. load linked data into "_" fields) */
  prepareEdit?: (r: Row) => Promise<Row> | Row;
  /** extra content shown under the form (e.g. "also post to Facebook" checkbox) */
  formExtra?: (editing: Row, isNew: boolean) => React.ReactNode;
}

export const CollectionEditor: React.FC<Props> = ({
  table,
  title,
  description,
  fields: fieldsProp,
  formNote,
  blank,
  rowTitle,
  rowSubtitle,
  rowImage,
  imageFolder,
  orderByCreated,
  rowActions,
  afterSave,
  prepareEdit,
  formExtra,
}) => {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Row | null>(null);
  const fields: FieldDef[] = editing ? (typeof fieldsProp === 'function' ? fieldsProp(editing) : fieldsProp) : [];

  // Dotted keys reach inside objects: "details.size" → row.details.size, "_p.details.size" → row._p.details.size
  const getVal = (row: Row, key: string): any =>
    key.split('.').reduce<any>((obj, k) => (obj == null ? undefined : obj[k]), row);
  const setPath = (row: Row, path: string[], value: any): Row => {
    const [head, ...rest] = path;
    if (!head) return row;
    return { ...row, [head]: rest.length ? setPath((row[head] as Row) ?? {}, rest, value) : value };
  };
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    let q = supabase.from(table).select('*');
    q = orderByCreated
      ? q.order('created_at', { ascending: false })
      : q.order('sort_order', { ascending: true }).order('created_at', { ascending: false });
    const { data, error } = await q;
    if (error) setMsg({ kind: 'error', text: error.message });
    setRows(data ?? []);
    setLoading(false);
  }, [table, orderByCreated]);

  useEffect(() => {
    load();
  }, [load]);

  const flash = (kind: 'ok' | 'error', text: string) => {
    setMsg({ kind, text });
    if (kind === 'ok') setTimeout(() => setMsg(null), 3500);
  };

  const save = async () => {
    if (!supabase || !editing) return;
    for (const f of fields) {
      if (f.type === 'section') continue;
      const v = getVal(editing, f.key);
      if (f.required && (Array.isArray(v) ? v.length === 0 : !String(v ?? '').trim())) {
        flash('error', `Please fill in "${f.label}".`);
        return;
      }
    }
    setSaving(true);
    const isNew = !editing.id;
    const payload: Row = { ...editing };
    // "_" fields belong to the form only (e.g. the Portfolio section of a post)
    for (const k of Object.keys(payload)) if (k.startsWith('_')) delete payload[k];
    if (isNew) {
      delete payload.id;
      if (!orderByCreated) {
        payload.sort_order = rows.length ? Math.max(...rows.map((r) => r.sort_order ?? 0)) + 1 : 1;
      }
    }
    let { data, error } = isNew
      ? await supabase.from(table).insert(payload).select().single()
      : await supabase.from(table).update(payload).eq('id', editing.id).select().single();
    if (error && error.message.includes('link_url')) {
      if (!String(payload.link_url ?? '').trim()) {
        delete payload.link_url;
        ({ data, error } = isNew
          ? await supabase.from(table).insert(payload).select().single()
          : await supabase.from(table).update(payload).eq('id', editing.id).select().single());
      } else {
        setSaving(false);
        flash('error', 'To save external project links, run "alter table public.projects add column if not exists link_url text default \'\';" in Supabase SQL Editor.');
        return;
      }
    }
    if (error) {
      setSaving(false);
      flash(
        'error',
        error.message.includes('details')
          ? `${error.message}. Run supabase/portfolio-details.sql in the Supabase SQL Editor first.`
          : error.message
      );
      return;
    }
    try {
      await afterSave?.(data, isNew, editing);
    } catch (e) {
      flash('error', (e as Error).message);
    }
    setSaving(false);
    setEditing(null);
    flash('ok', 'Saved! The website shows the change on the next page load.');
    load();
  };

  const remove = async (r: Row) => {
    if (!supabase) return;
    if (!window.confirm(`Delete "${rowTitle(r)}"? This cannot be undone.`)) return;
    const { error } = await supabase.from(table).delete().eq('id', r.id);
    if (error) flash('error', error.message);
    else {
      flash('ok', 'Deleted.');
      load();
    }
  };

  const togglePublished = async (r: Row) => {
    if (!supabase) return;
    const { error } = await supabase.from(table).update({ published: !r.published }).eq('id', r.id);
    if (error) flash('error', error.message);
    else load();
  };

  const move = async (index: number, dir: -1 | 1) => {
    if (!supabase) return;
    const other = rows[index + dir];
    const cur = rows[index];
    if (!other || !cur) return;
    // re-number everything so orders are unique, then swap the two
    const reordered = [...rows];
    reordered[index] = other;
    reordered[index + dir] = cur;
    setRows(reordered);
    await Promise.all(
      reordered.map((r, i) => supabase!.from(table).update({ sort_order: i + 1 }).eq('id', r.id))
    );
    load();
  };

  const set = (key: string, value: any) => setEditing((e) => (e ? setPath(e, key.split('.'), value) : e));

  const renderField = (f: FieldDef) => {
    const v = editing ? getVal(editing, f.key) : undefined;
    switch (f.type) {
      case 'textarea':
        return <textarea className={inputCls} rows={5} value={v ?? ''} onChange={(e) => set(f.key, e.target.value)} />;
      case 'image':
        return <ImageInput value={v ?? ''} onChange={(url) => set(f.key, url)} folder={imageFolder} />;
      case 'gallery':
        return <GalleryInput value={v ?? []} onChange={(urls) => set(f.key, urls)} folder={imageFolder} />;
      case 'lines':
        return <LinesInput value={v ?? []} onChange={(l) => set(f.key, l)} placeholder="One item per line" />;
      case 'colors':
        return <ColorsInput value={v ?? []} onChange={(c) => set(f.key, c)} />;
      case 'bool':
        return <Toggle checked={Boolean(v)} onChange={(b) => set(f.key, b)} label={f.hint ?? 'Yes'} />;
      case 'select':
        return (
          <select className={inputCls} value={v ?? ''} onChange={(e) => set(f.key, e.target.value)}>
            {/* keep an old value that is no longer in the list */}
            {v && !(f.options ?? []).includes(v) && <option value={v}>{v}</option>}
            {(f.options ?? []).map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        );
      default:
        return (
          <input
            className={inputCls}
            type={f.type === 'url' ? 'url' : 'text'}
            value={v ?? ''}
            onChange={(e) => set(f.key, e.target.value)}
          />
        );
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display font-extrabold text-2xl">{title}</h2>
          {description && <p className="text-sm text-slate-500 mt-1 max-w-2xl">{description}</p>}
        </div>
        <button type="button" className={btnPrimary} onClick={() => setEditing({ ...blank })}>
          <Plus className="w-4 h-4" /> Add new
        </button>
      </div>

      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

      {/* Edit form */}
      {editing && (
        <div key={editing.id ?? 'new'} className="bg-white rounded-2xl border border-sky-200 shadow-sm p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-bold text-lg">{editing.id ? 'Edit' : 'Add new'}</h3>
            <button type="button" className="text-slate-400 hover:text-slate-700 cursor-pointer" onClick={() => setEditing(null)}>
              <X className="w-5 h-5" />
            </button>
          </div>
          {formNote?.(editing)}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {fields.map((f) =>
              f.type === 'section' ? (
                <div key={f.key} className="md:col-span-2 mt-3 pt-4 border-t border-slate-200">
                  <p className="font-display font-bold text-base text-[#071C41]">{f.label}</p>
                  {f.hint && <p className="text-xs text-slate-500 mt-0.5">{f.hint}</p>}
                </div>
              ) : (
              <div
                key={f.key}
                className={
                  f.wide || ['textarea', 'gallery', 'lines', 'image', 'colors'].includes(f.type) ? 'md:col-span-2' : ''
                }
              >
                {f.type === 'bool' ? (
                  <div>
                    <span className="block text-xs font-semibold text-slate-700 mb-1">{f.label}</span>
                    {renderField(f)}
                  </div>
                ) : (
                  <Field label={f.label + (f.required ? ' *' : '')} hint={f.hint}>
                    {renderField(f)}
                  </Field>
                )}
              </div>
              )
            )}
          </div>
          {formExtra?.(editing, !editing.id)}
          <div className="mt-5 flex gap-2">
            <button type="button" className={btnPrimary} onClick={save} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Save
            </button>
            <button type="button" className={btnGhost} onClick={() => setEditing(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* List */}
      <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
        {loading && (
          <div className="p-6 text-sm text-slate-400 flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading…
          </div>
        )}
        {!loading && rows.length === 0 && (
          <div className="p-8 text-center text-sm text-slate-400">Nothing here yet. Click “Add new”.</div>
        )}
        {rows.map((r, i) => (
          <div key={r.id} className={`p-4 flex flex-wrap items-center gap-4 ${r.published === false ? 'opacity-60' : ''}`}>
            {rowImage && (
              <div className="w-16 h-12 rounded-lg bg-slate-100 overflow-hidden shrink-0">
                {rowImage(r) && <img src={rowImage(r)} alt="" className="w-full h-full object-cover" />}
              </div>
            )}
            <div className="flex-1 min-w-[180px]">
              <p className="font-semibold text-sm">
                {rowTitle(r) || '(untitled)'}
                {r.published === false && (
                  <span className="ml-2 px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-semibold">
                    Hidden
                  </span>
                )}
                {r.featured && (
                  <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-50 text-amber-600 text-[10px] font-semibold">
                    Featured
                  </span>
                )}
              </p>
              {rowSubtitle && <p className="text-xs text-slate-500 line-clamp-1">{rowSubtitle(r)}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {rowActions?.(r, load)}
              {!orderByCreated && (
                <>
                  <button type="button" className={btnGhost} title="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    className={btnGhost}
                    title="Move down"
                    disabled={i === rows.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                </>
              )}
              {'published' in r && (
                <button
                  type="button"
                  className={btnGhost}
                  title={r.published ? 'Hide from website' : 'Show on website'}
                  onClick={() => togglePublished(r)}
                >
                  {r.published ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
              )}
              <button type="button" className={btnGhost} title="Edit" onClick={async () => setEditing(prepareEdit ? await prepareEdit({ ...r }) : { ...r })}>
                <Pencil className="w-4 h-4" />
              </button>
              <button type="button" className={btnDanger} title="Delete" onClick={() => remove(r)}>
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
/* eslint-enable @typescript-eslint/no-explicit-any */
