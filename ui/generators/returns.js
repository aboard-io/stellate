// STELLATE 88: how a part comes back. A song says things twice, and players who say a thing twice do not say it the same way:
// the bass walks where it stood, the tune is broken into quicker notes, the chords leave room. A genre says what its players do:
//   returns: {lead: ["divisions", "runs"], bass: "walks", chords: "room", counter: "sixths"}
// one word for the first time a part comes back, the next for the second. The last word is for every time after that.
// `last` is what the lead does the last time of all, whatever number that is.
// What is played is worked out from what was written, by rules a player would know. Nothing here throws dice.
//   again(bars, secs, tune)   which stretches of a part are an earlier stretch over again, and for which time
//   play(bars, returns, c)   the four's bars, changed where they come back
//   harmonised(H, secs, returns)   harmony: "relative": other chords the second time; turn: true: a bar that leads there
// A seat beside the four names another of its own ways (company.js). No screen, no engine: notes in, notes out.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
/** @param {number} a @param {number} n @returns {number} */
const mod = (a, n) => ((a % n) + n) % n;
/** @type {readonly ['drums', 'bass', 'chords', 'lead']} */
const SEATS = ['drums', 'bass', 'chords', 'lead'];
/** @param {GenEventNote[]} l @returns {GenEventNote[]} */
const byStep = l => l.sort((a, b) => a.s - b.s || (a.o || 0) - (b.o || 0) || a.n - b.n);
const THIN = ['INTRO', 'BUILD', 'BREAK', 'TAG', 'OUTRO', 'SOLO'];

/** the ways, by seat
 * @type {S88ReturnsApi['WAYS']}
 */
const WAYS = {
  lead: {
    passing: 'Its long steps filled with the notes between, in the middle of each phrase: the start and the cadence are as they were',
    divisions: 'The same in the whole second half of each phrase',
    runs: 'Broken into quick even notes from first to last',
    octaves: 'The notes on the beat with their octave, over them where there is room',
    higher: 'An octave up',
    lower: 'An octave down',
  },
  bass: {
    leads: 'The last bar of each four walks by step into the next',
    walks: 'A step at a time into each new chord',
    moves: 'Through the notes of the chord, and by step into the next',
    climbs: 'The last bar of each four in the same rhythm, up through the chord',
    replies: 'It says the end of the tune again where the tune breathes',
    tune: 'It has the tune, and the lead only ends the phrase',
  },
  chords: {
    room: 'Quiet under a busy tune: the first beat, and where the tune rests',
    higher: 'The same strokes, each chord turned over: its lowest note on top',
    counter: 'A slow line of its own against the tune, after the first beat',
    replies: 'It says the end of the tune again where the tune breathes',
    passing: 'Where it has the tune: as the lead would',
    divisions: 'Where it has the tune: as the lead would',
    runs: 'Where it has the tune: as the lead would',
  },
  drums: {
    lifts: 'The last bar of each eight without the kick, and into the next with a roll',
  },
};

// ---- what comes back
const EIGHT = 8;
/** @typedef {{ from: number; n: number; name: string; role: string }} Stretch */
/** a song's sections cut into stretches of eight bars, the long ones of a loop too: [{from, n, name, role}]
 * @param {readonly GenSection[]} secs @returns {Stretch[]}
 */
function stretches(secs) {
  return secs.filter(s => !THIN.includes(s.role)).flatMap(s => {
    const whole = s.bars < 2 * EIGHT;
    /** @type {Stretch[]} */
    const out = [];
    for (let k = 0; k < s.bars; k += whole ? s.bars : EIGHT) out.push({ from: s.start + k, n: Math.min(whole ? s.bars : EIGHT, s.bars - k), name: s.label || s.role, role: s.role });
    return out;
  });
}
/** whether one stretch is another over again: half its notes or more. A tune is known by its rhythm too, when some of its notes are others
 * @param {ReadonlyArray<GenEventNote[] | undefined>} bars @param {Stretch} a @param {Stretch} b @param {boolean | undefined} tune @returns {boolean}
 */
