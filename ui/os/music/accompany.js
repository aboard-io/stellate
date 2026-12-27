// Two things that a piano piece is made of: chords laid under a tune, and a plain tune made quicker. Both are worked out
// from the notes, the key and the metre, the same each time, so that what comes out can be read, changed and explained.
//   chords(text)      'G C F#dim | Am D7': what a person writes over a bar, as roots and notes
//   harmonise(...)    a chord for each bar of a tune: its notes in the tune, on its strong beats, and roots that move well
//   under(...)        the left hand: broken, waltz, alberti, block, octaves, walking
//   quicken(...)      long notes become a line of quicker ones that arrives at the next note by a step
// Pure: notes are { s, n, l } in steps of a sixteenth. Defines window.S88Accompany.
(function (root) {
'use strict';
const P = root.S88Phrase;
/** @typedef {{ s: number, n: number, l: number, v?: number }} PNote */
/** @typedef {{ root: number, tones: number[], bass?: number, name: string }} Chord tones: above the root, from 0 */
const LETTER = /** @type {Record<string, number>} */ ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 });
const KINDS = /** @type {[RegExp, number[]][]} */ ([
  [/^(m7b5|ø)$/, [0, 3, 6, 10]], [/^(dim7|o7)$/, [0, 3, 6, 9]], [/^(dim|o|°)$/, [0, 3, 6]], [/^(aug|\+)$/, [0, 4, 8]],
  [/^(maj7|M7)$/, [0, 4, 7, 11]], [/^(m7|min7|-7)$/, [0, 3, 7, 10]], [/^(m|min|-)$/, [0, 3, 7]], [/^7$/, [0, 4, 7, 10]],
  [/^6$/, [0, 4, 7, 9]], [/^5$/, [0, 7]], [/^9$/, [0, 4, 7, 10, 14]], [/^11$/, [0, 4, 7, 10, 14, 17]], [/^13$/, [0, 4, 7, 10, 14, 21]], [/^add9$/, [0, 4, 7, 14]], [/^(m9|min9|-9)$/, [0, 3, 7, 10, 14]], [/^m6$/, [0, 3, 7, 9]], [/^sus4$/, [0, 5, 7]], [/^sus2$/, [0, 2, 7]], [/^(maj|M)?$/, [0, 4, 7]],
]);
const mod = (/** @type {number} */ n) => ((n % 12) + 12) % 12;
const STYLES = ['broken', 'waltz', 'alberti', 'block', 'octaves', 'walking'];

