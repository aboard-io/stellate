// The spring drive and the trains it turns (ui/table/things/mainspring, src/stellate88/table/Mainspring.h, ui/os/core/tabletop.js).
//   node tests/table/mainspring.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, change, table, peak, rms, T, SR } from './harness.mjs';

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
test('a wheel taken out of a train stands as it stood, however far from the drive, and goes the drive\'s way when it is back', () => {
  const r = n => n * 3.6 / (2 * Math.PI), row = [r(10) + r(8), r(10) + 3 * r(8), r(10) + 5 * r(8)], s = table([['mainspring', 0, 0], ...row.map(x => ['cog', x, 0, {}])]), sign = q => q.things.map(t => T.trains(q)[t.slot].sign);
  assert.deepEqual(sign(s), [1, -1, 1, -1]);
  for (const slot of [1, 2, 3]) { const out = T.acts.move(s, { slot, x: row[slot - 1], y: 70 }); assert.equal(T.trains(out)[slot].root, slot, 'it is by itself'); assert.equal(sign(out)[slot], sign(s)[slot], 'wheel ' + slot);
    assert.deepEqual(T.state(JSON.parse(JSON.stringify(out))), out, 'a song keeps it'); assert.equal(sign(T.acts.move(out, { slot, x: row[slot - 1] + 30, y: 80 }))[slot], sign(s)[slot], 'moved on');
    const back = T.acts.move(out, { slot, x: row[slot - 1], y: 0.4 }); assert.deepEqual(sign(back), sign(s), 'back in the teeth'); assert(back.things.every(t => t.side == null)); }
  // with the drive or the wheel between gone, the rest stand as they stood
  assert.deepEqual(sign(T.acts.take(s, { slot: 0 })), [-1, 1, -1]); assert.deepEqual(sign(T.acts.take(s, { slot: 1 })), [1, 1, -1]);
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
test('two drives in one train hold each other fast; a machine brought to a table is heard by its way out', () => {
  let s = T.state({ things: [{ slot: 0, kind: 'mainspring', x: 0, y: 0 }, { slot: 1, kind: 'cog', x: 60, y: 0 }, { slot: 2, kind: 'mainspring', x: -60, y: 0 }], mics: [[-60, -60, 40], [60, -60, 40]] }); const r = i => T.rim(T.at(s, i));
  assert.equal(T.trains(s)[1].sign, -1); s = T.acts.move(s, { slot: 1, x: r(0) + r(1), y: 0 }); assert.equal(T.trains(s)[1].sign, -1, 'taken away from the drive it is not suddenly its own mirror image'); assert.equal(T.trains(s)[1].jam, false);
  s = T.acts.move(s, { slot: 2, x: r(0) + 2 * r(1) + r(2), y: 0 }); assert(Object.values(T.trains(s)).every(t => t.jam));
  const t = T.acts.bring(T.state(T.START.find(p => p.id === 'keys') || T.START[0]), { preset: 'drone-clock' }), out = t.things.find(q => q.kind === 'out'), plate = t.things.find(q => q.kind === 'needleplate'); assert(out && t.strings.some(q => q[0] === plate.slot && q[2] === out.slot), 'the plate is led to the way out');
});
const slotOf = (s, kind) => s.things.find(t => t.kind === kind).slot, told = (e, i) => e.status().tabletop.things[i].slice(3);
test('begun in the middle of a song no tick of before is heard', async () => {
  const s = table(drive({ TICK: 100 })), whole = await start(s, { bpm: 120 }), a = whole.render(5), e = await start(s, { bpm: 120, from: 2 }), b = e.render(1), most = peak({ L: a.L.subarray(4 * SR), R: a.R.subarray(4 * SR) });
  assert(peak({ L: b.L.subarray(0, 2000), R: b.R.subarray(0, 2000) }) < most * 1.25, `${peak({ L: b.L.subarray(0, 2000), R: b.R.subarray(0, 2000) })} where it is ${most} at the loudest`);
});
test('by itself it runs over the end of a round as it ran before, whatever was done to its speed', async () => {
  const s = q => T.state({ ...table(drive({ CLOCK: 100, SPEED: q })), bars: 1 }), e = await start(s(30), { bpm: 120, bars: 16 }); e.render(1); change(e, s(70)); e.render(0.5); let was = told(e, 0)[0];
  for (let i = 0; i < 30; ++i) { e.render(0.05); const now = told(e, 0)[0]; assert(now >= was && now - was < 3, `at ${1.55 + i * 0.05} s it goes from ${was} to ${now}`); was = now; }
});
test('taken out of the teeth while it turns, a wheel stays where it is', async () => {
  for (const kind of ['pegwheel', 'singwheel', 'needleplate', 'comb']) {
    let s = T.acts.add(table(drive({ TICK: 0 })), { kind, x: 40, y: 0 }); const slot = slotOf(s, kind), i = s.things.findIndex(t => t.kind === kind), r = T.rim(T.at(s, slot)) + T.rim(T.at(s, 0)); s = T.acts.move(s, { slot, x: r, y: 0 }); assert.equal(T.trains(s)[slot].root, 0, kind);
    const e = await start(s, { bpm: 120 }); e.render(2.3); const was = told(e, i)[0]; assert(was > 5, `${kind} turns: ${was}`); change(e, T.acts.move(s, { slot, x: r + 30, y: 25 })); e.render(0.02); const now = told(e, i)[0]; assert(Math.abs(now - was) < 1.5, `${kind}: from ${was} to ${now}`);
  }
});
