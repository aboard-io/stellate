// STELLATE 88 system software: RULES AND CHANCE (docs/THEORY-PLAN.md, part 10). Ten small machines that make music from a rule, a
// die or both: hits spread evenly, bells that change places, a round, two players out of step, a tune and a rhythm of different
// lengths, a row of twelve, a dice waltz, a walk, a game with cards, a listener. Each is a plain object:
//   start(x)          its state V, plain data, from what a lesson hands it (x: names of V, or none)
//   knobs(v)          what may be set, all numbers: { lo, hi } a count, { of: [..] } one of these, { flip: true } 0 or 1
//   acts              { name(v, at, to) } what may be done to it. It changes V, and returns false where it cannot
//   score(v)          { bpm, len, parts: [{ name, sound, notes }] } in sixteenths, or { rhythm: a record of the shelf's form }
//   press(name, at)   the key your own touch sounds at once, as [part, key], or null
//   facts(v)          what is so of it, by name: what a lesson checks, and what the picture shows
// What chance decides is decided by V.seed, so that the same number gives the same music again. Pure: no song, no engine, no
// drawing, no words for the screen. Defines window.S88Chance.
(function (root) {
'use strict';
/** @typedef {{ s: number, n: number, l: number, v: number }} Tone */
/** @typedef {any} State */
const LOUD = 116, SOFT = 62, PLAIN = 92; // (the three levels an example of the shelf can write: ! ? and none)
const range = (/** @type {number} */ n) => Array.from({ length: n }, (_, i) => i), mod = (/** @type {number} */ a, /** @type {number} */ n) => ((a % n) + n) % n;
const gcd = (/** @type {number} */ a, /** @type {number} */ b) => { while (b) [a, b] = [b, a % b]; return a; }, lcm = (/** @type {number} */ a, /** @type {number} */ b) => a / gcd(a, b) * b;
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
/** numbers from 0 to 1, always the same ones for the same seed @param {number} seed */
const dice = seed => { let a = (Math.imul(seed | 0, 0x9E3779B1) ^ 0x5bd1e995) | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const next = (/** @type {number} */ seed) => 1 + (Math.imul(seed, 48271) >>> 0) % 9973; // (another number, short enough to say)
const MAJOR = [0, 2, 4, 5, 7, 9, 11], FIVE = [0, 2, 4, 7, 9];
/** a step of a scale as a key: 0 the first, 7 of a major scale the octave @param {number[]} scale @param {number} d @param {number} base */
const keyOf = (scale, d, base) => base + scale[mod(d, scale.length)] + 12 * Math.floor(d / scale.length);

// ======================================================================= 1. so many hits, spread evenly
const spread = (/** @type {number} */ n, /** @type {number} */ k) => range(n).filter(i => k > 0 && (i * k) % n < k);
const gapsOf = (/** @type {number[]} */ at, /** @type {number} */ n) => at.map((q, i) => i + 1 < at.length ? at[i + 1] - q : n - q + at[0]);
const even = {
  start: (/** @type {any} */ x) => Object.assign({ steps: 8, hits: 3, turn: 0, rule: 1, at: null, was: null }, x),
  knobs: (/** @type {State} */ v) => ({ steps: { lo: 5, hi: 16 }, hits: { lo: 1, hi: Math.min(v.steps, 11) }, turn: { lo: 0, hi: v.steps - 1, round: true }, rule: { flip: true } }),
  set(/** @type {State} */ v, /** @type {string} */ k) { if (k !== 'rule') { v.rule = 1; v.at = null; } if (v.hits > v.steps) v.hits = v.steps; if (k === 'steps') v.turn = 0; if (v.rule) v.at = null; },
  at: (/** @type {State} */ v) => /** @type {number[]} */ (v.at || spread(v.steps, v.hits).map(i => mod(i - v.turn, v.steps)).sort((a, b) => a - b)),
  acts: { put(/** @type {State} */ v, /** @type {number} */ i) { const l = even.at(v); if (i < 0 || i >= v.steps) return false; v.at = l.includes(i) ? l.filter(q => q !== i) : l.concat(i).sort((a, b) => a - b); v.rule = 0; v.hits = v.at.length; } },
  score(/** @type {State} */ v) { const at = even.at(v); return { rhythm: { name: v.hits + ' in ' + v.steps, kind: 'even spread', place: 'Mine', region: 'New', who: '', use: '', sure: 'own', source: [], pulses: v.steps, groups: [v.steps], step: 2, tempo: v.tempo || 260,
    lines: { HITS: range(v.steps).map(i => at.includes(i) ? 'x' : '.').join(''), ONE: range(v.steps).map(i => i ? '.' : 'x').join('') }, kit: [{ name: 'HITS', from: S88L10n.t('ui-chance-world-kit-model-woodblock-notice'), level: 104 }, { name: 'ONE', from: S88L10n.t('ui-chance-world-kit-model-frame-drum-notice'), level: 88 }] } }; },
  facts(/** @type {State} */ v) { const at = even.at(v), g = gapsOf(at, v.steps); return { hits: at.length, steps: v.steps, turn: v.turn, by: v.rule ? 'rule' : 'hand', gaps: g.join(' '), sizes: g.slice().sort((a, b) => b - a).join(' '), top: at[0] === 0 ? 1 : 0, spread: at.length > 1 && Math.max(...g) - Math.min(...g) < 2 && even.is(at, v.steps) ? 1 : 0, uneven: at.length > 1 && !even.is(at, v.steps) ? 1 : 0 }; },
  /** as even as can be: some turn of the rule's own @param {number[]} at @param {number} n */
  is: (at, n) => range(n).some(t => { const l = spread(n, at.length).map(i => mod(i - t, n)); return l.every(q => at.includes(q)); }),
};

// ======================================================================= 2. bells that change places
// a change is the pairs that swap, by the place of the first: both [0, 2], the middle [1]
const HUNT = [[0, 2], [1]], DODGE = [2];
const bells = {
  start: (/** @type {any} */ x) => { const v = Object.assign({ rows: [[0, 1, 2, 3]], bell: -1, changes: '' }, x); if (v.changes) { v.rows = [[0, 1, 2, 3]]; for (const c of v.changes) bells.acts[c === 'x' ? 'both' : c === 'm' ? 'middle' : c === 'f' ? 'first' : 'last'](v); } delete v.changes; return v; },
  knobs: () => ({ bell: { of: [-1, 0, 1, 2, 3] } }),
  swap: (/** @type {number[]} */ row, /** @type {number[]} */ pairs) => { const r = row.slice(); for (const p of pairs) [r[p], r[p + 1]] = [r[p + 1], r[p]]; return r; },
  home: (/** @type {State} */ v) => v.rows.length > 1 && v.rows[v.rows.length - 1].join() === v.rows[0].join(),
  go(/** @type {State} */ v, /** @type {number[]} */ pairs) { if (bells.home(v) || v.rows.length > 24) return false; v.rows = v.rows.concat([bells.swap(v.rows[v.rows.length - 1], pairs)]); },
  acts: /** @type {Record<string, (v: State, at?: number, to?: number) => any>} */ ({
    both: v => bells.go(v, [0, 2]), middle: v => bells.go(v, [1]), first: v => bells.go(v, [0]), last: v => bells.go(v, [2]),
    back(v) { if (v.rows.length < 2) return false; v.rows = v.rows.slice(0, -1); },
    clear(v) { v.rows = [[0, 1, 2, 3]]; },
    // (the rule goes on from where the rows are: hunting, and at every eighth change the last pair in place of the middle one)
    rule(v) { let k = 0; do { const i = v.rows.length - 1; if (bells.go(v, i % 8 === 7 ? DODGE : HUNT[i % 2]) === false) return k > 0 ? undefined : false; ++k; } while ((v.rows.length - 1) % 8); },
  }),
  /** the pairs that would make a row rung before @param {State} v */
  spent(v) { const seen = new Set(v.rows.map((/** @type {number[]} */ r) => r.join())), last = v.rows[v.rows.length - 1], first = v.rows[0].join(), out = /** @type {string[]} */ ([]); for (const [k, p] of /** @type {[string, number[]][]} */ ([['both', [0, 2]], ['middle', [1]], ['first', [0]], ['last', [2]]])) { const r = bells.swap(last, p).join(); if (seen.has(r) && r !== first) out.push(k); } return out; },
  score(/** @type {State} */ v) { const keys = [77, 76, 74, 72], rows = bells.home(v) ? v.rows.slice(0, -1) : v.rows;
    return { bpm: 168, len: rows.length * 8, parts: [{ name: 'BELLS', sound: S88L10n.t('ui-chance-tubular-bells-model-notice'), notes: rows.flatMap((/** @type {number[]} */ r, /** @type {number} */ i) => r.map((b, k) => ({ s: i * 8 + k * 2, n: keys[b], l: 2, v: v.bell === b ? LOUD : v.bell >= 0 ? SOFT : PLAIN }))) }] }; },
  facts(/** @type {State} */ v) { const l = bells.home(v) ? v.rows.slice(0, -1) : v.rows, n = new Set(l.map((/** @type {number[]} */ r) => r.join())).size, t = n === l.length ? 1 : 0, home = bells.home(v) ? 1 : 0; return { rows: n, all: l.length, true: t, home, whole: home && t ? l.length : 0, bell: v.bell }; },
};

// ======================================================================= 3. a round
const RUB = [1, 2, 6, 10, 11], TOP = 7;
const none = (/** @type {any} */ q) => q == null || q < 0; // (a place with nothing in it yet)
const round = {
  start: (/** @type {any} */ x) => Object.assign({ line: [0, 2, 3, 1, 4, 2, 0, 1], entry: 0, up: 0, over: 0, slow: 0, was: null }, x),
  knobs: () => ({ entry: { of: [0, 1, 2, 3, 4] }, up: { of: [0, 2, 4, 7] }, over: { flip: true }, slow: { flip: true } }),
  acts: { put(/** @type {State} */ v, /** @type {number} */ i, /** @type {number} */ d) { if (!(i >= 0 && i < v.line.length)) return false; v.was = v.was || v.line; v.line = v.line.map((/** @type {number | null} */ q, /** @type {number} */ k) => k === i ? d < 0 ? null : clamp(d, 0, TOP) : q); }, clear(/** @type {State} */ v) { v.was = v.was || v.line; v.line = v.line.map(() => null); } },
  /** what the second player has at each place, as steps of the scale, or null @param {State} v @returns {(number | null)[]} */
  second(v) { if (!v.entry) return []; const n = v.line.length, all = v.slow ? 2 * n : n; return range(all).map(i => { const q = v.line[mod(v.slow ? Math.floor((i - v.entry) / 2) : i - v.entry, n)]; return none(q) ? null : (v.over ? TOP - q : q) + v.up; }); },
  /** the places where the two rub: a second or a seventh apart, or six semitones @param {State} v */
  rubs(v) { const b = round.second(v), n = v.line.length; return b.map((q, i) => { const a = v.line[i % n]; return !none(q) && !none(a) && RUB.includes(mod(Math.abs(keyOf(MAJOR, a, 0) - keyOf(MAJOR, q, 0)), 12)) ? i : -1; }).filter(i => i >= 0); },
  score(/** @type {State} */ v) { const n = v.line.length, b = round.second(v), all = Math.max(n, b.length), Z = 4;
    const lay = (/** @type {(number | null)[]} */ l, /** @type {number} */ base, /** @type {boolean} */ slow) => { const out = /** @type {Tone[]} */ ([]); for (let i = 0; i < all; ++i) { const q = l[i % n + (l.length > n && i >= n ? n : 0)]; if (none(q)) continue; if (slow && mod(i - v.entry, 2) && i > 0) continue; out.push({ s: i * Z, n: keyOf(MAJOR, q, base), l: slow && !mod(i - v.entry, 2) ? Math.min(2, all - i) * Z : Z, v: PLAIN }); } return out; };
    return { bpm: 108, len: all * Z, parts: [{ name: 'FIRST', sound: 'Clarinet, model', notes: lay(v.line, 60, false) }, { name: 'SECOND', sound: 'Marimba, model', notes: v.entry ? lay(b, 60, !!v.slow) : [] }] }; },
  facts(/** @type {State} */ v) { const l = v.line.filter((/** @type {any} */ q) => !none(q)); return { entry: v.entry, up: v.up, over: v.over, slow: v.slow, notes: l.length, tones: new Set(l).size, rubs: round.rubs(v).length, smooth: v.entry && !round.rubs(v).length ? 1 : 0, changed: v.was ? v.line.filter((/** @type {any} */ q, /** @type {number} */ i) => q !== v.was[i]).length : 0,
    // (a round of your own: every place filled, a second player, and no rub or one)
    good: l.length === v.line.length && v.entry && round.rubs(v).length < 2 ? 1 : 0 }; },
};

// ======================================================================= 4. two players out of step
const phase = {
  start: (/** @type {any} */ x) => Object.assign({ line: [0, 3, 1, 4, 5, 2, 0, 4, 3, 1, 5, 2], shift: 0, tops: 0, parts: [], one: 1, was: null }, x),
  knobs: (/** @type {State} */ v) => ({ shift: { lo: 0, hi: v.line.length - 1, round: true }, tops: { flip: true } }),
  acts: { put(/** @type {State} */ v, /** @type {number} */ i, /** @type {number} */ d) { if (!(i >= 0 && i < v.line.length)) return false; v.was = v.was || v.line; v.line = v.line.map((/** @type {number} */ q, /** @type {number} */ k) => k === i ? clamp(d, 0, 5) : q); },
    add(/** @type {State} */ v) { if (v.parts.length >= 6) return false; v.parts = v.parts.concat(v.shift); v.one = 0; }, drop(/** @type {State} */ v) { if (!v.parts.length) return false; v.parts = v.parts.slice(0, -1); v.one = v.parts.length ? 0 : 1; } },
  // (the place you try is heard by itself, and the piece as soon as something is added to it)
  set(/** @type {State} */ v) { v.one = 1; },
  same: (/** @type {number[]} */ l, /** @type {number} */ k) => l.filter((q, i) => q === l[(i + k) % l.length]).length,
  second: (/** @type {State} */ v, k = v.shift) => v.line.map((/** @type {number} */ _, /** @type {number} */ i) => v.line[(i + k) % v.line.length]),
  score(/** @type {State} */ v) { const n = v.line.length, turns = v.parts.length && !v.one ? v.parts.flatMap((/** @type {number} */ k) => [k, k, k]) : [v.shift], K = (/** @type {number} */ d) => keyOf(FIVE, d, 60);
    const play = (/** @type {(k: number) => number[]} */ f, /** @type {number} */ up, /** @type {number} */ level) => turns.flatMap((/** @type {number} */ k, /** @type {number} */ t) => f(k).map((d, i) => ({ s: t * n + i, n: K(d) + up, l: 1, v: level })));
    return { bpm: 92, len: turns.length * n, parts: [{ name: 'PLAYER ONE', sound: 'Marimba, model', notes: play(() => v.line, 0, v.tops ? SOFT : PLAIN) }, { name: 'PLAYER TWO', sound: 'Marimba, model', notes: play(k => phase.second(v, k), 0, v.tops ? SOFT : PLAIN) },
      { name: 'THE TOP', sound: 'Celesta, model', notes: v.tops ? play(k => phase.second(v, k).map((/** @type {number} */ d, /** @type {number} */ i) => Math.max(d, v.line[i])), 12, PLAIN).filter((/** @type {Tone} */ q, /** @type {number} */ i, /** @type {Tone[]} */ l) => !i || l[i - 1].n !== q.n) : [] }] }; },
  facts(/** @type {State} */ v) { const n = v.line.length, all = range(n).slice(1).map(k => phase.same(v.line, k)); return { shift: v.shift, tops: v.tops, together: phase.same(v.line, v.shift), most: v.shift && phase.same(v.line, v.shift) === Math.max(...all) ? 1 : 0, parts: v.parts.length, kinds: new Set(v.parts).size, changed: v.was ? v.line.filter((/** @type {number} */ q, /** @type {number} */ i) => q !== v.was[i]).length : 0 }; },
};

// ======================================================================= 5. one tune, two lengths
const TUNE = [0, 2, 3, 4, 3, 1, 2], LONG = [3, 1, 2, 4, 2, 2];
const lengths = {
  start: (/** @type {any} */ x) => Object.assign({ line: TUNE.slice(), long: LONG.slice(), notes: 4, beats: 4, tune: 1, guess: 0, was: null }, x),
  knobs: () => ({ notes: { lo: 2, hi: 7 }, beats: { lo: 2, hi: 6 }, tune: { flip: true }, guess: { of: [7, 12, 24] } }),
  acts: { put(/** @type {State} */ v, /** @type {number} */ i, /** @type {number} */ d) { if (!(i >= 0 && i < v.notes)) return false; v.was = v.was || [v.line, v.long]; v.line = v.line.map((/** @type {number} */ q, /** @type {number} */ k) => k === i ? clamp(d, 0, 7) : q); },
    beat(/** @type {State} */ v, /** @type {number} */ i) { if (!(i >= 0 && i < v.beats)) return false; v.was = v.was || [v.line, v.long]; v.long = v.long.map((/** @type {number} */ q, /** @type {number} */ k) => k === i ? q % 4 + 1 : q); } },
  /** every note until both start together again @param {State} v */
  run(v) { const all = lcm(v.notes, v.beats), out = []; let s = 0; for (let i = 0; i < all; ++i) { const l = v.long[i % v.beats]; out.push({ s, l, tune: i % v.notes, beat: i % v.beats, d: v.line[i % v.notes] }); s += l; } return out; },
  score(/** @type {State} */ v) { const l = lengths.run(v), last = l[l.length - 1], len = last.s + last.l, D = [0, 2, 3, 5, 7, 9, 10], once = v.long.slice(0, v.beats).reduce((/** @type {number} */ a, /** @type {number} */ b) => a + b, 0);
    return { bpm: 104, len, parts: [{ name: 'TUNE', sound: 'Oboe, model', notes: l.map(q => ({ s: q.s, n: v.tune ? keyOf(D, q.d, 62) : 62, l: q.l, v: v.tune && !q.tune ? LOUD : PLAIN })) }, { name: 'RHYTHM STARTS', sound: 'Pizzicato, sampled', notes: range(len / once).map(i => ({ s: i * once, n: 50, l: 2, v: PLAIN })) }] }; },
  facts(/** @type {State} */ v) { const ch = v.was ? v.line.filter((/** @type {number} */ q, /** @type {number} */ i) => q !== v.was[0][i]).length + v.long.filter((/** @type {number} */ q, /** @type {number} */ i) => q !== v.was[1][i]).length : 0, all = lcm(v.notes, v.beats); return { notes: v.notes, beats: v.beats, tune: v.tune, meet: all, turns: all / v.beats, guess: v.guess, right: v.guess === all ? 1 : 0, changed: ch }; },
};

// ======================================================================= 6. a row of twelve
const row = {
  start: (/** @type {any} */ x) => Object.assign({ row: [], way: 0, up: 0, two: 0, ask: -1, right: 0, tries: 0, told: -1, seed: 12 }, x),
  knobs: () => ({ way: { of: [0, 1, 2, 3] }, up: { lo: 0, hi: 11, round: true }, two: { flip: true } }),
  acts: { put(/** @type {State} */ v, /** @type {number} */ i) { if (v.row.includes(i) || !(i >= 0 && i < 12)) return false; v.row = v.row.concat(i); }, back(/** @type {State} */ v) { if (!v.row.length) return false; v.row = v.row.slice(0, -1); }, clear(/** @type {State} */ v) { v.row = []; v.way = 0; v.up = 0; },
    guess(/** @type {State} */ v, /** @type {number} */ way) { if (v.ask < 0) return false; ++v.tries; v.told = v.ask; if (way === v.ask) { ++v.right; v.good = 1; } else v.good = 0; row.pose(v); } },
  press: (/** @type {string} */ name, /** @type {number} */ at) => name === 'put' ? [0, 60 + at] : null,
  /** another way to ask for, not the one just asked @param {State} v */
  pose(v) { v.seed = next(v.seed); v.ask = 1 + (Math.max(0, v.ask - 1) + 1 + Math.floor(dice(v.seed)() * 2)) % 3; },
  set(/** @type {State} */ v, /** @type {string} */ k) { if (k === 'way') v.ask = -1; },
  /** the row as it stands, backwards (1), upside down (2) or both (3), started so many keys up @param {number[]} r @param {number} way @param {number} up */
  form: (r, way, up = 0) => { const l = way & 2 ? r.map(q => mod(2 * r[0] - q, 12)) : r.slice(); if (way & 1) l.reverse(); return l.map(q => mod(q + up, 12)); },
  score(/** @type {State} */ v) { const Z = 3, way = v.ask >= 0 ? v.ask : v.way, one = row.form(v.row, way, v.up), two = row.form(v.row, way ^ 2, v.up), lay = (/** @type {number[]} */ l, /** @type {number} */ base) => l.map((q, i) => ({ s: i * Z, n: base + q, l: Z, v: PLAIN }));
    // (asked by ear: the row as it stands, then the hidden way)
    if (v.ask >= 0) return { bpm: 112, len: 80, parts: [{ name: 'ROW', sound: 'Vibraphone, model', notes: lay(v.row, 60).concat(lay(one, 60).map(q => ({ ...q, s: q.s + 40 }))) }, { name: 'UPSIDE DOWN', sound: 'Clarinet, model', notes: [] }] };
    return { bpm: 112, len: 12 * Z + 4, parts: [{ name: 'ROW', sound: 'Vibraphone, model', notes: lay(one, 60) }, { name: 'UPSIDE DOWN', sound: 'Clarinet, model', notes: v.two ? lay(two, 48) : [] }] }; },
  facts: (/** @type {State} */ v) => ({ placed: v.row.length, whole: v.row.length === 12 ? 1 : 0, way: v.way, up: v.up, two: v.two, right: v.right, tries: v.tries }),
};

// ======================================================================= 7. a waltz by dice
// six bars for each of eight places, a key for each quarter of the bar (or two: a.b), all of them inside the place's chord
const WALTZ = [ // C, C, G7, G7, C, F, G7, C
  ['g4 c5 e5', 'e5 d5.c5 g4', 'c5.d5 e5 g5', 'g5 e5 c5', 'e4.g4 c5 g4', 'c5 g4.e4 g4'], ['e5 c5 g4', 'c5.b4 c5 e5', 'g4.a4 g4 e4', 'e5.f5 e5 c5', 'c5 - e5', 'g5.e5 c5.g4 e4'],
  ['d5 b4 g4', 'f5.e5 d5 b4', 'g4.b4 d5 f5', 'b4 d5 g5', 'd5 - f5.d5', 'g5 f5.d5 b4'], ['b4.c5 d5 g4', 'g5 d5 b4', 'f5 d5.b4 g4', 'd5.e5 f5 d5', 'g4 b4 d5', 'b4 a4.b4 d5'],
  ['e5 g5 e5', 'c5.e5 g5 e5', 'g5 - e5.c5', 'e5.d5 c5 e5', 'c5 e5 g5', 'g4.c5 e5 c5'], ['a4 c5 f5', 'f5.e5 f5 a5', 'a5 f5 c5', 'c5.a4 c5 f5', 'f5 - a5.f5', 'a4.b4 c5 a4'],
  ['g5 f5 d5', 'd5.f5 e5.d5 b4', 'b4 d5 f5', 'f5.d5 b4 g4', 'g4 b4.d5 f5', 'd5 b4.c5 d5'], ['c5 - -', 'e5 c5 -', 'c5.g4 c5 -', 'g5.e5 c5 -', 'c5 e4 -', 'e5.d5 c5 -']];
const CHORDS = [['c3', 'e3', 'g3'], ['c3', 'e3', 'g3'], ['g2', 'd3', 'f3'], ['g2', 'd3', 'f3'], ['c3', 'e3', 'g3'], ['f2', 'c3', 'a3'], ['g2', 'd3', 'f3'], ['c3', 'e3', 'g3']];
const LETTER = /** @type {Record<string, number>} */ ({ c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }), key = (/** @type {string} */ w) => LETTER[w[0]] + 12 * (+w[1] + 1);
const waltz = {
  WALTZ,
  start: (/** @type {any} */ x) => { const v = Object.assign({ seed: 88, bars: null, held: [], guess: 0, own: 0 }, x); v.bars = v.bars || waltz.roll(v.seed); return v; },
  knobs: () => ({ seed: { lo: 1, hi: 9999 }, guess: { of: [48, 1296, 1679616] } }),
  /** a bar for each place, 0 to 5, for this number @param {number} seed */
  roll: seed => { const r = dice(seed); return range(8).map(() => Math.floor(r() * 6)); },
  // (a throw is the number's, but for the bars held: a held bar makes the waltz yours and not the number's alone)
  set(/** @type {State} */ v, /** @type {string} */ k) { if (k === 'seed') { const l = waltz.roll(v.seed); v.bars = v.bars.map((/** @type {number} */ b, /** @type {number} */ i) => v.held.includes(i) ? b : l[i]); } },
  acts: { throw(/** @type {State} */ v) { if (v.held.length > 7) return false; v.seed = next(v.seed); waltz.set(v, 'seed'); }, hold(/** @type {State} */ v, /** @type {number} */ i) { v.held = v.held.includes(i) ? v.held.filter((/** @type {number} */ q) => q !== i) : v.held.concat(i).sort(); },
    pick(/** @type {State} */ v, /** @type {number} */ i, /** @type {number} */ d) { if (!WALTZ[i] || !WALTZ[i][d]) return false; v.bars = v.bars.map((/** @type {number} */ b, /** @type {number} */ k) => k === i ? d : b); } },
  /** a bar's tune @param {number} i @param {number} d */
  bar: (i, d) => { const out = /** @type {Tone[]} */ ([]); WALTZ[i][d].split(' ').forEach((w, q) => { if (w === '-') { const l = out[out.length - 1]; if (l) l.l += 4; return; } const p = w.split('.'); p.forEach((x, k) => out.push({ s: q * 4 + k * 4 / p.length, n: key(x), l: 4 / p.length, v: PLAIN })); }); return out; },
  score: (/** @type {State} */ v) => ({ bpm: 138, len: 96, parts: [{ name: 'RIGHT HAND', sound: 'Harpsichord, model', notes: v.bars.flatMap((/** @type {number} */ d, /** @type {number} */ i) => waltz.bar(i, d).map(q => ({ ...q, s: q.s + i * 12 }))) },
    { name: 'LEFT HAND', playsInto: 0, sound: 'Harpsichord, model', notes: CHORDS.flatMap((c, i) => [{ s: i * 12, n: key(c[0]), l: 4, v: PLAIN }, ...(i === 7 ? [] : [4, 8].flatMap(s => c.slice(1).map(w => ({ s: i * 12 + s, n: key(w), l: 4, v: SOFT }))))]) }] }),
  facts: (/** @type {State} */ v) => ({ seed: v.seed, held: v.held.length, guess: v.guess, right: v.guess === 1679616 ? 1 : 0 }),
};

// ======================================================================= 8. a walk
const REACH = 14, HOME = 7, LONGWALK = 16;
const walk = {
  start: (/** @type {any} */ x) => Object.assign({ seed: 88, way: 0, stride: 1, pull: 0, two: 0, bent: {} }, x),
  knobs: () => ({ seed: { lo: 1, hi: 9999 }, way: { of: [0, 1] }, stride: { lo: 1, hi: 6 }, pull: { of: [0, 1, 2, 3] }, two: { flip: true } }),
  set(/** @type {State} */ v, /** @type {string} */ k) { if (k !== 'two') v.bent = {}; },
  acts: { throw(/** @type {State} */ v) { v.seed = next(v.seed); v.bent = {}; }, put(/** @type {State} */ v, /** @type {number} */ i, /** @type {number} */ d) { if (!(i >= 0 && i < LONGWALK)) return false; v.bent = { ...v.bent, [i]: clamp(d, 0, REACH) }; if (walk.line({ ...v, bent: {} })[i] === v.bent[i]) delete v.bent[i]; } },
  /** the places it goes, 0 to REACH, HOME in the middle @param {State} v @param {number} [who] */
  line(v, who = 0) { const r = dice(v.seed + who * 5003), out = /** @type {number[]} */ ([]); let at = HOME; for (let i = 0; i < LONGWALK; ++i) { const a = r(), b = r();
      if (!v.way) at = Math.floor(a * (REACH + 1)); else if (i) { const far = 1 + Math.floor(b * v.stride), lean = 0.5 - (at - HOME) / REACH * v.pull * 0.62; at += (a < lean ? 1 : -1) * far; if (at < 0) at = -at; if (at > REACH) at = 2 * REACH - at; }
      out.push(!who && v.bent[i] != null ? v.bent[i] : at); } return out; },
  score: (/** @type {State} */ v) => ({ bpm: 96, len: 64, parts: [{ name: 'WALK', sound: 'Kalimba, model', notes: walk.line(v).map((d, i) => ({ s: i * 4, n: keyOf(FIVE, d - HOME, 72), l: 4, v: i % 4 ? PLAIN : LOUD })) },
    { name: 'SECOND WALK', sound: 'Cello, model', notes: v.two ? walk.line(v, 1).filter((_, i) => i % 2 === 0).map((d, i) => ({ s: i * 8, n: keyOf(FIVE, d - HOME, 48), l: 8, v: SOFT })) : [] }] }),
  facts(/** @type {State} */ v) { const l = walk.line(v), j = l.slice(1).map((q, i) => Math.abs(q - l[i])); return { seed: v.seed, way: v.way, stride: v.stride, pull: v.pull, two: v.two, leap: Math.max(...j), home: l[LONGWALK - 1] === HOME ? 1 : 0, bent: Object.keys(v.bent).length }; },
};

// ======================================================================= 9. a game with cards
// four players, each with four bars to choose from: a letter a sixteenth, the steps of a scale, `-` held on, `.` nothing
const BAND = [{ name: 'BASS', sound: S88L10n.t('ui-chance-upright-bass-model-notice'), base: 36, bars: ['0--.0-..3-.4-...', '0...4...3...2...', '0-0-..0-4-4-..3-', '0-------..3-4-2-'] }, { name: 'MARIMBA', sound: 'Marimba, model', base: 60, bars: ['0.2.4.2.0.2.4.5.', '4..4..2.4..4..2.', '024.024.024.0424', '5...4...2...4...'] },
  { name: 'CLARINET', sound: 'Clarinet, model', base: 60, bars: ['....4---5-4-2---', '7-----5-4-------', '2-..4-..5-..4-..', '4-54-24-2-------'] }, { name: 'STRINGS', sound: 'Pizzicato, sampled', base: 60, bars: ['..7...7...7...7.', '7.5.4...7.5.4...', '..0...2...4...5.', '4444....5555....'] }];
const CARDS = ['swap', 'change', 'keep', 'recall', 'solo', 'follow', 'stop'];
const PENTA = [0, 2, 4, 7, 9];
const cards = {
  CARDS, BAND,
  start: (/** @type {any} */ x) => Object.assign({ seed: 88, on: [1, 0, 0, 0], bar: [0, 0, 0, 0], solo: -1, lead: -1, chosen: 0, kept: null, used: [], log: [], over: 0, came: 0 }, x),
  knobs: () => ({ chosen: { of: [0, 1, 2, 3] } }),
  /** a card shown: it is written down, and what it does @param {State} v @param {string} name @param {() => any} go */
  show(v, name, go) { if (v.over && name !== 'start') return false; if (go() === false) return false; v.used = v.used.concat(name); v.log = v.log.concat([{ on: v.on.slice(), bar: v.bar.slice(), solo: v.solo, lead: v.lead }]).slice(-16); },
  acts: /** @type {Record<string, (v: State, at?: number, to?: number) => any>} */ ({
    in: (v, i = 0) => cards.show(v, 'in', () => { if (!BAND[i]) return false; v.on = v.on.map((/** @type {number} */ q, /** @type {number} */ k) => k === i ? 1 - q : q); }),
    swap: v => cards.show(v, 'swap', () => { v.on = v.on.map((/** @type {number} */ q) => 1 - q); v.solo = -1; }),
    change: v => cards.show(v, 'change', () => { v.seed = next(v.seed); const r = dice(v.seed); v.bar = v.bar.map((/** @type {number} */ q, /** @type {number} */ k) => { const by = 1 + Math.floor(r() * 3); return v.on[k] ? (q + by) % 4 : q; }); v.lead = -1; }),
    keep: v => cards.show(v, 'keep', () => { v.kept = { on: v.on.slice(), bar: v.bar.slice(), solo: v.solo, lead: v.lead }; }),
    recall: v => cards.show(v, 'recall', () => { const k = v.kept; if (!k) return false; const was = JSON.stringify([v.on, v.bar, v.solo, v.lead]); Object.assign(v, { on: k.on.slice(), bar: k.bar.slice(), solo: k.solo, lead: k.lead }); if (JSON.stringify([v.on, v.bar, v.solo, v.lead]) !== was) ++v.came; }),
    solo: v => cards.show(v, 'solo', () => { v.solo = v.solo === v.chosen ? -1 : v.chosen; if (v.solo >= 0) v.on = v.on.map((/** @type {number} */ q, /** @type {number} */ k) => k === v.solo ? 1 : q); }),
    follow: v => cards.show(v, 'follow', () => { v.lead = v.lead === v.chosen ? -1 : v.chosen; if (v.lead >= 0) v.on = [1, 1, 1, 1]; }),
    stop: v => cards.show(v, 'stop', () => { if (!v.on.some(Boolean)) return false; v.over = 1; v.on = [0, 0, 0, 0]; }),
    start(v) { Object.assign(v, { over: 0, used: [], log: [], on: [1, 0, 0, 0], solo: -1, lead: -1 }); },
  }),
  /** one bar of a player's, as notes @param {string} text @param {number} base @param {number} level */
  play: (text, base, level) => { const out = /** @type {Tone[]} */ ([]); [...text].forEach((c, s) => { if (c === '.') return; if (c === '-') { const l = out[out.length - 1]; if (l) ++l.l; return; } out.push({ s, n: keyOf(PENTA, +c, base), l: 1, v: level }); }); return out; },
  /** what the four play in this state, for one bar @param {{ on: number[], bar: number[], solo: number, lead: number }} q @param {number} k */
  bar: (q, k) => q.on[k] ? cards.play(q.lead >= 0 ? BAND[q.lead].bars[q.bar[q.lead]] : BAND[k].bars[q.bar[k]], BAND[k].base, q.solo === k ? LOUD : q.solo >= 0 ? SOFT : PLAIN) : [],
  // (a game that is over is a piece: each state it went through, one bar, from the first card to the last)
  score(/** @type {State} */ v) { const l = v.over && v.log.length ? v.log.slice(0, -1).slice(-16) : [v], end = v.over ? 1 : 0, len = 16 * Math.max(1, Math.min(16, l.length + end));
    return { bpm: 104, len, parts: BAND.map((b, k) => ({ name: b.name, sound: b.sound, notes: l.flatMap((/** @type {any} */ q, /** @type {number} */ i) => cards.bar(q, k).map(n => ({ ...n, s: n.s + i * 16 }))).concat(end && l.length < 16 ? [{ s: l.length * 16, n: BAND[k].base + (k === 3 ? 12 : k === 2 ? 4 : k === 1 ? 7 : 0), l: 8, v: LOUD }] : []) })) }; },
  facts: (/** @type {State} */ v) => ({ playing: v.on.filter(Boolean).length, shown: v.used.length, kinds: new Set(v.used).size, last: v.used[v.used.length - 1] || '', solo: v.solo >= 0 ? 1 : 0, lead: v.lead >= 0 ? 1 : 0, kept: v.kept ? 1 : 0, came: v.came, over: v.over, game: v.over && v.used.length > 7 && new Set(v.used).size > 4 ? 1 : 0, seed: v.seed }),
};

// ======================================================================= 10. a machine that listens
const listener = {
  start: (/** @type {any} */ x) => Object.assign({ seed: 88, heard: [0, 1, 2, 4, 2, 1, 0, 2], taught: 0, memory: 1, wild: 0 }, x),
  knobs: () => ({ seed: { lo: 1, hi: 9999 }, memory: { of: [1, 2] }, wild: { of: [0, 1, 2, 3] } }),
  acts: { teach(/** @type {State} */ v, /** @type {number} */ d) { if (!(d >= 0 && d < 6)) return false; v.heard = v.heard.concat(d).slice(-48); ++v.taught; }, forget(/** @type {State} */ v) { v.heard = []; v.taught = 0; }, throw(/** @type {State} */ v) { v.seed = next(v.seed); } },
  press: (/** @type {string} */ name, /** @type {number} */ at) => name === 'teach' ? [1, keyOf(FIVE, at, 60)] : null,
  /** what was heard to follow what: { "2": [0, 0, 1..] } the times each note came after it (or after the last two) @param {number[]} l @param {number} k */
  table: (l, k) => { const t = /** @type {Record<string, number[]>} */ ({}); for (let i = k; i < l.length; ++i) { const q = l.slice(i - k, i).join(); (t[q] = t[q] || range(6).map(() => 0))[l[i]]++; } return t; },
  /** what the machine plays, 32 notes: each looked up by the ones before it. Nothing known: the first note heard again @param {State} v */
  line(v) { const l = v.heard, r = dice(v.seed), one = listener.table(l, 1), two = listener.table(l, 2), out = /** @type {number[]} */ ([]); if (!l.length) return out; out.push(l[0]);
    while (out.length < 32) { const a = r(), b = r(), n = out.length; if (b < v.wild * 0.2) { out.push(Math.floor(a * 6)); continue; } const c = (v.memory > 1 && n > 1 && two[out.slice(-2).join()]) || one[String(out[n - 1])]; if (!c) { out.push(l[0]); continue; } let q = a * c.reduce((x, y) => x + y, 0), k = 0; while (k < 5 && (q -= c[k]) >= 0) ++k; out.push(k); } return out; },
  score: (/** @type {State} */ v) => ({ bpm: 104, len: 64, parts: [{ name: 'MACHINE', sound: 'Vibraphone, model', notes: listener.line(v).map((d, i) => ({ s: i * 2, n: keyOf(FIVE, d, 60), l: 2, v: i % 4 ? PLAIN : LOUD })) }, { name: 'YOU', sound: 'Marimba, model', notes: [] }] }),
  facts(/** @type {State} */ v) { const t = listener.table(v.heard, 1), out = Object.values(t).map(l => l.filter(Boolean).length), most = Math.max(0, ...Object.values(t).flat()); return { seed: v.seed, heard: v.heard.length, taught: v.taught, memory: v.memory, wild: v.wild, most, arrows: out.reduce((a, b) => a + b, 0), forks: out.filter(k => k > 1).length, sure: v.taught > 5 && out.length > 1 && out.every(k => k === 1) ? 1 : 0, big: t['0'] ? t['0'][3] : 0 }; },
};

const KEYS = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
/** notes as an example's text: a word is what starts there, as long as it sounds or until the next @param {Tone[]} notes @param {number} len */
const text = (notes, len) => {
  const at = new Map(); for (const q of notes) { if (!at.has(q.s)) at.set(q.s, []); at.get(q.s).push(q); }
  const out = /** @type {string[]} */ ([]), starts = [...at.keys()].sort((a, b) => a - b); let s = 0;
  starts.forEach((q, i) => { if (q > s) out.push('-@' + (q - s)); const l = /** @type {Tone[]} */ (at.get(q)), end = Math.min(len, starts[i + 1] ?? len, q + Math.max(...l.map(x => x.l))), w = [...new Set(l.map(x => KEYS[mod(x.n, 12)] + (Math.floor(x.n / 12) - 1)))], v = l[0].v; out.push((w.length > 1 ? '[' + w.join(',') + ']' : w[0]) + '@' + (end - q) + (v >= LOUD ? '!' : v <= SOFT ? '?' : '')); s = end; });
  if (s < len) out.push('-@' + (len - s)); return out.join(' ');
};
const machines = /** @type {Record<string, any>} */ ({ even, bells, round, phase, lengths, row, waltz, walk, cards, listener });
root.S88Chance = {
  machines, dice, next, spread, lcm, gaps: gapsOf, keyOf, FIVE, MAJOR, text,
  /** one of V's names set: held to what it may be, and what follows from it done @param {string} kind @param {State} v @param {string} name @param {number} value */
  set(kind, v, name, value) { const m = machines[kind], k = m.knobs(v)[name]; if (!k) return false; let q = Math.round(+value) || 0; if (k.of) { if (!k.of.includes(q)) return false; } else if (k.flip) q = q ? 1 : 0; else q = k.round ? k.lo + mod(q - k.lo, k.hi - k.lo + 1) : clamp(q, k.lo, k.hi); v[name] = q; if (m.set) m.set(v, name); return true; },
  /** what the machine has made, as a thing of the shelf's form: to put in a song @param {string} kind @param {State} v @param {string} name */
  thing(kind, v, name) { const q = machines[kind].score(v.parts ? { ...v, one: 0 } : v); if (q.rhythm) return { ...q.rhythm, ...(name ? { name } : {}) };
    // (an example is whole bars, sixteen at most: gone round until it comes out even, or else a little silence at the end)
    const even16 = lcm(q.len, 16), len = even16 <= 256 ? even16 : Math.ceil(q.len / 16) * 16, times = even16 <= 256 ? len / q.len : 1, all = (/** @type {Tone[]} */ l) => range(times).flatMap(i => l.map(n => ({ ...n, s: n.s + i * q.len })));
    return { name, kind: 'made by a rule', place: 'Mine', region: 'New', who: '', use: '', sure: 'own', source: [], bpm: q.bpm, marks: [], parts: q.parts.filter((/** @type {any} */ p) => p.notes.length).map((/** @type {any} */ p) => ({ name: p.name, sound: p.sound, ...(p.playsInto != null ? { playsInto: p.playsInto } : {}), text: text(all(p.notes), len) })) }; },
};
})(typeof window !== 'undefined' ? window : globalThis);
