// Reads Makefiles and .mk files: default target, targets with dependencies, variables, includes. MIT
import { before, clean, clip, compactTable, count } from '../shared/util.mjs';

/** @import { Fact, Match, Part, Read } from '../shared/util.mjs' */

const SPECIAL = new Set([
  '.PHONY', '.SUFFIXES', '.DEFAULT', '.PRECIOUS', '.INTERMEDIATE',
  '.SECONDARY', '.SECONDEXPANSION', '.DELETE_ON_ERROR', '.IGNORE',
  '.LOW_RESOLUTION_TIME', '.SILENT', '.EXPORT_ALL_VARIABLES', '.NOTPARALLEL',
  '.ONESHELL', '.POSIX', '.DEFAULT_GOAL'
]);

/** Join backslash-continued logical lines while keeping recipe tab lines separate.
 * @param {string} text
 * @returns {string[]} */
function joinLines(text) {
  const raw = text.split(/\r?\n/);
  /** @type {string[]} */
  const out = [];
  let buf = '';
  for (const line of raw) {
    if (!buf && line.startsWith('\t')) {
      out.push(line);
      continue;
    }
    if (line.endsWith('\\')) {
      buf += line.slice(0, -1) + ' ';
      continue;
    }
    out.push(buf ? buf + line : line);
    buf = '';
  }
  if (buf) out.push(buf);
  return out;
}

/** @type {Read} */
export function read({ text, name }) {
  const lines = joinLines(text);
  /** @type {Set<string>} */
  const phony = new Set();
  /** @type {Array<{ name: string, deps: string, note: string, cmds: number }>} */
  const targets = [];
  /** @type {Array<[string, string]>} */
  const vars = [];
  /** @type {string[]} */
  const includes = [];
  let defaultGoal = '';
  /** @type {{ name: string, deps: string, note: string, cmds: number } | null} */
  let curTarget = null;

  for (const raw of lines) {
    if (raw.startsWith('\t')) {
      if (curTarget && raw.trim() && !raw.trim().startsWith('#')) curTarget.cmds += 1;
      continue;
    }
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    curTarget = null;

    const inc = /** @type {Match<1> | null} */ (/^-?include\s+(.+)$/.exec(line));
    if (inc) {
      for (const f of clean(inc[1]).split(/\s+/)) {
        if (f && !includes.includes(f)) includes.push(f);
      }
      continue;
    }

    const varMatch = /** @type {Match<1 | 2> | null} */ (/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_.-]*)\s*(?::=|\?=|\+=|=)\s*(.*)$/.exec(line));
    if (varMatch && !line.includes(': ')) {
      const k = varMatch[1];
      const v = clean(before(varMatch[2], '#'));
      if (k === '.DEFAULT_GOAL' && v) defaultGoal = v;
      else if (v && vars.length < 40) vars.push([k, clip(v, 60)]);
      continue;
    }

    const tgtMatch = /** @type {Match<1 | 2> | null} */ (/^([^:=\s][^:=]*?)\s*:(?!=)\s*(.*)$/.exec(line));
    if (!tgtMatch) continue;
    const rawNames = clean(tgtMatch[1]);
    if (!rawNames || rawNames.startsWith('$(')) continue;
    const rhs = tgtMatch[2];
    const docIdx = rhs.indexOf('##');
    const note = docIdx >= 0 ? clean(rhs.slice(docIdx + 2)) : '';
    const depsRaw = before(docIdx >= 0 ? rhs.slice(0, docIdx) : rhs, '#');
    const deps = clean(before(depsRaw, ';'));

    if (rawNames === '.PHONY') {
      for (const p of deps.split(/\s+/)) {
        if (p) phony.add(p);
      }
      continue;
    }
    for (const tName of rawNames.split(/\s+/)) {
      if (!tName || SPECIAL.has(tName)) continue;
      const entry = { name: tName, deps, note, cmds: rhs.includes(';') ? 1 : 0 };
      targets.push(entry);
      curTarget = entry;
      if (!defaultGoal && !tName.startsWith('.') && !tName.includes('%')) {
        defaultGoal = tName;
      }
    }
  }

  if (!targets.length && !vars.length && !includes.length) return null;

  /** @type {Fact[]} */
  const facts = [];
  if (defaultGoal) facts.push(['Default target', defaultGoal]);
  if (targets.length) facts.push(['Targets', count(targets.length, 'target')]);
  if (phony.size) facts.push(['Phony', count(phony.size, 'target')]);
  if (vars.length) facts.push(['Variables', count(vars.length, 'variable')]);
  if (includes.length) facts.push(['Includes', count(includes.length, 'file')]);

  /** @type {Part[]} */
  const parts = [];
  if (targets.length) {
    const rows = targets.map(t => [
      t.name,
      clip(t.deps, 44),
      t.note ? clip(t.note, 56) : (t.cmds ? count(t.cmds, 'command') : '')
    ]);
    const tbl = compactTable(['Target', 'Depends on', 'Notes'], rows);
    if (tbl) parts.push({ name: 'Targets', table: tbl });
  }
  if (vars.length) parts.push({ name: 'Variables', facts: vars });
  if (includes.length) parts.push({ name: 'Includes', list: includes });

  return { name, facts, parts };
}
