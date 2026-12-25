// Small honest TOML 1.0 reader: supports tables, array tables, strings, numbers, dates, arrays,
// and inline tables; returns null on invalid or unsupported syntax. MIT

const MAX_DEPTH = 48;

/** Parse a TOML document into a plain object, or null on any syntax error.
 * @param {string} text
 * @returns {Record<string, any> | null} */
export function parseToml(text) {
  if (!text) return null;
  const s = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const len = s.length;
  let i = 0;
  /** @type {Record<string, any>} */
  const root = {};
  /** @type {Record<string, any>} */
  let current = root;
  /** Track tables created explicitly by [header] so duplicates fail. @type {Set<object>} */
  const explicit = new Set();
  /** Track inline tables, which cannot be reopened. @type {Set<object>} */
  const frozen = new Set();

  const skipSpaces = () => {
    while (i < len && (s[i] === ' ' || s[i] === '\t')) i += 1;
  };

  const skipWsAndComments = () => {
    for (;;) {
      while (i < len && (s[i] === ' ' || s[i] === '\t' || s[i] === '\r' || s[i] === '\n')) {
        i += 1;
      }
      if (s[i] === '#') {
        while (i < len && s[i] !== '\n') i += 1;
        continue;
      }
      return;
    }
  };

  const skipLineEnd = () => {
    skipSpaces();
    if (s[i] === '#') {
      while (i < len && s[i] !== '\n') i += 1;
    }
    if (i >= len) return true;
    if (s[i] === '\r' && s[i + 1] === '\n') {
      i += 2;
      return true;
    }
    if (s[i] === '\n') {
      i += 1;
      return true;
    }
    return false;
  };

  /** @returns {string | null} */
  const readBasicString = () => {
    const multi = s[i + 1] === '"' && s[i + 2] === '"';
    i += multi ? 3 : 1;
    if (multi) {
      if (s[i] === '\r' && s[i + 1] === '\n') i += 2;
      else if (s[i] === '\n') i += 1;
    }
    let out = '';
    while (i < len) {
      if (multi && s[i] === '"' && s[i + 1] === '"' && s[i + 2] === '"') {
        i += 3;
        while (s[i] === '"' && out.length < len) {
          out += '"';
          i += 1;
        }
        return out;
      }
      const c = s[i];
      if (!multi && (c === '\n' || c === '\r')) return null;
      if (!multi && c === '"') {
        i += 1;
        return out;
      }
      if (c === '\\') {
        i += 1;
        if (i >= len) return null;
        if (multi && (s[i] === ' ' || s[i] === '\t' || s[i] === '\r' || s[i] === '\n')) {
          let sawNl = false;
          while (i < len && (s[i] === ' ' || s[i] === '\t' || s[i] === '\r' || s[i] === '\n')) {
            if (s[i] === '\n') sawNl = true;
            i += 1;
          }
          if (!sawNl) return null;
          continue;
        }
        const e = s[i];
        i += 1;
        if (e === 'b') out += '\b';
        else if (e === 't') out += '\t';
        else if (e === 'n') out += '\n';
        else if (e === 'f') out += '\f';
        else if (e === 'r') out += '\r';
        else if (e === '"' || e === '\\') out += e;
        else if (e === 'u' && i + 4 <= len) {
          const hex = s.slice(i, i + 4);
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) return null;
          out += String.fromCharCode(parseInt(hex, 16));
          i += 4;
        } else if (e === 'U' && i + 8 <= len) {
          const hex = s.slice(i, i + 8);
          if (!/^[0-9a-fA-F]{8}$/.test(hex)) return null;
          const cp = parseInt(hex, 16);
          if (cp > 0x10ffff) return null;
          out += String.fromCodePoint(cp);
          i += 8;
        } else {
          return null;
        }
        continue;
      }
      out += c;
      i += 1;
    }
    return null;
  };

  /** @returns {string | null} */
  const readLiteralString = () => {
    const multi = s[i + 1] === "'" && s[i + 2] === "'";
    i += multi ? 3 : 1;
    if (multi) {
      if (s[i] === '\r' && s[i + 1] === '\n') i += 2;
      else if (s[i] === '\n') i += 1;
    }
    const start = i;
    while (i < len) {
      if (multi && s[i] === "'" && s[i + 1] === "'" && s[i + 2] === "'") {
        let end = i;
        i += 3;
        while (s[i] === "'") {
          end += 1;
          i += 1;
        }
        return s.slice(start, end);
      }
      if (!multi && (s[i] === '\n' || s[i] === '\r')) return null;
      if (!multi && s[i] === "'") {
        const res = s.slice(start, i);
        i += 1;
        return res;
      }
      i += 1;
    }
    return null;
  };

  /** @returns {string | null} */
  const readKeyPart = () => {
    skipSpaces();
    if (i >= len) return null;
    if (s[i] === '"') {
      if (s[i + 1] === '"' && s[i + 2] === '"') return null;
      return readBasicString();
    }
    if (s[i] === "'") {
      if (s[i + 1] === "'" && s[i + 2] === "'") return null;
      return readLiteralString();
    }
    const start = i;
    while (i < len && /[A-Za-z0-9_-]/.test(s[i])) i += 1;
    return i > start ? s.slice(start, i) : null;
  };

  /** @returns {string[] | null} */
  const readKeyPath = () => {
    const first = readKeyPart();
    if (first === null) return null;
    const parts = [first];
    for (;;) {
      skipSpaces();
      if (s[i] !== '.') break;
      i += 1;
      const next = readKeyPart();
      if (next === null) return null;
      parts.push(next);
    }
    return parts;
  };

  /** @param {number} depth @returns {{ ok: boolean, value: any }} */
  const readValue = depth => {
    if (depth > MAX_DEPTH) return { ok: false, value: null };
    skipSpaces();
    if (i >= len) return { ok: false, value: null };
    const c = s[i];
    if (c === '"') {
      const str = readBasicString();
      return str === null ? { ok: false, value: null } : { ok: true, value: str };
    }
    if (c === "'") {
      const str = readLiteralString();
      return str === null ? { ok: false, value: null } : { ok: true, value: str };
    }
    if (c === '[') return readArray(depth + 1);
    if (c === '{') return readInlineTable(depth + 1);
    const start = i;
    while (i < len && !' \t\r\n#,]}'.includes(s[i])) i += 1;
    if (i === start) return { ok: false, value: null };
    let tok = s.slice(start, i);
    // Date-time with space separator (e.g. 2026-03-01 12:30:00)
    if (/^\d{4}-\d{2}-\d{2}$/.test(tok) && s[i] === ' ' && /^\d{2}:\d{2}/.test(s.slice(i + 1, i + 7))) {
      i += 1;
      while (i < len && !' \t\r\n#,]}'.includes(s[i])) i += 1;
      tok = s.slice(start, i);
    }
    return parseAtom(tok);
  };

  /** @param {number} depth @returns {{ ok: boolean, value: any[] }} */
  const readArray = depth => {
    i += 1;
    /** @type {any[]} */
    const arr = [];
    for (;;) {
      skipWsAndComments();
      if (i >= len) return { ok: false, value: [] };
      if (s[i] === ']') {
        i += 1;
        return { ok: true, value: arr };
      }
      const val = readValue(depth);
      if (!val.ok) return { ok: false, value: [] };
      arr.push(val.value);
      skipWsAndComments();
      if (s[i] === ',') {
        i += 1;
        continue;
      }
      if (s[i] === ']') {
        i += 1;
        return { ok: true, value: arr };
      }
      return { ok: false, value: [] };
    }
  };

  /** @param {number} depth @returns {{ ok: boolean, value: Record<string, any> }} */
  const readInlineTable = depth => {
    i += 1;
    /** @type {Record<string, any>} */
    const tbl = {};
    frozen.add(tbl);
    skipSpaces();
    if (s[i] === '}') {
      i += 1;
      return { ok: true, value: tbl };
    }
    for (;;) {
      const path = readKeyPath();
      if (!path) return { ok: false, value: {} };
      skipSpaces();
      if (s[i] !== '=') return { ok: false, value: {} };
      i += 1;
      const val = readValue(depth);
      if (!val.ok) return { ok: false, value: {} };
      if (!assignPath(tbl, path, val.value, frozen)) return { ok: false, value: {} };
      skipSpaces();
      if (s[i] === ',') {
        i += 1;
        skipSpaces();
        continue;
      }
      if (s[i] === '}') {
        i += 1;
        return { ok: true, value: tbl };
      }
      return { ok: false, value: {} };
    }
  };

  let sawAny = false;
  for (;;) {
    skipWsAndComments();
    if (i >= len) break;
    if (s[i] === '[') {
      const isArr = s[i + 1] === '[';
      i += isArr ? 2 : 1;
      const path = readKeyPath();
      if (!path) return null;
      skipSpaces();
      if (isArr) {
        if (s[i] !== ']' || s[i + 1] !== ']') return null;
        i += 2;
      } else {
        if (s[i] !== ']') return null;
        i += 1;
      }
      if (!skipLineEnd()) return null;
      const target = openTable(root, path, isArr, explicit, frozen);
      if (!target) return null;
      current = target;
      sawAny = true;
      continue;
    }
    const path = readKeyPath();
    if (!path) return null;
    skipSpaces();
    if (s[i] !== '=') return null;
    i += 1;
    const val = readValue(0);
    if (!val.ok) return null;
    if (!skipLineEnd()) return null;
    if (!assignPath(current, path, val.value, frozen)) return null;
    sawAny = true;
  }
  return sawAny ? root : null;
}

