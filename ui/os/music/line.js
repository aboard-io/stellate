// STELLATE 88 system software: A MELODY AS A LINE (docs/THEORY-PLAN.md, the lessons of ui/spl/studios/theory-melody). A line is
// written in the notes of a scale of the theory shelf (os/music/world.js), counted from 1, and says how each note is come to and
// what is done on it. This turns it into notes with their own bends, says what shape it has, and gives a scale's phrases as
// shapes for the note editor. Pure: no song, no engine, no drawing. Defines window.S88Line.
//   a word   3@4      the third note for four sixteenths      -@4   nothing      0  the scale's last note, below the first
//            3<2@6    come to from the second note, sliding   3!@4  loud         3?@4  soft
//            5w@8     with something done on it: w a slow wave, s a shake, k a touch of the neighbour before it, t a turn round
//                     it, f quick flips up, r a roll (a touch above and a touch below). ^ or _ after the letter: the neighbour
//                     above or below, where it is not the usual one
(function (root) {
'use strict';
const W = root.S88World || require('./world.js'), N = /** @type {S88LineApi} */ ({});
N.GRACES = { w: 'wave', s: 'shake', k: 'touch', t: 'turn', f: 'flips', r: 'roll' };
const LETTER = Object.fromEntries(Object.entries(N.GRACES).map(([k, v]) => [v, k]));
/** the usual neighbour: a wave leans down, the rest reach up */
const SIDE = /** @type {Record<string, number>} */ ({ wave: -1, shake: 1, touch: 1, turn: 1, flips: 1, roll: 1 });
N.read = text => { const line = /** @type {LineNote[]} */ ([]); let bad = '';
  for (const w of String(text || '').split(/\s+/)) { if (!w || w === '|') continue; const m = /^(?:(-)|(-?\d+)(?:<(-?\d+))?(?:([wsktfr])([\^_])?)?([!?])?)@(\d+)$/.exec(w); if (!m || !+m[7]) { bad = bad || w; continue; }
    const n = /** @type {LineNote} */ ({ d: m[1] ? 0 : +m[2], len: +m[7], on: !m[1] }); if (m[1]) n.rest = true; if (m[3] != null) n.from = +m[3]; if (m[4]) { n.grace = N.GRACES[m[4]]; if (m[5]) n.side = m[5] === '^' ? 1 : -1; } if (m[6]) n.v = m[6] === '!' ? 116 : 66; line.push(n); }
  return { line, bad }; };
N.word = n => n.rest || !n.on ? '-@' + n.len : n.d + (n.from != null ? '<' + n.from : '') + (n.grace ? LETTER[n.grace] + (n.side ? n.side > 0 ? '^' : '_' : '') : '') + (n.v ? n.v > 92 ? '!' : '?' : '') + '@' + n.len;
N.size = line => line.reduce((a, n) => a + n.len, 0);

/** a note of the scale in cents from its first @param {WorldThing} x @param {number} d */
N.cents = (x, d) => { const l = x.steps || [0], n = l.length, k = d - 1, o = Math.floor(k / n); return l[((k % n) + n) % n] + o * (x.period || 1200); };
/** the note of X nearest to so many cents, among those from LO to HI */
N.near = (x, cents, lo, hi) => { let best = lo; for (let d = lo; d <= hi; ++d) if (Math.abs(N.cents(x, d) - cents) < Math.abs(N.cents(x, best) - cents)) best = d; return best; };
const smooth = (/** @type {number} */ f) => f * f * (3 - 2 * f), r2 = (/** @type {number} */ v) => Math.round(v * 100) / 100;
/** how a note bends, [step, semitones, ...], from what is said of it; null when it stands still. o: ms a step, how long a slide is, how
 * many times a second a wave or a shake goes, and by how much the key under it is off @param {WorldThing} x @param {LineNote} n @param {LineHow} o */
N.bend = (x, n, o) => {
  const out = /** @type {number[]} */ ([]), end = n.len, at = (/** @type {number} */ s, /** @type {number} */ v) => { const t = r2(Math.max(0, Math.min(end, s))); if (out.length && t <= out[out.length - 2]) { if (t === out[out.length - 2] && t === 0) out[out.length - 1] = r2(v + off); return; } if (out.length < 250) out.push(t, r2(v + off)); }, ms = (/** @type {number} */ v) => v / o.ms, off = o.off || 0;
  const gap = (/** @type {number} */ d) => (N.cents(x, d) - N.cents(x, n.d)) / 100; let from = 0;
  if (n.from != null && n.from !== n.d) { const g = gap(n.from), len = Math.min(ms(n.ms || o.slide || 240), end * 0.85); for (let i = 0; i <= 8; ++i) at(i / 8 * len, g * (1 - smooth(i / 8))); from = len; }
  const side = n.side || SIDE[n.grace || ''] || 1, g = n.grace ? gap(n.d + side) : 0, up = gap(n.d + 1), down = gap(n.d - 1);
  if (n.grace === 'touch') { at(from, g); at(from + ms(60), g); at(from + ms(85), 0); }
  else if (n.grace === 'turn') { const q = Math.min(ms(110), (end - from) / 5); [up, 0, down, 0].forEach((v, i) => { at(from + i * q + (i ? q * 0.2 : 0), v); at(from + (i + 1) * q, v); }); }
  else if (n.grace === 'roll') { const third = (end - from) / 3; for (const [k, v] of [[1, up], [2, down]]) { at(from + third * k - 0.01, 0); at(from + third * k + 0.02, v); at(from + third * k + ms(45), v); at(from + third * k + ms(65), 0); } if (!from) at(0, 0); }
  else if (n.grace === 'flips') { const every = ms(1000 / (o.rate || 5)), wide = Math.min(ms(65), every * 0.45); if (!from) at(0, 0); for (let s = from + every * 0.75; s + wide < end - 0.2 && out.length < 230; s += every) { at(s, 0); at(s + 0.04, g); at(s + wide, g); at(s + wide + 0.06, 0); } }
  else if (n.grace === 'wave' || n.grace === 'shake') { const wave = n.grace === 'wave', every = ms(1000 / (o.rate || (wave ? 1.8 : 5.5))), deep = wave ? Math.sign(g) * Math.min(0.8, Math.abs(g) * 0.5) : g, bits = Math.min(12, Math.max(6, Math.floor(240 / Math.max(1, (end - from) / every)) / 2 | 0));
    for (let s = from; s <= end && out.length < 248; s += every / bits) at(s, deep * (0.5 - 0.5 * Math.cos((s - from) / every * 2 * Math.PI))); }
  if (!out.length) return off ? [0, r2(off)] : null; if (out[0] > 0) out.unshift(0, r2(off)); return out;
};
/** the line as notes of a pattern. keys: the scale that lies under the keys (a note of another scale is bent to its place) */
N.notes = (x, line, o) => { const out = /** @type {any[]} */ ([]); let s = o.s || 0; line.forEach((n, i) => { if (n.on && !n.rest) { const y = n.in || x, c = N.cents(y, n.d), under = o.under || x, all = W.fits(under); let key = 0, off = 0;
  if (y === under) key = W.degree(under, n.d); else { const tune = W.tuning(under), oct = Math.floor(c / 1200), rest = c - oct * 1200, at = (/** @type {number} */ k) => k ? tune ? tune.scale[k - 1] : k * 100 : 0; let best = 0; for (let k = 1; k <= 12; ++k) if (Math.abs(at(k) - rest) < Math.abs(at(best) - rest)) best = k; key = all ? best + oct * 12 : W.degree(under, n.d); off = (rest - at(best)) / 100; }
  const b = N.bend(y, n, { ...o, off }), q = /** @type {any} */ ({ s: Math.floor(s), n: Math.max(0, Math.min(127, (o.root == null ? 60 : o.root) + key)), l: n.len, v: n.v || o.v || 92, i }); const late = Math.round((s - Math.floor(s)) * 100); if (late) q.o = late; if (b) q.x = { b }; out.push(q); } s += n.len; }); return out; };

// ---- the shape of a line: only which way it goes, not how far
const way = (/** @type {number[]} */ l) => l.slice(1).map((d, i) => Math.sign(d - l[i]));
/** how many of its moves fit the shape, and of how many: arch, bowl, rise, fall, wave (up, down, up, down), level
 * @param {number[]} l @param {string} shape */
N.fits = (l, shape) => { const w = way(l), n = w.length, count = (/** @type {(i: number) => number} */ want) => w.filter((q, i) => q === want(i)).length; if (!n) return [0, 1];
  if (shape === 'rise' || shape === 'fall') return [count(() => shape === 'rise' ? 1 : -1), n]; if (shape === 'level') return [count(() => 0), n]; if (shape === 'wave') return [Math.max(count(i => i % 2 ? -1 : 1), count(i => i % 2 ? 1 : -1)), n];
  const up = shape === 'arch' ? 1 : -1; let best = 0; for (let top = 1; top < n; ++top) best = Math.max(best, count(i => i < top ? up : -up)); return [best, n]; };
/** moves of more than one row: a leap @param {number[]} l */
N.leaps = l => l.slice(1).filter((d, i) => Math.abs(d - l[i]) > 1).length;

/** a scale's phrases as shapes to write over: each a list of [semitones from the key, which way it is going], with where it rests
 * @param {WorldThing} x */
N.shapes = x => { if (!x || !W.fits(x) || W.sort(x) !== 'scale') return []; const rest = (/** @type {number} */ d) => { const q = W.say(x, W.degree(x, d)); return q.rest || q.king; };
  return (x.phrases || []).map(p => p.map(d => ({ n: W.degree(x, d), rest: rest(d) }))); };

/** the line and what stands beside it, as an example of the shelf that theory.use puts in a song: its words, and what words
 * cannot say (the bends, the scale and its exact cents). parts: { name, sound, notes }, each LEN steps long */
const NAMES = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
N.example = (about, parts, len, bpm, x) => ({ ...about, bpm, keyed: 1, scale: x.id, steps: x.steps, bends: Object.fromEntries(parts.map(p => [p.name, p.notes.map((/** @type {any} */ n) => [n.o || 0, n.x ? n.x.b : null])])),
  parts: parts.map(p => { let s = 0; const words = /** @type {string[]} */ ([]); for (const n of p.notes) { if (n.s > s) words.push('-@' + (n.s - s)); const l = Math.max(1, Math.min(n.l, len - n.s)); words.push(NAMES[n.n % 12] + (Math.floor(n.n / 12) - 1) + '@' + l + (n.v > 104 ? '!' : n.v < 76 ? '?' : '')); s = n.s + l; } if (s < len) words.push('-@' + (len - s)); return { name: p.name, sound: p.sound, text: words.join(' ') }; }) });

root.S88Line = N;
if (typeof module !== 'undefined' && module.exports) module.exports = N;
})(typeof window !== 'undefined' ? window : globalThis);
