// The piano (ui/table/things/piano, src/stellate88/table/PreparedPiano.h, src/stellate88/PreparedStrings.h).
//   node tests/table/piano.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { standard, start, table, change, rms, db, T, M, SR, peak, same } from './harness.mjs';

standard('piano', { silent: {}, near: 3e-5, air: true }); // (its strings ring for seconds, and what is led in shakes them)

/** a piano and the way out, with things on its strings */
const piano = (lies = [], set = {}, more = []) => { const s = table([['piano', 0, 0, set], ['out', 0, 120], ...more], [[0, 0, 1, 0]], { from: 'KEYS', chosen: 0 }); return T.state({ ...s, things: s.things.map(t => (t.kind === 'piano' ? { ...t, lies } : t)) }); };
const hz = n => 440 * 2 ** ((n - 69) / 12), level = (b, from, to) => db(rms(b, Math.round(from * SR), Math.round(to * SR)));
const much = (b, f, from, secs = 0.5) => { let re = 0, im = 0; const n = Math.round(secs * SR), at = Math.round(from * SR); for (let i = 0; i < n; ++i) { const w = 1 - Math.cos(2 * Math.PI * i / n), a = 2 * Math.PI * f * i / SR; re += w * b.L[at + i] * Math.cos(a); im += w * b.L[at + i] * Math.sin(a); } return Math.hypot(re, im) / n; };
const more = e => e.status().tabletop.more, hand = (e, what, key, along, how) => e.call('tabletopHand', 0, 0, 0, what, key, along, how);

test('a key is in tune, goes down, lifts its damper, and is still when it is let go', async () => {
  const e = await start(piano(), { note: null }); e.call('noteOn', 0, 60, 100); const b = e.render(1), q = more(e); assert(much(b, hz(60), 0.2) > much(b, hz(60) * 1.03, 0.2) * 8, 'it is a C');
  assert.equal(q[0], 0); assert(q[1 + 39] & 64, 'the key is down'); assert(q[1 + 39] & 128, 'its damper is up'); assert(!(q[1 + 40] & 192), 'the next one is not');
  e.call('noteOff', 0, 60); e.render(0.6); assert(!(more(e)[1 + 39] & 192)); assert(peak(e.render(1.5)) < 0.01 && peak(e.render(0.5)) < 1e-3, 'and it stops');
});
test('a bolt gives it other notes, which move with it; taken off, the string is a piano’s again', async () => {
  const go = async lies => (await start(piano(lies), { note: 60 })).render(1.5), bare = await go([]), near = await go([['bolt', 60, 24]]), far = await go([['bolt', 60, 38]]);
  const own = b => much(b, hz(60), 0.3, 1) / rms(b, Math.round(0.3 * SR), Math.round(1.3 * SR)); assert(own(near) < own(bare) * 0.5, `${own(near)} of it is its own note, and ${own(bare)} without`);
  const best = b => { let f = 0, m = 0; for (let x = 80; x < 900; x += 2) { const v = much(b, x, 0.3, 0.7); if (v > m) { m = v; f = x; } } return f; }; assert(Math.abs(best(near) - best(far)) > 8, `${best(near)} Hz, then ${best(far)}`);
  const e = await start(piano([['bolt', 60, 24]]), { note: null }); e.render(0.2); change(e, piano()); e.render(0.2); e.call('noteOn', 0, 60, 100); const again = e.render(1.5); assert(Math.abs(level(again, 0.3, 1.3) - level(bare, 0.3, 1.3)) < 1.5); assert(own(again) > own(bare) * 0.8);
});
test('rubber and felt make it short', async () => {
  const go = async lies => { const b = (await start(piano(lies), { note: 60 })).render(1.5); return level(b, 0.6, 1.2) - level(b, 0, 0.1); }, bare = await go([]); for (const what of ['eraser', 'felt']) { const d = await go([[what, 60, 24]]); assert(d < bare - 20, `${what}: ${d} dB, and ${bare} without`); }
});
test('a plucked string rings with no pedal down, and its felt comes back to it', async () => {
  const e = await start(piano(), { note: null }); e.render(0.2); hand(e, 'PLUCK', 55, 0.3, 0.7); const b = e.render(8); assert(level(b, 1, 1.5) > level(b, 0.1, 0.5) - 20, 'it rings'); assert(level(b, 7, 8) < level(b, 4, 4.8) - 20, 'and is stopped');
});
test('a finger plucks it, and at its middle leaves the octave', async () => {
  const e = await start(piano([], { PEDAL: 100 }), { note: null }); e.render(0.2); assert.equal(hand(e, 'PLUCK', 55, 0.3, 0.7), true); assert(level(e.render(1), 0.1, 0.5) > -50);
  const f = await start(piano(), { note: null }); f.render(0.1); hand(f, 'FINGER', 48, 0.5, 0.6); f.render(0.1); f.call('noteOn', 0, 48, 100); const b = f.render(1.2); assert(much(b, hz(60), 0.5) > much(b, hz(48), 0.5) * 3, 'the octave is left');
});
test('with the pedal down the others sing along', async () => {
  const tail = async set => { const e = await start(piano([], set), { note: null }); e.call('noteOn', 0, 48, 100); e.render(0.5); e.call('noteOff', 0, 48); return level(e.render(2), 1, 2); }; assert(await tail({ PEDAL: 100 }) > await tail({}) + 30);
});
test('a ball that falls on the strings strikes them', async () => {
  const e = await start(piano([], { PEDAL: 100 }, [['ball', 10, 10, {}]]), { note: null }); assert(peak(e.render(3)) > 1e-3);
});
test('what lies there is saved with the song, a dozen at most, clear of the hammers', () => {
  const s = piano([['bolt', 60, 2], ['nonsense', 60, 50], ['coin', 200, 50.123]]); const is = x => JSON.stringify(x); assert.equal(is(s.things[0].lies), is([['bolt', 60, 24], ['coin', 108, 50.1]]));
  let q = piano(); for (let i = 0; i < 12; ++i) q = T.acts.lay(q, { slot: 0, what: 'felt', key: 40 + i, along: 30 }); assert.equal(typeof T.acts.lay(q, { slot: 0, what: 'felt', key: 40, along: 30 }), 'string');
  q = T.acts.carry(q, { slot: 0, one: 3, key: 70 }); assert.equal(is(q.things[0].lies[3]), is(['felt', 70, 30])); q = T.acts.lift(q, { slot: 0, one: 0 }); assert.equal(q.things[0].lies.length, 11); assert.equal(T.acts.lift(q, { slot: 0 }).things[0].lies.length, 0);
});
test('sixteen notes and five things on the strings: what they cost', async () => {
  const lies = [['bolt', 48, 31], ['screw', 51, 30], ['eraser', 60, 24], ['paper', 67, 40], ['chain', 72, 40]], e = await start(piano(lies), { note: null }), none = await start(piano(), { note: null }); none.render(1); const base = none.render(4).ms / 40;
  for (let i = 0; i < 16; ++i) e.call('noteOn', 0, 40 + i * 2, 100); e.render(0.3); const on = e.render(4).ms / 40; console.log(`  16 notes, 5 things: ${(on - base).toFixed(1)} % of a core`); assert(peak(e.render(0.5)) < 4);
});

