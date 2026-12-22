// @ts-nocheck
// STELLATE 88: the generators, and what they share. A generator writes one thing a band needs: melody.js the tunes,
// bassline.js the bass, changes.js the chords, comping.js how they are struck, beat.js the drums, vocals.js what a singer does.
// Each is a model of its own with the same shape, so that one can be made better without touching the rest, or a genre:
//   STYLES    the ways it knows by name; a genre names one and says only what it does differently
//   FIELDS    its parameters: {name: [kind, about, words]}. The genre's script, its page and completion are made from these
//   params(m, N)     a genre's words over its style over PLAIN, for a bar of N steps
//   check(name, v, N)     what is wrong with a value, or ''
//   compose(m, place)     the music. The same seed gives the same music, and its dice are its own
// No screen, no engine, no song: notes in, notes out.
(function (root) {
'use strict';
const isMap = v => v && typeof v === 'object' && !Array.isArray(v);
/** dice with a name: the same name, the same numbers from 0 to 1 */
function dice(name) { let h = 2166136261; for (let i = 0; i < name.length; ++i) h = Math.imul(h ^ name.charCodeAt(i), 16777619); let a = h >>> 0;
  const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; r(); return r; }
/** one of a list of [what, how often] */
const pick = (r, list) => { let x = r() * list.reduce((a, [, w]) => a + w, 0); for (const [v, w] of list) if ((x -= w) < 0) return v; return list[list.length - 1][0]; };
/** a word, or several and how often, as such a list */
const some = (v, other) => isMap(v) ? Object.entries(v) : [[v ?? other, 1]];
const one = (r, l) => l[Math.floor(r() * l.length)];
const all = Object.keys;

/** the kinds of parameter: ok(v, words, N, name) is '' or what is wrong */
const KINDS = {
  percent: v => typeof v === 'number' && v >= 0 && v <= 100 ? '' : 'needs a number from 0 to 100',
  pair: (v, [lo, hi]) => ints(v, lo, hi) && v.length === 2 && v[0] <= v[1] ? '' : 'needs [fewest, most], from ' + lo + ' to ' + hi,
  degrees: (v, _, N, name) => ints(v, -14, 16) && !v.includes(0) && (name !== 'range' || (v.length === 2 && v[1] - v[0] > 1)) ? '' : name === 'range' ? 'needs [lowest, highest] degree, such as [-3, 8]' : 'needs degrees such as [1, 5], with -1 for the note below 1',
  cells: (v, _, N) => Array.isArray(v) && v.length && v.every(l => ints(l, 0, 2 * N - 1) && l.every((x, i) => !i || x > l[i - 1])) ? '' : 'needs lists of steps going up, from 0 to ' + (2 * N - 1) + ' over two bars',
  figures: v => Array.isArray(v) && v.length && v.every(l => ints(l, -7, 7)) ? '' : 'needs lists of steps up and down the scale, such as [[1, 1, -2]]',
  phrases: v => { const l = said(v); return !l ? 'needs a word such as "aaba", or several with how often each comes' : l.every(x => /^[a-d-]{1,8}$/.test(x) && /[a-d]/.test(x)) ? '' : 'needs letters a to d, and - for a bar\'s rest'; },
  words: (v, words) => { const l = said(v); if (!l) return 'needs one of ' + all(words).join(', ') + ', or several with how often each comes'; const no = l.find(x => !Object.hasOwn(words, x)); return no ? 'has no ' + no + '. Use ' + all(words).join(', ') : ''; },
};
const ints = (l, lo, hi) => Array.isArray(l) && l.length > 0 && l.every(x => Number.isInteger(x) && x >= lo && x <= hi);
const said = v => typeof v === 'string' ? [v] : isMap(v) && all(v).length && Object.values(v).every(w => typeof w === 'number' && w > 0) ? all(v) : null;

/** a generator from its parts. A style's rhythms are for a bar of `bar` steps, 16 unless it says so: in another metre it makes its own */
function generator(name, { STYLES, FIELDS, PLAIN, compose, ...more }) {
  const first = all(STYLES)[0], params = (m, N) => { const S = STYLES[String(m?.style || first).toLowerCase()] || STYLES[first], T = Object.assign({}, PLAIN, S, m);
    if (!m?.rhythms && S.rhythms && (S.bar || 16) !== N) { delete T.rhythms; if (!m?.notes && T.notes) T.notes = T.notes.map(x => Math.max(1, Math.round(x * N / (S.bar || 16)))); } return T; };
  const check = (k, v, N) => k === 'style' ? (typeof v === 'string' && Object.hasOwn(STYLES, v.toLowerCase()) ? '' : 'has no style called ' + v) : KINDS[FIELDS[k][0]](v, FIELDS[k][2], N, k);
  return { name, STYLES, FIELDS: { style: ['style', 'Which kind, by name: the rest is what this genre does its own way', STYLES], ...FIELDS }, PLAIN, params, check, compose, ...more };
}
root.S88Generators = { dice, pick, some, one, isMap, generator };
if (typeof module !== 'undefined') module.exports = root.S88Generators;
})(typeof window !== 'undefined' ? window : globalThis);
