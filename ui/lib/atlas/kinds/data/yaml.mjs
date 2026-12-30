// Reads general YAML files using the honest shared YAML reader when no closer kind fits. MIT
import { parseYamlDocs } from '../shared/yaml.mjs';
import { clean, clip, count, isList, isNames, under } from '../shared/util.mjs';

/** @import { Branch, Data, Fact, Fields, Part, Read } from '../shared/util.mjs' */

/** Format a scalar YAML value cleanly for display.
 * @param {Data | undefined} v
 * @returns {string} */
function scalarText(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') return clip(v, 80);
  return '';
}

/** Flatten a nested YAML value into tree entries.
 * @param {Data} val
 * @param {number} depth
 * @param {Branch[]} out */
function toTree(val, depth, out) {
  if (depth > 6 || out.length >= 350) return;
  if (isList(val)) {
    val.forEach((item, idx) => {
      if (out.length >= 350) return;
      if (isNames(item)) {
        const { name, id } = /** @type {Fields<'name' | 'id'>} */ (item);
        const label = typeof name === 'string' ? name : typeof id === 'string' ? id : `Item ${idx + 1}`;
        out.push([depth, clip(label, 60)]);
        for (const [k, v] of Object.entries(item)) {
          if ((k === 'name' && label === name) || (k === 'id' && label === id)) continue;
          pushEntry(k, v, depth + 1, out);
        }
      } else if (isList(item)) {
        out.push([depth, `Item ${idx + 1}`, count(item.length, 'item')]);
        toTree(item, depth + 1, out);
      } else {
        const s = scalarText(item);
        if (s) out.push([depth, s]);
      }
    });
    return;
  }
  if (isNames(val)) {
    for (const [k, v] of Object.entries(val)) {
      pushEntry(k, v, depth, out);
    }
  }
}

/** Push one key/value entry into a tree list.
 * @param {string} key
 * @param {Data} val
 * @param {number} depth
 * @param {Branch[]} out */
function pushEntry(key, val, depth, out) {
  if (out.length >= 350) return;
  const k = clean(key);
  if (!k) return;
  if (isList(val)) {
    if (!val.length) return;
    const allScalar = val.every(x => !isNames(x) && !isList(x));
    if (allScalar && val.length <= 5) {
      const joined = val.map(scalarText).filter(Boolean).join(', ');
      if (joined) out.push([depth, k, clip(joined, 70)]);
      return;
    }
    out.push([depth, k, count(val.length, 'item')]);
    toTree(val, depth + 1, out);
    return;
  }
  if (isNames(val)) {
    const keys = Object.keys(val);
    if (!keys.length) return;
    out.push([depth, k, count(keys.length, 'field')]);
    toTree(val, depth + 1, out);
    return;
  }
  const s = scalarText(val);
  if (s) out.push([depth, k, s]);
}

/** Build a part for one top-level YAML key.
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
      const f = [];
      for (const [k, v] of entries) {
        const s = scalarText(v);
        if (clean(k) && s) f.push([clean(k), s]);
      }
      return f.length ? { name: title, facts: f } : null;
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
  const docs = parseYamlDocs(text);
  if (!docs || !docs.length) return null;
  const [first] = docs;

  if (docs.length > 1) {
    /** @type {Branch[]} */
    const tree = [];
    docs.forEach((doc, idx) => {
      const called = under(doc, 'name');
      const label = typeof called === 'string' ? called : `Document ${idx + 1}`;
      tree.push([0, clip(label, 60)]);
      toTree(doc, 1, tree);
    });
    if (!tree.length) return null;
    return {
      name,
      facts: [['Documents', count(docs.length, 'document')]],
      parts: [{ name: 'Documents', tree }]
    };
  }

  if (isList(first)) {
    const part = sectionPart('Items', first);
    if (!part) return null;
    return { name, facts: [['Items', count(first.length, 'item')]], parts: [part] };
  }
  if (!isNames(first)) return null;
  /** @type {Fields<'name' | 'title' | 'description'>} */
  const doc = first;

  const entries = Object.entries(doc);
  if (!entries.length) return null;

  const title = typeof doc.name === 'string' && clean(doc.name) ? clean(doc.name)
    : typeof doc.title === 'string' && clean(doc.title) ? clean(doc.title) : name;
  const about = typeof doc.description === 'string' ? clean(doc.description) : '';

  /** @type {Fact[]} */
  const facts = [];
  /** @type {Array<[string, string]>} */
  const extraScalars = [];
  /** @type {Part[]} */
  const parts = [];

  for (const [k, v] of entries) {
    if ((k === 'name' && title === clean(String(v))) || (k === 'title' && title === clean(String(v)))) {
      continue;
    }
    if (k === 'description' && about) continue;
    if (isNames(v) || isList(v)) {
      const part = sectionPart(k, v);
      if (part) parts.push(part);
    } else {
      const s = scalarText(v);
      if (clean(k) && s) {
        if (facts.length < 6) facts.push([clean(k), s]);
        else extraScalars.push([clean(k), s]);
      }
    }
  }
  if (extraScalars.length) parts.unshift({ name: 'Settings', facts: extraScalars });
  if (!facts.length && !parts.length && !about) return null;

  return { name: title, ...(about ? { about } : {}), facts, parts };
}
