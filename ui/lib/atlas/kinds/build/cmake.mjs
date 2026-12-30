// Reads CMakeLists.txt and .cmake files: project, standards, targets, options, packages, subdirs. MIT
import { clip, compactTable, count } from '../shared/util.mjs';

/** @import { Fact, Part, Read } from '../shared/util.mjs' */

/** Tokenize a CMake argument list inside command(...).
 * @param {string} raw
 * @returns {string[]} */
function splitArgs(raw) {
  /** @type {string[]} */
  const out = [];
  let i = 0;
  const len = raw.length;
  while (i < len) {
    while (i < len && /\s/.test(raw.charAt(i))) i += 1;
    if (i >= len) break;
    if (raw[i] === '#') {
      while (i < len && raw[i] !== '\n') i += 1;
      continue;
    }
    if (raw[i] === '"') {
      i += 1;
      let s = '';
      while (i < len && raw[i] !== '"') {
        if (raw[i] === '\\' && i + 1 < len) {
          s += raw[i + 1];
          i += 2;
        } else {
          s += raw[i];
          i += 1;
        }
      }
      if (raw[i] === '"') i += 1;
      out.push(s);
      continue;
    }
    const start = i;
    while (i < len && !/[\s#]/.test(raw.charAt(i))) i += 1;
    out.push(raw.slice(start, i));
  }
  return out;
}

/** The argument after a keyword, or nothing.
 * @param {string[]} args
 * @param {string} word
 * @returns {string} */
function after(args, word) {
  const i = args.indexOf(word);
  return i < 0 ? '' : args[i + 1] || '';
}

/** Scan top-level CMake command calls linearly.
 * @param {string} text
 * @returns {Array<{ cmd: string, args: string[] }>} */
function scanCommands(text) {
  /** @type {Array<{ cmd: string, args: string[] }>} */
  const out = [];
  let i = 0;
  const len = text.length;
  while (i < len) {
    while (i < len && /\s/.test(text.charAt(i))) i += 1;
    if (i >= len) break;
    if (text[i] === '#') {
      while (i < len && text[i] !== '\n') i += 1;
      continue;
    }
    const start = i;
    while (i < len && /[A-Za-z0-9_]/.test(text.charAt(i))) i += 1;
    const cmd = text.slice(start, i).toLowerCase();
    while (i < len && (text[i] === ' ' || text[i] === '\t')) i += 1;
    if (!cmd || text[i] !== '(') {
      i += 1;
      continue;
    }
    const bodyStart = i + 1;
    let depth = 1;
    let inStr = false;
    i += 1;
    while (i < len && depth > 0) {
      const c = text[i];
      if (inStr) {
        if (c === '\\') i += 2;
        else {
          if (c === '"') inStr = false;
          i += 1;
        }
        continue;
      }
      if (c === '#') {
        while (i < len && text[i] !== '\n') i += 1;
        continue;
      }
      if (c === '"') inStr = true;
      else if (c === '(') depth += 1;
      else if (c === ')') depth -= 1;
      i += 1;
    }
    const body = text.slice(bodyStart, depth === 0 ? i - 1 : i);
    out.push({ cmd, args: splitArgs(body) });
  }
  return out;
}

/** @type {Read} */
export function read({ text, name }) {
  const calls = scanCommands(text);
  if (!calls.length) return null;

  let project = '';
  let version = '';
  let languages = '';
  let cmakeMin = '';
  let cxxStd = '';
  let cStd = '';
  /** @type {Array<{ name: string, kind: string, links: string[] }>} */
  const targets = [];
  /** @type {Map<string, { name: string, kind: string, links: string[] }>} */
  const byTarget = new Map();
  /** @type {string[][]} */
  const options = [];
  /** @type {string[][]} */
  const packages = [];
  /** @type {string[]} */
  const subdirs = [];
  /** @type {string[]} */
  const funcs = [];

  for (const { cmd, args } of calls) {
    if (cmd === 'cmake_minimum_required') {
      cmakeMin = after(args, 'VERSION') || cmakeMin;
    } else if (cmd === 'project' && args[0] && !project) {
      project = args[0];
      version = after(args, 'VERSION');
      const lIdx = args.indexOf('LANGUAGES');
      if (lIdx >= 0) {
        /** @type {string[]} */
        const langs = [];
        for (const arg of args.slice(lIdx + 1)) {
          if (/^(VERSION|DESCRIPTION|HOMEPAGE_URL)$/.test(arg)) break;
          langs.push(arg);
        }
        languages = langs.join(', ');
      }
    } else if (cmd === 'set' && args.length >= 2) {
      if (args[0] === 'CMAKE_CXX_STANDARD' && !cxxStd) cxxStd = 'C++' + args[1];
      if (args[0] === 'CMAKE_C_STANDARD' && !cStd) cStd = 'C' + args[1];
    } else if (cmd === 'add_executable' && args[0]) {
      const t = { name: args[0], kind: 'Executable', links: [] };
      targets.push(t);
      byTarget.set(args[0], t);
    } else if (cmd === 'add_library' && args[0]) {
      const given = args[1] || '';
      const mode = /^(STATIC|SHARED|MODULE|OBJECT|INTERFACE|ALIAS)$/.test(given) ? given.toLowerCase() : '';
      const kind = mode ? `${mode.charAt(0).toUpperCase()}${mode.slice(1)} library` : 'Library';
      const t = { name: args[0], kind, links: [] };
      targets.push(t);
      byTarget.set(args[0], t);
    } else if (cmd === 'target_link_libraries' && args[0]) {
      const t = byTarget.get(args[0]);
      if (t) {
        for (const dep of args.slice(1)) {
          if (/^(PUBLIC|PRIVATE|INTERFACE|LINK_PUBLIC|LINK_PRIVATE)$/.test(dep)) continue;
          if (!dep.startsWith('$<') && !t.links.includes(dep)) t.links.push(dep);
        }
      }
    } else if (cmd === 'option' && args[0]) {
      options.push([args[0], args[2] || 'OFF', clip(args[1] || '', 56)]);
    } else if (cmd === 'find_package' && args[0]) {
      const ver = args[1] && /^\d/.test(args[1]) ? args[1] : '';
      const req = args.includes('REQUIRED') ? 'Required' : args.includes('QUIET') ? 'Optional' : '';
      packages.push([args[0], ver, req]);
    } else if (cmd === 'add_subdirectory' && args[0]) {
      subdirs.push(args[0]);
    } else if ((cmd === 'function' || cmd === 'macro') && args[0]) {
      funcs.push(args[0]);
    }
  }

  /** @type {Fact[]} */
  const facts = [];
  if (version) facts.push(['Version', version]);
  if (languages) facts.push(['Languages', languages]);
  if (cmakeMin) facts.push(['CMake', cmakeMin + '+']);
  if (cxxStd) facts.push(['Standard', cxxStd]);
  else if (cStd) facts.push(['Standard', cStd]);
  if (targets.length) facts.push(['Targets', count(targets.length, 'target')]);
  if (options.length) facts.push(['Options', count(options.length, 'option')]);
  if (packages.length) facts.push(['Packages', count(packages.length, 'package')]);

  /** @type {Part[]} */
  const parts = [];
  if (targets.length) {
    const rows = targets.map(t => [t.name, t.kind, clip(t.links.slice(0, 6).join(', '), 56)]);
    const tbl = compactTable(['Target', 'Kind', 'Links'], rows);
    if (tbl) parts.push({ name: 'Targets', table: tbl });
  }
  if (options.length) {
    const tbl = compactTable(['Option', 'Default', 'Description'], options);
    if (tbl) parts.push({ name: 'Options', table: tbl });
  }
  if (packages.length) {
    const tbl = compactTable(['Package', 'Version', 'Mode'], packages);
    if (tbl) parts.push({ name: 'Packages', table: tbl });
  }
  if (subdirs.length) parts.push({ name: 'Subdirectories', list: subdirs });
  if (funcs.length) parts.push({ name: 'Functions', list: funcs });

  if (!facts.length && !parts.length) {
    facts.push(['Commands', count(calls.length, 'command')]);
  }
  return { name: project || name, facts, parts };
}
