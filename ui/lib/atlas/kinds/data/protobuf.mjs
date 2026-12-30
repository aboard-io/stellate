// Reads Protocol Buffer (.proto) files: syntax, package, services, RPCs, messages, and enums. MIT
import { clean, clip, compactTable, count } from '../shared/util.mjs';

/** @import { Branch, Fact, Match, Part, Read } from '../shared/util.mjs' */

/** Remove // and block comments while keeping strings intact.
 * @param {string} src
 * @returns {string} */
function stripProtoComments(src) {
  let out = '';
  let i = 0;
  let quote = '';
  const len = src.length;
  while (i < len) {
    const c = src[i];
    if (quote) {
      out += c;
      if (c === '\\' && i + 1 < len) {
        out += src[i + 1];
        i += 2;
        continue;
      }
      if (c === quote) quote = '';
      i += 1;
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      out += c;
      i += 1;
      continue;
    }
    if (c === '/' && src[i + 1] === '/') {
      i += 2;
      while (i < len && src[i] !== '\n') i += 1;
      continue;
    }
    if (c === '/' && src[i + 1] === '*') {
      i += 2;
      while (i + 1 < len && !(src[i] === '*' && src[i + 1] === '/')) i += 1;
      i = i + 1 < len ? i + 2 : len;
      out += ' ';
      continue;
    }
    out += c;
    i += 1;
  }
  return out;
}

/** Read matching braces starting at openIdx.
 * @param {string} s
 * @param {number} openIdx
 * @returns {{ body: string, end: number }} */
function readBlock(s, openIdx) {
  let depth = 0;
  let quote = '';
  for (let i = openIdx; i < s.length; i += 1) {
    const c = s[i];
    if (quote) {
      if (c === '\\') i += 1;
      else if (c === quote) quote = '';
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === '{') depth += 1;
    else if (c === '}') {
      depth -= 1;
      if (depth === 0) return { body: s.slice(openIdx + 1, i), end: i + 1 };
    }
  }
  return { body: s.slice(openIdx + 1), end: s.length };
}

/** Parse a message body recursively into tree rows.
 * @param {string} body
 * @param {number} depth
 * @param {Branch[]} tree
 * @param {Array<[string, string]>} enums */
