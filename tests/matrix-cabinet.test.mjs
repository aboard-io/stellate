// THE MATRIX CABINET (docs/MATRIX-CABINET.md): its switches (ui/os/core/rack-matrix.js, rack-passes.js) join jacks as cords do,
// its patch is written and read back as SPL, and every patch it ships with is heard: sounding, not clipped, in tune where
// it has a pitch, and silent once let go.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { A, H, M, MC, R, Doc, O, Passes, clone, engine, file, init, lib, mountRack, peak, pitchOf, rms, root } from './hosts-kit.mjs';
const X = window.S88RackMatrix, code = g => { const r = MC.compile(g, 'T'); assert.ok(r.ok, r.error); return JSON.stringify(r.prog.code); };
const build = async src => { const b = await R.run('use "matrix-systems"\ntrack.select track=1\nlet r = rack("T")\n' + src + '\nplay(r, 100)\n', { lib }); if (!b.ok) throw new Error('line ' + b.line + ': ' + b.error); return b.built[0]; };
const TWO = 'matrixrack(r)\nlet a = osc1004(r, "A", 1)\nlet b = osc1004(r, "B", 2)\nlet f = filtamp1006(r, "F")\nlet o = output(r, "OUTPUT")\nset("f.gain", "v", 1)\nsound(10, [f.amp, o.in1])\n';

test('a line is a cord: one output and one input on it compile to what a cord does', async () => {
  const slid = await build(TWO + 'sound(1, [a.saw, f.in1])'), cord = await build(TWO + 'patch(a.saw, f.in1)');
  assert.equal(code(slid.graph), code(cord.graph)); assert.notEqual(code(slid.graph), code((await build(TWO)).graph));
});
test('two outputs on a line are averaged, one output reaches every input, and off is off', async () => {
  const p = g => Passes.prepare(g), two = p((await build(TWO + 'sound(1, [a.saw, b.saw, f.in1, f.in2])')).graph);
  const gain = two.nodes.find(n => n.id.startsWith('_l') && n.type === 'GAIN'); assert.equal(gain.p.amt, 0.5);
  assert.deepEqual(two.wires.filter(w => w.from === gain.id).map(w => w.to).sort(), ['f.i1', 'f.i2']);
  const off = p((await build(TWO + 'sound(1, [a.saw, f.in1])\nsound(0, [a.saw])')).graph); assert.ok(!off.wires.some(w => w.to === 'f.i1'));
});
test('an input that stands above and below hears both; a cord takes it from the matrix', async () => {
  const both = Passes.prepare((await build(TWO + 'sound(3, [a.sine, f.acv1])\ncontrol(4, [b.sine, f.acv1])')).graph), into = both.wires.filter(w => w.to === 'f.a1'); assert.equal(into.length, 1);
  assert.equal(both.nodes.find(n => n.id === into[0].from).type, 'ADD');
  const cord = Passes.prepare((await build(TWO + 'sound(1, [a.saw, f.in1])\npatch(b.tri, f.in1)')).graph).wires.filter(w => w.to === 'f.i1'); assert.deepEqual(cord.map(w => w.from), ['b.osc']);
});
test('a line stops at its cabinet until it is linked to the next', async () => {
  const src = on => 'matrixrack(r)\nlet a = osc1004(r, "A", 1)\nlet o = output(r, "OUTPUT")\nsound(10, [o.in1])\nrow(r)\nlet v = voice1045(r, "V")\nsound(10, [v.voice])\n' + (on ? 'linked(0, "above", 10)' : '');
  assert.ok(!Passes.prepare((await build(src(false))).graph).wires.some(w => w.to === 'output.i')); assert.ok(Passes.prepare((await build(src(true))).graph).wires.some(w => w.from === 'v.lvl' && w.to === 'output.i'));
});
test('a matrix is written as SPL and read back the same; a module taken out takes its sliders', async () => {
  const x = (await R.run(file('matrix-cabinet-brass'), { lib })).built[0], text = A.rackScript({ name: 'T', tool: 'VOICE', graph: x.graph, knobs: x.entry.knobs, defaults: x.entry.defaults });
  const back = await R.run(text, { lib }); assert.ok(back.ok, back.line + ' ' + back.error); assert.deepEqual(back.built[0].graph.matrix, x.graph.matrix); assert.equal(code(back.built[0].graph), code(x.graph));
  const g = clone(x.graph), n = X.stands(g).length; R.removeModule(g, '1003 ENVELOPES'); assert.equal(X.stands(g).length, n - 2); assert.ok(!JSON.stringify(g.matrix).includes('1003'));
});
test('a slider moved in the song is one step, undone in one; a line may make a loop', async () => {
  await init(2); await mountRack('matrix-cabinet', 1); const at = R.rackAt(M.song, 1), was = JSON.stringify(M.song.micro[at.design]), g = clone(M.song.micro[at.design].graph);
  assert.ok(X.slider(g, { id: '1004osc1.sq', dir: 'out', port: 1, side: 'above', line: 1 })); const e = R.editOps(M.song, at, g); assert.equal(e.error, ''); Doc.dispatch(e.ops, { label: 'SLIDER' });
  assert.notEqual(JSON.stringify(M.song.micro[at.design]), was); Doc.undo(); assert.equal(JSON.stringify(M.song.micro[at.design]), was);
  const l = clone(g); X.slider(l, { id: '1006filtamp.ladder', dir: 'out', port: 0, side: 'above', line: 1 }); const round = R.editOps(M.song, at, l); assert.equal(round.error, ''); Doc.dispatch(round.ops, { label: 'LOOP' }); assert.notEqual(JSON.stringify(M.song.micro[at.design]), was);
  assert.ok(!X.slider(l, { id: '1006filtamp.i1', dir: 'in', port: 0, side: 'below', line: 1 }), 'a slider only where the jack has one');
});

