// STELLATE 88: bass lines. A genre says how its bass goes (`bassline: {...}` in its script), the seed makes one: four bars
// for the verse and others for the chorus and the bridge, over whatever chord sounds. Degrees count from the chord's root,
// 0, in a scale of seven: 4 is its fifth, 7 the octave, -3 the fifth below.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
/** @type {S88GeneratorsApi} */
const { dice, pick, some, one, generator, cells, thick, thin, textOf } = root.S88Generators || require('./core.js');
/** @param {number} x @param {number} a @param {number} b @returns {number} */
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
/** @type {Record<string, number>} */
const TONES = { root: 0, third: 2, fourth: 3, fifth: 4, sixth: 5, seventh: 6, octave: 7, low_fifth: -3, low_seventh: -1, second: 1 };
const CHORUS = { same: 'As in the verse', busier: 'The same with more notes', simpler: 'The same with fewer', new: 'A figure of its own' };
/**
 * @typedef {{
 *   by: GenWeighted;
 *   solo?: GenWeighted;
 *   notes: [number, number];
 *   rhythms?: number[][];
 *   offbeat: number;
 *   triplets: number;
 *   tones: Record<string, number> | string;
 *   steps: number;
 *   repeats: number;
 *   held: number;
 *   kick: number;
 *   change: number;
 *   figures?: number[][];
 *   phrases: GenWeighted;
 *   chorus: GenWeighted;
 * }} BasslineParams
 */
/** @type {BasslineParams} */
const PLAIN = { by: 'figure', notes: [3, 6], offbeat: 30, triplets: 0, tones: { root: 5, fifth: 3, octave: 2 }, steps: 20, repeats: 35, held: 80, kick: 40, change: 30, phrases: { aaab: 3, abab: 2 }, chorus: { same: 2, busier: 1, new: 1 } };

/** c: {seed, kind verse chorus bridge, N steps, BT a beat, starts, kick: the steps the kick plays}: four bars of {at, len, deg, next: from the next chord's root}
 * @param {Record<string, unknown> | null | undefined} m
 * @param {{ seed: string; kind: string; N: number; BT: number; starts: number[]; kick?: number[] }} c
 * @returns {GenBarNote[][]}
 */
