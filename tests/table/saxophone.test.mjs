// The alto saxophone and the water in its bow (ui/table/things/saxophone, src/stellate88/table/Saxophone.h, Reed.cpp, Deeds.h).
//   node tests/table/saxophone.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { T, table, standard, start, peak, note, near, level, instrument, rms, db, SR } from './harness.mjs';

standard('saxophone', { note: 61, silent: {}, air: true, edge: 12, near: 0.01 });
const horn = instrument('saxophone'), told = e => e.status().tabletop.things[0].slice(3), hz = n => 440 * 2 ** ((n - 69) / 12);
const go = async (o, lies, n = 61, v = 100) => { const b = (await start(horn(o, lies), { notes: [[0, n, 32, v]] })).render(1.4); return [note(b, 1), level(b), b]; };
/** how loud its partials are (amplitudes, the first one first), each looked for a little about its place */
const partials = (b, f, many = 24, from = 0.8, n = 12288) => Array.from({ length: Math.min(many, Math.floor(15000 / f)) }, (_, i) => {
  let most = 0; for (const off of [-0.006, -0.003, 0, 0.003, 0.006]) { let c = 0, s = 0; const w0 = 2 * Math.PI * f * (i + 1) * (1 + off) / SR, o = Math.round(from * SR); for (let j = 0; j < n; j += 1) { const w = (0.5 - 0.5 * Math.cos(2 * Math.PI * j / n)) * b.L[o + j]; c += w * Math.cos(w0 * j); s += w * Math.sin(w0 * j); } most = Math.max(most, 4 * Math.hypot(c, s) / n); } return most;
});
const middle = h => h.reduce((s, a, i) => s + a * (i + 1), 0) / h.reduce((s, a) => s + a, 0);

