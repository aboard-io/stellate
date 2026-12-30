// STELLATE 88: tunes. A genre says how its tunes are made (`tune: {...}` in its script) and the seed makes them, a whole
// section at a time, over the chords that sound: a verse, a chorus, a bridge and solos that belong together.
//   A tune is made in one of several ways (WAYS): a phrase that is sung, a riff, a figure that climbs, a running line.
//   A song has a character of its own inside what its genre allows: how far it leaps, how high it lies, how full it is.
//   The same seed gives the same tune, and the dice of a tune are its own: another tune leaves the rest of the song.
// Degrees here count from 0, the home note, through the notes of the scale. In a script they are 1 to 7 as in any major
// or minor scale, whatever the genre's scale is: 5 is the note nearest a fifth.
// No screen and no engine: stellate.js, the genre's page, the tools and the tests use it.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
/** @type {S88GeneratorsApi} */
const { dice, pick, some, one, generator, cells, threes, thick, thin } = root.S88Generators || require('./core.js');
/** @type {S88StylesApi} */
const { melody: STYLES } = root.S88Styles || require('./styles.js');
/** @param {number} a @param {number} n @returns {number} */
const mod = (a, n) => ((a % n) + n) % n;
/** @param {number} x @param {number} a @param {number} b @returns {number} */
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/** the ways a tune is made */
const WAYS = {
  song: 'Phrases that are sung: they rise, fall and come home',
  riff: 'A short figure that goes round',
  sequence: 'A figure repeated a step higher or lower each bar',
  line: 'A running line through the chords',
  answer: 'A call, a gap and an answer',
  recite: 'Words on one note, with a turn at each end',
  unfold: 'Long notes that open the scale from the bottom up',
  arpeggio: 'The notes of the chord one at a time',
  additive: 'A figure that grows by a note each time round',
  row: 'All twelve notes in an order of their own',
  tones: 'A few long notes that move when the chords do',
};
/** where a phrase goes: how high it is at each moment, 0 to 1
 * @type {Record<string, (t: number) => number>}
 */
const SHAPES = {
  arch: t => Math.sin(Math.PI * Math.min(1, t * 0.95)) * 0.9 + 0.05, falls: t => 1 - 0.9 * t, rises: t => 0.1 + 0.85 * t, level: () => 0.45,
  wave: t => 0.5 + 0.42 * Math.sin(2 * Math.PI * t * 1.5), dips: t => 0.75 - 0.65 * Math.sin(Math.PI * t), late: t => t < 0.6 ? 0.25 + 0.2 * t : 0.95 - 1.4 * (t - 0.6), leap: t => t < 0.15 ? 0.15 : 0.95 - 0.8 * t,
};
/** what a chorus does with the verse's tune */
const CHORUS = { higher: 'The same rhythm, higher', new: 'A tune of its own', same: 'The verse again', busier: 'More notes', simpler: 'Fewer and longer notes' };
const NATURAL = [0, 2, 4, 5, 7, 9, 11];
/**
 * @typedef {{
 *   by: GenWeighted;
 *   solo?: GenWeighted;
 *   notes: [number, number];
 *   rhythms?: number[][];
 *   offbeat: number;
 *   triplets: number;
 *   range: [number, number];
 *   starts: number[];
 *   ends: number[];
 *   shape: GenWeighted;
 *   leaps: number;
 *   repeats: number;
 *   chromatic: number;
 *   figures?: number[][];
 *   phrases: GenWeighted;
 *   held: number;
 *   rests: number;
 *   pickups: number;
 *   chorus: GenWeighted;
 * }} MelodyParams
 */
/** @type {MelodyParams} */
const PLAIN = { by: 'song', notes: [4, 7], offbeat: 25, triplets: 0, range: [-3, 8], starts: [1, 3, 5], ends: [1], shape: { arch: 2, falls: 1 }, leaps: 25, repeats: 15, chromatic: 0, phrases: { abac: 2, aaba: 1 }, held: 75, rests: 25, pickups: 20, chorus: { higher: 2, new: 1 } };

/** a degree as a script says it, in this scale: the note nearest where it lies in a major or minor scale
 * @param {number} d
 * @param {readonly number[]} scale
 * @returns {number}
 */
