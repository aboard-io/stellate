// The waltz that ends in ruin (ui/table/things/mallets/start.json): its roll never plays the C it is on the way to, the piano goes
// in steps, and the last thing heard is that C, on the one string nothing has touched.
//   S88_ENGINE_DIR=build/mine node --test tests/table/ruin.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { start, T, rms, SR } from './harness.mjs'; import { beside, worn as every } from './machines.mjs';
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

test('a round that is played into, and one that is jumped into, are ruined alike', async () => {
  const s = T.state({ ...beside('axe', { EVERY: 0 }), bars: 8 }), go = async (from, secs) => { const e = await start(s, { note: null, bars: 32, bpm: 120, from }); e.render(secs); return e; };
  const lost = e => every(e).filter(q => /^(string|hammer|key|damper)/.test(q[0])).length; // (one stroke puts every string a few cents out: what is gone is counted)
  const first = await go(0, 15.9); const had = lost(first); assert(had > 0, 'the first round hurts it'); first.render(0.3); assert(lost(first) < had / 2, `and the second begins whole, but for the stroke on its first beat: ${lost(first)} of ${had}`); first.render(15.3);
  const there = await go(8, 15.5); assert(every(there).length > 0); assert.deepEqual(every(first), every(there));
});
test('a loose axe that strikes before the first bar keeps to its rail', async () => {
  const e = await start(beside('axe', { EVERY: 33, AT: 96, LOOSE: 100, STEP: 100 }), { note: null }); let out = 0; for (let i = 0; i < 40; ++i) { e.render(0.1); out = Math.max(out, Math.abs(e.status().tabletop.things[1][3 + 7])); } assert(out <= 11.01, String(out));
});
test('every mallet of the waltz that has a pin comes down on its own note', async () => {
  const w = T.state(T.START.find(x => x.id === 'ruin')), e = await start(w, { note: null, bars: 64, bpm: 85 }); e.render(0.05); const own = [...new Set(w.things.find(t => t.slot === 8).pins.map(p => Math.floor(p[1] / 100 * 8 - 0.005)))], told = e.status().tabletop.things[8].slice(3);
  for (const k of own) { const aside = (told[3 + k] >> 14 & 255) / 2 - 64; assert(Math.abs(aside - (k - 3.5) * 2.6) > 0.6, `mallet ${k} found none`); }
});
