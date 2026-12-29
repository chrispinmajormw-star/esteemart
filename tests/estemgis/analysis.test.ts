// Unit tests for the EstemGIS analysis functions (pure, no browser needed).
// Run: npx esbuild tests/estemgis/analysis.test.ts --bundle --platform=node --format=esm --outfile=/tmp/gis-test.mjs && node /tmp/gis-test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  areaKm2, lengthKm, fmtArea, fmtLength, bufferKm, pointsInPolygon, overlap, summarizeByZones, toUtm36S, fromUtm36S, toDms, parseLatLon,
  samplesAlong, profileStats, csvToPoints, representativePoint, isPoly, type AnyFeature, type Poly,
} from '../../src/estemgis/lib/analysis';
import { decodeState, encodeState } from '../../src/estemgis/explore/state';

const sq = (x0: number, y0: number, x1: number, y1: number): Poly => ({ type: 'Feature', properties: { name: 'sq' }, geometry: { type: 'Polygon', coordinates: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]] } });
const pt = (x: number, y: number, name = ''): AnyFeature => ({ type: 'Feature', properties: { name }, geometry: { type: 'Point', coordinates: [x, y] } });
const near = (a: number, b: number, tol: number, msg = '') => assert.ok(Math.abs(a - b) <= tol, `${msg} expected ${b} ± ${tol}, got ${a}`);

test('area of a 0.1° square near Blantyre is about 119 km²', () => {
  // 0.1° lat ≈ 11.06 km; 0.1° lon at 15.8°S ≈ 10.71 km
  near(areaKm2(sq(35, -15.85, 35.1, -15.75)), 118.5, 2, 'area');
});

test('Malawi district areas add up to the country area', () => {
  const adm0 = JSON.parse(readFileSync('public/estemgis/data/mwi_adm0.geojson', 'utf8'));
  const adm2 = JSON.parse(readFileSync('public/estemgis/data/mwi_adm2.geojson', 'utf8'));
  const total = areaKm2(adm0.features[0]);
  const sum = adm2.features.reduce((a: number, f: AnyFeature) => a + areaKm2(f), 0);
  // geoBoundaries ADM0 follows the land border (Lake Malawi water excluded): about 94–96 thousand km²
  near(total, 95_500, 3_000, 'Malawi land area');
  near(sum / total, 1, 0.03, 'districts / country');
  assert.equal(adm2.features.length, 28);
  // stored area_km2 property agrees with Turf
  const lil = adm2.features.find((f: AnyFeature) => f.properties.name === 'Lilongwe');
  assert.ok(lil, 'Lilongwe district exists');
  near(areaKm2(lil), Number(lil.properties.area_km2), Number(lil.properties.area_km2) * 0.01, 'Lilongwe stored vs computed');
});

test('length of a line from Blantyre to Zomba is about 55 km', () => {
  const l: AnyFeature = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[35.005, -15.786], [35.319, -15.386]] } };
  near(lengthKm(l), 55.4, 1.5, 'length');
});

test('formatting', () => {
  assert.equal(fmtArea(0.5), '50.00 ha (500,000 m²)');
  assert.match(fmtArea(1234.5), /^1,23[45] km² \(123,450 ha\)$/);
  assert.equal(fmtLength(0.42), '420 m');
  assert.match(fmtLength(12.345), /12\.3[45]? km/);
});

test('buffer grows a point to the right area and rejects bad distances', () => {
  const b = bufferKm(pt(35, -15), 5)!;
  assert.ok(b && isPoly(b));
  near(areaKm2(b), Math.PI * 25, 1.5, 'buffer area');
  assert.throws(() => bufferKm(pt(35, -15), 0));
  assert.throws(() => bufferKm(pt(35, -15), 900));
});

test('points in polygon and summary by zones', () => {
  const zones = [{ ...sq(0, 0, 1, 1), properties: { name: 'A' } }, { ...sq(1, 0, 2, 1), properties: { name: 'B' } }] as Poly[];
  const pts = [pt(0.5, 0.5), pt(0.2, 0.7), pt(1.5, 0.5), pt(5, 5)];
  assert.equal(pointsInPolygon(pts, zones[0]).length, 2);
  const s = summarizeByZones(pts, zones);
  assert.deepEqual(s.map((z) => [z.name, z.count]), [['A', 2], ['B', 1]]);
  near(s[0].per1000Km2, (2 / s[0].areaKm2) * 1000, 1e-9);
});

