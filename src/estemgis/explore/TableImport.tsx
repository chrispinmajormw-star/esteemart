import React, { useEffect, useMemo, useState } from 'react';
import { FileSpreadsheet, Loader2 } from 'lucide-react';
import { btn, btnPrimary, input, label, Msg } from './ui';
import { fieldKey, type DataField, type Dataset } from './mydataStore';
import { PROJECT_FIELDS } from '../lib/projects';
import { buildFeatures, cellText, columnType, guessColumns, matchColumn, readTable, type Cell, type GeoJsonGeometry } from '../lib/table';

// =====================================================================
// Import a spreadsheet (Excel .xlsx or CSV) into a My data layer or a
// project map: choose the sheet, where the coordinates are, which column
// is the name, (for projects) which columns hold status, progress and
// the other site fields, and which other columns to keep and show.
// =====================================================================

export interface TableImportResult {
  features: { geometry: GeoJsonGeometry; props: Record<string, string> }[];
  newFields: DataField[];
  skipped: number;
  otherShapes: number;
  file: string;
}

const SHAPE_WORD = { Point: 'points', LineString: 'lines', Polygon: 'areas' } as const;

export const TableImport: React.FC<{ d: Dataset; file: File; onCancel: () => void; onImport: (r: TableImportResult) => Promise<void> | void }> = ({ d, file, onCancel, onImport }) => {
  const [sheets, setSheets] = useState<{ name: string; headers: string[]; rows: Cell[][] }[] | null>(null);
  const [err, setErr] = useState('');
  const [si, setSi] = useState(0);
  const [mode, setMode] = useState<'two' | 'one'>('two');
  const [lat, setLat] = useState(-1);
  const [lon, setLon] = useState(-1);
  const [geo, setGeo] = useState(-1);
  const [mapped, setMapped] = useState<Record<string, number>>({});
  const [keep, setKeep] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const isProject = d.kind === 'project';
  const editor = d.role === 'editor';
  const builtins = useMemo(() => [{ key: 'name', label: 'Name' }, ...(isProject ? PROJECT_FIELDS.map((f) => ({ key: f.key, label: f.label })) : [])], [isProject]);

  useEffect(() => {
    readTable(file).then((r) => setSheets(r.sheets), (e) => setErr((e as Error).message));
  }, [file]);
  const sheet = sheets?.[si];

  // guess everything again when the sheet changes
  useEffect(() => {
    if (!sheet) return;
    const g = guessColumns(sheet.headers);
    const twoOk = g.lat >= 0 && g.lon >= 0;
    setMode(twoOk || g.geom < 0 ? 'two' : 'one');
    setLat(g.lat);
    setLon(g.lon);
    setGeo(g.geom);
    const taken = new Set<number>([g.lat, g.lon, ...(twoOk ? [] : [g.geom])].filter((x) => x >= 0));
    const m: Record<string, number> = {};
    for (const b of builtins) {
      const i = matchColumn(sheet.headers, b.key, taken);
      m[b.key] = i;
      if (i >= 0) taken.add(i);
    }
    // no "name" column: use the first column of words
    if (m.name < 0) {
      const i = sheet.headers.findIndex((_, j) => !taken.has(j) && columnType(sheet.rows, j) === 'text' && sheet.rows.some((r) => /[a-z]/i.test(cellText(r[j]))));
      if (i >= 0) { m.name = i; taken.add(i); }
    }
    setMapped(m);
    // keep every other column, or for team members only the ones the map already has
    const known = new Map(d.fields.map((f) => [f.label.toLowerCase(), f.key]));
    setKeep(new Set(sheet.headers.map((_, i) => i).filter((i) => !taken.has(i) && (!editor || known.has(sheet.headers[i].toLowerCase())))));
  }, [sheet]); // eslint-disable-line react-hooks/exhaustive-deps

  const used = new Set<number>([...(mode === 'two' ? [lat, lon] : [geo]), ...Object.values(mapped)].filter((x) => x >= 0));
  const others = sheet ? sheet.headers.map((h, i) => ({ h, i })).filter(({ i }) => !used.has(i)) : [];
  const keptList = others.filter(({ i }) => keep.has(i)).map(({ i }) => i);

  // field keys for kept columns: reuse a field of the same name, else make one
  const plan = useMemo(() => {
    if (!sheet) return { keys: {} as Record<number, string>, newFields: [] as DataField[] };
    const byLabel = new Map(d.fields.map((f) => [f.label.toLowerCase(), f.key]));
    const taken = ['name', 'notes', ...d.fields.map((f) => f.key), ...builtins.map((b) => b.key)];
    const keys: Record<number, string> = {};
    const newFields: DataField[] = [];
    for (const i of keptList) {
      const h = sheet.headers[i];
      const have = byLabel.get(h.toLowerCase());
      if (have) { keys[i] = have; continue; }
      if (editor || d.fields.length + newFields.length >= 30) continue;
      const k = fieldKey(h, taken);
      taken.push(k);
      keys[i] = k;
      const t = columnType(sheet.rows, i);
      newFields.push({ key: k, label: h.replace(/[_:]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^./, (x) => x.toUpperCase()).slice(0, 60), type: t });
    }
    return { keys, newFields };
  }, [sheet, keptList.join(','), d.fields, editor]); // eslint-disable-line react-hooks/exhaustive-deps

  const result = useMemo(() => {
    if (!sheet) return null;
    if (mode === 'two' ? lat < 0 || lon < 0 : geo < 0) return null;
    try {
      const b = buildFeatures(sheet.rows, {
        coords: mode === 'two' ? { mode: 'two', lat, lon } : { mode: 'one', col: geo },
        mapped,
        keep: keptList.filter((i) => plan.keys[i]),
        keys: plan.keys,
      });
      const fits = b.features.filter((f) => f.geometry.type === d.geom_type || f.geometry.type === `Multi${d.geom_type}`);
      return { ...b, features: fits, otherShapes: b.features.length - fits.length };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [sheet, mode, lat, lon, geo, mapped, plan]); // eslint-disable-line react-hooks/exhaustive-deps

  const sample = (i: number) => {
    if (!sheet) return '';
    const v = sheet.rows.map((r) => cellText(r[i])).find(Boolean) || '';
    return v.length > 28 ? `${v.slice(0, 27)}…` : v;
  };
  const colSelect = (id: string, value: number, onChange: (v: number) => void, empty = 'Not in this file') => (
    <select id={id} className={input} value={value} onChange={(e) => onChange(Number(e.target.value))}>
      <option value={-1}>{empty}</option>
      {sheet!.headers.map((h, i) => <option key={i} value={i}>{h}{sample(i) ? ` (e.g. ${sample(i)})` : ''}</option>)}
    </select>
  );

  const go = async () => {
    if (!result || 'error' in result || !result.features.length) return;
    setBusy(true);
    try {
      await onImport({ features: result.features, newFields: plan.newFields, skipped: result.skipped, otherShapes: result.otherShapes, file: file.name });
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };

  return (
    <div className="border border-[#C9D8EA] bg-white p-3 space-y-3" role="dialog" aria-label={`Import ${file.name}`}>
      <p className="flex items-center gap-1.5 text-[13px] font-bold text-[#071C41]"><FileSpreadsheet className="w-4 h-4 text-accent-ink" /> Import {file.name}</p>
      {err && <Msg tone="error">{err}</Msg>}
      {!sheets && !err && <p className="text-[12.5px] text-[#5A6B85]"><Loader2 className="inline w-3.5 h-3.5 animate-spin mr-1" /> Reading the file…</p>}
      {sheet && (
        <>
          {sheets!.length > 1 && (
            <div>
              <label className={label} htmlFor="ti-sheet">Sheet</label>
              <select id="ti-sheet" className={input} value={si} onChange={(e) => setSi(Number(e.target.value))}>
                {sheets!.map((s, i) => <option key={i} value={i}>{s.name} ({s.rows.length} rows)</option>)}
              </select>
            </div>
          )}
          <fieldset className="space-y-2">
            <legend className={label}>Where are the coordinates?</legend>
            <div className="flex gap-1.5 text-[12.5px]" role="radiogroup" aria-label="Coordinates">
              {([['two', 'Latitude and longitude columns'], ['one', 'One column (WKT, "lat, lon", GeoJSON or KoBo)']] as const).map(([k, t]) => (
                <label key={k} className={`flex-1 border p-1.5 cursor-pointer leading-snug ${mode === k ? 'border-[var(--accent-ink)] bg-accent-soft font-semibold' : 'border-[#D6E4F3]'}`}>
                  <input type="radio" name="ti-mode" className="sr-only" checked={mode === k} onChange={() => setMode(k)} /> {t}
                </label>
              ))}
            </div>
            {mode === 'two' ? (
              <div className="grid grid-cols-2 gap-1.5">
                <div><label className={label} htmlFor="ti-lat">Latitude</label>{colSelect('ti-lat', lat, setLat, 'Choose…')}</div>
                <div><label className={label} htmlFor="ti-lon">Longitude</label>{colSelect('ti-lon', lon, setLon, 'Choose…')}</div>
              </div>
            ) : (
              <div><label className={label} htmlFor="ti-geo">Column with the shapes or points</label>{colSelect('ti-geo', geo, setGeo, 'Choose…')}</div>
            )}
            <p className="text-[11px] text-[#7A8AA3]">Decimal degrees (WGS 84), for example -15.786, 35.005. Areas and lines need WKT, GeoJSON or a KoBo shape column.</p>
          </fieldset>

          <fieldset className="space-y-1.5">
            <legend className={label}>{isProject ? 'Match columns to the project fields' : 'Name shown on the map'}</legend>
            {builtins.map((b) => (
              <div key={b.key} className={isProject ? 'grid grid-cols-[110px_1fr] items-center gap-1.5' : ''}>
                {isProject ? <label className="text-[12px] text-[#33415C]" htmlFor={`ti-m-${b.key}`}>{b.label}</label> : <label className="sr-only" htmlFor={`ti-m-${b.key}`}>{b.label}</label>}
                {colSelect(`ti-m-${b.key}`, mapped[b.key] ?? -1, (v) => setMapped((m) => ({ ...m, [b.key]: v })))}
              </div>
            ))}
            {isProject && <p className="text-[11px] text-[#7A8AA3]">Status words are matched in any case (“in progress”, “COMPLETED”); others are left blank. Progress is a number from 0 to 100.</p>}
          </fieldset>

          <fieldset>
            <div className="flex items-center justify-between">
              <legend className={label}>Other columns to show in the details ({keptList.length} of {others.length})</legend>
              <span className="flex gap-2 text-[11.5px]">
                <button type="button" className="underline text-accent-ink" onClick={() => setKeep(new Set(others.map((o) => o.i)))}>All</button>
                <button type="button" className="underline text-accent-ink" onClick={() => setKeep(new Set())}>None</button>
              </span>
            </div>
            <ul className="max-h-44 overflow-y-auto border border-[#E3EBF5] divide-y divide-[#EEF3F9]">
              {others.map(({ h, i }) => {
                const blocked = editor && !d.fields.some((f) => f.label.toLowerCase() === h.toLowerCase());
                return (
                  <li key={i}>
                    <label className={`flex items-center gap-2 px-2 py-1.5 text-[12.5px] ${blocked ? 'text-[#8A9AB3]' : ''}`}>
                      <input type="checkbox" className="accent-[var(--accent-ink)]" disabled={blocked} checked={keep.has(i)} onChange={(e) => setKeep((s) => { const n = new Set(s); if (e.target.checked) n.add(i); else n.delete(i); return n; })} />
                      <span className="flex-1 min-w-0 truncate"><b className="font-semibold">{h}</b>{sample(i) && <span className="text-[#7A8AA3]"> · {sample(i)}</span>}</span>
                    </label>
                  </li>
                );
              })}
              {others.length === 0 && <li className="px-2 py-1.5 text-[12px] text-[#5A6B85]">No other columns.</li>}
            </ul>
            {editor && <p className="mt-1 text-[11px] text-[#7A8AA3]">As a team member you can fill the fields this map already has; the owner can add new ones.</p>}
            {plan.newFields.length > 0 && <p className="mt-1 text-[11px] text-[#7A8AA3]">New fields: {plan.newFields.map((f) => f.label).join(', ')}.</p>}
          </fieldset>

          {result && 'error' in result ? <Msg tone="error">{result.error}</Msg> : result ? (
            <p className="text-[12.5px] text-[#33415C]" aria-live="polite">
              <b>{result.features.length.toLocaleString('en-GB')}</b> of {result.total.toLocaleString('en-GB')} rows will be added as {SHAPE_WORD[d.geom_type]}.
              {result.skipped ? ` ${result.skipped} without usable coordinates are skipped.` : ''}
              {result.otherShapes ? ` ${result.otherShapes} of another shape are skipped (this layer holds ${SHAPE_WORD[d.geom_type]}).` : ''}
              {d.feature_count + result.features.length > 5000 ? ' That is more than a layer can hold (5000).' : ''}
            </p>
          ) : <p className="text-[12.5px] text-[#B42318]">Choose the coordinate column{mode === 'two' ? 's' : ''}.</p>}

          <div className="flex gap-1.5">
            <button type="button" className={btnPrimary} onClick={go} disabled={busy || !result || 'error' in result || !result.features.length || d.feature_count + result.features.length > 5000}>
              {busy && <Loader2 className="w-4 h-4 animate-spin" />} Import {result && !('error' in result) ? result.features.length.toLocaleString('en-GB') : ''} {isProject ? 'sites' : 'features'}
            </button>
            <button type="button" className={btn} onClick={onCancel}>Cancel</button>
          </div>
        </>
      )}
      {!sheet && <button type="button" className={btn} onClick={onCancel}>Close</button>}
    </div>
  );
};
