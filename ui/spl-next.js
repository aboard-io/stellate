// @ts-check
// WHAT COMES NEXT IN SPL (docs/SPL-NEXT.md): suggestions learnt from the product's own SPL. ui/spl/next.json counts which
// word followed which few words in every script here (tools/spl_next.mjs); this reads the words before the caret and
// ranks what tends to follow, with what the script itself has done so far counted for more. It only ever suggests.
// Defines window.S88SplNext.
(function (/** @type {any} */ root) {
'use strict';
const DEEP = 3; // how many words back it looks
/** the words of a script: names, numbers, texts in quotes, marks. Notes and line ends are left out @param {string} s @returns {string[]} */
const words = s => String(s).replace(/"(?:[^"\\\n]|\\.)*"|\/\/[^\n]*|#[^\n]*/g, m => m[0] === '"' ? m : '').match(/"(?:[^"\\\n]|\\.)*"|[A-Za-z_]\w*|\d+(?:\.\d+)?|[^\s\w]/g) || [];
/** adds a script to a count @param {Map<string, Map<string, number>>} into @param {string[]} w @param {number} [from] */
const count = (into, w, from = 0) => { for (let i = from; i < w.length; ++i) for (let n = 1; n <= DEEP && n <= i; ++n) { const k = w.slice(i - n, i).join(' '); let m = into.get(k); if (!m) into.set(k, m = new Map()); m.set(w[i], (m.get(w[i]) || 0) + 1); } };
/** @type {Record<string, (string | number)[]> | null} */ let book = null;
/** the book: {words: [next, share in %, ...]} */
const use = (/** @type {any} */ b) => { book = b && b.next ? b.next : b; };
let asked = false;
const load = () => { if (asked || book || typeof fetch === 'undefined') return; asked = true; fetch('spl/next.json').then(r => (r.ok ? r.json() : null)).then(b => b && use(b)).catch(() => {}); };
/**
 * what tends to come at the end of `before`. -> [{word, sure: 0 to 1, typed: the letters of it already there}], best first
 * @param {string} before @param {{ most?: number, names?: boolean }} [o] names: names alone, no numbers, texts or marks
 */
function next(before, o = {}) {
  load(); const part = /("[^"\n]*|[A-Za-z_]\w*|\d+(?:\.\d*)?)$/.exec(before), typed = part && !(part[0].length > 1 && /^".*"$/.test(part[0])) && (before.slice(0, part.index).match(/"/g) || []).length % 2 === 0 ? part[0] : '';
  const w = words(typed ? before.slice(0, before.length - typed.length) : before), own = new Map(), low = typed.toLowerCase(), score = new Map(); count(own, w);
  for (let n = 1; n <= DEEP && n <= w.length; ++n) { const k = w.slice(-n).join(' '), weight = Math.pow(6, n), add = (/** @type {string} */ x, /** @type {number} */ v) => { if (/^[\w"]/.test(x) && x.toLowerCase().startsWith(low) && x !== typed && (!o.names || /^[A-Za-z_]/.test(x))) score.set(x, (score.get(x) || 0) + v); };
    const b = book && Object.hasOwn(book, k) ? book[k] : null; if (b) for (let i = 0; i < b.length; i += 2) add(String(b[i]), weight * Number(b[i + 1]) / 100);
    const m = own.get(k); if (m) { let all = 1; for (const v of m.values()) all += v; for (const [x, v] of m) add(x, 3 * weight * v / all); } }
  // (some of it typed, and few words back it was never seen: any common name that starts so)
  if (typed && book && book['']) { const b = book['']; for (let i = 0; i < b.length; i += 2) { const x = String(b[i]); if (x.toLowerCase().startsWith(low) && x !== typed) score.set(x, (score.get(x) || 0) + Number(b[i + 1]) / 1000); } }
  let sum = 0; for (const v of score.values()) sum += v;
  return [...score].sort((a, b) => b[1] - a[1]).slice(0, o.most || 8).map(([word, v]) => ({ word, sure: v / sum, typed }));
}
/** a list of suggestions, the likely ones first and the rest as they were @template T @param {T[]} items @param {string} before @param {(x: T) => string} nameOf @returns {T[]} */
const rank = (items, before, nameOf) => { const at = new Map(next(before, { most: 40, names: true }).map((x, i) => [x.word, i])); return items.map((x, i) => ({ x, i, k: at.get(nameOf(x)) ?? 1e6 })).sort((a, b) => a.k - b.k || a.i - b.i).map(q => q.x); };
const api = { words, count, use, load, next, rank, DEEP, ready: () => !!book };
root.S88SplNext = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
