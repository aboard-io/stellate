#!/usr/bin/env node
// STELLATE 88 SPL v1 -> v2 Migration Codemod
// Safely rewrites verbose SPL v1 patterns (never modifying comments, string contents, or raw mini-DSL blocks):
//   1. call(f, a, b)             -> f(a, b)
//   2. range(a, b)               -> a..b   (2-arg form only; keeps 3-arg step form)
//   3. h(g(f(x)))                -> x | f | g | h  (single-arg chains depth >= 2)
//   4. "..." + str(x) + "..."    -> f"...{x}..."   (escapes literal { and } as {{ and }})
//
// Usage:
//   node tools/spl-migrate.mjs <file-or-dir...> [--check | --diff | --write]
//
// Note: Do NOT bulk-rewrite ui/spl/ on feature branches; run post-merge with --diff then --write.

import S88L10n from '../ui/lib/l10n/index.js';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW_BLOCKS = new Set(['mangle', 'clipmangle', 'panel', 'rack', 'voice', 'game']);
const SKIP_PIPE_FNS = new Set(['call', 'range', 'list', 'not', 'map', 'filter', 'find', 'any', 'all', 'knobvalue', 'copy', 'state_', 'line_']);
const LOW_PREC_OPS = new Set(['|', '??', 'or', 'and', '==', '!=', '<', '<=', '>', '>=', '..', '..=', '?']);

let SPL = null;
function loadSpl() {
  if (SPL) return SPL;
  const win = {};
  const ctx = vm.createContext({ S88L10n,
    window: win, console, Math, Map, Set, Object, Array, String, Number, Boolean, RegExp, JSON, Error, Promise,
    Uint8Array, Float32Array, Float64Array, Int32Array, Uint32Array, parseInt, parseFloat, isFinite, isNaN,
  });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'ui/os/core/spl.js'), 'utf8'), ctx, { filename: 'ui/os/core/spl.js' });
  SPL = win.S88Spl;
  return SPL;
}

const KEYWORDS = () => new Set(loadSpl().KEYWORDS);

