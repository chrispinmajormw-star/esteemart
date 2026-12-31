// =====================================================================
// Spreadsheets with coordinates (Excel .xlsx or CSV) turned into map
// features. Read in the browser only. Coordinates can be two columns
// (latitude and longitude) or one column holding a point "lat, lon",
// WKT (POINT, LINESTRING, POLYGON…), GeoJSON, or the location format
// KoboToolbox and ODK export ("lat lon alt acc;lat lon …").
// =====================================================================

export type Cell = string | number | boolean | Date | null;
export interface Table { sheets: string[]; sheet: string; headers: string[]; rows: Cell[][]; file: string }
export interface GeoJsonGeometry { type: string; coordinates: unknown }

const MAX_ROWS = 20_000;
const clean = (h: unknown, i: number) => String(h ?? '').trim() || `Column ${i + 1}`;

/** read every sheet of an .xlsx file, or a CSV, into rows of cells */
export async function readTable(file: File): Promise<{ sheets: { name: string; headers: string[]; rows: Cell[][] }[] }> {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (ext === 'xls') throw new Error('Old Excel files (.xls) cannot be read in the browser. In Excel, choose File → Save As → Excel Workbook (.xlsx), or CSV, and import that.');
  if (ext === 'xlsx' || ext === 'xlsm') {
    const readExcelFile = (await import('read-excel-file/browser')).default;
    let sheets: { sheet: string; data: unknown[][] }[];
    try {
      sheets = (await readExcelFile(file)) as unknown as { sheet: string; data: unknown[][] }[];
    } catch {
      throw new Error('This Excel file could not be read. Check that it opens in Excel, then save it again as .xlsx.');
    }
    const out = sheets
      .map((s) => {
        const data = (s.data || []).filter((r) => Array.isArray(r) && r.some((c) => c !== null && c !== ''));
        const headers = (data[0] || []).map(clean);
        return { name: s.sheet, headers, rows: data.slice(1).map((r) => headers.map((_, i) => (r[i] ?? null) as Cell)) };
      })
      .filter((s) => s.headers.length);
    if (!out.length) throw new Error('The Excel file has no data.');
    return { sheets: out };
  }
  // CSV / text
  const text = (await file.text()).replace(/^\uFEFF/, '');
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) throw new Error('The file has no data rows.');
  const sep = [',', ';', '\t'].sort((a, b) => lines[0].split(b).length - lines[0].split(a).length)[0];
  const split = (line: string) => {
    const out: string[] = [];
    let cur = '';
    let q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) {
        if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') q = false;
        else cur += ch;
      } else if (ch === '"') q = true;
      else if (ch === sep) { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur);
    return out.map((c) => c.trim());
  };
  const headers = split(lines[0]).map(clean);
  return { sheets: [{ name: file.name, headers, rows: lines.slice(1).map((l) => { const c = split(l); return headers.map((_, i) => c[i] ?? null); }) }] };
}

export const cellText = (v: Cell): string => {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return isNaN(v.getTime()) ? '' : v.toISOString().slice(0, 10);
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  return String(v).trim();
};
const num = (v: Cell) => {
  if (typeof v === 'number') return v;
  const s = cellText(v).replace(/,(?=\d{3}\b)/g, '');
  return s === '' ? NaN : Number(s.replace(',', '.'));
};

// ---------- finding the columns ----------
const norm = (h: string) => h.toLowerCase().replace(/[^a-z0-9%]+/g, '_').replace(/^_+|_+$/g, '');
const LAT = /^(_?gps_?)?(lat|latitude|y|y_coord|ycoord|northing_dd|_.*_latitude|.*_latitude|latitude_.*)$/;
const LON = /^(_?gps_?)?(lon|lng|long|longitude|x|x_coord|xcoord|_.*_longitude|.*_longitude|longitude_.*)$/;
const GEOM = /^(wkt|geom|geometry|the_geom|shape|geoshape|geotrace|geopoint|location|_?geolocation|gps|coordinates|coords|gps_coordinates|point|polygon|boundary|area)$/;
export function guessColumns(headers: string[]) {
  const n = headers.map(norm);
  const find = (re: RegExp) => n.findIndex((h) => re.test(h));
  return { lat: find(LAT), lon: find(LON), geom: find(GEOM), name: find(/^(name|site|site_name|title|facility|facility_name|project_site|label|village|school|location_name)$/) };
}

