// A rack as a cube (ui/os/core/rack-cube.js, rack-passes.js, docs/RACK-CUBE.md): eight patches at its corners, each heard as
// itself and mixed between; the key's pressure and wheel as voltages; another track's sound in a rack; the other slots of
// its sound in it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { A, Doc, Hosts, M, MC, O, Passes, R, SR, clone, engine, file, init, lib, peak, pitchOf, rms } from './hosts-kit.mjs';
const C8 = window.S88RackCube;
const HEAD = 'use "euro-systems"\nlet r = eurorack("T", 2, 104)\nlet k = keyed(r, "KEYS")\nlet v = amplifiers(r, "VCA")\nlet y = output2(r, "OUTPUT")\ncords([[k.gate, v.cv1], [v.out1, y.in1]])\n', TAIL = '\nplay(r, 200)\n';
const make = async src => { const b = await R.run(HEAD + src + TAIL, { lib }); assert(b.ok, b.line + ': ' + b.error); assert(!b.built[0].entry.error, b.built[0].entry.error); return b.built[0]; };
const mount = async x => { await init(3); assert(Doc.dispatch(R.mountOps(M.song, 1, x), { label: 'RACK' }) !== false); };
const heard = async (song, secs = 1, key = 57, before) => { const s = clone(song); for (const m of s.micro || []) m.juice = 0; for (const t of s.tracks) t.sends = [0, 0, 0]; const e = await engine(s); if (before) before(e); e.call('noteOn', 1, key, 110); return e.play(secs); };
/** the level of each of the first ten harmonics of HZ in X (an oscillator starts at a phase of its own in each program) */
const levels = (x, hz) => Array.from({ length: 10 }, (_, i) => { const w = 2 * Math.PI * hz * (i + 1) / SR; let c = 0, s = 0; for (let j = 0; j < x.length; ++j) { const h = 0.5 - 0.5 * Math.cos(2 * Math.PI * j / x.length); c += h * x[j] * Math.cos(w * j); s += h * x[j] * Math.sin(w * j); } return Math.hypot(c, s) / x.length * 4; });
const alike = (a, b, hz) => { const p = levels(a.subarray(4800), hz), q = levels(b.subarray(4800), hz), top = Math.max(...q); return Math.max(...p.map((v, i) => Math.abs(v - q[i]))) / top; };
/** the song's own rack edited: CHANGE(whole graph) gives the new one */
const edit = change => { const at = R.rackAt(M.song, 1), g = change(clone(M.song.micro[at.design].graph)), e = R.editOps(M.song, at, g); assert.equal(e.error, ''); assert(Doc.dispatch(e.ops, { label: 'EDIT' }) !== false); return M.song.micro[at.design].graph; };
const corner = (k, change) => edit(g => { const s = C8.view(g, k); change(s); return C8.put(g, s, k); });
const param = (id, name, value) => g => R.param(g, MC.NODES, { id, name, value });
const at = (song, xyz) => { const s = clone(song), op = s.tracks[1].patch.ops[0]; [op.pos, op.posY, op.posZ] = xyz; return s; };

