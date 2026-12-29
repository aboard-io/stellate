// The Drone Lab as a whole instrument in a rack (src/stellate88/UnitDrone.cpp, ui/os/core/rack-lab.js): the same room as the one that is
// a track's instrument, once for each module, each with what it is set to in the song.
import assert from 'node:assert/strict';
import test from 'node:test';
import { A, C, Doc, Hosts, M, MC, R, SR, clone, engine, init, mountRack, peak, rms } from './hosts-kit.mjs';
const W = window.S88Wholes, L = window.S88RackLabs, Store = window.S88LabStore, D = window.S88DroneVoices, N = window.S88RackNet;
const design = () => M.song.micro[R.rackAt(M.song, 1).design], graph = () => design().graph, drone = (i = 0) => W.list(graph()).filter(x => x.whole.id === 'dronelab')[i], state = (i = 0) => L.drone.state(drone(i));
const name = (i = 0) => drone(i).node.mod, face = (set, i = 0) => C.exec('rack.face', { name: name(i), set }), inside = (run, args, i = 0) => C.exec('rack.inside', { name: name(i), run, args });
const put = async () => { await init(3); await mountRack('drone-lab', 1); await C.exec('track.select', { t: 1 }); };
/** how strong X is in each octave from 40 Hz, in dB */
const shape = x => Array.from({ length: 8 }, (_, k) => { let e = 0; for (let i = 0; i < 160; ++i) { const f = 40 * 2 ** (k + i / 160); let a = 0, b = 0; for (let n = 0; n < x.length; ++n) { const w = .5 - .5 * Math.cos(2 * Math.PI * n / x.length), p = 2 * Math.PI * f * n / SR; a += w * x[n] * Math.cos(p); b += w * x[n] * Math.sin(p); } e += a * a + b * b; } return 10 * Math.log10(e / x.length / x.length + 1e-12); });
const apart = (a, b) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0) / a.length);
const sound = async (secs = .5, before = 2, n = 45) => { const e = await engine(Hosts.expand(M.song)); e.call('noteOn', 1, n, 100); e.play(before); return e.play(secs); };

test('it sounds as the Drone Lab does that is a track\'s instrument', async () => {
  for (const id of ['cab55', D.PRESETS[2].id]) {
    await put(); await face({ use: id }); assert.equal(state().preset, id); const mine = await sound();
    await init(3); Doc.dispatch(Hosts.mountOps(M.song, 1, 'drone'), { label: 'D' }); await C.exec('track.mode', { t: 1, v: 1 }); await C.exec('drone.use', { t: 1, value: id }); const its = await sound();
    assert(rms(mine) > .01 && Math.abs(20 * Math.log10(rms(mine) / rms(its))) < 1, id + ': ' + rms(mine) + ' and ' + rms(its)); assert(apart(shape(mine), shape(its)) < 3, id + ' ' + apart(shape(mine), shape(its)));
  }
});

test('its face is one command, one Undo, and goes with the song', async () => {
  await put(); assert.deepEqual(drone().node.config, { program: 'cab55' }); assert.equal(JSON.stringify(state()), JSON.stringify(Store.get('drone').read(D.preset('cab55'))));
  const start = clone(graph()), depth = Doc.history.length; await face({ 'v1.x': 80, space: 20 }); assert.equal(state().voices[0].x, 80); assert.equal(state().space, 20); assert.equal(Doc.history.length, depth + 1);
  Doc.undo(); assert.deepEqual(graph(), start); Doc.redo(); assert.equal(state().space, 20);
  // what a hand does on the machine: the acts that make the one state of the other
  const now = clone(state()); D.unwire(now, 'v1', 'p1'); D.addInsert(now, D.EFFECTS()[0], 1, { gear: 1 }); D.peg(now.voices[2], 3, 70); now.bank[4] = 11; now.arrange[1] = 30;
  const acts = Store.acts('drone', state(), now), was = Doc.history.length; assert(acts.length > 1); await face({ acts }); assert.equal(JSON.stringify(state()), JSON.stringify(Store.get('drone').read(now))); assert.equal(Doc.history.length, was + 1);
  const saved = JSON.parse(JSON.stringify(M.song)), told = clone(state()); await init(3); Doc.load(saved); assert.equal(JSON.stringify(state()), JSON.stringify(told));
  for (const set of [{ nothing: 1 }, { acts: [['play', {}]] }, { acts: 'x' }]) { assert.equal(await face(set), false); assert(A.rackError); }
});

test('the lab\'s own commands reach the one in the rack, and only its own', async () => {
  await put(); await inside('drone.connect', { lfo: 3, to: 'v2.y', amt: 40 }); assert(state().routes.some(r => r.lfo === 3 && r.to === 'v2.y' && r.amt === 40));
  await inside('drone.insert', { type: D.EFFECTS()[0], v: 2 }); assert.equal(state().inserts.length, D.preset('cab55').inserts.length + 1); await inside('drone.set', { control: 'f1.tune', value: 5 });
  assert.equal(await inside('drone.keep', {}), false); assert.equal(await inside('track.level', { v: 3 }), false); assert.equal(C.get('rack.inside').when(window.S88C.ctx ? window.S88C.ctx() : { s: M.song, t: 1 }, { name: name(), run: 'drone.store' }), true);
  await inside('drone.store', { value: 'B' }); assert(state().stops.B); await face({ use: D.PRESETS[3].id }); assert.equal(state().preset, D.PRESETS[3].id); assert(state().stops.B, 'what is stored stays');
});

