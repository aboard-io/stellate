// The spring drive and the trains it turns (ui/table/things/mainspring, src/stellate88/table/Mainspring.h, ui/os/core/tabletop.js).
//   node tests/table/mainspring.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, table, peak, rms, T, SR } from './harness.mjs';

standard('mainspring', { note: null, silent: { CLOCK: 100 }, edge: 12 }); // (a tick is an edge: louder ticks have larger ones)

const drive = set => [['mainspring', 0, 0, set]];
const rim = e => e.status().tabletop.things[0][3], close = (a, b, by, say) => assert(Math.abs(a - b) < by, `${say}: ${a}, not ${b}`);
test('with the song it is where the song is: sixteen steps a bar, and at bar five it has gone sixty-four', async () => {
  const e = await start(table(drive()), { bpm: 120 }); e.render(3); close(rim(e), 24, 0.2, 'after three seconds');
  const far = await start(table(drive()), { bpm: 120, from: 4 }); far.render(0.5); close(rim(far), 68, 0.2, 'half a second into bar five');
});
test('stopped, the song stops it; by itself it goes on, at its own speed', async () => {
  const still = await start(table(drive()), { playing: false }); still.render(1); assert.equal(rim(still), 0); assert(peak(still.render(1)) < 1e-6);
  const own = await start(table(drive({ CLOCK: 50, SPEED: 40 })), { playing: false }); own.render(2); close(rim(own), 2 * 120 / 15, 0.3, 'at 120 of its own');
});
test('out of beat every second tick is late, and only that one', async () => {
  const e = await start(table(drive({ BEAT: 100 }))), n = () => e.status().tabletop.pos; let seen = 0; // (three times as long to the second tick as from it)
  for (let i = 0; i < 60; ++i) { e.render(0.05); const p = n(), k = Math.floor(p / 2), u = p / 2 - k; close(rim(e), 2 * k + (u < 0.75 ? u / 0.75 : 1 + (u - 0.75) / 0.25), 0.03, 'at ' + p); seen += u > 0.76; }
  assert(seen > 5);
});
test('a hand turns it on and back', async () => {
  const e = await start(table(drive({ CLOCK: 100, HAND: 75 })), { playing: false }); e.render(0.2); close(rim(e), 8, 0.05, 'turned on');
});
test('wheels that touch go opposite ways and as far, a belt joins turns, and a ring of three locks', () => {
  const wheel = (x, y, count = 16, turn = 0) => ['pegwheel', x, y, { COUNT: T.asked(T.dial(T.kind('pegwheel'), 'COUNT'), count) }, turn], r = n => n * 3.6 / (2 * Math.PI);
  const s = table([['mainspring', 0, 0], wheel(r(10) + r(16), 0), wheel(r(10) + 2 * r(16) + r(8), 0, 8, 90), wheel(-60, 0, 8, 180)], [[2, 0, 3, 0, 100, true]]), t = T.trains(s);
  assert.deepEqual([t[1].root, t[1].sign, t[1].ratio, t[2].sign, t[2].ratio], [0, -1, 1, 1, 1]); assert.equal(t[3].ratio, 1, 'eight and eight on a belt'); assert.equal(t[3].sign, 1);
  const q = T.trains({ ...s, things: s.things.map(o => (o.slot === 3 ? { ...o, set: { COUNT: T.asked(T.dial(T.kind('pegwheel'), 'COUNT'), 16) } } : o)) }); assert.equal(q[3].ratio, 2, 'a belt makes it turn as often, so a rim twice as long goes twice as far');
  const ring = T.trains({ things: [0, 1, 2].map(i => ({ slot: i, kind: 'mainspring', x: Math.cos(i * 2.0944) * 2 * r(10) / Math.sqrt(3), y: Math.sin(i * 2.0944) * 2 * r(10) / Math.sqrt(3), turn: 0, set: {} })), strings: [] }); assert([0, 1, 2].every(i => ring[i].jam && ring[i].ratio === 0));
});
test('a wheel put down near its teeth falls into them, one farther off does not', () => {
  const s = table(drive()), near = T.acts.add(s, { kind: 'pegwheel', x: 16, y: 0.4 }), far = T.acts.add(s, { kind: 'pegwheel', x: 34, y: 0 });
  assert.equal(T.trains(near)[1].root, 0); assert.equal(T.trains(far)[1].root, 1);
  const moved = T.acts.shift(near, { slot: 0, x: 25, y: -12 }); assert.equal(T.trains(moved)[1].root, 0, 'moved together they stay together'); assert.equal(moved.things[1].x - near.things[1].x, 25);
});
test('ticks are heard, softly, and are not all alike', async () => {
  const e = await start(table(drive({ TICK: 100 })), { bpm: 60 }), b = e.render(2), at = k => Math.max(...b.L.slice(Math.floor(k * SR / 4), Math.floor((k + 0.5) * SR / 4)).map(Math.abs));
  const l = [1, 2, 3, 4, 5, 6].map(at); assert(l.every(v => v > 0.003 && v < 0.5), l.join()); assert(new Set(l.map(v => v.toFixed(5))).size > 4); assert(rms(b) > 0);
});