function compose(m, c) {
  const T = /** @type {BasslineParams} */ (/** @type {unknown} */ (Bassline.params(m, c.N)));
  const r0 = dice(c.seed + ' bass'), spread = 0.6 + 0.8 * r0(), C = { offbeat: clamp(T.offbeat * spread, 0, 100), full: r0(), change: T.change };
  const wayV = pick(r0, some(T.by, 'figure')), wayB = pick(r0, some(T.by, 'figure')), chorus = pick(r0, some(T.chorus, 'same')), word = pick(r0, some(T.phrases, 'aaab'));
  const fresh = c.kind === 'bridge' || c.kind === 'solo' || (c.kind === 'chorus' && chorus === 'new'), name = fresh ? 'bass ' + c.kind : 'bass verse';
  const way = c.kind === 'solo' && T.solo ? pick(dice(c.seed + ' bass solo'), some(T.solo)) : fresh ? wayB : wayV, r = dice(c.seed + ' ' + name + ' notes');
  if (way === 'pedal') return Array.from({ length: 4 }, () => [{ at: 0, len: c.N, deg: 0 }]);
  const beats = Array.from({ length: c.N / c.BT }, (_, i) => i * c.BT);
  /** @type {GenCellSet} */
  const cell = way === 'walk' ? { a: beats, b: beats, c: beats, d: beats } : cells(T, C, { ...c, steady: m?.['change'] === 0 }, name);   // (a genre that says `change: 0` means the rhythm as written)
  if (way === 'walk') for (const k of Object.keys(cell)) if (r() * 100 < T.offbeat) { const b = one(r, beats); cell[k] = [...new Set([...beats, b + Math.max(1, c.BT >> 1)])].sort((x, y) => x - y); }
  if (c.kind === 'chorus' && chorus === 'busier') for (const k of Object.keys(cell)) { const ck = cell[k]; if (ck) cell[k] = thick(r, ck, c, 0.35); }
  if (c.kind === 'chorus' && chorus === 'simpler') for (const k of Object.keys(cell)) { const ck = cell[k]; if (ck) cell[k] = thin(ck, c, 4); }
  // with the kick: a note near one of its steps goes onto it
  const kick = c.kick;
  if (kick?.length && !['walk', 'steps'].includes(way)) for (const k of Object.keys(cell)) {
    const ck = cell[k];
    if (ck && Math.max(...ck) < c.N) cell[k] = [...new Set(ck.map(s => { const near = kick.find(q => q !== s && Math.abs(q - s) === 1); return near !== undefined && !ck.includes(near) && r() * 100 < T.kick ? near : s; }))].sort((a, b) => a - b);
  }
  /** @type {Array<[number, number]>} */
  const tones = some(T.tones).map(([k, w]) => [TONES[k] ?? 0, w]);
  /** @param {number} s @returns {boolean} */
  const strong = s => c.starts.includes(Math.floor(s));
  /** @type {Record<string, [number[], Array<{ q: number; next?: number }>]>} */
  const made = {};
  const dir0 = r() < 0.6 ? 1 : -1;
  const chord = one(r, [[0, 2, 4, 7], [0, 4, 7, 4], [0, 2, 4, 2], [0, 2, 4, 5, 4, 2], [7, 4, 2, 0], [0, 4, 2, 4]]);
  const hasOctave = typeof T.tones === 'object' && T.tones !== null && !!T.tones['octave'];
  /** @param {number[]} hits @param {number} k @param {boolean} two @returns {Array<{ q: number; next?: number }>} */
  const notesOf = (hits, k, two) => {
    let d = 0, dir = dir0;
    const fig = T.figures?.length && r() < 0.8 ? one(r, T.figures) : null;
    return hits.map((s, i) => {
      const first = i === 0 && s < c.BT, last = i === hits.length - 1 && i > 0;
      let q = 0;
      if (way === 'roots') q = i && r() * 100 < (hasOctave ? 12 : 0) ? 7 : 0;
      else if (fig) q = fig[i % fig.length] ?? 0;
      else if (way === 'alternate') q = i % 2 ? (r() < 0.55 ? -3 : 4) : i ? pick(r, [[0, 5], [2, 1]]) : 0;
      else if (way === 'chord') q = chord[i % chord.length] ?? 0;
      else if (first && !(two && k % 2 && r() < 0.3)) q = 0;
      else if (way === 'walk') { if (last) { q = pick(r, [[-1, 4], [1, 3], [-3, 1]]); d = q; return { q, next: 1 }; } else { if (d >= 7) dir = -1; if (d <= -3) dir = 1; q = d + dir * (r() < 0.55 ? 2 : 1); } }
      else if (way === 'steps') { if (d >= 7) dir = -1; if (d <= -3) dir = 1; if (r() < 0.2) dir = -dir; q = d + dir * (r() < 0.2 ? 2 : 1); }
      else if (r() * 100 < T.repeats * 0.7) q = d;
      else if (!strong(s) && r() * 100 < T.steps) q = d + (r() < 0.5 ? -1 : 1);
      else q = pick(r, tones);
      if (way === 'tune' && Math.abs(q - d) > 4 && i) q = d + Math.sign(q - d) * 2;
      q = clamp(q, -4, 9); d = q; return { q };
    });
  };
  /** @type {GenBarNote[][]} */
  const out = [];
  const per = word.length;
  for (let b = 0; b < 4; ++b) {
    const f = word[b % per] ?? 'a', cl = cell[f] || cell.a, two = Math.max(0, ...cl) >= c.N;
    if (f === '-') { out.push([]); continue; }
    const key = f + (two ? b % 2 : '');
    let pair = made[key];
    if (!pair) { const hits = two ? cl.filter(s => b % 2 ? s >= c.N : s < c.N).map(s => s % c.N) : cl.slice(); pair = [hits, notesOf(hits, b, two)]; made[key] = pair; }
    const [hits, degs] = pair;
    /** @type {GenBarNote[]} */
    const row = [];
    hits.forEach((s, i) => {
      const gap = (hits[i + 1] ?? c.N) - s, at = Math.round(s);
      if (row.some(x => x.at === at)) return;
      const deg = degs[i] ?? { q: 0 };
      /** @type {GenBarNote} */
      const note = { at, len: Math.max(1, Math.round(gap * T.held / 100)), deg: deg.q, ...(deg.next ? { next: 1 } : {}) };
      const o = Math.round((s - at) * 100); if (o) note.o = o;
      row.push(note);
    });
    // the last bar of four turns round to the first
    if (b === 3 && row.length > 1 && f === word[0] && r() * 100 < C.change + 20 && way !== 'roots') { const x = row[row.length - 1]; if (x) { x.deg = pick(r, [[-1, 2], [1, 2], [-3, 1]]); x.next = 1; } }
    out.push(row.map(x => ({ ...x })));
  }
  return out;
}

/** the start of a verse, as a line's text
 * @param {Record<string, unknown> | null | undefined} m
 * @param {string} seed
 * @param {{ N: number; BT: number; starts: number[] }} o
 * @returns {string}
 */
const sketch = (m, seed, o) => textOf(compose(m, { kick: [], ...o, seed, kind: 'verse' }).slice(0, 2), o.N);

/** @type {Record<string, GenFieldDef>} */
const FIELDS = {
  by: ['words', 'How a line is made', WAYS], solo: ['words', 'How it goes under a solo', WAYS],
  notes: ['pair', 'Notes in a bar, [fewest, most]', [1, 24]], rhythms: ['cells', 'Rhythms it is known for, each the steps where notes start, over a bar or two'], change: ['percent', 'How often a rhythm is changed a little'],
  offbeat: ['percent', 'How often a note falls between the beats'], triplets: ['percent', 'Beats played in three'], kick: ['percent', 'How often a note moves onto the kick'], held: ['percent', 'How much of its time each note is held'],
  tones: ['words', 'The notes of the chord it plays, and how often', TONES], steps: ['percent', 'How often it goes by step'], repeats: ['percent', 'How often it plays a note again'],
  figures: ['figures', 'Figures it is known for, each a list of degrees over the root: 0 the root, 4 the fifth, 7 the octave'], phrases: ['phrases', 'Which bars return: "aaab", or several and how often'], chorus: ['words', 'What it does in the chorus', CHORUS],
};
/** @type {S88StylesApi} */
const stylesAll = root.S88Styles || require('./styles.js');
const Bassline = generator('bassline', { STYLES: stylesAll.bassline, FIELDS, PLAIN: /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (PLAIN)), compose, sketch, WAYS, TONES, CHORUS });
root.S88Bassline = Bassline;
if (typeof module !== 'undefined') module.exports = Bassline;
})(typeof window !== 'undefined' ? window : globalThis);
