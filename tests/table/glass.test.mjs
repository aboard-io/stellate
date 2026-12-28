// The glass that the engine moves (src/stellate88/table/Glass.h): a pane that breaks, and the chips in a kaleidoscope's end cell.
//   node tests/table/glass.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { T, start, table, peak, rms, change } from './harness.mjs';
import { Throw } from './drawn.mjs';

const pane = (set = {}) => T.state(table([['pane', 0, 0, set], ['out', 190, 0]]));
const shards = e => e.status().tabletop.bodies.filter(q => q[1] === 0).map(q => q[14]), left = e => e.status().tabletop.things[0][8];
const count = n => n.toString(2).replaceAll('0', '').length, all = 0xffffff;
/** thrown at its face, and two seconds more */
async function thrown(what, speed, set, o = {}) {
  const s = pane(set), e = await start(s, { note: null, playing: false, ...o }); e.render(0.1); const sound = [];
  const rest = await Throw.throws(async (cmd, ...a) => { if (cmd === 'tabletopLies') sound.push(e.render(0.05)); return e.call(cmd, 0, 0, ...a); }, T, s, { what, from: [4, 50, 24], way: [0, -speed, Math.min(400, 981 * 25 / speed)] });
  sound.push(e.render(2)); return { e, s, rest, loud: Math.max(...sound.map(peak)) };
}

test('a brick breaks a pane, and every shard is somewhere, once', async () => {
  const slow = await thrown('brick', 120), fast = await thrown('brick', 900), thin = await thrown('brick', 300, { THICK: 0 });
  for (const q of [slow, fast, thin]) { const l = [left(q.e), ...shards(q.e)].filter(Boolean); assert.equal(l.reduce((a, b) => a | b, 0), all); assert.equal(l.reduce((a, b) => a + count(b), 0), 24); assert(q.loud > 0.05 && q.loud < 3.9, 'peak ' + q.loud); }
  assert(shards(fast.e).length > shards(slow.e).length, 'faster, into more: ' + shards(slow.e).length + ' ' + shards(fast.e).length); assert(shards(thin.e).length > 15, 'thin glass goes to pieces: ' + shards(thin.e).length);
});
test('a coin does not', async () => { const q = await thrown('coin', 500); assert.equal(left(q.e), all); assert.equal(shards(q.e).length, 0); });
test('the same throw breaks it the same way, whatever the size of a block', async () => {
  const say = q => JSON.stringify([left(q.e), q.e.status().tabletop.bodies.filter(b => b[1] === 0).map(b => b.slice(2, 10))]);
  assert.equal(say(await thrown('brick', 500)), say(await thrown('brick', 500, {}, { block: 37 })));
});
test('its shards ring as they land', async () => { // (the pane tips off its stand: after the blow itself there is glass to be heard, up where a brick has nothing)
  const high = d => { let s = 0; for (let i = 2; i < d.L.length; ++i) s += (d.L[i] - 2 * d.L[i - 1] + d.L[i - 2]) ** 2; return Math.sqrt(s / d.L.length); };
  const late = async set => { const s = T.state(table([[set, 0, 0], ['out', 190, 0]])), e = await start(s, { note: null, playing: false }); e.render(0.1); e.call('tabletopThrow', 0, 0, 0, [4, 50, 24], [0, -500, 40], [0, 0, 0], [0, 0, 0, 1], -1); e.render(0.2); return high(e.render(0.6)); };
  const a = await late('pane'), b = await late('lens'); assert(a > 2 * b, a + ' beside ' + b);
});
test('broken, it is kept with the song and lies there again; mended it is whole', async () => {
  const q = await thrown('brick', 500), broken = T.shards(q.e.call('tabletopBroken', 0, 0, 0)), s = T.acts.scars(q.s, { slot: 0, list: [], broken });
  assert.equal(JSON.stringify(T.state(JSON.parse(JSON.stringify(s)))), JSON.stringify(s), 'kept as it is');
  const e = await start(s, { note: null, playing: false }); e.render(0.2); assert.equal(left(e), left(q.e)); assert.deepEqual(shards(e).sort(), shards(q.e).sort());
  change(e, T.acts.mend(s, { slot: 0 })); e.render(0.2); assert.equal(left(e), all); assert.equal(shards(e).length, 0);
});
test('a tap on what is left of it rings higher, and on nothing says nothing', async () => {
  const s = pane({ PITCH: 0 }), tap = async parts => { const e = await start(T.state({ ...s, things: s.things.map(t => t.slot ? t : { ...t, broken: parts == null ? undefined : [[0, parts, parts ? 1 : 2 ** 31 - 1, 0]] }) }), { note: null, playing: false }); e.render(0.1); e.call('tabletopHand', 0, 0, 0, 'HIT', 0, 0.4, 0.8); return e.render(0.4); };
  const at = (d, hz) => { let a = 0, b = 0; for (let i = 4800; i < 14400; ++i) { a += d.L[i] * Math.cos(2 * Math.PI * hz * i / 48000); b += d.L[i] * Math.sin(2 * Math.PI * hz * i / 48000); } return Math.hypot(a, b); };
  const low = d => { let best = 0, hz = 0; for (let f = 200; f < 1500; f += 5) if (at(d, f) > best) { best = at(d, f); hz = f; } return hz; }, whole = low(await tap()), some = low(await tap(0xff));
  assert(Math.abs(whole - 262) < 10 && some > 1.5 * whole, whole + ' ' + some); assert.equal(peak(await tap(0)), 0);
});

