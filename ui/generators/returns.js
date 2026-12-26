// @ts-nocheck
// STELLATE 88: how a part comes back. A song says things twice, and players who say a thing twice do not say it the same way:
// the bass walks where it stood, the tune is broken into quicker notes, the chords leave room. A genre says what its players do:
//   returns: {lead: ["divisions", "runs"], bass: "walks", chords: "room", counter: "sixths"}
// one word for the first time a part comes back, the next for the second. The last word is for every time after that.
// What is played is worked out from what was written, by rules a player would know. Nothing here throws dice.
//   again(bars, secs, tune)   which stretches of a part are an earlier stretch over again, and for which time
//   play(bars, returns, c)   the four's bars, changed where they come back
//   harmonised(H, secs, returns)   harmony: "relative": other chords the second time; turn: true: a bar that leads there
// A seat beside the four names another of its own ways (company.js). No screen, no engine: notes in, notes out.
(function (root) {
'use strict';
const mod = (a, n) => ((a % n) + n) % n, SEATS = ['drums', 'bass', 'chords', 'lead'];
const byStep = l => l.sort((a, b) => a.s - b.s || (a.o || 0) - (b.o || 0) || a.n - b.n);
const THIN = ['INTRO', 'BUILD', 'BREAK', 'TAG', 'OUTRO', 'SOLO'];

/** the ways, by seat */
const WAYS = {
  lead: {
    divisions: 'Its long steps filled with the notes between, in the second half of each phrase',
    runs: 'Broken into quick even notes from first to last',
    swaps: 'Off the beat, another note that does the same: the neighbour from the other side, a step in place of a leap',
    octaves: 'The notes on the beat with the octave under them',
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
    swaps: 'Where it has the tune: as the lead would',
    divisions: 'Where it has the tune: as the lead would',
    runs: 'Where it has the tune: as the lead would',
  },
  drums: {
    lifts: 'The last bar of each eight without the kick, and into the next with a roll',
  },
};

// ---- what comes back
const EIGHT = 8;
/** a song's sections cut into stretches of eight bars, the long ones of a loop too: [{from, n, name, role}] */
function stretches(secs) {
  return secs.filter(s => !THIN.includes(s.role)).flatMap(s => {
    const whole = s.bars < 2 * EIGHT, out = [];
    for (let k = 0; k < s.bars; k += whole ? s.bars : EIGHT) out.push({ from: s.start + k, n: Math.min(whole ? s.bars : EIGHT, s.bars - k), name: s.label || s.role, role: s.role });
    return out;
  });
}
/** whether one stretch is another over again: half its notes or more. A tune is known by its rhythm too, when some of its notes are others */
function alike(bars, a, b, tune) {
  const share = of => {
    let both = 0, all = 0;
    for (let k = 0; k < Math.min(a.n, b.n); ++k) {
      const x = new Set((bars[a.from + k] || []).map(of)), y = new Set((bars[b.from + k] || []).map(of)); let same = 0;
      for (const n of x) if (y.has(n)) ++same;
      both += same; all += x.size + y.size - same;
    }
    return all ? both / all : 0;
  };
  const notes = share(x => x.s + ' ' + x.n); return notes >= 0.5 || (tune && notes + share(x => x.s) >= 1.4);
}
/** the stretches that are an earlier one over again: [{from, n, nth: 1 for the first time it comes back}] */
function again(bars, secs, tune) {
  const l = stretches(secs), nth = l.map(() => 0), out = [];
  l.forEach((s, i) => {
    let was = -1; for (let j = i - 1; j >= 0 && was < 0; --j) if (alike(bars, s, l[j], tune)) was = j;
    if (was >= 0) { nth[i] = nth[was] + 1; out.push({ ...s, nth: nth[i] }); }
  });
  return out;
}
/** the word for the nth time, or '' for as it was. The last one stays */
const wordFor = (words, nth) => { const l = [].concat(words || []), w = l[Math.min(nth, l.length) - 1]; return w === 'plain' ? '' : w || ''; };

// ---- notes
/** what the ways work with. c: {N, BT, starts, key, scale, H, secs, range(m), ms a step} */
function hand(c, m) {
  const [lo, hi] = c.range(m);
  const step = (n, by) => { for (let k = Math.abs(by), d = Math.sign(by); k; ) { n += d; if (c.scale.includes(mod(n - c.key, 12))) --k; } return n; };
  /** scale steps from one note to another */
  const steps = (a, b) => { let k = 0; const d = Math.sign(b - a); while (a !== b && k < 30) { a = step(a, d); ++k; if (d * (b - a) <= 0) break; } return d * k; };
  const pcs = (b, s) => { const h = c.H[b]; return !h ? [] : (h.split && s >= c.N / 2 && h.pc2 ? h.pc2 : h.pc).map(p => mod(p + c.key, 12)); };
  const near = (pc, to) => { let n = to + mod(pc - to, 12); if (n - to > 6) n -= 12; while (n < lo) n += 12; while (n > hi) n -= 12; return n; };
  const fits = n => n >= lo && n <= hi;
  return { lo, hi, step, steps, pcs, near, fits };
}
const line = l => (l || []).filter(x => !l.some(y => y.s === x.s && y.n > x.n)).sort((a, b) => a.s - b.s);

/** the notes that fill the way between two, k of them with the first: a player's divisions, by how many steps apart they are */
function filled(a, by, k) {
  const d = Math.sign(by) || 1, far = Math.abs(by);
  const TWO = [[0, 1], [0, 2 * d], [0, d], [0, 2 * d], [0, 2 * d]], THREE = [[0, 1, 0], [0, -d, 0], [0, 2 * d, d], [0, d, 2 * d], [0, 2 * d, 3 * d]];
  const FOUR = [[0, 1, 0, -1], [0, 2 * d, d, 0], [0, d, 2 * d, d], [0, 2 * d, d, 2 * d], [0, d, 2 * d, 3 * d]];
  if (k < 2 || far > 4) return k < 2 ? [0] : [0, ...Array.from({ length: k - 1 }, (_, i) => by - d * (k - 1 - i))];
  if (k <= 4) return [TWO, THREE, FOUR][k - 2][far];
  const half = k >> 1; return [...filled(a, 0, half), ...filled(a, by, k - half)];
}
/** a line broken into even notes of `unit` steps, where the way to the next note has room. The notes that were there stay */
function broken(c, m, bars, at, unit, which) {
  const H = hand(c, m), all = at.flatMap(b => line(bars[b]).map(x => ({ x, b, t: b * c.N + x.s })));
  all.forEach(({ x, b, t }, i) => {
    const next = all[i + 1]; if (!next || !which(b, x)) return;
    const gap = Math.min(next.t - t, c.N - x.s), k = Math.floor(gap / unit); if (k < 2 || k > 8 || x.l + unit < gap) return;
    const way = filled(x.n, H.steps(x.n, next.x.n), k).map(d => H.step(x.n, d)); if (!way.every(H.fits)) return;
    x.l = unit;
    way.slice(1).forEach((n, j) => bars[b].push({ ...x, s: x.s + (j + 1) * unit, n, l: unit, v: Math.max(20, x.v - 8), o: 0, a: 0, g: 0 }));
    byStep(bars[b]);
  });
}

// ---- each way: f(c, bars of the four, the stretch)
const inside = s => Array.from({ length: s.n }, (_, k) => s.from + k);
/** the shortest even note a player has time for here: half a beat, or a quarter of it in a slow song */
const quick = (c, least) => { for (const u of [1, 2, 3].filter(u => c.BT % u === 0)) if (u * c.ms >= least) return u; return c.BT; };

/** a player with the tune who is not the lead: the bars in which he has one note at a time, changed as the lead would change them */
function asTune(way) {
  return (c, bars, s, m) => {
    const one = b => bars[m][b].length && new Set(bars[m][b].map(x => x.s)).size === bars[m][b].length, all = inside(s).filter(b => bars[m][b].length);
    if (!all.length || !all.every(one)) return;
    const his = [bars[0], bars[1], bars[2], bars[m]]; DO.lead[way]({ ...c, range: q => c.range(q === 3 ? m : q) }, his, s);
  };
}
const DO = {
  lead: {
    divisions(c, bars, s) { broken(c, 3, bars[3], inside(s), Math.max(quick(c, 110), c.BT % 3 ? c.BT >> 1 || 1 : c.BT / 3), b => (b - s.from) % 4 > 1); },
    runs(c, bars, s) { broken(c, 3, bars[3], inside(s), quick(c, 95), () => true); },
    swaps(c, bars, s) {
      const H = hand(c, 3);
      for (const b of inside(s)) {
        const l = line(bars[3][b]); if ((b - s.from) % 4 === 0) continue;
        const was = l.map(x => x.n);
        l.forEach((x, i) => {
          if (!i || i + 1 >= l.length || x.s % c.BT === 0 || c.starts.includes(x.s)) return;
          const from = was[i - 1], to = was[i + 1], near = Math.abs(H.steps(from, x.n)) < 2, up = Math.sign(x.n - from), on = Math.sign(to - from);
          const n = !up ? H.step(from, on || 1) : !on ? H.step(from, near ? -up : up) : near && up === on ? H.step(from, -up) : near ? x.n : H.step(from, on);
          if (H.fits(n)) x.n = n;
        });
      }
    },
    octaves(c, bars, s) {
      const [lo, hi] = c.range(3);
      for (const b of inside(s)) for (const x of line(bars[3][b])) {
        const n = [x.n - 12, x.n + 12].find(q => q >= lo && q <= hi); if (x.s % c.BT || n == null) continue;
        if (!bars[3][b].some(y => y.s === x.s && y.n === n)) bars[3][b].push({ ...x, n, v: Math.max(20, x.v - 10) });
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
      const H = hand(c, 1);
      for (const b of inside(s)) if ((b - s.from) % 4 === 3) {
        const row = byStep(bars[1][b]), at = [...new Set(row.map(x => x.s))]; let n = row[0]?.n;
        row.forEach(x => { x.g = 0; });
        for (const q of at) for (const x of row.filter(y => y.s === q)) {
          if (q !== at[0]) { const P = H.pcs(b, q); let up = n + 1; while (!P.includes(mod(up, 12))) ++up; n = up <= H.hi ? up : H.near(P[0], H.lo + 6); }
          x.n = n;
        }
      }
    },
    replies(c, bars, s) { reply(c, bars, s, 1); },
    tune(c, bars, s) {
      const [lo, hi] = c.range(1);
      for (const b of inside(s)) {
        const l = line(bars[3][b]), k = (b - s.from) % 4; if (!l.length || k === 3) continue;
        let by = 0; const top = Math.max(...l.map(x => x.n)); while (top + by > hi) by -= 12;
        const low = l.map(x => ({ ...x, n: x.n + by })); if (low.some(x => x.n < lo)) continue;
        bars[1][b] = low; bars[3][b] = [];
      }
    },
  },
  chords: {
    room(c, bars, s) {
      for (const b of inside(s)) {
        const tune = line(bars[3][b]), on = new Set(tune.map(x => x.s)), half = Math.max(1, c.BT >> 1);
        if (tune.length < c.N / c.BT) continue;
        const kept = bars[2][b].filter(x => x.s === 0 || ![...on].some(t => Math.abs(t - x.s) < half));
        if (kept.length) bars[2][b] = kept;
      }
    },
    higher(c, bars, s) {
      const hi = c.range(2)[1];
      for (const b of inside(s)) for (const q of new Set(bars[2][b].map(x => x.s))) {
        const l = bars[2][b].filter(x => x.s === q).sort((x, y) => x.n - y.n);
        if (l.length > 1 && l[0].n + 12 <= hi && !l.some(x => x.n === l[0].n + 12)) l[0].n += 12;
      }
    },
    counter(c, bars, s) {
      const own = c.company('counter', bars, c.range(2));
      for (const b of inside(s)) {
        const first = bars[2][b].filter(x => x.s === 0).map(x => ({ ...x, l: Math.min(x.l, c.BT) })), mine = own[b] || [];
        if (mine.length) bars[2][b] = byStep([...first.filter(x => !mine.some(y => y.s === x.s && y.n === x.n)), ...mine]);
      }
    },
    replies(c, bars, s) { reply(c, bars, s, 2); },
    swaps: asTune('swaps'), divisions: asTune('divisions'), runs: asTune('runs'),
  },
  drums: {
    lifts(c, bars, s) {
      const [KICK, SNARE] = [0, 1];
      for (const b of inside(s)) {
        if ((b - s.from) % 8 !== 7 || !bars[0][b].length) continue;
        const back = bars[0][b].some(x => x.n === 2) ? 2 : SNARE, from = c.N - c.BT;
        bars[0][b] = bars[0][b].filter(x => x.n !== KICK || !x.s);
        for (let q = from; q < c.N; ++q) if (!bars[0][b].some(x => x.s === q && x.n === back)) bars[0][b].push({ s: q, n: back, l: 1, v: 62 + (q - from) * 9, o: 0 });
        byStep(bars[0][b]);
      }
    },
  },
};
/** the tune by an octave, where all of it is in the player's reach */
function shift(c, bars, s, by) {
  const [lo, hi] = c.range(3), l = inside(s).flatMap(b => bars[3][b]);
  if (l.every(x => x.n + by >= lo && x.n + by <= hi)) l.forEach(x => { x.n += by; });
}
/** the bass on its way: by step over the last two beats before a new chord, in the bars asked for; `on`: through the chord's notes before that */
function walk(c, bars, s, which, on = false) {
  const H = hand(c, 1), beats = c.N / c.BT, unit = beats < 3 ? c.BT / 2 : c.BT, two = c.N - 2 * unit;
  for (const b of inside(s)) {
    const row = byStep(bars[1][b]); if (!row.length || !c.H[b + 1] || !which(b - s.from)) continue;
    const now = H.pcs(b, two), to = H.pcs(b + 1, 0), first = row[0]; if (!now.length || !to.length) continue;
    if (now[0] !== to[0]) {
      const goal = H.near(to[0], first.n), up = first.n < goal ? 1 : -1, way = [H.step(goal, -2 * up), H.step(goal, -up)];
      if (!way.every(H.fits)) continue;
      bars[1][b] = kept(row, two).concat(way.map((n, i) => ({ ...first, s: two + i * unit, n, l: unit, v: first.v - 6 + 3 * i, o: 0 })));
    } else if (on && (b - s.from) % 2) {
      const third = H.pcs(b, 0)[1], n = H.near(third, first.n), between = H.step(n, n > first.n ? -1 : 1);
      bars[1][b] = kept(row, two).concat([n, between].map((q, i) => ({ ...first, s: two + i * unit, n: q, l: unit, v: first.v - 6, o: 0 })));
    }
  }
}
/** a player's bar up to a step, what sounds there let go */
const kept = (row, till) => row.filter(x => x.s < till).map(x => ({ ...x, l: Math.min(x.l, till - x.s) }));
/** where the tune breathes, the end of what it said, by another player, down on the chord */
function reply(c, bars, s, m) {
  const own = c.company('answers', bars, c.range(m));
  for (const b of inside(s)) {
    const mine = byStep((own[b] || []).slice()); if (!mine.length || !bars[3][b].length) continue;
    bars[m][b] = byStep([...kept(bars[m][b], mine[0].s), ...mine]);
  }
}

/** the four's bars, each part changed where it comes back. The tune last, so that the others answer what was written */
function play(bars, returns, c) {
  const was = bars.map(l => l.map(b => (b || []).map(x => ({ ...x })))), told = [];
  for (const m of [0, 2, 1, 3]) {
    const words = returns[SEATS[m]]; if (!words) continue;
    for (const s of again(was[m], c.secs, m === 3)) {
      const way = wordFor(words, s.nth); if (!way) continue;
      for (const q of [0, 1, 2, 3]) for (const b of inside(s)) bars[q][b] = (bars[q][b] || []).map(x => ({ ...x }));   // (bars may be shared)
      DO[SEATS[m]][way](c, bars, s, m); told.push({ seat: SEATS[m], from: s.from, bars: s.n, way });
    }
  }
  return told;
}
/** a player's bars beside the four: another of the ways it knows, where it comes back, or its tune changed as the lead would. make(way) is
 * all its bars that way, where it has such ways; m: the seat of the four whose range it has; tune: the tune he follows, whose returns are his */
function beside(own, words, c, m, make, tune) {
  const made = new Map(), out = own.map(b => (b || []).map(x => ({ ...x }))), secs = c.secs;
  for (const s of again(tune || own, secs, m === 3)) {
    const way = wordFor(words, s.nth); if (!way) continue;
    if (Object.hasOwn(DO.lead, way)) { const four = [[], [], [], []]; four[m] = out; asTune(way)(c, four, s, m); continue; }
    if (!make) continue;
    if (!made.has(way)) made.set(way, make(way));
    for (const b of inside(s)) out[b] = made.get(way)[b] || [];
  }
  return out;
}

// ---- the harmony, before a note is written over it. A drone never comes here (stellate.js)
/** a chord on a degree of the mode (0 to 6), as full as the one it stands for; major: whatever the key says */
function chordOn(h, r, major) {
  const M = h.mode, on = i => M[mod(r + i, M.length)], full = h.pc.length > 3;
  return major ? [on(0), mod(on(0) + 4, 12), mod(on(0) + 7, 12)].concat(full ? [mod(on(0) + 10, 12)] : []) : [on(0), on(2), on(4)].concat(full ? [on(6)] : []);
}
/** the whole bar on one chord, or (half) its second half */
function put(h, r, { half = false, major = false } = {}) {
  const pc = chordOn(h, r, major);
  if (half) Object.assign(h, { r2: r, split: true, pc2: pc }); else Object.assign(h, { r, r2: r, split: false, pc, pc2: pc });
  if (!half) { delete h.a; delete h.q; } delete h.a2; delete h.q2;
}
const plainBar = h => h && !h.split && !h.a && h.mode.length === 7;
const HARMONY = {
  /** home and the fourth give way to the chord a third under them, in the second half of each phrase */
  relative(H, s) {
    let end = s.bars - 1; const last = H[s.start + end].r; while (end > 0 && H[s.start + end].r === last) --end;   // (it ends where it ended)
    for (let k = 0; k <= end; ++k) { const h = H[s.start + k]; if (k % 4 > 1 && plainBar(h) && (h.r === 0 || h.r === 3)) put(h, mod(h.r - 2, 7)); }
  },
  /** the last four bars go down by step from home to the fifth, and wait there */
  descends(H, s) { if (s.bars < 8 || !plainBar(H[s.start])) return; [0, 6, 5, 4].forEach((r, i) => put(H[s.start + s.bars - 4 + i], r, { major: r === 4 })); },
  /** each new chord through the chord a fifth over it, in the half bar before */
  leaned(H, s) {
    for (let k = 1; k < s.bars; ++k) {
      const h = H[s.start + k], to = H[s.start + k + 1]; if (!to || !plainBar(h) || k % 2 === 0) continue;
      const r = mod(to.r + 4, 7); if (to.a || to.r === h.r || r === h.r || mod(h.mode[r] - h.mode[to.r], 12) !== 7) continue;
      put(h, r, { half: true, major: true });
    }
  },
};
WAYS.harmony = {
  relative: 'Home and the fourth give way to the chord a third below, in the second half of each phrase',
  descends: 'The last four bars step down from home to the fifth',
  leaned: 'Each new chord comes through the one a fifth above it',
};
/** how often the chords of each section have been before, whatever the section is called: a second part on the chords of the first counts */
function sectionsAgain(H, secs) {
  const roots = s => Array.from({ length: s.bars }, (_, k) => H[s.start + k].r + '/' + H[s.start + k].r2), nth = secs.map(() => 0);
  secs.forEach((s, i) => {
    if (THIN.includes(s.role)) return; const l = roots(s);
    for (let j = i - 1; j >= 0; --j) { if (THIN.includes(secs[j].role)) continue; const m = roots(secs[j]), n = Math.min(l.length, m.length); if (l.slice(0, n).filter((x, k) => x === m[k]).length >= n * 0.7) { nth[i] = nth[j] + 1; return; } }
  });
  return nth;
}
/** the chords where the music comes back (returns.harmony), and the way there (returns.turn: the bar before leads to it, its
 * second half on the chord a fifth over what follows). H is changed */
function harmonised(H, secs, returns) {
  const nth = sectionsAgain(H, secs), first = secs.map(s => ({ ...H[s.start] }));
  secs.forEach((s, i) => { const way = nth[i] && wordFor(returns.harmony, nth[i]); if (way && !s.own?.chords) HARMONY[way](H, s); });
  if (returns.turn) secs.forEach((s, i) => {
    const next = secs[i + 1], h = next && H[next.start - 1]; if (!nth[i + 1] || THIN.includes(s.role) || s.own?.key !== next.own?.key || !plainBar(h)) return;
    const r = mod(first[i + 1].r + 4, 7); if (h.r !== r && mod(h.mode[r] - first[i + 1].pc[0], 12) === 7) put(h, r, { half: true, major: true });
  });
  return H;
}

/** the ways of a tune that any player who has one can take */
const TUNE = { swaps: WAYS.lead.swaps, divisions: WAYS.lead.divisions, runs: WAYS.lead.runs };

const Returns = { WAYS, TUNE, again, play, beside, harmonised, wordFor };
root.S88Returns = Returns;
if (typeof module !== 'undefined') module.exports = Returns;
})(typeof window !== 'undefined' ? window : globalThis);
