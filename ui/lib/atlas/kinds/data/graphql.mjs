// Reads GraphQL schemas and operations: types, fields, queries, mutations, enums, and unions. MIT
import { clean, clip, compactTable, count } from '../shared/util.mjs';

/** @import { Branch, Fact, Match, Part, Read } from '../shared/util.mjs' */

/** Strip # comments and """ block descriptions while preserving line structure.
 * @param {string} src
 * @returns {string} */
function stripGraphqlNoise(src) {
  let out = '';
  let i = 0;
  const len = src.length;
  while (i < len) {
    if (src[i] === '"' && src[i + 1] === '"' && src[i + 2] === '"') {
      const end = src.indexOf('"""', i + 3);
      i = end < 0 ? len : end + 3;
      out += ' ';
      continue;
    }
    if (src[i] === '"') {
      out += '"';
      i += 1;
      while (i < len && src[i] !== '"') {
        if (src[i] === '\\' && i + 1 < len) {
          out += src.slice(i, i + 2);
          i += 2;
          continue;
        }
        out += src[i];
        i += 1;
      }
      if (src[i] === '"') {
        out += '"';
        i += 1;
      }
      continue;
    }
    if (src[i] === '#') {
      while (i < len && src[i] !== '\n') i += 1;
      continue;
    }
    out += src[i];
    i += 1;
  }
  return out;
}

/** Extract brace-delimited body starting at index of '{'.
 * @param {string} s
 * @param {number} openIdx
 * @returns {{ body: string, end: number }} */
function readBraces(s, openIdx) {
  let depth = 0;
  let inStr = false;
  for (let i = openIdx; i < s.length; i += 1) {
    const c = s[i];
    if (inStr) {
      if (c === '\\') i += 1;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === '{') depth += 1;
    else if (c === '}') {
      depth -= 1;
      if (depth === 0) return { body: s.slice(openIdx + 1, i), end: i + 1 };
    }
  }
  return { body: s.slice(openIdx + 1), end: s.length };
}

/** Parse field definitions inside a GraphQL type/input/interface block.
 * @param {string} body
 * @returns {Array<{ name: string, args: string, type: string }>} */
function parseFields(body) {
  /** @type {Array<{ name: string, args: string, type: string }>} */
  const out = [];
  let i = 0;
  const len = body.length;
  while (i < len) {
    while (i < len && /[\s,]/.test(body.charAt(i))) i += 1;
    if (i >= len) break;
    const nameStart = i;
    while (i < len && /[A-Za-z0-9_]/.test(body.charAt(i))) i += 1;
    const fieldName = body.slice(nameStart, i);
    if (!fieldName) {
      i += 1;
      continue;
    }
    while (i < len && /\s/.test(body.charAt(i))) i += 1;
    let args = '';
    if (body[i] === '(') {
      const aStart = i + 1;
      let pDepth = 1;
      i += 1;
      while (i < len && pDepth > 0) {
        if (body[i] === '(') pDepth += 1;
        else if (body[i] === ')') pDepth -= 1;
        i += 1;
      }
      args = clean(body.slice(aStart, i - 1));
      while (i < len && /\s/.test(body.charAt(i))) i += 1;
    }
    if (body[i] !== ':') continue;
    i += 1;
    while (i < len && /\s/.test(body.charAt(i))) i += 1;
    const typeStart = i;
    while (i < len && /[A-Za-z0-9_[\]!]/.test(body.charAt(i))) i += 1;
    const retType = clean(body.slice(typeStart, i));
    // Skip optional default value or directives until next newline/field
    while (i < len && body[i] !== '\n') {
      if (body[i] === '(') {
        let pDepth = 1;
        i += 1;
        while (i < len && pDepth > 0) {
          if (body[i] === '(') pDepth += 1;
          else if (body[i] === ')') pDepth -= 1;
          i += 1;
        }
        continue;
      }
      i += 1;
    }
    if (retType) out.push({ name: fieldName, args, type: retType });
  }
  return out;
}