/** Parse a bare TOML value (boolean, number, or date/time string).
 * @param {string} tok
 * @returns {{ ok: boolean, value: any }} */
function parseAtom(tok) {
  if (tok === 'true') return { ok: true, value: true };
  if (tok === 'false') return { ok: true, value: false };
  if (/^\d{4}-\d{2}-\d{2}(?:[Tt ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:[Zz]|[+-]\d{2}:\d{2})?)?$/.test(tok)) {
    return { ok: true, value: tok };
  }
  if (/^\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(tok)) return { ok: true, value: tok };
  if (/^[+-]?(?:inf|nan)$/.test(tok)) return { ok: true, value: tok };
  if (/^0x[0-9a-fA-F](?:_?[0-9a-fA-F])*$/.test(tok)) {
    return { ok: true, value: parseInt(tok.replace(/_/g, ''), 16) };
  }
  if (/^0o[0-7](?:_?[0-7])*$/.test(tok)) {
    return { ok: true, value: parseInt(tok.slice(2).replace(/_/g, ''), 8) };
  }
  if (/^0b[01](?:_?[01])*$/.test(tok)) {
    return { ok: true, value: parseInt(tok.slice(2).replace(/_/g, ''), 2) };
  }
  if (/^[+-]?(?:0|[1-9](?:_?[0-9])*)$/.test(tok)) {
    return { ok: true, value: Number(tok.replace(/_/g, '')) };
  }
  const dec = '[+-]?(?:0|[1-9](?:_?[0-9])*)';
  const frac = '\\.[0-9](?:_?[0-9])*';
  const exp = '[eE][+-]?[0-9](?:_?[0-9])*';
  const floatRx = new RegExp(`^${dec}(?:${frac}(?:${exp})?|${exp})$`);
  if (floatRx.test(tok)) {
    const n = Number(tok.replace(/_/g, ''));
    if (Number.isFinite(n)) return { ok: true, value: n };
  }
  return { ok: false, value: null };
}