function parseMessageBody(body, depth, tree, enums) {
  if (depth > 8) return;
  let i = 0;
  const len = body.length;
  while (i < len) {
    while (i < len && /[\s;]/.test(body.charAt(i))) i += 1;
    if (i >= len) break;
    const rest = body.slice(i);
    const subMsg = /** @type {Match<1> | null} */ (/^message\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{/.exec(rest));
    if (subMsg) {
      const blk = readBlock(body, i + subMsg[0].length - 1);
      tree.push([depth, subMsg[1], 'message']);
      parseMessageBody(blk.body, depth + 1, tree, enums);
      i = blk.end;
      continue;
    }
    const subEnum = /** @type {Match<1> | null} */ (/^enum\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{/.exec(rest));
    if (subEnum) {
      const blk = readBlock(body, i + subEnum[0].length - 1);
      const vals = parseEnumValues(blk.body);
      if (vals.length) enums.push([subEnum[1], clip(vals.join(', '), 80)]);
      i = blk.end;
      continue;
    }
    const oneof = /** @type {Match<1> | null} */ (/^oneof\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{/.exec(rest));
    if (oneof) {
      const blk = readBlock(body, i + oneof[0].length - 1);
      tree.push([depth, oneof[1], 'oneof']);
      parseMessageBody(blk.body, depth + 1, tree, enums);
      i = blk.end;
      continue;
    }
    const semi = body.indexOf(';', i);
    if (semi < 0) break;
    const stmt = clean(body.slice(i, semi));
    i = semi + 1;
    if (!stmt || /^(option|reserved|extensions|extend)\b/.test(stmt)) continue;
    const mapField = /** @type {Match<1 | 2 | 3 | 4> | null} */ (/^map<\s*([^,>]+)\s*,\s*([^>]+)\s*>\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(\d+)/.exec(stmt));
    if (mapField) {
      tree.push([depth, mapField[3], `map ${clean(mapField[1])} -> ${clean(mapField[2])} (#${mapField[4]})`]);
      continue;
    }
    const fld = /** @type {Match<2 | 3 | 4> | null} */ (/^(?:(repeated|optional|required)\s+)?([A-Za-z0-9_.]+)\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(\d+)/
      .exec(stmt));
    if (fld) {
      const mod = fld[1] ? fld[1] + ' ' : '';
      tree.push([depth, fld[3], `${mod}${fld[2]} (#${fld[4]})`]);
    }
  }
}

/** Extract enum value names from an enum block body.
 * @param {string} body
 * @returns {string[]} */
function parseEnumValues(body) {
  /** @type {string[]} */
  const vals = [];
  for (const seg of body.split(';')) {
    const m = /** @type {Match<1> | null} */ (/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*-?\d+/.exec(seg));
    if (m && m[1] !== 'option') vals.push(m[1]);
  }
  return vals;
}

/** @type {Read} */
export function read({ text, name }) {
  const src = stripProtoComments(text);
  const syntaxMatch = /** @type {Match<1> | null} */ (/\bsyntax\s*=\s*["']([^"']+)["']\s*;/.exec(src));
  const editionMatch = /** @type {Match<1> | null} */ (/\bedition\s*=\s*["']([^"']+)["']\s*;/.exec(src));
  const pkgMatch = /** @type {Match<1> | null} */ (/\bpackage\s+([A-Za-z0-9_.]+)\s*;/.exec(src));

  /** @type {string[]} */
  const imports = [];
  const impRx = /\bimport\s+(?:(?:public|weak)\s+)?["']([^"']+)["']\s*;/g;
  /** @type {Match<1> | null} */
  let im;
  while ((im = /** @type {Match<1> | null} */ (impRx.exec(src))) !== null) imports.push(im[1]);

  /** @type {string[][]} */
  const rpcs = [];
  /** @type {Branch[]} */
  const messageTree = [];
  /** @type {Array<[string, string]>} */
  const enums = [];
  let serviceCount = 0;
  let messageCount = 0;

  let i = 0;
  const len = src.length;
  while (i < len) {
    while (i < len && /[\s;]/.test(src.charAt(i))) i += 1;
    if (i >= len) break;
    const rest = src.slice(i);
    const svc = /** @type {Match<1> | null} */ (/^service\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{/.exec(rest));
    if (svc) {
      serviceCount += 1;
      const blk = readBlock(src, i + svc[0].length - 1);
      const rpcPat = '\\brpc\\s+([A-Za-z_][A-Za-z0-9_]*)\\s*\\(\\s*(stream\\s+)?([A-Za-z0-9_.]+)'
        + '\\s*\\)\\s*returns\\s*\\(\\s*(stream\\s+)?([A-Za-z0-9_.]+)\\s*\\)';
      const rpcRx = new RegExp(rpcPat, 'g');
      /** @type {Match<1 | 3 | 5> | null} */
      let rm;
      while ((rm = /** @type {Match<1 | 3 | 5> | null} */ (rpcRx.exec(blk.body))) !== null) {
        const req = (rm[2] ? 'stream ' : '') + rm[3];
        const res = (rm[4] ? 'stream ' : '') + rm[5];
        rpcs.push([svc[1], rm[1], req, res]);
      }
      i = blk.end;
      continue;
    }
    const msg = /** @type {Match<1> | null} */ (/^message\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{/.exec(rest));
    if (msg) {
      messageCount += 1;
      const blk = readBlock(src, i + msg[0].length - 1);
      const startLen = messageTree.length;
      messageTree.push([0, msg[1]]);
      parseMessageBody(blk.body, 1, messageTree, enums);
      const fields = messageTree.slice(startLen + 1).filter(r => r[0] === 1).length;
      if (fields) messageTree[startLen] = [0, msg[1], count(fields, 'field')];
      i = blk.end;
      continue;
    }
    const enm = /** @type {Match<1> | null} */ (/^enum\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{/.exec(rest));
    if (enm) {
      const blk = readBlock(src, i + enm[0].length - 1);
      const vals = parseEnumValues(blk.body);
      if (vals.length) enums.push([enm[1], clip(vals.join(', '), 80)]);
      i = blk.end;
      continue;
    }
    const semi = src.indexOf(';', i);
    const brace = src.indexOf('{', i);
    if (brace >= 0 && (semi < 0 || brace < semi)) {
      i = readBlock(src, brace).end;
    } else if (semi >= 0) {
      i = semi + 1;
    } else {
      break;
    }
  }

  if (!syntaxMatch && !editionMatch && !pkgMatch && !serviceCount && !messageCount && !enums.length) {
    return null;
  }

  /** @type {Fact[]} */
  const facts = [];
  if (syntaxMatch) facts.push(['Syntax', syntaxMatch[1]]);
  else if (editionMatch) facts.push(['Edition', editionMatch[1]]);
  if (pkgMatch) facts.push(['Package', pkgMatch[1]]);
  if (serviceCount) facts.push(['Services', count(serviceCount, 'service')]);
  if (messageCount) facts.push(['Messages', count(messageCount, 'message')]);
  if (enums.length) facts.push(['Enums', count(enums.length, 'enum')]);
  if (imports.length) facts.push(['Imports', count(imports.length, 'import')]);

  /** @type {Part[]} */
  const parts = [];
  if (rpcs.length) {
    const tbl = compactTable(['Service', 'Method', 'Request', 'Response'], rpcs);
    if (tbl) parts.push({ name: 'Services', table: tbl });
  }
  if (messageTree.length) parts.push({ name: 'Messages', tree: messageTree });
  if (enums.length) parts.push({ name: 'Enums', facts: enums });
  if (imports.length) parts.push({ name: 'Imports', list: imports });

  return { name: pkgMatch ? pkgMatch[1] : name, facts, parts };
}