/** @type {Read} */
export function read({ text, name }) {
  const src = stripGraphqlNoise(text);
  /** @typedef {{ name: string, args: string, type: string }} GqlField */
  /** @type {Array<{ kind: string, name: string, fields: GqlField[] }>} */
  const types = [];
  /** @type {Array<[string, string]>} */
  const enums = [];
  /** @type {Array<[string, string]>} */
  const unions = [];
  /** @type {string[]} */
  const scalars = [];
  /** @type {string[][]} */
  const ops = [];

  const kindsWord = 'type|input|interface|enum|union|scalar|query|mutation|subscription|fragment';
  const rx = new RegExp(`\\b(?:extend\\s+)?(${kindsWord})\\s+([A-Za-z_][A-Za-z0-9_]*)`, 'g');
  /** @type {Match<1 | 2> | null} */
  let m;
  while ((m = /** @type {Match<1 | 2> | null} */ (rx.exec(src))) !== null) {
    const kind = m[1];
    const defName = m[2];
    const after = m.index + m[0].length;
    if (kind === 'scalar') {
      scalars.push(defName);
      continue;
    }
    if (kind === 'union') {
      const eq = src.indexOf('=', after);
      if (eq >= 0 && eq - after < 80) {
        const lineEnd = src.indexOf('\n', eq);
        const raw = clean(src.slice(eq + 1, lineEnd < 0 ? src.length : lineEnd));
        if (raw) unions.push([defName, raw.replace(/\s*\|\s*/g, ' | ')]);
      }
      continue;
    }
    const brace = src.indexOf('{', after);
    if (brace < 0) continue;
    const { body, end } = readBraces(src, brace);
    rx.lastIndex = end;

    if (kind === 'enum') {
      const vals = body
        .split(/\s+/)
        .map(v => v.trim())
        .filter(v => /^[A-Z_][A-Z0-9_]*$/i.test(v) && !v.startsWith('@'));
      if (vals.length) enums.push([defName, clip(vals.join(', '), 80)]);
      continue;
    }
    if (kind === 'query' || kind === 'mutation' || kind === 'subscription') {
      ops.push([kind.charAt(0).toUpperCase() + kind.slice(1), defName, '', '']);
      continue;
    }
    if (kind === 'fragment') {
      types.push({ kind: 'fragment', name: defName, fields: [] });
      continue;
    }
    const fields = parseFields(body);
    if (defName === 'Query' || defName === 'Mutation' || defName === 'Subscription') {
      for (const f of fields) {
        ops.push([defName, f.name, clip(f.args, 44), f.type]);
      }
    } else {
      types.push({ kind, name: defName, fields });
    }
  }

  if (!types.length && !ops.length && !enums.length && !unions.length && !scalars.length) {
    return null;
  }

  /** @type {Fact[]} */
  const facts = [];
  if (ops.length) facts.push(['Operations', count(ops.length, 'operation')]);
  if (types.length) facts.push(['Types', count(types.length, 'type')]);
  if (enums.length) facts.push(['Enums', count(enums.length, 'enum')]);
  if (unions.length) facts.push(['Unions', count(unions.length, 'union')]);
  if (scalars.length) facts.push(['Scalars', scalars.join(', ')]);

  /** @type {Part[]} */
  const parts = [];
  if (ops.length) {
    const tbl = compactTable(['Kind', 'Name', 'Arguments', 'Returns'], ops);
    if (tbl) parts.push({ name: 'Operations', table: tbl });
  }
  if (types.length) {
    /** @type {Branch[]} */
    const tree = [];
    for (const t of types) {
      const note = t.fields.length ? `${t.kind}, ${count(t.fields.length, 'field')}` : t.kind;
      tree.push([0, t.name, note]);
      for (const f of t.fields) {
        const label = f.args ? `${f.name}(${clip(f.args, 32)})` : f.name;
        tree.push([1, label, f.type]);
      }
    }
    parts.push({ name: 'Types', tree });
  }
  if (enums.length) parts.push({ name: 'Enums', facts: enums });
  if (unions.length) parts.push({ name: 'Unions', facts: unions });

  return { name, facts, parts };
}