function inScale(d, scale) {
  const n = d > 0 ? d - 1 : d, o = Math.floor(n / 7), k = mod(n, 7), L = scale.length; if (L === 7) return n;
  let want = NATURAL[k] ?? 0; if ((k === 2 || k === 6 || k === 5) && !scale.includes(want) && scale.includes(want - 1)) want -= 1;
  let best = 0; for (let i = 0; i <= L; ++i) if (Math.abs((i === L ? 12 : (scale[i] ?? 0)) - want) < Math.abs((best === L ? 12 : (scale[best] ?? 0)) - want)) best = i;
  return o * L + best;
}

/** how one song's tunes go, inside what the genre allows
 * @param {Record<string, unknown>} rawT
 * @param {string} seed
 */
function character(rawT, seed) {
  const T = /** @type {MelodyParams} */ (/** @type {unknown} */ (rawT));
  const r = dice(seed + ' character'), spread = () => 0.55 + 0.95 * r();
  return { leaps: clamp(T.leaps * spread(), 0, 90), repeats: clamp(T.repeats * spread(), 0, 90), held: clamp(T.held + (r() - 0.5) * 30, 15, 100), rests: clamp(T.rests + (r() - 0.5) * 20, 0, 80), offbeat: clamp(T.offbeat * spread(), 0, 100),
    lie: r(), full: r(), way: pick(r, some(T.by, 'song')), way2: pick(r, some(T.by, 'song')), way3: pick(r, some(T.by, 'song')), chorus: pick(r, some(T.chorus, 'higher')), phrases: pick(r, some(T.phrases, 'abac')), phrases2: pick(r, some(T.phrases, 'abac')), wide: 0.6 + 0.4 * r(), sharp: r() < 0.5 };
}

// ---- the notes of a section
/** T: what the script says. c: {seed, kind: verse chorus bridge solo, nth, bars, N steps, BT a beat, starts the strong steps,
 *  scale its notes, lim [lowest, highest] degree the player has, chord(bar, step) the notes sounding, free: the scale
 *  rubs against the chords and that is the point}. Each bar: [{at, len, deg, alt half steps, o hundredths of a step, w}]
 * @param {Record<string, unknown> | null | undefined} rawT
 * @param {{ seed: string; kind: string; nth: number; bars: number; N: number; BT: number; starts: number[]; scale: number[]; lim: [number, number]; chord(bar: number, step: number): number[]; free?: boolean }} c
 * @returns {GenBarNote[][]}
 */
