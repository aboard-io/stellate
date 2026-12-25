// Reads INI, .cfg, and .conf files: sections and key-value settings. MIT
import { clean, clip, count } from '../shared/util.mjs';

/** Strip an inline ; or # comment outside quotes.
 * @param {string} val
 * @returns {string} */
function cleanValue(val) {
  let quote = '';
  for (let i = 0; i < val.length; i += 1) {
    const c = val[i];
    if (quote) {
      if (c === quote) quote = '';
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      continue;
    }
    if ((c === '#' || c === ';') && i > 0 && (val[i - 1] === ' ' || val[i - 1] === '\t')) {
      return clean(val.slice(0, i)).replace(/^['"]|['"]$/g, '');
    }
  }
  return clean(val).replace(/^['"]|['"]$/g, '');
}

/** @param {{ text: string, name: string }} file */
export function read({ text, name }) {
  const trimmedStart = text.trimStart();
  if (!trimmedStart || trimmedStart[0] === '{' || trimmedStart[0] === '<') return null;

  const lines = text.split(/\r?\n/);
  /** @type {Array<{ title: string, entries: Array<[string, string]> }>} */
  const sections = [];
  /** @type {{ title: string, entries: Array<[string, string]> }} */
  let cur = { title: '', entries: [] };
  let totalSettings = 0;
  let badLines = 0;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith(';')) continue;
    if (line.startsWith('[') && line.endsWith(']') && line.length > 2) {
      if (cur.entries.length) sections.push(cur);
      cur = { title: clean(line.slice(1, -1)), entries: [] };
      continue;
    }
    const eq = line.indexOf('=');
    const col = line.indexOf(':');
    const sep = eq > 0 && (col < 0 || eq < col) ? eq : col;
    if (sep <= 0) {
      badLines += 1;
      continue;
    }
    const key = clean(line.slice(0, sep));
    if (!key || !/^[A-Za-z0-9_.\- /]+$/.test(key)) {
      badLines += 1;
      continue;
    }
    const val = cleanValue(line.slice(sep + 1));
    cur.entries.push([key, clip(val, 72)]);
    totalSettings += 1;
  }
  if (cur.entries.length) sections.push(cur);

  if (!totalSettings || badLines > totalSettings) return null;

  const namedSections = sections.filter(s => s.title);
  /** @type {Array<[string, string]>} */
  const facts = [];
  if (namedSections.length) facts.push(['Sections', count(namedSections.length, 'section')]);
  facts.push(['Settings', count(totalSettings, 'setting')]);

  /** @type {any[]} */
  const parts = [];
  if (sections.length <= 6) {
    for (const sec of sections) {
      parts.push({ name: sec.title || 'General', facts: sec.entries });
    }
  } else {
    /** @type {Array<[number, string, string?]>} */
    const tree = [];
    for (const sec of sections) {
      tree.push([0, sec.title || 'General', count(sec.entries.length, 'setting')]);
      for (const [k, v] of sec.entries) tree.push([1, k, v || undefined]);
    }
    parts.push({ name: 'Sections', tree });
  }

  return { name, facts, parts };
}