function alike(bars, a, b, tune) {
  /** @param {(x: GenEventNote) => string | number} of @returns {number} */
  const share = of => {
    let both = 0, all = 0;
    for (let k = 0; k < Math.min(a.n, b.n); ++k) {
      const x = new Set((bars[a.from + k] || []).map(of)), y = new Set((bars[b.from + k] || []).map(of)); let same = 0;
      for (const n of x) if (y.has(n)) ++same;
      both += same; all += x.size + y.size - same;
    }
    return all ? both / all : 0;
  };
  const notes = share(x => x.s + ' ' + x.n); return notes >= 0.5 || (!!tune && notes + share(x => x.s) >= 1.4);
}
/** the stretches that are an earlier one over again: [{from, n, nth: 1 for the first time it comes back}]
 * @type {S88ReturnsApi['again']}
 */
function again(bars, secs, tune) {
  const l = stretches(secs), nth = l.map(() => 0);
  /** @type {Array<Stretch & { nth: number }>} */
  const out = [];
  l.forEach((s, i) => {
    let was = -1; for (let j = i - 1; j >= 0 && was < 0; --j) { const lj = l[j]; if (lj && alike(bars, s, lj, tune)) was = j; }
    if (was >= 0) { const count = (nth[was] ?? 0) + 1; nth[i] = count; out.push({ ...s, nth: count }); }
  });
  return out;
}
/** the word for the nth time, or '' for as it was. The last one stays
 * @type {S88ReturnsApi['wordFor']}
 */
const wordFor = (words, nth) => { const l = Array.isArray(words) ? words : words ? [words] : []; const w = l[Math.min(nth, l.length) - 1]; return w === 'plain' ? '' : w || ''; };

// ---- notes
/** what the ways work with. c: {N, BT, starts, key, scale, H, secs, range(m), ms a step}
 * @param {S88ReturnsContext} c @param {number} m
 */
function hand(c, m) {
  const [lo, hi] = c.range(m);
  /** @param {number} n @param {number} by @returns {number} */
  const step = (n, by) => { for (let k = Math.abs(by), d = Math.sign(by); k; ) { n += d; if (c.scale.includes(mod(n - c.key, 12))) --k; } return n; };
  /** scale steps from one note to another
   * @param {number} a @param {number} b @returns {number}
   */
  const steps = (a, b) => { let k = 0; const d = Math.sign(b - a); while (a !== b && k < 30) { a = step(a, d); ++k; if (d * (b - a) <= 0) break; } return d * k; };
  /** @param {number} b @param {number} s @returns {number[]} */
  const pcs = (b, s) => { const h = c.H[b]; return !h ? [] : (h.split && s >= c.N / 2 && h.pc2 ? h.pc2 : h.pc).map(p => mod(p + c.key, 12)); };
  /** @param {number} pc @param {number} to @returns {number} */
  const near = (pc, to) => { let n = to + mod(pc - to, 12); if (n - to > 6) n -= 12; while (n < lo) n += 12; while (n > hi) n -= 12; return n; };
  /** @param {number} n @returns {boolean} */
  const fits = n => n >= lo && n <= hi;
  return { lo, hi, step, steps, pcs, near, fits };
}
/** @param {GenEventNote[] | undefined} l @returns {GenEventNote[]} */
const line = l => { const arr = l || []; return arr.filter(x => !arr.some(y => y.s === x.s && y.n > x.n)).sort((a, b) => a.s - b.s); };

/** the notes that fill the way between two, k of them with the first: a player's divisions, by how many steps apart they are
 * @param {number} a @param {number} by @param {number} k @returns {number[]}
 */
