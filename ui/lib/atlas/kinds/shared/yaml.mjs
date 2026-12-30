// Small honest YAML 1.2 reader: supports mappings, sequences, flow and block scalars; returns null on
// features it cannot read reliably (anchors, aliases, merge keys, custom tags, or bad syntax). MIT

const MAX_DEPTH = 48;
const MAX_LINES = 50000;

/** @import { Data, Match, Names } from './util.mjs' */
/** @typedef {{ indent: number, text: string, raw: string }} Line */

/** Strip a YAML comment outside quotes.
 * @param {string} s
 * @returns {string} */
function stripComment(s) {
  let quote = '';
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (quote === "'") {
      if (c === "'") {
        if (s[i + 1] === "'") {
          i += 1;
        } else {
          quote = '';
        }
      }
      continue;
    }
    if (quote === '"') {
      if (c === '\\') {
        i += 1;
      } else if (c === '"') {
        quote = '';
      }
      continue;
    }
    if (c === "'" || c === '"') {
      quote = c;
      continue;
    }
    if (c === '#' && (i === 0 || s[i - 1] === ' ' || s[i - 1] === '\t')) {
      return s.slice(0, i).trimEnd();
    }
  }
  return s.trimEnd();
}

/** Check whether a token begins with an unsupported YAML feature (anchor, alias, tag, complex key).
 * @param {string} s
 * @returns {boolean} */
function isUnsupportedToken(s) {
  if (!s) return false;
  if (s[0] === '&' || s[0] === '*') return true;
  if (s === '?' || s.startsWith('? ')) return true;
  if (s[0] === '!') {
    return !/^!!(str|int|float|bool|null)(\s|$)/.test(s);
  }
  return false;
}

/** Parse a double-quoted YAML string starting at index 0.
 * @param {string} s
 * @returns {{ value: string, end: number } | null} */
function parseDoubleQuoted(s) {
  if (s[0] !== '"') return null;
  let out = '';
  let i = 1;
  while (i < s.length) {
    const c = s[i];
    if (c === '"') return { value: out, end: i + 1 };
    if (c === '\\') {
      i += 1;
      if (i >= s.length) return null;
      const e = s[i];
      if (e === 'n') out += '\n';
      else if (e === 't') out += '\t';
      else if (e === 'r') out += '\r';
      else if (e === '0') out += '\0';
      else if (e === '"' || e === '\\' || e === '/') out += e;
      else if (e === 'u' && i + 4 < s.length) {
        const hex = s.slice(i + 1, i + 5);
        if (!/^[0-9a-fA-F]{4}$/.test(hex)) return null;
        out += String.fromCharCode(parseInt(hex, 16));
        i += 4;
      } else {
        out += e;
      }
      i += 1;
      continue;
    }
    out += c;
    i += 1;
  }
  return null;
}

/** Parse a single-quoted YAML string starting at index 0.
 * @param {string} s
 * @returns {{ value: string, end: number } | null} */
function parseSingleQuoted(s) {
  if (s[0] !== "'") return null;
  let out = '';
  let i = 1;
  while (i < s.length) {
    if (s[i] === "'") {
      if (s[i + 1] === "'") {
        out += "'";
        i += 2;
        continue;
      }
      return { value: out, end: i + 1 };
    }
    out += s[i];
    i += 1;
  }
  return null;
}

/** Find the colon separating a YAML mapping key from its value, or -1.
 * @param {string} s
 * @returns {number} */