/** one chord by its name, or null @param {string} word @returns {Chord | null} */
function chord(word) {
  const m = /^([A-G])(#|b)?(.*?)(?:\/([A-G])(#|b)?)?$/.exec(word);
  const q = m && root.S88Chords?.parseKind?.(m[3]);
  const kind = q ? root.S88.chordTones(q) : m && KINDS.find(([r]) => r.test(m[3]))?.[1];
  if (!m || !kind) return null;
  const sign = (/** @type {string | undefined} */ s) => (s === '#' ? 1 : s === 'b' ? -1 : 0);
  return { root: mod(LETTER[m[1]] + sign(m[2])), tones: kind, name: word, ...m[4] ? { bass: mod(LETTER[m[4]] + sign(m[5])) } : {} };
}
/** the chords of each bar: a word a bar, or with | as many in a bar as are written
 * @param {string} text @returns {{ bars: Chord[][], error?: string }} */
function chords(text) {
  const cells = text.includes('|') ? text.split('|').map(b => b.trim().split(/\s+/)) : text.trim().split(/\s+/).map(w => [w]);
  /** @type {Chord[][]} */ const bars = [];
  for (const cell of cells) {
    const l = cell.filter(Boolean).map(w => ({ w, c: chord(w) })), bad = l.find(x => !x.c);
    if (bad) return { bars: [], error: `${bad.w} is not a chord. Write G, Am, D7, F#dim or C/E` };
    bars.push(l.map(x => /** @type {Chord} */ (x.c)));
  }
  return { bars };
}
/** the three-note chord on each step of a scale, named @param {number} key @param {string} scale @returns {Chord[]} */
function inKey(key, scale) {
  const all = P.scaleOf(key, scale), at = all.indexOf(mod(key)), pcs = all.slice(at).concat(all.slice(0, at));
  return pcs.map((/** @type {number} */ r, /** @type {number} */ i) => {
    const tones = [0, mod(pcs[(i + 2) % pcs.length] - r), mod(pcs[(i + 4) % pcs.length] - r)];
    const kind = tones[1] === 4 ? (tones[2] === 8 ? 'aug' : '') : tones[2] === 6 ? 'dim' : 'm';
    return { root: r, tones, name: P.name(r + 60, key, scale).replace(/-?\d+$/, '').replace(/^./, (/** @type {string} */ c) => c.toUpperCase()) + (root.S88Chords?.suffix ? root.S88Chords.suffix(root.S88Chords.kindOf(tones)) : kind) };
  });
}
/** a chord for each bar of a tune: the one whose notes it has most of, longest and on the beat, where the roots also move
 * well (down a fifth best, the same least), from home and back to it
 * @param {PNote[]} tune @param {{ from: number, bars: number, bar: number, beat: number, key: number, scale: string }} o @returns {Chord[][]} */
function harmonise(tune, o) {
  const own = inKey(o.key, o.scale), scale = own.map(c => c.root);
  // (a note from outside the key is mostly the leading note of a chord of it: C sharp in G comes with A7, and D after that)
  const lead = own.filter(c => c.tones[2] === 7 && c.root !== own[0].root).map(c => ({ to: c.root, root: mod(c.root + 7), tones: [0, 4, 7, 10], name: '' }))
    .filter(c => !scale.includes(mod(c.root + 4)) && tune.some(n => mod(n.n) === mod(c.root + 4)))
    .map(c => ({ ...c, name: P.name(c.root + 60, o.key, o.scale).replace(/-?\d+$/, '').replace(/^./, (/** @type {string} */ x) => x.toUpperCase()) + '7' }));
  // (a minor key closes with the major chord on its fifth step, where a fifth stands there: in Phrygian none does)
  const five = own[4]?.tones[1] === 3 && own[4].tones[2] === 7 && own[0].tones[1] === 3 ? [{ root: own[4].root, tones: [0, 4, 7], name: own[4].name.replace(/m$/, '') }] : [];
  /** @type {(Chord & { to?: number })[]} */ const all = [...own, ...five, ...lead];
  const has = (/** @type {Chord} */ c, /** @type {number} */ n) => c.tones.some(t => mod(c.root + t) === mod(n));
  const fits = (/** @type {Chord} */ c, /** @type {number} */ b) => {
    const a = o.from + b * o.bar;
    return tune.filter(n => n.s < a + o.bar && n.s + n.l > a).reduce((sum, n) => {
      const long = Math.min(n.s + n.l, a + o.bar) - Math.max(n.s, a), on = Math.max(n.s, a) - a;
      return sum + long / o.beat * (on === 0 ? 2 : on % o.beat === 0 ? 1.3 : 0.6) * (has(c, n.n) ? 1 : -0.8);
    }, 0) - (c.tones[2] === 6 ? 0.8 : 0) - (c.tones[3] && !tune.some(n => n.s < a + o.bar && n.s + n.l > a && mod(n.n) === mod(c.root + 4)) ? 4 : 0) + (five[0] === c ? (tune.some(n => n.s < a + o.bar && n.s + n.l > a && mod(n.n) === mod(c.root + 3)) ? -3 : 0.4) : 0);
  };
  const GOOD = /** @type {Record<number, number>} */ ({ 0: -0.7, 5: 0.9, 7: 0.3, 2: 0.4, 9: 0.4, 8: 0.4, 3: 0.1, 4: 0.1 });
  const moves = (/** @type {Chord & { to?: number }} */ x, /** @type {Chord} */ y) => {
    if (x.to != null) return y.root === x.to ? 2 : -3;
    return GOOD[mod(y.root - x.root)] ?? 0;
  };
  /** @type {{ sum: number, way: number[] }[]} */
  let best = all.map((c, i) => ({ sum: fits(c, 0) + (i === 0 ? 2.5 : 0), way: [i] }));
  for (let b = 1; b < o.bars; ++b) {
    const was = best;
    best = all.map((c, i) => {
      const from = was.map((w, j) => ({ sum: w.sum + moves(all[j], c), way: w.way })).sort((x, y) => y.sum - x.sum)[0];
      const end = b === o.bars - 1 ? (i === 0 ? 1.2 : c.root === own[4]?.root ? 0.6 : -1) : 0;
      return { sum: from.sum + fits(c, b) + end, way: from.way.concat(i) };
    });
  }
  return best.sort((x, y) => y.sum - x.sum)[0].way.map(i => [all[i]]);
}
/** the left hand under a tune @param {Chord[][]} bars @param {{ from: number, bar: number, beat: number, style?: string, low?: number, tune?: PNote[], key: number, scale: string }} o @returns {PNote[]} */
function under(bars, o) {
  const { beat, bar } = o, style = o.style || 'broken', low = o.low ?? 43;
  /** @type {PNote[]} */ const out = [];
  const cells = bars.flatMap((l, b) => l.map((c, i) => ({ c, s: o.from + b * bar + i * bar / l.length, l: bar / l.length })));
  // (the bass goes to the nearest place for its note, and stays between low and an octave and a fifth above it)
  let last = low + 9;
  const near = (/** @type {number} */ pc) => { let n = last + mod(pc - last); if (n - last > 6) n -= 12; while (n < low) n += 12; while (n > low + 16) n -= 12; return n; };
  cells.forEach((cell, k) => {
    const { c, s, l } = cell, next = cells[k + 1];
    let base = near(c.bass ?? c.root);
    // (the notes of the chord above the bass, and never up in the tune)
    const top = Math.min(...(o.tune || []).filter(n => n.s < s + l && n.s + n.l > s).map(n => n.n), 127);
    const over = () => c.tones.map(t => base + mod(c.root + t - base)).filter(n => n > base && n < top).sort((a, b) => a - b);
    // (no room between the bass and the tune: the bass goes an octave down)
    if (over().length < 2 && base - 12 >= 28) base -= 12;
    const above = over();
    const third = above[0] ?? base, fifth = above[1] ?? third, high = above[2] ?? fifth;
    last = base;
    const put = (/** @type {number} */ at, /** @type {number} */ n, /** @type {number} */ long) => { if (at < l) out.push({ s: s + at, n, l: Math.min(long, l - at) }); };
    const beats = Math.round(l / beat), half = beat / 2;
    if (style === 'block') for (const n of [base, ...above]) put(0, n, l);
    else if (style === 'octaves') for (let b = 0; b < beats; ++b) put(b * beat, b % 2 ? base : base - 12 >= 24 ? base - 12 : base, beat);
    else if (style === 'waltz') { put(0, base, beat); for (let b = 1; b < beats; ++b) for (const n of above) put(b * beat, n, beat); }
    else if (style === 'alberti') for (let e = 0; e * half < l; ++e) put(e * half, [base, fifth, third, fifth][e % 4], half);
    else if (style === 'walking') {
      const to = next ? near(next.c.bass ?? next.c.root) : base, dir = to === base ? 1 : Math.sign(to - base);
      let n = base;
      for (let b = 0; b < beats; ++b) { put(b * beat, n, beat); n = b === beats - 2 && next ? P.stepBy(to, -dir, o.key, o.scale) : P.stepBy(n, dir * (b % 2 ? 2 : 2), o.key, o.scale); if (n >= top) n = third; }
    } else {
      put(0, base, beats > 1 ? beat : l);
      for (let b = 1; b < beats; ++b) {
        if (b === beats - 1) put(b * beat, third, beat);
        else { put(b * beat, b % 2 ? third : fifth, half); put(b * beat + half, b % 2 ? fifth : high, half); }
      }
    }
  });
  return out;
}
/** long notes made into lines: each goes by steps of the scale and is one step from the next note when that comes. The last
 * note of a phrase (one with a rest or nothing after it) stays as it is
 * @param {PNote[]} notes @param {{ each: number, key: number, scale: string, only?: (n: PNote) => boolean }} o each: how long the quicker notes are, in steps @returns {PNote[]} */
function quicken(notes, o) {
  const l = notes.slice().sort((a, b) => a.s - b.s || a.n - b.n);
  const step = (/** @type {number} */ n, /** @type {number} */ by) => P.stepBy(n, by, o.key, o.scale);
  /** steps of the scale from a to b @param {number} a @param {number} b */
  const apart = (a, b) => { let k = 0; const d = Math.sign(b - a); while (d && (d > 0 ? step(a, k) < b : step(a, k) > b)) k += d; return k; };
  return l.flatMap((x, i) => {
    const next = l.find((y, j) => j > i && y.s > x.s), alone = !l.some((y, j) => j !== i && y.s === x.s), n = Math.round(x.l / o.each);
    if (n < 2 || !alone || !next || next.s !== x.s + x.l || o.only && !o.only(x)) return [x];
    const far = apart(x.n, next.n);
    // (where the line stops, one step short of the next note, or one past it if that comes out even)
    let end = far > 0 ? far - 1 : far < 0 ? far + 1 : 1;
    if ((Math.abs(end) - (n - 1)) % 2) end += far >= 0 ? 2 : -2;
    const at = [0];
    for (let k = 1; k < n; ++k) {
      const now = at[k - 1], left = n - k, rest = end - now;
      // (time to spare: a turn round the note it is on; too little: a leap of a third or more, taken first)
      const by = Math.abs(rest) >= left ? Math.sign(rest) * Math.ceil(Math.abs(rest) / left) : (k % 2 ? 1 : -1) * (far >= 0 ? 1 : -1);
      at.push(now + by);
    }
    return at.map((k, j) => ({ ...x, s: x.s + j * o.each, n: step(x.n, k), l: o.each }));
  });
}
const api = { STYLES, chord, chords, inKey, harmonise, under, quicken };
root.S88Accompany = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