/** what to look for when matching a column to a built-in field */
export const FIELD_HINTS: Record<string, RegExp> = {
  name: /^(name|site|site_name|title|facility|facility_name|label|village|school)$/,
  status: /^(status|stage|state|implementation_status|site_status)$/,
  progress: /^(.*progress.*|.*percent.*|%.*|.*%|completion|complete)$/,
  start_date: /^(start|start_date|started|date_started|commencement|begin)$/,
  end_date: /^(end|end_date|finish|completion_date|date_completed|due|due_date)$/,
  district: /^(district|district_name|adm2|admin2)$/,
  beneficiaries: /^(beneficiaries|beneficiary|people|people_served|population_served|households|reach|no_of_beneficiaries)$/,
  partner: /^(partner|contractor|implementer|implementing_partner|ngo)$/,
  update_note: /^(update|latest_update|remarks|remark|comment|comments|note|notes|progress_note|status_note)$/,
};
export const matchColumn = (headers: string[], key: string, taken: Set<number>) => {
  const re = FIELD_HINTS[key];
  if (!re) return -1;
  return headers.findIndex((h, i) => !taken.has(i) && re.test(norm(h)));
};

// ---------- one cell to a geometry ----------
const pair = (a: number, b: number): [number, number] | null => {
  // the order is usually lat, lon; take lon, lat if that is the only one that fits
  const ok = (lat: number, lon: number) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && !(lat === 0 && lon === 0);
  if (ok(a, b)) return [b, a];
  if (ok(b, a)) return [a, b];
  return null;
};
const ring = (pts: [number, number][]) => {
  if (pts.length && (pts[0][0] !== pts[pts.length - 1][0] || pts[0][1] !== pts[pts.length - 1][1])) pts.push([...pts[0]] as [number, number]);
  return pts;
};
const wktNums = (s: string): [number, number][] =>
  s.split(',').map((p) => p.trim().split(/\s+/).map(Number)).filter((p) => p.length >= 2 && p.every((x) => Number.isFinite(x))).map((p) => [p[0], p[1]] as [number, number]);