test('overlap of two squares', () => {
  const o = overlap(sq(0, 0, 1, 1), sq(0.5, 0, 1.5, 1));
  assert.ok(o);
  near(areaKm2(o!) / areaKm2(sq(0, 0, 1, 1)), 0.5, 0.01);
  assert.equal(overlap(sq(0, 0, 1, 1), sq(3, 3, 4, 4)), null);
});

test('representative point of a polygon lies inside it', () => {
  const p = representativePoint(sq(10, 10, 12, 11))!;
  assert.ok(p[0] > 10 && p[0] < 12 && p[1] > 10 && p[1] < 11);
});

test('UTM 36S round trip and known value for Blantyre', () => {
  const u = toUtm36S(35.0, -15.8);
  near(u.e, 714_000, 3_000, 'easting');
  near(u.n, 8_252_000, 3_000, 'northing');
  const back = fromUtm36S(u.e, u.n);
  near(back.lon, 35.0, 1e-6);
  near(back.lat, -15.8, 1e-6);
});

test('degrees-minutes-seconds and parsing', () => {
  assert.equal(toDms(-15.5, 'N', 'S'), '15°30′00.0″ S');
  assert.deepEqual(parseLatLon('-15.786, 35.005'), { lat: -15.786, lon: 35.005 });
  const p = parseLatLon('15°47′9.6″S 35°0′18″E')!;
  near(p.lat, -15.786, 1e-4);
  near(p.lon, 35.005, 1e-4);
  const q = parseLatLon('15 47 9.6 S, 35 0 18 E')!;
  near(q.lat, -15.786, 1e-4);
  assert.equal(toDms(-15.99999, 'N', 'S'), '16°00′00.0″ S');
  assert.equal(parseLatLon('hello'), null);
});

test('samples along a line and profile statistics', () => {
  const line = { type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: [[35, -15], [35.1, -15]] } };
  const s = samplesAlong(line, 10);
  assert.equal(s.length, 11);
  near(s[10].km, lengthKm(line as AnyFeature), 1e-6);
  const st = profileStats([100, 120, null, 90, 130], [0, 1, 2, 3, 4])!;
  assert.equal(st.min, 90);
  assert.equal(st.max, 130);
  assert.equal(st.gain, 60);
  assert.equal(st.loss, 30);
  assert.equal(profileStats([null, null], [0, 1]), null);
});

test('CSV to points: detects columns, skips bad rows, handles quotes and semicolons', () => {
  const r = csvToPoints('name,Latitude,Longitude\n"Clinic, A",-15.8,35.0\nB,abc,35\nC,-15.9,35.1\n');
  assert.equal(r.collection.features.length, 2);
  assert.equal(r.skipped, 1);
  assert.equal(r.collection.features[0].properties?.name, 'Clinic, A');
  const r2 = csvToPoints('site;lat;lon\nX;-13,9;33,7\nY;-14.0;33.8');
  assert.equal(r2.latField, 'lat');
  assert.ok(r2.collection.features.length >= 1);
  assert.throws(() => csvToPoints('a,b\n1,2'));
});

test('share-link state survives a round trip', () => {
  const s = { c: [35.0051, -15.7861] as [number, number], z: 11.5, b: 'topo', l: [{ id: 'mwi-adm2' }, { id: 'gsw-occurrence', o: 0.6 }, { id: 'osm-health', v: false }], d: '2024-03-01' };
  const back = decodeState(`#${encodeState(s)}`)!;
  assert.deepEqual(back.c, s.c);
  assert.equal(back.z, 11.5);
  assert.equal(back.b, 'topo');
  assert.deepEqual(back.l, [{ id: 'mwi-adm2', o: undefined, v: undefined }, { id: 'gsw-occurrence', o: 0.6, v: undefined }, { id: 'osm-health', o: undefined, v: false }]);
  assert.equal(back.d, '2024-03-01');
  assert.equal(decodeState('#z=abc&d=bad')?.z, undefined);
  assert.equal(decodeState(''), null);
});
