// @ts-nocheck
// STELLATE 88: the generators, and what they share. A generator writes one thing a band needs: melody.js the tunes,
// bassline.js the bass, comping.js how the chords are struck, beat.js what a drummer does with the groove, flow.js a rapper's
// words; company.js the players beside the four, over what those wrote. Each is a model of its own with the same shape, so that one can be made better without touching the rest, or a genre:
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
const all = Object.keys, clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** the kinds of parameter: ok(v, words, N, name) is '' or what is wrong */
const KINDS = {
  percent: v => typeof v === 'number' && v >= 0 && v <= 100 ? '' : 'needs a number from 0 to 100',
  pair: (v, [lo, hi]) => ints(v, lo, hi) && v.length === 2 && v[0] <= v[1] ? '' : 'needs [fewest, most], from ' + lo + ' to ' + hi,
  degrees: (v, _, N, name) => ints(v, -14, 16) && !v.includes(0) && (name !== 'range' || (v.length === 2 && v[1] - v[0] > 1)) ? '' : name === 'range' ? 'needs [lowest, highest] degree, such as [-3, 8]' : 'needs degrees such as [1, 5], with -1 for the note below 1',
  cells: (v, _, N) => Array.isArray(v) && v.length && v.every(l => Array.isArray(l) && l.length && l.every((x, i) => typeof x === 'number' && x >= 0 && x < 2 * N && snapped(x) !== null && (!i || x > l[i - 1]))) ? '' : 'needs lists of steps going up, from 0 to ' + (2 * N - 1) + ' over two bars. Three notes in a beat of four steps are 0, 1.33 and 2.67',
  figures: v => Array.isArray(v) && v.length && v.every(l => ints(l, -9, 9)) ? '' : 'needs lists of numbers from -9 to 9, such as [[1, 1, -2]]',
  phrases: v => { const l = said(v); return !l ? 'needs a word such as "aaba", or several with how often each comes' : l.every(x => /^[a-d-]{1,8}$/.test(x) && /[a-d]/.test(x)) ? '' : 'needs letters a to d, and - for a bar\'s rest'; },
  words: (v, words) => { const l = said(v); if (!l) return 'needs one of ' + all(words).join(', ') + ', or several with how often each comes'; const no = l.find(x => !Object.hasOwn(words, x)); return no ? 'has no ' + no + '. Use ' + all(words).join(', ') : ''; },
};
/** a step, or a third of a beat of four steps written to two places: the exact place, or null where it is neither */
const snapped = x => Number.isInteger(x) ? x : Math.abs(x - Math.round(x * 0.75) / 0.75) < 0.05 ? Math.round(x * 0.75) / 0.75 : null;
const ints = (l, lo, hi) => Array.isArray(l) && l.length > 0 && l.every(x => Number.isInteger(x) && x >= lo && x <= hi);
const said = v => typeof v === 'string' ? [v] : isMap(v) && all(v).length && Object.values(v).every(w => typeof w === 'number' && w > 0) ? all(v) : null;

