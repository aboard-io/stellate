// System atlas index: builds the zoomable tree of tracked repository files
// (system > products > folders > files > symbols), lays it out with ui/lib/atlas/math.js,
// cuts it into Chunk objects (<= 600 nodes, <= 64 KB JSON), and updates incrementally on edit.
// MIT
import { isCode, parts, rest as restParser } from './parse.mjs';
import { grow, hasParts, locate } from './json.mjs';
import { MEDIA_EXTS, picture } from './media.mjs';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dataOf, format } from './format.mjs';
import { isWhole, sheetOf } from './kinds.mjs';
import { CLASSES, tokenizeLines } from './tokens.mjs';

const require = createRequire(import.meta.url);
const A = require('../../ui/lib/atlas/math.js');

export const ROOT_ID = 'system';
export const MAX_CHUNK_NODES = 600;
export const MAX_CHUNK_BYTES = 65536;
export const ROOT_ASPECT = 1.6;
const GROUP_FANOUT = 180;
const GROUP_TARGET = 135;
const LEVEL1_NODE_CAP = 48;
const LEVEL1_BYTE_CAP = 9500;
const DEEP_NODE_CAP = 360;
const DEEP_BYTE_CAP = 48000;

export const IMAGE_EXTS = new Set(['svg', 'png', 'webp', 'jpg', 'jpeg', 'gif', 'ico']);
export const DATA_EXTS = new Set(['json', 'mid', 'midi', 'wasm', 'bin', 'ttf', 'woff2', 'wav', 'mp3', 'ogg', 'npz', 'als', 'webmanifest']);
const TEXT_DATA_EXTS = new Set(['json', 'webmanifest']);
const SCAN_EXTS = new Set(['go', 'rs', 'java', 'kt', 'swift', 'cs', 'rb', 'proto', 'js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx', 'cpp', 'cc', 'cxx', 'c', 'h', 'hpp', 'mm', 'spl', 'md', 'css', 'py', 'html', 'sh', 'cmake', 'yml', 'yaml', 'inc']);
const TEXT_EXTS = new Set([
  'go', 'rs', 'java', 'kt', 'swift', 'cs', 'rb', 'proto',
  'js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx', 'cpp', 'cc', 'cxx', 'c', 'h', 'hpp', 'mm', 'inc',
  'spl', 'md', 'txt', 'css', 'html', 'svg', 'xml', 'py', 'sh', 'cmake', 'tsv', 'csv',
  'json', 'webmanifest', 'yml', 'yaml', 'conf', 'service', 'license', 'gitignore', 'editorconfig',
]);

/** What kind of thing a file is, by the folder it is in: the same five in every product, one color and one place each (docs/ZUI-DESIGN.md, Kinds).
 * Color says the kind. The product is said by its place and its heading. */
export const ROLES = [
  { id: 'ui', name: 'Interface', color: '#7fa6d6', main: true, dirs: ['ui'] },
  { id: 'engine', name: 'Engine', color: '#e29a72', main: true, dirs: ['src', 'wasm', 'cmake', 'third_party', 'plugins', 'CMakeLists.txt', '.clang-tidy', '.clang-format'] },
  { id: 'tools', name: 'Tools', color: '#cdb565', main: false, dirs: [] },
  { id: 'tests', name: 'Tests', color: '#86bf98', main: false, dirs: ['tests'] },
  { id: 'docs', name: 'Docs', color: '#b59dcf', main: false, dirs: ['docs'] },
];
const roleOf = rel => {
  const top = rel.split('/', 1)[0], hit = ROLES.find(q => q.dirs.includes(top));
  return hit || (!rel.includes('/') && (/\.(md|txt)$/.test(rel) || rel === 'LICENSE') ? ROLES[4] : ROLES[2]);
};
/** The kinds of file in a repository that says nothing about itself (no products/products.json). They are told from the file's own path, as
 * tests and documents sit beside the code they are for in most of them. */
export const PLAIN_ROLES = [
  { id: 'code', name: 'Code', color: '#7fa6d6', main: true, dirs: [] },
  { id: 'vendor', name: 'Third party', color: '#e29a72', main: true, dirs: [] },
  { id: 'data', name: 'Settings and data', color: '#cdb565', main: false, dirs: [] },
  { id: 'tests', name: 'Tests', color: '#86bf98', main: false, dirs: [] },
  { id: 'docs', name: 'Docs', color: '#b59dcf', main: false, dirs: [] },
];
const VENDORED = /(^|\/)(vendor|third_party|thirdparty|node_modules)\//i;
const TESTING = /(^|\/)(tests?|testdata|__tests__|specs?|e2e|fixtures|testing)\/|[._-](test|spec)s?\.[a-z]+$/i;
const PROSE = /(^|\/)(docs?|documentation|licenses)\/|\.(md|mdx|rst|adoc|txt)$|(^|\/)(licen[cs]e|notice|readme|authors|copying|changelog|contributing)[^/]*$/i;
const SETTINGS = /\.(json|ya?ml|toml|ini|cfg|conf|lock|sum|mod|work|xml|csv|tsv|pem|key|crt|svg|png|jpe?g|gif|webp|ico|woff2?|ttf|bin|wasm)$|(^|\/)\.[^/]+$|(^|\/)OWNERS(_ALIASES)?$/i;
/** @param {string} rel */
export function plainRole(rel) {
  const id = VENDORED.test(rel) ? 'vendor' : TESTING.test(rel) ? 'tests' : PROSE.test(rel) ? 'docs' : SETTINGS.test(rel) ? 'data' : 'code';
  return PLAIN_ROLES.find(q => q.id === id);
}
const LOOSE = 'Top files';
const MOST_GROUPS = 24;
/** The first level of a repository that says nothing about itself: its own folders. A folder that has most of the files is no level at all,
 * so the largest is opened into its own folders while it has over a third of the files and there is room for them. Gives file -> folder.
 * @param {string[]} files */
export function folderGroups(files) {
  /** @type {Map<string, string[]>} */ const groups = new Map();
  const put = (/** @type {string} */ k, /** @type {string} */ f) => { const l = groups.get(k); if (l) l.push(f); else groups.set(k, [f]); };
  for (const f of files) put(f.includes('/') ? f.slice(0, f.indexOf('/')) : LOOSE, f);
  /** the folders directly in one, past those that hold a single folder and nothing else */
  const split = (/** @type {string} */ dir) => {
    for (let at = dir; ;) {
      /** @type {Map<string, string[]>} */ const l = new Map();
      for (const f of groups.get(dir) || []) {
        const rest = f.slice(at.length + 1), i = rest.indexOf('/'), k = i < 0 ? '' : at + '/' + rest.slice(0, i), was = l.get(k);
        if (was) was.push(f);
        else l.set(k, [f]);
      }
      if (l.size !== 1 || l.has('')) return l;
      at = [...l.keys()][0];
    }
  };
  for (let n = 0; n < 6; ++n) {
    const next = [...groups].filter(([k, l]) => k !== LOOSE && l.length > files.length * 0.34).sort((a, b) => b[1].length - a[1].length)
      .map(([k]) => /** @type {[string, Map<string, string[]>]} */ ([k, split(k)])).find(([, l]) => l.size > 1);
    if (!next) break;
    const [dir, parts] = next, room = MOST_GROUPS - groups.size;
    // (where there are too many to stand on the first level, the largest do, and the rest stay together under the folder's own name)
    const own = [...parts].filter(([k]) => k).sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1)).slice(0, Math.max(0, room));
    if (!own.length) break;
    groups.delete(dir);
    for (const [k, l] of own) groups.set(k, l);
    const left = [...parts].filter(([k]) => !own.some(q => q[0] === k)).flatMap(([, l]) => l);
    if (left.length) groups.set(dir, left);
    if (left.length > files.length * 0.34) break;
  }
  const out = new Map();
  for (const [k, l] of groups) for (const f of l) out.set(f, k);
  return out;
}
const PRODUCT_COLOR = '#a5a49c';
/** The other ways to lay the first level, each one more small chunk over the same parts: for a tall window, and turned about (kind, then product). */
export const VIEWS = ['system~tall', 'system~kind', 'system~kind~tall'];
const TALL_ASPECT = 0.52;

const round6 = v => Math.round(v * 1e6) / 1e6;
const round2 = v => Math.round(v * 100) / 100;
const clamp01 = v => (v <= 0 ? 0 : v >= 1 ? 1 : v);

/**
 * Deterministic filesystem- and URL-safe key for static export, mirrored in source-http.js.
 * Keeps [A-Za-z0-9.-], escapes everything else as ~XX, and hashes keys over 140 chars.
 * @param {string} id
 */