function findMapColon(s) {
  if (!s) return -1;
  let i = 0;
  if (s[0] === '"') {
    const q = parseDoubleQuoted(s);
    if (!q) return -1;
    i = q.end;
    while (i < s.length && s[i] === ' ') i += 1;
    return s[i] === ':' && (i + 1 === s.length || s[i + 1] === ' ' || s[i + 1] === '\t') ? i : -1;
  }
  if (s[0] === "'") {
    const q = parseSingleQuoted(s);
    if (!q) return -1;
    i = q.end;
    while (i < s.length && s[i] === ' ') i += 1;
    return s[i] === ':' && (i + 1 === s.length || s[i + 1] === ' ' || s[i + 1] === '\t') ? i : -1;
  }
  if (s[0] === '[' || s[0] === '{') return -1;
  let quote = '';
  for (; i < s.length; i += 1) {
    const c = s[i];
    if (quote) {
      if (c === '\\' && quote === '"') i += 1;
      else if (c === quote) quote = '';
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      continue;
    }
    if (c === ':' && (i + 1 === s.length || s[i + 1] === ' ' || s[i + 1] === '\t')) {
      return i;
    }
  }
  return -1;
}

/** Parse a scalar value per YAML 1.2 Core Schema.
 * @param {string} raw
 * @returns {{ ok: boolean, value: Data }} */
function parseScalar(raw) {
  const s = raw.trim();
  if (!s) return { ok: true, value: null };
  if (isUnsupportedToken(s)) return { ok: false, value: null };
  let tag = '';
  let body = s;
  const tagMatch = /** @type {Match<1> | null} */ (/^!!(str|int|float|bool|null)(?:\s+(.*))?$/.exec(s));
  if (tagMatch) {
    tag = tagMatch[1];
    body = (tagMatch[2] || '').trim();
  }
  if (body[0] === '"') {
    const q = parseDoubleQuoted(body);
    if (!q || body.slice(q.end).trim()) return { ok: false, value: null };
    return { ok: true, value: q.value };
  }
  if (body[0] === "'") {
    const q = parseSingleQuoted(body);
    if (!q || body.slice(q.end).trim()) return { ok: false, value: null };
    return { ok: true, value: q.value };
  }
  if (body[0] === '[' || body[0] === '{') {
    const flow = parseFlow(body, 0, 0);
    if (!flow || body.slice(flow.end).trim()) return { ok: false, value: null };
    return { ok: true, value: flow.value };
  }
  if (tag === 'str') return { ok: true, value: body };
  if (body === 'null' || body === 'Null' || body === 'NULL' || body === '~') {
    return { ok: true, value: null };
  }
  if (body === 'true' || body === 'True' || body === 'TRUE') return { ok: true, value: true };
  if (body === 'false' || body === 'False' || body === 'FALSE') return { ok: true, value: false };
  if (/^[-+]?(?:0|[1-9][0-9]*)$/.test(body)) return { ok: true, value: Number(body) };
  if (/^0x[0-9a-fA-F]+$/.test(body)) return { ok: true, value: parseInt(body, 16) };
  if (/^0o[0-7]+$/.test(body)) return { ok: true, value: parseInt(body.slice(2), 8) };
  if (/^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)(?:[eE][-+]?[0-9]+)?$/.test(body)) {
    const num = Number(body);
    if (Number.isFinite(num)) return { ok: true, value: num };
  }
  return { ok: true, value: body };
}

/** Parse a flow sequence or flow mapping starting at index pos.
 * @param {string} s
 * @param {number} pos
 * @param {number} depth
 * @returns {{ value: Data, end: number } | null} */
function parseFlow(s, pos, depth) {
  if (depth > MAX_DEPTH) return null;
  let i = skipWs(s, pos);
  if (i >= s.length) return null;
  const c = s[i];
  if (c === '[') return parseFlowSeq(s, i, depth + 1);
  if (c === '{') return parseFlowMap(s, i, depth + 1);
  if (c === '"') {
    const q = parseDoubleQuoted(s.slice(i));
    return q ? { value: q.value, end: i + q.end } : null;
  }
  if (c === "'") {
    const q = parseSingleQuoted(s.slice(i));
    return q ? { value: q.value, end: i + q.end } : null;
  }
  const start = i;
  while (i < s.length && !',]}'.includes(s.charAt(i))) {
    if (s[i] === ':' && (i + 1 >= s.length || ' ,]}\t'.includes(s.charAt(i + 1)))) break;
    i += 1;
  }
  const raw = s.slice(start, i).trim();
  if (!raw) return null;
  const sc = parseScalar(raw);
  return sc.ok ? { value: sc.value, end: i } : null;
}