function compose(rawT, c) {
  const T = /** @type {MelodyParams} */ (/** @type {unknown} */ (Melody.params(rawT, c.N)));
  const C = character(/** @type {Record<string, unknown>} */ (/** @type {unknown} */ (T)), c.seed), L = c.scale.length;
  /** @param {number} d @returns {number} */
  const pc = d => mod(c.scale[mod(d, L)] ?? 0, 12);
  let lo = inScale(T.range[0], c.scale), hi = inScale(T.range[1], c.scale);
  lo = Math.max(lo, c.lim[0]); hi = Math.min(hi, c.lim[1]); if (hi - lo < 3) { lo = Math.max(c.lim[0], Math.min(lo, hi - 3)); hi = Math.min(c.lim[1], lo + 4); }
  let kind = c.kind, how = kind === 'chorus' ? C.chorus : 'new', way = kind === 'chorus' ? (how === 'new' ? C.way2 : C.way) : kind === 'bridge' ? C.way3 : C.way;
  if (kind === 'solo') { way = T.solo ? pick(dice(c.seed + ' solo ' + c.nth), some(T.solo)) : way; }
  if (kind === 'chorus' && how === 'same') kind = 'verse';
  const name = kind === 'solo' ? 'solo ' + c.nth : kind, R = dice(c.seed + ' tune ' + name), cell = cells(T, C, c, kind === 'chorus' && how !== 'new' ? 'verse' : name);
  if (how === 'busier' || kind === 'solo') for (const k of Object.keys(cell)) { const ck = cell[k]; if (ck) cell[k] = thick(R, ck, c, kind === 'solo' ? 0.35 + 0.4 * C.full : 0.45); }
  if (how === 'simpler') for (const k of Object.keys(cell)) { const ck = cell[k]; if (ck) cell[k] = thin(ck, c, 4); }
  // where this song's tune lies in the range: a chorus up, a bridge elsewhere, a solo all of it
  const span = hi - lo, wide = way === 'riff' || way === 'recite' ? 0.55 : kind === 'solo' ? 1 : C.wide, room = span * (1 - wide);
  let bottom = lo + room * (kind === 'chorus' && how !== 'same' ? 0.6 + 0.4 * C.lie : kind === 'bridge' ? 1 - C.lie : C.lie * 0.7), top = bottom + span * wide;
  bottom = Math.round(bottom); top = Math.min(hi, Math.max(bottom + 3, Math.round(top)));
  const leaps = C.leaps * (kind === 'solo' ? 1.3 : 1);
  /** @param {number} b @param {number} s @returns {number[]} */
  const chordAt = (b, s) => c.chord(clamp(b, 0, c.bars - 1), s % c.N);
  /** @param {number} d @param {number} b @param {number} s @returns {boolean} */
  const fits = (d, b, s) => chordAt(b, s).includes(pc(d));
  /** @param {number} s @returns {boolean} */
  const strong = s => c.starts.includes(Math.floor(s)) || (s % c.BT === 0 && c.BT > 2);
  /** @param {number} d @param {(q: number) => boolean} ok @param {number} [a] @param {number} [z] @returns {number} */
  const near = (d, ok, a = c.lim[0], z = c.lim[1]) => { for (let k = 0; k <= 2 * L; ++k) for (const q of C.sharp ? [d + k, d - k] : [d - k, d + k]) if (q >= a && q <= z && ok(q)) return q; return clamp(d, a, z); };
  const starts = T.starts.map(d => inScale(d, c.scale)), ends = T.ends.map(d => inScale(d, c.scale));
  /** @param {GenRng} r @param {number} atPos @returns {number} */
  const home = (r, atPos) => { const e = one(r, ends); let d = e; while (d < bottom - 1) d += L; while (d > top + 1) d -= L; for (const q of [d - L, d + L]) if (q >= lo && q <= hi && Math.abs(q - atPos) < Math.abs(d - atPos)) d = q; return clamp(d, c.lim[0], c.lim[1]); };
  /** @type {Array<{ t: number; b: number; deg: number; end?: boolean; w?: string; alt?: number; exact?: number }>} */
  const notes = [];
  /** @param {number} b @param {number} s @param {number} deg @param {{ end?: boolean; w?: string; alt?: number; exact?: number }} [more] */
  const add = (b, s, deg, more) => { notes.push(Object.assign({ t: b * c.N + s, b, deg: clamp(Math.round(deg), Math.max(lo - 1, c.lim[0]), Math.min(hi + 1, c.lim[1])) }, more)); };

  /** the next note: how likely each is, by how far it is, where the phrase is going, the chord and what came before
   * @param {GenRng} r @param {number} d @param {number} last @param {number} goal @param {number} b @param {number} s @returns {number}
   */
  const next = (r, d, last, goal, b, s) => {
    const on = strong(s);
    /** @type {Array<[number, number]>} */
    const w = [];
    const leapW = [0, 0, 0.24, 0.13, 0.08, 0.03, 0.02, 0.05];
    for (let k = -7; k <= 7; ++k) {
      const q = d + k, far = Math.abs(k); if (q < bottom - 1 || q > top + 1) continue; const stepW = 100 - leaps - C.repeats;
      let x = far === 0 ? C.repeats : far === 1 ? Math.max(10, stepW) / 2 : leaps * (leapW[far] ?? 0); if (far >= 2 && fits(q, b, s)) x *= 1.6;
      x *= Math.exp(-(((q - goal) / (1.5 + (top - bottom) * 0.16)) ** 2) / 2); if (on && !c.free) x *= fits(q, b, s) ? 3.2 : 0.5;
      if (Math.abs(last) >= 3) x *= Math.sign(k) === -Math.sign(last) && far <= 2 ? 3 : far >= 2 ? 0.25 : 0.8; else if (last && Math.sign(k) === Math.sign(last) && far === 1) x *= 1.35;
      if (!k && !last) x *= C.repeats > 35 ? 0.9 : 0.3; w.push([q, x + 1e-6]);
    }
    return w.length ? pick(r, w) : clamp(d, bottom, top);
  };
  /** @param {number[]} cl @param {number} b @returns {number[]} */
  const at = (cl, b) => { const two = Math.max(0, ...cl) >= c.N; return cl.filter(s => !two ? true : b % 2 ? s >= c.N : s < c.N).map(s => two && b % 2 ? s - c.N : s); };
  /** a phrase's word laid over the bars: which figure each bar plays, which phrase it is in and whether that one comes home */
  const word = kind === 'chorus' || kind === 'bridge' ? C.phrases2 : C.phrases, P = word.length, count = Math.ceil(c.bars / P);
  /** @param {number} p @returns {boolean} */
  const other = p => (count === 3 && p === 2) || (count === 4 && p === 2) || (count > 4 && p % 4 === 2);
  const plan = Array.from({ length: c.bars }, (_, b) => { const p = Math.floor(b / P), k = b % P; return { p, k, fig: word[k] ?? 'a', set: kind === 'solo' ? p : other(p) ? 1 : 0, last: k === P - 1 || b === c.bars - 1, closes: p % 2 === 1 || p === count - 1 }; });
  const archCurve = SHAPES['arch'] ?? (t => t);

  if (way === 'song' || way === 'riff' || way === 'sequence' || way === 'answer' || way === 'recite') {
    /** @type {Map<string, { hits: number[]; degs: number[]; k: number; lo: number; hi: number }>} */
    const made = new Map();
    const climb = one(R, [-1, 1, -2, 2, -1]), tone = near(Math.round(bottom + (top - bottom) * 0.55), q => mod(q, L) === mod(inScale(5, c.scale), L) || mod(q, L) === 0, lo, hi);
    let d = near(one(R, starts) + (bottom > L - 1 ? L : 0), q => fits(q, 0, 0) || !!c.free, bottom, top), last = 0;
    const shape = [pick(R, some(T.shape, 'arch')), pick(R, some(T.shape, 'arch'))], loops = way === 'riff';
    plan.forEach((x, b) => {
      if (x.fig === '-') return;
      const key = x.fig + x.set, was = made.get(key), shapeKey = shape[x.set % 2] ?? 'arch', curve = SHAPES[shapeKey] || archCurve;
      const r = dice(c.seed + ' ' + name + ' ' + key + (loops ? '' : ' ' + (was ? 'again' : '')));
      let hits = at(cell[x.fig] || cell.a, x.k);
      if (way === 'answer') { const cut = Math.max(c.BT, Math.floor(c.N * (x.k % 2 ? 0.8 : 0.62))); hits = hits.filter(s => s < cut); if (!hits.length) hits = [0]; }
      /** @type {number[]} */
      let degs = [];
      const twoBars = Math.max(0, ...(cell[x.fig] || [0])) >= c.N, mine = was && (!twoBars || was.k % 2 === x.k % 2) ? was : null;
      if (mine) { // the figure again: as it was, moved to where the chord wants it, or a step on
        let by = way === 'sequence' ? climb * (x.k || 0) : 0;
        if (way === 'sequence') { if (mine.lo + by < lo - 1 || mine.hi + by > hi + 1) by = mine.lo + by < lo - 1 ? L + by : by - L; if (mine.lo + by < lo - 2 || mine.hi + by > hi + 2) by = 0; }
        else if (!c.free && !loops) {
          /** @param {number} k @returns {number} */
          const miss = k => mine.degs.reduce((a, q, i) => { const hiStep = mine.hits[i] ?? 0; return a + (strong(hiStep) && !fits(q + k, b, hiStep) ? 1 : 0); }, 0) + Math.abs(k) * 0.4;
          by = [0, -1, 1, -2, 2].sort((a, z) => miss(a) - miss(z))[0] ?? 0;
        }
        hits = mine.hits.slice(); degs = mine.degs.map(q => q + by);
      } else {
        /** @type {number[]} */
        let figure = [];
        const pull = way === 'recite' ? 0 : 1;
        hits.forEach((s, i) => {
          const t = (x.k + s / c.N) / P, goal = way === 'recite' ? tone : bottom + (top - bottom) * curve(loops ? s / c.N : t);
          let q = d;
          if (!i && !b) q = d;
          else if (way === 'recite') q = i === 0 && x.k === 0 ? tone - (r() < 0.6 ? 1 + Math.floor(r() * 2) : 0) : r() * 100 < 72 ? tone : tone + one(r, [1, -1, 1, 2]);
          else {
            if (!figure.length && T.figures?.length && r() < 0.55 && hits.length - i > 1) figure = one(r, T.figures).slice();
            q = figure.length ? d + (figure.shift() ?? 0) : next(r, d, last * pull, goal, b, s);
            if (q < bottom - 2 || q > top + 2) { q = next(r, d, last, goal, b, s); figure = []; }
          }
          last = q - d; d = q; degs.push(q);
        });
        made.set(key, { hits, degs, k: x.k, lo: Math.min(...degs), hi: Math.max(...degs) });
      }
      // strong notes belong to the chord
      if (!c.free) degs = degs.map((q, i) => { const hiStep = hits[i] ?? 0; return strong(hiStep) && !fits(q, b, hiStep) && (way !== 'recite' || i === 0) ? near(q, z => fits(z, b, hiStep) && z !== degs[i - 1], lo, hi) : q; });
      // the end of a phrase: home, or somewhere that asks for more
      const ending = !loops && x.last;
      if (ending) {
        const breath = c.N * (1 - C.rests / 100), stop = Math.max(0, hits.reduce((a, s, i) => s <= breath * 0.75 && (strong(s) || a < 0) ? i : a, -1));
        hits = hits.slice(0, stop + 1); degs = degs.slice(0, stop + 1);
        const e = degs.length - 1, from = degs[e - 1] ?? d, endHit = hits[e] ?? 0;
        const to = x.closes ? home(r, from) : near(from + one(r, [-1, 1]), q => fits(q, b, endHit) && !ends.includes(mod(q, L)), bottom, top);
        if (e >= 0) degs[e] = to;
        const prevDeg = degs[e - 1];
        if (e > 0 && prevDeg !== undefined && Math.abs(prevDeg - to) > 3) degs[e - 1] = to + Math.sign(prevDeg - to) * (r() < 0.6 ? 1 : 2);
      }
      if (loops && x.last && x.closes && degs.length > 2 && r() < 0.7) degs[degs.length - 1] = home(r, degs[degs.length - 2] ?? d);
      hits.forEach((s, i) => add(b, s, degs[i] ?? d, { end: ending && i === hits.length - 1, w: ending ? 'LANDS' : mine ? 'AGAIN' : 'THEME' }));
      const lastDeg = degs[degs.length - 1];
      if (lastDeg !== undefined) d = lastDeg;
    });
    // notes that lead into a phrase from the beat before
    if (!loops) for (let p = 1; p < count; ++p) { const r = dice(c.seed + ' ' + name + ' pickup ' + p % 2); if (r() * 100 >= T.pickups) continue; const t0 = p * P * c.N, first = notes.find(n => n.t >= t0); if (!first || first.t > t0) continue; const n = 1 + Math.floor(r() * 2.4), gap = Math.max(1, n > 2 ? 1 : c.BT >> 1), dir = r() < 0.65 ? -1 : 1; if (notes.some(x => x.t < t0 && x.t >= t0 - n * gap - 1)) continue; for (let i = n; i; --i) add(p * P - 1, c.N - i * gap, first.deg + dir * i, { w: 'PICKUP' }); }
  } else if (way === 'line') {
    const dense = T.notes[1] > c.N / 2 + 1 ? 1 : Math.max(1, c.BT >> 1), r = R; let d = near(one(r, starts), q => fits(q, 0, 0), bottom, top), dir = r() < 0.6 ? 1 : -1;
    plan.forEach((x, b) => {
      /** @type {number[]} */
      const row = []; const skip = x.last ? c.N * (1 - C.rests / 100) : c.N; for (let s = 0; s < c.N; s += dense) { if (s >= skip) break; if (s && r() * 100 < C.rests * 0.35) continue; row.push(s); }
      threes(r, row, c, T.triplets).forEach((s, _i, l) => {
        const goal = s === l[l.length - 1] && x.last && x.closes; if (d >= top) dir = -1; else if (d <= bottom) dir = 1; else if (r() < 0.14) dir = -dir;
        let q = r() * 100 < leaps ? near(d + dir * 2, z => fits(z, b, s) && z !== d, bottom, top) : d + dir; if (strong(s) && !fits(q, b, s)) q = near(q, z => fits(z, b, s) && z !== d, bottom, top); if (goal) q = home(r, d);
        // the note before a strong one from a half step under it or over
        const prev = notes[notes.length - 1]; if (prev && strong(s) && !prev.end && r() * 100 < T.chromatic) { prev.deg = q; prev.alt = r() < 0.7 ? -1 : 1; }
        add(b, s, q, { end: goal, w: x.last ? 'LANDS' : 'THEME' }); d = q;
      });
    });
  } else if (way === 'unfold') {
    // a scale opened from its home note: each phrase reaches one note further, holds it and comes back
    /** @type {Record<string, number>} */
    const partMap = { verse: 0, chorus: 0.5, bridge: 0.3, solo: 0.6 };
    const r = R, part = partMap[kind] ?? 0; let d = near(0, () => true, bottom, top);
    const base = near(0, q => mod(q, L) === 0, lo, hi);
    plan.forEach((x, b) => {
      const reach = clamp(base + 1 + Math.round((hi - base) * clamp(part + 0.55 * b / Math.max(1, c.bars - 1) + 0.1 * C.lie, 0.1, 1)), base + 1, hi);
      const hits = at(cell[x.fig] || cell.a, x.k), l = x.last ? hits.slice(0, Math.max(1, Math.ceil(hits.length * (1 - C.rests / 100)))) : hits;
      l.forEach((s, i) => {
        let q = d; const t = (x.k + s / c.N) / P;
        if (i === l.length - 1 && x.last) q = home(r, d);
        else if (T.figures?.length && r() < 0.3) q = d + one(r, one(r, T.figures));
        else q = d + Math.sign((t < 0.6 ? reach : base) - d + (r() - 0.5) * 3) * (r() * 100 < leaps ? 2 : 1);
        q = clamp(q, Math.max(lo, base - 2), reach); add(b, s, q, { end: x.last && i === l.length - 1, w: x.last ? 'LANDS' : 'THEME' }); d = q;
      });
    });
  } else if (way === 'arpeggio') {
    const r = R, size = one(r, [3, 4, 4, 5]), order = one(r, [[0, 1, 2, 3], [0, 2, 1, 2], [2, 1, 0, 1], [0, 1, 2, 1], [0, 2, 3, 2, 1], [3, 2, 1, 0], [0, 3, 1, 2], [0, 1, 3]]);
    /** @type {Record<string, number[] | undefined> & { a: number[] }} */
    const fig = cell.a.length >= 4 ? cell : { a: Array.from({ length: c.N / Math.max(1, c.BT >> 1) }, (_, i) => i * Math.max(1, c.BT >> 1)) }; let i = 0;
    plan.forEach((x, b) => { if (x.k % 2 === 0) i = 0; for (const s of at(fig[x.fig] || fig.a, x.k)) { /** @type {number[]} */ const all = []; for (let q = bottom; q <= hi && all.length < size; ++q) if (fits(q, b, s)) all.push(q); if (!all.length) all.push(near(bottom, q => fits(q, b, s))); const idx = (order[i++ % order.length] ?? 0) % all.length; add(b, s, all[idx] ?? bottom, { w: x.last ? 'LANDS' : 'THEME' }); } });
  } else if (way === 'additive') {
    const r = R, step = T.notes[1] > c.N / 2 ? 1 : Math.max(1, c.BT >> 1), size = 5 + Math.floor(r() * 4);
    /** @type {number[]} */
    const fig = []; let d = near(one(r, starts), q => fits(q, 0, 0), bottom, top); for (let i = 0; i < size; ++i) { fig.push(d); d = next(r, d, 0, bottom + (top - bottom) * (0.5 + 0.4 * Math.sin(i * 2)), 0, 0); }
    let k = 2 + Math.floor(r() * 2), i = 0, times = 0; for (let t = 0; t < c.bars * c.N; t += step) { const b = Math.floor(t / c.N), q = fig[i]; if (q !== undefined) add(b, t % c.N, c.free || fits(q, b, t) || !strong(t % c.N) ? q : near(q, z => fits(z, b, t), lo, hi), { w: 'THEME' }); if (++i >= k) { i = 0; if (++times % 4 === 0) k = k >= size ? 3 : k + 1; } }
  } else if (way === 'row') {
    // twelve notes, none again before the rest have sounded: then backwards, upside down, and both
    const r = R, row = Array.from({ length: 12 }, (_, i) => i);
    for (let i = 11; i; --i) { const j = Math.floor(r() * (i + 1)); const ri = row[i], rj = row[j]; if (ri !== undefined && rj !== undefined) { row[i] = rj; row[j] = ri; } }
    const row0 = row[0] ?? 0;
    const forms = [row, row.slice().reverse(), row.map(x => mod(2 * row0 - x, 12)), row.map(x => mod(2 * row0 - x, 12)).reverse()]; let i = 0;
    /** @param {number} p @returns {[number, number]} */
    const degree = p => { let k = 0; for (let j = 0; j < L; ++j) if ((c.scale[j] ?? 0) <= p) k = j; return [k, p - (c.scale[k] ?? 0)]; };
    plan.forEach((x, b) => { for (const s of at(cell[x.fig] || cell.a, x.k)) { const form = forms[Math.floor(i / 12) % 4] ?? row; const p = form[i++ % 12] ?? 0, [k, alt] = degree(p); let q = k + L * Math.floor(r() * 3 - 1); while (q < lo) q += L; while (q > hi) q -= L; add(b, s, q, { alt, w: 'THEME', exact: 1 }); } });
  } else { // tones
    const r = R; let d = near(one(r, starts), q => fits(q, 0, 0), bottom, top);
    plan.forEach((x, b) => {
      if (x.fig === '-' || (b % 2 && r() * 100 < C.rests)) return;
      const l = at(cell[x.fig] || cell.a, x.k), hits = l.filter((s, i) => !i || (strong(s) && l.length > 2 && r() < 0.6));
      hits.forEach((s, i) => {
        const shapeFn = SHAPES[pick(dice(c.seed + name + 'shape' + x.p), some(T.shape, 'arch'))] || archCurve;
        const goal = bottom + (top - bottom) * shapeFn((x.k + s / c.N) / P);
        const q = x.last && x.closes && i === hits.length - 1 ? home(r, d) : near(Math.round((d + goal) / 2 + (r() - 0.5) * 2), z => fits(z, b, s) && (z !== d || r() < 0.3), bottom, top);
        add(b, s, q, { end: x.last && i === hits.length - 1, w: 'THEME' }); d = q;
      });
    });
  }

  // half steps into a note, where the genre bends that way
  if (T.chromatic && way !== 'line' && way !== 'row') { const r = dice(c.seed + ' ' + name + ' half'); notes.sort((a, b) => a.t - b.t); notes.forEach((n, i) => { const to = notes[i + 1]; if (to && !n.end && !strong(n.t % c.N) && Math.abs(to.deg - n.deg) === 1 && r() * 100 < T.chromatic) { n.deg = to.deg; n.alt = -1; } }); }
  // a tune that comes back is not quite the same: a note more or less near the end of a phrase
  if (c.nth > 0 && c.kind !== 'solo' && way !== 'riff' && way !== 'additive') {
    const r = dice(c.seed + ' ' + name + ' return ' + c.nth);
    for (let b = P - 2; b < c.bars; b += P) {
      if (b < 0) continue; const l = notes.filter(n => n.b === b && !n.end); if (l.length < 2) continue;
      const i = Math.floor(r() * (l.length - 1)), cur = l[i], nxt = l[i + 1];
      if (!cur || !nxt) continue;
      const gap = nxt.t - cur.t;
      if (gap >= 2 && r() < 0.6) add(b, (cur.t % c.N) + Math.floor(gap / 2), cur.deg + (Math.sign(nxt.deg - cur.deg) || 1));
      else if (l.length > 3) notes.splice(notes.indexOf(nxt), 1);
    }
  }

  // how long each is held, and where it falls between the steps
  notes.sort((a, b) => a.t - b.t);
  /** @type {GenBarNote[][]} */
  const out = Array.from({ length: c.bars }, () => []);
  const long = dice(c.seed + ' ' + name + ' held');
  notes.forEach((n, i) => {
    const gap = (notes[i + 1]?.t ?? c.bars * c.N) - n.t; if (gap <= 0) return; const s = n.t - n.b * c.N; let step = Math.round(s), o = Math.round((s - step) * 100); if (step >= c.N) { step = c.N - 1; o = 33; }
    const full = n.end ? Math.min(gap, c.N * (1 - C.rests / 200)) : gap <= 2 ? gap : gap * clamp(C.held + (long() - 0.5) * 20, 20, 100) / 100;
    /** @type {GenBarNote} */
    const x = { at: step, len: clamp(Math.round(full), 1, way === 'tones' || way === 'unfold' ? 2 * c.N : c.N), deg: n.deg, w: n.w || 'THEME' };
    if (o) x.o = clamp(o, -48, 48); if (n.alt) x.alt = n.alt; if (n.exact) x.exact = 1;
    const barOut = out[n.b];
    if (barOut && !barOut.some(y => y.at === x.at && (y.o || 0) === (x.o || 0))) barOut.push(x);
  });
  return out;
}