export function parseGeometry(v: Cell): GeoJsonGeometry | null {
  const s = cellText(v);
  if (!s) return null;
  // GeoJSON
  if (s.startsWith('{')) {
    try {
      const g = JSON.parse(s);
      const geo = g.type === 'Feature' ? g.geometry : g;
      return geo && typeof geo.type === 'string' && Array.isArray(geo.coordinates) ? geo : null;
    } catch {
      return null;
    }
  }
  // WKT (x y = lon lat)
  const m = /^\s*(?:SRID=\d+;)?\s*(MULTI)?(POINT|LINESTRING|POLYGON)\s*Z?M?\s*\((.*)\)\s*$/i.exec(s);
  if (m) {
    const kind = m[2].toUpperCase();
    const body = m[3];
    if (m[1]) {
      if (kind === 'POLYGON') {
        const polys = body.split(/\)\s*\)\s*,\s*\(\s*\(/).map((p) => p.replace(/[()]/g, '').split(/\)\s*,\s*\(/));
        return { type: 'MultiPolygon', coordinates: polys.map((rings) => rings.map((r) => ring(wktNums(r)))) };
      }
      if (kind === 'LINESTRING') return { type: 'MultiLineString', coordinates: body.split(/\)\s*,\s*\(/).map((l) => wktNums(l.replace(/[()]/g, ''))) };
      return { type: 'MultiPoint', coordinates: wktNums(body.replace(/[()]/g, '')) };
    }
    if (kind === 'POINT') { const p = wktNums(body)[0]; return p ? { type: 'Point', coordinates: p } : null; }
    if (kind === 'LINESTRING') { const p = wktNums(body); return p.length > 1 ? { type: 'LineString', coordinates: p } : null; }
    const rings = body.split(/\)\s*,\s*\(/).map((r) => ring(wktNums(r.replace(/[()]/g, ''))));
    return rings[0]?.length > 3 ? { type: 'Polygon', coordinates: rings } : null;
  }
  // KoboToolbox / ODK: "lat lon alt acc" points separated by ";"
  if (/^-?\d/.test(s) && (s.includes(';') || /^-?[\d.]+\s+-?[\d.]+(\s+-?[\d.]+){0,2}$/.test(s))) {
    const pts = s.split(';').map((p) => p.trim().split(/\s+/).map(Number)).filter((p) => p.length >= 2).map((p) => pair(p[0], p[1])).filter(Boolean) as [number, number][];
    if (!pts.length) return null;
    if (pts.length === 1) return { type: 'Point', coordinates: pts[0] };
    const closed = pts.length > 3 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1];
    return closed ? { type: 'Polygon', coordinates: [pts] } : { type: 'LineString', coordinates: pts };
  }
  // "lat, lon" or "lat lon" in one cell, also with N/S/E/W letters
  const nums = s.replace(/[NSEW°]/gi, (c) => (/[SW]/i.test(c) ? '-' : ' ')).match(/-?\d+(?:\.\d+)?/g);
  if (nums && nums.length === 2) {
    const p = pair(Number(nums[0]), Number(nums[1]));
    return p ? { type: 'Point', coordinates: p } : null;
  }
  return null;
}

export interface BuildOptions {
  coords: { mode: 'two'; lat: number; lon: number } | { mode: 'one'; col: number };
  /** built-in field key → column index (name, status, progress, …) */
  mapped: Record<string, number>;
  /** other columns to keep, shown in the details */
  keep: number[];
  /** column index → field key for kept columns */
  keys: Record<number, string>;
}
export interface Built { features: { geometry: GeoJsonGeometry; props: Record<string, string> }[]; skipped: number; total: number }

export function buildFeatures(rows: Cell[][], o: BuildOptions): Built {
  if (rows.length > MAX_ROWS) throw new Error(`The sheet has more than ${MAX_ROWS.toLocaleString('en-GB')} rows. Split it into smaller files.`);
  const out: Built['features'] = [];
  let skipped = 0;
  for (const r of rows) {
    let geometry: GeoJsonGeometry | null = null;
    if (o.coords.mode === 'two') {
      const p = pair(num(r[o.coords.lat]), num(r[o.coords.lon]));
      // two columns are named, so trust their order unless it is impossible
      const lat = num(r[o.coords.lat]);
      const lon = num(r[o.coords.lon]);
      if (p) geometry = { type: 'Point', coordinates: Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? [lon, lat] : p };
    } else geometry = parseGeometry(r[o.coords.col]);
    if (!geometry) {
      skipped++;
      continue;
    }
    const props: Record<string, string> = {};
    for (const [k, i] of Object.entries(o.mapped)) {
      if (i < 0) continue;
      const t = cellText(r[i]).slice(0, 1000);
      if (t) props[k] = t;
    }
    for (const i of o.keep) {
      const t = cellText(r[i]).slice(0, 1000);
      if (t) props[o.keys[i]] = t;
    }
    out.push({ geometry, props });
  }
  return { features: out, skipped, total: rows.length };
}

/** a field type from a column's values */
export function columnType(rows: Cell[][], i: number): 'number' | 'date' | 'text' {
  const vals = rows.map((r) => r[i]).filter((v) => v !== null && cellText(v) !== '').slice(0, 500);
  if (!vals.length) return 'text';
  if (vals.every((v) => v instanceof Date || /^\d{4}-\d{2}-\d{2}$/.test(cellText(v)))) return 'date';
  if (vals.every((v) => Number.isFinite(num(v)))) return 'number';
  return 'text';
}