/** @param {string} s @param {number} i @returns {number} */
function skipWs(s, i) {
  while (i < s.length && (s[i] === ' ' || s[i] === '\t' || s[i] === '\n' || s[i] === '\r')) i += 1;
  return i;
}

/** @param {string} s @param {number} start @param {number} depth @returns {{ value: Data[], end: number } | null} */
function parseFlowSeq(s, start, depth) {
  /** @type {Data[]} */
  const out = [];
  let i = skipWs(s, start + 1);
  if (s[i] === ']') return { value: out, end: i + 1 };
  while (i < s.length) {
    const item = parseFlow(s, i, depth);
    if (!item) return null;
    out.push(item.value);
    i = skipWs(s, item.end);
    if (s[i] === ',') {
      i = skipWs(s, i + 1);
      if (s[i] === ']') return { value: out, end: i + 1 };
      continue;
    }
    if (s[i] === ']') return { value: out, end: i + 1 };
    return null;
  }
  return null;
}

/** @param {string} s @param {number} start @param {number} depth @returns {{ value: Names, end: number } | null} */
function parseFlowMap(s, start, depth) {
  /** @type {Names} */
  const out = {};
  let i = skipWs(s, start + 1);
  if (s[i] === '}') return { value: out, end: i + 1 };
  while (i < s.length) {
    const key = parseFlow(s, i, depth);
    if (!key) return null;
    const k = String(key.value);
    if (k === '<<') return null;
    i = skipWs(s, key.end);
    if (s[i] !== ':') return null;
    i = skipWs(s, i + 1);
    if (s[i] === ',' || s[i] === '}') {
      out[k] = null;
    } else {
      const val = parseFlow(s, i, depth);
      if (!val) return null;
      out[k] = val.value;
      i = skipWs(s, val.end);
    }
    if (s[i] === ',') {
      i = skipWs(s, i + 1);
      if (s[i] === '}') return { value: out, end: i + 1 };
      continue;
    }
    if (s[i] === '}') return { value: out, end: i + 1 };
    return null;
  }
  return null;
}

/** Check whether a flow expression has unclosed brackets or quotes.
 * @param {string} s
 * @returns {number} */
function flowBalance(s) {
  let bal = 0;
  let quote = '';
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (quote === "'") {
      if (c === "'") {
        if (s[i + 1] === "'") i += 1;
        else quote = '';
      }
      continue;
    }
    if (quote === '"') {
      if (c === '\\') i += 1;
      else if (c === '"') quote = '';
      continue;
    }
    if (c === "'" || c === '"') {
      quote = c;
      continue;
    }
    if (c === '[' || c === '{') bal += 1;
    else if (c === ']' || c === '}') bal -= 1;
  }
  return quote ? 1 : bal;
}

/** Parse a mapping key string.
 * @param {string} raw
 * @returns {string | null} */
function parseKey(raw) {
  const s = raw.trim();
  if (!s || isUnsupportedToken(s) || s === '<<') return null;
  if (s[0] === '"') {
    const q = parseDoubleQuoted(s);
    return q && !s.slice(q.end).trim() ? q.value : null;
  }
  if (s[0] === "'") {
    const q = parseSingleQuoted(s);
    return q && !s.slice(q.end).trim() ? q.value : null;
  }
  return s;
}

/** Read a YAML block scalar (| or >) starting after its header line.
 * @param {Line[]} lines
 * @param {number} idx
 * @param {number} parentIndent
 * @param {string} header
 * @returns {{ value: string, next: number } | null} */