test('from its keys it is the same to the last digit in blocks of any size, with things on its strings', async () => {
  const go = async blocks => (await start(piano([['bolt', 48, 31], ['coin', 48, 50]]), { note: 48 })).render(3, blocks), a = await go([128]);
  assert(peak(a) > 0.01); same(a, await go([64])); same(a, await go([128, 32, 256, 16]));
});

test('it holds a chord whatever the track\u2019s own sound would do with one, and each key comes up by itself', async () => {
  const e = await start(piano(), { note: null }), down = () => Array.from(e.status().tabletop.more.slice(1, 89)).flatMap((b, i) => (b & 64 ? [21 + i] : []));
  for (const n of [48, 55, 64, 71]) { e.call('noteOn', 0, n, 70); e.render(0.02); }
  assert.deepEqual(down(), [48, 55, 64, 71]); e.render(0.5);
  e.call('noteOff', 0, 55); e.render(0.05); assert.deepEqual(down(), [48, 64, 71]);
  for (const n of [71, 48, 64]) e.call('noteOff', 0, n); e.render(0.05); assert.deepEqual(down(), []);
  e.call('noteOn', 0, 60, 90); e.render(0.05); e.call('stop'); e.render(0.05); assert.deepEqual(down(), [], 'nothing hangs when the song is stopped');
});

test('with every damper up and any key struck, the strings feed one another and still die away', async () => {
  for (const key of [21, 40, 60, 84, 108]) { const e = await start(piano([], { PEDAL: 100 }), { note: null }); e.call('noteOn', 0, key, 115); e.render(0.2); e.call('noteOff', 0, key); const b = e.render(6); assert(level(b, 5, 6) < level(b, 0, 0.5) - 8, `${key}: ${level(b, 0, 0.5)} dB, then ${level(b, 5, 6)}`); }
});
test('its scale in the engine is the one that is drawn', () => { execFileSync(process.execPath, ['tools/piano-scale.mjs', '--check'], { cwd: new URL('../..', import.meta.url) }); });
test('the middle pedal keeps only the keys that were down, and the top strings have no dampers', async () => {
  const e = await start(piano(), { note: null }), up = k => !!(more(e)[1 + k - 21] & 128); e.render(0.05); assert(up(108) && up(90) && !up(89) && !up(60));
  e.call('noteOn', 0, 48, 90); e.render(0.1); change(e, piano([], { SOSTENUTO: 100 })); e.render(0.1); e.call('noteOff', 0, 48); e.call('noteOn', 0, 60, 90); e.render(0.1); e.call('noteOff', 0, 60); e.render(0.4); assert(up(48) && !up(60));
  change(e, piano()); e.render(0.3); assert(!up(48));
});
test('the lid: shut it is duller and softer, and no hand reaches the strings', async () => {
  const loses = async note => { const go = async LID => level((await start(piano([], { LID }), { note })).render(1), 0, 0.6); return await go(66.7) - await go(0); }, low = await loses(48), high = await loses(96); assert(low > 2 && high > low + 2, `${low} dB off a low note, ${high} off a high one`);
  const e = await start(piano([], { LID: 0, PEDAL: 100 }), { note: null }); e.render(0.1); hand(e, 'PLUCK', 55, 0.3, 0.8); assert(peak(e.render(0.5)) < 1e-4);
});
