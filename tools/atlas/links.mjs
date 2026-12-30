// Repository dependency link extractor for the system atlas (docs/ZUI.md, 10).
// Extracts verified file-to-file links (and symbol-level links only where exact)
// from an index built by tools/atlas/index.mjs, with per-kind certainty filtering and < 20 ms
// single-file incremental updates.
// MIT
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { adapters, extraCppIncludeRoots } from './adapters.mjs';

/** @typedef {import('./index.mjs').Index} Index */
/** @typedef {import('./index.mjs').TreeNode} MapNode */
/** @typedef {import('../../ui/lib/atlas/index.js').Links} Links */
/** One thing that a file uses, and how often. @typedef {{ to: string, kind: string, n: number, certainty: number }} Edge */
/** @typedef {{ from: string, to: string, n: number, kind: string }} Joint */
/** What one file says of itself.
 * @typedef {{
 *   directEdges: Map<string, Edge>,
 *   definedGlobals: Map<string, { conditional: boolean }>,
 *   readGlobals: Map<string, number>,
 *   definedCmds: Set<string>,
 *   calledCmds: Map<string, number>,
 *   cmakeSources: Map<string, number>,
 *   dropped: number
 * }} Facts */
/** What an adapter is given of a file, and what it adds to.
 * @typedef {Omit<Facts, 'directEdges' | 'cmakeSources' | 'dropped'> & {
 *   rel: string, ext: string, text: string, noComments: string | null, cleanHtml: string | null,
 *   fileSet: Set<string>, testFile: boolean, isTestFile(rel: string): boolean,
 *   addDirect(toId: string, kind: string, certainty: number, count?: number): void,
 *   stripJsComments(src: string): string, stripCommentsAndStrings(src: string): string,
 *   resolveRelative(fromRel: string, spec: string, fileSet: Set<string>, tryJsSuffixes: boolean): string,
 *   CERTAINTY: typeof CERTAINTY
 * }} FileScan */
/** How an adapter finds links of its own. `state` is what its `init` gave.
 * @typedef {{
 *   init?(root: string, fileSet: Set<string>): unknown,
 *   reload?(rel: string, root: string, fileSet: Set<string>, state: unknown): void,
 *   handlesFile?(rel: string): boolean,
 *   scanFile?(file: FileScan, state: unknown): boolean | void,
 *   resolveGlobalTieBreak?(name: string, defs: Map<string, boolean>, unconditional: string[], state: unknown): string | null | undefined
 * }} LinkAdapter */
/** @typedef {{ fileSet: Set<string>, allRelPaths: string[], adapterStates: unknown[], minCertainty: number }} ScanEnv */

export const MIN_CERTAINTY = 0.7;

/** Base certainty score by link kind; candidates below MIN_CERTAINTY are dropped, never drawn as facts. */
export const CERTAINTY = Object.freeze({
  import: 1.0,
  include: 1.0,
  cmake: 1.0,
  script: 0.95,
  package: 0.95,
  global: 0.95,
  command: 0.95,
  test: 0.92,
  guess: 0.4,
});

const JS_EXTS = new Set(['js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx']);
const HTML_EXTS = new Set(['html', 'htm']);
const CPP_EXTS = new Set(['c', 'cc', 'cpp', 'cxx', 'h', 'hh', 'hpp', 'hxx', 'mm', 'inc']);
const CMAKE_EXTS = new Set(['cmake']);
const RESOLVE_JS_SUFFIXES = ['', '.js', '.mjs', '.cjs', '.ts', '.json', '/index.js', '/index.mjs'];
const CPP_INCLUDE_ROOTS = ['', 'src', 'include', 'tests', 'third_party', ...extraCppIncludeRoots];
const MAX_SCAN_BYTES = 4 * 1024 * 1024;
const LINK_ADAPTERS = adapters.flatMap(a => a.links ?? []);

/** @param {string} rel */
function extOf(rel) {
  const base = path.posix.basename(rel);
  const dot = base.lastIndexOf('.');
  return dot <= 0 ? '' : base.slice(dot + 1).toLowerCase();
}

/** @param {string} rel */
function isTestFile(rel) {
  return rel.startsWith('tests/') || /\.test\.[a-z]+$/i.test(rel);
}

/** @param {string} rel */
function isCMakeFile(rel) {
  const base = path.posix.basename(rel);
  return base === 'CMakeLists.txt' || CMAKE_EXTS.has(extOf(rel));
}

