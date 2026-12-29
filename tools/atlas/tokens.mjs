// Small syntax tokenizer for atlas text content: emits [line, start, end, class] spans
// with absolute line indices matching ui/lib/atlas/space.js and scene.js. MIT
import { extraTokenModes } from './adapters.mjs';

export const CLASSES = ['keyword', 'string', 'comment', 'number', 'name'];
const KW = 0, STR = 1, COM = 2, NUM = 3, NAME = 4;

const JS_KW = new Set([
  'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger',
  'default', 'delete', 'do', 'else', 'export', 'extends', 'false', 'finally', 'for',
  'from', 'function', 'if', 'import', 'in', 'instanceof', 'let', 'new', 'null', 'of',
  'return', 'static', 'super', 'switch', 'this', 'throw', 'true', 'try', 'typeof',
  'undefined', 'var', 'void', 'while', 'with', 'yield', 'type', 'interface', 'readonly',
]);

const CPP_KW = new Set([
  'alignas', 'alignof', 'auto', 'bool', 'break', 'case', 'catch', 'char', 'class',
  'const', 'constexpr', 'continue', 'default', 'delete', 'do', 'double', 'else', 'enum',
  'explicit', 'extern', 'false', 'float', 'for', 'friend', 'goto', 'if', 'inline', 'int',
  'long', 'mutable', 'namespace', 'new', 'noexcept', 'nullptr', 'operator', 'override',
  'private', 'protected', 'public', 'return', 'short', 'signed', 'sizeof', 'static',
  'static_assert', 'struct', 'switch', 'template', 'this', 'throw', 'true', 'try',
  'typedef', 'typename', 'union', 'unsigned', 'using', 'virtual', 'void', 'volatile',
  'while', 'size_t', 'uint8_t', 'uint16_t', 'uint32_t', 'uint64_t', 'int8_t', 'int16_t',
  'int32_t', 'int64_t',
]);

const HASH_KW = new Set([
  'and', 'as', 'break', 'continue', 'def', 'elif', 'else', 'end', 'false', 'fn', 'for',
  'from', 'if', 'import', 'in', 'let', 'not', 'null', 'or', 'pass', 'return',
  'then', 'true', 'while', 'with', 'yield', 'do', 'done', 'fi', 'local', 'export',
]);

const GO_KW = new Set([
  'as', 'async', 'await', 'break', 'case', 'chan', 'const', 'continue', 'default', 'defer', 'else', 'enum', 'extension',
  'fallthrough', 'false', 'fn', 'for', 'fun', 'func', 'go', 'goto', 'guard', 'if', 'impl', 'import', 'in', 'interface', 'let',
  'loop', 'map', 'match', 'mod', 'move', 'mut', 'nil', 'null', 'package', 'pub', 'range', 'ref', 'return', 'select', 'self',
  'static', 'struct', 'switch', 'trait', 'true', 'type', 'unsafe', 'use', 'val', 'var', 'when', 'where', 'while',
]);

const DECL_KW = new Set(['function', 'class', 'struct', 'enum', 'namespace', 'def', 'fn', 'fun', 'func', 'interface', 'trait', 'type']);