// ---- the kaleidoscope
const window = {}; vm.runInNewContext(readFileSync(new URL('../../ui/room/optics.js', import.meta.url), 'utf8'), { window }); const optics = window.S88RoomOptics;
const tube = set => T.state(table([['kaleidoscope', 0, 0, { BITS: 100, TURN: 0, ...set }]])), chips = e => e.status().tabletop.bodies.filter(q => q[2] === 1);
const C = Math.cos(0.306), Z = Math.sin(0.306), cell = q => { const y = q[4] - 14, z = q[5] - 27; return [q[3], z * C - y * Z, y * C + z * Z + 23]; }; // (across, up, and along the tube, from its middle)
const inside = e => chips(e).every(q => { const p = cell(q); return Math.hypot(p[0], p[1]) < 7.1 && Math.abs(p[2]) < 0.6; });

test('as a round begins the chips lie where the page draws them, still and silent', async () => {
  const e = await start(tube(), { note: null }); assert(peak(e.render(0.5)) < 1e-6); const l = chips(e); assert.equal(l.length, 16);
  l.forEach((q, i) => { const p = cell(q); assert(Math.hypot(p[0] - optics.LIES[i][0], p[1] - optics.LIES[i][1]) < 0.02, i + ': ' + p); });
  change(e, tube({ BITS: 25 })); e.render(0.1); assert.equal(chips(e).length, 4);
});
test('turned, they are carried up and fall, stay in the cell, and are heard', async () => {
  const run = async block => { const e = await start(tube(), { note: null, block }); let high = -9, loud = 0; for (let i = 1; i < 40; ++i) { change(e, tube({ TURN: i * 7.3 % 100 })); loud = Math.max(loud, peak(e.render(0.096))); assert(inside(e), 'step ' + i); high = Math.max(high, ...chips(e).map(q => cell(q)[1])); } return { e, high, loud }; };
  const a = await run(128); assert(a.high > 1, 'as high as ' + a.high); assert(a.loud > 1e-3 && a.loud < 0.4, 'peak ' + a.loud);
  const b = await run(256); assert.deepEqual(chips(b.e), chips(a.e), 'the same every time');
  a.e.render(4); assert(chips(a.e).every(q => !q[10] && !q[11] && !q[12]), 'and come to rest');
});
test('a slippery wall lets them go sooner', async () => {
  const high = async SLIP => { const e = await start(tube({ SLIP }), { note: null }); let sum = 0; for (let i = 1; i < 60; ++i) { change(e, tube({ SLIP, TURN: i * 4 % 100 })); e.render(0.064); if (i > 20) sum += chips(e).reduce((n, q) => n + cell(q)[1] * 1, 0) / 16 / 39; } return sum; };
  const rough = await high(0), smooth = await high(100); assert(rough > smooth + 0.2, rough + ' ' + smooth);
});
test('a piece of a pane is drawn with its rim, and not with the edges its shards share', () => {
  const list = T.kind('pane').bodies[0].slice(1).map(q => q.slice(7)), c = optics.cells(list); assert.equal(c.many, 24); let rim = 0, area = 0;
  for (let i = 0; i < 24; ++i) { const v = c.corners.slice(i * 9, i * 9 + 9), d = (v[3] - v[0]) * (v[7] - v[1]) - (v[4] - v[1]) * (v[6] - v[0]); assert(d > 0); area += d / 2; for (const k of [0, 3, 6]) if (v[k + 2]) rim += Math.hypot(v[(k + 3) % 9] - v[k], v[(k + 4) % 9] - v[k + 1]); }
  assert(Math.abs(area - 44 * 36) < 0.5, 'area ' + area); assert(Math.abs(rim - 160) < 0.1, 'rim ' + rim);
});