test('two in one rack, each with its own state; the fifth is refused', async () => {
  await put(); await face({ 'v1.x': 90 }); const one = clone(drone().node.config); assert.notEqual(await C.exec('rack.module', { def: { whole: 'dronelab' } }), false, A.rackError);
  assert.deepEqual(drone(0).node.config, one); assert.deepEqual(drone(1).node.config, { program: 'cab55' }); await face({ space: 3, use: D.PRESETS[4].id }, 1); assert.deepEqual(drone(0).node.config, one); assert.equal(state(1).preset, D.PRESETS[4].id);
  const net = N.netOf(design()), slots = net.slots.filter(s => s.unit === 'dronelab'); assert.equal(slots.length, 1, 'one with no cord out is not heard'); assert(!slots[0].config.state && JSON.parse(slots[0].config.drone).voices[0].x === 90);
  // (a drone is as heavy as an effect can be: four of either kind on a track, by the rack's count and by the engine's)
  const g = clone(graph()), more = (unit, k) => N.add(g, { unit, mod: 'M ' + k, id: 'm' + k, x: 0, y: 0 }); assert.equal(more('dronelab', 1), ''); assert.equal(more('fx:WEATHER', 2), ''); assert.equal(N.parts(g).error, ''); assert.equal(more('dronelab', 3), ''); assert.match(N.parts(g).error, /four heavy effects, Drone Labs or/);
  const e = await engine(M.song), many = k => JSON.stringify({ v: 2, slots: Array.from({ length: k }, (_, n) => ({ name: 's' + n, unit: 'dronelab', life: 'instrument', level: 1 })), cables: [] }); assert.equal(e.call('net.check', many(4)).ok, true); assert.match(e.call('net.check', many(5)).why, /4 heavy/);
});

test('as many labs in it as there is room for: the memory is taken, new and while it sounds', async () => {
  await put(); const e = await engine(Hosts.expand(M.song)); e.call('noteOn', 1, 45, 100); e.play(1);
  for (let i = 0; i < 16; ++i) { await inside('drone.insert', i < 8 ? { type: 'BEATLAB', v: 1 + i % 4 } : { type: 'DELAYLAB' }); assert.equal(state().inserts.length, D.preset('cab55').inserts.length + i + 1); e.call('setSong', JSON.stringify(Hosts.expand(M.song))); assert(rms(e.play(.2)) > .001, (i + 1) + ' of them'); }
  assert(rms(await sound()) > .001, 'as a new song');
});

test('an effect put in under a sounding drone comes in without a break, and what rings rings on', async () => {
  await put(); await face({ 'delay.mix': 60, space: 90 }); const e = await engine(Hosts.expand(M.song)); e.call('noteOn', 1, 45, 100); e.play(2); const before = e.play(1);
  const step = x => { let m = 0; for (let i = 1; i < x.length; ++i) m = Math.max(m, Math.abs(x[i] - x[i - 1])); return m; };
  await inside('drone.insert', { type: D.EFFECTS()[0], v: 1 }); assert(state().inserts.some(x => x.type === D.EFFECTS()[0])); e.call('setSong', JSON.stringify(Hosts.expand(M.song))); const after = e.play(1);
  assert(rms(after) > rms(before) * .5, rms(after) + ' after ' + rms(before)); assert(step(after) < step(before) * 1.6, 'no click: ' + step(after) + ' and ' + step(before));
  e.call('noteOff', 1, 45); const tail = e.play(.5), later = e.play(1); assert(rms(tail) > .002 && rms(later) > 1e-4, 'its room rings on: ' + rms(later)); e.play(30); assert(peak(e.play(.2)) < 1e-3, 'and is quiet in the end');
});

test('a knob, and a cord into a jack, move it', async () => {
  await put(); const plain = shape(await sound()); await C.exec('track.knobs', { t: 1, set: { [W.headOf(drone().node) + '.i_x.v']: 100 } }); assert(apart(plain, shape(await sound())) > 2, 'every cube further on');
  await put(); const loud = rms(await sound()), g = clone(graph()), to = W.headOf(drone().node) + '.i_level'; g.nodes.push({ id: 'low', type: 'NUMBER', x: 0, y: 0, p: { v: -1 } }); R.wire(g, MC.NODES, { from: 'low', out: 0, to, in: 0 }); const amt = g.nodes.find(n => n.id === to); amt.p = { ...amt.p, amt: 1 };
  const r = R.editOps(M.song, R.rackAt(M.song, 1), g); assert(!r.error, r.error); Doc.dispatch(r.ops, { label: 'CORD' }); const soft = rms(await sound()); assert(soft < loud * .7, soft + ' and ' + loud);
});
