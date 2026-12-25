// Small tools for reading Stellate's names, numbers and tables. MIT

/** @typedef {{text:string, name:string, path:string}} File */
/** @param {string} text */
export function json(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** @param {any} value @returns {any[]} */
export function list(value) {
  return Array.isArray(value) ? value : [];
}

/** @param {any} value */
export function word(value) {
  if (Number.isFinite(value)) return String(value);
  if (typeof value !== 'string' || value === 'none' || /[{}]/.test(value)) return '';
  return value.trim().replaceAll('—', ',');
}

/** @param {any} value */
export function title(value) {
  const s = word(value).replace(/[-_]/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** @param {any[]} items @param {string} [gap] */
export function join(items, gap = ', ') {
  return items.map(word).filter(Boolean).join(gap);
}

/** @param {any} n @param {string} unit */
export function count(n, unit) {
  return Number.isFinite(n) ? n + ' ' + unit : '';
}

/** @param {any} low @param {any} high */
export function range(low, high) {
  return word(low) && word(high) ? join([low, high], ' to ') : '';
}

/** Leave out empty rows and columns. @param {string} name @param {string[]} names
 * @param {any[][]} data @param {number[]} [numbers] */
export function table(name, names, data, numbers = []) {
  const rows = data.map(row => row.map(word)).filter(row => row[0]);
  if (!rows.length) return null;
  const cols = names.map((_, i) => i).filter(i => rows.some(row => row[i]));
  return { name, table: {
    names: cols.map(i => names[i]),
    right: cols.map(i => numbers.includes(i)),
    rows: rows.map(row => cols.map(i => row[i] || ''))
  } };
}

/** @param {string} name @param {any[]} items */
export function names(name, items) {
  const values = items.map(word).filter(Boolean);
  return values.length ? { name, list: values } : null;
}

/** @param {string} name @param {any[][]} settings */
export function bars(name, settings) {
  const rows = settings.filter(([key, n]) => word(key) && Number.isFinite(n) && n >= 0 && n <= 1);
  rows.sort((a, b) => b[1] - a[1]);
  return rows.length ? { name, bars: rows.map(([k, n, v]) => [word(k), n, word(v)]) } : null;
}

/** @param {any} name @param {any} description @param {any[][]} fields @param {any[]} blocks */
export function sheet(name, description, fields, blocks) {
  const about = word(description);
  const parts = blocks.filter(Boolean);
  const facts = fields.filter(([k, v]) => word(k) && word(v)).map(([k, v, path]) =>
    path ? [word(k), word(v), path] : [word(k), word(v)]);
  if (!word(name) || !(facts.length || parts.length || about)) return null;
  return { name: word(name), about, facts, parts };
}

/** @param {import('./spl.mjs').Script} source @param {string} id */
export function command(source, id) {
  return source.commands.find(c => c.word === id && !c.deep);
}

/** @param {any} value @returns {any[]} */
export function args(value) {
  return list(value?.args);
}
