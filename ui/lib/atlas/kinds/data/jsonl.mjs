// Reads JSON Lines (.jsonl / .ndjson) files: record count, field schema, and sample records. MIT
import { clean, clip, compactTable, count, formatNum, parseJson } from '../shared/util.mjs';

const MAX_LINES = 20000;
const MAX_SAMPLE = 15;

/** Summarize a JSON value's short type name.
 * @param {any} v
 * @returns {string} */
function kindOf(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  return typeof v;
}

/** @param {{ text: string, name: string }} file */
export function read({ text, name }) {
  const rawLines = text.split(/\r?\n/);
  /** @type {any[]} */
  const records = [];
  let badLines = 0;
  let scanned = 0;

  for (const raw of rawLines) {
    const line = raw.trim();
    if (!line) continue;
    scanned += 1;
    if (scanned > MAX_LINES) break;
    const val = parseJson(line);
    if (val === null && line !== 'null') {
      badLines += 1;
    } else {
      records.push(val);
    }
  }
  if (!records.length || records.length < badLines) return null;

  const objects = records.filter(r => r && typeof r === 'object' && !Array.isArray(r));
  const kind = objects.length === records.length ? 'Objects'
    : records.every(Array.isArray) ? 'Arrays'
    : objects.length > 0 ? 'Mixed' : 'Values';

  /** @type {Array<[string, string]>} */
  const facts = [
    ['Records', count(records.length, 'record')],
    ['Kind', kind]
  ];
  if (badLines > 0) facts.push(['Unreadable lines', count(badLines, 'line')]);

  /** @type {any[]} */
  const parts = [];
  if (objects.length > 0) {
    /** @type {Map<string, { n: number, types: Set<string>, min: number, max: number, sample: string }>} */
    const fields = new Map();
    for (const obj of objects) {
      for (const [k, v] of Object.entries(obj)) {
        let info = fields.get(k);
        if (!info) {
          info = { n: 0, types: new Set(), min: Infinity, max: -Infinity, sample: '' };
          fields.set(k, info);
        }
        info.n += 1;
        info.types.add(kindOf(v));
        if (typeof v === 'number' && Number.isFinite(v)) {
          if (v < info.min) info.min = v;
          if (v > info.max) info.max = v;
        } else if (!info.sample && v !== null && typeof v !== 'object') {
          info.sample = clip(String(v), 36);
        }
      }
    }
    facts.push(['Fields', count(fields.size, 'field')]);
    const fieldRows = [...fields.entries()].map(([k, info]) => {
      const types = [...info.types].join(', ');
      const detail = info.types.size === 1 && info.types.has('number')
        ? (info.min === info.max ? formatNum(info.min) : `${formatNum(info.min)} to ${formatNum(info.max)}`)
        : info.sample;
      return [clean(k), `${info.n} of ${objects.length}`, types, detail];
    });
    const schemaTbl = compactTable(['Field', 'Present', 'Type', 'Example'], fieldRows);
    if (schemaTbl) parts.push({ name: 'Fields', table: schemaTbl });

    const previewCols = [...fields.entries()]
      .filter(([, info]) => !info.types.has('object') && !info.types.has('array'))
      .sort((a, b) => b[1].n - a[1].n)
      .slice(0, 5)
      .map(([k]) => k);
    if (previewCols.length) {
      const sampleRows = objects.slice(0, MAX_SAMPLE).map(obj => previewCols.map(c => {
        const v = obj[c];
        return v === undefined || v === null ? '' : clip(String(v), 40);
      }));
      const sampleTbl = compactTable(previewCols, sampleRows);
      if (sampleTbl) {
        parts.push({
          name: objects.length > MAX_SAMPLE ? `First ${MAX_SAMPLE} records` : 'Records',
          table: sampleTbl
        });
      }
    }
  } else {
    const items = records.slice(0, 30).map(r => clip(JSON.stringify(r), 70));
    parts.push({ name: 'Records', list: items });
  }

  return { name, facts, parts };
}
