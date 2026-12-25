// Shared helpers for atlas kind readers: safe JSON, JSONC, text cleanup, and formatting. MIT

/** Collapse whitespace into single spaces and trim.
 * @param {string} s
 * @returns {string} */
export function clean(s) {
  return String(s).replace(/\s+/g, ' ').trim();
}

/** Pluralize a count with its unit word.
 * @param {number} n
 * @param {string} one
 * @param {string} [many]
 * @returns {string} */
export function count(n, one, many) {
  const word = n === 1 ? one : (many || one + 's');
  return formatInt(n) + ' ' + word;
}

/** Format an integer with comma grouping.
 * @param {number} n
 * @returns {string} */
export function formatInt(n) {
  if (!Number.isFinite(n)) return '0';
  return Math.round(n).toLocaleString('en-US');
}

/** Format a number cleanly without noisy trailing zeros.
 * @param {number} n
 * @param {number} [places]
 * @returns {string} */
export function formatNum(n, places = 2) {
  if (!Number.isFinite(n)) return '0';
  if (Number.isInteger(n)) return formatInt(n);
  const s = n.toFixed(places).replace(/\.?0+$/, '');
  return s === '-0' ? '0' : s;
}

/** Clamp a ratio into [0, 1] for sheet bars.
 * @param {number} v
 * @returns {number} */
export function clamp01(v) {
  if (!Number.isFinite(v) || v <= 0) return 0;
  if (v >= 1) return 1;
  return v;
}

/** Parse strict JSON without throwing.
 * @param {string} text
 * @returns {any} */
export function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Parse JSON with // and block comments and trailing commas (for tsconfig).
 * @param {string} text
 * @returns {any} */
export function parseJsonc(text) {
  let out = '';
  let i = 0;
  let inStr = false;
  const len = text.length;
  while (i < len) {
    const c = text[i];
    if (inStr) {
      out += c;
      if (c === '\\' && i + 1 < len) {
        out += text[i + 1];
        i += 2;
        continue;
      }
      if (c === '"') inStr = false;
      i += 1;
      continue;
    }
    if (c === '"') {
      inStr = true;
      out += c;
      i += 1;
      continue;
    }
    if (c === '/' && text[i + 1] === '/') {
      i += 2;
      while (i < len && text[i] !== '\n') i += 1;
      continue;
    }
    if (c === '/' && text[i + 1] === '*') {
      i += 2;
      while (i + 1 < len && !(text[i] === '*' && text[i + 1] === '/')) i += 1;
      i = i + 1 < len ? i + 2 : len;
      continue;
    }
    out += c;
    i += 1;
  }
  const cleaned = stripTrailingCommas(out);
  return parseJson(cleaned);
}

/** Remove commas right before } or ] outside strings.
 * @param {string} s
 * @returns {string} */
function stripTrailingCommas(s) {
  let out = '';
  let i = 0;
  let inStr = false;
  const len = s.length;
  while (i < len) {
    const c = s[i];
    if (inStr) {
      out += c;
      if (c === '\\' && i + 1 < len) {
        out += s[i + 1];
        i += 2;
        continue;
      }
      if (c === '"') inStr = false;
      i += 1;
      continue;
    }
    if (c === '"') {
      inStr = true;
      out += c;
      i += 1;
      continue;
    }
    if (c === ',') {
      let j = i + 1;
      while (j < len && /\s/.test(s[j])) j += 1;
      if (s[j] === '}' || s[j] === ']') {
        i += 1;
        continue;
      }
    }
    out += c;
    i += 1;
  }
  return out;
}

/** Drop columns where every row is empty.
 * @param {string[]} names
 * @param {string[][]} rows
 * @param {boolean[]} [right]
 * @returns {{ names: string[], rows: string[][], right?: boolean[] } | null} */
export function compactTable(names, rows, right) {
  if (!rows.length) return null;
  const keep = [];
  for (let i = 0; i < names.length; i += 1) {
    if (rows.some(r => r[i])) keep.push(i);
  }
  if (!keep.length) return null;
  /** @type {{ names: string[], rows: string[][], right?: boolean[] }} */
  const out = {
    names: keep.map(i => names[i]),
    rows: rows.map(r => keep.map(i => r[i] || ''))
  };
  if (right) out.right = keep.map(i => Boolean(right[i]));
  return out;
}

/** Truncate long text cleanly with an ellipsis.
 * @param {string} s
 * @param {number} [max]
 * @returns {string} */
export function clip(s, max = 90) {
  const t = clean(s);
  if (t.length <= max) return t;
  return t.slice(0, max - 1).trimEnd() + '\u2026';
}

/** Format a duration in seconds as human words.
 * @param {number} secs
 * @returns {string} */
export function formatDuration(secs) {
  if (!Number.isFinite(secs) || secs < 0) return '';
  const total = Math.round(secs);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
  if (m > 0) return s > 0 ? `${m}m ${s}s` : `${m}m`;
  return `${s}s`;
}

/** Build a relative file path sibling to the current file.
 * @param {string} filePath
 * @param {string} rel
 * @returns {string} */
export function resolveRel(filePath, rel) {
  if (!rel || /^[a-z]+:/i.test(rel) || rel.startsWith('/')) return '';
  const dir = filePath.includes('/') ? filePath.slice(0, filePath.lastIndexOf('/')) : '';
  const parts = dir ? dir.split('/') : [];
  for (const seg of rel.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') {
      if (!parts.length) return '';
      parts.pop();
    } else {
      parts.push(seg);
    }
  }
  return parts.join('/');
}
