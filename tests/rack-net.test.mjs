// A rack among the engine's models (ui/os/core/rack-net.js, src/stellate88/UnitRack.cpp, docs/RACK-CUBE.md): a rack as one slot
// of a signal graph, and a model as a module of a rack.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Doc, Hosts, M, MC, R, SR, clone, engine, file, init, lib, pitchOf, rms } from './hosts-kit.mjs';
const Net = window.S88RackNet, Units = window.S88NetUnits;
const HEAD = 'use "euro-systems"\nlet r = eurorack("T", 2, 104)\nlet k = keyed(r, "KEYS")\nlet v = amplifiers(r, "VCA")\nlet y = output2(r, "OUTPUT")\ncords([[k.gate, v.cv1], [v.out1, y.in1]])\n', TAIL = '\nplay(r, 200)\n';
const make = async src => { const b = await R.run(HEAD + src + TAIL, { lib }); assert(b.ok, b.line + ': ' + b.error); assert(!b.built[0].entry.error, b.built[0].entry.error); return b.built[0]; };
const mount = async x => { await init(3); assert(Doc.dispatch(R.mountOps(M.song, 1, x), { label: 'RACK' }) !== false); };
const heard = async (song, secs = 1, key = 57) => { const e = await engine(Hosts.expand(song)); e.call('noteOn', 1, key, 110); return e.play(secs); };
/** SONG with track 1's operator a NET playing PATCH */
const asNet = (song, net) => { const s = clone(song), op = s.tracks[1].patch.ops[0]; op.type = 'NET'; op.net = JSON.stringify(net); op.live = 0; return s; };

