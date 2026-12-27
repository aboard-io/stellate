// The waltz that ends in ruin (ui/table/things/mallets/start.json): its roll never plays the C it is on the way to, the piano goes
// in steps, and the last thing heard is that C, on the one string nothing has touched.
//   S88_ENGINE_DIR=build/mine node --test tests/table/ruin.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { start, T, rms, SR } from './harness.mjs';
const p = T.START.find(x => x.id === 'ruin'), s = T.state(p), HOME = 72;
const from = bar => start(s, { note: null, bars: 64, bpm: p.brings.bpm, from: bar }), left = e => { const l = e.call('tabletopWorn', 0, 0, 0), n = {}; for (let i = 0; i < l.length; i += 3) (n[T.WORN[l[i]]] = n[T.WORN[l[i]]] || {})[l[i + 1]] = l[i + 2]; return n; };
const much = ({ L }, hz, a, b) => { let re = 0, im = 0; const i = Math.round(a * SR), n = Math.round((b - a) * SR); for (let k = 0; k < n; ++k) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * k / n), t = 2 * Math.PI * hz * k / SR; re += w * L[i + k] * Math.cos(t); im += w * L[i + k] * Math.sin(t); } return Math.hypot(re, im) * 4 / n; };

test('the roll goes everywhere but home', () => { const n = s.things[0].roll.notes; for (let i = 0; i < n.length; i += 4) assert.notEqual(n[i + 1], HOME); assert(n.length > 4000); });
test('every machine stands where it was put, and the belts take them round', () => {
  for (const q of p.things) { const t = T.at(s, q.slot); assert(Math.hypot(t.x - q.x, t.y - q.y) < 0.1, `the ${q.kind} was pushed aside`); }
  const g = T.trains(s); for (const i of [4, 6]) assert(g[i].root === g[2].root && !g[i].jam, 'thing ' + i);
});
test('it is whole, then less so, and one string is spared', async () => {
  const [a, b, c] = await Promise.all([1, 24, 58].map(from)); for (const e of [a, b, c]) e.render(0.5);
  const n = [a, b, c].map(left), gone = q => Object.keys(q.string || {}).length;
  assert.equal(gone(n[0]), 0); assert(gone(n[1]) > 5 && gone(n[2]) > gone(n[1]), JSON.stringify(n.map(gone))); for (const [i, v] of Object.entries(n[1].leg || {})) assert(n[2].leg?.[i] >= v, 'leg ' + i); assert(n[2].crack);
  for (const k of ['string', 'hammer']) assert(!(n[2][k] || {})[HOME], k + ' of the last note'); assert(!(n[2].fray?.[HOME] > 2), 'and it is not frayed');
});
test('silence, and then home', async () => {
  const e = await from(61), bar = 16 * 60 / 85 / 4, q = e.render(3 * bar - 0.2), at = 0.95 * bar; // (the mallet comes down just before bar 62)
  const still = rms(q, 0, Math.round(0.8 * bar * SR)), note = rms(q, Math.round(at * SR), Math.round((at + 1) * SR)); assert(note > 5 * still, `${note} after ${still}`);
  const c = much(q, 523.6, at + 0.3, at + 1.3); for (const hz of [494, 554, 659, 440, 392]) assert(c > 12 * much(q, hz, at + 0.3, at + 1.3), hz + ' Hz');
});
