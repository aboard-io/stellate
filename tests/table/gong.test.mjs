// The gong and the water (ui/table/things/gong, src/stellate88/table/Gong.h).
//   node tests/table/gong.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, table, change, peak, rms, engine, T, SR } from './harness.mjs';

standard('gong', { note: null, silent: {}, edge: 25 }); // (a beater let go is meant to be heard: its dial has an edge)

const K = T.kind('gong'), v = (id, x) => T.asked(T.dial(K, id), x), set = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, v(k, x)]));
/** the strongest tone between two pitches in a second of it, by trying every fifth of a semitone */
const tone = (b, from, lo, hi) => { let best = [0, 0]; for (let f = lo; f < hi; f *= 2 ** (1 / 60)) { let a = 0, c = 0; for (let i = 0; i < 24000; i += 4) { const w = 0.5 - 0.5 * Math.cos(i / 24000 * 6.28318), x = b.L[Math.round(from * SR) + i]; a += x * w * Math.cos(6.283185307 * f * i / SR); c += x * w * Math.sin(6.283185307 * f * i / SR); } if (Math.hypot(a, c) > best[1]) best = [f, Math.hypot(a, c)]; } return best[0]; };
test('let down into the water while it rings, its note goes down with it, and comes back', async () => {
  const s = table([['gong', 0, 0, set({ UP: 100, OCTAVE: 3 })]], [], { from: 'KEYS', bars: 16 }), e = await start(s, { notes: [[0, 60, 1]] }), dry = e.render(1.5); change(e, T.acts.set(s, { slot: 0, key: 'UP', value: 50 })); e.render(1); const wet = e.render(0.8);
  change(e, s); e.render(1); const back = e.render(0.8), a = tone(dry, 0.6, 75, 140), b = tone(wet, 0.1, 75, 140), c = tone(back, 0.1, 75, 140);
  assert(b < a * 0.93, `${a.toFixed(1)} Hz goes to ${b.toFixed(1)}`); assert(Math.abs(c / a - 1) < 0.04, 'and back to ' + c.toFixed(1));
});
test('under water it is still sooner', async () => {
  const left = async UP => { const b = (await start(table([['gong', 0, 0, set({ UP })]], [], { from: 'KEYS' }), { notes: [[0, 60, 1]] })).render(3); return rms(b, 2 * SR, 3 * SR) / rms(b, 0, SR); }; assert(await left(0) < 0.3 * await left(100));
});
test('the beater drawn back and let go strikes it once', async () => {
  const s = table([['gong', 0, 0, {}]]), e = await start(s); assert(peak(e.render(0.5)) < 1e-6); change(e, T.acts.set(s, { slot: 0, key: 'HAND', value: 90 })); assert(peak(e.render(0.5)) < 1e-6, 'silent while it is held'); change(e, s); assert(peak(e.render(1)) > 0.05);
});
test('a belt strikes it once to four times a turn', async () => {
  const n = async STROKES => { const e = await engine(), s = table([['mainspring', 0, 0, { TICK: 0 }], ['gong', 60, 0, set({ STROKES })]], [[0, 0, 1, 0, 100, 1]], { bars: 8 }); return e.call('tabletopHits', T.spec(s, { bpm: 120 }), 1, 0, 128, 120, -1).length / 3; };
  const one = await n(1), three = await n(3); assert(one >= 11 && one <= 13, "twelve turns: " + one); assert(three >= 34 && three <= 39, 'three to a turn: ' + three);
});