/** Split line into code and trailing `#` comment outside double-quoted strings. */
function splitComment(line) {
  let inStr = false;
  for (let i = 0; i < line.length; ++i) {
    const c = line[i];
    if (inStr) {
      if (c === '\\' && i + 1 < line.length) { ++i; continue; }
      if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') { inStr = true; continue; }
    if (c === '#') return { code: line.slice(0, i), comment: line.slice(i) };
  }
  return { code: line, comment: '' };
}

/** Find matching closing delimiter starting at `openIdx` (respecting strings). */
function findMatch(src, openIdx, openCh, closeCh) {
  let depth = 0, inStr = false;
  for (let i = openIdx; i < src.length; ++i) {
    const c = src[i];
    if (inStr) {
      if (c === '\\' && i + 1 < src.length) { ++i; continue; }
      if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') { inStr = true; continue; }
    if (c === openCh) depth++;
    else if (c === closeCh) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** Split top-level comma-separated argument text. */
function splitArgs(text) {
  const args = [];
  let depth = 0, inStr = false, start = 0;
  for (let i = 0; i < text.length; ++i) {
    const c = text[i];
    if (inStr) {
      if (c === '\\' && i + 1 < text.length) { ++i; continue; }
      if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') { inStr = true; continue; }
    if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) depth--;
    else if (c === ',' && depth === 0) {
      args.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }
  const tail = text.slice(start).trim();
  if (tail || args.length) args.push(tail);
  return args;
}

/** Split top-level `+` terms outside strings and brackets. */
function splitPlus(text) {
  const terms = [];
  let depth = 0, inStr = false, start = 0;
  for (let i = 0; i < text.length; ++i) {
    const c = text[i];
    if (inStr) {
      if (c === '\\' && i + 1 < text.length) { ++i; continue; }
      if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') { inStr = true; continue; }
    if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) depth--;
    else if (c === '+' && depth === 0) {
      terms.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }
  terms.push(text.slice(start).trim());
  return terms;
}

/** Check if an expression has a top-level low-precedence operator needing parens inside `a..b`. */
function needsRangeParens(expr) {
  let depth = 0, inStr = false;
  for (let i = 0; i < expr.length; ++i) {
    const c = expr[i];
    if (inStr) { if (c === '\\' && i + 1 < expr.length) { ++i; continue; } if (c === '"') inStr = false; continue; }
    if (c === '"') { inStr = true; continue; }
    if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) depth--;
    else if (depth === 0) {
      for (const op of LOW_PREC_OPS) {
        if (expr.startsWith(op, i)) {
          if (/^[a-z]+$/.test(op)) {
            const before = i === 0 || !/[A-Za-z0-9_]/.test(expr[i - 1]);
            const after = i + op.length >= expr.length || !/[A-Za-z0-9_]/.test(expr[i + op.length]);
            if (before && after) return true;
          } else {
            return true;
          }
        }
      }
    }
  }
  return false;
}

/** Rewrite `call(f, a, b)` -> `f(a, b)` outside strings. */
function rewriteCall(code, stats, kws) {
  let out = '', i = 0, inStr = false;
  while (i < code.length) {
    const c = code[i];
    if (inStr) {
      out += c;
      if (c === '\\' && i + 1 < code.length) { out += code[i + 1]; i += 2; continue; }
      if (c === '"') inStr = false;
      i++; continue;
    }
    if (c === '"') { inStr = true; out += c; i++; continue; }
    if (code.startsWith('call(', i) && (i === 0 || !/[A-Za-z0-9_.]/.test(code[i - 1]))) {
      const end = findMatch(code, i + 4, '(', ')');
      if (end > i + 4) {
        const inner = code.slice(i + 5, end);
        const args = splitArgs(inner);
        const target = args[0] || '';
        if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(target) && !kws.has(target) && target !== 'call') {
          const rest = args.slice(1).map(a => rewriteCall(a, stats, kws)).join(', ');
          out += `${target}(${rest})`;
          stats.calls++;
          i = end + 1;
          continue;
        }
      }
    }
    out += c; i++;
  }
  return out;
}

/** Rewrite 2-arg `range(a, b)` -> `a..b` outside strings. */
function rewriteRange(code, stats) {
  let out = '', i = 0, inStr = false;
  while (i < code.length) {
    const c = code[i];
    if (inStr) {
      out += c;
      if (c === '\\' && i + 1 < code.length) { out += code[i + 1]; i += 2; continue; }
      if (c === '"') inStr = false;
      i++; continue;
    }
    if (c === '"') { inStr = true; out += c; i++; continue; }
    if (code.startsWith('range(', i) && (i === 0 || !/[A-Za-z0-9_.]/.test(code[i - 1]))) {
      const end = findMatch(code, i + 5, '(', ')');
      if (end > i + 5) {
        const inner = code.slice(i + 6, end);
        const args = splitArgs(inner);
        if (args.length === 2) {
          const a = rewriteRange(args[0], stats);
          const b = rewriteRange(args[1], stats);
          const fa = needsRangeParens(a) ? `(${a})` : a;
          const fb = needsRangeParens(b) ? `(${b})` : b;
          out += `${fa}..${fb}`;
          stats.ranges++;
          i = end + 1;
          continue;
        }
      }
    }
    out += c; i++;
  }
  return out;
}

/** Rewrite `"..." + str(x) + "..."` -> `f"...{x}..."` on an expression string. */
function rewriteFStringExpr(expr, stats) {
  const terms = splitPlus(expr);
  if (terms.length < 2) return expr;
  const isPlainStr = t => /^"(?:\\.|[^"\\])*"$/.test(t);
  const parseStrCall = t => {
    if (!t.startsWith('str(') || !t.endsWith(')')) return null;
    if (findMatch(t, 3, '(', ')') !== t.length - 1) return null;
    const inner = t.slice(4, -1).trim();
    if (!inner || inner.includes('"')) return null;
    return inner;
  };
  let strCount = 0, interpCount = 0;
  const pieces = [];
  for (const t of terms) {
    if (isPlainStr(t)) {
      const inner = t.slice(1, -1).replace(/\{/g, '{{').replace(/\}/g, '}}');
      pieces.push(inner);
      strCount++;
    } else {
      const inner = parseStrCall(t);
      if (inner == null) return expr;
      pieces.push(`{${inner}}`);
      interpCount++;
    }
  }
  if (strCount >= 1 && interpCount >= 1) {
    stats.fstrings++;
    return `f"${pieces.join('')}"`;
  }
  return expr;
}

/** Try to flatten a single-arg nested call chain `h(g(f(x)))` -> `x | f | g | h` (depth >= 2). */
function rewritePipeExpr(expr, stats, kws) {
  const trimmed = expr.trim();
  const stages = [];
  let cur = trimmed;
  for (;;) {
    const m = /^([A-Za-z_][A-Za-z0-9_]*)\s*\(/.exec(cur);
    if (!m) break;
    const fn = m[1];
    if (kws.has(fn) || SKIP_PIPE_FNS.has(fn)) break;
    const openIdx = cur.indexOf('(');
    const closeIdx = findMatch(cur, openIdx, '(', ')');
    if (closeIdx !== cur.length - 1) break;
    const args = splitArgs(cur.slice(openIdx + 1, closeIdx));
    if (args.length !== 1 || /^[A-Za-z_][A-Za-z0-9_]*\s*=[^=]/.test(args[0])) break;
    stages.push(fn);
    cur = args[0];
  }
  if (stages.length < 2) return expr;
  if (cur.includes('?') || cur.includes('|')) return expr;
  stats.pipes++;
  return [cur, ...stages.reverse()].join(' | ');
}

/** Rewrite one code line's RHS expression safely. */
function rewriteLineExpr(code, stats, kws) {
  const lead = /^\s*/.exec(code)[0];
  const body = code.slice(lead.length);
  if (!body) return code;
  // Never rewrite def/dsp/export signatures or command lines (`a.b k=v`)
  if (/^(?:export\s+)?(?:def|dsp|effect|use|knob|line|state|about|control|switch|mark|cube|picture|handle|scope|signal|faceplate|group|meter|automation|lookahead|family|main|live|listen|preset|input|beside)\b/.test(body)) {
    return code;
  }
  let c = rewriteCall(body, stats, kws);
  c = rewriteRange(c, stats);
  // Apply f-string & pipe rewrites strictly on single-expression statement tails
  for (const re of [/^(let\s+(?:[A-Za-z_][A-Za-z0-9_]*|\[[^\]]*\]|\{[^}]*\})\s*=\s*)(.+)$/, /^(return\s+|say\s+|fail\s+)([\s\S]+)$/, /^([A-Za-z_][A-Za-z0-9_]*\s*=\s*)(.+)$/]) {
    const m = re.exec(c);
    if (m) {
      let rhs = rewriteFStringExpr(m[2], stats);
      rhs = rewritePipeExpr(rhs, stats, kws);
      return lead + m[1] + rhs;
    }
  }
  return lead + c;
}

/**
 * Migrate SPL v1 source text to idiomatic SPL v2.
 * @param {string} src
 * @returns {{ output: string, changed: boolean, stats: { calls: number, ranges: number, pipes: number, fstrings: number } }}
 */
export function migrateSource(src) {
  const spl = loadSpl();
  const kws = KEYWORDS();
  const stats = { calls: 0, ranges: 0, pipes: 0, fstrings: 0 };
  const input = String(src ?? '').replace(/\r\n?/g, '\n');
  const lines = input.split('\n');
  const out = [];
  let rawDepth = 0, inRaw = false;

  for (const line of lines) {
    const { code, comment } = splitComment(line);
    const t = code.trim();
    const first = (/^([A-Za-z_][A-Za-z0-9_]*)/.exec(t) || [])[1] || '';
    if (inRaw) {
      if (first === 'end' && t === 'end') {
        if (rawDepth === 0) inRaw = false;
        else rawDepth--;
      }
      out.push(line);
      continue;
    }
    if (RAW_BLOCKS.has(first) && /^\s*(?:mangle|clipmangle|panel|rack|voice)\s+(?:[A-Za-z_]|")/.test(code)) {
      inRaw = true;
      rawDepth = 0;
      out.push(line);
      continue;
    }
    if (!t) { out.push(line); continue; }
    // Keep trailing space before inline comment intact
    const gap = comment ? (/\s+$/.exec(code) || [''])[0] : '';
    const trimmedCode = comment ? code.slice(0, code.length - gap.length) : code;
    const rewritten = rewriteLineExpr(trimmedCode, stats, kws);
    out.push(rewritten + gap + comment);
  }

  let output = out.join('\n');
  // Safety net: verify migrated output parses cleanly if the original parsed cleanly.
  const origOk = spl.parse(input).ok;
  if (origOk && !spl.parse(output).ok) {
    return { output: input, changed: false, stats: { calls: 0, ranges: 0, pipes: 0, fstrings: 0 } };
  }
  return { output, changed: output !== input, stats };
}

/** Produce a compact unified-style diff between original and rewritten source. */
export function diffText(fileLabel, before, after) {
  const a = before.split('\n'), b = after.split('\n');
  const lines = [`--- a/${fileLabel}`, `+++ b/${fileLabel}`];
  const max = Math.max(a.length, b.length);
  for (let i = 0; i < max; ++i) {
    if (a[i] !== b[i]) {
      lines.push(`@@ -${i + 1} +${i + 1} @@`);
      if (a[i] !== undefined) lines.push(`-${a[i]}`);
      if (b[i] !== undefined) lines.push(`+${b[i]}`);
    }
  }
  return lines.join('\n');
}

function collectFiles(targets) {
  const files = [];
  const walk = p => {
    const st = fs.statSync(p);
    if (st.isDirectory()) {
      for (const e of fs.readdirSync(p, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
        walk(path.join(p, e.name));
      }
    } else if (p.endsWith('.spl')) {
      files.push(p);
    }
  };
  for (const t of targets) walk(path.resolve(t));
  return files;
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const args = process.argv.slice(2);
  const mode = args.includes('--write') ? 'write' : args.includes('--check') ? 'check' : 'diff';
  const targets = args.filter(a => !a.startsWith('--'));
  if (!targets.length) {
    console.error('Usage: node tools/spl-migrate.mjs <file-or-dir...> [--check | --diff | --write]');
    process.exit(2);
  }
  const files = collectFiles(targets);
  let changedCount = 0;
  const totals = { calls: 0, ranges: 0, pipes: 0, fstrings: 0 };
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    const res = migrateSource(src);
    if (!res.changed) continue;
    changedCount++;
    for (const k of Object.keys(totals)) totals[k] += res.stats[k];
    const rel = path.relative(process.cwd(), f);
    if (mode === 'write') {
      fs.writeFileSync(f, res.output);
      console.log(`migrated ${rel} (${JSON.stringify(res.stats)})`);
    } else if (mode === 'diff') {
      console.log(diffText(rel, src, res.output));
    } else {
      console.log(`would migrate ${rel} (${JSON.stringify(res.stats)})`);
    }
  }
  if (mode === 'check' && changedCount > 0) {
    console.error(`${changedCount} file(s) need migration (${JSON.stringify(totals)})`);
    process.exit(1);
  }
  if (!changedCount && mode !== 'diff') {
    console.log(`spl-migrate: ${files.length} file(s) already up to date`);
  }
}