function readBlockScalar(lines, idx, parentIndent, header) {
  const m = /^([|>])([1-9])?([-+])?$/.exec(header.trim());
  if (!m) return null;
  const style = m[1];
  const explicitIndent = m[2] ? Number(m[2]) : 0;
  const chomp = m[3] || '';
  let contentIndent = explicitIndent ? parentIndent + explicitIndent : -1;
  /** @type {string[]} */
  const collected = [];
  let i = idx;
  for (let line = lines[i]; line; line = lines[i]) {
    const raw = line.raw;
    const trimmed = raw.trim();
    if (!trimmed) {
      collected.push('');
      i += 1;
      continue;
    }
    const ind = countIndent(raw);
    if (ind < 0) return null;
    if (contentIndent < 0) {
      if (ind <= parentIndent) break;
      contentIndent = ind;
    } else if (ind < contentIndent) {
      break;
    }
    collected.push(raw.slice(contentIndent));
    i += 1;
  }
  let trailing = 0;
  while (collected.length > 0 && collected[collected.length - 1] === '') {
    collected.pop();
    trailing += 1;
  }
  let text = '';
  if (style === '|') {
    text = collected.join('\n');
  } else {
    /** @type {string | undefined} */
    let last;
    for (const cur of collected) {
      if (last === undefined) {
        text = cur;
      } else if (cur === '' || last === '') {
        text += '\n' + cur;
      } else if (cur[0] === ' ' || last[0] === ' ') {
        text += '\n' + cur;
      } else {
        text += ' ' + cur;
      }
      last = cur;
    }
  }
  if (chomp === '+') text += '\n'.repeat(trailing + (collected.length ? 1 : 0));
  else if (chomp === '') text += collected.length ? '\n' : '';
  return { value: text, next: i };
}

/** Count leading spaces; return -1 if a tab is used for indentation.
 * @param {string} raw
 * @returns {number} */
function countIndent(raw) {
  let i = 0;
  while (i < raw.length && raw[i] === ' ') i += 1;
  if (raw[i] === '\t') return -1;
  return i;
}

/** Skip blank and comment-only lines.
 * @param {Line[]} lines
 * @param {number} i
 * @returns {number} */
function skipEmpty(lines, i) {
  while (lines[i]?.text === '') i += 1;
  return i;
}

/** Parse one YAML node starting at lines[i] with minimum indentation.
 * @param {Line[]} lines
 * @param {number} start
 * @param {number} minIndent
 * @param {number} depth
 * @returns {{ value: Data, next: number } | null} */
function parseNode(lines, start, minIndent, depth) {
  if (depth > MAX_DEPTH) return null;
  const i = skipEmpty(lines, start);
  const line = lines[i];
  if (!line || line.indent < minIndent) return { value: null, next: i };
  if (isUnsupportedToken(line.text)) return null;
  if (line.text === '-' || line.text.startsWith('- ')) {
    return parseSeq(lines, i, line.indent, depth + 1);
  }
  if (line.text[0] === '[' || line.text[0] === '{') {
    return parseMultilineFlow(lines, i, depth + 1);
  }
  if (findMapColon(line.text) >= 0) {
    return parseMap(lines, i, line.indent, depth + 1);
  }
  if (/^[|>][1-9]?[-+]?$/.test(line.text)) {
    return readBlockScalar(lines, i + 1, line.indent, line.text);
  }
  const sc = parseScalar(line.text);
  return sc.ok ? { value: sc.value, next: i + 1 } : null;
}

/** Parse a single-line or multiline flow collection.
 * @param {Line[]} lines
 * @param {number} i
 * @param {number} depth
 * @returns {{ value: Data, next: number } | null} */
function parseMultilineFlow(lines, i, depth) {
  let acc = lines[i]?.text ?? '';
  let k = i + 1;
  while (flowBalance(acc) > 0 && k < lines.length) {
    const more = lines[k]?.text;
    if (more) acc += ' ' + more;
    k += 1;
    if (k - i > 2000) return null;
  }
  if (flowBalance(acc) !== 0) return null;
  const parsed = parseFlow(acc, 0, depth);
  if (!parsed || acc.slice(parsed.end).trim()) return null;
  return { value: parsed.value, next: k };
}