// (the sequence is read with its clock slowed, so that its first step is long enough to read)
// what each patch plays under the key, and when it is steady enough to be read: [ratio to the key, from, to]
const TUNED = { '': [1, 0.5, 1], bass: [0.5, 0.05, 0.4], brass: [1, 0.15, 0.4], strings: [1, 1, 1.5], random: [0.5, 0.5, 1], duet: [0.5, 1, 1.5], ping: [2, 0.02, 0.12], sequence: [0.5, 0.2, 0.6], stepper: [1, 0.01, 0.11] };
for (const id of readdirSync(new URL('ui/spl/racks/', root)).filter(f => /^matrix-cabinet/.test(f)).map(f => f.slice(0, -4))) test(id + ' is heard', async () => {
  await init(2); const x = await mountRack(id, 1); assert.ok(x.entry.wave.code.length <= MC.MAXLIVE);
  if (id.endsWith('sequence')) { const at = R.rackAt(M.song, 1), g = clone(M.song.micro[at.design].graph); R.param(g, MC.NODES, { id: '1027sequencer.hz', name: 'hz', value: 0.3 }); R.param(g, MC.NODES, { id: '1003envelopes.e1s', name: 'v', value: 1 }); Doc.dispatch(R.editOps(M.song, at, g).ops, { label: 'SLOW' }); }
  for (const n of [45, 64]) {
    const e = await engine(M.song); e.call('noteOn', 1, n, 110); const y = e.play(2.5); assert.ok(rms(y) > 0.02, 'sounds at ' + n + ': ' + rms(y)); assert.ok(peak(y) < 0.95, 'clips at ' + n + ': ' + peak(y));
    const t = TUNED[id.slice(15)]; if (t) { const hz = 440 * 2 ** ((n - 69) / 12) * t[0], p = pitchOf(y.slice(t[1] * 48000 | 0, t[2] * 48000 | 0), hz * 0.6, hz * 1.7), cents = 1200 * Math.log2(p.hz / hz); assert.ok(Math.abs(cents) < 20, id + ' at ' + n + ' is ' + cents.toFixed(1) + ' cents out'); }
    e.call('noteOff', 1, n); e.play(8); assert.ok(rms(e.play(0.2)) < 0.002, 'lets go');
  }
});
H.done?.();
