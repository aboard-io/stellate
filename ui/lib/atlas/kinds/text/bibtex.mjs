// Reads BibTeX (.bib) bibliographies: entry counts, year span, type bars, and works table. MIT
import { clamp01, clean, clip, compactTable, count } from '../shared/util.mjs';

/** @import { Bar, Fact, Part, Read, Words } from '../shared/util.mjs' */

/** Remove outer BibTeX braces or quotes and collapse whitespace.
 * @param {string} raw
 * @returns {string} */
function cleanBibVal(raw) {
  return clean(raw.replace(/[{}]/g, ''));
}

/** Shorten an author list to the first author's surname (+ et al. if multiple).
 * @param {string} raw
 * @returns {string} */
function shortAuthor(raw) {
  const list = raw.split(/\s+and\s+/i).map(s => cleanBibVal(s)).filter(Boolean);
  const [first] = list;
  if (!first) return '';
  const comma = first.indexOf(',');
  const surname = comma > 0 ? first.slice(0, comma).trim() : (first.split(/\s+/).pop() || first);
  return list.length > 1 ? `${surname} et al.` : surname;
}

/** Read a balanced {...} or "..." field value starting at index pos.
 * @param {string} s
 * @param {number} pos
 * @returns {{ value: string, next: number }} */
function readBibValue(s, pos) {
  let i = pos;
  while (i < s.length && /\s/.test(s.charAt(i))) i += 1;
  if (s[i] === '{') {
    let depth = 1;
    const start = i + 1;
    i += 1;
    while (i < s.length && depth > 0) {
      if (s[i] === '{') depth += 1;
      else if (s[i] === '}') depth -= 1;
      i += 1;
    }
    return { value: s.slice(start, depth === 0 ? i - 1 : i), next: i };
  }
  if (s[i] === '"') {
    const start = i + 1;
    let depth = 0;
    i += 1;
    while (i < s.length) {
      if (s[i] === '{') depth += 1;
      else if (s[i] === '}' && depth > 0) depth -= 1;
      else if (s[i] === '"' && depth === 0) return { value: s.slice(start, i), next: i + 1 };
      i += 1;
    }
    return { value: s.slice(start), next: s.length };
  }
  const start = i;
  while (i < s.length && !/[,}\r\n]/.test(s.charAt(i))) i += 1;
  return { value: s.slice(start, i), next: i };
}

/** @typedef {Words<'title' | 'author' | 'editor' | 'year' | 'journal' | 'booktitle' | 'publisher'>} BibFields */

/** Parse fields inside a single BibTeX entry body.
 * @param {string} body
 * @returns {BibFields} */
function parseFields(body) {
  /** @type {BibFields} */
  const fields = {};
  let i = 0;
  // Skip citation key up to first comma
  const firstComma = body.indexOf(',');
  if (firstComma < 0) return fields;
  i = firstComma + 1;
  while (i < body.length) {
    while (i < body.length && /[\s,]/.test(body.charAt(i))) i += 1;
    if (i >= body.length) break;
    const kStart = i;
    while (i < body.length && /[A-Za-z0-9_-]/.test(body.charAt(i))) i += 1;
    const key = body.slice(kStart, i).toLowerCase();
    while (i < body.length && /\s/.test(body.charAt(i))) i += 1;
    if (!key || body[i] !== '=') {
      i += 1;
      continue;
    }
    const val = readBibValue(body, i + 1);
    fields[key] = cleanBibVal(val.value);
    i = val.next;
  }
  return fields;
}

/** @type {Read} */
export function read({ text, name }) {
  /** @type {Array<{ type: string, year: string, author: string, title: string, venue: string }>} */
  const entries = [];
  /** @type {Map<string, number>} */
  const byType = new Map();
  /** @type {number[]} */
  const years = [];

  let i = 0;
  const len = text.length;
  while (i < len) {
    const at = text.indexOf('@', i);
    if (at < 0) break;
    let j = at + 1;
    while (j < len && /[A-Za-z]/.test(text.charAt(j))) j += 1;
    const rawType = text.slice(at + 1, j).toLowerCase();
    while (j < len && /\s/.test(text.charAt(j))) j += 1;
    const open = text[j];
    const close = open === '{' ? '}' : open === '(' ? ')' : '';
    if (!rawType || !close) {
      i = at + 1;
      continue;
    }
    let depth = 1;
    let k = j + 1;
    while (k < len && depth > 0) {
      if (text[k] === open) depth += 1;
      else if (text[k] === close) depth -= 1;
      k += 1;
    }
    const body = text.slice(j + 1, depth === 0 ? k - 1 : k);
    i = k;
    if (rawType === 'comment' || rawType === 'preamble' || rawType === 'string') continue;

    const fields = parseFields(body);
    const title = fields.title || '';
    const author = fields.author || fields.editor || '';
    const year = (fields.year || '').replace(/[^0-9]/g, '').slice(0, 4);
    const venue = fields.journal || fields.booktitle || fields.publisher || '';
    if (!title && !author && !year) continue;
    const label = rawType.charAt(0).toUpperCase() + rawType.slice(1);
    byType.set(label, (byType.get(label) || 0) + 1);
    if (year.length === 4) years.push(Number(year));
    entries.push({ type: label, year, author: shortAuthor(author), title, venue });
  }

  if (!entries.length) return null;

  /** @type {Fact[]} */
  const facts = [['Entries', count(entries.length, 'entry', 'entries')]];
  if (years.length) {
    const minY = Math.min(...years);
    const maxY = Math.max(...years);
    facts.push(['Years', minY === maxY ? String(minY) : `${minY} to ${maxY}`]);
  }
  facts.push(['Types', count(byType.size, 'type')]);

  /** @type {Part[]} */
  const parts = [];
  const rows = entries.map(e => [
    e.year,
    clip(e.author, 28),
    clip(e.title, 60),
    clip(e.venue, 36),
    e.type
  ]);
  const tbl = compactTable(
    ['Year', 'Author', 'Title', 'Venue', 'Type'],
    rows,
    [true, false, false, false, false]
  );
  if (tbl) parts.push({ name: 'Works', table: tbl });

  const sorted = [...byType.entries()].sort((a, b) => b[1] - a[1]);
  if (sorted[0] && sorted.length > 1) {
    const top = sorted[0][1];
    /** @type {Bar[]} */
    const bars = sorted.map(([t, n]) => [t, clamp01(n / top), String(n)]);
    parts.push({ name: 'By type', bars });
  }

  return { name, facts, parts };
}
