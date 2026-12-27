// Every thing on the Table, hit by every machine there is (docs/TABLE-THINGS.md, "A blow"): none may break the engine, or be louder than it may.
//   node tests/table/blows.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { start, table, peak, rms, T } from './harness.mjs';
import { PLACES } from './machines.mjs';

const MACHINES = ['axe', 'anvil', 'boot', 'mallets', 'tuner'], HEADS = 5;
const set = (kind, o) => { const k = T.kind(kind); return Object.fromEntries(Object.entries({ EVERY: 0, REACH: kind === 'boot' ? 44 : 50, NOISE: 0, TOE: 0, ...o }).filter(([id]) => T.dial(k, id)).map(([id, v]) => [id, T.asked(T.dial(k, id), v)])); };
const round = (kind, head) => { // the five stand about it, each looking at its middle
  const five = MACHINES.map((m, i) => { const a = i * 72 * Math.PI / 180, r = m === 'boot' ? 46 : 50; if (kind === 'piano') { const [x, y, turn, far] = PLACES[m]; return [m, m === 'mallets' ? 4 : x, m === 'mallets' ? 64 : y, set(m, { FORCE: 1500, HIGH: 62, WEIGHT: 40, TWIST: 3, HEADS: head, OCTAVE: 4, REACH: far }), turn]; } return [m, -r * Math.cos(a), -r * Math.sin(a), set(m, { FORCE: 1500, HIGH: 62, WEIGHT: 40, TWIST: 3, HEADS: head, OCTAVE: 4 }), i * 72]; });
  const k = T.kind(kind), s = table([[kind, 0, 0], ['out', 190, 0], ...five], k.outs.length ? [[0, 0, 1, 0]] : [], { from: 'KEYS', bars: 8 }); return T.state({ ...s, things: s.things.map(t => (t.kind === 'mallets' ? { ...t, pins: [[0, 6], [2, 56], [4, 94], [6, 31]] } : t)) });
};
for (const [i, k] of T.THINGS.entries()) if (k.id !== 'in' && k.id !== 'out') test(k.id + ': hit by all five', async () => {
  const e = await start(round(k.id, i % HEADS), { note: null }), b = e.render(4.5), p = peak(b); assert(p < 3.9, 'its peak is ' + p); assert(Number.isFinite(rms(b)));
  assert(e.status().tabletop.things.every(t => t.every(v => v == null || Number.isFinite(v))), 'and every number it tells is one');
});
