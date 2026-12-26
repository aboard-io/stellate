// A script as the build ships it: without its comments and its margins, and in plain characters. A browser keeps the
// text of every script it has run for as long as the page is open, at two bytes a character if a single one of them is
// not Latin; so the comments and one arrow in a string were some 26 MB of a phone's memory.
//
// Each line stays on the line it was on, so a fault is still told by its place in ui/ (ui/faults.js), and names stay as
// they are. What comes out is read again and must be the very same program; if it is not, the script ships as it was.
import { minifySync, parseSync } from 'rolldown/utils';

const AS_IS = { mangle: false, compress: false }, WIDE = /(\\*)([^\x00-\xff])/g;
const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** where the pieces of a one-line text come from: [column, line there], from a source map's mappings @param {string} mappings */
function places(mappings) {
  const out = /** @type {[number, number, number][]} */ ([]); let line = 0;
  mappings.split(';').forEach((row, at) => {
    let col = 0;
    for (const s of row ? row.split(',') : []) {
      const n = []; let v = 0, shift = 0;
      for (const c of s) { const d = DIGITS.indexOf(c); v |= (d & 31) << shift; if (d & 32) shift += 5; else { n.push(v & 1 ? -(v >>> 1) : v >>> 1); v = shift = 0; } }
      col += n[0]; if (n.length > 2) { line += n[2]; out.push([at, col, line]); }
    }
  });
  return out;
}

/** the words inside templates, where a new line would be part of what they say: [start, end, whether a function reads them as written]
 * @param {any} node @param {[number, number, boolean][]} found @param {boolean} [tagged] */
function words(node, found, tagged = false) {
  if (!node || typeof node !== 'object') return found;
  if (Array.isArray(node)) { for (const n of node) words(n, found, tagged); return found; }
  if (node.type === 'TemplateElement') found.push([node.start, node.end, tagged]);
  for (const k in node) if (k !== 'type' && k !== 'start' && k !== 'end') words(node[k], found, node.type === 'TaggedTemplateExpression' && k === 'quasi' || k === 'quasis' && tagged);
  return found;
}

/** @param {string} text @param {string} name @returns {string} */
export function slim(text, name) {
  const how = { sourcemap: true, ...AS_IS }, made = minifySync(name, text, how);
  if (made.errors.length || !made.map) return text;
  const code = made.code, starts = [0]; for (let i = code.indexOf('\n'); i >= 0; i = code.indexOf('\n', i + 1)) starts.push(i + 1);
  const inside = words(parseSync(name, code).program, []).sort((a, b) => a[0] - b[0]);
  // (a new line in a string is said as one, and takes no line)
  const said = new Set(); for (const [a, b, tagged] of inside) if (!tagged) for (let i = code.indexOf('\n', a); i >= 0 && i < b; i = code.indexOf('\n', i + 1)) said.add(i);
  const cut = (/** @type {number} */ a, /** @type {number} */ b) => { let s = ''; for (let i = code.indexOf('\n', a); i >= 0 && i < b; i = code.indexOf('\n', i + 1)) { s += code.slice(a, i) + (said.has(i) ? '\\n' : '\n'); a = i + 1; } return s + code.slice(a, b); };
  let out = '', from = 0, line = 0, w = 0;
  for (const [row, col, there] of places(made.map.mappings)) {
    const at = starts[row] + col; if (at < from) continue;
    const piece = cut(from, at); out += piece; from = at; line += piece.split('\n').length - 1;
    while (inside[w] && inside[w][1] < at) w++;
    // (a new line only where it can end nothing: after "return" or a name it could)
    if (there > line && /[;{},([:?&|=<>*]/.test(out.at(-1) || ';') && !(inside[w] && inside[w][0] <= at)) { out += '\n'.repeat(there - line); line = there; }
  }
  out += cut(from, code.length);
  if (minifySync(name, out, AS_IS).code !== minifySync(name, cut(0, code.length), AS_IS).code) return text;
  // (after an odd number of backslashes the character itself was escaped: that one goes)
  const plain = out.replace(WIDE, (_, back, c) => back.slice(back.length % 2) + '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  return minifySync(name, plain, AS_IS).errors.length ? out : plain;
}