function filled(a, by, k) {
  const d = Math.sign(by) || 1, far = Math.abs(by);
  const TWO = [[0, 1], [0, 2 * d], [0, d], [0, 2 * d], [0, 2 * d]], THREE = [[0, 1, 0], [0, -d, 0], [0, 2 * d, d], [0, d, 2 * d], [0, 2 * d, 3 * d]];
  const FOUR = [[0, 1, 0, -1], [0, 2 * d, d, 0], [0, d, 2 * d, d], [0, 2 * d, d, 2 * d], [0, d, 2 * d, 3 * d]];
  if (k < 2 || far > 4) return k < 2 ? [0] : [0, ...Array.from({ length: k - 1 }, (_, i) => by - d * (k - 1 - i))];
  if (k <= 4) return [TWO, THREE, FOUR][k - 2]?.[far] ?? [0];
  const half = k >> 1; return [...filled(a, 0, half), ...filled(a, by, k - half)];
}
/** a line broken into even notes of `unit` steps, where the way to the next note has room. The notes that were there stay
 * @param {S88ReturnsContext} c @param {number} m @param {GenEventNote[][]} bars @param {number[]} at @param {number} unit @param {(b: number, x: GenEventNote) => boolean} which
 */
function broken(c, m, bars, at, unit, which) {
  const H = hand(c, m), all = at.flatMap(b => line(bars[b]).map(x => ({ x, b, t: b * c.N + x.s })));
  all.forEach(({ x, b, t }, i) => {
    const next = all[i + 1]; if (!next || !which(b, x)) return;
    const gap = Math.min(next.t - t, c.N - x.s), k = Math.floor(gap / unit); if (k < 2 || k > 8 || x.l + unit < gap) return;
    const way = filled(x.n, H.steps(x.n, next.x.n), k).map(d => H.step(x.n, d)); if (!way.every(H.fits)) return;
    const bar = bars[b];
    if (!bar) return;
    x.l = unit;
    way.slice(1).forEach((n, j) => bar.push({ ...x, s: x.s + (j + 1) * unit, n, l: unit, v: Math.max(20, x.v - 8), o: 0, a: 0, g: 0 }));
    byStep(bar);
  });
}

// ---- each way: f(c, bars of the four, the stretch)
/** @param {Stretch} s @returns {number[]} */
const inside = s => Array.from({ length: s.n }, (_, k) => s.from + k);
/** the shortest even note a player has time for here: half a beat, or a quarter of it in a slow song
 * @param {S88ReturnsContext} c @param {number} least @returns {number}
 */
const quick = (c, least) => { for (const u of [1, 2, 3].filter(u => c.BT % u === 0)) if (u * c.ms >= least) return u; return c.BT; };

/** the long steps of a tune filled in the bars asked for of each four
 * @param {S88ReturnsContext} c @param {GenEventNote[][][]} bars @param {Stretch} s @param {number[]} which
 */
const eased = (c, bars, s, which) => broken(c, 3, bars[3] ?? [], inside(s), Math.max(quick(c, 110), c.BT % 3 ? c.BT >> 1 || 1 : c.BT / 3), b => which.includes((b - s.from) % 4));
/** @typedef {(c: S88ReturnsContext, bars: GenEventNote[][][], s: Stretch, m: number) => void} ReturnWayFn */
/** a player with the tune who is not the lead: the bars in which he has one note at a time, changed as the lead would change them
 * @param {string} way @returns {ReturnWayFn}
 */