const isIdentStart = (/** @type {number} */ c) => (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 95 || c === 36;
const isIdent = (/** @type {number} */ c) => isIdentStart(c) || (c >= 48 && c <= 57);
const isDigit = (/** @type {number} */ c) => c >= 48 && c <= 57;

/** @param {string} ext */
function modeFor(ext) {
  const extra = extraTokenModes.get(ext);
  if (extra) return extra.mode;
  switch (ext) {
    case 'js': case 'mjs': case 'cjs': case 'ts': case 'tsx': case 'jsx': return 'js';
    case 'cpp': case 'cc': case 'cxx': case 'c': case 'h': case 'hpp': case 'mm': case 'inc': case 'java': case 'cs': case 'proto': return 'cpp';
    case 'go': case 'rs': case 'kt': case 'swift': return 'go';
    case 'py': case 'sh': case 'cmake': case 'yml': case 'yaml': return 'hash';
    case 'json': case 'webmanifest': return 'json';
    case 'css': return 'css';
    case 'md': return 'md';
    case 'html': case 'svg': case 'xml': return 'html';
    default: return 'plain';
  }
}

/**
 * Tokenize a page of lines from `lines` starting at `from` (at most `limit` lines).
 * Span line indices are absolute (from + offset) because space.js indexes spans by absolute line number.
 * @param {string[]} lines
 * @param {string} ext lowercase extension without leading dot
 * @param {number} [from]
 * @param {number} [limit]
 */
export function tokenizeLines(lines, ext, from = 0, limit = 2000) {
  const total = lines.length;
  const start = Math.max(0, Math.min(total, from | 0));
  const end = Math.min(total, start + Math.max(1, Math.min(2000, limit | 0)));
  const slice = lines.slice(start, end);
  /** @type {Array<[number, number, number, number]>} */
  const spans = [];
  const mode = modeFor(ext);
  if (mode === 'plain') return { lines: slice, from: start, total, spans, classes: CLASSES };

  // Track multi-line block comment state across lines prior to `start` so paginated reads stay accurate.
  let inBlock = false;
  if (mode === 'js' || mode === 'cpp' || mode === 'go' || mode === 'css') {
    for (let li = 0; li < start; ++li) {
      const s = /** @type {string} */ (lines[li]);
      let i = 0;
      while (i < s.length) {
        if (inBlock) {
          const close = s.indexOf('*/', i);
          if (close < 0) break;
          inBlock = false;
          i = close + 2;
        } else {
          const ch = s[i];
          if (ch === '/' && s[i + 1] === '/') break;
          if (ch === '/' && s[i + 1] === '*') { inBlock = true; i += 2; continue; }
          if (ch === '"' || ch === "'" || ((mode === 'js' || mode === 'go') && ch === '`')) {
            const q = ch; ++i;
            while (i < s.length && s[i] !== q) { if (s[i] === '\\') ++i; ++i; }
          }
          ++i;
        }
      }
    }
  } else if (mode === 'md') {
    for (let li = 0; li < start; ++li) {
      if (/^\s*```/.test(/** @type {string} */ (lines[li]))) inBlock = !inBlock;
    }
  }

  const extraSpec = extraTokenModes.get(ext);
  const kwSet = extraSpec?.keywords || (mode === 'js' ? JS_KW : mode === 'cpp' ? CPP_KW : mode === 'go' ? GO_KW : mode === 'hash' ? HASH_KW : null);

  for (let li = start; li < end; ++li) {
    const s = /** @type {string} */ (lines[li]);
    const n = s.length;
    if (!n) continue;

    if (mode === 'md') {
      if (/^\s*```/.test(s)) { inBlock = !inBlock; spans.push([li, 0, n, COM]); continue; }
      if (inBlock) { spans.push([li, 0, n, STR]); continue; }
      if (/^\s*#{1,6}\s/.test(s)) { spans.push([li, 0, n, KW]); continue; }
      let i = 0;
      while (i < n) {
        if (s[i] === '`') {
          const j = s.indexOf('`', i + 1);
          if (j > i) { spans.push([li, i, j + 1, STR]); i = j + 1; continue; }
        }
        ++i;
      }
      continue;
    }

    if (mode === 'html') {
      let i = 0;
      while (i < n) {
        if (s[i] === '<' && s.startsWith('<!--', i)) {
          const j = s.indexOf('-->', i + 4);
          const e = j >= 0 ? j + 3 : n;
          spans.push([li, i, e, COM]);
          i = e; continue;
        }
        if (s[i] === '<') {
          let j = i + 1;
          if (s[j] === '/' || s[j] === '!') ++j;
          const t0 = j;
          while (j < n && (isIdent(s.charCodeAt(j)) || s[j] === '-')) ++j;
          if (j > t0) spans.push([li, i, j, KW]);
          i = j; continue;
        }
        if (s[i] === '"' || s[i] === "'") {
          const q = s[i]; let j = i + 1;
          while (j < n && s[j] !== q) ++j;
          spans.push([li, i, Math.min(n, j + 1), STR]);
          i = j + 1; continue;
        }
        ++i;
      }
      continue;
    }

    let i = 0;
    let expectName = false;
    while (i < n) {
      if (inBlock) {
        const close = s.indexOf('*/', i);
        if (close < 0) { spans.push([li, i, n, COM]); break; }
        spans.push([li, i, close + 2, COM]);
        inBlock = false;
        i = close + 2;
        continue;
      }
      const ch = s[i];
      const cc = s.charCodeAt(i);
      if (cc <= 32) { ++i; continue; }

      // Comments
      if ((mode === 'js' || mode === 'cpp' || mode === 'go' || mode === 'css') && ch === '/' && s[i + 1] === '*') {
        const close = s.indexOf('*/', i + 2);
        if (close < 0) { spans.push([li, i, n, COM]); inBlock = true; break; }
        spans.push([li, i, close + 2, COM]);
        i = close + 2; continue;
      }
      if ((mode === 'js' || mode === 'cpp' || mode === 'go') && ch === '/' && s[i + 1] === '/') {
        spans.push([li, i, n, COM]); break;
      }
      if (mode === 'hash' && ch === '#') {
        spans.push([li, i, n, COM]); break;
      }

      // C/C++ preprocessor directives
      if (mode === 'cpp' && ch === '#' && s.slice(0, i).trim() === '') {
        let j = i + 1;
        while (j < n && isIdent(s.charCodeAt(j))) ++j;
        spans.push([li, i, j, KW]);
        i = j; continue;
      }

      // Strings
      if (ch === '"' || (ch === "'" && mode !== 'json') || (ch === '`' && (mode === 'js' || mode === 'go'))) {
        const q = ch; let j = i + 1;
        while (j < n && s[j] !== q) { if (s[j] === '\\') ++j; ++j; }
        const e = Math.min(n, j + 1);
        // JSON object keys stand out as names instead of plain strings
        if (mode === 'json') {
          let k = e;
          while (k < n && s.charCodeAt(k) <= 32) ++k;
          spans.push([li, i, e, s[k] === ':' ? NAME : STR]);
        } else {
          spans.push([li, i, e, STR]);
        }
        i = e; expectName = false; continue;
      }

      // Numbers
      if (isDigit(cc) || (ch === '.' && i + 1 < n && isDigit(s.charCodeAt(i + 1)))) {
        let j = i + 1;
        while (j < n && (isIdent(s.charCodeAt(j)) || s[j] === '.')) ++j;
        spans.push([li, i, j, NUM]);
        i = j; expectName = false; continue;
      }

      // Identifiers / keywords / declaration or call names
      if (isIdentStart(cc) || (mode === 'css' && ch === '-' && i + 1 < n && isIdentStart(s.charCodeAt(i + 1)))) {
        let j = i + 1;
        while (j < n && (isIdent(s.charCodeAt(j)) || (mode === 'css' && s[j] === '-'))) ++j;
        const word = s.slice(i, j);
        if (mode === 'json') {
          if (word === 'true' || word === 'false' || word === 'null') spans.push([li, i, j, KW]);
        } else if (mode === 'css') {
          let k = j; while (k < n && s.charCodeAt(k) <= 32) ++k;
          if (s[k] === ':') spans.push([li, i, j, NAME]);
          else if (s[i - 1] === '@') spans.push([li, i - 1, j, KW]);
        } else if (kwSet && kwSet.has(word)) {
          spans.push([li, i, j, KW]);
          expectName = DECL_KW.has(word);
        } else if (expectName) {
          spans.push([li, i, j, NAME]);
          expectName = false;
        } else {
          let k = j; while (k < n && s.charCodeAt(k) <= 32) ++k;
          if (s[k] === '(') spans.push([li, i, j, NAME]);
          expectName = false;
        }
        i = j; continue;
      }

      if (ch !== '*' && ch !== '&') expectName = false;
      ++i;
    }
  }

  return { lines: slice, from: start, total, spans, classes: CLASSES };
}
