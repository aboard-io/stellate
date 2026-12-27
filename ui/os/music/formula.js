// STELLATE 88 system software: arithmetic in a line of notes (docs/ONE-LINE.md). A word with a t in it is worked out for each
// sixteenth: t is the step, counted from 0, and n the number of the stroke. t*3%8 is a step of the scale, t%3<1 a yes or no.
//   + - * / %   as in SPL (% is never negative)     & ^ | << >>   on the bits of whole numbers (| inside brackets only)
//   < > <= >= == !=   1 or 0        a?b:c   one or the other        ~   a rest
//   prime(t) fib(t) bits(t) (how many ones it has in binary) rnd(8) sin(x) abs floor min max
// No spaces, except inside ( ). It reads as far as it can and says where it stopped, so it can stand inside < > and [ ].
// Pure. Defines window.S88Formula.
(function (root) {
'use strict';
/** @typedef {(t: number, n: number) => number} Fn */
const mod = (/** @type {number} */ a, /** @type {number} */ b) => b ? ((a % b) + b) % b : 0;
const prime = (/** @type {number} */ v) => { v = Math.floor(v); if (v < 2) return 0; for (let i = 2; i * i <= v; ++i) if (v % i === 0) return 0; return 1; };
const FIB = (() => { const s = new Set([0, 1]); let a = 1, b = 2; while (b < 1e6) { s.add(b); [a, b] = [b, a + b]; } return s; })();
const bits = (/** @type {number} */ v) => { let k = 0; for (v = Math.floor(Math.abs(v)); v; v = Math.floor(v / 2)) k += v % 2; return k; };
/** the same step draws the same number each time */
const rnd = (/** @type {number} */ t, /** @type {number} */ many) => { let h = Math.imul(t + 1, 0x9E3779B1); h ^= h >>> 15; h = Math.imul(h, 0x85EBCA77); h ^= h >>> 13; return Math.floor((h >>> 0) / 4294967296 * many); };
/** @type {Record<string, [number, number, (t: number, ...a: number[]) => number]>} its fewest and most arguments, and what it does */
const FUNCS = {
  prime: [1, 1, (t, v) => prime(v)], fib: [1, 1, (t, v) => FIB.has(Math.floor(v)) ? 1 : 0], bits: [1, 1, (t, v) => bits(v)], rnd: [1, 1, (t, v) => rnd(t, v)],
  sin: [1, 1, (t, v) => Math.sin(v)], abs: [1, 1, (t, v) => Math.abs(v)], floor: [1, 1, (t, v) => Math.floor(v)], min: [2, 8, (t, ...a) => Math.min(...a)], max: [2, 8, (t, ...a) => Math.max(...a)],
};
/** what binds loosest first, as in C */
const LEVELS = [['|'], ['^'], ['&'], ['==', '!='], ['<=', '>=', '<', '>'], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
/** @type {Record<string, (a: number, b: number) => number>} */
const DO = {
  '|': (a, b) => Math.floor(a) | Math.floor(b), '^': (a, b) => Math.floor(a) ^ Math.floor(b), '&': (a, b) => Math.floor(a) & Math.floor(b), '<<': (a, b) => Math.floor(a) << b, '>>': (a, b) => Math.floor(a) >> b,
  '==': (a, b) => +(a === b), '!=': (a, b) => +(a !== b), '<=': (a, b) => +(a <= b), '>=': (a, b) => +(a >= b), '<': (a, b) => +(a < b), '>': (a, b) => +(a > b),
  '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => b ? a / b : 0, '%': mod,
};

/** does a formula begin here? A word with t alone in it, or one of the functions @param {string} src @param {number} i */
const starts = (src, i) => {
  let j = i, depth = 0;
  for (; j < src.length; ++j) { const c = src[j]; if (c === '(') ++depth; else if (c === ')' && --depth < 0) break; if (!depth && /[\s\[\]|,]/.test(c)) break; }
  const w = src.slice(i, j);
  return /^[\dt(~a-z-]/.test(w) && (/(^|[^a-z])t([^a-z]|$)/.test(w) || new RegExp('(^|[^a-z])(' + Object.keys(FUNCS).join('|') + ')\\(').test(w));
};

/** read one: { f, end }; or it throws what is wrong, with .at @param {string} src @param {number} [from] @returns {{ f: Fn, end: number }} */
const read = (src, from = 0) => {
  let i = from, depth = 0;
  /** @returns {never} */ const err = (/** @type {string} */ m) => { const e = /** @type {any} */ (new Error(m)); e.at = i; throw e; };
  const gap = () => { if (depth) while (/\s/.test(src[i] || '')) ++i; };
  /** @returns {Fn} */
  const one = () => {
    gap(); const c = src[i];
    if (c === '-') { ++i; const f = one(); return (t, n) => -f(t, n); }
    if (c === '~') { ++i; return () => NaN; }
    if (c === '(') { ++i; ++depth; const f = all(); gap(); if (src[i] !== ')') err('A ( WITH NO )'); ++i; --depth; return f; }
    const num = /^(\d+(\.\d+)?|\.\d+)/.exec(src.slice(i)); if (num && !/^\d+\.\./.test(src.slice(i))) { i += num[0].length; const v = +num[0]; return () => v; }
    const w = (/^[a-z]+/.exec(src.slice(i)) || [''])[0];
    if (w === 't') { ++i; return t => t; } if (w === 'n') { ++i; return (t, n) => n; }
    if (!w) return err(c ? 'NOT EXPECTED IN A FORMULA: ' + c : 'A NUMBER OR t WANTED');
    if (!Object.hasOwn(FUNCS, w) || src[i + w.length] !== '(') return err('NOT KNOWN IN A FORMULA: ' + w + '. IT KNOWS t, n, ' + Object.keys(FUNCS).map(x => x + '()').join(' '));
    i += w.length + 1; ++depth; /** @type {Fn[]} */ const args = [all()]; for (gap(); src[i] === ','; gap()) { ++i; args.push(all()); } if (src[i] !== ')') err('A ( WITH NO )'); ++i; --depth;
    const [lo, hi, f] = FUNCS[w]; if (args.length < lo || args.length > hi) err(w + '() TAKES ' + (hi > lo ? lo + ' NUMBERS OR MORE' : lo === 1 ? 'ONE NUMBER' : lo + ' NUMBERS'));
    return (t, n) => f(t, ...args.map(a => a(t, n)));
  };
  /** @param {number} k @returns {Fn} */
  const level = k => {
    if (k === LEVELS.length) return one();
    let a = level(k + 1);
    for (;;) {
      gap(); const op = LEVELS[k].find(o => src.startsWith(o, i)); if (!op || (op === '|' && !depth)) return a;
      if ((op === '<' || op === '>' || op === '&') && src[i + 1] === op) return a; // (a shift is not two of these)
      if (!depth && /^[\s\])>|,]?$/.test(src[i + op.length] || '')) return a; // (nothing after it: it is not this formula's, as the > of < >)
      i += op.length; const x = a, b = level(k + 1), f = DO[op]; a = (t, n) => f(x(t, n), b(t, n));
    }
  };
  /** @returns {Fn} */
  function all() {
    const a = level(0); gap(); if (src[i] !== '?') return a;
    ++i; const b = all(); gap(); if (src[i] !== ':') err('a?b:c WANTS ITS :'); ++i; const c = all(); return (t, n) => a(t, n) ? b(t, n) : c(t, n);
  }
  return { f: all(), end: i };
};
root.S88Formula = /** @type {any} */ ({ starts, read, FUNCS: Object.keys(FUNCS), bits, prime });
})(typeof window !== 'undefined' ? window : globalThis);