function asTune(way) {
  return (c, bars, s, m) => {
    const part = bars[m];
    if (!part) return;
    /** @param {number} b @returns {boolean} */
    const one = b => { const row = part[b]; return !!row?.length && new Set(row.map(x => x.s)).size === row.length; };
    const all = inside(s).filter(b => part[b]?.length);
    if (!all.length || !all.every(one)) return;
    const his = [bars[0] ?? [], bars[1] ?? [], bars[2] ?? [], part];
    DO.lead[way]?.({ ...c, range: q => c.range(q === 3 ? m : q) }, his, s, 3);
  };
}
/** @type {Record<'drums' | 'bass' | 'chords' | 'lead', Record<string, ReturnWayFn>>} */
const DO = {
  lead: {
    passing(c, bars, s) { eased(c, bars, s, [1, 2]); },
    divisions(c, bars, s) { eased(c, bars, s, [2, 3]); },
    runs(c, bars, s) { broken(c, 3, bars[3] ?? [], inside(s), quick(c, 95), () => true); },
    octaves(c, bars, s) {
      const [lo, hi] = c.range(3), leadBars = bars[3];
      if (!leadBars) return;
      for (const b of inside(s)) {
        const bar = leadBars[b]; if (!bar) continue;
        for (const x of line(bar)) {
          const n = [x.n + 12, x.n - 12].find(q => q >= lo && q <= hi); if (x.s % c.BT || n == null) continue;
          if (!bar.some(y => y.s === x.s && y.n === n)) bar.push({ ...x, n, v: Math.max(20, x.v - 10) });
        }
      }
    },
    higher(c, bars, s) { shift(c, bars, s, 12); },
    lower(c, bars, s) { shift(c, bars, s, -12); },
  },
  bass: {
    leads(c, bars, s) { walk(c, bars, s, k => k % 4 === 3); },
    walks(c, bars, s) { walk(c, bars, s, () => true); },
    moves(c, bars, s) { walk(c, bars, s, () => true, true); },
    climbs(c, bars, s) {
      const H = hand(c, 1), bassBars = bars[1];
      if (!bassBars) return;
      for (const b of inside(s)) if ((b - s.from) % 4 === 3) {
        const bar = bassBars[b]; if (!bar) continue;
        const row = byStep(bar), at = [...new Set(row.map(x => x.s))]; let n = row[0]?.n ?? H.lo;
        row.forEach(x => { x.g = 0; });
        for (const q of at) for (const x of row.filter(y => y.s === q)) {
          if (q !== at[0]) { const P = H.pcs(b, q); if (P.length) { let up = n + 1; while (!P.includes(mod(up, 12))) ++up; n = up <= H.hi ? up : H.near(P[0] ?? 0, H.lo + 6); } }
          x.n = n;
        }
      }
    },
    replies(c, bars, s) { reply(c, bars, s, 1); },
    tune(c, bars, s) {
      const [lo, hi] = c.range(1), bassBars = bars[1], leadBars = bars[3];
      if (!bassBars || !leadBars) return;
      for (const b of inside(s)) {
        const l = line(leadBars[b]), k = (b - s.from) % 4; if (!l.length || k === 3) continue;
        let by = 0; const top = Math.max(...l.map(x => x.n)); while (top + by > hi) by -= 12;
        const low = l.map(x => ({ ...x, n: x.n + by })); if (low.some(x => x.n < lo)) continue;
        bassBars[b] = low; leadBars[b] = [];
      }
    },
  },
  chords: {
    room(c, bars, s) {
      const chordBars = bars[2], leadBars = bars[3];
      if (!chordBars || !leadBars) return;
      for (const b of inside(s)) {
        const bar = chordBars[b]; if (!bar) continue;
        const tune = line(leadBars[b]), on = new Set(tune.map(x => x.s)), half = Math.max(1, c.BT >> 1);
        if (tune.length < c.N / c.BT) continue;
        const keptRow = bar.filter(x => x.s === 0 || ![...on].some(t => Math.abs(t - x.s) < half));
        if (keptRow.length) chordBars[b] = keptRow;
      }
    },
    higher(c, bars, s) {
      const hi = c.range(2)[1], chordBars = bars[2];
      if (!chordBars) return;
      for (const b of inside(s)) {
        const bar = chordBars[b]; if (!bar) continue;
        for (const q of new Set(bar.map(x => x.s))) {
          const l = bar.filter(x => x.s === q).sort((x, y) => x.n - y.n);
          const first = l[0];
          if (l.length > 1 && first && first.n + 12 <= hi && !l.some(x => x.n === first.n + 12)) first.n += 12;
        }
      }
    },
    counter(c, bars, s) {
      const own = c.company('counter', bars, c.range(2)), chordBars = bars[2];
      if (!chordBars) return;
      for (const b of inside(s)) {
        const bar = chordBars[b] || [];
        const first = bar.filter(x => x.s === 0).map(x => ({ ...x, l: Math.min(x.l, c.BT) })), mine = own[b] || [];
        if (mine.length) chordBars[b] = byStep([...first.filter(x => !mine.some(y => y.s === x.s && y.n === x.n)), ...mine]);
      }
    },
    replies(c, bars, s) { reply(c, bars, s, 2); },
    passing: asTune('passing'), divisions: asTune('divisions'), runs: asTune('runs'),
  },
  drums: {
    lifts(c, bars, s) {
      const [KICK, SNARE] = [0, 1], drumBars = bars[0];
      if (!drumBars) return;
      for (const b of inside(s)) {
        const bar = drumBars[b];
        if ((b - s.from) % 8 !== 7 || !bar?.length) continue;
        const back = bar.some(x => x.n === 2) ? 2 : SNARE, from = c.N - c.BT;
        const nextBar = bar.filter(x => x.n !== KICK || !x.s);
        for (let q = from; q < c.N; ++q) if (!nextBar.some(x => x.s === q && x.n === back)) nextBar.push({ s: q, n: back, l: 1, v: 62 + (q - from) * 9, o: 0 });
        drumBars[b] = byStep(nextBar);
      }
    },
  },
};
/** the tune by an octave, where all of it is in the player's reach
 * @param {S88ReturnsContext} c @param {GenEventNote[][][]} bars @param {Stretch} s @param {number} by
 */