/** Parse a block sequence at exact indent.
 * @param {Line[]} lines
 * @param {number} start
 * @param {number} indent
 * @param {number} depth
 * @returns {{ value: Data[], next: number } | null} */
function parseSeq(lines, start, indent, depth) {
  if (depth > MAX_DEPTH) return null;
  /** @type {Data[]} */
  const out = [];
  let i = start;
  while (i < lines.length) {
    i = skipEmpty(lines, i);
    const line = lines[i];
    if (!line || line.indent < indent) break;
    if (line.indent > indent) return null;
    if (line.text !== '-' && !line.text.startsWith('- ')) break;
    const rest = line.text.slice(1).trimStart();
    const restIndent = line.indent + 1 + (line.text.length - 1 - rest.length);
    if (!rest) {
      const nxt = skipEmpty(lines, i + 1);
      if ((lines[nxt]?.indent ?? -1) <= indent) {
        out.push(null);
        i = nxt;
        continue;
      }
      const sub = parseNode(lines, nxt, indent + 1, depth + 1);
      if (!sub) return null;
      out.push(sub.value);
      i = sub.next;
      continue;
    }
    if (isUnsupportedToken(rest)) return null;
    if (/^[|>][1-9]?[-+]?$/.test(rest)) {
      const blk = readBlockScalar(lines, i + 1, indent, rest);
      if (!blk) return null;
      out.push(blk.value);
      i = blk.next;
      continue;
    }
    if (rest[0] === '[' || rest[0] === '{') {
      const virt = [{ indent: restIndent, text: rest, raw: line.raw }, ...lines.slice(i + 1)];
      const flow = parseMultilineFlow(virt, 0, depth + 1);
      if (!flow) return null;
      out.push(flow.value);
      i += flow.next;
      continue;
    }
    if (rest === '-' || rest.startsWith('- ') || findMapColon(rest) >= 0) {
      const subLines = lines.slice();
      subLines[i] = { indent: restIndent, text: rest, raw: ' '.repeat(restIndent) + rest };
      const sub = parseNode(subLines, i, restIndent, depth + 1);
      if (!sub) return null;
      out.push(sub.value);
      i = sub.next;
      continue;
    }
    const sc = parseScalar(rest);
    if (!sc.ok) return null;
    out.push(sc.value);
    i += 1;
  }
  return { value: out, next: i };
}

/** Parse a block mapping at exact indent.
 * @param {Line[]} lines
 * @param {number} start
 * @param {number} indent
 * @param {number} depth
 * @returns {{ value: Names, next: number } | null} */
