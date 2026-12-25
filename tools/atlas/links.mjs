// Repository dependency link extractor for the system atlas (docs/ZUI.md, 10).
// Extracts verified file-to-file links (and symbol-level links only where exact)
// from an index built by tools/atlas/index.mjs, with per-kind certainty filtering and < 20 ms
// single-file incremental updates.
// MIT
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { adapters, extraCppIncludeRoots } from './adapters.mjs';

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
const LINK_ADAPTERS = adapters.filter(a => a.links);

function extOf(rel) {
  const base = path.posix.basename(rel);
  const dot = base.lastIndexOf('.');
  return dot <= 0 ? '' : base.slice(dot + 1).toLowerCase();
}

function isTestFile(rel) {
  return rel.startsWith('tests/') || /\.test\.[a-z]+$/i.test(rel);
}

function isCMakeFile(rel) {
  const base = path.posix.basename(rel);
  return base === 'CMakeLists.txt' || CMAKE_EXTS.has(extOf(rel));
}

function stripQueryHash(spec) {
  const i = spec.search(/[?#]/);
  return i < 0 ? spec : spec.slice(0, i);
}

/**
 * Strip JS comments and string literal interiors in one pass (same pattern as tools/os_packages.mjs)
 * so global definitions/reads inside comments or strings never create false links.
 */
function stripCommentsAndStrings(src) {
  return src.replace(
    /\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g,
    m => (m[0] === '/' ? '' : m[0] + m[0])
  );
}

/** Strip only JS comments, preserving string literals so imports/requires/exec strings remain exact. */
function stripJsComments(src) {
  return src.replace(
    /\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g,
    m => (m[0] === '/' ? '' : m)
  );
}

/** Strip HTML comments so commented-out script tags are ignored. */
function stripHtmlComments(src) {
  return src.replace(/<!--[\s\S]*?-->/g, '');
}

/** Convert a simple CMake file(GLOB) pattern into a RegExp. */
function globToRegex(pat) {
  return new RegExp(
    '^' + pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*') + '$'
  );
}

/** Resolve a relative JS/asset path from `fromRel` against tracked files in `fileSet`. */
function resolveRelative(fromRel, spec, fileSet, tryJsSuffixes) {
  const clean = stripQueryHash(spec).trim();
  if (!clean || clean.startsWith('http:') || clean.startsWith('https:') || clean.startsWith('data:') || clean.startsWith('node:')) return '';
  const dir = path.posix.dirname(fromRel);
  const raw = clean.startsWith('/') ? clean.slice(1) : path.posix.normalize(path.posix.join(dir === '.' ? '' : dir, clean));
  if (raw.startsWith('..')) return '';
  if (!tryJsSuffixes) return fileSet.has(raw) ? raw : '';
  for (let i = 0; i < RESOLVE_JS_SUFFIXES.length; ++i) {
    const cand = raw + RESOLVE_JS_SUFFIXES[i];
    if (fileSet.has(cand)) return cand;
  }
  return '';
}

/** Resolve a C/C++ #include path relative to the file's directory or known repo include roots. */
function resolveInclude(fromRel, inc, isAngle, fileSet) {
  const clean = inc.trim();
  if (!clean) return '';
  if (!isAngle) {
    const dir = path.posix.dirname(fromRel);
    const local = path.posix.normalize(path.posix.join(dir === '.' ? '' : dir, clean));
    if (!local.startsWith('..') && fileSet.has(local)) return local;
  }
  for (let i = 0; i < CPP_INCLUDE_ROOTS.length; ++i) {
    const base = CPP_INCLUDE_ROOTS[i];
    const cand = path.posix.normalize(base ? base + '/' + clean : clean);
    if (!cand.startsWith('..') && fileSet.has(cand)) return cand;
  }
  return '';
}

/**
 * Parse a CMakeLists.txt or *.cmake file for target sources and included cmake files.
 * Returns { sourceToCmake: string[], includedCmake: string[] }.
 */
function parseCMake(text, rel, fileSet, allRelPaths) {
  // Strip # line comments.
  const noComments = text.replace(/#[^\n]*/g, '');
  const dir = path.posix.dirname(rel);
  const vars = new Map(); // VAR -> string[]
  const sourceTargets = new Map(); // srcRel -> count
  const includedCmake = new Map(); // cmakeRel -> count

  const resolveSrc = tok => {
    const clean = tok.replace(/^["']|["']$/g, '').replace(/^\$\{CMAKE_SOURCE_DIR\}\//, '').replace(/^\$\{CMAKE_CURRENT_SOURCE_DIR\}\//, '');
    if (!clean || clean.includes('$') || clean.startsWith('-')) return '';
    if (fileSet.has(clean)) return clean;
    if (dir && dir !== '.') {
      const joined = path.posix.normalize(dir + '/' + clean);
      if (fileSet.has(joined)) return joined;
    }
    return '';
  };

  const expandTokens = rawArgs => {
    const toks = rawArgs.trim().split(/\s+/).filter(Boolean);
    const out = [];
    for (const t of toks) {
      const vm = /^\$\{([A-Za-z0-9_]+)\}$/.exec(t.replace(/^["']|["']$/g, ''));
      if (vm && vars.has(vm[1])) {
        for (const v of vars.get(vm[1])) out.push(v);
      } else {
        out.push(t);
      }
    }
    return out;
  };

  // Scan top-level CMake commands: set(...), list(APPEND ...), file(GLOB ...), add_library/executable, target_sources, include.
  const cmdRx = /\b(set|list|file|add_library|add_executable|target_sources|include)\s*\(([^()]*)\)/gi;
  let m;
  while ((m = cmdRx.exec(noComments))) {
    const cmd = m[1].toLowerCase();
    const args = m[2];
    if (cmd === 'set') {
      const toks = args.trim().split(/\s+/).filter(Boolean);
      if (toks.length >= 2) {
        const name = toks[0];
        const vals = [];
        for (let i = 1; i < toks.length; ++i) {
          const r = resolveSrc(toks[i]);
          if (r) vals.push(r);
        }
        if (vals.length) vars.set(name, vals);
      }
    } else if (cmd === 'list') {
      const toks = args.trim().split(/\s+/).filter(Boolean);
      if (toks.length >= 3 && toks[0].toUpperCase() === 'APPEND') {
        const name = toks[1];
        const cur = vars.get(name) || [];
        for (let i = 2; i < toks.length; ++i) {
          const expanded = expandTokens(toks[i]);
          for (const x of expanded) {
            const r = resolveSrc(x);
            if (r) cur.push(r);
          }
        }
        if (cur.length) vars.set(name, cur);
      }
    } else if (cmd === 'file') {
      const toks = args.trim().split(/\s+/).filter(Boolean);
      if (toks.length >= 3 && (toks[0].toUpperCase() === 'GLOB' || toks[0].toUpperCase() === 'GLOB_RECURSE')) {
        const name = toks[1];
        const cur = [];
        for (let i = 2; i < toks.length; ++i) {
          if (toks[i] === 'CONFIGURE_DEPENDS') continue;
          const pat = toks[i].replace(/^["']|["']$/g, '').replace(/^\$\{CMAKE_SOURCE_DIR\}\//, '');
          if (pat.includes('$')) continue;
          const rx = globToRegex(pat);
          for (let j = 0; j < allRelPaths.length; ++j) {
            if (rx.test(allRelPaths[j])) cur.push(allRelPaths[j]);
          }
        }
        if (cur.length) vars.set(name, cur);
      }
    } else if (cmd === 'add_library' || cmd === 'add_executable' || cmd === 'target_sources') {
      const toks = expandTokens(args);
      for (let i = 1; i < toks.length; ++i) {
        const t = toks[i];
        if (t === 'STATIC' || t === 'SHARED' || t === 'INTERFACE' || t === 'MODULE' || t === 'OBJECT' ||
            t === 'PRIVATE' || t === 'PUBLIC' || t === 'WIN32' || t === 'MACOSX_BUNDLE' || t === 'EXCLUDE_FROM_ALL') {
          continue;
        }
        const r = resolveSrc(t);
        if (r && r !== rel) sourceTargets.set(r, (sourceTargets.get(r) || 0) + 1);
      }
    } else if (cmd === 'include') {
      const toks = args.trim().split(/\s+/).filter(Boolean);
      if (toks.length >= 1) {
        const r = resolveSrc(toks[0]);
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
 */
function scanFile(rel, text, env) {
  const { fileSet, allRelPaths, adapterStates, nodeExists } = env;
  const ext = extOf(rel);
  const fid = 'f:' + rel;
  const testFile = isTestFile(rel);

  const directEdges = new Map();
  const definedGlobals = new Map();
  const readGlobals = new Map();
  const definedCmds = new Set();
  const calledCmds = new Map();
  const cmakeSources = new Map();
  let dropped = 0;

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

  const runAdapters = (noComments, cleanHtml) => {
    for (let i = 0; i < LINK_ADAPTERS.length; ++i) {
      const la = LINK_ADAPTERS[i].links;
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
  if (LINK_ADAPTERS.some(a => a.links.handlesFile && a.links.handlesFile(rel))) {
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
    let m;
    while ((m = incRx.exec(text))) {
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
    let m;
    while ((m = scriptTagRx.exec(cleanHtml))) {
      const target = resolveRelative(rel, m[1], fileSet, false);
      if (target) addDirect('f:' + target, 'script', CERTAINTY.script);
    }

    // Inline <script> blocks
    const inlineRx = /<script(?:\s+[^>]*)?>([\s\S]*?)<\/script>/gi;
    while ((m = inlineRx.exec(cleanHtml))) {
      const body = stripJsComments(m[1]);
      const strRx = /['"]([^'"\n]+\.(?:js|mjs|cjs))(?:\?[^'"]*)?['"]/g;
      let sm;
      while ((sm = strRx.exec(body))) {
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
  let m;
  while ((m = impRx.exec(noComments))) {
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
  while ((m = workerRx.exec(noComments))) {
    const target = resolveRelative(rel, m[1], fileSet, false);
    if (target) addDirect('f:' + target, 'script', CERTAINTY.script);
  }
  const multiLoadRx = /\b(?:importScripts|need)\s*\(([^)]+)\)/g;
  while ((m = multiLoadRx.exec(noComments))) {
    const argStr = m[1];
    const srx = /['"]([^'"\n]+)['"]/g;
    let sm;
    while ((sm = srx.exec(argStr))) {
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
    while ((m = urlRx.exec(noComments))) {
      let target = resolveRelative(rel, m[1], fileSet, false);
      if (!target && fileSet.has(m[1].replace(/^\.\//, ''))) target = m[1].replace(/^\.\//, '');
      if (target && !isTestFile(target)) addDirect('f:' + target, 'test', CERTAINTY.test);
    }
    const repoPathRx = /['"]((?:ui|src|lib|app|tools|docs)\/[A-Za-z0-9_./-]+\.(?:js|mjs|cjs|ts|cpp|c|h|hpp|json|html|css))['"]/g;
    while ((m = repoPathRx.exec(noComments))) {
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
    while ((m = bareRx.exec(noComments))) {
      addDirect('f:' + m[1], 'test', CERTAINTY.guess);
    }
  }

  void nodeExists;
  return { directEdges, definedGlobals, readGlobals, definedCmds, calledCmds, cmakeSources, dropped };
}

/**
 * Build the live, incrementally-updatable link graph for an atlas index.
 * @param {ReturnType<import('./index.mjs').buildIndex>} index
 * @param {{ minCertainty?: number }} [opts]
 */
export function buildLinks(index, opts = {}) {
  const t0 = performance.now();
  const minCertainty = opts.minCertainty == null ? MIN_CERTAINTY : opts.minCertainty;
  const root = index.root;
  const fileSet = new Set(index.fileNodes.keys());
  const allRelPaths = [...fileSet].sort();

  const adapterStates = LINK_ADAPTERS.map(a => (a.links.init ? a.links.init(root, fileSet) : null));
  const reloadAdapters = norm => {
    for (let i = 0; i < LINK_ADAPTERS.length; ++i) {
      if (LINK_ADAPTERS[i].links.reload) LINK_ADAPTERS[i].links.reload(norm, root, fileSet, adapterStates[i]);
    }
  };

  // Per-file extracted facts and inverted indexes for O(degree) incremental updates.
  /** @type {Map<string, ReturnType<typeof scanFile>>} */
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
  const outAdj = new Map();
  const inAdj = new Map();

  let droppedTotal = 0;
  let droppedAmbiguous = 0;
  let versionCounter = 0;
  let cachedRev = '';
  let cachedAll = null;
  let cachedBetweenAll = null;

  const makeEnv = () => ({
    fileSet,
    allRelPaths,
    adapterStates,
    minCertainty,
    nodeExists: id => index.nodes.has(id),
  });

  /** Resolve unique owner file for global `gName` (empty string if ambiguous -> dropped as guess). */
  function resolveGlobalOwner(gName) {
    const defs = globalDefiners.get(gName);
    if (!defs || defs.size === 0) {
      globalOwner.delete(gName);
      return '';
    }
    const unconditional = [];
    for (const [rel, cond] of defs) {
      if (!cond) unconditional.push(rel);
    }
    if (unconditional.length === 1) {
      globalOwner.set(gName, unconditional[0]);
      return unconditional[0];
    }
    for (let i = 0; i < LINK_ADAPTERS.length; ++i) {
      const tie = LINK_ADAPTERS[i].links.resolveGlobalTieBreak;
      if (typeof tie === 'function') {
        const owner = tie(gName, defs, unconditional, adapterStates[i]);
        if (owner) {
          globalOwner.set(gName, owner);
          return owner;
        }
      }
    }
    globalOwner.set(gName, '');
    return '';
  }

  /** Resolve target node id for a command `cmdId`: exact symbol node if indexed, else defining file. */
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

  /** Recompute all outgoing edges for a single tracked file `rel`, updating outAdj and inAdj. */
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

    const nextOut = new Map();
    const put = (to, kind, n, certainty) => {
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

  /** Register a file's extracted facts into inverted indexes. */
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

  /** Remove a file's previous facts from inverted indexes; returns sets of affected globals/cmds/cmake srcs. */
  function unregisterFacts(rel) {
    const old = fileFacts.get(rel);
    const affectedGlobals = new Set();
    const affectedCmds = new Set();
    const affectedSrcs = new Set();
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
  for (let i = 0; i < allRelPaths.length; ++i) {
    const rel = allRelPaths[i];
    const ext = extOf(rel);
    const handledByAdapter = LINK_ADAPTERS.some(a => a.links.handlesFile && a.links.handlesFile(rel));
    if (!handledByAdapter && !isCMakeFile(rel) && !JS_EXTS.has(ext) && !HTML_EXTS.has(ext) && !CPP_EXTS.has(ext)) {
      continue;
    }
    const abs = path.join(root, rel);
    let st;
    try { st = fs.statSync(abs); } catch { continue; }
    if (!st.isFile() || st.size > MAX_SCAN_BYTES) continue;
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

  /** Serialize an array of `{ from, to, n, kind }` records into the column-oriented `Links` wire format. */
  function encodeLinks(edgeList) {
    edgeList.sort((a, b) =>
      (a.from < b.from ? -1 : a.from > b.from ? 1 : 0) ||
      (a.to < b.to ? -1 : a.to > b.to ? 1 : 0) ||
      (a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : 0)
    );
    const ids = [];
    const idMap = new Map();
    const kinds = [];
    const kindMap = new Map();
    const len = edgeList.length;
    const from = new Array(len);
    const to = new Array(len);
    const n = new Array(len);
    const kind = new Array(len);

    const idxOf = id => {
      let i = idMap.get(id);
      if (i === undefined) { i = ids.length; ids.push(id); idMap.set(id, i); }
      return i;
    };
    const kindOf = k => {
      let i = kindMap.get(k);
      if (i === undefined) { i = kinds.length; kinds.push(k); kindMap.set(k, i); }
      return i;
    };

    for (let i = 0; i < len; ++i) {
      const e = edgeList[i];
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
    const list = [];
    for (const [fromId, map] of outAdj) {
      for (const e of map.values()) list.push({ from: fromId, to: e.to, n: e.n, kind: e.kind });
    }
    cachedAll = encodeLinks(list);
    return cachedAll;
  }

  /** Return the set of node ids in `id`'s subtree (file/folder/product/symbol). */
  function subtreeIds(id) {
    const rootNode = index.nodes.get(id);
    if (!rootNode) return null;
    const set = new Set();
    const stack = [rootNode];
    while (stack.length) {
      const cur = stack.pop();
      set.add(cur.id);
      for (let i = 0; i < cur.children.length; ++i) stack.push(cur.children[i]);
    }
    return set;
  }

  /**
   * Return all links entering or leaving `id` (or its subtree if `id` is a container),
   * in `Links` wire format. Internal edges with both ends inside `id` are excluded.
   */
  function forNode(id) {
    const sub = subtreeIds(id);
    if (!sub) return null;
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

  /** Find which module in `moduleSet` owns node `id` (walking up parent pointers). */
  function moduleOfNode(id, moduleSet, cache) {
    const hit = cache.get(id);
    if (hit !== undefined) return hit;
    let cur = index.nodes.get(id);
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
    const defaultProducts = !moduleIds || !moduleIds.length;
    if (defaultProducts && cachedBetweenAll) return cachedBetweenAll;

    const mods = defaultProducts
      ? [...index.nodes.values()].filter(n => n.kind === 'product').map(n => n.id)
      : moduleIds.filter(id => index.nodes.has(id));
    const modSet = new Set(mods);
    const cache = new Map();
    const agg = new Map(); // "mFrom|mTo|kind" -> { from, to, kind, n }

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
    if (defaultProducts) cachedBetweenAll = res;
    return res;
  }

  /** Summary counts for diagnostics and tests. */
  function stats() {
    let edges = 0;
    const byKind = {};
    const nodeSet = new Set();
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
