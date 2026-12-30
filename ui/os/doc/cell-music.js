// What a clip is: the music under it. (How it is written into the parts of a song is cells.js.)
//
// MUSIC is a pattern without its name that goes round for ever, before and after: its notes and SUBs, lanes, mangles and
// pads' lengths. `hand` has the steps that were changed by hand on one time round only: { at: a step of the music, notes: all
// that start there instead, lanes: the values that its lanes have there instead }.
//
// heard() gives the notes of a stretch of it as the engine plays them (Mangles.cpp buildBar): which variant, which notes the
// conditions leave, which come up by chance or are chosen by others. The dice go by the seed, by the place of the pattern and by
// the step of the song. So a clip carries `die`: [seed, track, pattern, the step of the song that step 0 of its music was on].
// It plays on what it played, however its notes are written.
//
// read() is the way back: what a hand has made of the notes that were written for a clip, put into its music. A note that was
// changed each time it is heard is changed in the music. One changed on some of the times is changed there, and in `hand`.
// Nothing that the clip does not show is lost by it: other variants, conditions, chances, muted pads. Defines window.S88CellMusic.
(function (root) {
'use strict';
const O = root.S88Ops || require('./ops.js'), E = root.S88Edits || require('./edits.js');
const TYPES = root.S88SubTypes || require('./sub-types.js');
/** @type {((a: number, b: number, c: number, d: number) => number) | null} */ let hash = null;
/** (the first throw brings the file it is in: most music throws no dice) @param {number} a @param {number} b @param {number} c @param {number} d @returns {number} */
const hash32 = (a, b, c, d) => (hash ||= /** @type {any} */ (root.S88Automata || require('../music/automata.js')).hash32)(a, b, c, d);
/** @typedef {{ at: number, notes?: any[], lanes?: Record<string, number> }} Hand */
/** @typedef {{ len: number, notes: any[], subs?: any[], lanes?: any[], mangles?: any[], padSteps?: number[], hand?: Hand[] }} Music */
/** @typedef {number[]} Die */
/** @typedef {{ plays?: number, die?: Die }} When plays: how often the music had gone round before its step 0 (a LIFE SUB goes on from there) */
/** @typedef {{ x: number, q: any, u: number, n: number, id: number, quiet: boolean }} Heard a note where it starts: q, on step x; of which SUB (u, -1 none), on which time round (n).
 * id: which of the written notes it is, -1 none. quiet: it does not come up */
const mod = (/** @type {number} */ a, /** @type {number} */ n) => ((a % n) + n) % n;
const drums = (/** @type {Song} */ s, /** @type {number} */ t) => s.tracks[t].mode === 3;
const spbOf = (/** @type {any} */ tr) => Math.round(16 / (root.S88._internal.DIV_STEPS[tr.div ?? 1] || 1));

// ======================================================================= notes, side by side
/** what a note has where it does not say */
const USUAL = /** @type {Record<string, any>} */ ({ p: 100, c: 0, r: 1, o: 0, g: 0, a: 0, f: 0, j: 0, fi: 0, l: 1 });
/** (where it is, and what only the others of its SUB know it by, is not what it sounds like) */
const OWN = new Set(['s', 'id', 'lines', 'group', 'place']);
const field = (/** @type {any} */ q, /** @type {string} */ k) => q[k] ?? USUAL[k];
/** the fields two notes differ in @param {any} a @param {any} b @returns {string[]} */
function apart(a, b) {
  if (a === b) return [];
  const out = [];
  for (const k in a) if (!OWN.has(k) && field(a, k) !== field(b, k) && !O.equal(field(a, k), field(b, k))) out.push(k);
  for (const k in b) if (!OWN.has(k) && a[k] === undefined && field(b, k) !== USUAL[k]) out.push(k);
  return out;
}
const bare = (/** @type {any} */ n) => { const { s, id, lines, group, place, ...rest } = n; return rest; };
/** two lists hold the same notes, in any order @param {any[]} a @param {any[]} b */
function together(a, b) {
  if (a.length !== b.length) return false;
  const left = b.slice();
  return a.every(q => { const i = left.findIndex(z => !apart(q, z).length); if (i >= 0) left.splice(i, 1); return i >= 0; });
}
/** by the step they start on @template {{ x: number }} T @param {T[]} l @returns {Map<number, T[]>} */
const byStep = l => { const m = new Map(); for (const h of l) { const on = m.get(h.x); if (on) on.push(h); else m.set(h.x, [h]); } return m; };
/** where a note that starts at x ends @param {any} q @param {number} x @param {number | undefined} stop */
const cut = (q, x, stop) => stop != null && x + (q.l ?? 1) > stop ? { ...q, l: Math.max(0.01, stop - x) } : q;

// ======================================================================= the dice, and the notes that choose each other
const dice = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c, /** @type {number} */ d) => Math.fround((hash32(a, b, c, d) >>> 8) / 16777216);
const linked = (/** @type {any} */ q) => q.id > 0 || q.group > 0 || q.lines?.length > 0;
/** which notes play is thrown for @param {Music} src */
const chancy = src => src.notes.some(q => q.p < 100) || (src.subs || []).some(u => TYPES.of(u).id === 'LINKS' && (src.notes.some(linked) || u.vars.some((/** @type {any} */ v) => v.notes.some(linked))) || u.vars.some((/** @type {any} */ v) => v.notes.some((/** @type {any} */ q) => q.p < 100)));
/** its notes choose each other, and count the times round for it */
const choosy = (/** @type {Music} */ src) => (src.subs || []).some(u => TYPES.of(u).id === 'LINKS') && chancy(src);
const lives = (/** @type {Music} */ src) => (src.subs || []).some(u => TYPES.of(u).own);

/** the notes of a variant that choose each other, in the order they are decided in (Model.cpp rulesFor), or null
 * @param {{ q: any, id: number }[]} all @param {any[]} groups */
function rules(all, groups) {
  const l = all.filter(z => linked(z.q)), n = l.length, at = (/** @type {number} */ i) => l[i].q.s + (l[i].q.o || 0) / 100;
  if (!n) return null;
  /** @type {{ from: number, rests: boolean, stops: boolean, before: boolean }[][]} */ const lines = l.map((z, i) => {
    /** @type {any[]} */ const out = [];
    for (const y of z.q.lines || []) if (y.from > 0) l.forEach((o, k) => { if (o.q.id === y.from) out.push({ from: k, rests: y.when === 'RESTS', stops: y.then === 'STOP', before: k === i || at(k) > at(i) + 1e-6 }); });
    return out;
  });
  // (by time, each after the ones its lines come from. Round a circle the first goes first, and reads the time before)
  const waits = lines.map(y => y.filter(o => !o.before).length), /** @type {number[]} */ order = [], place = Array(n).fill(-1);
  while (order.length < n) {
    let best = -1;
    for (const free of [true, false]) if (best < 0) for (let i = 0; i < n; ++i) if (place[i] < 0 && (!free || !waits[i]) && (best < 0 || at(i) < at(best) - 1e-6)) best = i;
    if (waits[best]) for (const y of lines[best]) if (place[y.from] < 0) y.before = true;
    place[best] = order.push(best) - 1;
    for (let i = 0; i < n; ++i) if (place[i] < 0) for (const y of lines[i]) if (y.from === best && !y.before) --waits[i];
  }
  const notes = order.map(i => ({ q: l[i].q, id: l[i].id, lines: lines[i].map(y => ({ ...y, from: place[y.from] })) }));
  const sets = Array.from({ length: 8 }, (_, g) => ({ how: groups?.[g]?.how || 'RANDOM', n: groups?.[g]?.n || 1,
    notes: notes.flatMap((z, i) => (z.q.group === g + 1 ? [i] : [])).sort((a, b) => (notes[a].q.place || 0) - (notes[b].q.place || 0) || a - b) }));
  return { notes, sets: sets.map((G, g) => ({ ...G, g })).filter(G => G.notes.length), back: lines.some(y => y.some(o => o.before)) };
}
/** which of them play on one time round (Mangles.cpp rulePass). start: the step of the song it begins on. visit: the times their variant
 * played before. before: what they did the last of those @returns {boolean[]} */
function choose(/** @type {NonNullable<ReturnType<typeof rules>>} */ R, /** @type {number} */ seed, /** @type {number} */ who, /** @type {number} */ n, /** @type {number} */ start, /** @type {number} */ visit, /** @type {boolean[]} */ before) {
  const p = (/** @type {number} */ i) => R.notes[i].q.p ?? 100, picked = new Set(), /** @type {boolean[]} */ now = [];
  for (const { how, n: most, notes, g } of R.sets) for (let k = 0, size = notes.length, many = Math.min(most, size); k < many; ++k) {
    if (how === 'RANDOM') { // (each by its chance as a weight, none twice)
      const left = notes.filter(i => !picked.has(i)), all = left.reduce((a, i) => a + p(i), 0);
      if (all <= 0) break;
      let x = Math.fround(dice(seed, who + g + 1, start, 0x5B00 + k) * all), last = -1;
      for (const i of left) if (p(i) > 0) { last = i; x = Math.fround(x - p(i)); if (x < 0) break; }
      picked.add(last);
      continue;
    }
    const turn = visit * many + k, o = notes.map((_, i) => i);
    if (how === 'SHUFFLE') for (let q = size - 1; q > 0; --q) { const j = hash32(seed, who + g + 1, Math.floor(turn / size), 0x5C00 + q) % (q + 1); [o[q], o[j]] = [o[j], o[q]]; }
    picked.add(notes[o[mod(turn, size)]]);
  }
  R.notes.forEach(({ q, lines }, i) => {
    const does = lines.filter(y => !!(y.before ? before : now)[y.from] !== y.rests);
    now[i] = !(q.c >= 1 && q.c <= 3 && mod(n, q.c + 1)) && !does.some(y => y.stops)
      && (does.length > 0 || (q.group > 0 ? picked.has(i) : p(i) >= 100 || Math.fround(dice(seed, who, start, 0x5D000 + i) * 100) < p(i)));
  });
  return now;
}
/** how many times before this one variant v played @param {any} u @param {number} v @param {number} n */
function visits(u, v, n) {
  if (u.vars.length < 2) return n;
  const reps = u.vars.map((/** @type {any} */ x) => x.rep || 1), all = reps.reduce((/** @type {number} */ a, /** @type {number} */ b) => a + b, 0), first = reps.slice(0, v).reduce((/** @type {number} */ a, /** @type {number} */ b) => a + b, 0);
  return Math.floor(n / all) * reps[v] + Math.min(reps[v], Math.max(0, mod(n, all) - first));
}

// ======================================================================= what is heard
const VARIANT = 1 << 16; // (the id of a variant's note: which SUB and variant above this, its place there below)
/** the notes of some music that start on its steps a to b. Without a die those that play by chance are all there, their chance with them
 * @param {Song} s @param {number} t @param {Music} src @param {number} a @param {number} b @param {When} [when] @returns {Heard[]} */
function heard(s, t, src, a, b, when) {
  return reader(s,t,src,when)(a,b);
}
// A score can ask for many different bars of the same section. Prepare
// its rectangles and rule graph once, then visit only the requested passes.
/** @param {Song} s @param {number} t @param {Music} src @param {When} [when] */
function reader(s, t, src, { plays = 0, die } = {}) {
  const { len } = src, subs = src.subs || [], own = drums(s, t) && src.padSteps || [], drum = drums(s, t), spb = spbOf(s.tracks[t]);
  const hand = new Map((src.hand || []).filter(h => h.notes).map(h => [h.at, h.notes]));
  /** @typedef {{ q: any, id: number, u: number }} One */
  /** @type {One[]} */ const mine = [];
  src.notes.forEach((q, i) => { if (q.s < (own[q.n] || len)) mine.push({ q, id: i, u: subs.findIndex(u => E.subInside(u, q)) }); });
  /** @type {One[][][]} */ const vars = subs.map((u, k) => u.vars.map((/** @type {any} */ v, /** @type {number} */ i) => (i === (u.sel || 0) ? mine.filter(z => z.u === k)
    : v.notes.map((/** @type {any} */ q, /** @type {number} */ j) => ({ q: { ...q, s: q.s + u.s, n: q.n + u.lo }, id: VARIANT * (1 + k * 16 + i) + j, u: k })).filter((/** @type {One} */ z) => E.subInside(u, z.q)))));
  const chosen = die ? subs.map((u, k) => (TYPES.of(u).id === 'LINKS' ? u.vars.map((/** @type {any} */ v, /** @type {number} */ i) => rules(vars[k][i], v.groups)) : null)) : [];
  return (/** @type {number} */ a, /** @type {number} */ b) => {
    /** @type {Heard[]} */ const out = [];
    for (let n = Math.floor(a / len); n * len < b; ++n) {
      const now = subs.map(u => E.variantAt(u, n)), other = subs.map((u, k) => now[k] !== (u.sel || 0));
      /** @type {Map<number, boolean>} */ const ruled = new Map();
      if (die) subs.forEach((u, k) => {
        const v = now[k], R = chosen[k]?.[v];
        if (!R) return;
        const who = die[1] * 977 + die[2] * 131072 + (k * 16 + v) * 64, pass = (/** @type {number} */ q, /** @type {boolean[]} */ was) => choose(R, die[0], who, q, die[3] + q * len, visits(u, v, q), was);
        /** @type {boolean[]} */ let was = [];
        if (R.back) { // (the last 16 times it played, from silence)
          /** @type {number[]} */ const l = [];
          for (let q = n - 1; l.length < 16 && q >= (n < 0 ? n - 256 : 0); --q) if (E.variantAt(u, q) === v) l.unshift(q);
          for (const q of l) was = pass(q, was);
        }
        pass(n, was).forEach((on, i) => ruled.set(R.notes[i].id, on));
      });
      let ni = mine.length; // (the dice go by a note's place in the list: the pattern's own first, then those of the variants)
      const add = (/** @type {One} */ z, /** @type {number} */ i) => {
        const { q, id, u } = z, each = own[q.n] || len, sometimes = q.c >= 1 && q.c <= 3; // (a pad with a length of its own goes round by itself)
        if (q.s >= each) return;
        for (let x = n * len + mod(q.s - n * len, each); x < (n + 1) * len; x += each) {
          if (x < a || x >= b || hand.has(x)) continue;
          if (sometimes && !ruled.has(id) && mod(Math.floor(x / each), q.c + 1)) continue; // (every second, third or fourth time round)
          const at = die ? die[3] + x : 0, luck = die && !ruled.has(id) && q.p < 100;
          const quiet = ruled.has(id) ? !ruled.get(id) : !!luck && Math.fround(dice(die[0], die[1] * 977 + die[2], Math.floor(at / spb) * 64 + mod(at, spb), i) * 100) >= q.p;
          out.push({ x, q: sometimes || die && q.p < 100 ? { ...q, c: sometimes ? 0 : q.c, ...die ? { p: 100 } : {} } : q, u, n, id, quiet });
        }
      };
      mine.forEach((z, i) => { if (z.u < 0 || !other[z.u]) add(z, i); });
      subs.forEach((u, k) => { if (other[k]) for (const z of vars[k][now[k]]) add(z, ni++); });
      subs.forEach((u, k) => { if (TYPES.of(u).own) for (const q of TYPES.of(u).notes(s, drum, u, plays + n, s.tracks[t])) add({ q, id: -1, u: k }, 0); });
    }
    for (const [x, l] of hand) if (l && x >= a && x < b) for (const q of l) out.push({ x, q, u: -1, n: Math.floor(x / len), id: -1, quiet: false });
    return out;
  };
}
/** a note sounds across this step of the music @param {Song} s @param {number} t @param {Music} src @param {When} when @param {number} x */
function across(s, t, src, when, x) {
  const all = src.notes.concat(...(src.subs || []).flatMap(u => u.vars.map((/** @type {any} */ v) => v.notes)), ...(src.hand || []).map(h => h.notes || []));
  return heard(s, t, src, x - Math.ceil(all.reduce((n, q) => Math.max(n, q.l ?? 1), src.len)), x, when).some(h => !h.quiet && h.x + (h.q.l ?? 1) > x + 1e-9);
}
/** the pads that some music can play, a bit each @param {Song} s @param {number} t @param {Music} src */
function padsOf(s, t, src) {
  const bit = (/** @type {number} */ n) => 1 << root.S88.padOf(s.tracks[t], n);
  let all = 0;
  for (const q of src.notes.concat(...(src.hand || []).map(h => h.notes || []))) all |= bit(q.n);
  for (const u of src.subs || []) { for (const v of u.vars) for (const q of v.notes) all |= bit(q.n + u.lo); if (TYPES.of(u).own) for (let n = u.lo; n <= u.hi; ++n) all |= bit(n); }
  return all;
}

// ----------------------------------------------------------------------- lanes
const lane = (/** @type {any} */ l) => ({ play: 'LOOP', on: 1, shape: 'STEP', intensity: 50, ...l });
/** a lane by what it moves, and how: two that do not move it alike are two */
const laneKey = (/** @type {any} */ l) => l.dst + (l.on === 0 ? ' off' : '') + (l.shape && l.shape !== 'STEP' ? ' ' + l.shape : '') + (l.intensity != null && l.intensity !== 50 ? ' ' + l.intensity : '');
const longOf = (/** @type {any} */ l, /** @type {number} */ len) => l.steps || len;
/** which of its values a lane has on a step (Song3.cpp laneValue). -1: the last of them, held */
function valueAt(/** @type {any} */ l, /** @type {number} */ len, /** @type {number} */ x) {
  const n = longOf(l, len), turn = Math.floor(x / n);
  return l.play === 'ONCE' && turn > 0 ? -1 : l.play === 'PINGPONG' && mod(turn, 2) ? n - 1 - mod(x, n) : mod(x, n);
}
/** a lane's value on a step, -1 none @param {any} l @param {number} len @param {number} x @returns {number} */
function laneAt(l, len, x) {
  const i = valueAt(l, len, x);
  return i >= 0 ? l.vals[i] ?? -1 : l.vals.slice(0, longOf(l, len)).findLast((/** @type {number} */ v) => v >= 0) ?? -1;
}
/** the lanes of some music on a stretch of it, each with the values it has there @param {Music} src @param {number} a @param {number} b @returns {{ l: any, key: string, vals: number[] }[]} */
function lanesOf(src, a, b) {
  const all = (src.lanes || []).map(l => ({ l, key: laneKey(l), vals: Array.from({ length: b - a }, (_, i) => laneAt(l, src.len, a + i)) }));
  for (const h of src.hand || []) if (h.at >= a && h.at < b) for (const q of all) if (h.lanes?.[q.key] != null) q.vals[h.at - a] = h.lanes[q.key];
  return all;
}

// ======================================================================= music, side by side
const NONE = { subs: [], lanes: [], mangles: [], padSteps: [], hand: [] };
/** a pattern without what belongs to its place: only what is there is written @param {any} q @returns {Music} */
const music = q => ({ len: q.len, notes: q.notes, ...Object.fromEntries(Object.keys(NONE).filter(f => q[f]?.length).map(f => [f, q[f]])), ...q.transform ? { transform: q.transform } : {} });
/** the same notes, whatever their order. (all: their SUB may choose among them, so what they are called counts) */
function sameNotes(/** @type {any[]} */ a, /** @type {any[]} */ b) {
  const like = (/** @type {any} */ x, /** @type {any} */ y) => x.s === y.s && !apart(x, y).length && (x.id || 0) === (y.id || 0) && (x.group || 0) === (y.group || 0) && (x.place || 0) === (y.place || 0) && O.equal(x.lines || [], y.lines || []);
  if (a === b || a.length === b.length && a.every((q, i) => like(q, b[i]))) return true;
  const left = b.slice();
  return a.length === b.length && !a.some(q => q.p < 100) && a.every(q => { const i = left.findIndex(z => like(q, z)); if (i >= 0) left.splice(i, 1); return i >= 0; }); // (the dice go by the order)
}
/** the same music, however it is written @param {any} a @param {any} b */
function sameMusic(a, b) {
  if (a === b) return true;
  const tidy = (/** @type {any} */ q) => ({ ...NONE, ...music(q), transform: q.transform || null, notes: 0, padSteps: (q.padSteps || []).slice(0, (q.padSteps || []).findLastIndex((/** @type {number} */ v) => v > 0) + 1), lanes: (q.lanes || []).map((/** @type {any} */ l) => ({ ...lane(l), steps: longOf(l, q.len) })) });
  return a.len === b.len && sameNotes(a.notes, b.notes) && O.equal(tidy(a), tidy(b));
}
/** two stretches of music sound the same, step for step and lane for lane @param {Song} s @param {number} t @param {Music} a @param {number} x @param {When} wx @param {Music} b @param {number} y @param {When} wy @param {number} long */
function alike(s, t, a, x, wx, b, y, wy, long) {
  const on = (/** @type {Music} */ m, /** @type {number} */ at, /** @type {When} */ w) => byStep(heard(s, t, m, at, at + long, w).filter(h => !h.quiet).map(h => ({ ...h, x: h.x - at })));
  const p = on(a, x, wx), q = on(b, y, wy), l = lanesOf(a, x, x + long), m = lanesOf(b, y, y + long);
  return O.equal(a.mangles || [], b.mangles || []) && p.size === q.size && [...p].every(([k, z]) => together(z.map(h => h.q), (q.get(k) || []).map(h => h.q)))
    && l.length === m.length && l.every(z => O.equal(z.vals, m.find(o => o.key === z.key)?.vals));
}
/** it goes round as it is written, each time the same */
const plain = (/** @type {Music} */ src) => !src.subs?.length && !src.hand?.length && !src.padSteps?.some(Boolean) && !src.notes.some(q => q.p < 100 || q.c >= 1 && q.c <= 3 || q.s >= src.len) && (src.lanes || []).every(l => longOf(l, src.len) === src.len && (l.play || 'LOOP') === 'LOOP');
/** after how many steps it is all the same again: every variant, condition, pad and lane. (Not the dice) @param {Music} src */
function period(src) {
  const gcd = (/** @type {number} */ a, /** @type {number} */ b) => { while (b) [a, b] = [b, a % b]; return a; }, turns = (/** @type {number} */ n) => n * src.len;
  const all = [src.len, ...(src.subs || []).filter(u => !TYPES.of(u).own).map(u => turns(u.vars.reduce((/** @type {number} */ n, /** @type {any} */ v) => n + (v.rep || 1), 0))),
    ...src.notes.concat(...(src.subs || []).flatMap(u => u.vars.map((/** @type {any} */ v) => v.notes))).filter(q => q.c >= 1 && q.c <= 3).map(q => (src.padSteps?.[q.n] || src.len) * (q.c + 1)),
    ...(src.padSteps || []).filter(Boolean), ...(src.lanes || []).map(l => (l.play === 'ONCE' ? Infinity : longOf(l, src.len) * (l.play === 'PINGPONG' ? 2 : 1))), ...src.hand?.length || choosy(src) ? [Infinity] : []];
  return all.reduce((a, b) => (b === Infinity || a === Infinity ? Infinity : a / gcd(a, b) * b), 1);
}

// ======================================================================= what a hand has made of it
/** What was written for a clip, read again. was: its music as it was kept; null, there is only what is here of it, len steps long.
 * From step at to end of the music it is written: now, its notes there as they are, and rows, its lanes. stop: where its notes were cut. left(x, q):
 * a note that was not written, as its pad is mute. skips(l): a lane that was not
 * @param {Song} s @param {number} t @param {Music | null} was
 * @param {{ len: number, at: number, end: number, stop?: number, left?: (x: number, q: any) => boolean, skips?: (l: any) => boolean } & When} here
 * @param {Heard[]} now @param {Map<string, { l: any, vals: number[] }>} rows @returns {Music} the same object, if nothing was changed */
function read(s, t, was, here, now, rows) {
  const { at, end, stop, left = () => false, skips = () => false } = here, base = { ...was || { len: here.len, notes: [] }, hand: /** @type {Hand[] | undefined} */ (undefined) }, { len } = base;
  const old = new Map((was?.hand || []).map(h => [h.at, h])), inside = (/** @type {number} */ x) => x >= at && x < end, own = drums(s, t) && base.padSteps || [];
  const sounds = (/** @type {Music} */ m) => heard(s, t, m, at, end, here).filter(h => !h.quiet);
  const then = sounds(base), were = byStep(then.filter(h => !left(h.x, h.q))), are = byStep(now), q100 = (/** @type {any} */ q) => (q.p < 100 ? { ...q, p: 100 } : q);
  /** @type {Map<any, any>} */ const full = new Map(); // (a note as it is when no end cuts it)
  /** @type {{ h: Heard, to: Heard | null }[]} */ const pairs = [];
  /** @type {Heard[]} */ const news = [];
  let changed = false;
  // ---- which note is which. All of them moved alike in time; or else, on each step first, then those that went to another
  const every = (/** @type {Map<number, Heard[]>} */ m) => [...m].filter(([x]) => !old.get(x)?.notes).flatMap(q => q[1]).sort((a, b) => a.x - b.x || a.q.n - b.q.n), from = every(were), gone = every(are);
  const dx = from.length && from.length === gone.length ? gone[0].x - from[0].x : 0, dn = dx ? gone[0].q.n - from[0].q.n : 0;
  if (dx && from.every((h, i) => gone[i].x - h.x === dx && gone[i].q.n - h.q.n === dn)) { from.forEach((h, i) => pairs.push({ h, to: gone[i] })); were.clear(); are.clear(); }
  for (const x of new Set([...were.keys(), ...are.keys(), ...[...old.keys()].filter(inside)])) {
    const by = old.get(x)?.notes, b = are.get(x) || [];
    if (by) { if (!together(by.filter(q => !left(x, q)).map(q => cut(q, x, stop)), b.filter(h => !h.quiet).map(h => h.q))) changed = true; continue; }
    let a = were.get(x) || [], c = b.slice();
    const order = (/** @type {Heard[]} */ l) => l.slice().sort((p, q) => p.q.n - q.q.n), up = order(a), to = order(c), by1 = up.length && to.length ? to[0].q.n - up[0].q.n : 0;
    if (by1 && up.length === to.length && up.every((h, i) => to[i].q.n - h.q.n === by1)) { up.forEach((h, i) => pairs.push({ h, to: to[i] })); continue; } // (all of a chord, moved)
    for (const how of [(/** @type {Heard} */ h, /** @type {Heard} */ z) => !apart(cut(h.q, x, stop), z.q).length, (/** @type {Heard} */ h, /** @type {Heard} */ z) => h.q.n === z.q.n, () => true]) a = a.filter(h => {
      const i = c.findIndex(z => how(h, z));
      if (i < 0) return true;
      const [z] = c.splice(i, 1);
      if (apart(cut(h.q, x, stop), z.q).length) pairs.push({ h, to: z }); else full.set(z.q, h.q);
      return false;
    });
    for (const h of a) pairs.push({ h, to: null });
    news.push(...c);
  }
  for (const p of pairs) if (!p.to) {
    let best = -1;
    news.forEach((z, i) => { if (z.q.n === p.h.q.n && Math.abs(z.x - p.h.x) < len && (best < 0 || Math.abs(z.x - p.h.x) < Math.abs(news[best].x - p.h.x))) best = i; });
    if (best >= 0) [p.to] = news.splice(best, 1);
  }
  changed ||= pairs.length > 0 || news.length > 0;

  // ---- notes that were changed each time they are heard, in the music
  const next = /** @type {Music} */ ({ ...base, notes: base.notes.slice(), ...base.subs ? { subs: base.subs.map(u => ({ ...u, vars: u.vars.map((/** @type {any} */ v) => ({ ...v, notes: v.notes.slice() })) })) } : {} });
  if (pairs.length || news.length) {
    /** @type {Map<number, number>} */ const times = new Map();
    for (const h of from) times.set(h.id, (times.get(h.id) || 0) + 1);
    /** @type {Map<number, { h: Heard, how: any }[]>} */ const by = new Map();
    for (const { h, to } of pairs) {
      const c = cut(h.q, h.x, stop), how = to && { n: to.q.n - c.n, s: to.x - h.x, set: Object.fromEntries(apart(c, to.q).filter(k => k !== 'n').map(k => [k, field(to.q, k)])) };
      by.set(h.id, [...by.get(h.id) || [], { h, how }]);
    }
    /** @type {{ i: number, q: any, v: number, put: any }[]} */ const moves = []; // (v: its variant, SUB * 16 + which, -1 the pattern's own. put: null, it is gone; s and n in the pattern)
    for (const [id, l] of by) {
      if (id < 0 || l.length !== times.get(id) || !l.every(z => O.equal(z.how, l[0].how))) continue;
      const v = Math.floor(id / VARIANT) - 1, u = v < 0 ? null : /** @type {any[]} */ (next.subs)[v >> 4], i = id % VARIANT, q = (u ? u.vars[v & 15].notes : next.notes)[i], { how } = l[0];
      moves.push({ i, q, v, put: how && { ...q, ...how.set, n: q.n + how.n + (u ? u.lo : 0), s: q.s + how.s + (u ? u.s : 0) } });
    }
    const subs = /** @type {any[]} */ (next.subs || []), homeOf = (/** @type {typeof moves[0]} */ m) => (m.v < 0 ? subs.findIndex(u => E.subInside(u, m.q)) : m.v >> 4);
    // (a SUB is made larger for the notes of it that go out of it, where nothing else is in the way)
    subs.forEach((u, k) => {
      const l = moves.filter(m => m.put && homeOf(m) === k && !E.subInside(u, m.put)).map(m => m.put);
      if (!l.length || TYPES.of(u).own) return;
      const a = Math.min(u.s, ...l.map(q => q.s)), b = Math.max(u.s + u.len, ...l.map(q => q.s + 1)), lo = Math.min(u.lo, ...l.map(q => q.n)), hi = Math.max(u.hi, ...l.map(q => q.n)), big = { ...u, s: a, len: b - a, lo, hi };
      if (a < 0 || b > len || lo < 0 || hi > (drums(s, t) ? 15 : 127) || subs.some(o => o !== u && o.s < b && o.s + o.len > a && o.lo <= hi && o.hi >= lo)
        || next.notes.some((q, i) => { const m = moves.find(z => z.v < 0 && z.i === i); return !E.subInside(u, q) && (E.subInside(big, q) || !!m?.put && E.subInside(big, m.put)); })) return;
      for (const v of u.vars) v.notes = v.notes.map((/** @type {any} */ q) => ({ ...q, s: q.s + u.s - a, n: q.n + u.lo - lo }));
      const homes = moves.filter(m => homeOf(m) === k);
      for (const m of homes) if (m.v >= 0) m.q = { ...m.q, s: m.q.s + u.s - a, n: m.q.n + u.lo - lo };
      Object.assign(u, big, { vars: u.vars });
    });
    for (const { i, q, v, put } of moves) {
      const u = v < 0 ? null : subs[v >> 4], list = u ? u.vars[v & 15].notes : next.notes, each = own[put?.n ?? q.n] || len;
      if (!put) { list[i] = null; continue; }
      // (one that would play on other times round than it does now stays, and is changed only where it was heard)
      const wraps = put.s < 0 || put.s >= each, is = { ...put, s: mod(put.s, each) }, was0 = u ? v >> 4 : subs.findIndex(o => E.subInside(o, q)), to = subs.findIndex(o => E.subInside(o, is));
      if (was0 !== to && [was0, to].some(k => k >= 0 && subs[k].vars.length > 1) || u && was0 !== to || wraps && (q.c >= 1 && q.c <= 3 || was0 >= 0 && subs[was0].vars.length > 1 || u)) continue;
      list[i] = u ? { ...is, s: is.s - u.s, n: is.n - u.lo } : is;
    }
    const lists = [next.notes, ...subs.flatMap(u => u.vars.map((/** @type {any} */ v) => v.notes))];
    // ---- and those that are new, each time round that has room for them
    const home = (/** @type {number} */ x, /** @type {any} */ q) => {
      const r = { n: q.n, s: mod(x, own[q.n] || len) }, k = subs.findIndex(u => E.subInside(u, r)), u = subs[k], v = u ? E.variantAt(u, Math.floor(x / len)) : 0;
      return !u || v === (u.sel || 0) ? -1 : k * 16 + v;
    };
    for (const z of news) {
      const each = own[z.q.n] || len, where = home(z.x, z.q), /** @type {number[]} */ xs = [];
      for (let x = at + mod(z.x - at, each); x < end; x += each) if (!old.get(x)?.notes && home(x, z.q) === where) xs.push(x);
      if (xs[0] !== z.x || was && !xs.every(x => news.some(o => o.x === x && !apart(cut(z.q, x, stop), o.q).length))) continue;
      const q = { ...z.q, s: mod(z.x, each) }, u = where < 0 ? null : subs[where >> 4];
      if (u) u.vars[where & 15].notes.push({ ...q, s: q.s - u.s, n: q.n - u.lo }); else next.notes.push(q);
    }
    for (const l of lists) for (let i = l.length - 1; i >= 0; --i) if (!l[i]) l.splice(i, 1);
  }

  // ---- lanes: one that is not there any more is gone; one that moves the same thing in another way has changed how
  /** @type {any[]} */ const lanes = [];
  /** @type {Map<string, string>} */ const names = new Map();
  for (const l of base.lanes || []) {
    const key = laneKey(l);
    if (skips(l) || rows.has(key)) { lanes.push(l); continue; }
    const to = [...rows].find(([k, r]) => r.l.dst === l.dst && !(base.lanes || []).some(z => laneKey(z) === k) && !names.has(k));
    changed = true;
    if (!to) continue;
    names.set(to[0], key);
    const { on, shape, intensity } = to[1].l, { shape: _, intensity: __, ...rest } = l;
    lanes.push({ ...rest, on: on ?? 1, ...shape ? { shape } : {}, ...intensity != null ? { intensity } : {} });
  }
  /** @type {Map<number, Record<string, number>>} */ const drawn = new Map([...old].map(([x, h]) => [x, { ...h.lanes }]));
  for (const [key, row] of rows) {
    const k = lanes.findIndex(l => laneKey(l) === key), was0 = names.get(key) || key, held = (/** @type {number} */ x) => old.get(x)?.lanes?.[was0];
    let l = k < 0 ? null : lanes[k];
    const free = row.vals.map((_, i) => at + i).filter(x => held(x) == null), wants = (/** @type {number} */ x) => row.vals[x - at];
    if (was0 !== key) for (const h of drawn.values()) if (h[was0] != null) { h[key] = h[was0]; delete h[was0]; }
    if (row.vals.every((v, i) => v === (held(at + i) ?? (l ? laneAt(l, len, at + i) : -1)))) continue;
    changed = true;
    l = l ? { ...l, vals: l.vals.slice() } : unlaned(row.l, Array(len).fill(-1));
    /** @type {Map<number, number[]>} */ const by = new Map();
    for (const x of free) { const i = valueAt(l, len, x); if (i >= 0) by.set(i, [...by.get(i) || [], x]); }
    for (const [i, xs] of by) if (!was || xs.every(x => wants(x) === wants(xs[0]))) { while (l.vals.length < i) l.vals.push(-1); l.vals[i] = wants(xs[0]); }
    if (k < 0) lanes.push(l); else lanes[k] = l;
    row.vals.forEach((v, i) => { const x = at + i, h = drawn.get(x) || {}; delete h[key]; if (laneAt(l, len, x) !== v) h[key] = v; drawn.set(x, h); });
  }
  if (!changed && was) return was;
  if (lanes.length || base.lanes) next.lanes = lanes;

  // ---- a step that the music does not say as it is now is written for itself, with what is muted there
  const said = byStep(sounds(next)), is = byStep(now), /** @type {Hand[]} */ hand = [];
  const steps = new Set([...old.keys(), ...drawn.keys(), ...said.keys(), ...is.keys()]);
  for (const x of [...steps].sort((a, b) => a - b)) {
    const had = old.get(x), more = Object.fromEntries(Object.entries(drawn.get(x) || {}).filter(([k]) => lanes.some(l => laneKey(l) === k)));
    let notes = had?.notes;
    if (inside(x)) {
      const l = said.get(x) || [], a = (is.get(x) || []).filter(h => !h.quiet).map(h => q100(h.q));
      notes = together(l.filter(h => !left(x, h.q)).map(h => cut(h.q, x, stop)), a) ? undefined
        : a.map((q, i) => bare(full.get((is.get(x) || []).filter(h => !h.quiet)[i].q) || q)).concat((had?.notes || l.map(h => h.q)).filter(q => left(x, q)).map(bare));
    }
    if (notes || Object.keys(more).length) hand.push({ at: x, ...notes ? { notes } : {}, ...Object.keys(more).length ? { lanes: more } : {} });
  }
  if (hand.length) next.hand = hand; else delete next.hand;
  return music(next);
}
/** a lane with a value for each step of its pattern @param {any} l @param {number[]} vals */
const unlaned = (l, vals) => ({ dst: l.dst, vals, play: 'LOOP', on: l.on ?? 1, ...l.shape ? { shape: l.shape } : {}, ...l.intensity != null ? { intensity: l.intensity } : {} });

root.S88CellMusic = { heard, reader, across, read, music, sameMusic, alike, plain, period, chancy, choosy, lives, lanesOf, unlaned, laneKey, padsOf, bare, cut, spbOf, mod };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88CellMusic;
})(typeof window !== 'undefined' ? window : globalThis);