function shift(c, bars, s, by) {
  const [lo, hi] = c.range(3), l = inside(s).flatMap(b => bars[3]?.[b] ?? []);
  if (l.every(x => x.n + by >= lo && x.n + by <= hi)) l.forEach(x => { x.n += by; });
}
/** the bass on its way: by step over the last two beats before a new chord, in the bars asked for; `on`: through the chord's notes before that
 * @param {S88ReturnsContext} c @param {GenEventNote[][][]} bars @param {Stretch} s @param {(k: number) => boolean} which @param {boolean} [on]
 */
function walk(c, bars, s, which, on = false) {
  const H = hand(c, 1), beats = c.N / c.BT, unit = beats < 3 ? c.BT / 2 : c.BT, two = c.N - 2 * unit, bassBars = bars[1];
  if (!bassBars) return;
  for (const b of inside(s)) {
    const bar = bassBars[b]; if (!bar) continue;
    const row = byStep(bar); if (!row.length || !c.H[b + 1] || !which(b - s.from)) continue;
    const now = H.pcs(b, two), to = H.pcs(b + 1, 0), first = row[0]; if (!first || !now.length || !to.length) continue;
    if (now[0] !== to[0]) {
      const goal = H.near(to[0] ?? 0, first.n), up = first.n < goal ? 1 : -1, way = [H.step(goal, -2 * up), H.step(goal, -up)];
      if (!way.every(H.fits)) continue;
      bassBars[b] = kept(row, two).concat(way.map((n, i) => ({ ...first, s: two + i * unit, n, l: unit, v: first.v - 6 + 3 * i, o: 0 })));
    } else if (on && (b - s.from) % 2) {
      const third = H.pcs(b, 0)[1];
      if (third === undefined) continue;
      const n = H.near(third, first.n), between = H.step(n, n > first.n ? -1 : 1);
      bassBars[b] = kept(row, two).concat([n, between].map((q, i) => ({ ...first, s: two + i * unit, n: q, l: unit, v: first.v - 6, o: 0 })));
    }
  }
}
/** a player's bar up to a step, what sounds there let go
 * @param {GenEventNote[]} row @param {number} till @returns {GenEventNote[]}
 */
const kept = (row, till) => row.filter(x => x.s < till).map(x => ({ ...x, l: Math.min(x.l, till - x.s) }));
/** where the tune breathes, the end of what it said, by another player, down on the chord
 * @param {S88ReturnsContext} c @param {GenEventNote[][][]} bars @param {Stretch} s @param {number} m
 */