/** the first two bars of a tune over the home chord, a character a step, as a line is kept: what lists and small pictures show
 * @param {Record<string, unknown> | null | undefined} T
 * @param {string} seed
 * @param {{ N: number; BT: number; starts: number[]; scale: number[] }} o
 * @returns {string}
 */
function sketch(T, seed, o) {
  const L = o.scale.length, bars = compose(T, { seed, kind: 'verse', nth: 0, bars: 4, N: o.N, BT: o.BT, starts: o.starts, scale: o.scale, lim: [-9, 8], chord: () => [0, 4, 7, 3].filter(p => o.scale.includes(p)), free: false }).slice(0, 2);
  const a = /** @type {string[]} */ (Array(2 * o.N).fill('.'));
  bars.forEach((l, b) => l.forEach(n => { let d = n.deg; while (d > 8) d -= L; while (d < -9) d += L; const at = b * o.N + n.at; a[at] = d >= 0 ? String(d + 1) : String.fromCharCode(96 - d); for (let k = 1; k < n.len && at + k < a.length; ++k) a[at + k] = '-'; }));
  bars.flatMap((l, b) => l.map(n => b * o.N + n.at)).forEach((s, i, all) => { const until = all[i + 1] ?? a.length; for (let k = s + 1; k < until; ++k) if (/[1-9a-i]/.test(a[k] ?? '')) a[k] = '.'; });
  const text = a.join(''); return /[1-9a-i]/.test(text) ? text : '1' + text.slice(1);
}

