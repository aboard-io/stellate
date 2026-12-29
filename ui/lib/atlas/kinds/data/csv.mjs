// Reads CSV and TSV files: column types, numeric ranges or top word values, and first rows. MIT
import { clean, clip, count, formatNum } from '../shared/util.mjs';

/** @import { Fact, Part, Read } from '../shared/util.mjs' */

const MAX_PREVIEW_ROWS = 20;
const MAX_SCAN_ROWS = 50000;

/** Parse CSV or TSV text linearly with RFC 4180 quoting.
 * @param {string} text
 * @param {string} sep
 * @returns {string[][]} */
function parseDelimited(text, sep) {
  /** @type {string[][]} */
  const rows = [];
  /** @type {string[]} */
  let row = [];
  let field = '';
  let inQuotes = false;
  let i = 0;
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const len = src.length;
  while (i < len) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i += 2;
        } else {
          inQuotes = false;
          i += 1;
        }
      } else {
        field += c;
        i += 1;
      }
      continue;
    }
    if (c === '"' && field === '') {
      inQuotes = true;
      i += 1;
      continue;
    }
    if (c === sep) {
      row.push(field);
      field = '';
      i += 1;
      continue;
    }
    if (c === '\r' || c === '\n') {
      if (c === '\r' && src[i + 1] === '\n') i += 1;
      row.push(field);
      field = '';
      if (row.some(cell => cell.trim() !== '')) rows.push(row);
      row = [];
      if (rows.length >= MAX_SCAN_ROWS) break;
      i += 1;
      continue;
    }
    field += c;
    i += 1;
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    if (row.some(cell => cell.trim() !== '')) rows.push(row);
  }
  return rows;
}

/** Check if a cell looks like a clean finite number.
 * @param {string} s
 * @returns {number | null} */
function asNumber(s) {
  const t = s.trim();
  if (!t) return null;
  if (!/^-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** Summarize one column across data rows.
 * @param {string[][]} rows
 * @param {number} col
 * @returns {{ type: string, summary: string, numeric: boolean }} */
function summarizeColumn(rows, col) {
  let nonEmpty = 0;
  let numCount = 0;
  let boolCount = 0;
  let dateCount = 0;
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  /** @type {Map<string, number>} */
  const freq = new Map();

  for (const r of rows) {
    const raw = (r[col] || '').trim();
    if (!raw) continue;
    nonEmpty += 1;
    const n = asNumber(raw);
    if (n !== null) {
      numCount += 1;
      if (n < min) min = n;
      if (n > max) max = n;
      sum += n;
    } else if (/^(true|false|yes|no)$/i.test(raw)) {
      boolCount += 1;
    } else if (/^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2})?/.test(raw)) {
      dateCount += 1;
    }
    const val = clean(raw);
    if (freq.size < 500 || freq.has(val)) {
      freq.set(val, (freq.get(val) || 0) + 1);
    }
  }

  if (!nonEmpty) return { type: 'Empty', summary: 'all empty', numeric: false };
  const missing = rows.length - nonEmpty;
  const missNote = missing > 0 ? `, ${missing} empty` : '';

  if (numCount === nonEmpty) {
    const avg = sum / numCount;
    const range = min === max ? formatNum(min) : `${formatNum(min)} to ${formatNum(max)}`;
    const detail = min === max ? range : `${range}, avg ${formatNum(avg)}`;
    return { type: 'Number', summary: detail + missNote, numeric: true };
  }
  if (dateCount === nonEmpty) {
    const dates = [...freq.keys()].sort();
    const span = dates[0] === dates[dates.length - 1]
      ? dates[0]
      : `${dates[0]} to ${dates[dates.length - 1]}`;
    return { type: 'Date', summary: span + missNote, numeric: false };
  }
  const type = boolCount === nonEmpty ? 'Boolean'
    : numCount > 0 && numCount < nonEmpty ? 'Mixed' : 'Text';
  const top = [...freq.entries()].sort((a, b) => b[1] - a[1]);
  if (top.length === nonEmpty && nonEmpty > 4) {
    return { type, summary: `${count(nonEmpty, 'unique value')}${missNote}`, numeric: false };
  }
  const shown = top.slice(0, 3).map(([v, c]) => (c > 1 ? `${clip(v, 24)} (${c})` : clip(v, 24)));
  const extra = top.length > 3 ? `, +${top.length - 3} more` : '';
  return { type, summary: shown.join(', ') + extra + missNote, numeric: false };
}

/** @type {Read} */
export function read({ text, name }) {
  const isTsv = name.toLowerCase().endsWith('.tsv');
  const sep = isTsv ? '\t' : ',';
  const rows = parseDelimited(text, sep);
  const [first, ...data] = rows;
  if (!first || !data.length) return null;
  const header = first.map((h, idx) => clean(h) || `Column ${idx + 1}`);
  if (header.length < 2) return null;
  // Check that rows look reasonably tabular (not prose with stray commas)
  const matching = data.filter(r => r.length === header.length).length;
  if (matching < Math.ceil(data.length / 2)) return null;

  const summaries = header.map((colName, idx) => ({
    name: colName,
    ...summarizeColumn(data, idx)
  }));
  const emptyCells = data.reduce(
    (acc, r) => acc + header.filter((_, idx) => !(r[idx] || '').trim()).length,
    0
  );

  /** @type {Fact[]} */
  const facts = [
    ['Format', isTsv ? 'TSV' : 'CSV'],
    ['Rows', count(data.length, 'row')],
    ['Columns', count(header.length, 'column')]
  ];
  if (emptyCells > 0) facts.push(['Empty cells', count(emptyCells, 'cell')]);

  const colRows = summaries.map(s => [clip(s.name, 40), s.type, s.summary]);
  const preview = data.slice(0, MAX_PREVIEW_ROWS).map(r => header.map((_, i) => clip(r[i] || '', 48)));

  /** @type {Part[]} */
  const parts = [
    { name: 'Columns', table: { names: ['Column', 'Type', 'Values'], rows: colRows } },
    {
      name: data.length > MAX_PREVIEW_ROWS ? `First ${MAX_PREVIEW_ROWS} rows` : 'Rows',
      table: { names: header.map(h => clip(h, 28)), right: summaries.map(s => s.numeric), rows: preview }
    }
  ];

  return { name, facts, parts };
}
