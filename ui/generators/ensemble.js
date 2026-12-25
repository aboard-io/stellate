// @ts-nocheck
// STELLATE 88: how players share the music, where it is not a tune over chords. These work on bars already written, notes
// in and notes out, so any player's part may go through them:
//   varied     one tune at the same time in another player's own way (heterophony)
//   timeline   onsets drawn to a bell's pattern that everyone follows
//   turns      a leader's bars and the group's, in turn (call and response); refrain is what the group sings
//   seated     who is in a section, where it names its players
//   pace       a section's own speed, as points of the song's tempo
(function (root) {
'use strict';
const { dice } = root.S88Generators || require('./core.js');
const mod = (a, n) => ((a % n) + n) % n;
const secAt = (secs, b) => secs.find(s => b >= s.start && b < s.start + s.bars) || secs[0];
const alone = l => (l || []).filter((x, i) => !l.some((y, k) => y.s === x.s && (y.n > x.n || (y.n === x.n && k < i)))).sort((a, b) => a.s - b.s);

/** a tune in another player's way: the strong notes together, the rest left out, filled, turned or a little late, the
 * same way each time the same bar comes back. c: {seed, bars: the tune's bars, N, BT, scale, key, range} */
function varied(c) {
  const [lo, hi] = c.range, all = c.bars.flatMap(b => alone(b)), mean = all.length ? all.reduce((a, x) => a + x.n, 0) / all.length : 60, lift = Math.round(((lo + hi) / 2 - mean) / 12) * 12;
  const fit = n => { while (n < lo) n += 12; while (n > hi) n -= 12; return n; };
  const step = (n, d) => { for (let k = 0; k < 6; ++k) { n += d; if (c.scale.includes(mod(n - c.key, 12))) break; } return n; };
  return c.bars.map(bar => { const l = alone(bar), out = [];
    l.forEach((x, i) => { const r = dice(c.seed + ' vary ' + l.map(y => y.s + '.' + mod(y.n, 12)).join() + i), beat = x.s % c.BT === 0, next = l[i + 1], n = fit(x.n + lift), v = Math.round(x.v * 0.84), way = r();
      const put = (s, len, m, soft = 0) => { if (s < c.N && len > 0) out.push({ s, n: fit(m), l: len, v: Math.max(20, v - soft), o: Math.min(40, 6 + Math.floor(r() * 16)) }); };
      if (!beat && x.l <= 2 && way < 0.3 && i) return;   // (a passing note this player leaves to the other)
      if (x.l >= c.BT && way < 0.45) { const d = Math.max(1, c.BT >> 1), to = next ? next.n + lift : n; put(x.s, x.l - d, n); put(x.s + x.l - d, d, to === n || Math.abs(to - n) > 5 ? step(n, r() < 0.6 ? 1 : -1) : step(n, Math.sign(to - n)), 10); return; }
      if (x.l >= 2 * c.BT && way < 0.75) { const d = Math.max(1, c.BT >> 1); for (let k = 0; k * d < x.l; ++k) put(x.s + k * d, d, k % 4 === 1 ? step(n, 1) : k % 4 === 3 ? step(n, -1) : n, k ? 8 : 0); return; }
      if (x.l >= 2 && way > 0.88) { put(x.s, 1, step(n, 1), 14); put(x.s + 1, x.l - 1, n); return; }
      put(x.s, x.l, n); });
    return out.sort((a, b) => a.s - b.s); });
}
/** a player's bars drawn to a timeline: a note a step from one of its strokes moves onto it, follow times in a hundred */
function timeline(bars, t, c) {
  const steps = t.steps || [], N = c.N, round = Math.max(1, Math.ceil((Math.max(0, ...steps) + 1) / N)), follow = (t.follow ?? 70) / 100, near = c.BT > 3 ? 2 : 1;
  if (!steps.length || !follow) return bars;
  return bars.map((bar, b) => { const own = steps.filter(s => Math.floor(s / N) === b % round).map(s => s % N), moved = new Map(), taken = new Set((bar || []).map(x => x.s).filter(s => own.includes(s)));
    for (const s of [...new Set((bar || []).map(x => x.s))].sort((x, y) => x - y)) { if (own.includes(s)) continue;
      const to = own.filter(q => Math.abs(q - s) <= near && !taken.has(q)).sort((x, y) => Math.abs(x - s) - Math.abs(y - s))[0];
      if (to != null && dice(c.seed + ' line ' + b % (4 * round) + ' ' + s)() < follow) { moved.set(s, to); taken.add(to); } }
    if (!moved.size) return bar;
    const l = bar.map(x => moved.has(x.s) ? { ...x, s: moved.get(x.s) } : x).sort((x, y) => x.s - y.s || x.n - y.n), at = [...new Set(l.map(x => x.s))];
    return l.map(x => { const next = at[at.indexOf(x.s) + 1] ?? N; return { ...x, l: Math.max(1, Math.min(x.l, next - x.s)) }; }); });
}
const TURNED = ['VERSE', 'CHORUS', 'HEAD', 'DROP', 'BRIDGE'];
/** whether bar b is the group's, not the leader's. turns: [the leader's bars, the group's] */
const replying = (turns, secs, b) => { const s = secAt(secs, b); return !!turns && TURNED.includes(s.role) && (b - s.start) % (turns[0] + turns[1]) >= turns[0]; };
/** the group's bars: one short answer made once for the song, from the leader's first call, and sung the same each time */
function refrain(c) {
  // (the song has made it already: this player's own octave of it)
  if (c.made) { const [lo, hi] = c.range; return c.made.map((l, b) => replying(c.turns, c.secs, b) ? l.map(x => { let n = x.n; while (n > hi) n -= 12; while (n < lo) n += 12; return { ...x, n }; }) : []); }
  const turns = c.turns || [2, 2], [lo, hi] = c.range, r = dice(c.seed + ' refrain'), mid = Math.round((lo + hi) / 2), out = c.bars.map(() => []);
  const inKey = n => c.scale.includes(mod(n - c.key, 12)), step = (n, by) => { let k = Math.abs(by); const d = Math.sign(by); while (k) { n += d; if (inKey(n)) --k; } return n; };
  let home = mid - mod(mid - c.key, 12); while (home < lo) home += 12;
  const first = c.bars.findIndex((b, i) => alone(b).length > 1 && !replying(turns, c.secs, i)), call = first < 0 ? [] : alone(c.bars[first]);
  // two bars at most, then again: the call's rhythm, simpler, falling to the home note
  const len = Math.min(2, turns[1]), start = [2, 3, 4][Math.floor(r() * 3)], line = [];
  for (let b = 0; b < len; ++b) { const at = (b ? c.starts : [...new Set(call.map(x => x.s).filter(s => s % (c.BT > 3 ? 2 : 1) === 0))].slice(0, 5)), l = at.length > 1 ? at : c.starts; l.forEach((s, i) => line.push({ b, s, l: (l[i + 1] ?? c.N) - s })); }
  const n = line.length; line.forEach((x, i) => { x.n = i === n - 1 ? home : step(home, Math.max(0, Math.round(start * (1 - i / Math.max(1, n - 1)) + (i % 2 ? 1 : 0)))); });
  for (let b = 0; b < c.total; ++b) { if (!replying(turns, c.secs, b)) continue; const s = secAt(c.secs, b), k = ((b - s.start) % (turns[0] + turns[1]) - turns[0]) % len; for (const x of line) if (x.b === k) out[b].push({ s: x.s, n: x.n > hi ? x.n - 12 : x.n, l: x.l, v: 88 }); }
  return out;
}
/** a player's bars with those of the sections it is not in left empty. name: drums, bass, chords, lead or a seat */
const seated = (bars, secs, name) => secs.some(s => s.with) ? bars.map((b, i) => { const s = secAt(secs, i); return s.with && !s.with.includes(name) ? [] : b; }) : bars;
/** the sections' own speeds as [bar, factor] points, straight from one to the next, or null */
const pace = secs => !secs.some(s => s.tempo) ? null : secs.flatMap(s => { const [a, z] = [].concat(s.tempo || 100).map(x => x / 100); return [[s.start, a], [s.start + s.bars - 0.01, z ?? a]]; });

const API = { varied, timeline, replying, refrain, seated, pace };
root.S88Ensemble = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
