// @ts-nocheck
// STELLATE 88: bass lines. A genre says how its bass goes (`bassline: {...}` in its script), the seed makes one: four bars
// for the verse and others for the chorus and the bridge, over whatever chord sounds. Degrees count from the chord's root,
// 0, in a scale of seven: 4 is its fifth, 7 the octave, -3 the fifth below.
(function (root) {
'use strict';
const { dice, pick, some, one, generator, cells, thick, thin, textOf } = root.S88Generators || require('./core.js');
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** how a line is made */
const WAYS = {
  figure: 'A figure on the root that goes round',
  roots: 'The root and nothing else',
  alternate: 'The root, then the fifth, by turns',
  chord: 'The notes of the chord up and down',
  steps: 'Steps along the scale from chord to chord',
  walk: 'A note to a beat, always on the way to the next chord',
  tune: 'A tune of its own with holes in it',
  pedal: 'One long note',
};
const TONES = { root: 0, third: 2, fourth: 3, fifth: 4, sixth: 5, seventh: 6, octave: 7, low_fifth: -3, low_seventh: -1, second: 1 };
const CHORUS = { same: 'As in the verse', busier: 'The same with more notes', simpler: 'The same with fewer', new: 'A figure of its own' };
const PLAIN = { by: 'figure', notes: [3, 6], offbeat: 30, triplets: 0, tones: { root: 5, fifth: 3, octave: 2 }, steps: 20, repeats: 35, held: 80, kick: 40, change: 30, phrases: { aaab: 3, abab: 2 }, chorus: { same: 2, busier: 1, new: 1 } };

/** c: {seed, kind verse chorus bridge, N steps, BT a beat, starts, kick: the steps the kick plays}: four bars of {at, len, deg, next: from the next chord's root} */
function compose(m, c) {
  const T = Bassline.params(m, c.N), r0 = dice(c.seed + ' bass'), spread = 0.6 + 0.8 * r0(), C = { offbeat: clamp(T.offbeat * spread, 0, 100), full: r0(), change: T.change }, wayV = pick(r0, some(T.by, 'figure')), wayB = pick(r0, some(T.by, 'figure')), chorus = pick(r0, some(T.chorus, 'same')), word = pick(r0, some(T.phrases, 'aaab'));
  const fresh = c.kind === 'bridge' || c.kind === 'solo' || (c.kind === 'chorus' && chorus === 'new'), name = fresh ? 'bass ' + c.kind : 'bass verse', way = c.kind === 'solo' && T.solo ? pick(dice(c.seed + ' bass solo'), some(T.solo)) : fresh ? wayB : wayV, r = dice(c.seed + ' ' + name + ' notes');
  if (way === 'pedal') return Array.from({ length: 4 }, () => [{ at: 0, len: c.N, deg: 0 }]);
  const beats = Array.from({ length: c.N / c.BT }, (_, i) => i * c.BT), cell = way === 'walk' ? { a: beats, b: beats, c: beats, d: beats } : cells(T, C, { ...c, steady: m?.change === 0 }, name);   // (a genre that says `change: 0` means the rhythm as written)
  if (way === 'walk') for (const k in cell) if (r() * 100 < T.offbeat) { const b = one(r, beats); cell[k] = [...new Set([...beats, b + Math.max(1, c.BT >> 1)])].sort((x, y) => x - y); }
  if (c.kind === 'chorus' && chorus === 'busier') for (const k in cell) cell[k] = thick(r, cell[k], c, 0.35); if (c.kind === 'chorus' && chorus === 'simpler') for (const k in cell) cell[k] = thin(cell[k], c, 4);
  // with the kick: a note near one of its steps goes onto it
  if (c.kick?.length && !['walk', 'steps'].includes(way)) for (const k in cell) if (Math.max(...cell[k]) < c.N) cell[k] = [...new Set(cell[k].map(s => { const near = c.kick.find(q => q !== s && Math.abs(q - s) === 1); return near !== undefined && !cell[k].includes(near) && r() * 100 < T.kick ? near : s; }))].sort((a, b) => a - b);
  const tones = some(T.tones).map(([k, w]) => [TONES[k], w]), strong = s => c.starts.includes(Math.floor(s)), made = {}, dir0 = r() < 0.6 ? 1 : -1, chord = one(r, [[0, 2, 4, 7], [0, 4, 7, 4], [0, 2, 4, 2], [0, 2, 4, 5, 4, 2], [7, 4, 2, 0], [0, 4, 2, 4]]);
  const notesOf = (hits, k, two) => { let d = 0, dir = dir0; const fig = T.figures?.length && r() < 0.8 ? one(r, T.figures) : null; return hits.map((s, i) => { const first = i === 0 && s < c.BT, last = i === hits.length - 1 && i > 0; let q;
    if (way === 'roots') q = i && r() * 100 < (T.tones.octave ? 12 : 0) ? 7 : 0; else if (fig) q = fig[i % fig.length]; else if (way === 'alternate') q = i % 2 ? (r() < 0.55 ? -3 : 4) : i ? pick(r, [[0, 5], [2, 1]]) : 0;
    else if (way === 'chord') q = chord[i % chord.length]; else if (first && !(two && k % 2 && r() < 0.3)) q = 0;
    else if (way === 'walk') { if (last) { q = pick(r, [[-1, 4], [1, 3], [-3, 1]]); d = q; return { q, next: 1 }; } else { if (d >= 7) dir = -1; if (d <= -3) dir = 1; q = d + dir * (r() < 0.55 ? 2 : 1); } }
    else if (way === 'steps') { if (d >= 7) dir = -1; if (d <= -3) dir = 1; if (r() < 0.2) dir = -dir; q = d + dir * (r() < 0.2 ? 2 : 1); }
    else if (r() * 100 < T.repeats * 0.7) q = d; else if (!strong(s) && r() * 100 < T.steps) q = d + (r() < 0.5 ? -1 : 1); else q = pick(r, tones);
    if (way === 'tune' && Math.abs(q - d) > 4 && i) q = d + Math.sign(q - d) * 2; q = clamp(q, -4, 9); d = q; return { q }; }); };
  const out = [], per = word.length; for (let b = 0; b < 4; ++b) { const f = word[b % per], cl = cell[f] || cell.a, two = Math.max(0, ...cl) >= c.N; if (f === '-') { out.push([]); continue; } const key = f + (two ? b % 2 : ''); if (!made[key]) { const hits = two ? cl.filter(s => b % 2 ? s >= c.N : s < c.N).map(s => s % c.N) : cl.slice(); made[key] = [hits, notesOf(hits, b, two)]; }
    const [hits, degs] = made[key], row = []; hits.forEach((s, i) => { const gap = (hits[i + 1] ?? c.N) - s, at = Math.round(s); if (row.some(x => x.at === at)) return; row.push({ at, len: Math.max(1, Math.round(gap * T.held / 100)), deg: degs[i].q, ...(degs[i].next ? { next: 1 } : {}) }); const o = Math.round((s - at) * 100); if (o) row[row.length - 1].o = o; });
    // the last bar of four turns round to the first
    if (b === 3 && row.length > 1 && f === word[0] && r() * 100 < C.change + 20 && way !== 'roots') { const x = row[row.length - 1]; x.deg = pick(r, [[-1, 2], [1, 2], [-3, 1]]); x.next = 1; } out.push(row.map(x => ({ ...x }))); }
  return out;
}

/** the start of a verse, as a line's text */
const sketch = (m, seed, o) => textOf(compose(m, { kick: [], ...o, seed, kind: 'verse' }).slice(0, 2), o.N);

const FIELDS = {
  by: ['words', 'How a line is made', WAYS], solo: ['words', 'How it goes under a solo', WAYS],
  notes: ['pair', 'Notes in a bar, [fewest, most]', [1, 24]], rhythms: ['cells', 'Rhythms it is known for, each the steps where notes start, over a bar or two'], change: ['percent', 'How often a rhythm is changed a little'],
  offbeat: ['percent', 'How often a note falls between the beats'], triplets: ['percent', 'Beats played in three'], kick: ['percent', 'How often a note moves onto the kick'], held: ['percent', 'How much of its time each note is held'],
  tones: ['words', 'The notes of the chord it plays, and how often', TONES], steps: ['percent', 'How often it goes by step'], repeats: ['percent', 'How often it plays a note again'],
  figures: ['figures', 'Figures it is known for, each a list of degrees over the root: 0 the root, 4 the fifth, 7 the octave'], phrases: ['phrases', 'Which bars return: "aaab", or several and how often'], chorus: ['words', 'What it does in the chorus', CHORUS],
};
const Bassline = generator('bassline', { STYLES: (root.S88BasslineStyles || require('./bassline-styles.js')).STYLES, FIELDS, PLAIN, compose, sketch, WAYS, TONES, CHORUS });
root.S88Bassline = Bassline;
if (typeof module !== 'undefined') module.exports = Bassline;
})(typeof window !== 'undefined' ? window : globalThis);
