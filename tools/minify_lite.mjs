// STELLATE 88: a light minifier for the web build (tools/build_pwa.mjs), with no dependencies. It removes lines that
// are only a // comment and the indentation of lines of code, the two things DMAOS's sources are rich in, and touches
// nothing else: a line that starts inside a string, a template literal or a block comment is kept as it is. A small
// tokenizer tells where each line starts (strings, templates and their ${…}, comments, regular expressions); a file
// it does not end cleanly, or whose result does not compile, is left whole.
//   lite(source) -> { code, ok }
import { Script } from 'node:vm';

const REGEX_AFTER = new Set('(,=:[!&|?{};+-*%<>~^'.split(''));
const REGEX_WORDS = new Set(['return', 'typeof', 'case', 'do', 'else', 'in', 'of', 'new', 'delete', 'void', 'throw', 'instanceof', 'yield', 'await']);

/** where each line starts: true for a line that starts in code (not in a string, a template or a comment)
 * @param {string} s @returns {boolean[] | null} null: the tokenizer lost its place */
function lineStarts(s) {
  const starts = [true];
  /** @type {('code' | 'tmpl')[]} */ const stack = ['code'];
  /** @type {number[]} */ const depth = [0];
  let prev = '', word = '', i = 0;
  const n = s.length;
  const newline = (/** @type {boolean} */ inCode) => starts.push(inCode);
  while (i < n) {
    const c = s[i], top = stack[stack.length - 1];
    if (top === 'tmpl') {
      if (c === '\\') { if (s[i + 1] === '\n') newline(false); i += 2; continue; }
      if (c === '`') { stack.pop(); depth.pop(); prev = '`'; word = ''; i++; continue; }
      if (c === '$' && s[i + 1] === '{') { stack.push('code'); depth.push(0); prev = '{'; word = ''; i += 2; continue; }
      if (c === '\n') newline(false);
      i++; continue;
    }
    // code
    if (c === '\n') { newline(true); i++; continue; }
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    if (c === '/' && s[i + 1] === '/') { while (i < n && s[i] !== '\n') i++; continue; }
    if (c === '/' && s[i + 1] === '*') { const e = s.indexOf('*/', i + 2); if (e < 0) return null; for (let k = i; k < e; k++) if (s[k] === '\n') newline(false); i = e + 2; continue; }
    if (c === '"' || c === "'") {
      i++;
      while (i < n && s[i] !== c) { if (s[i] === '\\') { if (s[i + 1] === '\n') newline(false); i++; } else if (s[i] === '\n') return null; i++; }
      if (i >= n) return null;
      i++; prev = c; word = ''; continue;
    }
    if (c === '`') { stack.push('tmpl'); depth.push(0); i++; continue; }
    if (c === '/') {
      const regex = !prev || REGEX_AFTER.has(prev) || REGEX_WORDS.has(word) || prev === '}';
      if (regex) {
        i++; let cls = false;
        while (i < n) { const r = s[i]; if (r === '\n') return null; if (r === '\\') { i += 2; continue; } if (r === '[') cls = true; else if (r === ']') cls = false; else if (r === '/' && !cls) break; i++; }
        if (i >= n) return null;
        i++; while (i < n && /[a-z]/i.test(s[i])) i++;
        prev = '/'; word = ''; continue;
      }
      prev = '/'; word = ''; i++; continue;
    }
    if (c === '{') { depth[depth.length - 1]++; prev = c; word = ''; i++; continue; }
    if (c === '}') {
      if (depth[depth.length - 1] === 0) { if (stack.length < 2) return null; stack.pop(); depth.pop(); i++; continue; } // (the end of a ${…}: back in the template)
      depth[depth.length - 1]--; prev = c; word = ''; i++; continue;
    }
    if (/[A-Za-z0-9_$]/.test(c)) { let w = ''; while (i < n && /[A-Za-z0-9_$]/.test(s[i])) w += s[i++]; word = w; prev = 'w'; continue; }
    prev = c; word = ''; i++;
  }
  return stack.length === 1 && depth[0] === 0 ? starts : null;
}

/** @param {string} source @returns {{ code: string, ok: boolean }} */
export function lite(source) {
  const starts = lineStarts(source);
  const lines = source.split('\n');
  if (!starts || starts.length !== lines.length) return { code: source, ok: false };
  const out = [];
  for (let k = 0; k < lines.length; k++) {
    if (!starts[k]) { out.push(lines[k]); continue; }
    const t = lines[k].replace(/^[ \t]+/, '');
    if (t.startsWith('//') && !t.startsWith('//#')) continue; // (a line that is only a comment; a source map's //# stays)
    out.push(t);
  }
  const code = out.join('\n');
  try { new Script(code); } catch (e) { return { code: source, ok: false }; }
  return { code, ok: true };
}