test('it is in tune, low and high', async () => { await Promise.all([49, 53, 58, 61, 64, 65, 69, 73, 77, 81].map(async n => near((await go({}, [], n))[0], n, 0.15, 'note ' + n))); });
test('it is a cone: its second partial is there, and a clarinet\'s is not', async () => {
  const clarinet = instrument('clarinet'); for (const n of [52, 57]) { const two = async h => { const p = partials((await start(h(), { notes: [[0, n, 32, 100]] })).render(1.4), hz(n), 4); return db(p[1] / p[0]); }, [sax, cl] = await Promise.all([two(horn), two(clarinet)]); assert(sax > -10 && sax > cl + 10, `${n}: ${sax.toFixed(1)} and ${cl.toFixed(1)}`); }
});
test('it overblows at the octave: the same fingers and the octave key, and the same hole', async () => {
  const at = async n => { const e = await start(horn(), { note: n }); e.render(0.6); return told(e); }; for (const n of [53, 58, 60]) { const [a, b] = await Promise.all([at(n), at(n + 12)]); assert.equal(b[0], a[0] | 1); near(b[9], a[9], 0.01); }
});
test('louder is brighter, and soft and low is subtone: nearly round', async () => {
  for (const n of [52, 56]) { const [soft, loud] = (await Promise.all([30, 115].map(v => go({}, [], n, v)))).map(q => middle(partials(q[2], hz(n)))); assert(loud > soft * 1.5, `${n}: ${soft.toFixed(1)} then ${loud.toFixed(1)}`); assert(soft < 4, 'round: ' + soft); }
});
test('growl puts the player\'s voice between the partials', async () => {
  const between = async GROWL => { const [, , b] = await go({ GROWL }), n = 16384, f = hz(61); let on = 0, off = 0; for (let k = 2; k < 40; ++k) for (const [q, add] of [[k * f / 4, 1]]) { let c = 0, s = 0; for (let j = 0; j < n; ++j) { const w = (0.5 - 0.5 * Math.cos(2 * Math.PI * j / n)) * b.L[SR * 0.8 + j], a = 2 * Math.PI * q * j / SR; c += w * Math.cos(a); s += w * Math.sin(a); } const e = c * c + s * s; if (k % 4) off += e; else on += e; } return 10 * Math.log10(off / on); };
  const [no, yes] = await Promise.all([between(0), between(80)]); assert(yes > no + 6, `${no.toFixed(1)} then ${yes.toFixed(1)}`);
});
// the owner's word for an earlier one was "Clicks."
test('no click where notes begin, end, are slurred or tongued: over 5 kHz no moment stands out of the notes about it', async () => {
  const w = Math.exp(-2 * Math.PI * 5000 / SR), high = x => { const y = new Float64Array(x.length), o = []; let a = 0, b = 0, c = 0; for (let i = 1; i < x.length; ++i) { a = w * (a + x[i] - x[i - 1]); c = w * (c + a - b); b = a; y[i] = c; } for (let i = 0; i + 72 < y.length; i += 72) { let s = 0; for (let k = 0; k < 72; ++k) s += y[i + k] ** 2; o.push(Math.sqrt(s / 72)); } return o; };
  const at = t => Math.round(t * SR / 72), jobs = []; for (const [a, b] of [[49, 52], [54, 61], [64, 65], [65, 64], [73, 69], [52, 76]]) for (const v of [40, 85, 120]) for (const long of [8.4, 8, 6]) jobs.push([a, b, v, long]);
  await Promise.all(jobs.map(async ([a, b, v, long]) => { const y = high((await start(horn(), { notes: [[0, a, long, v], [8, b, 8, v]] })).render(2.4).L), max = (s, t) => Math.max(...y.slice(at(s), at(t))), held = Math.max(max(0.5, 0.72), max(1.5, 1.72)); for (const [name, s, t] of [['begins', 0, 0.2], [long > 8 ? 'slurred' : long === 8 ? 'tongued' : 'after a rest', 0.74, 1.2], ['ends', 1.98, 2.35]]) assert(db(max(s, t) / held) < 6, `${a} to ${b} at ${v}, ${name}: ${db(max(s, t) / held).toFixed(1)} dB over the held notes`); }));
});
test('its pads are heard with no breath, and are far under a note', async () => { const pads = (await start(horn({ BREATH: 0, HEARS: 0 }), { notes: [[0, 49, 4], [6, 61, 4]] })).render(1.5), blown = (await go({}))[2]; assert(peak(pads) > 1e-4, 'they thud: ' + peak(pads)); assert(peak(pads) < 0.06 * peak(blown), `${peak(pads)} to ${peak(blown)}`); });
test('the lowest notes drown, for they go through the bow, and the others do not', async () => {
  const [dry, wet, high, over] = await Promise.all([go({}, [], 49), go({ WATER: 16 }, [], 49), go({}, [], 62), go({ WATER: 16 }, [], 62)]);
  const [was, is] = [dry, wet].map(q => db(partials(q[2], hz(49), 1)[0])); assert(is < was - 10, `its own pitch: ${was.toFixed(1)}, then ${is.toFixed(1)}`); assert(wet[1] < dry[1] - 3); near(over[0], high[0], 0.02, 'the high one'); near(over[1], high[1], 0.3, 'and as loud');
  const e = await start(horn({ WATER: 16, BREATH: 0 }), { note: 49 }); e.render(2); assert.equal(told(e)[7], 0, 'no breath, no bubbles'); const f = await start(horn({ WATER: 16 }), { note: 49 }); f.render(2); assert(told(f)[7] > 0, 'they come up the bell');
});
test('with a part taken off no note is lower than what is left, and a hole, a dent and a rag are heard', async () => {
  const [whole, bell, neck, hole, dent, rag] = await Promise.all([go({}, [], 49), go({ PARTS: 1 }, [], 49), go({ PARTS: 2 }, [], 49), go({}, [['hole', 10, 60]], 52), go({}, [['dent', 95, 40]], 52), go({}, [['rag', 12, 50]], 52)]), plain = await go({}, [], 52);
  assert(bell[0] > whole[0] + 1, 'no bell: ' + bell[0]); assert(neck[0] > bell[0] + 5, 'the neck: ' + neck[0]); assert(hole[0] > plain[0] + 2, 'hole: ' + hole[0]); assert(Math.abs(dent[0] - plain[0]) > 0.03 || Math.abs(dent[1] - plain[1]) > 0.5, 'dent: ' + dent.slice(0, 2)); assert(rag[1] < plain[1] - 5, 'rag: ' + rag[1]);
});
test('back to a bar in the song: the same breath, water and fingers, and as many bubbles behind it', async () => {
  const notes = [[0, 55, 78, 90], [80, 49, 80, 90]], e = await start(horn({ WATER: 16 }), { notes }); e.render(10.4); const was = told(e); e.render(3.4); e.call('locate', { bar: 5 }); e.render(0.6); const now = told(e);
  assert(was[2] > 0.3, 'he blows: ' + was[2]); for (const i of [0, 2, 3, 4, 7, 9]) near(now[i], was[i], Math.max(0.03, 0.03 * Math.abs(was[i])), 'number ' + i);
});
test('played into a snare: its wires buzz when the lever is on, and not when it is off', async () => {
  const asks = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, T.asked(T.dial(T.kind('snare'), k), x)]));
  // (only the snare is on the cord: what is heard is what it makes of the saxophone)
  const go = async LEVER => { const e = await start(T.state(table([['saxophone', -26, 0], ['snare', 26, 0, asks({ LEVER, HEARS: 100, WIRES: 60 }), 90], ['out', 6, 44]], [[1, 0, 2, 0, 100]])), { notes: [[0, 56, 14, 115]] }); return e.render(1.4); };
  const [on, off] = await Promise.all([go(1), go(0)]), sharp = b => { let s = 0; for (let i = SR * 0.4; i < SR * 1.3; ++i) s += (b.L[i] - 2 * b.L[i - 1] + b.L[i - 2]) ** 2; return 10 * Math.log10(s); }; console.log(`  on ${db(rms(on, 0.4 * SR)).toFixed(1)} dB, sharp ${sharp(on).toFixed(1)}; off ${db(rms(off, 0.4 * SR)).toFixed(1)}, ${sharp(off).toFixed(1)}`);
  assert(rms(off, 0.4 * SR) > 1e-5, 'its skins answer'); assert(sharp(on) > sharp(off) + 10, 'and its wires');
});