test('a corner\'s knob and cord are its own; modules are everyone\'s; what is the same everywhere is said once', async () => {
  await mount(await make('let o = oscillator(r, "OSCILLATOR", 1)\ncords([[o.saw, v.in1]])'));
  const tune = 'oscillator.tune'; let g = edit(q => { C8.start(q); return q; }); assert.equal(M.song.tracks[1].patch.rackCube, 1); assert.deepEqual(C8.differs(g), { knobs: 0, cords: 0 });
  g = corner(5, param(tune, 'v', 2)); assert.deepEqual(C8.differs(g), { knobs: 1, cords: 0 }); assert.equal(C8.view(g, 5).nodes.find(n => n.id === tune).p.v, 2); assert.equal(C8.view(g, 4).nodes.find(n => n.id === tune).p.v, 1);
  g = corner(2, s => { s.wires = s.wires.filter(w => w.to !== 'vca.g1' || w.in !== 'a' && w.in !== 0); }); assert.equal(C8.differs(g).cords, 1); assert.equal(C8.view(g, 3).wires.length, C8.view(g, 2).wires.length + 1);
  const added = await R.addModule(C8.view(g, 2), { lib: 'euro-control', fn: 'lfo4', title: 'EURO LFO', args: [] }, 0, lib); assert(added.ok, added.error); g = edit(q => C8.put(q, added.graph, 2));
  for (let k = 0; k < 8; ++k) { const e = R.entry(C8.view(g, k), 'T'); assert.equal(e.error, undefined); assert(C8.view(g, k).nodes.some(n => n.mod === 'LFO')); }
  const inner = k => C8.view(g, k).wires.filter(w => /^lfo\./.test(w.from) && /^lfo\./.test(w.to)).length; assert(inner(2) > 0); assert.equal(inner(6), inner(2), 'the cords inside a module are at every corner');
  g = edit(q => { R.removeModule(q, 'LFO'); return q; }); assert(!JSON.stringify(g.cube).includes('lfo.'));
  for (let k = 0; k < 8; ++k) corner(k, param(tune, 'v', 2)); g = M.song.micro[0].graph; assert.equal(C8.differs(g).knobs, 0); assert.equal(g.nodes.find(n => n.id === tune).p.v, 2);
  const flat = C8.flat(g, 2); assert(!flat.cube);
});
test('each corner sounds as the patch it is, and the middle as a mix', async () => {
  await mount(await make('let o = oscillator(r, "OSCILLATOR", 1)\nlet p = oscillator(r, "OSCILLATOR 2", 1)\ncords([[o.saw, v.in1]])'));
  edit(q => { C8.start(q); return q; }); corner(1, param('vca.b1', 'v', 0.5)); corner(6, s => { const w = s.wires.find(q => q.to === 'vca.g1' && (q.in === 'a' || q.in === 0)); w.from = 'oscillator2.sine'; w.out = 0; }); corner(7, param('oscillator.tune', 'v', 2));
  const g = M.song.micro[0].graph;
  for (const k of [0, 1, 6, 7]) {
    const cube = await heard(at(M.song, C8.at(k)), 0.6), one = R.entry(C8.view(g, k), 'T'); one.gain = M.song.micro[0].gain; const s = clone(M.song); s.micro[0] = one; s.tracks[1].patch.rackCube = 0; const alone = await heard(s, 0.6);
    assert(rms(alone) > 0.02); const off = alike(cube, alone, k === 7 ? 440 : 220); assert(off < 0.02 && Math.abs(rms(cube) / rms(alone) - 1) < 0.02, 'corner ' + (k + 1) + ': ' + off.toFixed(4) + ' ' + rms(cube) / rms(alone));
  }
  const mid = await heard(at(M.song, [127, 127, 64]), 0.6), hz = pitchOf(mid.subarray(SR / 5)).hz; assert(hz > 300 && hz < 350, 'half way in Z from x1 to x2 the pitch is x1.5: ' + hz);
});
test('a path carries the point', async () => {
  await mount(await make('let o = oscillator(r, "OSCILLATOR", 1)\ncords([[o.sine, v.in1]])')); edit(q => { C8.start(q); return q; }); for (const k of [1, 3, 5, 7]) corner(k, param('oscillator.tune', 'v', 2));
  const s = clone(M.song), p = s.tracks[1].patch; p.paths = [window.S88.path({ places: [{ x: 0, y: 0, z: 0 }, { x: 127, y: 0, z: 0, time: 1000 }] })]; p.ops[0].drive = 1; const y = await heard(s, 1.6);
  const a = pitchOf(y.subarray(1000, 5000)).hz, b = pitchOf(y.subarray(SR * 1.2)).hz; assert(a < 250 && Math.abs(b - 440) < 5, a + ' to ' + b);
});
test('a cube comes back from its script and its preset, and an old rack has none', async () => {
  await mount(await make('let o = oscillator(r, "OSCILLATOR", 1)\ncords([[o.saw, v.in1]])')); edit(q => { C8.start(q); return q; }); corner(3, param('oscillator.tune', 'v', 3)); corner(4, s => { s.wires = s.wires.filter(w => w.to !== 'vca.g1' || w.in !== 'a' && w.in !== 0); });
  assert(Doc.dispatch([O.set(['tracks', 1, 'patch', 'ops', 0, 'posY'], 99)], { label: 'POSITION' }));
  const g = M.song.micro[0].graph, b = await R.run(A.rackScript(M.song.micro[0]), { lib }); assert(b.ok, b.line + ' ' + b.error); assert.deepEqual(b.built[0].graph.cube, g.cube); assert.deepEqual(b.built[0].entry.wave.code, M.song.micro[0].wave.code);
  const d = await Hosts.read(Hosts.write(M.song, 1)); assert(!d.error); await init(3); const p = Hosts.presetOps(M.song, 2, d.data); assert(!p.error, p.error); Doc.dispatch(p.ops, { label: 'P' }); assert.deepEqual(M.song.micro[0].graph.cube, g.cube); assert.equal(M.song.tracks[2].patch.rackCube, 1); assert.equal(M.song.tracks[2].patch.ops[0].posY, 99);
  const old = (await R.run(file('west-200'), { lib })).built[0].graph; assert(!old.cube); assert.deepEqual(Passes.wants(old), { cube: false, routes: [] }); assert.equal(Passes.prepare(old), old, 'untouched');
});
test('VARY moves a corner\'s knobs inside their reach and no switch', async () => {
  const x = await make('let o = oscillator(r, "OSCILLATOR", 1)\ncords([[o.saw, v.in1]])'), g = clone(x.graph); C8.start(g); let seed = 1; const out = C8.vary(g, 2, 0.4, (n, p) => (p === 'amt' ? { lo: 0, hi: 1 } : null), () => (seed = seed * 16807 % 2147483647) / 2147483647);
  assert(C8.differs(out).knobs > 2); for (const [k, v] of Object.entries(out.cube.corners[2])) { assert(/\.amt$/.test(k)); assert(v >= 0 && v <= 1); } assert(!Object.keys(out.cube.corners[1]).length);
});
test('how the key is played is a voltage, a voice at a time, on slots nothing else has', async () => {
  await mount(await make('let o = oscillator(r, "OSCILLATOR", 1)\nlet t = touch(r, "TOUCH")\ncords([[o.sine, v.in1], [t.wheel, o.voct]])'));
  const p = M.song.tracks[1].patch, used = p.mod.filter(q => q.amt).map(q => q.dst); assert.deepEqual(used, ['RACK 12', 'RACK 11', 'RACK 10']); const e = await engine(M.song); e.call('noteOn', 1, 57, 110); const a = pitchOf(e.play(0.5).subarray(4800)).hz; e.call('modWheel', 1); e.play(0.3); const b = pitchOf(e.play(0.5)).hz; assert(Math.abs(a - 220) < 2 && Math.abs(b - 440) < 4, a + ' ' + b);
  const as = Hosts.assignOps(M.song, 1, 'oscillator.tune.v', undefined); assert(!as.error && as.slot === 0); Doc.dispatch(as.ops, { label: 'MOVE' });
  edit(g => { R.removeModule(g, 'TOUCH'); return g; }); assert.equal(M.song.tracks[1].patch.mod.filter(q => q.amt).length, 0, 'its routes go with it'); Doc.undo(); assert.equal(M.song.tracks[1].patch.mod.filter(q => q.amt).length, 3);
});
test('a key leant on moves its own voice, by MIDI poly pressure', async () => {
  await mount(await make('let o = oscillator(r, "OSCILLATOR", 1)\nlet t = touch(r, "TOUCH")\ncords([[o.sine, v.in1], [t.pressure, o.voct]])')); const s = clone(M.song), ch = s.tracks[1].midiCh; s.tracks[1].mode = 0; s.tracks[1].sends = [0, 0, 0]; for (const m of s.micro) m.juice = 0; const e = await engine(s);
  e.midi(0x90 | ch - 1, 57, 110); e.midi(0x90 | ch - 1, 64, 110); const lvl = (x, hz) => levels(x, hz)[0], low = e.play(0.6).subarray(9600); assert(lvl(low, 220) > 0.01 && lvl(low, 329.63) > 0.01 && lvl(low, 440) < 0.003);
  e.midi(0xA0 | ch - 1, 57, 127); e.play(0.3); const y = e.play(0.5); assert(lvl(y, 440) > 0.01, 'an octave up'); assert(lvl(y, 329.63) > 0.01, 'and the other where it was'); assert(lvl(y, 220) < 0.003);
});
test('TRACK IN hears another track, muted or not, while a key is held here', async () => {
  await mount(await make('let t = trackin(r, "TRACK IN")\ncords([[t.out, v.in1]])')); const s = clone(M.song), src = s.tracks[2]; Object.assign(src.patch.ops[0], { type: 'OSC', wave: 0, level: 100 }); src.mode = 0; src.mute = 1; src.inserts = [];
  const go = q => heard(q, 0.8, 40, e => e.call('noteOn', 2, 69, 110)); assert(rms(await go(s)) < 1e-5); s.tracks[1].patch.trackIn = [[2, 0, 0, 0]]; assert(M.song && window.S88Schema.validate(s).length === 0); const y = (await go(s)).subarray(SR / 4); assert(rms(y) > 0.01, 'heard: ' + rms(y)); assert(Math.abs(pitchOf(y, 200).hz - 440) < 4, 'at its own pitch: ' + pitchOf(y, 200).hz);
  const e = await engine(s); e.call('noteOn', 2, 69, 110); assert(rms(e.play(0.5)) < 1e-5, 'nothing with no key down');
});
test('SLOTS brings the other slots in, not heard by themselves', async () => {
  await mount(await make('let t = slotsin(r, "SLOTS")\ncords([[t.out, v.in1]])')); const s = clone(M.song), p = s.tracks[1].patch; Object.assign(p.ops[1], { type: 'OSC', wave: 0, level: 0, env: clone(p.ops[0].env) });
  assert(rms(await heard(s, 0.5)) < 1e-4); p.opLinks = [[1, 0, 1, 6]]; for (const key of [45, 57, 72]) { const y = (await heard(s, 0.8, key)).subarray(SR / 4), hz = 440 * 2 ** ((key - 69) / 12); assert(rms(y) > 0.05 && peak(y) < 0.9); assert(Math.abs(1200 * Math.log2(pitchOf(y).hz / hz)) < 10, pitchOf(y).hz + ' for ' + hz); }
  let step = 0; const y = await heard(s, 0.8); for (let i = 9601; i < y.length; ++i) step = Math.max(step, Math.abs(y[i] - y[i - 1])); assert(step < 0.05, 'a sine with no jump in it: ' + step);
});