/** its parameters: what each takes. kinds: percent, pair (least, most), degrees, words (one, or several and how often), cells, figures
 * @type {Record<string, GenFieldDef>}
 */
const FIELDS = {
  by: ['words', 'How a tune is made', WAYS], solo: ['words', 'How a solo is made', WAYS],
  notes: ['pair', 'Notes in a bar, [fewest, most]', [1, 24]], rhythms: ['cells', 'Rhythms it is known for, each the steps where notes start, over a bar or two'],
  offbeat: ['percent', 'How often a note falls between the beats'], triplets: ['percent', 'Beats sung or played in three'], held: ['percent', 'How much of its time each note is held'], rests: ['percent', 'How long a breath a phrase ends with'], pickups: ['percent', 'Phrases that start before the bar'],
  range: ['degrees', 'Its [lowest, highest] degree'], starts: ['degrees', 'Degrees it starts on'], ends: ['degrees', 'Degrees it comes home to'],
  shape: ['words', 'Where a phrase goes', SHAPES], leaps: ['percent', 'How often it leaps'], repeats: ['percent', 'How often it says a note again'], chromatic: ['percent', 'Notes a half step from the one they lead to'],
  figures: ['figures', 'Turns it is known for, each a list of steps up and down the scale'], phrases: ['phrases', 'Which bars return: "aaba", or several and how often. A - is a bar\'s rest'], chorus: ['words', 'What the chorus does with the tune', CHORUS],
};
const Melody = generator('melody', { STYLES, FIELDS, PLAIN: /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (PLAIN)), compose, sketch, character, inScale, WAYS, SHAPES, CHORUS });
root.S88Melody = Melody;
if (typeof module !== 'undefined') module.exports = root.S88Melody;
})(typeof window !== 'undefined' ? window : globalThis);