function reply(c, bars, s, m) {
  const own = c.company('answers', bars, c.range(m)), part = bars[m], leadBars = bars[3];
  if (!part || !leadBars) return;
  for (const b of inside(s)) {
    const mine = byStep((own[b] || []).slice()); const firstMine = mine[0];
    if (!firstMine || !leadBars[b]?.length) continue;
    part[b] = byStep([...kept(part[b] || [], firstMine.s), ...mine]);
  }
}

/** the four's bars, each part changed where it comes back. The tune last, so that the others answer what was written
 * @type {S88ReturnsApi['play']}
 */
function play(bars, returns, c) {
  const was = bars.map(l => l.map(b => (b || []).map(x => ({ ...x }))));
  /** @type {Array<{ seat: string; from: number; bars: number; way: string }>} */
  const told = [];
  for (const m of /** @type {const} */ ([0, 2, 1, 3])) {
    const seat = SEATS[m], words = returns[seat], last = m === 3 ? returns['last'] : undefined; if (!words && !last) continue;
    const back = again(was[m] ?? [], c.secs, m === 3);
    for (const s of back) {
      const way = last && s === back.at(-1) ? wordFor(last, 1) : wordFor(words, s.nth); if (!way) continue;
      for (const q of [0, 1, 2, 3]) {
        const part = bars[q]; if (!part) continue;
        for (const b of inside(s)) part[b] = (part[b] || []).map(x => ({ ...x }));   // (bars may be shared)
      }
      DO[seat][way]?.(c, bars, s, m); told.push({ seat, from: s.from, bars: s.n, way });
    }
  }
  return told;
}
/** a player's bars beside the four: another of the ways it knows, where it comes back, or its tune changed as the lead would.
 * @type {S88ReturnsApi['beside']}
 */
function beside(own, words, c, m, make, tune) {
  /** @type {Map<string, Array<GenEventNote[] | undefined>>} */
  const made = new Map();
  const out = own.map(b => (b || []).map(x => ({ ...x }))), secs = c.secs;
  for (const s of again(tune || own, secs, m === 3)) {
    const way = wordFor(words, s.nth); if (!way) continue;
    if (Object.hasOwn(DO.lead, way)) {
      /** @type {GenEventNote[][][]} */
      const four = [[], [], [], []];
      four[m] = out; asTune(way)(c, four, s, m); continue;
    }
    if (!make) continue;
    let built = made.get(way);
    if (!built) { built = make(way); made.set(way, built); }
    for (const b of inside(s)) out[b] = built[b] || [];
  }
  return out;
}

// ---- the harmony, before a note is written over it. A drone never comes here (stellate.js)
/** a chord on a degree of the mode (0 to 6), as full as the one it stands for; major: whatever the key says
 * @param {GenHarmonyBar} h @param {number} r @param {boolean} major @returns {number[]}
 */
function chordOn(h, r, major) {
  const M = h.mode;
  /** @param {number} i @returns {number} */
  const on = i => M[mod(r + i, M.length)] ?? 0;
  const full = h.pc.length > 3;
  return major ? [on(0), mod(on(0) + 4, 12), mod(on(0) + 7, 12)].concat(full ? [mod(on(0) + 10, 12)] : []) : [on(0), on(2), on(4)].concat(full ? [on(6)] : []);
}
/** the whole bar on one chord, or (half) its second half
 * @param {GenHarmonyBar | undefined} h @param {number} r @param {{ half?: boolean; major?: boolean }} [opts]
 */
