// Reads general TOML files using the honest shared TOML reader when no closer kind fits. MIT
import { parseToml } from '../shared/toml.mjs';
import { clean, clip, count, isList, isNames } from '../shared/util.mjs';

/** @import { Branch, Data, Fact, Fields, Part, Read } from '../shared/util.mjs' */

/** Format a scalar TOML value cleanly.
 * @param {Data | undefined} v
 * @returns {string} */
function scalarText(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') return clip(v, 80);
  return '';
}

/** Append nested TOML keys to a tree array.
 * @param {Data} obj
 * @param {number} depth
 * @param {Branch[]} out */
function toTree(obj, depth, out) {
  if (depth > 6 || out.length >= 350) return;
  if (isList(obj)) {
    obj.forEach((item, idx) => {
      if (out.length >= 350) return;
      if (isNames(item)) {
        const called = item['name'];
        const label = typeof called === 'string' ? called : `Item ${idx + 1}`;
        out.push([depth, clip(label, 60)]);
        toTree(item, depth + 1, out);
      } else {
        const s = scalarText(item);
        if (s) out.push([depth, s]);
      }
    });
    return;
  }
  if (!isNames(obj)) return;
  for (const [k, v] of Object.entries(obj)) {
    if (out.length >= 350) return;
    const key = clean(k);
    if (!key) continue;
    if (isList(v)) {
      if (!v.length) continue;
      if (v.every(x => !isNames(x) && !isList(x)) && v.length <= 5) {
        out.push([depth, key, clip(v.map(scalarText).filter(Boolean).join(', '), 70)]);
      } else {
        out.push([depth, key, count(v.length, 'item')]);
        toTree(v, depth + 1, out);
      }
    } else if (isNames(v)) {
      const keys = Object.keys(v);
      if (!keys.length) continue;
      out.push([depth, key, count(keys.length, 'field')]);
      toTree(v, depth + 1, out);
    } else {
      const s = scalarText(v);
      if (s) out.push([depth, key, s]);
    }
  }
}

/** Render one top-level TOML table or array-of-tables as a sheet part.
 * @param {string} key
 * @param {Data} val
 * @returns {Part | null} */
function sectionPart(key, val) {
  const title = clean(key);
  if (!title) return null;
  if (isList(val)) {
    if (!val.length) return null;
    if (val.every(x => !isNames(x) && !isList(x))) {
      const items = val.map(scalarText).filter(Boolean);
      return items.length ? { name: title, list: items } : null;
    }
    if (val.every(isNames)) {
      /** @type {string[]} */
      const cols = [];
      for (const item of val) {
        for (const k of Object.keys(item)) {
          if (!cols.includes(k) && !isNames(item[k]) && !isList(item[k])) cols.push(k);
        }
      }
      if (cols.length >= 1 && cols.length <= 6) {
        const rows = val.map(item => cols.map(c => scalarText(item[c])));
        if (rows.some(r => r.some(Boolean))) {
          return { name: title, table: { names: cols, rows } };
        }
      }
    }
    /** @type {Branch[]} */
    const tree = [];
    toTree(val, 0, tree);
    return tree.length ? { name: title, tree } : null;
  }
  if (isNames(val)) {
    const entries = Object.entries(val);
    if (!entries.length) return null;
    const flat = entries.every(([, v]) => !isNames(v) && !isList(v));
    if (flat) {
      /** @type {Array<[string, string]>} */
      const rows = entries
        .map(([k, v]) => /** @type {[string, string]} */ ([clean(k), scalarText(v)]))
        .filter(([k, v]) => k && v);
      return rows.length ? { name: title, facts: rows } : null;
    }
    /** @type {Branch[]} */
    const tree = [];
    toTree(val, 0, tree);
    return tree.length ? { name: title, tree } : null;
  }
  return null;
}

/** @type {Read} */
export function read({ text, name }) {
  /** @type {Fields<'title' | 'name' | 'description'> | null} */
  const doc = parseToml(text);
  if (!doc) return null;
  const entries = Object.entries(doc);
  if (!entries.length) return null;

  const title = typeof doc.title === 'string' && clean(doc.title) ? clean(doc.title)
    : typeof doc.name === 'string' && clean(doc.name) ? clean(doc.name) : name;
  const about = typeof doc.description === 'string' ? clean(doc.description) : '';

  /** @type {Fact[]} */
  const facts = [];
  /** @type {Array<[string, string]>} */
  const extra = [];
  /** @type {Part[]} */
  const parts = [];

  for (const [k, v] of entries) {
    if ((k === 'title' || k === 'name') && title === clean(String(v))) continue;
    if (k === 'description' && about) continue;
    if (isNames(v) || isList(v)) {
      const p = sectionPart(k, v);
      if (p) parts.push(p);
    } else {
      const s = scalarText(v);
      if (clean(k) && s) {
        if (facts.length < 6) facts.push([clean(k), s]);
        else extra.push([clean(k), s]);
      }
    }
  }
  if (extra.length) parts.unshift({ name: 'Settings', facts: extra });
  if (!facts.length && !parts.length && !about) return null;
  return { name: title, ...(about ? { about } : {}), facts, parts };
}