export function safeId(id) {
  let out = '';
  for (let i = 0; i < id.length; ++i) {
    const c = id.charCodeAt(i);
    if ((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 45 || c === 46) out += id[i];
    else if (c < 256) out += '~' + c.toString(16).padStart(2, '0');
    else out += '~u' + c.toString(16).padStart(4, '0');
  }
  if (out.length <= 140) return out;
  let h1 = 0x811c9dc5, h2 = 0x9e3779b9;
  for (let i = 0; i < id.length; ++i) {
    const c = id.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  return out.slice(0, 120) + '~h' + h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

function extOf(relPath) {
  const base = path.basename(relPath);
  const dot = base.lastIndexOf('.');
  if (dot <= 0) return '';
  return base.slice(dot + 1).toLowerCase();
}

function fileKind(relPath) {
  const ext = extOf(relPath);
  if (IMAGE_EXTS.has(ext)) return 'image';
  if (DATA_EXTS.has(ext)) return 'data';
  if (ext === 'md' || ext === 'txt' || ext === 'license' || path.basename(relPath) === 'LICENSE') return 'doc';
  return 'code';
}

function hasTextContent(relPath) {
  const ext = extOf(relPath);
  if (IMAGE_EXTS.has(ext)) return false;
  if (DATA_EXTS.has(ext)) return TEXT_DATA_EXTS.has(ext);
  if (TEXT_EXTS.has(ext)) return true;
  const base = path.basename(relPath);
  return base === 'CMakeLists.txt' || base === 'LICENSE' || base === '_headers' || base === '.gitignore' || base === '.editorconfig';
}

/** Whether a file whose name says nothing of it (Makefile, OWNERS, Dockerfile) is text: no zero byte in the first of it @param {Buffer} b */
const looksLikeText = b => b.length > 0 && !b.subarray(0, 8000).includes(0);

/** Verify a path resolves inside realRoot, blocking symlinks escaping the repository. */
function isInsideRoot(absPath, realRoot) {
  try {
    const real = fs.realpathSync(absPath);
    return real === realRoot || real.startsWith(realRoot + path.sep);
  } catch {
    return false;
  }
}

/** Convert glob patterns from products/products.json (same semantics as tools/products.mjs). */
function globToRegex(g) {
  return new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*') + '$');
}

/**
 * List tracked files with `git ls-files -z` (never untracked or ignored).
 * Falls back to a .gitignore-respecting walker only when git is unavailable for `root`.
 */
function discoverFiles(root, realRoot) {
  try {
    const raw = execFileSync('git', ['ls-files', '-z'], {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 1 << 26,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const out = [];
    for (const rel of raw.split('\0')) {
      if (!rel) continue;
      const abs = path.join(root, rel);
      try {
        const st = fs.lstatSync(abs);
        if (st.isSymbolicLink()) {
          if (!isInsideRoot(abs, realRoot)) continue;
          if (!fs.statSync(abs).isFile()) continue;
        } else if (!st.isFile()) {
          continue;
        }
        out.push(rel.split(path.sep).join('/'));
      } catch {
        // Tracked file deleted from working tree: skip.
      }
    }
    return { files: out, fromGit: true };
  } catch {
    return { files: walkFallback(root, realRoot), fromGit: false };
  }
}

/** Fallback directory walker used only when `git ls-files` cannot run on `root`. */
function walkFallback(root, realRoot) {
  const ignoreRules = [];
  try {
    const gi = fs.readFileSync(path.join(root, '.gitignore'), 'utf8');
    for (const raw of gi.split('\n')) {
      const line = raw.trim();
      if (!line || line.startsWith('#') || line.startsWith('!')) continue;
      const anchored = line.startsWith('/');
      const dirOnly = line.endsWith('/');
      const pat = line.replace(/^\/+/, '').replace(/\/+$/, '');
      const rx = new RegExp((anchored ? '^' : '(?:^|/)') + pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*') + (dirOnly ? '(?:/|$)' : '(?:/|$)'));
      ignoreRules.push(rx);
    }
  } catch { /* no .gitignore */ }

  const out = [];
  const skipDir = new Set(['.git', 'node_modules', '__pycache__', 'dist', 'build-vsts']);
  function walk(dir, prefix) {
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const name = e.name;
      if (name === '.git' || name === '.DS_Store') continue;
      const rel = prefix ? prefix + '/' + name : name;
      if (e.isDirectory()) {
        if (skipDir.has(name) || name.startsWith('build')) continue;
        if (ignoreRules.some(rx => rx.test(rel + '/'))) continue;
        walk(path.join(dir, name), rel);
      } else if (e.isFile() || e.isSymbolicLink()) {
        if (ignoreRules.some(rx => rx.test(rel))) continue;
        const abs = path.join(dir, name);
        if (e.isSymbolicLink()) {
          if (!isInsideRoot(abs, realRoot)) continue;
          try { if (!fs.statSync(abs).isFile()) continue; } catch { continue; }
        }
        out.push(rel);
      }
    }
  }
  walk(root, '');
  return out;
}

/**
 * Compute per-file last commit timestamp and commit count in a single `git log` pass.
 * Returns { lastTs: Map<string, number>, commits: Map<string, number>, ok: boolean }.
 */
function readGitHistory(root) {
  const lastTs = new Map();
  const commits = new Map();
  try {
    const raw = execFileSync('git', ['log', '--no-renames', '--format=@%ct', '--name-only'], {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 1 << 27,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    let ts = 0;
    let start = 0;
    const len = raw.length;
    while (start < len) {
      let end = raw.indexOf('\n', start);
      if (end < 0) end = len;
      if (end > start) {
        if (raw.charCodeAt(start) === 64) { // '@'
          ts = parseInt(raw.slice(start + 1, end), 10) || 0;
        } else {
          const f = raw.slice(start, end);
          if (!lastTs.has(f)) lastTs.set(f, ts);
          commits.set(f, (commits.get(f) || 0) + 1);
        }
      }
      start = end + 1;
    }
    return { lastTs, commits, ok: true };
  } catch {
    return { lastTs, commits, ok: false };
  }
}

/** A Markdown file as it is read: headings in headings, and under each its paragraphs, lists, tables, quotes and code, in their order. level: 1 to 6 for a heading, 9 for what is under one */
function scanMarkdown(lines) {
  const out = [], plain = s => s.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`]+/g, '').replace(/\s+/g, ' ').trim(), n = lines.length; let i = 0;
  if (lines[0] === '---') { const k = lines.indexOf('---', 1); if (k > 0) i = k + 1; }
  while (i < n) {
    const l = lines[i]; if (!l.trim()) { ++i; continue; }
    const m = /^(#{1,6})\s+(.+?)\s*#*$/.exec(l); if (m) { out.push({ name: plain(m[2]).slice(0, 72) || 'Heading', kind: 'heading', line: i, endLine: n, level: m[1].length }); ++i; continue; }
    const a = i, fence = /^\s*(```+|~~~+)\s*(\S*)/.exec(l); let kind = 'text', name;
    if (fence) { ++i; while (i < n && !lines[i].trimStart().startsWith(fence[1])) ++i; ++i; kind = 'code-block'; name = (lines[a + 1] || '').trim(); }
    else { const list = /^\s*([-*+]|\d+[.)])\s/; kind = /^\s*\|/.test(l) ? 'table' : list.test(l) ? 'list' : /^\s*>/.test(l) ? 'quote' : 'text'; while (i < n && !/^#{1,6}\s/.test(lines[i]) && (lines[i].trim() || kind === 'list' && (list.test(lines[i + 1] || '') || /^\s{2,}\S/.test(lines[i + 1] || ''))) && !(i > a && /^\s*(```|~~~)/.test(lines[i]) && kind !== 'list')) ++i; name = plain(l.replace(list, '').replace(/^\s*[>|]\s*/, '').replace(/\s*\|\s*/g, ', ')).replace(/,\s*$/, ''); }
    i = Math.min(n, Math.max(i, a + 1)); out.push({ name: (name || kind).slice(0, 60), kind, line: a, endLine: i, level: 9 });
  }
  // a heading goes on to the next one that is not under it, and what stands alone under one is the heading's own text
  out.forEach((q, k) => { if (q.level < 9) { const e = out.slice(k + 1).find(r => r.level <= q.level); q.endLine = e ? e.line : n; } });
  const kept = out.filter((q, k) => !(q.level === 9 && k > 0 && out[k - 1].level < 9 && (k + 1 === out.length || out[k + 1].level < 9 && out[k + 1].level <= out[k - 1].level)));
  return kept.length > 1 || kept[0]?.level < 9 ? kept : [];
}

/** how a thing is declared in the languages that are read a line at a time: its name, and what it is @type {Record<string, Array<[RegExp, string]>>} */
const DECLARED = (() => {
  const java = /** @type {Array<[RegExp, string]>} */ ([
    [/^ {0,4}(?:(?:public|private|protected|internal|abstract|final|static|sealed|open|data|partial)\s+)*(?:class|interface|enum|record|struct|object|protocol|extension|actor)\s+(\w+)/, 'class'],
    [/^\s{0,8}(?:@\w+\s+)*(?:(?:public|private|protected|internal|override|static|final|suspend|open|async|virtual|mutating)\s+)*(?:fun|func)\s+(?:<[^>]*>\s*)?(\w+)/, 'function'],
    [/^\s{2,8}(?:(?:public|private|protected|internal|static|final|override|async|virtual|abstract|synchronized)\s+)+[\w<>[\],.? ]+\s(\w+)\s*\([^;]*$/, 'function'],
  ]);
  return {
    go: [[/^func\s+(?:\([^)]*\)\s*)?(\w+)/, 'function'], [/^type\s+(\w+)/, 'class'], [/^(?:var|const)\s+(\w+)/, 'const']],
    rs: [[/^\s{0,8}(?:pub(?:\([^)]*\))?\s+)?(?:(?:async|const|unsafe|extern(?:\s+"[^"]*")?)\s+)*fn\s+(\w+)/, 'function'], [/^(?:pub(?:\([^)]*\))?\s+)?(?:struct|enum|trait|union|type|mod)\s+(\w+)[^;]*$/, 'class']],
    rb: [[/^\s{0,6}(?:class|module)\s+([\w:]+)/, 'class'], [/^\s{0,8}def\s+([\w.?!=]+)/, 'function']],
    proto: [[/^(?:message|enum|service)\s+(\w+)/, 'class'], [/^\s+rpc\s+(\w+)/, 'function']],
    java, kt: java, swift: java, cs: java,
  };
})();

/**
 * Cheap single-pass symbol scanner for js/mjs/ts/cpp/h/spl/md.
 * Returns [{ name, kind, line, endLine }] with 0-based line numbers.
 */
export function scanSymbols(text, relPath) {
  const ext = extOf(relPath);
  if (!SCAN_EXTS.has(ext)) return [];
  if (relPath.startsWith('ui/vendor/')) return [];
  const tree = isCode(ext) && text.length < 2e6 ? parts(text, ext) : null;
  if (tree && tree.length) return tree;
  const lines = text.split('\n');
  // Skip minified/bundled files so they don't flood the tree with garbage symbols.
  if (text.length > 10000 && text.length / Math.max(1, lines.length) > 300) return [];

  /** @type {Array<{ name: string, kind: string, line: number, endLine: number }>} */
  const raw = [];
  const add = (name, kind, line) => {
    if (!name || name.length > 80) return;
    raw.push({ name, kind, line, endLine: lines.length });
  };

  if (ext === 'js' || ext === 'mjs' || ext === 'cjs' || ext === 'ts' || ext === 'tsx' || ext === 'jsx') {
    const isCommandFile = relPath.startsWith('ui/os/app/') || text.includes('C.def') || text.includes('C.defs');
    for (let i = 0; i < lines.length; ++i) {
      const l = lines[i];
      if (!l || l.length > 500) continue;
      const trim = l.trimStart();
      if (trim.startsWith('//') || trim.startsWith('*') || trim.startsWith('/*')) continue;

      let m;
      if ((m = /^(?: {0,4})(?:export\s+(?:default\s+)?)?(?:async\s+)?function\s*\*?\s+([A-Za-z_$][\w$]*)\s*\(/.exec(l))) {
        add(m[1], 'function', i);
      } else if ((m = /^(?: {0,4})(?:export\s+(?:default\s+)?)?class\s+([A-Za-z_$][\w$]*)\b/.exec(l))) {
        add(m[1], 'class', i);
      } else if ((m = /^(?: {0,2})(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?(?:\([^)]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>|function\b)/.exec(l))) {
        add(m[1], 'function', i);
      } else if ((m = /^(?: {0,2})(?:window|globalThis|root)\.(S88[A-Za-z0-9_]*)\s*=(?!=)/.exec(l))) {
        add(m[1], 'class', i);
      } else if ((m = /^(?: {0,2})[A-Z]\.([a-zA-Z_][\w$]*)\s*=\s*(?:async\s+)?(?:\(|[a-zA-Z_$][\w$]*\s*=>|function\b)/.exec(l))) {
        add(m[1], 'function', i);
      }

      if (isCommandFile) {
        let cm;
        if ((cm = /\bC\.def\(\s*['"]([a-zA-Z][\w.-]*)['"]/.exec(l))) {
          add(cm[1], 'command', i);
        } else if ((cm = /^\s*\{\s*id:\s*['"]([a-zA-Z][\w]*\.[a-zA-Z][\w.-]*)['"]/.exec(l))) {
          add(cm[1], 'command', i);
        } else if ((cm = /\bA\.labCommands\(\s*['"]([a-zA-Z][\w.-]*)['"]/.exec(l))) {
          add(cm[1] + '.*', 'command', i);
        }
      }
    }
  } else if (ext === 'cpp' || ext === 'cc' || ext === 'cxx' || ext === 'c' || ext === 'h' || ext === 'hpp' || ext === 'mm') {
    const ctrl = new Set(['if', 'for', 'while', 'switch', 'catch', 'else', 'return', 'sizeof', 'static_assert', 'defined', 'decltype']);
    for (let i = 0; i < lines.length; ++i) {
      const l = lines[i];
      if (!l || l.length > 400) continue;
      const trim = l.trimStart();
      if (trim.startsWith('//') || trim.startsWith('*') || trim.startsWith('/*') || trim.startsWith('#')) continue;
      let m;
      if ((m = /^(?: {0,4})(?:template\s*<[^>]*>\s*)?(?:class|struct|enum(?:\s+class)?|namespace)\s+([A-Za-z_]\w*)\b/.exec(l))) {
        if (!l.trimEnd().endsWith(';')) add(m[1], 'class', i);
      } else if ((m = /^(?: {0,2})(?:(?:static|inline|constexpr|virtual|extern|friend)\s+)*(?:[\w:*&<>]+\s+)+([A-Za-z_~][\w:~]*)\s*\([^;]*$/.exec(l))) {
        const nm = m[1];
        if (!ctrl.has(nm) && (l.includes('{') || (i + 1 < lines.length && lines[i + 1].trimStart().startsWith('{')))) {
          add(nm, 'function', i);
        }
      }
    }
  } else if (DECLARED[ext]) {
    for (let i = 0; i < lines.length; ++i) {
      const l = lines[i];
      if (!l || l.length > 400) continue;
      for (const [rx, kind] of DECLARED[ext]) {
        const m = rx.exec(l);
        if (m) {
          if (m[1] !== '_') add(m[1], kind, i);
          break;
        }
      }
    }
  } else if (ext === 'spl') {
    for (let i = 0; i < lines.length; ++i) {
      const l = lines[i];
      if (!l || l[0] === '#') continue;
      let m;
      if ((m = /^(?:def|fn)\s+([A-Za-z_][\w-]*)\s*\(/.exec(l))) {
        add(m[1], 'def', i);
      } else if ((m = /^let\s+([A-Za-z_][\w-]*)\s*=/.exec(l))) {
        add(m[1], 'def', i);
      }
    }
  } else if (ext === 'md') return scanMarkdown(lines);
  else if (ext === 'css') {
    for (let i = 0; i < lines.length; ++i) { const m = /^(?!\s|\/\*|\})([^{]+)\{/.exec(lines[i]); if (m) add(m[1].trim().slice(0, 72), 'rule', i); }
  } else if (ext === 'py') {
    for (let i = 0; i < lines.length; ++i) { const m = /^ {0,4}(?:async\s+)?(def|class)\s+(\w+)/.exec(lines[i]); if (m) add(m[2], m[1] === 'class' ? 'class' : 'function', i); }
  }
  // Where nothing has a name of its own, a file is in the blocks that blank lines make of it, each called by its first words.
  if (!raw.length && lines.length > 12) for (let i = 0; i < lines.length; ++i) if (lines[i].trim() && (i === 0 || !lines[i - 1].trim()) && !/^\s/.test(lines[i])) add(lines[i].replace(/^[\s#/*<!-]+/, '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'line ' + (i + 1), 'block', i);
  if (raw.length === 1 && raw[0].kind === 'block') return [];
  if (!raw.length) return [];
  if (raw[0].line > 3 && ext !== 'md') raw.unshift({ name: 'Top of file', kind: 'block', line: 0, endLine: 0 });
  // Compute each symbol's line span up to the next symbol (minimum 1 line).
  for (let i = 0; i < raw.length; ++i) {
    const nextLine = i + 1 < raw.length ? raw[i + 1].line : lines.length;
    raw[i].endLine = Math.max(raw[i].line + 1, nextLine);
  }
  return raw;
}

/** Extract image dimensions cheaply from PNG, WebP, or SVG headers. */
function readImageDimensions(absPath, ext) {
  try {
    if (ext === 'png') {
      const fd = fs.openSync(absPath, 'r');
      const buf = Buffer.alloc(24);
      const n = fs.readSync(fd, buf, 0, 24, 0);
      fs.closeSync(fd);
      if (n >= 24 && buf[0] === 0x89 && buf[1] === 0x50) {
        return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
      }
    } else if (ext === 'webp') {
      const fd = fs.openSync(absPath, 'r');
      const buf = Buffer.alloc(32);
      const n = fs.readSync(fd, buf, 0, 32, 0);
      fs.closeSync(fd);
      if (n >= 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
        const tag = buf.toString('ascii', 12, 16);
        if (tag === 'VP8X' && n >= 30) {
          return {
            width: 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16)),
            height: 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16)),
          };
        }
        if (tag === 'VP8 ' && n >= 30) {
          return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
        }
      }
    } else if (ext === 'svg') {
      const fd = fs.openSync(absPath, 'r');
      const buf = Buffer.alloc(1024);
      const n = fs.readSync(fd, buf, 0, 1024, 0);
      fs.closeSync(fd);
      const head = buf.toString('utf8', 0, n);
      const vb = /viewBox=["'][\d.\s-]+?\s+([\d.]+)\s+([\d.]+)["']/i.exec(head);
      if (vb) return { width: Math.round(+vb[1]), height: Math.round(+vb[2]) };
      const wm = /\bwidth=["']([\d.]+)/i.exec(head), hm = /\bheight=["']([\d.]+)/i.exec(head);
      if (wm && hm) return { width: Math.round(+wm[1]), height: Math.round(+hm[1]) };
    }
  } catch { /* ignore */ }
  return {};
}

const isTest = rel => rel.startsWith('tests/') || TESTING.test(rel);

/** Scan test files for referenced repo paths and basenames. */
function collectTestRefs(files, root, textCache) {
  const testedPaths = new Set();
  const testedByName = new Map(); // basename -> Set<testRel>
  for (const rel of files) {
    if (!isTest(rel)) continue;
    const ext = extOf(rel);
    if (!TEXT_EXTS.has(ext) && ext !== '') continue;
    let text = textCache.get(rel);
    if (text === undefined) {
      try { text = fs.readFileSync(path.join(root, rel), 'utf8'); } catch { continue; }
    }
    const dir = path.posix.dirname(rel);
    // Relative imports / requires / includes
    const impRx = /(?:from\s+['"]|require\(\s*['"]|need\(\s*['"]|#include\s*["'])([^'"]+)['"]/g;
    let m;
    while ((m = impRx.exec(text))) {
      const ref = m[1];
      if (ref.startsWith('.')) {
        const joined = path.posix.normalize(path.posix.join(dir, ref));
        testedPaths.add(joined);
      } else {
        testedPaths.add(ref);
      }
      const b = path.posix.basename(ref);
      let s = testedByName.get(b);
      if (!s) { s = new Set(); testedByName.set(b, s); }
      s.add(rel);
    }
    // Explicit repo paths or filenames in strings
    const fileRx = /\b([A-Za-z0-9_./-]+\.(?:js|mjs|ts|cpp|h|c|spl|json|css|html))\b/g;
    while ((m = fileRx.exec(text))) {
      const token = m[1];
      if (token.includes('/')) testedPaths.add(token.replace(/^\.\//, ''));
      const b = path.posix.basename(token);
      let s = testedByName.get(b);
      if (!s) { s = new Set(); testedByName.set(b, s); }
      s.add(rel);
    }
  }
  return { testedPaths, testedByName };
}

const natural = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
/** things called by number (bar 1, bar 2 … bar 10), which are looked for in that order */
function numbered(kids) {
  if (kids.length < 3) return false;
  const stem = /^\D*(?=\d)/.exec(kids[0].name)?.[0];
  return stem !== undefined && kids.every(k => k.name.startsWith(stem) && /\d/.test(k.name[stem.length] || ''));
}
export function compareByName(a, b) {
  const by = natural.compare(a.name, b.name);
  if (by) return by;
  return a.sortKey < b.sortKey ? -1 : a.sortKey > b.sortKey ? 1 : a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
}

/** Label an alphabetical bucket from its first and last child names. */
function bucketLabel(first, last) {
  const head = s => {
    const clean = s.replace(/^[^a-zA-Z0-9]+/, '');
    return (clean.slice(0, 3) || s.slice(0, 3)).toLowerCase();
  };
  const a = head(first), b = head(last);
  return a === b ? a + '\u2026' : a + ' \u2013 ' + b;
}

/**
 * Partition any container with > GROUP_FANOUT direct children into alphabetical groups
 * so no single container level ever exceeds chunk node or byte limits.
 */
export function bucketOverflow(node, nodesMap) {
  if (node.children.length > GROUP_FANOUT) {
    const sorted = node.children;
    const count = Math.ceil(sorted.length / GROUP_TARGET);
    const per = Math.ceil(sorted.length / count);
    const groups = [];
    for (let k = 0; k < count; ++k) {
      const slice = sorted.slice(k * per, (k + 1) * per);
      if (!slice.length) continue;
      // (three letters say where one is in the alphabet, and nothing of where one is in an order: that needs the names)
      const label = node.ordered ? `${slice[0].name} \u2013 ${slice[slice.length - 1].name}` : bucketLabel(slice[0].name, slice[slice.length - 1].name);
      const gid = 'g:' + node.id + '/' + k;
      const g = makeNode({
        id: gid,
        name: label,
        kind: 'folder',
        color: node.color,
        note: slice.length + ' items',
        parent: node,
        product: node.product,
        depth: node.depth + 1,
        layered: node.layered,
      });
      g.isGroup = true;
      g.ordered = node.ordered;
      for (const c of slice) {
        c.parent = g;
        g.children.push(c);
      }
      nodesMap.set(gid, g);
      groups.push(g);
    }
    node.children = groups;
  }
  for (const c of node.children) {
    c.depth = node.depth + 1;
    bucketOverflow(c, nodesMap);
  }
}

/** a command's name, as the graph has them: song.play */
const COMMAND = /^[a-zA-Z]\w*(\.[\w*-]+)+$/;

export function makeNode(o) {
  return {
    id: o.id,
    name: o.name,
    sortKey: o.name.toLowerCase(),
    kind: o.kind,
    color: o.color,
    note: o.note || '',
    parent: o.parent || null,
    product: o.product || '',
    role: o.role || '',
    main: !!o.main,    // of a part: it is what its product is made of, and not what holds that up
    rank: o.rank || 0, // of a part: its place among the kinds
    depth: o.depth || 0,
    relPath: o.relPath || '',
    hasContent: !!o.hasContent,
    pic: !!o.pic,      // it has a picture of itself: media.mjs
    startLine: o.startLine || 0,
    endLine: o.endLine || 0,
    size: o.size || 0,
    weight: o.weight || 1,
    age: o.age || 0,
    churn: o.churn || 0,
    tests: o.tests || 0,
    fileRev: o.fileRev || '',
    rect: { x: 0, y: 0, w: 1, h: 1 },
    layered: o.layered !== false, // it has an age, a count of changes and tests: the files of a repository do
    when: o.when || null, // from and to, in years, of what has a place in time
    children: [],
    chunkId: '',       // chunk that owns this node (where it appears as a child or root)
    ownChunkId: '',    // non-empty when this node is node 0 of its own chunk
    isGroup: false,
    ordered: false,    // what is in it stays in its own order
    aside: !!o.aside,  // it tells of what it is in: a small box, however much there is to read in it
    planned: !!o.planned, // it is laid by the plan of parts, and shown with them from the first
    lazy: false,       // its parts are made when they are asked for (json.mjs)
  };
}

/** Recompute aggregated size, weight, and layer values bottom-up. */
export function rollup(node) {
  if (!node.children.length) {
    node.weight = Math.max(1, node.size);
    return;
  }
  let sumSize = 0, sumW = 0, wAge = 0, wChurn = 0, wTests = 0;
  for (const c of node.children) {
    rollup(c);
    sumSize += c.size;
    sumW += c.weight;
    wAge += c.age * c.weight;
    wChurn += c.churn * c.weight;
    wTests += c.tests * c.weight;
  }
  // A file's own line count includes lines outside symbols; preserve it when present.
  if (node.kind === 'code' || node.kind === 'doc' || node.kind === 'data' || node.kind === 'image') {
    node.weight = Math.max(1, node.size);
  } else {
    node.size = sumSize;
    node.weight = Math.max(1, sumW);
    if (sumW > 0) {
      node.age = round2(wAge / sumW);
      node.churn = round2(wChurn / sumW);
      node.tests = round2(wTests / sumW);
    }
  }
}

const byRole = (a, b) => a.rank - b.rank;
/** A product's plan, the same for all: what it is made of large and on top (Interface, then Engine), what holds it up in a row along the bottom, always in the same thirds. */
function plan(kids, box, least = 0.36, foot = 0) {
  const large = kids.filter(k => k.main && !k.aside), main = large.length ? large : kids.some(k => k.aside) ? kids.filter(k => !k.aside) : [], rest = kids.filter(k => !main.includes(k)), out = new Map();
  const low = !rest.length ? 0 : !main.length ? 1 : foot ? Math.min(0.4, foot / box.h) : 0.24, h = box.h * low, row = (l, b, ws) => { const sum = ws.reduce((x, y) => x + y, 0); let at = 0; l.forEach((k, i) => { const w = b.w * ws[i] / sum; out.set(k, { x: b.x + at, y: b.y, w, h: b.h }); at += w; }); };
  if (main.length) { const f = A.fair(main.map(k => k.weight)), sum = f.reduce((x, y) => x + y, 0); row(main, { x: box.x, y: box.y, w: box.w, h: box.h - h }, f.length === 2 ? [A.clamp(f[0] / sum, least, 1 - least), A.clamp(f[1] / sum, least, 1 - least)] : f); }
  row(rest, { x: box.x, y: box.y + box.h - h, w: box.w, h }, rest.map(k => k.aside ? 0.6 : 1));
  return kids.map(k => out.get(k));
}

/** The shares of what lies side by side. What only tells of the rest has less than the least of them, whatever its length
 * @param {any[]} kids @returns {number[]} */
export function sharesOf(kids) {
  const real = kids.filter(k => !k.aside);
  if (!real.length) return A.fair(kids.map(k => Math.max(1, k.weight)));
  const fair = A.fair(real.map(k => Math.max(1, k.weight))), sum = fair.reduce((x, y) => x + y, 0);
  const small = Math.min(0.6 * Math.min(...fair), ASIDE * sum);
  let i = 0;
  return kids.map(k => k.aside ? small : fair[i++]);
}
/** the most of a box that what tells of it has */
const ASIDE = 0.04;

/** Layout node's children in true world proportions using ui/lib/atlas/math.js. */
export function layoutSubtree(node) {
  const kids = node.children;
  if (!kids.length) return;
  // (every product has a heading of one height and a bottom row of one height, whatever its size, so that all of them open at once and their type is one size)
  const inner = A.ground(node.rect), whole = node.parent ? node.parent.rect.w : 1; if (node.planned) { const y = node.rect.y + 0.02 * whole; inner.h += inner.y - y; inner.y = y; }
  let weights = sharesOf(kids); if (node.kind === 'system' && !kids.some(k => k.aside)) weights = A.fair(weights);
  const rects = node.planned ? plan(kids, inner, 0.4, 0.036 * whole) : node.ordered || numbered(kids) ? A.rows(weights, inner) : A.strips(weights, inner);
  for (let i = 0; i < kids.length; ++i) {
    kids[i].rect = rects[i]; // (the gap between them is the drawing's: docs/ZUI-DESIGN.md)
    layoutSubtree(kids[i]);
  }
}

/** The chunks of a space, held once, as the bytes that are sent. A chunk is read from them again when its columns are wanted, which is seldom:
 * held both ways, a repository of 30,000 files took twice the memory. The last few that were read are kept as they are. */
export class ChunkMap {
  /** @param {Map<string, { raw: Buffer, rev: string }>} bufs */
  constructor(bufs) {
    this.bufs = bufs;
    /** @type {Map<string, { rev: string, chunk: any }>} */ this.last = new Map();
  }
  has(id) { return this.bufs.has(id); }
  get size() { return this.bufs.size; }
  keys() { return this.bufs.keys(); }
  get(id) {
    const b = this.bufs.get(id);
    if (!b) return undefined;
    const was = this.last.get(id);
    if (was && was.rev === b.rev) return was.chunk;
    const chunk = JSON.parse(b.raw.toString('utf8'));
    this.last.set(id, { rev: b.rev, chunk });
    if (this.last.size > 32) this.last.delete(this.last.keys().next().value);
    return chunk;
  }
  /** (the bytes are set beside it, by whoever made the chunk) */
  set(id, chunk) {
    this.last.set(id, { rev: chunk.rev, chunk });
    if (this.last.size > 32) this.last.delete(this.last.keys().next().value);
    return this;
  }
  delete(id) {
    this.last.delete(id);
    return this.bufs.delete(id);
  }
  * [Symbol.iterator]() { for (const id of this.bufs.keys()) yield [id, this.get(id)]; }
  * values() { for (const id of this.bufs.keys()) yield this.get(id); }
  entries() { return this[Symbol.iterator](); }
  forEach(f) { for (const [id, c] of this) f(c, id, this); }
}

/** Serialize a list of pre-order nodes into a Chunk object and UTF-8 JSON buffer. */
function encodeChunk(rootNode, list, cutSet) {
  const R0 = rootNode.rect;
  const w0 = R0.w || 1, h0 = R0.h || 1;
  const aspect = round6(w0 / h0);

  const ids = new Array(list.length);
  const up = new Array(list.length);
  const rects = new Array(list.length * 4);
  const names = new Array(list.length);
  const kindIdx = new Array(list.length);
  const kinds = [];
  const kindMap = new Map();
  const colorIdx = new Array(list.length);
  const colors = [];
  const colorMap = new Map();
  const like = new Array(list.length);
  const likes = [''];
  const more = new Array(list.length);
  const size = new Array(list.length);
  const notes = new Array(list.length);
  const age = new Array(list.length);
  const churn = new Array(list.length);
  const tests = new Array(list.length);

  const posMap = new Map();
  for (let i = 0; i < list.length; ++i) {
    const n = list[i];
    posMap.set(n.id, i);
    ids[i] = n.id;
    up[i] = i === 0 ? -1 : posMap.get(n.parent.id);
    if (i === 0) {
      rects[0] = 0; rects[1] = 0; rects[2] = 1; rects[3] = 1;
    } else {
      const rx = clamp01(round6((n.rect.x - R0.x) / w0));
      const ry = clamp01(round6((n.rect.y - R0.y) / h0));
      const rw = Math.max(1e-6, Math.min(1 - rx, round6(n.rect.w / w0)));
      const rh = Math.max(1e-6, Math.min(1 - ry, round6(n.rect.h / h0)));
      rects[4 * i] = rx; rects[4 * i + 1] = ry; rects[4 * i + 2] = rw; rects[4 * i + 3] = rh;
    }
    names[i] = n.name;
    let ki = kindMap.get(n.kind);
    if (ki === undefined) { ki = kinds.length; kinds.push(n.kind); kindMap.set(n.kind, ki); }
    kindIdx[i] = ki;
    let ci = colorMap.get(n.color);
    if (ci === undefined) { ci = colors.length; colors.push(n.color); colorMap.set(n.color, ci); }
    colorIdx[i] = ci;

    if (n.role && !likes.includes(n.role)) likes.push(n.role);
    like[i] = Math.max(0, likes.indexOf(n.role));

    // Bit 1 is NEVER set on node 0 because node 0's children live in THIS chunk (space.js relies on this).
    const isCut = i > 0 && (cutSet.has(n.id) || n.lazy);
    more[i] = (isCut ? 1 : 0) | (n.hasContent ? 2 : 0) | (n.pic ? 8 : 0);
    size[i] = n.size;
    notes[i] = n.note;
    age[i] = round2(n.age);
    churn[i] = round2(n.churn);
    tests[i] = round2(n.tests);
  }

  /** @type {any} */
  const chunk = {
    v: 1,
    id: rootNode.id,
    rev: '',
    aspect,
    ids,
    up,
    rects,
    names,
    kind: kindIdx,
    kinds,
    color: colorIdx,
    colors,
    like,
    likes,
    more,
    size,
    notes,
    // (a space with no edits and no tests has no such layers, and does not send columns of nothing)
    ...(rootNode.layered ? { layers: { age, churn, tests } } : {}),
    ...(list.some(n => n.when) ? { when: list.flatMap(n => n.when || [null, null]) } : {}),
  };
  const bodyNoRev = JSON.stringify(chunk);
  const rev = crypto.createHash('sha1').update(bodyNoRev).digest('base64url').slice(0, 12);
  chunk.rev = rev;
  const json = JSON.stringify(chunk);
  const buf = Buffer.from(json, 'utf8');
  return { chunk, buf, bytes: buf.length };
}

/**
 * Cut a subtree rooted at `rootNode` into Chunk objects, guaranteeing:
 * - Every node in the subtree is reachable from rootNode once
 * - Parent always precedes children in every chunk
 * - Every chunk has <= MAX_CHUNK_NODES nodes and <= MAX_CHUNK_BYTES JSON bytes
 */
export function cutSubtree(rootNode, parentChunkId, chunkLevel, state) {
  const { chunks, chunkBufs, chunkParent, chunkNodes } = state;

  // Choose packing budget by level: keep level 0 and level 1 compact so first two levels stay < 60 KB gzipped.
  const nodeCap = chunkLevel === 0 ? MAX_CHUNK_NODES : chunkLevel === 1 ? LEVEL1_NODE_CAP : DEEP_NODE_CAP;
  const byteCap = chunkLevel === 0 ? MAX_CHUNK_BYTES : chunkLevel === 1 ? LEVEL1_BYTE_CAP : DEEP_BYTE_CAP;

  /** Nodes whose direct children are included inside this chunk. */
  const expanded = new Set([rootNode.id]);
  let estNodes = 1 + rootNode.children.length;
  let estBytes = 420 + estNodes * 128;

  // Level 0 (system) has the products and their parts, so one request draws the first picture; each part is its own level-1 chunk.
  // (a space whose first things are not planned alike has them open too, as long as they are few enough to be sent at once)
  if (chunkLevel === 0) {
    const second = rootNode.children.reduce((n, p) => n + p.children.length, 0);
    for (const p of rootNode.children) if (p.planned || p.children.length && second <= 400) { expanded.add(p.id); estNodes += p.children.length; }
  }
  if (chunkLevel >= 1) {
    // BFS expansion of smaller subtrees while staying comfortably under node & byte caps.
    const queue = [...rootNode.children];
    while (queue.length) {
      const candidate = queue.shift();
      const k = candidate.children.length;
      if (!k) continue;
      // Cut files with many symbols into their own chunk so edits only touch one small chunk.
      if (chunkLevel === 1 && candidate.kind === 'folder' && k > 24) continue;
      if (estNodes + k > nodeCap) continue;
      const addBytes = k * 135;
      if (estBytes + addBytes > byteCap) continue;
      expanded.add(candidate.id);
      estNodes += k;
      estBytes += addBytes;
      for (const grand of candidate.children) {
        if (grand.children.length) queue.push(grand);
      }
    }
  }

  // Build pre-order list and cut set; shrink expanded set if actual encoded bytes exceed MAX_CHUNK_BYTES.
  const expandOrder = [...expanded];
  let built, list, cutSet;
  while (true) {
    list = [];
    cutSet = new Set();
    const visit = n => {
      list.push(n);
      if (n.children.length) {
        if (expanded.has(n.id)) {
          for (const c of n.children) visit(c);
        } else {
          cutSet.add(n.id);
        }
      }
    };
    visit(rootNode);
    built = encodeChunk(rootNode, list, cutSet);
    if (list.length <= MAX_CHUNK_NODES && built.bytes <= MAX_CHUNK_BYTES) break;
    if (expandOrder.length > 1) {
      const drop = expandOrder.pop();
      expanded.delete(drop);
      continue;
    }
    // Even rootNode + direct children exceeded 64 KB (e.g. very long paths): split direct children into 2 halves.
    const kids = rootNode.children;
    const mid = Math.ceil(kids.length / 2);
    const halves = [kids.slice(0, mid), kids.slice(mid)].filter(h => h.length);
    const groups = halves.map((slice, idx) => {
      const gid = 'g:' + rootNode.id + '/s' + idx;
      const g = makeNode({
        id: gid,
        name: bucketLabel(slice[0].name, slice[slice.length - 1].name),
        kind: 'folder',
        color: rootNode.color,
        role: rootNode.role,
        note: slice.length + ' items',
        parent: rootNode,
        product: rootNode.product,
        depth: rootNode.depth + 1,
        layered: rootNode.layered,
      });
      g.isGroup = true;
      for (const c of slice) { c.parent = g; g.children.push(c); }
      state.nodes.set(gid, g);
      return g;
    });
    rootNode.children = groups;
    rollup(rootNode);
    layoutSubtree(rootNode);
    expandOrder.length = 1;
    expanded.clear();
    expanded.add(rootNode.id);
  }

  chunks.set(rootNode.id, built.chunk);
  chunkBufs.set(rootNode.id, { raw: built.buf, rev: built.chunk.rev, gz: null, br: null });
  chunkParent.set(rootNode.id, parentChunkId);
  chunkNodes.set(rootNode.id, list);
  rootNode.ownChunkId = rootNode.id;
  for (let i = 0; i < list.length; ++i) {
    const n = list[i];
    if (i === 0) {
      if (!n.chunkId) n.chunkId = rootNode.id;
    } else {
      n.chunkId = rootNode.id;
    }
  }

  // Recurse into every cut child to create its sub-chunk.
  for (const n of list) {
    if (cutSet.has(n.id)) {
      cutSubtree(n, rootNode.id, chunkLevel + 1, state);
    }
  }
}

/** Remove all chunks belonging strictly inside a node's subtree before recutting it. */
function purgeSubtreeChunks(rootNode, state, keepSelf = false) {
  const stack = [...(keepSelf ? rootNode.children : [rootNode])];
  while (stack.length) {
    const n = stack.pop();
    if (n.ownChunkId && state.chunks.has(n.ownChunkId)) {
      state.chunks.delete(n.ownChunkId);
      state.chunkBufs.delete(n.ownChunkId);
      state.chunkParent.delete(n.ownChunkId);
      state.chunkNodes.delete(n.ownChunkId);
      n.ownChunkId = '';
    }
    for (const c of n.children) stack.push(c);
  }
}

/** A space is turned to show its kinds first only when every first thing has its kinds right in it, one of each. Where they are deeper there is
 * nothing to turn, and the view is the same one @param {any} sysNode */
export const canTurn = sysNode => sysNode.children.length > 0 && sysNode.children.every((/** @type {any} */ p) => p.planned && new Set(p.children.map((/** @type {any} */ k) => k.role)).size === p.children.length);

/** The first level laid in another way, over the same parts. A part's own chunk is in fractions of it, so it goes into any box */
export function layViews(sysNode, roles, { chunks, chunkBufs, chunkParent }) {
  const changed = [], turns = canTurn(sysNode);
  for (const id of VIEWS) {
    const turned = turns && id.includes('~kind'), rootV = makeNode({ id, name: sysNode.name, kind: 'system', color: sysNode.color, note: sysNode.note, depth: 0 }), list = [rootV], cut = new Set();
    rootV.rect = { x: 0, y: 0, w: 1, h: 1 / (id.endsWith('~tall') ? TALL_ASPECT : ROOT_ASPECT) };
    const groups = turned ? roles.map(q => ({ n: makeNode({ id: 'r:' + q.id, name: q.name, kind: 'role', color: q.color, role: q.id, parent: rootV, depth: 1 }), kids: sysNode.children.flatMap(p => p.children.filter(k => k.role === q.id).map(k => ({ k, name: p.name }))) })) : sysNode.children.map(p => ({ n: { ...p, parent: rootV, children: [] }, kids: p.children.map(k => ({ k, name: k.name })) }));
    for (const g of groups) {
      // (what has nothing in it is itself on the first level; what was too much to send with it stays closed, and is a chunk of its own)
      const closed = !turned && g.kids.some(q => q.k.children.length && !chunkBufs.has(q.k.id));
      if (closed) cut.add(g.n.id);
      if (closed || !turned && !g.kids.length) {
        rootV.children.push(g.n);
        g.kids = [];
      }
    }
    for (const g of groups) if (g.kids.length) { for (const q of g.kids) { const c = { ...q.k, name: q.name, parent: g.n, children: [] }; g.n.children.push(c); if (q.k.children.length) cut.add(c.id); } g.n.size = g.kids.reduce((x, q) => x + q.k.size, 0); g.n.weight = g.kids.reduce((x, q) => x + q.k.weight, 0); g.n.note = turned ? 'in ' + g.kids.length + ' places' : g.n.note; rootV.children.push(g.n); }
    rootV.size = sysNode.size;
    if (!turned && id.endsWith('~tall')) { // a phone: products in two even columns, or a few of them one under another, the largest first, each with room for its heading, so that all of them are open at once
      const l = rootV.children.sort((x, y) => Number(x.aside) - Number(y.aside) || y.weight - x.weight || (x.name < y.name ? -1 : 1)), few = l.length <= 6, rows = few ? l.length : Math.ceil(l.length / 2), b = rootV.rect, m = 0.012 * b.w, H = (b.h - 2 * m) / rows, W = few ? b.w - 2 * m : b.w / 2 - m;
      const share = sharesOf(l), whole = share.reduce((x, y) => x + y, 0);
      let down = b.y + m;
      // (more than a dozen are too small to be open here: then each has the colour of the most that is in it)
      if (l.length > 12) for (const g of l) if (g.children.length) g.color = g.children.reduce((x, y) => y.weight > x.weight ? y : x).color;
      l.forEach((g, i) => { const lone = i === l.length - 1 && i % 2 === 0; g.rect = few ? { x: b.x + m, y: down, w: W, h: (b.h - 2 * m) * share[i] / whole } : { x: b.x + m + (i % 2) * W, y: b.y + m + (i >> 1) * H, w: lone ? 2 * W : W, h: H };
        down += g.rect.h;
        const r = g.rect, gap = 0.012 * Math.min(r.w, r.h), roof = few ? Math.min(0.15 * r.h, 0.09 * r.w) : 0.15 * r.h, inner = { x: r.x + gap, y: r.y + roof, w: r.w - 2 * gap, h: r.h - roof - gap };
        const at = g.planned || !few ? plan(g.children, inner, 0.44) : A.strips(sharesOf(g.children), inner);
        at.forEach((q, k) => { g.children[k].rect = q; });
      });
    } else if (turned) { // a table. The products are in one order in every kind, so that each is found again; wide, a kind is a column and a product keeps its row
      const order = sysNode.children.slice().sort((x, y) => y.weight - x.weight || (x.name < y.name ? -1 : 1)).map(q => q.name), tall = id.endsWith('~tall'), b = rootV.rect, m = 0.012 * b.w, l = rootV.children, cols = tall ? 3 : 1;
      for (const g of l) g.children.sort((x, y) => order.indexOf(x.name) - order.indexOf(y.name));
      const rowsOf = g => tall ? Math.ceil(g.children.length / cols) : order.length, ROOF = tall ? 0.95 : 0.75, all = l.reduce((x, g) => x + rowsOf(g) + ROOF, 0); let y = b.y + m;
      l.forEach((g, i) => { const rows = rowsOf(g), W = (b.w - 2 * m) / (tall ? 1 : l.length), H = tall ? (b.h - 2 * m) * (rows + ROOF) / all : b.h - 2 * m; g.rect = { x: b.x + m + (tall ? 0 : i * W), y: tall ? y : b.y + m, w: W, h: H }; if (tall) y += H;
        const r = g.rect, gap = 0.012 * Math.min(W, H), roof = H * ROOF / (rows + ROOF), w = (W - 2 * gap) / cols, h = (H - roof - gap) / rows;
        g.children.forEach((k, n) => { const at = tall ? n : order.indexOf(k.name); k.rect = { x: r.x + gap + (at % cols) * w, y: r.y + roof + Math.floor(at / cols) * h, w, h }; }); });
    } for (const g of rootV.children) list.push(g, ...g.children);
    const built = encodeChunk(rootV, list, cut); if (chunkBufs.get(id)?.rev === built.chunk.rev) continue;
    chunks.set(id, built.chunk); chunkBufs.set(id, { raw: built.buf, rev: built.chunk.rev, gz: null, br: null }); chunkParent.set(id, null); changed.push(id);
  }
  return changed;
}

/** What a kind of thing is worth when several have the name that is looked for */
const kindRank = { system: 5, product: 4, part: 4, folder: 3, code: 2, doc: 2, image: 2, data: 2, class: 1, command: 1, function: 1, def: 1, heading: 1 };

/** The things whose name or path has the words, the best first
 * @param {any[]} searchList @param {Map<string, string>} lowPaths @param {string} query @param {number} limit @param {(id: string) => string[]} way */
export function searchIn(searchList, lowPaths, query, limit, way) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  const cap = Math.max(1, Math.min(200, limit | 0 || 30));
  const terms = q.split(/\s+/).filter(Boolean);
  const hits = [];

  for (let i = 0; i < searchList.length; ++i) {
    const e = searchList[i], lower = e.sortKey, relLower = lowPaths.get(e.relPath) || '';
    let score = 0;
    if (lower === q) score = 100;
    else if (lower.startsWith(q)) score = 82 - Math.min(15, (lower.length - q.length) * 0.3);
    else if (lower.includes(q)) {
      const idx = lower.indexOf(q);
      const boundary = idx === 0 || /[^a-z0-9]/.test(lower[idx - 1]);
      score = (boundary ? 68 : 56) - Math.min(12, idx * 0.2);
    } else if (relLower && relLower.includes(q)) {
      score = 44;
    } else if (terms.length > 1) {
      const hay = lower + ' ' + relLower;
      let ok = true;
      for (const t of terms) if (!hay.includes(t)) { ok = false; break; }
      if (ok) score = 48;
    }
    if (score <= 0) continue;
    score += (kindRank[e.kind] || 0) * 1.5;
    hits.push({ id: e.id, name: e.name, kind: e.kind, score });
  }

  hits.sort((a, b) => b.score - a.score || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return hits.slice(0, cap).map(h => ({
    id: h.id,
    name: h.name,
    kind: h.kind,
    path: way(h.id),
    score: round2(h.score),
  }));
}

/**
 * Build the complete repository index in memory.
 * @param {string} [rootDir]
 */
export function buildIndex(rootDir) {
  const t0 = performance.now();
  const root = path.resolve(rootDir || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'));
  const realRoot = fs.realpathSync(root);

  // 1. Discover tracked files and git history in one git ls-files + one git log pass.
  const { files, fromGit } = discoverFiles(root, realRoot);
  const history = fromGit ? readGitHistory(root) : { lastTs: new Map(), commits: new Map(), ok: false };

  // 2. Load products/products.json if present.
  let prodSpec = null;
  try {
    prodSpec = JSON.parse(fs.readFileSync(path.join(root, 'products/products.json'), 'utf8'));
  } catch { /* repo without products.json */ }

  const prodRules = [];
  if (prodSpec && Array.isArray(prodSpec.order)) {
    for (const key of prodSpec.order) {
      const p = prodSpec.products[key];
      if (!p || !Array.isArray(p.files)) continue;
      for (const g of p.files) prodRules.push({ key, rx: globToRegex(g) });
    }
  }
  const roles = prodSpec ? ROLES : PLAIN_ROLES, groups = prodSpec ? null : folderGroups(files);
  const productOf = rel => {
    if (groups) return groups.get(rel);
    for (const r of prodRules) if (r.rx.test(rel)) return r.key;
    if (prodSpec.products && prodSpec.products.repo) return 'repo';
    return 'main';
  };
  const roleFor = groups ? plainRole : roleOf;

  // 3. Scan files once: stats, line counts, symbols, test references.
  const textCache = new Map();
  const fileMeta = new Map();
  const commandToId = new Map();
  let minTs = Infinity, maxTs = 0, maxCommits = 0;

  for (const rel of files) {
    const abs = path.join(root, rel);
    let st;
    try { st = fs.statSync(abs); } catch { continue; }
    const kind = fileKind(rel);
    const ext = extOf(rel);
    const known = hasTextContent(rel);
    let readableText = known;
    let linesCount = 1;
    let symbols = [], hasInner = false;

    let bytes = null;
    if (!known && !IMAGE_EXTS.has(ext) && !DATA_EXTS.has(ext) && st.size && st.size <= 1024 * 1024) {
      try {
        bytes = fs.readFileSync(abs);
        readableText = looksLikeText(bytes);
      } catch { /* it cannot be read: it is counted by its size */ }
    }
    if (readableText && st.size <= 4 * 1024 * 1024) {
      try {
        const text = bytes ? bytes.toString('utf8') : fs.readFileSync(abs, 'utf8');
        let nl = 1;
        for (let i = 0; i < text.length; ++i) if (text.charCodeAt(i) === 10) ++nl;
        linesCount = nl;
        if (SCAN_EXTS.has(ext) && !isWhole(rel, text)) symbols = scanSymbols(text, rel);
        else if (TEXT_DATA_EXTS.has(ext)) hasInner = hasParts(text);
        if (isTest(rel)) textCache.set(rel, text);
      } catch { /* unreadable */ }
    } else if (!readableText) {
      linesCount = Math.max(1, Math.ceil(st.size / 1024));
    }

    const ts = history.ok ? (history.lastTs.get(rel) || 0) : Math.floor(st.mtimeMs / 1000);
    const commits = history.ok ? (history.commits.get(rel) || 0) : 0;
    if (ts > 0) {
      if (ts < minTs) minTs = ts;
      if (ts > maxTs) maxTs = ts;
    }
    if (commits > maxCommits) maxCommits = commits;

    fileMeta.set(rel, {
      rel, kind, ext, size: linesCount, bytes: st.size,
      hasContent: readableText || kind === 'image' || MEDIA_EXTS.has(ext),
      pic: kind === 'image' || MEDIA_EXTS.has(ext),
      symbols, parts: hasInner, ts, commits, mtimeMs: st.mtimeMs,
    });
  }

  const { testedPaths, testedByName } = collectTestRefs(files, root, textCache);
  textCache.clear(); // Discard cached test text immediately so memory stays low.

  const tsSpan = maxTs > minTs ? maxTs - minTs : 0;
  const logMaxCommits = maxCommits > 0 ? Math.log1p(maxCommits) : 1;

  // 4. Build tree: system > products > folders > files > symbols.
  const nodes = new Map();
  const fileNodes = new Map(); // relPath -> node
  const sysNode = makeNode({
    id: ROOT_ID,
    name: prodSpec ? 'STELLATE 88' : path.basename(root),
    kind: 'system',
    color: PRODUCT_COLOR,
    note: files.length + ' files',
    depth: 0,
  });
  sysNode.rect = { x: 0, y: 0, w: 1, h: 1 / ROOT_ASPECT };
  nodes.set(ROOT_ID, sysNode);

  const productNodes = new Map();
  const folderNodes = new Map(); // `${prodKey}/${dir}` -> node

  const groupKeys = groups ? [...new Set(groups.values())] : [];
  /** a folder's own name, with what holds it when another on the first level has the same one */
  const groupName = key => {
    // (what is left of a folder when its largest are on the first level themselves)
    if (groupKeys.some(k => k.startsWith(key + '/'))) return key + ' (rest)';
    const l = key.split('/');
    for (let n = 1; n < l.length; ++n) {
      const tail = l.slice(-n).join('/');
      if (!groupKeys.some(k => k !== key && ('/' + k).endsWith('/' + tail))) return tail;
    }
    return key;
  };
  const getProduct = key => {
    let p = productNodes.get(key);
    if (p) return p;
    const spec = prodSpec && prodSpec.products && prodSpec.products[key];
    p = makeNode({
      id: 'p:' + key,
      name: spec ? spec.name : groups ? groupName(key) : key,
      kind: 'product',
      planned: true,
      color: PRODUCT_COLOR,
      note: spec ? (spec.does || '') : key.includes('/') ? key : '',
      parent: sysNode,
      product: key,
      depth: 1,
    });
    sysNode.children.push(p);
    productNodes.set(key, p);
    nodes.set(p.id, p);
    return p;
  };

  /** One kind of thing in one product: the second level, and a chunk of its own */
  const getPart = (prodKey, role) => {
    const id = 'k:' + prodKey + '/' + role.id;
    let k = nodes.get(id);
    if (k) return k;
    const parent = getProduct(prodKey);
    k = makeNode({ id, name: role.name, kind: 'part', color: role.color, role: role.id, main: role.main, rank: roles.indexOf(role), note: '', parent, product: prodKey, depth: 2 });
    parent.children.push(k);
    nodes.set(id, k);
    return k;
  };

  const getFolder = (prodKey, dir, role) => {
    if (groups ? dir === prodKey || !dir.startsWith(prodKey + '/') : role.dirs[0] === dir || dir === 'tools') return getPart(prodKey, role); // (a kind's own folder is the part itself)
    // (where the kind is the file's own, one folder can have a place in several parts, and each is a thing of its own)
    const fkey = prodKey + '/' + (groups ? role.id + '/' : '') + dir;
    let f = folderNodes.get(fkey);
    if (f) return f;
    const slash = dir.lastIndexOf('/');
    const parent = slash < 0 ? getPart(prodKey, role) : getFolder(prodKey, dir.slice(0, slash), role);
    const name = slash < 0 ? dir : dir.slice(slash + 1);
    f = makeNode({
      id: 'd:' + fkey,
      name,
      kind: 'folder',
      color: parent.color,
      role: parent.role,
      note: '',
      parent,
      product: prodKey,
      depth: parent.depth + 1,
    });
    parent.children.push(f);
    folderNodes.set(fkey, f);
    nodes.set(f.id, f);
    return f;
  };

  const attachSymbols = (fileNode, meta) => {
    const seen = new Map(), under = []; // (under: the headings that what comes next is in)
    /** @type {(sym: any, into: any) => void} */
    const add = (sym, into) => {
      while (sym.level && under.length && under[under.length - 1].level >= sym.level) under.pop();
      const holder = under.length ? under[under.length - 1].n : into;
      const count = (seen.get(sym.name) || 0) + 1;
      seen.set(sym.name, count);
      const suffix = count === 1 ? sym.name : sym.name + '~' + count;
      const sid = 's:' + meta.rel + '#' + suffix;
      const sn = makeNode({
        id: sid,
        name: sym.kind === 'function' && !sym.name.endsWith(')') ? sym.name + '()' : sym.name,
        kind: sym.kind,
        color: fileNode.color,
        role: fileNode.role,
        note: 'L' + (sym.line + 1),
        parent: holder,
        product: fileNode.product,
        depth: holder.depth + 1,
        relPath: meta.rel,
        hasContent: true,
        startLine: sym.line,
        endLine: sym.endLine,
        size: Math.max(1, sym.endLine - sym.line),
        age: fileNode.age,
        churn: fileNode.churn,
        tests: fileNode.tests,
        fileRev: fileNode.fileRev,
      });
      holder.children.push(sn);
      fileNode.ordered = sn.ordered = true;
      if (sym.level) { if (sym.level < 9) under.push({ level: sym.level, n: sn }); }
      nodes.set(sid, sn);
      if (sym.kind === 'command' && COMMAND.test(sym.name)) commandToId.set(sym.name, sid);
      // (code is as large as its letters: a line of it can be long)
      if (sym.parts) sn.size = Math.max(sn.size, Math.ceil((sym.end - sym.start) / 60));
      const inner = sym.parts || [];
      for (const p of inner) add(p, sn);
      const rest = inner.length ? sym.end - sym.start - inner.reduce((n, p) => n + p.end - p.start, 0) : 0;
      if (rest > 240 && sym.kind !== 'section') {
        add({ name: 'The rest of ' + sym.name, kind: 'block', line: sym.line, endLine: sym.endLine, start: 0, end: rest, parts: [] }, sn);
      }
    };
    for (const sym of meta.symbols) add(sym, fileNode);
    meta.symbols = []; // (they are nodes now)
    if (!fileNode.ordered) fileNode.children.sort(compareByName);
  };

  for (const [rel, meta] of fileMeta) {
    const prodKey = productOf(rel);
    const dir = path.posix.dirname(rel);
    const role = roleFor(rel), parent = dir === '.' ? getPart(prodKey, role) : getFolder(prodKey, dir, groups ? role : roleOf(dir + '/x'));
    const base = path.posix.basename(rel);
    const ageVal = tsSpan > 0 && meta.ts > 0 ? round2((meta.ts - minTs) / tsSpan) : (meta.ts > 0 ? 0.5 : 0);
    const churnVal = maxCommits > 0 ? round2(Math.log1p(meta.commits) / logMaxCommits) : 0;
    const refs = testedByName.get(base);
    const isTested = testedPaths.has(rel) || (!!refs && (refs.size > 1 || !refs.has(rel))) ? 1 : 0;
    const fileRev = crypto.createHash('sha1').update(`${meta.bytes}:${meta.mtimeMs}:${meta.size}`).digest('base64url').slice(0, 10);

    const fn = makeNode({
      id: 'f:' + rel,
      name: base,
      kind: meta.kind,
      color: parent.color,
      role: parent.role,
      note: meta.kind === 'image' || (meta.kind === 'data' && !TEXT_DATA_EXTS.has(meta.ext)) ? 'KB' : '',
      parent,
      product: prodKey,
      depth: parent.depth + 1,
      relPath: rel,
      hasContent: meta.hasContent,
      pic: meta.pic,
      size: meta.size,
      age: ageVal,
      churn: churnVal,
      tests: isTested,
      fileRev,
    });
    parent.children.push(fn);
    nodes.set(fn.id, fn);
    fileNodes.set(rel, fn);
    if (meta.parts) fn.lazy = true;
    if (meta.symbols.length) attachSymbols(fn, meta);
  }

  fileMeta.clear();

  // Sort every container's children alphabetically by name (math.js strips puts largest size classes first,
  // preserving name order within each class).
  const sortTree = n => {
    if (n.children.length > 1 && !n.ordered) n.children.sort(n.planned ? byRole : compareByName);
    for (const c of n.children) sortTree(c);
  };
  sortTree(sysNode);

  // Bucket high-fanout containers (> GROUP_FANOUT) so no level can ever exceed 600 nodes or 64 KB.
  bucketOverflow(sysNode, nodes);

  // Roll up totals & layer averages, then lay out in true world proportions.
  rollup(sysNode);
  // A folder that is nearly all tests, or documents, is made of those: they have the large place in it and not the foot
  if (groups) for (const p of sysNode.children) {
    const all = p.children.reduce((a, k) => a + k.size, 0), least = 0.3 * all;
    if (p.children.reduce((a, k) => a + (k.main ? k.size : 0), 0) >= least) continue;
    const most = p.children.reduce((a, k) => k.size > a.size ? k : a);
    for (const k of p.children) k.main = k === most;
  }
  layoutSubtree(sysNode);

  // 5. Cut tree into chunks.
  const chunkBufs = new Map();
  const chunks = new ChunkMap(chunkBufs);
  const chunkParent = new Map();
  const chunkNodes = new Map();
  const state = { nodes, chunks, chunkBufs, chunkParent, chunkNodes };
  cutSubtree(sysNode, null, 0, state);

  const buildViews = () => layViews(sysNode, roles, state);
  buildViews();

  // Build search table (lightweight entries for fast substring/prefix/term search).
  let searchList = [];
  const BLOCKS = new Set(['block', 'text', 'list', 'table', 'quote', 'code-block']);
  /** the paths in small letters, once for a file and not once for each thing in it @type {Map<string, string>} */ const lowPaths = new Map();
  const rebuildSearchList = () => {
    searchList = [];
    for (const n of nodes.values()) {
      if (n.isGroup || BLOCKS.has(n.kind)) continue;
      searchList.push(n);
      if (n.relPath && !lowPaths.has(n.relPath)) lowPaths.set(n.relPath, n.relPath.toLowerCase());
    }
  };
  rebuildSearchList();

  /** Return the chunk-id chain from root to the chunk holding `id`, or null if unknown. */
  // ---- what is in a JSON file: a tree of its own, cut into chunks of its own, for the last few files that were gone into
  const inside = new Map(), given = new Map();
  const relOf = id => { const m = /^(?:g:)*(?:f:|j:)([^#]+)/.exec(id); if (!m) return ''; if (fileNodes.has(m[1])) return m[1]; const r = m[1].replace(/(?:\/s?\d+)+$/, ''); return fileNodes.has(r) ? r : ''; };
  function partsOf(id) {
    const rel = relOf(id), f = rel && fileNodes.get(rel); if (!f || !f.lazy) return null; let st = inside.get(rel); if (st && st.rev === f.fileRev) { inside.delete(rel); inside.set(rel, st); return st; }
    const abs = path.join(root, rel); if (!isInsideRoot(abs, realRoot)) return null;
    st = { rev: f.fileRev, nodes: new Map(), chunks: new Map(), chunkBufs: new Map(), chunkParent: new Map(), chunkNodes: new Map() }; const top = { ...f, parent: null, children: [], rect: { ...f.rect }, ordered: true, ownChunkId: '', chunkId: '' };
    const make = (up, o) => { const n = makeNode({ ...o, color: f.color, role: f.role, product: f.product, parent: up, depth: up.depth + 1, hasContent: true, age: f.age, churn: f.churn, tests: f.tests }); n.value = o.value; n.ordered = true; up.children.push(n); st.nodes.set(n.id, n); return n; };
    try { grow(fs.readFileSync(abs, 'utf8'), top, rel, make); } catch { return null; }
    if (!top.children.length) return null; rollup(top); layoutSubtree(top); cutSubtree(top, null, 2, st); for (const n of [...st.nodes.values()]) for (const k of n.holds || []) if (!st.nodes.has(k)) st.nodes.set(k, n); /* (a single value is found where it is read: in the list of them) */ st.nodes.set(f.id, top);
    inside.set(rel, st); while (inside.size > 6) inside.delete(inside.keys().next().value); let g = given.get(rel); if (!g) given.set(rel, g = new Set()); for (const k of st.chunks.keys()) g.add(k); return st;
  }

  function pathOf(id) {
    const n = nodes.get(id);
    if (!n) { // (in a JSON file: the way to the file, and then the way in it)
      const st = partsOf(id), m = st && st.nodes.get(id); if (!m) return null; const way = []; for (let c = m.chunkId || m.ownChunkId; c; c = st.chunkParent.get(c)) way.unshift(c); return [...(pathOf('f:' + relOf(id)) || []), ...way];
    }
    let cur = n.ownChunkId || n.chunkId;
    if (!cur || !chunks.has(cur)) return null;
    const chain = [];
    const guard = new Set();
    while (cur && !guard.has(cur)) {
      guard.add(cur);
      chain.push(cur);
      cur = chunkParent.get(cur) || null;
    }
    chain.reverse();
    return chain;
  }

  /** Search indexed nodes by name or path; returns Hit[]. */
  const search = (query, limit = 30) => searchIn(searchList, lowPaths, query, limit, id => pathOf(id) || [ROOT_ID]);

  /**
   * Incrementally update a single tracked file after an edit.
   * Rebuilds only its chunk (and any ancestor whose stepped weight changed) plus ancestor totals.
   * Returns { changedIds, fileId, moved } or null if `relPath` is not tracked.
   */
  function updateFile(relPath) {
    const norm = relPath.split(path.sep).join('/');
    const fileNode = fileNodes.get(norm);
    if (!fileNode) return null;
    const abs = path.join(root, norm);
    if (!isInsideRoot(abs, realRoot)) return null;
    let st;
    try { st = fs.statSync(abs); } catch { return null; }
    if (!st.isFile()) return null;

    const ext = extOf(norm);
    const readableText = fileNode.hasContent && !fileNode.pic;
    let newSize = Math.max(1, Math.ceil(st.size / 1024));
    let newSymbols = [];
    if (readableText && st.size <= 4 * 1024 * 1024) {
      const text = fs.readFileSync(abs, 'utf8');
      let nl = 1;
      for (let i = 0; i < text.length; ++i) if (text.charCodeAt(i) === 10) ++nl;
      newSize = nl;
      if (SCAN_EXTS.has(ext) && !isWhole(norm, text)) newSymbols = scanSymbols(text, norm);
      fileNode.lazy = TEXT_DATA_EXTS.has(ext) && hasParts(text);
    }

    const oldWeight = fileNode.weight;
    const oldStep = A.step(oldWeight);
    const newWeight = Math.max(1, newSize);
    const newStep = A.step(newWeight);
    const fileRev = crypto.createHash('sha1').update(`${st.size}:${st.mtimeMs}:${newSize}`).digest('base64url').slice(0, 10);

    // Snapshot sibling rects in the file's parent to measure layout stability with math.js movedBy.
    const parent = fileNode.parent;
    const beforeSibs = {};
    if (parent) for (const c of parent.children) beforeSibs[c.id] = { ...c.rect };

    // Remove old symbol children of this file from nodes & commandToId maps.
    const removedIds = [];
    const removeDescendants = n => {
      for (const c of n.children) {
        removedIds.push(c.id);
        if (c.kind === 'command' && commandToId.get(c.name) === c.id) commandToId.delete(c.name);
        nodes.delete(c.id);
        removeDescendants(c);
      }
      n.children = [];
    };
    const hadOwnChunk = !!fileNode.ownChunkId;
    purgeSubtreeChunks(fileNode, state, true);
    removeDescendants(fileNode);

    fileNode.size = newSize;
    fileNode.weight = newWeight;
    fileNode.fileRev = fileRev;
    if (newSymbols.length) {
      attachSymbols(fileNode, { rel: norm, symbols: newSymbols });
      bucketOverflow(fileNode, nodes);
    }

    // Walk up ancestors, updating size/weight totals and finding the highest node whose stepped layout changed.
    let relayoutRoot = null;
    let cur = fileNode;
    let childStepChanged = newStep !== oldStep;
    while (cur.parent) {
      const p = cur.parent;
      const prevParentStep = A.step(p.weight);
      let sumS = 0, sumW = 0;
      for (const c of p.children) { sumS += c.size; sumW += c.weight; }
      p.size = sumS;
      p.weight = Math.max(1, sumW);
      if (childStepChanged) relayoutRoot = p;
      childStepChanged = A.step(p.weight) !== prevParentStep;
      cur = p;
    }

    if (relayoutRoot) {
      layoutSubtree(relayoutRoot);
    } else {
      layoutSubtree(fileNode);
    }

    const afterSibs = {};
    if (parent) for (const c of parent.children) afterSibs[c.id] = { ...c.rect };
    const moved = parent ? A.movedBy(beforeSibs, afterSibs, parent.rect) : 0;

    // Rebuild affected chunks:
    // 1. If relayoutRoot moved siblings, recut from the chunk owning relayoutRoot (or relayoutRoot itself if it's a chunk).
    // 2. Otherwise recut only the chunk containing fileNode (and fileNode's own chunk if it has symbols).
    const changedChunks = new Set();

    const chunkLevelOf = cid => {
      let lvl = 0, p = chunkParent.get(cid);
      while (p) { ++lvl; p = chunkParent.get(p); }
      return lvl;
    };

    const targetNode = relayoutRoot || fileNode;
    let rebuiltChunkId = targetNode.ownChunkId || targetNode.chunkId;
    if (hadOwnChunk && !fileNode.children.length && targetNode === fileNode) {
      // File lost its last symbol: recut its enclosing parent chunk so its `more` bit clears.
      rebuiltChunkId = fileNode.chunkId;
    }
    const ownerNode = nodes.get(rebuiltChunkId);
    const ownerLevel = chunkLevelOf(rebuiltChunkId);
    const ownerParent = chunkParent.get(rebuiltChunkId) ?? null;

    // Track previous revs under ownerNode so every chunk whose rev actually changes is reported.
    const prevRevs = new Map();
    const recordPrev = n => {
      if (n.ownChunkId && chunks.has(n.ownChunkId)) prevRevs.set(n.ownChunkId, chunks.get(n.ownChunkId).rev);
      for (const c of n.children) recordPrev(c);
    };
    recordPrev(ownerNode);

    purgeSubtreeChunks(ownerNode, state, true);
    cutSubtree(ownerNode, ownerParent, ownerLevel, state);

    const collectChanged = n => {
      if (n.ownChunkId && chunks.has(n.ownChunkId)) {
        if (prevRevs.get(n.ownChunkId) !== chunks.get(n.ownChunkId).rev) changedChunks.add(n.ownChunkId);
      }
      for (const c of n.children) collectChanged(c);
    };
    collectChanged(ownerNode);
    changedChunks.add(rebuiltChunkId);

    // Update totals (size[] and rev) on every ancestor chunk above rebuiltChunkId without recutting them.
    let ancChunkId = chunkParent.get(rebuiltChunkId) || null;
    while (ancChunkId) {
      const ancList = chunkNodes.get(ancChunkId);
      const ancRoot = nodes.get(ancChunkId);
      if (ancList && ancRoot) {
        const cutSet = new Set();
        const prevChunk = chunks.get(ancChunkId);
        for (let i = 1; i < ancList.length; ++i) {
          if (prevChunk && (prevChunk.more[i] & 1)) cutSet.add(ancList[i].id);
        }
        const rebuilt = encodeChunk(ancRoot, ancList, cutSet);
        chunks.set(ancChunkId, rebuilt.chunk);
        chunkBufs.set(ancChunkId, { raw: rebuilt.buf, rev: rebuilt.chunk.rev, gz: null, br: null });
        changedChunks.add(ancChunkId);
      }
      ancChunkId = chunkParent.get(ancChunkId) || null;
    }

    for (const id of buildViews()) changedChunks.add(id);
    if (removedIds.length || newSymbols.length) rebuildSearchList();

    // Include fileNode.id so space.js drops any cached text lines for the edited file.
    changedChunks.add(fileNode.id);
    for (const id of given.get(norm) || []) changedChunks.add(id);
    inside.delete(norm); given.delete(norm);
    return { changedIds: [...changedChunks], fileId: fileNode.id, moved };
  }

  /**
   * Read Content for an indexed node id only (never resolves request strings against disk).
   * Supports AbortSignal so cancelled requests avoid reading and tokenizing.
   */
  /** where a part of a JSON file is in the whole of it. (One written on a few long lines has no place to show) */
  function whereIn(id, n) {
    const f = fileNodes.get(relOf(id)); if (!f || !n.way) return {}; try { const text = fs.readFileSync(path.join(root, f.relPath), 'utf8'), a = text.length / (f.size || 1) < 400 && locate(text, n.way), b = a && n.wayTo ? locate(text, n.wayTo) : a; return a && b ? { of: f.id, at: a[0], to: b[1] } : {}; } catch { return {}; }
  }

  /** files as they are easy to read, by file and version: the last 40 @type {Map<string, any>} */
  const laidOut = new Map();
  /** A file's text laid out for a person: short lines, one thing on each (format.mjs). Null when it cannot be, and then it is shown as written */
  function easy(relPath, rev, text) {
    const key = relPath + ' ' + rev, ext = extOf(relPath);
    let q = laidOut.get(key);
    if (q === undefined) {
      try { q = format(text, ext); } catch { q = null; }
      if (q && !q.ok) q = null;
      if (q) {
        q.data = null;
        if (isCode(ext)) try { q.data = dataOf(text, ext); } catch { /* it is code, then */ }
      }
    }
    laidOut.delete(key);
    laidOut.set(key, q);
    if (laidOut.size > 40) laidOut.delete(laidOut.keys().next().value);
    return q;
  }
  /** the lines of a part, in the text laid out: where the parser found it, or where its lines went */
  function regionOf(q, node) {
    const name = node.name.replace(/\(\)$/, '');
    const seek = l => { for (const r of l || []) { if (r.name === name && r.line === node.startLine) return r; const k = seek(r.parts); if (k) return k; } return null; };
    const r = seek(q.regions);
    if (r) return [r.from, r.to];
    let a = q.from.findIndex(n => n >= node.startLine), b = a;
    if (a < 0) return [0, q.lines.length];
    while (b < q.from.length && q.from[b] < node.endLine) ++b;
    return [a, Math.max(a + 1, b)];
  }

  /** What is in a thing. Code comes laid out for a person; with `~written` after the id, as it is in the file */
  /** A file laid out for reading, and which of its lines are a part's: for an export, which has no server to ask
   * @param {{ relPath: string, fileRev: string }} node @param {string} text */
  function layOut(node, text) {
    const laid = easy(node.relPath, node.fileRev, text);
    return laid && { laid, regionOf: (/** @type {any} */ part) => regionOf(laid, part) };
  }

  async function readContent(id0, from = 0, signal = undefined) {
    const written = id0.endsWith('~written'), id = written ? id0.slice(0, -8) : id0, node = nodes.get(id);
    if (!node) { const n = partsOf(id)?.nodes.get(id); if (!n || n.value === undefined) return null; if (n.face && !written) { const f = n.face, l = f.lines.slice(from, from + 2000); return { id, rev: inside.get(relOf(id)).rev, type: 'text', lines: l, from, total: f.lines.length, spans: f.spans.filter(q => q[0] >= from && q[0] < from + l.length).map(q => [q[0], q[1], q[2], CLASSES.indexOf(q[3])]), classes: CLASSES, ...(from ? {} : { form: f.form }), ...whereIn(id, n) }; } const t = typeof n.value === 'string' ? n.value : JSON.stringify(n.value, null, 2), tok = tokenizeLines(t.split('\n'), typeof n.value === 'string' ? 'txt' : 'json', from, 2000); return { id, rev: inside.get(relOf(id)).rev, type: 'text', lines: tok.lines, from: tok.from, total: tok.total, spans: tok.spans, classes: tok.classes, ...whereIn(id, n) }; }
    if (!node.hasContent || !node.relPath) return null;
    if (signal && signal.aborted) throw Object.assign(new Error('aborted'), { name: 'AbortError' });

    const abs = path.join(root, node.relPath);
    if (!isInsideRoot(abs, realRoot)) return null;

    if (node.kind === 'image') {
      const ext = extOf(node.relPath);
      const dims = readImageDimensions(abs, ext);
      return {
        id: node.id,
        rev: node.fileRev,
        type: 'image',
        url: '/atlas/asset/' + encodeURIComponent(node.id),
        ...(dims.width ? { width: dims.width, height: dims.height } : {}),
      };
    }

    if (node.pic) {
      const q = await pictureOf(id), asset = '/atlas/asset/' + encodeURIComponent(id);
      return q ? { id, rev: node.fileRev, type: q.sort === 'audio' ? 'audio' : 'image', url: '/atlas/preview/' + encodeURIComponent(id), file: asset, note: q.note } : { id, rev: node.fileRev, type: 'none', url: asset };
    }

    const text = await fsp.readFile(abs, { encoding: 'utf8', signal });
    if (signal && signal.aborted) throw Object.assign(new Error('aborted'), { name: 'AbortError' });

    const sheet = written || from || node.id !== 'f:' + node.relPath ? null : await sheetOf({ path: node.relPath, text, rev: root + ' ' + node.fileRev }, p => fileNodes.has(p));
    const laid = written ? null : easy(node.relPath, node.fileRev, text);
    if (laid) {
      const part = node.endLine > node.startLine ? regionOf(laid, node) : null, l = part ? laid.lines.slice(...part) : laid.lines, first = part ? part[0] : 0;
      const tok = tokenizeLines(l, extOf(node.relPath), from, 2000);
      return {
        id, rev: node.fileRev, type: 'text', lines: tok.lines, from: tok.from, total: tok.total, spans: tok.spans, classes: tok.classes,
        nums: laid.from.slice(first + tok.from, first + tok.from + tok.lines.length),
        ...(laid.data && !part && !from ? { data: laid.data } : {}),
        ...(sheet ? { sheet } : {}),
        ...(part && node.id.startsWith('s:') ? { of: 'f:' + node.relPath, at: part[0], to: part[1] } : {}),
      };
    }
    const allLines = text.split('\n');
    const sliceSource = node.endLine > node.startLine
      ? allLines.slice(node.startLine, node.endLine)
      : allLines;
    const tok = tokenizeLines(sliceSource, extOf(node.relPath), from, 2000);
    return {
      id: id0,
      rev: node.fileRev,
      type: 'text',
      ...(sheet ? { sheet } : {}),
      lines: tok.lines,
      from: tok.from,
      total: tok.total,
      spans: tok.spans,
      classes: tok.classes,
      // (a part says where it is in its file, so that the file can be opened at it)
      ...(node.id.startsWith('s:') && node.endLine > node.startLine ? { of: 'f:' + node.relPath, at: node.startLine, to: node.endLine } : {}),
    };
  }

  // ---- the pictures of media files, each made once for a file as it is now
  const pictures = new Map();
  function pictureOf(id) {
    const n = nodes.get(id); if (!n || !n.pic || n.kind === 'image' || !n.relPath) return Promise.resolve(null); const abs = path.join(root, n.relPath); if (!isInsideRoot(abs, realRoot)) return Promise.resolve(null);
    const was = pictures.get(id); if (was && was.rev === n.fileRev) { pictures.delete(id); pictures.set(id, was); return was.p; }
    const p = picture(abs, extOf(n.relPath)).catch(() => null); pictures.set(id, { rev: n.fileRev, p }); while (pictures.size > 200) pictures.delete(pictures.keys().next().value); return p;
  }

  /** Return absolute path of an indexed image asset (validated inside realRoot), or null. */
  function assetPath(id) {
    const node = nodes.get(id);
    if (!node || !node.pic || !node.relPath) return null;
    const abs = path.join(root, node.relPath);
    return isInsideRoot(abs, realRoot) ? { abs, ext: extOf(node.relPath), rev: node.fileRev } : null;
  }

  /** Resolve a live event target ({ id | file | command }) to an indexed node id when possible. */
  function resolveLiveId(ev) {
    if (ev && typeof ev.id === 'string' && ev.id) return ev.id;
    if (ev && typeof ev.file === 'string' && ev.file) {
      const clean = ev.file.replace(/^\/+/, '').split(path.sep).join('/');
      const fid = 'f:' + clean;
      if (nodes.has(fid)) return fid;
      return fid;
    }
    if (ev && typeof ev.command === 'string' && ev.command) {
      return commandToId.get(ev.command) || ev.command;
    }
    return '';
  }

  restParser(); // (it is started again when a file changes)
  const buildMs = performance.now() - t0;
  return {
    root,
    realRoot,
    rootId: ROOT_ID,
    /** the kinds there are, for a page's key */
    likes: () => roles.map(q => { const l = sysNode.children.flatMap(p => p.children.filter(k => k.role === q.id)); return { id: q.id, name: q.name, color: q.color, n: l.length, size: l.reduce((a, k) => a + k.size, 0) }; }).filter(q => q.n),
    fromGit,
    buildMs,
    nodes,
    fileNodes,
    chunks,
    chunkBufs,
    chunkParent,
    chunkNodes,
    commandToId,
    get rev() { return chunkBufs.get(ROOT_ID)?.rev || ''; },
    chunk: id => chunks.get(id) || partsOf(id)?.chunks.get(id) || null,
    chunkBuf: id => chunkBufs.get(id) || partsOf(id)?.chunkBufs.get(id) || null,
    path: pathOf,
    search,
    updateFile,
    readContent,
    layOut,
    assetPath,
    picture: pictureOf,
    resolveLiveId,
  };
}

// Allow running directly as a quick diagnostic: `node tools/atlas/index.mjs [dir]`
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const idx = buildIndex(process.argv[2]);
  let maxN = 0, maxB = 0;
  for (const [id, c] of idx.chunks) {
    maxN = Math.max(maxN, c.ids.length);
    maxB = Math.max(maxB, idx.chunkBuf(id).raw.length);
  }
  console.log(`atlas index: ${idx.nodes.size} nodes, ${idx.chunks.size} chunks, max ${maxN} nodes / ${maxB} B, built in ${idx.buildMs.toFixed(1)} ms (git=${idx.fromGit})`);
}