function parseMap(lines, start, indent, depth) {
  if (depth > MAX_DEPTH) return null;
  /** @type {Names} */
  const out = {};
  let i = start;
  while (i < lines.length) {
    i = skipEmpty(lines, i);
    const line = lines[i];
    if (!line || line.indent < indent) break;
    if (line.indent > indent) return null;
    if (line.text === '-' || line.text.startsWith('- ')) break;
    const colon = findMapColon(line.text);
    if (colon < 0) return null;
    const key = parseKey(line.text.slice(0, colon));
    if (key === null) return null;
    const rest = line.text.slice(colon + 1).trim();
    if (!rest) {
      const nxt = skipEmpty(lines, i + 1);
      const nl = lines[nxt];
      if (!nl) {
        out[key] = null;
        i = nxt;
        continue;
      }
      if (nl.indent > indent) {
        const sub = parseNode(lines, nxt, indent + 1, depth + 1);
        if (!sub) return null;
        out[key] = sub.value;
        i = sub.next;
        continue;
      }
      if (nl.indent === indent && (nl.text === '-' || nl.text.startsWith('- '))) {
        const sub = parseSeq(lines, nxt, indent, depth + 1);
        if (!sub) return null;
        out[key] = sub.value;
        i = sub.next;
        continue;
      }
      out[key] = null;
      i = nxt;
      continue;
    }
    if (isUnsupportedToken(rest)) return null;
    if (/^[|>][1-9]?[-+]?$/.test(rest)) {
      const blk = readBlockScalar(lines, i + 1, indent, rest);
      if (!blk) return null;
      out[key] = blk.value;
      i = blk.next;
      continue;
    }
    if (rest[0] === '[' || rest[0] === '{') {
      const virt = [{ indent: line.indent, text: rest, raw: line.raw }, ...lines.slice(i + 1)];
      const flow = parseMultilineFlow(virt, 0, depth + 1);
      if (!flow) return null;
      out[key] = flow.value;
      i += flow.next;
      continue;
    }
    const sc = parseScalar(rest);
    if (!sc.ok) return null;
    if (typeof sc.value === 'string' && rest[0] !== '"' && rest[0] !== "'") {
      let val = sc.value;
      let k = i + 1;
      for (let more = lines[k]; more && more.text && more.indent > indent; more = lines[k]) {
        if (findMapColon(more.text) >= 0) break;
        if (more.text === '-' || more.text.startsWith('- ')) break;
        val += ' ' + more.text;
        k += 1;
      }
      out[key] = val;
      i = k;
    } else {
      out[key] = sc.value;
      i += 1;
    }
  }
  return { value: out, next: i };
}

/** Parse one YAML document's raw lines.
 * @param {string[]} rawLines
 * @returns {{ ok: boolean, empty: boolean, value: Data }} */
function parseOneDoc(rawLines) {
  /** @type {Line[]} */
  const lines = [];
  for (const raw of rawLines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      lines.push({ indent: 0, text: '', raw });
      continue;
    }
    if (trimmed[0] === '%') {
      if (/^%YAML\s+1\.[12](\s|$)/.test(trimmed)) continue;
      return { ok: false, empty: false, value: null };
    }
    const indent = countIndent(raw);
    if (indent < 0) return { ok: false, empty: false, value: null };
    const text = stripComment(raw.slice(indent));
    lines.push({ indent, text, raw });
  }
  const first = skipEmpty(lines, 0);
  if (first >= lines.length) return { ok: true, empty: true, value: null };
  const node = parseNode(lines, first, 0, 0);
  if (!node) return { ok: false, empty: false, value: null };
  const after = skipEmpty(lines, node.next);
  if (after < lines.length) return { ok: false, empty: false, value: null };
  return { ok: true, empty: false, value: node.value };
}

/** Parse a YAML stream (one or more documents). Returns null if anything cannot be read reliably.
 * @param {string} text
 * @returns {Data[] | null} */
export function parseYamlDocs(text) {
  if (!text) return null;
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rawLines = src.split(/\r?\n/);
  if (rawLines.length > MAX_LINES) return null;
  /** @type {string[][]} */
  const chunks = [];
  /** @type {string[]} */
  let cur = [];
  for (const raw of rawLines) {
    if (/^---(?:\s+(#.*)?)?$/.test(raw)) {
      if (cur.length) chunks.push(cur);
      cur = [];
      continue;
    }
    if (/^\.\.\.(?:\s+(#.*)?)?$/.test(raw)) {
      if (cur.length) chunks.push(cur);
      cur = [];
      continue;
    }
    cur.push(raw);
  }
  if (cur.length) chunks.push(cur);
  /** @type {Data[]} */
  const docs = [];
  for (const chunk of chunks) {
    const res = parseOneDoc(chunk);
    if (!res.ok) return null;
    if (!res.empty) docs.push(res.value);
  }
  return docs.length ? docs : null;
}

/** Parse a single YAML document. Returns null if empty, multi-doc, or unreadable.
 * @param {string} text
 * @returns {Data} */
export function parseYaml(text) {
  const docs = parseYamlDocs(text);
  if (!docs || docs.length !== 1) return null;
  return docs[0] ?? null;
}
