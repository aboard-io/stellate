// Reads .env files: lists variable names only, grouped by comments, and never exposes any value. MIT
import { clean, clip, count } from '../shared/util.mjs';

/** @import { Branch, Fact, Match, Part, Read } from '../shared/util.mjs' */

/** Check whether a value opens a multiline quote so continuation lines are skipped safely.
 * @param {string} val
 * @returns {string} */
function openQuote(val) {
  const t = val.trimStart();
  if (!t) return '';
  const q = t[0];
  if (q !== '"' && q !== "'") return '';
  for (let i = 1; i < t.length; i += 1) {
    if (q === '"' && t[i] === '\\') {
      i += 1;
      continue;
    }
    if (t[i] === q) return '';
  }
  return q;
}

/** @type {Read} */
export function read({ text, name }) {
  const lines = text.split(/\r?\n/);
  /** @type {Array<{ title: string, names: string[] }>} */
  const groups = [];
  /** @type {{ title: string, names: string[] }} */
  let current = { title: '', names: [] };
  /** @type {Set<string>} */
  const seen = new Set();
  let inQuote = '';

  for (const raw of lines) {
    if (inQuote) {
      for (let i = 0; i < raw.length; i += 1) {
        if (inQuote === '"' && raw[i] === '\\') {
          i += 1;
          continue;
        }
        if (raw[i] === inQuote) {
          inQuote = '';
          break;
        }
      }
      continue;
    }
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('#')) {
      const heading = clean(line.replace(/^#+\s*/, ''));
      if (heading && heading.length <= 60 && !heading.includes('=')) {
        if (current.names.length) groups.push(current);
        current = { title: heading, names: [] };
      }
      continue;
    }
    const m = /** @type {Match<1 | 2> | null} */ (/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/.exec(line));
    if (!m) continue;
    const varName = m[1];
    // Inspect the right-hand side only to track multiline quotes; never keep the value.
    inQuote = openQuote(m[2]);
    if (!seen.has(varName)) {
      seen.add(varName);
      current.names.push(varName);
    }
  }
  if (current.names.length) groups.push(current);

  if (!seen.size) return null;

  /** @type {Fact[]} */
  const facts = [
    ['Variables', count(seen.size, 'name')],
    ['Values', 'Hidden']
  ];
  const namedGroups = groups.filter(g => g.title);
  if (namedGroups.length > 1) facts.push(['Sections', count(namedGroups.length, 'section')]);

  /** @type {Part[]} */
  const parts = [];
  if (namedGroups.length > 0 && groups.length > 1) {
    /** @type {Branch[]} */
    const tree = [];
    for (const g of groups) {
      const label = g.title || 'General';
      tree.push([0, clip(label, 56), count(g.names.length, 'name')]);
      for (const n of g.names) tree.push([1, n]);
    }
    parts.push({ name: 'Variable names', tree });
  } else {
    parts.push({ name: 'Variable names', list: [...seen] });
  }

  return { name, facts, parts };
}