test('a rack in a slot sounds as the rack does by itself', async () => {
  await mount(await make('let o = oscillator(r, "OSCILLATOR", 1)\ncords([[o.saw, v.in1]])'));
  const net = Net.netOf(M.song.micro[0]), e = await engine(M.song); assert.equal(net.slots.length, 1); assert.equal(e.call('net.check', JSON.stringify(net)).ok, true);
  const a = await heard(M.song), b = await heard(asNet(M.song, net));
  assert(rms(b) > 0.01); assert(Math.abs(pitchOf(b.subarray(9600)).hz - 220) < 1); assert(Math.abs(rms(b) / rms(a) - 1) < 0.1, rms(b) / rms(a));
});
test('every model makes a module whose knobs start where the unit does', async () => {
  const x = await make('let o = oscillator(r, "OSCILLATOR", 1)\ncords([[o.saw, v.in1]])');
  for (const u of Units.all()) { if (u.name === 'rack' || u.name.startsWith('fx:')) continue; // (effects: rack-fx.test.mjs)
    const g = clone(x.graph); assert.equal(Net.add(g, { unit: u.name, mod: 'M', id: 'm', x: 0, y: 0 }), '', u.name);
    const e0 = R.entry(clone(g), 'T'); assert.equal(Net.netOf(e0).slots.length, 1, 'not patched, it is no part of the sound'); const out = g.nodes.find(q => q.mod === 'M' && q.type === 'MODEL OUT'), into = g.wires.find(w => w.from.startsWith('oscillator.') && w.to.startsWith('vca.')); if (!out) continue; into.from = out.id; into.out = 'out';
    const e = R.entry(g, 'T'); assert(!e.error, u.name + ' ' + e.error); const n = Net.netOf(e); assert(n, u.name); assert.equal(n.slots.length, 2); const m = n.slots.find(q => q.unit === u.name);
    for (const i of u.in) assert.equal(m.set[i.name], +i.def.toPrecision(7), u.name + ' ' + i.name); }
});
const model = (g, unit, mod, id = mod.toLowerCase().replace(/\W/g, '')) => { assert.equal(Net.add(g, { unit, mod, id, x: 0, y: 0 }), ''); return id; };
const cord = (g, from, to) => R.wire(g, MC.NODES, { from, out: 0, to, in: 0 });
const compiled = g => { const e = R.entry(g, 'T'); assert(!e.error, e.error); const net = Net.netOf(e); assert(net); return { e, net }; };
test('a string struck by a hammer goes through the rack\'s own amplifier', async () => {
  const x = await make('let o = oscillator(r, "OSCILLATOR", 1)\ncords([[o.saw, v.in1]])'), g = clone(x.graph), h = model(g, 'hammer', 'HAMMER'), s = model(g, 'string', 'STRING');
  const into = g.wires.find(w => w.from.startsWith('oscillator.') && w.to.startsWith('vca.')); assert(into); g.wires = g.wires.filter(w => w !== into); g.wires.push({ ...into, from: s + '.o_bridge', out: 'out' });
  cord(g, h + '.k_head', s + '.j_contact'); const { net } = compiled(g); assert.equal(net.joints.length, 1); assert.equal(net.joints[0][2], 'hold');
  await mount(x); const e = await engine(M.song); assert.equal(e.call('net.check', JSON.stringify(net)).ok, true, JSON.stringify(e.call('net.check', JSON.stringify(net))));
  const y = await heard(asNet(M.song, net), 1.5), p = pitchOf(y.subarray(4800)); assert(rms(y) > 0.003); assert(Math.abs(p.hz - 220) < 6 && p.sure > 0.8, JSON.stringify(p));
});
test('the rack moves a model: an octave a volt, and a cord to its own output is a signal, not a joint', async () => {
  const x = await make('let l = oscillator(r, "OSCILLATOR", 1)\ncords([[l.saw, v.in1]])'), g = clone(x.graph), o = model(g, 'osc', 'MODEL OSC', 'mosc');
  g.nodes.push({ id: 'one', type: 'NUMBER', mod: 'ONE', x: 0, y: 0, p: { v: 1 } }); cord(g, 'one', o + '.i_tune');
  const into = g.wires.find(w => w.from.startsWith('oscillator.') && w.to.startsWith('vca.')); into.from = o + '.o_out'; into.out = 'out';
  const { net } = compiled(g); assert(net.cables.some(c => c[0] === 'rack.out.1')); await mount(x); const y = await heard(asNet(M.song, net)), p = pitchOf(y.subarray(9600)); assert(Math.abs(p.hz - 440) < 3, JSON.stringify(p));
  const bad = clone(g); model(bad, 'string', 'STRING'); cord(bad, 'one', 'string.j_contact'); assert.match(String(R.entry(bad, 'T').error), /joint/i);
});
test('the song keeps its rack: the engine is given the patch, and what comes back is the rack again', async () => {
  const x = await make('let o = oscillator(r, "OSCILLATOR", 1)\ncords([[o.saw, v.in1]])'), g = clone(x.graph), o = model(g, 'osc', 'MODEL OSC', 'mosc'), into = g.wires.find(w => w.from.startsWith('oscillator.') && w.to.startsWith('vca.')); into.from = o + '.o_out'; into.out = 'out';
  await mount(x); assert.equal(Hosts.expand(M.song), M.song, 'an ordinary rack goes as it is'); const e = R.editOps(M.song, R.rackAt(M.song, 1), g); assert.equal(e.error, ''); assert(Doc.dispatch(e.ops, { label: 'E' }) !== false);
  const sent = Hosts.expand(M.song); assert.equal(sent.tracks[1].patch.ops[0].type, 'NET'); assert.equal(M.song.tracks[1].patch.ops[0].type, 'TABLE'); assert.deepEqual(Hosts.strip(clone(sent), M.song).tracks[1].patch, clone(M.song.tracks[1].patch));
  const p = pitchOf((await heard(M.song)).subarray(9600)); assert(Math.abs(p.hz - 220) < 1, JSON.stringify(p));
  const s = clone(M.song); s.micro[0] = x.entry; s.tracks[1].patch.ops[1] = clone(s.tracks[1].patch.ops[0]); const two = Hosts.expand(s).tracks[1].patch.ops; assert.deepEqual([two[0].type, two[1].type], ['TABLE', 'NET'], 'the second rack of a sound has a machine too');
});
test('corners of a rack with models: a knob and a joint are each corner\'s own', async () => {
  const x = await make('let o = oscillator(r, "OSCILLATOR", 1)\ncords([[o.saw, v.in1]])'), g = clone(x.graph), C8 = window.S88RackCube, h = model(g, 'hammer', 'HAMMER'), s = model(g, 'string', 'STRING'), into = g.wires.find(w => w.from.startsWith('oscillator.') && w.to.startsWith('vca.')); into.from = s + '.o_bridge'; into.out = 'out';
  cord(g, h + '.k_head', s + '.j_contact'); C8.start(g); const c = C8.view(g, 1); R.param(c, MC.NODES, { id: s + '.i_tune', name: 'v', value: 12 }); const { net } = compiled(C8.put(g, c, 1)); assert.equal(net.cube.length, 8); assert.equal(net.cube[1].slots.find(q => q.unit === 'string').set.tune, 12); assert.equal(net.cube[0].slots.find(q => q.unit === 'string').set.tune, 0);
  await mount(x); const e = await engine(M.song), ok = e.call('net.check', JSON.stringify(net)); assert.equal(ok.ok, true, ok.why);
  const e2 = R.editOps(M.song, R.rackAt(M.song, 1), C8.put(g, c, 1)); assert.equal(e2.error, ''); Doc.dispatch(e2.ops, { label: 'E' }); const q = clone(M.song); q.tracks[1].patch.ops[0].pos = 0; const a = pitchOf((await heard(q)).subarray(4800)); q.tracks[1].patch.ops[0].pos = 127; const b = pitchOf((await heard(q)).subarray(4800)); assert(Math.abs(a.hz - 220) < 6 && Math.abs(b.hz - 440) < 12, a.hz + ' ' + b.hz);
});
test('a rack as an effect: TRACK IN is the track it is on, its knobs are the insert\'s, and MIX is dry to wet', async () => {
  const x = await make('let t = trackin(r, "TRACK IN")\ncords([[t.out, v.in1]])'); await mount(x); const s = clone(M.song), i = 0, dry = clone(s); // (track 1 plays a sine; the rack hangs on its insert)
  s.tracks[1].patch = window.S88.patch({}); s.tracks[1].patch.ops[0] = window.S88.op({ type: 'OSC', wave: 0 }); s.tracks[1].inserts = [Hosts.effectOf(M.song, i)]; dry.tracks[1].patch = clone(s.tracks[1].patch); dry.tracks[1].inserts = [];
  const sent = Hosts.expand(s); assert(sent.tracks[1].inserts[0].net); assert(!s.tracks[1].inserts[0].net); assert.deepEqual(Hosts.strip(clone(sent), s).tracks[1].inserts, s.tracks[1].inserts);
  // Instrument Factory stores an inline body beside a compiled rack. Keep the inline graph.
  const hybrid = clone(s);
  hybrid.tracks[1].inserts.push({ type: 'USER', net: JSON.stringify({v:2, slots:[{unit:'body'}]}) });
  assert.deepEqual(Hosts.strip(clone(Hosts.expand(hybrid)), hybrid).tracks[1].inserts, hybrid.tracks[1].inserts);
  const a = await heard(dry), b = await heard(s), off = clone(s); off.tracks[1].inserts[0].mix = 0; const c = await heard(off); const lev = q => rms(q.subarray(9600));
  assert(lev(a) > 0.01); assert(lev(b) > 0.2 * lev(a) && lev(b) < 1.5 * lev(a), 'wet ' + lev(b) + ' of ' + lev(a)); assert(Math.abs(pitchOf(b.subarray(9600)).hz - pitchOf(a.subarray(9600)).hz) < 1); assert(Math.abs(lev(c) / lev(a) - 1) < 0.01);
  const e = await engine(Hosts.expand(s)); e.call('noteOn', 1, 57, 110); e.play(0.5); e.call('noteOff', 1, 57); e.play(2); assert(rms(e.play(0.3)) < 1e-3, 'it ends');
});
test('the open strings of SYMPATHY ring on after the track it hangs on has stopped', async () => {
  const b = await R.run(file('eurorack-sympathy'), { lib }); assert(b.ok, b.error); await mount(b.built[0]); const s = clone(M.song); s.tracks[1].patch = window.S88.patch({}); s.tracks[1].patch.ops[0] = window.S88.op({ type: 'OSC', wave: 2, level: 60 }); const dry = clone(s); s.tracks[1].inserts = [Hosts.effectOf(M.song, 0)];
  const ring = async q => { const e = await engine(Hosts.expand(q)); e.call('noteOn', 1, 45, 100); e.play(1); e.call('noteOff', 1, 45); e.play(1); return rms(e.play(0.5)); }; assert(await ring(dry) < 1e-3); assert(await ring(s) > 0.01);
});
test('several players in one joint: two folds share a tube, and pulling one out leaves the other', async () => {
  const x = await make('let p = fold(r, "FOLD")\nlet q = fold(r, "FOLD 2")\nlet m = tube(r, "TUBE")\ncords([[p.mouth, m.mouth], [q.mouth, m.mouth], [m.bell_out, v.in1]])'), g = clone(x.graph), into = () => g.wires.filter(w => w.to === 'tube.j_mouth').map(w => w.from);
  assert.deepEqual(into(), ['fold.k_mouth', 'fold2.k_mouth']); assert.equal(compiled(g).net.joints.length, 2); R.unwire(g, MC.NODES, { to: 'tube.j_mouth', in: 0, from: 'fold.k_mouth' }); assert.deepEqual(into(), ['fold2.k_mouth']);
});
test('a rack with models comes back from its script', async () => {
  const x = await make('let p = bow(r, "BOW")\nlet m = string(r, "STRING")\nlet n = nest_patch(r, "NEST")\ncords([[p.hair, m.contact], [m.bridge_out, n.in], [n.sound, v.in1]])'), b = await R.run(window.S88App.rackScript({ ...x.entry, name: 'T' }), { lib }); assert(b.ok, b.line + ': ' + b.error);
  assert.deepEqual(Net.netOf(b.built[0].entry), Net.netOf(x.entry));
});
test('a signal graph names a rack of the song, in one slot or in every corner of a cube, and the song keeps the name', async () => {
  const b = await R.run(file('eurorack'), { lib }); assert(b.ok, b.error); await mount(b.built[0]);
  const name = M.song.micro[0].name, slots = [{ name: 'mine', unit: 'rack', config: { design: name }, level: 1 }], one = { v: 2, slots, cables: [] }, eight = { v: 2, cube: Array.from({ length: 8 }, (_, k) => ({ slots: k ? [{ name: 'mine', unit: 'rack', level: 1 }] : slots, cables: [] })), place: [0, 0, 0], paths: [['knob.x', 'x', 1]] };
  for (const net of [one, eight]) {
    const s = clone(M.song); s.tracks[1].patch = window.S88.patch({}); s.tracks[1].patch.ops[0] = window.S88.op({ type: 'NET', net: JSON.stringify(net) });
    const x = Hosts.expand(s), text = x.tracks[1].patch.ops[0].net; assert(!text.includes('"design"')); assert.equal(Hosts.expand(s).tracks[1].patch.ops[0], x.tracks[1].patch.ops[0], 'kept'); assert.deepEqual(Hosts.strip(x, s).tracks[1].patch.ops[0], s.tracks[1].patch.ops[0]);
    for (const c of JSON.parse(text).cube || [JSON.parse(text)]) assert(c.cables.some(q => q[1].startsWith('mine.')));
    const e = await engine(x), k = e.call('net.check', text); assert(!k.why, k.why); e.call('noteOn', 1, 57, 100); assert(rms(e.play(1)) > 0.01);
  }
});
test('another patch opened on the rack\'s track leaves the one hung on a track as it was', async () => {
  const of = async id => { const b = await R.run(file(id), { lib }); assert(b.ok, b.error); return b.built[0]; }, a = await of('eurorack-sympathy'); await init(3); Doc.dispatch(R.mountOps(M.song, 1, a), { label: 'RACK' });
  const d = R.rackAt(M.song, 1).design; Doc.dispatch([window.S88Ops.set(['tracks', 0, 'inserts'], [Hosts.effectOf(M.song, d)])], { label: 'HANG' }); const net = () => Hosts.expand(M.song).tracks[0].inserts[0].net, was = net(); assert(was);
  Doc.dispatch(R.mountOps(M.song, 1, await of('eurorack-bowed-wood')), { label: 'RACK' }); const now = R.rackAt(M.song, 1).design;
  assert.equal(M.song.micro[now].name, 'BOWED WOOD'); assert.notEqual(now, M.song.tracks[0].inserts[0].prog); assert.equal(net(), was);
});