/** @param {string} spec */
function stripQueryHash(spec) {
  const i = spec.search(/[?#]/);
  return i < 0 ? spec : spec.slice(0, i);
}

/**
 * Strip JS comments and string literal interiors in one pass (same pattern as tools/os_packages.mjs)
 * so global definitions/reads inside comments or strings never create false links.
 * @param {string} src
 */
function stripCommentsAndStrings(src) {
  return src.replace(
    /\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g,
    m => (m.startsWith('/') ? '' : m.charAt(0).repeat(2))
  );
}

/** Strip only JS comments, preserving string literals so imports/requires/exec strings remain exact. @param {string} src */
function stripJsComments(src) {
  return src.replace(
    /\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g,
    m => (m[0] === '/' ? '' : m)
  );
}

/** Strip HTML comments so commented-out script tags are ignored. @param {string} src */
function stripHtmlComments(src) {
  return src.replace(/<!--[\s\S]*?-->/g, '');
}

/** @typedef {[string, string, string]} Hit */
/** The next place where a pattern fits. Every pattern given to it here has all of its groups whenever it fits.
 * @param {RegExp} rx @param {string} text @returns {Hit | null} */
const nextHit = (rx, text) => {
  const m = rx.exec(text);
  return m ? [m[0], m[1] ?? '', m[2] ?? ''] : null;
};

/** Convert a simple CMake file(GLOB) pattern into a RegExp. @param {string} pat */
function globToRegex(pat) {
  return new RegExp(
    '^' + pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*') + '$'
  );
}

/** Resolve a relative JS/asset path from `fromRel` against tracked files in `fileSet`.
 * @param {string} fromRel @param {string} spec @param {Set<string>} fileSet @param {boolean} tryJsSuffixes @returns {string} */
function resolveRelative(fromRel, spec, fileSet, tryJsSuffixes) {
  const clean = stripQueryHash(spec).trim();
  if (!clean || clean.startsWith('http:') || clean.startsWith('https:') || clean.startsWith('data:') || clean.startsWith('node:')) return '';
  const dir = path.posix.dirname(fromRel);
  const raw = clean.startsWith('/') ? clean.slice(1) : path.posix.normalize(path.posix.join(dir === '.' ? '' : dir, clean));
  if (raw.startsWith('..')) return '';
  if (!tryJsSuffixes) return fileSet.has(raw) ? raw : '';
  for (const suffix of RESOLVE_JS_SUFFIXES) {
    const cand = raw + suffix;
    if (fileSet.has(cand)) return cand;
  }
  return '';
}

/** Resolve a C/C++ #include path relative to the file's directory or known repo include roots.
 * @param {string} fromRel @param {string} inc @param {boolean} isAngle @param {Set<string>} fileSet @returns {string} */
function resolveInclude(fromRel, inc, isAngle, fileSet) {
  const clean = inc.trim();
  if (!clean) return '';
  if (!isAngle) {
    const dir = path.posix.dirname(fromRel);
    const local = path.posix.normalize(path.posix.join(dir === '.' ? '' : dir, clean));
    if (!local.startsWith('..') && fileSet.has(local)) return local;
  }
  for (const base of CPP_INCLUDE_ROOTS) {
    const cand = path.posix.normalize(base ? base + '/' + clean : clean);
    if (!cand.startsWith('..') && fileSet.has(cand)) return cand;
  }
  return '';
}

/**
 * Parse a CMakeLists.txt or *.cmake file for target sources and included cmake files.
 * Gives how often each is named.
 * @param {string} text @param {string} rel @param {Set<string>} fileSet @param {string[]} allRelPaths
 */
function parseCMake(text, rel, fileSet, allRelPaths) {
  // Strip # line comments.
  const noComments = text.replace(/#[^\n]*/g, '');
  const dir = path.posix.dirname(rel);
  /** @type {Map<string, string[]>} */ const vars = new Map(); // VAR -> string[]
  /** @type {Map<string, number>} */ const sourceTargets = new Map(); // srcRel -> count
  /** @type {Map<string, number>} */ const includedCmake = new Map(); // cmakeRel -> count

  const resolveSrc = (/** @type {string} */ tok) => {
    const clean = tok.replace(/^["']|["']$/g, '').replace(/^\$\{CMAKE_SOURCE_DIR\}\//, '').replace(/^\$\{CMAKE_CURRENT_SOURCE_DIR\}\//, '');
    if (!clean || clean.includes('$') || clean.startsWith('-')) return '';
    if (fileSet.has(clean)) return clean;
    if (dir && dir !== '.') {
      const joined = path.posix.normalize(dir + '/' + clean);
      if (fileSet.has(joined)) return joined;
    }
    return '';
  };

  const expandTokens = (/** @type {string} */ rawArgs) => {
    const toks = rawArgs.trim().split(/\s+/).filter(Boolean);
    /** @type {string[]} */
    const out = [];
    for (const t of toks) {
      const vm = /^\$\{([A-Za-z0-9_]+)\}$/.exec(t.replace(/^["']|["']$/g, ''));
      const known = vm?.[1] && vars.get(vm[1]);
      if (known) {
        for (const v of known) out.push(v);
      } else {
        out.push(t);
      }
    }
    return out;
  };

  // Scan top-level CMake commands: set(...), list(APPEND ...), file(GLOB ...), add_library/executable, target_sources, include.
  const cmdRx = /\b(set|list|file|add_library|add_executable|target_sources|include)\s*\(([^()]*)\)/gi;
  /** @type {Hit | null} */
  let m;
  while ((m = nextHit(cmdRx, noComments))) {
    const cmd = m[1].toLowerCase();
    const args = m[2];
    if (cmd === 'set') {
      const [name, ...toks] = args.trim().split(/\s+/).filter(Boolean);
      if (name && toks.length) {
        /** @type {string[]} */
        const vals = [];
        for (const t of toks) {
          const r = resolveSrc(t);
          if (r) vals.push(r);
        }
        if (vals.length) vars.set(name, vals);
      }
    } else if (cmd === 'list') {
      const [how, name, ...toks] = args.trim().split(/\s+/).filter(Boolean);
      if (how?.toUpperCase() === 'APPEND' && name && toks.length) {
        const cur = vars.get(name) || [];
        for (const t of toks) {
          for (const x of expandTokens(t)) {
            const r = resolveSrc(x);
            if (r) cur.push(r);
          }
        }
        if (cur.length) vars.set(name, cur);
      }
    } else if (cmd === 'file') {
      const [how = '', name, ...toks] = args.trim().split(/\s+/).filter(Boolean);
      if (name && toks.length && (how.toUpperCase() === 'GLOB' || how.toUpperCase() === 'GLOB_RECURSE')) {
        /** @type {string[]} */
        const cur = [];
        for (const t of toks) {
          if (t === 'CONFIGURE_DEPENDS') continue;
          const pat = t.replace(/^["']|["']$/g, '').replace(/^\$\{CMAKE_SOURCE_DIR\}\//, '');
          if (pat.includes('$')) continue;
          const rx = globToRegex(pat);
          for (const p of allRelPaths) {
            if (rx.test(p)) cur.push(p);
          }
        }
        if (cur.length) vars.set(name, cur);
      }
    } else if (cmd === 'add_library' || cmd === 'add_executable' || cmd === 'target_sources') {
      for (const t of expandTokens(args).slice(1)) {
        if (t === 'STATIC' || t === 'SHARED' || t === 'INTERFACE' || t === 'MODULE' || t === 'OBJECT' ||
            t === 'PRIVATE' || t === 'PUBLIC' || t === 'WIN32' || t === 'MACOSX_BUNDLE' || t === 'EXCLUDE_FROM_ALL') {
          continue;
        }
        const r = resolveSrc(t);
        if (r && r !== rel) sourceTargets.set(r, (sourceTargets.get(r) || 0) + 1);
      }
    } else if (cmd === 'include') {
      const [first] = args.trim().split(/\s+/).filter(Boolean);
      if (first) {
        const r = resolveSrc(first);
        if (r && r !== rel) includedCmake.set(r, (includedCmake.get(r) || 0) + 1);
      }
    }
  }

  return { sourceTargets, includedCmake };
}

/**
 * Scan one tracked file and extract its local facts:
 * - directEdges: Map<"to|kind", { to, kind, n, certainty }>
 * - definedGlobals: Map<globalName, { conditional: boolean }>
 * - readGlobals: Map<globalName, number>
 * - definedCmds: Set<cmdId>
 * - calledCmds: Map<cmdId, number>
 * - cmakeSources: Map<srcRel, number> (edges from srcRel -> this cmake file)
 * - dropped: number (uncertain candidates intentionally dropped)
 * @param {string} rel @param {string} text @param {ScanEnv} env @returns {Facts}
 */
function scanFile(rel, text, env) {
  const { fileSet, allRelPaths, adapterStates } = env;
  const ext = extOf(rel);
  const fid = 'f:' + rel;
  const testFile = isTestFile(rel);

  /** @type {Facts['directEdges']} */ const directEdges = new Map();
  /** @type {Facts['definedGlobals']} */ const definedGlobals = new Map();
  /** @type {Facts['readGlobals']} */ const readGlobals = new Map();
  /** @type {Facts['definedCmds']} */ const definedCmds = new Set();
  /** @type {Facts['calledCmds']} */ const calledCmds = new Map();
  /** @type {Facts['cmakeSources']} */ const cmakeSources = new Map();
  let dropped = 0;

  /** @type {FileScan['addDirect']} */
  const addDirect = (toId, kind, certainty, count = 1) => {
    if (!toId || toId === fid) return;
    if (certainty < env.minCertainty) { dropped += count; return; }
    const key = toId + '|' + kind;
    const prev = directEdges.get(key);
    if (prev) {
      prev.n += count;
      if (certainty > prev.certainty) prev.certainty = certainty;
    } else {
      directEdges.set(key, { to: toId, kind, n: count, certainty });
    }
  };

  const runAdapters = (/** @type {string | null} */ noComments, /** @type {string | null} */ cleanHtml) => {
    for (const [i, la] of LINK_ADAPTERS.entries()) {
      if (typeof la.scanFile !== 'function') continue;
      const done = la.scanFile({
        rel, ext, text, noComments, cleanHtml, fileSet, testFile, isTestFile,
        addDirect, definedGlobals, readGlobals, definedCmds, calledCmds,
        stripJsComments, stripCommentsAndStrings, resolveRelative, CERTAINTY,
      }, adapterStates[i]);
      if (done) return true;
    }
    return false;
  };

  // Adapter-handled special files (e.g. manifest files)
  if (LINK_ADAPTERS.some(a => a.handlesFile && a.handlesFile(rel))) {
    if (runAdapters(null, null)) {
      return { directEdges, definedGlobals, readGlobals, definedCmds, calledCmds, cmakeSources, dropped };
    }
  }

  // CMake files
  if (isCMakeFile(rel)) {
    const parsed = parseCMake(text, rel, fileSet, allRelPaths);
    for (const [incRel, cnt] of parsed.includedCmake) {
      addDirect('f:' + incRel, 'include', CERTAINTY.include, cnt);
    }
    for (const [srcRel, cnt] of parsed.sourceTargets) {
      cmakeSources.set(srcRel, cnt);
    }
    return { directEdges, definedGlobals, readGlobals, definedCmds, calledCmds, cmakeSources, dropped };
  }

  // C / C++ / ObjC++ includes
  if (CPP_EXTS.has(ext)) {
    const incRx = /^\s*#\s*include\s*([<"])([^>"]+)[>"]/gm;
    /** @type {Hit | null} */
    let m;
    while ((m = nextHit(incRx, text))) {
      const isAngle = m[1] === '<';
      const target = resolveInclude(rel, m[2], isAngle, fileSet);
      if (target) {
        const kind = testFile && !isTestFile(target) ? 'test' : 'include';
        addDirect('f:' + target, kind, CERTAINTY.include);
      }
    }
    return { directEdges, definedGlobals, readGlobals, definedCmds, calledCmds, cmakeSources, dropped };
  }

  // HTML pages: script tags, inline loaders, adapter hooks
  if (HTML_EXTS.has(ext)) {
    const cleanHtml = stripHtmlComments(text);
    const scriptTagRx = /<script\b[^>]*\bsrc\s*=\s*['"]([^'"]+)['"]/gi;
    /** @type {Hit | null} */
    let m;
    while ((m = nextHit(scriptTagRx, cleanHtml))) {
      const target = resolveRelative(rel, m[1], fileSet, false);
      if (target) addDirect('f:' + target, 'script', CERTAINTY.script);
    }

    // Inline <script> blocks
    const inlineRx = /<script(?:\s+[^>]*)?>([\s\S]*?)<\/script>/gi;
    while ((m = nextHit(inlineRx, cleanHtml))) {
      const body = stripJsComments(m[1]);
      const strRx = /['"]([^'"\n]+\.(?:js|mjs|cjs))(?:\?[^'"]*)?['"]/g;
      /** @type {Hit | null} */
      let sm;
      while ((sm = nextHit(strRx, body))) {
        const target = resolveRelative(rel, sm[1], fileSet, false);
        if (target) addDirect('f:' + target, 'script', 0.9);
      }
    }
    runAdapters(null, cleanHtml);
    return { directEdges, definedGlobals, readGlobals, definedCmds, calledCmds, cmakeSources, dropped };
  }

  // JS / MJS / CJS / TS files
  if (!JS_EXTS.has(ext)) {
    return { directEdges, definedGlobals, readGlobals, definedCmds, calledCmds, cmakeSources, dropped };
  }
  // Skip vendored minified bundles to avoid scanning megabytes of third-party code.
  if (rel.startsWith('ui/vendor/')) {
    return { directEdges, definedGlobals, readGlobals, definedCmds, calledCmds, cmakeSources, dropped };
  }

  const noComments = stripJsComments(text);

  // 1. ES imports / exports-from / dynamic imports / require()
  const impRx = /(?:(?:import|export)\s+(?:[^'"\n;]*?\s+from\s+)?|import\s*\(\s*|require\s*\(\s*)['"]([^'"\n]+)['"]/g;
  /** @type {Hit | null} */
  let m;
  while ((m = nextHit(impRx, noComments))) {
    const spec = m[1];
    if (!spec.startsWith('.')) continue;
    const target = resolveRelative(rel, spec, fileSet, true);
    if (target) {
      const kind = testFile && !isTestFile(target) ? 'test' : 'import';
      addDirect('f:' + target, kind, CERTAINTY.import);
    }
  }

  // 2. Workers, importScripts, audioWorklet.addModule, lazy script loaders
  const workerRx = /\b(?:new\s+Worker|audioWorklet\.addModule)\s*\(\s*['"]([^'"\n]+)['"]/g;
  while ((m = nextHit(workerRx, noComments))) {
    const target = resolveRelative(rel, m[1], fileSet, false);
    if (target) addDirect('f:' + target, 'script', CERTAINTY.script);
  }
  const multiLoadRx = /\b(?:importScripts|need)\s*\(([^)]+)\)/g;
  while ((m = nextHit(multiLoadRx, noComments))) {
    const argStr = m[1];
    const srx = /['"]([^'"\n]+)['"]/g;
    /** @type {Hit | null} */
    let sm;
    while ((sm = nextHit(srx, argStr))) {
      const target = resolveRelative(rel, sm[1], fileSet, false);
      if (target) {
        const kind = testFile && !isTestFile(target) ? 'test' : 'script';
        addDirect('f:' + target, kind, CERTAINTY.script);
      }
    }
  }

  // 3. Test file explicit repo-path references
  if (testFile) {
    const urlRx = /new\s+URL\(\s*['"]([^'"\n]+\.[a-z0-9]+)['"]/g;
    while ((m = nextHit(urlRx, noComments))) {
      let target = resolveRelative(rel, m[1], fileSet, false);
      if (!target && fileSet.has(m[1].replace(/^\.\//, ''))) target = m[1].replace(/^\.\//, '');
      if (target && !isTestFile(target)) addDirect('f:' + target, 'test', CERTAINTY.test);
    }
    const repoPathRx = /['"]((?:ui|src|lib|app|tools|docs)\/[A-Za-z0-9_./-]+\.(?:js|mjs|cjs|ts|cpp|c|h|hpp|json|html|css))['"]/g;
    while ((m = nextHit(repoPathRx, noComments))) {
      const cand = m[1];
      if (fileSet.has(cand) && !isTestFile(cand)) {
        addDirect('f:' + cand, 'test', CERTAINTY.test);
      }
    }
  }

  // 4. Adapter-specific extractors (manifests, commands, domain globals, conventions)
  runAdapters(noComments, null);

  // Ambiguous bare filename reads in tests that no adapter resolved count as dropped guesses.
  if (testFile && !LINK_ADAPTERS.length) {
    const bareRx = /\bread\(\s*['"]([A-Za-z0-9_-]+\.(?:js|mjs))['"]\s*\)/g;
    while ((m = nextHit(bareRx, noComments))) {
      addDirect('f:' + m[1], 'test', CERTAINTY.guess);
    }
  }

  return { directEdges, definedGlobals, readGlobals, definedCmds, calledCmds, cmakeSources, dropped };
}

/**
 * Build the live, incrementally-updatable link graph for an atlas index.
 * @param {Index} index
 * @param {{ minCertainty?: number }} [opts]
 */
export function buildLinks(index, opts = {}) {
  const t0 = performance.now();
  const minCertainty = opts.minCertainty == null ? MIN_CERTAINTY : opts.minCertainty;
  const root = index.root;
  const fileSet = new Set(index.fileNodes.keys());
  const allRelPaths = [...fileSet].sort();

  const adapterStates = LINK_ADAPTERS.map(a => (a.init ? a.init(root, fileSet) : null));
  const reloadAdapters = (/** @type {string} */ norm) => {
    for (const [i, a] of LINK_ADAPTERS.entries()) {
      if (a.reload) a.reload(norm, root, fileSet, adapterStates[i]);
    }
  };

  // Per-file extracted facts and inverted indexes for O(degree) incremental updates.
  /** @type {Map<string, Facts>} */
  const fileFacts = new Map();
  /** @type {Map<string, Map<string, boolean>>} globalName -> Map<rel, conditional> */
  const globalDefiners = new Map();
  /** @type {Map<string, Set<string>>} globalName -> Set<rel> */
  const globalReaders = new Map();
  /** @type {Map<string, string>} globalName -> unique owner rel (or '' if ambiguous) */
  const globalOwner = new Map();
  /** @type {Map<string, Set<string>>} cmdId -> Set<rel> */
  const cmdDefiners = new Map();
  /** @type {Map<string, Set<string>>} cmdId -> Set<rel> */
  const cmdCallers = new Map();
  /** @type {Map<string, Map<string, number>>} srcRel -> Map<cmakeRel, count> */
  const srcToCmake = new Map();

  // Assembled directed edge store:
  // outAdj: fromId -> Map<"toId|kind", { to, kind, n, certainty }>
  // inAdj: toId -> Set<fromId>
  /** @type {Map<string, Map<string, Edge>>} */ const outAdj = new Map();
  /** @type {Map<string, Set<string>>} */ const inAdj = new Map();

  let droppedTotal = 0;
  let droppedAmbiguous = 0;
  let versionCounter = 0;
  let cachedRev = '';
  /** @type {Links | null} */ let cachedAll = null;
  /** @type {Links | null} */ let cachedBetweenAll = null;

  const makeEnv = () => ({
    fileSet,
    allRelPaths,
    adapterStates,
    minCertainty,
  });

  /** Resolve unique owner file for global `gName` (empty string if ambiguous -> dropped as guess). @param {string} gName */
  function resolveGlobalOwner(gName) {
    const defs = globalDefiners.get(gName);
    if (!defs || defs.size === 0) {
      globalOwner.delete(gName);
      return '';
    }
    /** @type {string[]} */
    const unconditional = [];
    for (const [rel, cond] of defs) {
      if (!cond) unconditional.push(rel);
    }
    const [only] = unconditional;
    if (only && unconditional.length === 1) {
      globalOwner.set(gName, only);
      return only;
    }
    for (const [i, a] of LINK_ADAPTERS.entries()) {
      if (typeof a.resolveGlobalTieBreak === 'function') {
        const owner = a.resolveGlobalTieBreak(gName, defs, unconditional, adapterStates[i]);
        if (owner) {
          globalOwner.set(gName, owner);
          return owner;
        }
      }
    }
    globalOwner.set(gName, '');
    return '';
  }

  /** Resolve target node id for a command `cmdId`: exact symbol node if indexed, else defining file. @param {string} cmdId */
  function resolveCommandTarget(cmdId) {
    const symId = index.commandToId && index.commandToId.get(cmdId);
    if (symId && index.nodes.has(symId)) return symId;
    const defs = cmdDefiners.get(cmdId);
    if (defs && defs.size === 1) {
      const [rel] = defs;
      const candSym = 's:' + rel + '#' + cmdId;
      return index.nodes.has(candSym) ? candSym : 'f:' + rel;
    }
    return '';
  }

  /** Recompute all outgoing edges for a single tracked file `rel`, updating outAdj and inAdj. @param {string} rel */
  function rebuildFileEdges(rel) {
    const fid = 'f:' + rel;
    // Remove previous outgoing adjacency entries for `fid` from `inAdj`.
    const oldOut = outAdj.get(fid);
    if (oldOut) {
      for (const e of oldOut.values()) {
        const revSet = inAdj.get(e.to);
        if (revSet) {
          revSet.delete(fid);
          if (revSet.size === 0) inAdj.delete(e.to);
        }
      }
    }

    const facts = fileFacts.get(rel);
    if (!facts) {
      outAdj.delete(fid);
      return;
    }

    /** @type {Map<string, Edge>} */ const nextOut = new Map();
    const put = (/** @type {string} */ to, /** @type {string} */ kind, /** @type {number} */ n, /** @type {number} */ certainty) => {
      if (!to || to === fid || certainty < minCertainty) return;
      if (!index.nodes.has(to)) return;
      const key = to + '|' + kind;
      const prev = nextOut.get(key);
      if (prev) {
        prev.n += n;
        if (certainty > prev.certainty) prev.certainty = certainty;
      } else {
        nextOut.set(key, { to, kind, n, certainty });
      }
    };

    // 1. Direct edges from scanning this file
    for (const e of facts.directEdges.values()) {
      put(e.to, e.kind, e.n, e.certainty);
    }

    // 2. CMake edges: this source file -> CMake file(s) declaring its target
    const cmakes = srcToCmake.get(rel);
    if (cmakes) {
      for (const [cmakeRel, cnt] of cmakes) {
        put('f:' + cmakeRel, 'cmake', cnt, CERTAINTY.cmake);
      }
    }

    // 3. Global reads -> unique definer file
    const testFile = isTestFile(rel);
    for (const [gName, cnt] of facts.readGlobals) {
      const ownerRel = globalOwner.get(gName);
      if (!ownerRel) {
        // If multiple files defined this global ambiguously, count it as a dropped low-certainty guess.
        if (globalDefiners.has(gName)) ++droppedAmbiguous;
        continue;
      }
      if (ownerRel === rel) continue;
      const kind = testFile && !isTestFile(ownerRel) ? 'test' : 'global';
      put('f:' + ownerRel, kind, cnt, CERTAINTY.global);
    }

    // 4. Command calls -> exact command symbol (or defining file)
    for (const [cmdId, cnt] of facts.calledCmds) {
      const targetId = resolveCommandTarget(cmdId);
      if (!targetId) continue;
      // Avoid self-link when the defining file calls its own command.
      if (targetId === fid || targetId.startsWith('s:' + rel + '#')) continue;
      put(targetId, 'command', cnt, CERTAINTY.command);
    }

    if (nextOut.size) {
      outAdj.set(fid, nextOut);
      for (const e of nextOut.values()) {
        let revSet = inAdj.get(e.to);
        if (!revSet) { revSet = new Set(); inAdj.set(e.to, revSet); }
        revSet.add(fid);
      }
    } else {
      outAdj.delete(fid);
    }
  }

  /** Register a file's extracted facts into inverted indexes. @param {string} rel @param {Facts} facts */
  function registerFacts(rel, facts) {
    fileFacts.set(rel, facts);
    droppedTotal += facts.dropped;
    for (const [gName, info] of facts.definedGlobals) {
      let m = globalDefiners.get(gName);
      if (!m) { m = new Map(); globalDefiners.set(gName, m); }
      m.set(rel, info.conditional);
    }
    for (const gName of facts.readGlobals.keys()) {
      let s = globalReaders.get(gName);
      if (!s) { s = new Set(); globalReaders.set(gName, s); }
      s.add(rel);
    }
    for (const cmdId of facts.definedCmds) {
      let s = cmdDefiners.get(cmdId);
      if (!s) { s = new Set(); cmdDefiners.set(cmdId, s); }
      s.add(rel);
    }
    for (const cmdId of facts.calledCmds.keys()) {
      let s = cmdCallers.get(cmdId);
      if (!s) { s = new Set(); cmdCallers.set(cmdId, s); }
      s.add(rel);
    }
    for (const [srcRel, cnt] of facts.cmakeSources) {
      let m = srcToCmake.get(srcRel);
      if (!m) { m = new Map(); srcToCmake.set(srcRel, m); }
      m.set(rel, cnt);
    }
  }

  /** Remove a file's previous facts from inverted indexes; returns sets of affected globals/cmds/cmake srcs. @param {string} rel */
  function unregisterFacts(rel) {
    const old = fileFacts.get(rel);
    /** @type {Set<string>} */ const affectedGlobals = new Set();
    /** @type {Set<string>} */ const affectedCmds = new Set();
    /** @type {Set<string>} */ const affectedSrcs = new Set();
    if (!old) return { affectedGlobals, affectedCmds, affectedSrcs };

    droppedTotal = Math.max(0, droppedTotal - old.dropped);
    for (const gName of old.definedGlobals.keys()) {
      affectedGlobals.add(gName);
      const m = globalDefiners.get(gName);
      if (m) { m.delete(rel); if (m.size === 0) globalDefiners.delete(gName); }
    }
    for (const gName of old.readGlobals.keys()) {
      const s = globalReaders.get(gName);
      if (s) { s.delete(rel); if (s.size === 0) globalReaders.delete(gName); }
    }
    for (const cmdId of old.definedCmds) {
      affectedCmds.add(cmdId);
      const s = cmdDefiners.get(cmdId);
      if (s) { s.delete(rel); if (s.size === 0) cmdDefiners.delete(cmdId); }
    }
    for (const cmdId of old.calledCmds.keys()) {
      const s = cmdCallers.get(cmdId);
      if (s) { s.delete(rel); if (s.size === 0) cmdCallers.delete(cmdId); }
    }
    for (const srcRel of old.cmakeSources.keys()) {
      affectedSrcs.add(srcRel);
      const m = srcToCmake.get(srcRel);
      if (m) { m.delete(rel); if (m.size === 0) srcToCmake.delete(srcRel); }
    }
    fileFacts.delete(rel);
    return { affectedGlobals, affectedCmds, affectedSrcs };
  }

  function bumpRev() {
    ++versionCounter;
    cachedRev = crypto.createHash('sha1').update(`${index.rev}:${versionCounter}`).digest('base64url').slice(0, 12);
    cachedAll = null;
    cachedBetweenAll = null;
  }

  // Initial full scan of all tracked files in the index.
  const env = makeEnv();
  for (const rel of allRelPaths) {
    const ext = extOf(rel);
    const handledByAdapter = LINK_ADAPTERS.some(a => a.handlesFile && a.handlesFile(rel));
    if (!handledByAdapter && !isCMakeFile(rel) && !JS_EXTS.has(ext) && !HTML_EXTS.has(ext) && !CPP_EXTS.has(ext)) {
      continue;
    }
    const abs = path.join(root, rel);
    /** @type {fs.Stats} */
    let st;
    try { st = fs.statSync(abs); } catch { continue; }
    if (!st.isFile() || st.size > MAX_SCAN_BYTES) continue;
    /** @type {string} */
    let text;
    try { text = fs.readFileSync(abs, 'utf8'); } catch { continue; }
    const facts = scanFile(rel, text, env);
    registerFacts(rel, facts);
  }

  for (const gName of globalDefiners.keys()) resolveGlobalOwner(gName);
  for (const rel of fileFacts.keys()) rebuildFileEdges(rel);
  bumpRev();

  /**
   * Incrementally update links after a single file changes on disk.
   * Re-scans only `relPath` and updates only files whose global/command/cmake targets changed.
   * @param {string} relPath
   */
  function updateFile(relPath) {
    const u0 = performance.now();
    const norm = String(relPath || '').split(path.sep).join('/');
    if (!fileSet.has(norm)) return { changed: false, ms: performance.now() - u0, rev: cachedRev };

    reloadAdapters(norm);
    const { affectedGlobals, affectedCmds, affectedSrcs } = unregisterFacts(norm);

    const abs = path.join(root, norm);
    let text = '';
    try {
      const st = fs.statSync(abs);
      if (st.isFile() && st.size <= MAX_SCAN_BYTES) text = fs.readFileSync(abs, 'utf8');
    } catch { /* deleted or unreadable */ }

    const facts = scanFile(norm, text, makeEnv());
    registerFacts(norm, facts);

    for (const gName of facts.definedGlobals.keys()) affectedGlobals.add(gName);
    for (const cmdId of facts.definedCmds) affectedCmds.add(cmdId);
    for (const srcRel of facts.cmakeSources.keys()) affectedSrcs.add(srcRel);

    const dirtyFiles = new Set([norm]);
    for (const gName of affectedGlobals) {
      resolveGlobalOwner(gName);
      const readers = globalReaders.get(gName);
      if (readers) for (const r of readers) dirtyFiles.add(r);
    }
    for (const cmdId of affectedCmds) {
      const callers = cmdCallers.get(cmdId);
      if (callers) for (const r of callers) dirtyFiles.add(r);
    }
    for (const srcRel of affectedSrcs) dirtyFiles.add(srcRel);

    for (const r of dirtyFiles) rebuildFileEdges(r);
    bumpRev();
    return { changed: true, ms: performance.now() - u0, rev: cachedRev, dirty: dirtyFiles.size };
  }

  /** Serialize an array of `{ from, to, n, kind }` records into the column-oriented `Links` wire format.
   * @param {Joint[]} edgeList @returns {Links} */
  function encodeLinks(edgeList) {
    edgeList.sort((a, b) =>
      (a.from < b.from ? -1 : a.from > b.from ? 1 : 0) ||
      (a.to < b.to ? -1 : a.to > b.to ? 1 : 0) ||
      (a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : 0)
    );
    /** @type {string[]} */ const ids = [];
    /** @type {Map<string, number>} */ const idMap = new Map();
    /** @type {string[]} */ const kinds = [];
    /** @type {Map<string, number>} */ const kindMap = new Map();
    const len = edgeList.length;
    /** @type {number[]} */ const from = new Array(len);
    /** @type {number[]} */ const to = new Array(len);
    /** @type {number[]} */ const n = new Array(len);
    /** @type {number[]} */ const kind = new Array(len);

    const idxOf = (/** @type {string} */ id) => {
      let i = idMap.get(id);
      if (i === undefined) { i = ids.length; ids.push(id); idMap.set(id, i); }
      return i;
    };
    const kindOf = (/** @type {string} */ k) => {
      let i = kindMap.get(k);
      if (i === undefined) { i = kinds.length; kinds.push(k); kindMap.set(k, i); }
      return i;
    };

    for (const [i, e] of edgeList.entries()) {
      from[i] = idxOf(e.from);
      to[i] = idxOf(e.to);
      n[i] = e.n;
      kind[i] = kindOf(e.kind);
    }
    return { v: 1, rev: cachedRev, ids, from, to, n, kind, kinds };
  }

  /** Return all verified links across the entire repository in `Links` wire format. */
  function all() {
    if (cachedAll) return cachedAll;
    /** @type {Joint[]} */
    const list = [];
    for (const [fromId, map] of outAdj) {
      for (const e of map.values()) list.push({ from: fromId, to: e.to, n: e.n, kind: e.kind });
    }
    cachedAll = encodeLinks(list);
    return cachedAll;
  }

  /** Return the set of node ids in `id`'s subtree (file/folder/product/symbol). @param {string} id */
  function subtreeIds(id) {
    const rootNode = index.nodes.get(id);
    if (!rootNode) return null;
    /** @type {Set<string>} */
    const set = new Set();
    const stack = [rootNode];
    for (let cur = stack.pop(); cur; cur = stack.pop()) {
      set.add(cur.id);
      for (const c of cur.children) stack.push(c);
    }
    return set;
  }

  /**
   * Return all links entering or leaving `id` (or its subtree if `id` is a container),
   * in `Links` wire format. Internal edges with both ends inside `id` are excluded.
   * @param {string} id
   */
  function forNode(id) {
    const sub = subtreeIds(id);
    if (!sub) return null;
    /** @type {Joint[]} */
    const list = [];
    for (const sid of sub) {
      const outs = outAdj.get(sid);
      if (outs) {
        for (const e of outs.values()) {
          if (!sub.has(e.to)) list.push({ from: sid, to: e.to, n: e.n, kind: e.kind });
        }
      }
      const ins = inAdj.get(sid);
      if (ins) {
        for (const fromId of ins) {
          if (sub.has(fromId)) continue;
          const map = outAdj.get(fromId);
          if (!map) continue;
          for (const e of map.values()) {
            if (e.to === sid) list.push({ from: fromId, to: sid, n: e.n, kind: e.kind });
          }
        }
      }
    }
    return encodeLinks(list);
  }

  /** Find which module in `moduleSet` owns node `id` (walking up parent pointers).
   * @param {string} id @param {Set<string>} moduleSet @param {Map<string, string>} cache */
  function moduleOfNode(id, moduleSet, cache) {
    const hit = cache.get(id);
    if (hit !== undefined) return hit;
    let cur = index.nodes.get(id) ?? null;
    let found = '';
    while (cur) {
      if (moduleSet.has(cur.id)) { found = cur.id; break; }
      cur = cur.parent;
    }
    cache.set(id, found);
    return found;
  }

  /**
   * Aggregate all links between the requested module ids (defaults to all top-level products `p:*`).
   * Returns `Links` where `ids` are module ids and `n` is the summed link count per (from, to, kind).
   * @param {string[]} [moduleIds]
   */
  function between(moduleIds) {
    const asked = moduleIds && moduleIds.length ? moduleIds : null;
    if (!asked && cachedBetweenAll) return cachedBetweenAll;

    const mods = asked
      ? asked.filter(id => index.nodes.has(id))
      : [...index.nodes.values()].filter(n => n.kind === 'product').map(n => n.id);
    const modSet = new Set(mods);
    /** @type {Map<string, string>} */ const cache = new Map();
    /** @type {Map<string, Joint>} */ const agg = new Map(); // "mFrom|mTo|kind" -> { from, to, kind, n }

    for (const [fromId, map] of outAdj) {
      const mFrom = moduleOfNode(fromId, modSet, cache);
      if (!mFrom) continue;
      for (const e of map.values()) {
        const mTo = moduleOfNode(e.to, modSet, cache);
        if (!mTo || mTo === mFrom) continue;
        const key = mFrom + '|' + mTo + '|' + e.kind;
        const prev = agg.get(key);
        if (prev) prev.n += e.n;
        else agg.set(key, { from: mFrom, to: mTo, kind: e.kind, n: e.n });
      }
    }
    const res = encodeLinks([...agg.values()]);
    // Ensure every requested module appears in `ids` even if it has zero edges.
    const present = new Set(res.ids);
    for (const mid of mods) if (!present.has(mid)) res.ids.push(mid);
    if (!asked) cachedBetweenAll = res;
    return res;
  }

  /** Summary counts for diagnostics and tests. */
  function stats() {
    let edges = 0;
    /** @type {Record<string, number>} */ const byKind = {};
    /** @type {Set<string>} */ const nodeSet = new Set();
    for (const [fromId, map] of outAdj) {
      nodeSet.add(fromId);
      for (const e of map.values()) {
        ++edges;
        nodeSet.add(e.to);
        byKind[e.kind] = (byKind[e.kind] || 0) + 1;
      }
    }
    return { nodes: nodeSet.size, edges, dropped: droppedTotal + droppedAmbiguous, byKind };
  }

  const buildMs = performance.now() - t0;
  return {
    get rev() { return cachedRev; },
    buildMs,
    minCertainty,
    all,
    forNode,
    between,
    updateFile,
    stats,
  };
}
