// Reads GeoJSON files: feature counts, geometry breakdown, geographic bounds, and properties. MIT
import { clamp01, clean, clip, compactTable, count, formatNum, isList, isNames, namesIn, parseJson, under } from '../shared/util.mjs';

/** @import { Bar, Data, Fact, Fields, Part, Read } from '../shared/util.mjs' */

const GEO_TYPES = new Set([
  'FeatureCollection', 'Feature', 'Point', 'MultiPoint', 'LineString',
  'MultiLineString', 'Polygon', 'MultiPolygon', 'GeometryCollection'
]);

/** @typedef {{ minLon: number, maxLon: number, minLat: number, maxLat: number, pts: number }} Box */

/** Update geographic bounds from nested GeoJSON coordinate arrays.
 * @param {Data} coords
 * @param {Box} box
 * @param {number} depth */
function walkCoords(coords, box, depth) {
  if (!isList(coords) || depth > 8) return;
  if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
    const lon = coords[0];
    const lat = coords[1];
    if (Number.isFinite(lon) && Number.isFinite(lat)) {
      if (lon < box.minLon) box.minLon = lon;
      if (lon > box.maxLon) box.maxLon = lon;
      if (lat < box.minLat) box.minLat = lat;
      if (lat > box.maxLat) box.maxLat = lat;
      box.pts += 1;
    }
    return;
  }
  for (const child of coords) walkCoords(child, box, depth + 1);
}

/** Walk a geometry object to accumulate bounds and types.
 * @param {Data | undefined} got
 * @param {Box} box
 * @param {Map<string, number>} types
 * @param {number} depth */
function walkGeom(got, box, types, depth) {
  /** @type {Fields<'type' | 'coordinates' | 'geometries'> | null} */
  const geom = namesIn(got);
  if (!geom || depth > 8) return;
  if (typeof geom.type === 'string') {
    types.set(geom.type, (types.get(geom.type) || 0) + 1);
  }
  if (geom.coordinates) walkCoords(geom.coordinates, box, 0);
  if (isList(geom.geometries)) {
    for (const g of geom.geometries) walkGeom(g, box, types, depth + 1);
  }
}

/** Format a lat/lon coordinate cleanly with N/S/E/W.
 * @param {number} lat
 * @param {number} lon
 * @returns {string} */
function fmtLatLon(lat, lon) {
  const ns = lat >= 0 ? `${formatNum(lat, 4)} N` : `${formatNum(-lat, 4)} S`;
  const ew = lon >= 0 ? `${formatNum(lon, 4)} E` : `${formatNum(-lon, 4)} W`;
  return `${ns}, ${ew}`;
}

/** @type {Read} */
export function read({ text, name }) {
  const got = parseJson(text);
  if (!isNames(got)) return null;
  /** @type {Fields<'type' | 'name' | 'features' | 'geometry'>} */
  const g = got;
  if (typeof g.type !== 'string' || !GEO_TYPES.has(g.type)) return null;

  const box = { minLon: Infinity, maxLon: -Infinity, minLat: Infinity, maxLat: -Infinity, pts: 0 };
  /** @type {Map<string, number>} */
  const geomTypes = new Map();
  /** @type {Array<Fields<'geometry' | 'properties'>>} */
  const features = [];

  if (g.type === 'FeatureCollection') {
    if (!isList(g.features)) return null;
    for (const held of g.features) {
      /** @type {Fields<'geometry' | 'properties'> | null} */
      const f = namesIn(held);
      if (!f) continue;
      features.push(f);
      walkGeom(f.geometry, box, geomTypes, 0);
    }
  } else if (g.type === 'Feature') {
    features.push(g);
    walkGeom(g.geometry, box, geomTypes, 0);
  } else {
    walkGeom(g, box, geomTypes, 0);
  }

  /** @type {Fact[]} */
  const facts = [['Type', g.type]];
  if (features.length) facts.push(['Features', count(features.length, 'feature')]);
  if (box.pts > 0) {
    if (box.minLat === box.maxLat && box.minLon === box.maxLon) {
      facts.push(['Location', fmtLatLon(box.minLat, box.minLon)]);
    } else {
      facts.push(['South-west', fmtLatLon(box.minLat, box.minLon)]);
      facts.push(['North-east', fmtLatLon(box.maxLat, box.maxLon)]);
    }
    facts.push(['Points', count(box.pts, 'point')]);
  }

  /** @type {Part[]} */
  const parts = [];
  const sorted = [...geomTypes.entries()].sort((a, b) => b[1] - a[1]);
  if (sorted[0]) {
    const top = sorted[0][1];
    /** @type {Bar[]} */
    const bars = sorted.map(([t, n]) => [t, clamp01(n / top), String(n)]);
    parts.push({ name: 'Geometries', bars });
  }

  if (features.length) {
    /** @type {Map<string, number>} */
    const propFreq = new Map();
    for (const f of features) {
      if (isNames(f.properties)) {
        for (const k of Object.keys(f.properties)) {
          propFreq.set(k, (propFreq.get(k) || 0) + 1);
        }
      }
    }
    const topProps = [...propFreq.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([k]) => k);
    const colNames = ['Geometry', ...topProps];
    const rows = features.slice(0, 25).map(f => {
      const gType = under(f.geometry, 'type');
      const p = namesIn(f.properties) || {};
      return [
        typeof gType === 'string' ? gType : '',
        ...topProps.map(k => (p[k] === null || p[k] === undefined ? '' : clip(String(p[k]), 40)))
      ];
    });
    const tbl = compactTable(colNames, rows);
    if (tbl) parts.push({ name: 'Features', table: tbl });
  }

  const title = typeof g.name === 'string' && clean(g.name) ? clean(g.name) : name;
  return { name: title, facts, parts };
}
