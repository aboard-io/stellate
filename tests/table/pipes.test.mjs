// The singing pipes (ui/table/things/pipes, src/stellate88/table/Pipes.h).
//   node tests/table/pipes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, table, rms, T, SR } from './harness.mjs';

standard('pipes', { note: null, silent: { HEAT: 0 } });

const K = T.kind('pipes'), v = (id, x) => T.asked(T.dial(K, id), x), set = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, v(k, x)]));
const sec = (b, a, z) => rms(b, Math.round(a * SR), Math.round(z * SR));
test('a low flame is silent, a high one makes it sing by itself, and louder is not without end', async () => {
  const at = async HEAT => (await start(table([['pipes', 0, 0, set({ HEAT })]]))).render(6), low = await at(15), mid = await at(75), most = await at(100);
  assert(sec(low, 4, 6) < 0.002, 'low: ' + sec(low, 4, 6)); assert(sec(mid, 4, 6) > 0.03, 'it sings: ' + sec(mid, 4, 6)); assert(sec(most, 4, 6) < 2 * sec(mid, 4, 6)); assert(sec(mid, 0, 0.1) < 0.2 * sec(mid, 4, 6), 'it grows');
});
test('a screen on a belt lets them sing in turn', async () => {
  const s = SCREEN => table([['mainspring', -40, 0, { TICK: 0 }], ['pipes', 0, 0, set({ SCREEN, HEAT: 95 })]], [[0, 0, 1, 0, 100, 1]], { bars: 16 }), most = async SCREEN => { const e = await start(s(SCREEN)); const n = []; for (let i = 0; i < 40; ++i) { e.render(0.1); const t = e.status().tabletop.things[1].slice(3, 7); n.push(t.filter(h => h > 0.4).length); } return n; };
  const none = await most(0), one = await most(1); assert(none.slice(10).every(n => n >= 3), none.join()); assert(one.every(n => n <= 2) && one.some(n => n === 1), one.join());
});
test('a key lights the pipe that is nearest, only while it is held', async () => {
  const s = table([['pipes', 0, 0, set({ KEYS: 1, HEAT: 95, TUNED: 0, OCTAVE: 4 })]], [], { from: 'KEYS' }), e = await start(s, { notes: [[8, 62, 16]] }), b = e.render(6);
  assert(sec(b, 0, 0.9) < 1e-4, 'dark before'); assert(sec(b, 2, 3) > 0.01, 'it sings: ' + sec(b, 2, 3)); assert(sec(b, 5, 6) < 0.05 * sec(b, 2, 3), 'and stops');
});
test('water puts the flames out', async () => {
  const s = table([['pipes', 0, 0, set({ HEAT: 90 })]]), dry = (await start(s)).render(3), wet = (await start(T.acts.pour(s, { x: 0, y: 0, grams: 60 }))).render(3); assert(sec(wet, 2, 3) < 0.3 * sec(dry, 2, 3), `${sec(wet, 2, 3)} ${sec(dry, 2, 3)}`);
});