function put(h, r, { half = false, major = false } = {}) {
  if (!h) return;
  const pc = chordOn(h, r, major);
  if (half) Object.assign(h, { r2: r, split: true, pc2: pc }); else Object.assign(h, { r, r2: r, split: false, pc, pc2: pc });
  if (!half) { delete h.a; delete h.q; } delete h.a2; delete h.q2;
}
/** @param {GenHarmonyBar | undefined} h @returns {h is GenHarmonyBar} */
const plainBar = h => !!h && !h.split && !h.a && h.mode.length === 7;
/** @type {Record<string, (H: GenHarmonyBar[], s: GenSection) => void>} */
const HARMONY = {
  /** home and the fourth give way to the chord a third under them, in the second half of each phrase */
  relative(H, s) {
    let end = s.bars - 1; const last = H[s.start + end]?.r; while (end > 0 && H[s.start + end]?.r === last) --end;   // (it ends where it ended)
    for (let k = 0; k <= end; ++k) { const h = H[s.start + k]; if (k % 4 > 1 && plainBar(h) && (h.r === 0 || h.r === 3)) put(h, mod(h.r - 2, 7)); }
  },
  /** the last four bars go down by step from home to the fifth, and wait there */
  descends(H, s) { if (s.bars < 8 || !plainBar(H[s.start])) return; [0, 6, 5, 4].forEach((r, i) => put(H[s.start + s.bars - 4 + i], r, { major: r === 4 })); },
  /** the last four bars go home by fifths: the sixth, the second, the fifth and home */
  closes(H, s) { if (s.bars < 8 || !plainBar(H[s.start]) || H[s.start + s.bars - 1]?.r) return; [5, 1, 4].forEach((r, i) => put(H[s.start + s.bars - 4 + i], r, { major: r === 4 })); },
};
WAYS.harmony = {
  relative: 'Home and the fourth give way to the chord a third below, in the second half of each phrase',
  descends: 'The last four bars step down from home to the fifth',
  closes: 'The last four bars go home by fifths: the sixth, the second, the fifth, home',
};
/** how often the chords of each section have been before, whatever the section is called: a second part on the chords of the first counts
 * @param {GenHarmonyBar[]} H @param {readonly GenSection[]} secs @returns {number[]}
 */
function sectionsAgain(H, secs) {
  /** @param {GenSection} s @returns {string[]} */
  const roots = s => Array.from({ length: s.bars }, (_, k) => (H[s.start + k]?.r ?? 0) + '/' + (H[s.start + k]?.r2 ?? 0));
  const nth = secs.map(() => 0);
  secs.forEach((s, i) => {
    if (THIN.includes(s.role)) return; const l = roots(s);
    for (let j = i - 1; j >= 0; --j) {
      const sj = secs[j]; if (!sj || THIN.includes(sj.role)) continue;
      const m = roots(sj), n = Math.min(l.length, m.length);
      if (l.slice(0, n).filter((x, k) => x === m[k]).length >= n * 0.7) { nth[i] = (nth[j] ?? 0) + 1; return; }
    }
  });
  return nth;
}
/** the chords where the music comes back (returns.harmony), and the way there (returns.turn: the bar before leads to it, its
 * second half on the chord a fifth over what follows). H is changed
 * @type {S88ReturnsApi['harmonised']}
 */
function harmonised(H, secs, returns) {
  const nth = sectionsAgain(H, secs), first = secs.map(s => H[s.start] ? { ...H[s.start] } : undefined);
  secs.forEach((s, i) => { const n = nth[i] ?? 0; const way = n ? wordFor(returns.harmony, n) : ''; if (way && !s.own?.chords) HARMONY[way]?.(H, s); });
  if (returns.turn) secs.forEach((s, i) => {
    const next = secs[i + 1], h = next && H[next.start - 1], fn = first[i + 1];
    if (!next || !fn || !nth[i + 1] || THIN.includes(s.role) || s.own?.key !== next.own?.key || !plainBar(h)) return;
    const r = mod((fn.r ?? 0) + 4, 7);
    if (h.r !== r && mod((h.mode[r] ?? 0) - (fn.pc?.[0] ?? 0), 12) === 7) put(h, r, { half: true, major: true });
  });
  return H;
}

/** the ways of a tune that any player who has one can take */
const TUNE = { passing: WAYS.lead['passing'] ?? '', divisions: WAYS.lead['divisions'] ?? '', runs: WAYS.lead['runs'] ?? '' };

const Returns = { WAYS, TUNE, again, play, beside, harmonised, wordFor };
root.S88Returns = Returns;
if (typeof module !== 'undefined') module.exports = Returns;
})(typeof window !== 'undefined' ? window : globalThis);