/** two bars of a generator's lines as a line's text, for lists and small pictures */
const textOf = (bars, N) => bars.map(b => { const t = Array(N).fill('.'); b.forEach((x, i) => { const d = x.deg > 8 ? x.deg - 7 : x.deg; t[x.at] = d < 0 ? String.fromCharCode(96 - d) : String(d + 1); for (let k = 1; k < x.len && x.at + k < (b[i + 1]?.at ?? N); ++k) t[x.at + k] = '-'; }); return t.join(''); }).join('');
/** a generator from its parts. A style's rhythms are for a bar of `bar` steps, 16 unless it says so: in another metre it makes its own */
function generator(name, { STYLES, FIELDS, PLAIN, compose, ...more }) {
  const first = all(STYLES)[0], params = (m, N) => { const S = STYLES[String(m?.style || first).toLowerCase()] || STYLES[first], T = Object.assign({}, PLAIN, S, m);
    if (!m?.rhythms && S.rhythms && (S.bar || 16) !== N) { delete T.rhythms; if (!m?.notes && T.notes) T.notes = T.notes.map(x => Math.max(1, Math.round(x * N / (S.bar || 16)))); } return T; };
  const check = (k, v, N) => k === 'style' ? (typeof v === 'string' && Object.hasOwn(STYLES, v.toLowerCase()) ? '' : 'has no style called ' + v) : KINDS[FIELDS[k][0]](v, FIELDS[k][2], N, k);
  return { name, STYLES, FIELDS: { style: ['style', 'Which kind, by name: the rest is what this genre does its own way', STYLES], ...FIELDS }, PLAIN, params, check, compose, ...more };
}
// ---- rhythms: a cell is the moments a bar's notes start, in steps (thirds of a beat fall between steps), of one bar or two
/** a rhythm nobody wrote: so many notes, more of them where the beat is */
function freshCell(r, T, C, c, fill) {
  const [lo, hi] = T.notes, n = Math.max(1, Math.round((lo + (hi - lo) * fill) * (0.85 + 0.3 * r()))), w = [];
  for (let s = 0; s < c.N; ++s) { const beat = s % c.BT === 0, half = c.BT % 2 === 0 && s % (c.BT / 2) === 0; w.push(s === 0 ? 3 : c.starts.includes(s) ? 1.8 : beat ? 1.3 : half ? 0.25 + C.offbeat / 60 : 0.04 + C.offbeat / 260 + (n > c.N / 2 ? 0.7 : 0)); }
  const out = new Set(); while (out.size < Math.min(n, c.N)) { const s = pick(r, w.map((x, i) => [i, out.has(i) ? 0 : x])); out.add(s); }
  return [...out].sort((a, b) => a - b);
}
/** a rhythm the genre wrote, or that one with one thing changed */
function changed(r, cell, c, how) {
  const l = cell.slice(); if (!l.every(Number.isInteger)) return l; const end = c.N * (Math.max(0, ...l) >= c.N ? 2 : 1); if (r() * 100 >= how || l.length < 2) return l;
  const k = 1 + Math.floor(r() * (l.length - 1)), half = Math.max(1, c.BT >> 1), x = r();
  if (x < 0.3 && l.length > 3) l.splice(k, 1);
  else if (x < 0.65) { const gap = (l[k + 1] ?? end) - l[k]; if (gap >= 2) l.splice(k + 1, 0, l[k] + (gap >= 2 * half ? half : 1)); }
  else { const to = l[k] + (r() < 0.5 ? -1 : 1) * (r() < 0.5 ? 1 : half); if (to > l[k - 1] && to < (l[k + 1] ?? end)) l[k] = to; }
  return l;
}
/** a beat's notes as three */
const threes = (r, cell, c, how) => { if (c.BT !== 4 || r() * 100 >= how) return cell; const b = Math.floor(r() * (c.N / c.BT)) * c.BT; return cell.filter(s => s < b || s >= b + 4).concat([b, b + 4 / 3, b + 8 / 3]).sort((x, y) => x - y); };
const thin = (cell, c, keep) => { const l = cell.filter((s, i) => i === 0 || c.starts.includes(s % c.N) || i % 2 === 0); return l.length > keep ? l.filter((_, i) => i % 2 === 0) : l; };
const thick = (r, cell, c, by) => { const l = new Set(cell), step = Math.max(1, c.BT >> 1), two = Math.max(...cell) >= c.N ? 2 : 1; for (let s = 0; s < c.N * two; s += step) if (r() < by) l.add(s); if (by > 0.6) for (let s = 1; s < c.N * two; s += 2) if (r() < by - 0.55) l.add(s); return [...l].sort((a, b) => a - b); };
/** the rhythms of a kind of section: a for its main figure, b c d for the others */
function cells(T, C, c, name) {
  const r = dice(c.seed + ' rhythm ' + name), out = {}, own = T.rhythms?.length ? T.rhythms : null; let was = -1;
  for (const k of ['a', 'b', 'c', 'd']) {
    let cell; if (own && (c.steady || r() < 0.8 || !T.notes)) { let i = Math.floor(r() * own.length); if (i === was && own.length > 1) i = (i + 1) % own.length; was = i; cell = changed(r, own[i].map(snapped).filter(s => s < 2 * c.N), c, c.steady ? 0 : k === 'a' ? 45 : 60); } else cell = freshCell(r, T, C, c, C.full);
    out[k] = threes(r, cell, c, T.triplets);
  }
  return out;
}

root.S88Generators = { dice, pick, some, one, isMap, generator, cells, threes, thick, thin, textOf };
if (typeof module !== 'undefined') module.exports = root.S88Generators;
})(typeof window !== 'undefined' ? window : globalThis);
