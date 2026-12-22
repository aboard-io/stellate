// @ts-nocheck
// STELLATE 88: comping, how the chords are struck: pads, strokes between the beats, broken chords, a stride hand, a riff.
// A genre says how (`comping: {...}` in its script) and the seed makes four bars for the verse, the chorus and the bridge.
// Each note is the top of a chord unless it is `single`; degrees count from the chord's root, 0, in a scale of seven.
(function (root) {
'use strict';
const { dice, pick, some, one, generator, cells, thick, thin, textOf } = root.S88Generators || require('./core.js');
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const WAYS = {
  strokes: 'Chords struck in a rhythm', pads: 'A chord held through the bar', pulse: 'Chords on every beat, or every half',
  offbeats: 'Chords between the beats and nowhere else', broken: 'The notes of the chord one at a time', stride: 'A low note, then the chord',
  riff: 'A figure of single notes and chords', line: 'A second tune under the first',
};
const TONES = { root: 0, third: 2, fourth: 3, fifth: 4, sixth: 5, seventh: 6, octave: 7, ninth: 8, tenth: 9, second: 1 };
const CHORUS = { same: 'As in the verse', busier: 'The same with more strokes', simpler: 'The same with fewer', new: 'A rhythm of its own' };
const PLAIN = { by: 'strokes', notes: [2, 5], offbeat: 35, triplets: 0, top: { third: 2, fifth: 3, root: 1, octave: 1 }, moves: 30, held: 70, change: 35, phrases: { aaab: 2, abab: 2 }, chorus: { same: 2, busier: 2, new: 1 } };
/** the orders a chord is broken in: degrees over the root */
const ORDERS = [[0, 4, 7, 9, 7, 4], [0, 4, 2, 4], [0, 2, 4, 7], [7, 4, 2, 4], [0, 4, 7, 4], [0, 2, 4, 2], [9, 7, 4, 7], [0, 7, 4, 9, 4, 7], [4, 7, 9, 7], [7, 9, 4, 7, 2, 4]];

/** c: {seed, kind, N, BT, starts}: four bars of {at, len, deg, single} */
function compose(m, c) {
  const T = Comping.params(m, c.N), r0 = dice(c.seed + ' comping'), spread = 0.6 + 0.8 * r0(), C = { offbeat: clamp(T.offbeat * spread, 0, 100), full: r0(), change: T.change }, wayV = pick(r0, some(T.by, 'strokes')), wayB = pick(r0, some(T.by, 'strokes')), chorus = pick(r0, some(T.chorus, 'same')), word = pick(r0, some(T.phrases, 'aaab'));
  const fresh = c.kind === 'bridge' || (c.kind === 'chorus' && chorus === 'new'), name = 'comping ' + (fresh ? c.kind : 'verse'), way = fresh ? wayB : wayV, r = dice(c.seed + ' ' + name + ' notes'), half = Math.max(1, c.BT >> 1), beats = Array.from({ length: c.N / c.BT }, (_, i) => i * c.BT);
  const tops = some(T.top).map(([k, w]) => [TONES[k], w]); let top = pick(r, tops), cell = cells(T, C, c, name);
  const every = by => Array.from({ length: Math.floor(c.N / by) }, (_, i) => i * by), quick = way === 'broken' && (T.notes[1] > c.N / 2 + 1 || (T.notes[1] === c.N && r() < 0.5)) ? 1 : half;
  if (way === 'pads') cell = { a: [0], b: r() < 0.6 ? [0, c.starts[c.starts.length - 1] || c.N / 2] : [0], c: [0], d: [0] };
  if (way === 'pulse') { const p = T.notes[1] > beats.length ? half : c.BT; cell = { a: every(p), b: r() < 0.5 ? every(p) : every(c.BT), c: every(p), d: every(c.BT) }; }
  if (way === 'offbeats' && !T.rhythms) { const o = c.BT === 3 ? 1 : half, a = beats.map(b => b + o); cell = { a, b: r() < 0.5 ? a : a.filter((_, i) => i % 2 || r() < 0.6), c: a, d: a }; }
  if (way === 'broken' && !T.rhythms) for (const k of ['a', 'b', 'c', 'd']) { const l = every(quick), drop = T.change / 200; cell[k] = l.filter((x, i) => !i || r() >= drop * (i % 2 ? 1 : 0.4)); }
  if (way === 'stride') cell = { a: beats, b: beats, c: beats, d: beats };
  if (c.kind === 'chorus' && !['pads', 'stride', 'broken'].includes(way)) { if (chorus === 'busier') for (const k in cell) cell[k] = thick(r, cell[k], c, 0.35); if (chorus === 'simpler') for (const k in cell) cell[k] = thin(cell[k], c, 3); }
  const orders = {}, order = k => orders[k] ||= (() => { const o = one(r, T.figures?.length ? T.figures : ORDERS).slice(), i = 1 + Math.floor(r() * (o.length - 1)), j = 1 + Math.floor(r() * (o.length - 1)); if (r() * 100 < T.change + 25) [o[i], o[j]] = [o[j], o[i]]; return o; })(), made = {}, out = [];
  for (let b = 0; b < 4; ++b) { const f = word[b % word.length], cl = cell[f] || cell.a, two = Math.max(0, ...cl) >= c.N; if (f === '-') { out.push([]); continue; } const key = f + (two ? b % 2 : '');
    if (!made[key]) { const hits = two ? cl.filter(s => b % 2 ? s >= c.N : s < c.N).map(s => s % c.N) : cl.slice(), row = []; let d = top;
      hits.forEach((s, i) => { const at = Math.round(s), gap = (hits[i + 1] ?? c.N) - s; if (row.some(x => x.at === at)) return; let deg = top, single = false;
        if (way === 'broken') { const o = order(f); deg = o[Math.round(at / quick) % o.length]; single = true; } else if (way === 'stride') { single = i % 2 === 0 && !(beats.length === 3 && i); if (beats.length === 3) single = i === 0; deg = single ? (i ? -3 : 0) : top; }
        else if (way === 'line') { single = true; if (i) d = clamp(r() < 0.75 ? d + one(r, [-1, 1, -1, 1, 2, -2]) : pick(r, tops), -2, 9); deg = d; } else if (way === 'riff') { single = r() < 0.6; if (i) d = r() < 0.5 ? pick(r, tops) : clamp(d + one(r, [-1, 1, -2, 2]), -1, 9); deg = d; }
        else if (i && r() * 100 < T.moves) { d = r() < 0.6 ? clamp(d + one(r, [-1, 1]), 0, 9) : pick(r, tops); deg = d; } else deg = d;
        const len = way === 'pads' ? gap : way === 'broken' ? gap * Math.max(T.held, 60) / 100 : gap * T.held / 100, x = { at, len: Math.max(1, Math.round(Math.min(len, way === 'pads' ? c.N : 2 * c.BT + 2))), deg }; if (single) x.single = 1; const o = Math.round((s - at) * 100); if (o) x.o = o; row.push(x); }); made[key] = row; }
    out.push(made[key].map(x => ({ ...x }))); }
  return out;
}

/** the start of a verse, as a line's text */
const sketch = (m, seed, o) => textOf(compose(m, { ...o, seed, kind: 'verse' }).slice(0, 2), o.N);

const FIELDS = {
  by: ['words', 'How the chords are played', WAYS], notes: ['pair', 'Strokes in a bar, [fewest, most]', [1, 24]], rhythms: ['cells', 'Rhythms it is known for, each the steps where a stroke comes, over a bar or two'], change: ['percent', 'How often a rhythm is changed a little'],
  offbeat: ['percent', 'How often a stroke falls between the beats'], triplets: ['percent', 'Beats played in three'], held: ['percent', 'How much of its time each stroke is held'],
  top: ['words', 'The note on top of the chord, and how often', TONES], moves: ['percent', 'How often the top note moves'], figures: ['figures', 'Orders a chord is broken in, each a list of degrees over the root'],
  phrases: ['phrases', 'Which bars return: "aaab", or several and how often'], chorus: ['words', 'What it does in the chorus', CHORUS],
};
const Comping = generator('comping', { STYLES: (root.S88CompingStyles || require('./comping-styles.js')).STYLES, FIELDS, PLAIN, compose, sketch, WAYS, TONES, CHORUS });
root.S88Comping = Comping;
if (typeof module !== 'undefined') module.exports = Comping;
})(typeof window !== 'undefined' ? window : globalThis);