/** Assign a dotted key path inside a table, rejecting collisions.
 * @param {Record<string, any>} target
 * @param {string[]} path
 * @param {any} value
 * @param {Set<object>} frozen
 * @returns {boolean} */
function assignPath(target, path, value, frozen) {
  let obj = target;
  for (let k = 0; k < path.length - 1; k += 1) {
    const key = path[k];
    if (!Object.prototype.hasOwnProperty.call(obj, key)) {
      obj[key] = {};
    }
    const next = obj[key];
    if (!next || typeof next !== 'object' || Array.isArray(next) || frozen.has(next)) return false;
    obj = next;
  }
  const last = path[path.length - 1];
  if (Object.prototype.hasOwnProperty.call(obj, last)) return false;
  obj[last] = value;
  return true;
}

/** Navigate to or create a [table] or [[array.of.tables]] header.
 * @param {Record<string, any>} root
 * @param {string[]} path
 * @param {boolean} isArr
 * @param {Set<object>} explicit
 * @param {Set<object>} frozen
 * @returns {Record<string, any> | null} */
function openTable(root, path, isArr, explicit, frozen) {
  let obj = root;
  for (let k = 0; k < path.length - 1; k += 1) {
    const key = path[k];
    if (!Object.prototype.hasOwnProperty.call(obj, key)) {
      obj[key] = {};
    }
    let next = obj[key];
    if (Array.isArray(next)) {
      if (!next.length) return null;
      next = next[next.length - 1];
    }
    if (!next || typeof next !== 'object' || frozen.has(next)) return null;
    obj = next;
  }
  const last = path[path.length - 1];
  if (isArr) {
    if (!Object.prototype.hasOwnProperty.call(obj, last)) {
      obj[last] = [];
    }
    if (!Array.isArray(obj[last])) return null;
    /** @type {Record<string, any>} */
    const item = {};
    obj[last].push(item);
    return item;
  }
  if (!Object.prototype.hasOwnProperty.call(obj, last)) {
    obj[last] = {};
  }
  const tbl = obj[last];
  if (!tbl || typeof tbl !== 'object' || Array.isArray(tbl) || explicit.has(tbl) || frozen.has(tbl)) {
    return null;
  }
  explicit.add(tbl);
  return tbl;
}
