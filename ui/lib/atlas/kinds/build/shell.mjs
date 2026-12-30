// Reads shell scripts (.sh, .bash, .zsh): purpose, shell, strict flags, options, and functions. MIT
import { clean, clip, compactTable, count } from '../shared/util.mjs';

/** @import { Fact, Match, Part, Read } from '../shared/util.mjs' */

/** Detect shell interpreter from shebang line.
 * @param {string} firstLine
 * @returns {string} */
function detectShell(firstLine) {
  if (!firstLine.startsWith('#!')) return '';
  const body = clean(firstLine.slice(2));
  const [first = '', second, third] = body.split(/\s+/);
  const bin = first.split('/').pop() || '';
  if (bin === 'env' && second) {
    const target = second === '-S' ? third : second;
    return target ? target.split('/').pop() || '' : '';
  }
  return bin;
}

/** Decode `set -euo pipefail` style safety flags into plain words.
 * @param {string[]} lines
 * @returns {string} */
function detectStrict(lines) {
  /** @type {Set<string>} */
  const modes = new Set();
  for (const raw of lines) {
    const line = raw.trim();
    if (!line.startsWith('set ')) continue;
    const m = /** @type {Match<1> | null} */ (/^set\s+([^#;]+)/.exec(line));
    if (!m) continue;
    const tokens = m[1].trim().split(/\s+/);
    for (const [i, tok] of tokens.entries()) {
      if (tok.startsWith('-') && !tok.startsWith('--')) {
        if (tok.includes('e')) modes.add('exit on error');
        if (tok.includes('u')) modes.add('no unset vars');
        if (tok.includes('o') && tokens[i + 1] === 'pipefail') modes.add('pipefail');
      }
    }
  }
  return [...modes].join(', ');
}

/** @type {Read} */
export function read({ text, name }) {
  const lines = text.split(/\r?\n/);
  const shell = detectShell(lines[0] || '');
  const strict = detectStrict(lines);

  // Leading comment block explains what the script is for
  /** @type {string[]} */
  const headerLines = [];
  let startLine = lines[0]?.startsWith('#!') ? 1 : 0;
  while (lines[startLine]?.trim() === '') startLine += 1;
  for (const line of lines.slice(startLine)) {
    if (headerLines.length === 4) break;
    const trimmed = line.trim();
    if (!trimmed.startsWith('#')) break;
    const body = clean(trimmed.replace(/^#+\s*/, ''));
    if (!body) {
      if (headerLines.length) break;
      continue;
    }
    if (/^[-=*]{3,}$/.test(body)) continue;
    if (/^(shellcheck|vim:|-\*-)/i.test(body)) continue;
    headerLines.push(body);
  }
  const about = clip(
    headerLines.join(' ').replace(/(?:[A-Za-z0-9_.-]+\/){2,}([A-Za-z0-9_.-]+)/g, '$1'),
    160
  );

  /** @type {string[][]} */
  const functions = [];
  /** @type {Map<string, string>} */
  const options = new Map();
  /** @type {string[]} */
  const sources = [];
  /** @type {Array<[string, string]>} */
  const envDefaults = [];
  /** @type {Set<string>} */
  const seenEnv = new Set();

  let inCase = 0;
  let lastComment = '';

  for (const [i, line] of lines.entries()) {
    const trimmed = line.trim();
    if (!trimmed) {
      lastComment = '';
      continue;
    }
    if (trimmed.startsWith('#')) {
      const c = clean(trimmed.replace(/^#+\s*/, ''));
      if (c && !/^[-=*]{3,}$/.test(c)) lastComment = c;
      continue;
    }

    // Function definitions: foo() { or function foo { or function foo() {
    const fn1 = /** @type {Match<1> | null} */ (/^([A-Za-z_][A-Za-z0-9_-]*)\s*\(\s*\)\s*\{?/.exec(trimmed));
    const fn2 = /** @type {Match<1> | null} */ (/^function\s+([A-Za-z_][A-Za-z0-9_-]*)(?:\s*\(\s*\))?\s*\{?/.exec(trimmed));
    const fnName = fn1 ? fn1[1] : fn2 ? fn2[1] : '';
    if (fnName && !/^(if|for|while|until|case|select|elif|else|then|do)$/.test(fnName)) {
      functions.push([fnName, clip(lastComment, 64), 'line ' + (i + 1)]);
      lastComment = '';
      continue;
    }

    // getopts "ab:c:" opt
    const gopts = /** @type {Match<1> | null} */ (/\bgetopts\s+["']([^"']+)["']/.exec(trimmed));
    if (gopts) {
      const spec = gopts[1];
      for (let k = 0; k < spec.length; k += 1) {
        const ch = spec[k];
        if (ch === ':') continue;
        const takesArg = spec[k + 1] === ':';
        const flag = '-' + ch;
        if (!options.has(flag)) options.set(flag, takesArg ? 'Takes value' : 'Flag');
      }
    }

    // case blocks for long/short CLI options
    if (/^case\b/.test(trimmed)) inCase += 1;
    if (/^esac\b/.test(trimmed) && inCase > 0) inCase -= 1;
    if (inCase > 0) {
      const arm = /** @type {Match<1> | null} */ (/^((?:--?[A-Za-z0-9][A-Za-z0-9_-]*(?:\s*\|\s*--?[A-Za-z0-9][A-Za-z0-9_-]*)*))\s*\)(.*)$/
        .exec(trimmed));
      if (arm) {
        const flags = clean(arm[1]).replace(/\s*\|\s*/g, ', ');
        const body = arm[2] || '';
        const takesArg = /\bshift\s+2\b|=\$2|\$2\b/.test(body);
        if (!options.has(flags)) {
          options.set(flags, lastComment ? clip(lastComment, 56) : (takesArg ? 'Takes value' : 'Flag'));
        }
      }
    }

    // Sourced files
    const srcMatch = /** @type {Match<1> | null} */ (/^(?:source|\.)\s+["']?([^\s"'#;]+)["']?/.exec(trimmed));
    if (srcMatch) {
      const target = srcMatch[1];
      if (target && !sources.includes(target)) sources.push(target);
    }

    // Environment variable defaults: VAR="${VAR:-default}" or : "${VAR:=default}"
    const envMatch = /** @type {Match<1> | null} */ (/^([A-Z][A-Z0-9_]*)=["']?\$\{\1:-[^}]*\}["']?/.exec(trimmed));
    if (envMatch && !seenEnv.has(envMatch[1])) {
      seenEnv.add(envMatch[1]);
      const defIdx = trimmed.indexOf(':-');
      const endBrace = trimmed.lastIndexOf('}');
      const defVal = defIdx > 0 && endBrace > defIdx ? clean(trimmed.slice(defIdx + 2, endBrace)) : '';
      envDefaults.push([envMatch[1], defVal ? 'default ' + clip(defVal, 48) : 'optional']);
    }

    lastComment = '';
  }

  const codeLines = lines.filter(l => {
    const t = l.trim();
    return t && !t.startsWith('#');
  }).length;
  if (!shell && !about && !functions.length && !options.size && !sources.length && !codeLines) {
    return null;
  }

  /** @type {Fact[]} */
  const facts = [];
  if (shell) facts.push(['Shell', shell]);
  if (strict) facts.push(['Mode', strict]);
  if (functions.length) facts.push(['Functions', count(functions.length, 'function')]);
  if (options.size) facts.push(['Options', count(options.size, 'option')]);
  if (sources.length) facts.push(['Sources', count(sources.length, 'file')]);
  if (codeLines) facts.push(['Code', count(codeLines, 'line')]);

  /** @type {Part[]} */
  const parts = [];
  if (options.size) {
    const optRows = [...options.entries()].map(([flag, note]) => [flag, note]);
    const tbl = compactTable(['Option', 'Details'], optRows);
    if (tbl) parts.push({ name: 'Options', table: tbl });
  }
  if (functions.length) {
    const tbl = compactTable(['Function', 'Purpose', 'At'], functions);
    if (tbl) parts.push({ name: 'Functions', table: tbl });
  }
  if (envDefaults.length) parts.push({ name: 'Settings', facts: envDefaults });
  if (sources.length) parts.push({ name: 'Sources', list: sources });

  return { name, ...(about ? { about } : {}), facts, parts };
}
