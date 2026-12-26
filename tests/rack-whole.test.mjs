// A whole instrument in a rack (ui/os/core/rack-whole.js, src/stellate88/Graph.cpp): one module with its own sound and a few jacks,
// which another module beside it does not change.
import assert from 'node:assert/strict';
import test from 'node:test';
import { A, C, Doc, Hosts, M, MC, R, clone, engine, init, mountRack, peak, pitchOf, rms } from './hosts-kit.mjs';
const W = window.S88Wholes, K = window.S88RackCase, LFO = {'lib': 'cabinet', 'fn': 'lfo901', 'title': 'CABINET 901 LFO', 'args': [5]};
const design = () => { const at = R.rackAt(M.song, 1); return M.song.micro[at.design]; }, graph = () => design().graph;
const heard = async (secs = .8, key = 48, then = null) => { const e = await engine(Hosts.expand(M.song)); e.call('noteOn', 1, key, 100); const s = e.stereo(secs); if (then) then(e); return s; };
const same = (a, b) => a.l.every((v, i) => v === b.l[i]) && a.r.every((v, i) => v === b.r[i]);
const put = async id => { await init(3); await mountRack(W.get(id).rack, 1); await C.exec('track.select', { t: 1 }); };
const number = (g, v, to) => { g.nodes.push({ id: 'one', type: 'NUMBER', mod: 'ONE', x: 0, y: 0, jout: { v: 'OUT' }, p: { v } }); R.wire(g, MC.NODES, { from: 'one', out: 0, to, in: 0 }); };
const edit = change => { const g = clone(graph()); change(g); const e = R.editOps(M.song, R.rackAt(M.song, 1), g); assert.equal(e.error, ''); assert(Doc.dispatch(e.ops, { label: 'E' }) !== false); };
const jackOf = (x, name) => R.rackOf(graph()).modules.find(m => m.name === x.name).jacks.find(j => j.name === name);

for (const w of W.ALL) test(w.title + ' is one module, and another beside it changes nothing of it', async () => {
  await put(w.id); const x = W.list(graph()); assert.equal(x.length, 1); assert.equal(x[0].whole, w);
  const before = R.rackOf(graph()).modules, mine = before.find(m => m.name === x[0].name); assert.deepEqual(before.map(m => m.name).filter(n => !/^(KEYS|OUT|IN)$/.test(n)), [x[0].name]);
  if (!w.own) assert.deepEqual(['PITCH', 'GATE', ...w.jacks.map(j => j.name)].filter(n => !mine.jacks.some(j => j.name === n && j.dir === 'in')), []);
  const a = await heard(); assert(rms(a.l) > .003, 'it sounds: ' + rms(a.l)); assert(peak(a.l) < 1.5);
  const was = clone(graph()), marks = Doc.undoDepth ? Doc.undoDepth() : 0; void marks;
  assert.notEqual(await C.exec('rack.module', { def: LFO }), false, A.rackError); const now = graph();
  assert(now.case, 'it stands in a case'); const m = R.rackOf(now).modules.find(q => q.name === x[0].name); assert.deepEqual(m, mine);
  const { list, rows } = K.places(now), unit = list.find(q => q.name === x[0].name); assert.equal(unit.rows, w.rows); assert(rows.length <= now.case.rows); assert.equal(list.length, 2);
  assert(same(a, await heard()), 'the same to the sample');
  await C.exec('edit.undo', {}); assert.deepEqual(clone(graph()), was); assert(same(a, await heard()));
});

test('an octave in PITCH is an octave, of a model and of a patch', async () => {
  for (const id of ['walnut', 'dx7', 'silverfish']) {
    await put(id); const x = W.list(graph())[0], a = await heard(1); edit(g => number(g, 1, jackOf(x, 'PITCH').node)); const b = await heard(1), p = pitchOf(a.l), q = pitchOf(b.l);
    assert(Math.abs(q.hz / p.hz - 2) < .02, id + ' ' + p.hz + ' ' + q.hz);
  }
});

test('GATE holds it and lets it go while the key is down, and shut it is silent', async () => {
  for (const id of ['walnut', 'dx7', 'quintet']) {
    await put(id); const x = W.list(graph())[0]; edit(g => number(g, 0, jackOf(x, 'GATE').node)); assert(peak((await heard(.5)).l) < 1e-6, id + ' shut');
    edit(g => R.param(g, MC.NODES, { id: 'one', name: 'v', value: 1 })); assert(rms((await heard(.5)).l) > .003, id + ' open');
    edit(g => { g.nodes = g.nodes.filter(n => n.id !== 'one'); g.wires = g.wires.filter(q => q.from !== 'one'); g.nodes.push({ id: 'l', type: 'LFO', mod: 'L', x: 0, y: 0, p: { hz: 3 } }); R.wire(g, MC.NODES, { from: 'l', out: 0, to: jackOf(x, 'GATE').node, in: 0 }); });
    const y = (await heard(2)).l; assert(rms(y) > .001, id + ' pulsed');
  }
});

test('a jack moves what it says, and empty costs nothing', async () => {
  for (const [id, name, v] of [['dx7', 'BRIGHT', 1], ['dx7', 'FEEDBACK', 1], ['dx7', 'LEVEL', .5], ['juno60', 'CUTOFF', 1], ['vcs3', 'CUTOFF', -1]]) {
    await put(id); const x = W.list(graph())[0], a = await heard(.6), size = design().wave.code.length; void size; edit(g => number(g, v, jackOf(x, name).node)); const b = await heard(.6);
    assert(!same(a, b), id + ' ' + name); if (name === 'LEVEL') assert(Math.abs(rms(b.l) / rms(a.l) - .5) < .12, String(rms(b.l) / rms(a.l)));
  }
});

test('a knob inside is a knob of the rack: a lane has it, and undo', async () => {
  await put('dx7'); const x = W.list(graph())[0], key = 'dx7>panel.index', p = Hosts.params(M.song, 1).find(q => q.key === key + '.v'); assert(p, 'listed'); const a = await heard();
  await C.exec('rack.param', { node: key, name: 'v', value: 0, even: true }); assert.equal(W.nodeOf(graph(), key).p.v, 0); assert(!same(a, await heard()));
  await C.exec('edit.undo', {}); await C.exec('instrument.assign', { t: 1, key: key + '.v' }); const q = Hosts.params(M.song, 1).find(z => z.key === key + '.v'); assert(q.slot >= 0);
  const sent = Hosts.expand(M.song).tracks[1].patch.ops[0], net = JSON.parse(sent.net); assert(net.cables.some(c => c[0] === 'knob.' + (q.slot + 1) && c[1].startsWith('u ')), 'its slot hears the knob'); void x;
  await C.exec('track.knob', { t: 1, key: key + '.v', value: 0 }); assert(!same(a, await heard()));
});

test('taken apart it is modules again, and sounds alike', async () => {
  await put('dx7'); const a = await heard(); assert.notEqual(await C.exec('rack.apart', { name: W.list(graph())[0].name }), false, A.rackError);
  assert.equal(W.list(graph()).length, 0); assert(R.rackOf(graph()).modules.length > 8); const b = await heard(); assert(Math.abs(rms(b.l) / rms(a.l) - 1) < .15, String(rms(b.l) / rms(a.l)));
});

test('taken apart with a cord in a jack of it, and after its face was turned', async () => {
  await put('dx7'); await C.exec('rack.module', { def: LFO }); const x = W.list(graph())[0], lfo = R.rackOf(graph()).modules.find(m => /LFO/.test(m.name)).jacks.find(j => j.dir === 'out');
  assert.notEqual(C.exec('rack.wire', { from: lfo.node, out: lfo.port, to: jackOf(x, 'BRIGHT').node, in: 0 }), false, A.rackError); const was = clone(graph()); R.entry(clone(graph()), 'X'); await heard(.1); assert.deepEqual(clone(graph()), was, 'played, it is not written on');
  assert.notEqual(C.exec('rack.face', { name: x.name, set: { index: .8 } }), false, A.rackError); await heard(.1);
  assert.notEqual(await C.exec('rack.apart', { name: x.name }), false, A.rackError); assert.equal(W.list(graph()).length, 0);
});

test('the controls of a drawn face turn what they turn, once, and one Undo puts them back', async () => {
  for (const [id, k] of [['dx7', 'index'], ['juno60', 'cutoff'], ['k5', 'harm.3']]) {
    await put(id); const x = W.list(graph())[0], a = await heard(), was = clone(graph()); assert(k in window.S88SynthbookLab.faceOf(x), id + ' has ' + k);
    assert.notEqual(C.exec('rack.face', { name: x.name, set: { [k]: .95 } }), false, A.rackError); assert.equal(window.S88SynthbookLab.faceOf(W.list(graph())[0])[k], .95); assert(!same(a, await heard()), id + ' ' + k + ' is heard');
    await C.exec('edit.undo', {}); assert.deepEqual(clone(graph()), was); assert(same(a, await heard()));
  }
});

test('another program of an instrument in a case: what stands beside it and what is patched stay', async () => {
  await put('orrery'); await C.exec('rack.module', { def: LFO }); const x = W.list(graph())[0], lfo = R.rackOf(graph()).modules.find(m => /LFO/.test(m.name)).jacks.find(j => j.dir === 'out'); C.exec('rack.wire', { from: lfo.node, out: lfo.port, to: jackOf(x, 'CUTOFF').node, in: 0 });
  const other = JSON.parse((await import('node:fs')).readFileSync(new URL('../ui/spl/racks.json', import.meta.url), 'utf8')).racks.find(r => /^orrery-/.test(r.id)), a = await heard(), was = clone(graph()); assert(other, 'it has programs');
  assert.notEqual(await C.exec('rack.program', { name: x.name, id: other.id }), false, A.rackError); assert.equal(window.S88Wholes.at(graph(), x.name).node.program, other.id, 'its lit key'); assert(!same(a, await heard())); assert.equal(graph().wires.length, was.wires.length); assert.deepEqual(graph().case, was.case); assert.equal(R.rackOf(graph()).modules.length, R.rackOf(was).modules.length);
  await C.exec('edit.undo', {}); assert.deepEqual(clone(graph()), was); assert(same(a, await heard()));
});

test('a rack with a whole instrument in it, written as SPL and read again', async () => {
  await put('dx7'); await C.exec('rack.module', { def: LFO }); const was = clone(graph()), a = await heard(), text = Hosts.write(M.song, 1), { data, error } = await Hosts.read(text); assert(!error, error);
  await C.exec('instrument.put', { t: 1, data }); assert.deepEqual(clone(graph()).nodes.map(n => n.id).sort(), was.nodes.map(n => n.id).sort()); assert(same(a, await heard()));
});

test('two whole instruments in one rack, one playing the other', async () => {
  await put('dx7'); assert.notEqual(await C.exec('rack.module', { def: { whole: 'walnut' } }), false, A.rackError); const x = W.list(graph()); assert.equal(x.length, 2);
  const out = R.rackOf(graph()).modules.find(m => m.name === x[1].name).jacks.find(j => j.name === 'OSC 3'), a = await heard();
  await C.exec('rack.wire', { from: out.node, out: out.port, to: jackOf(x[0], 'BRIGHT').node, in: 0 }); assert(!same(a, await heard()));
});

test('it sounds the same whatever the block, and goes quiet when let go', async () => {
  await put('dx7'); edit(g => { number(g, .5, jackOf(W.list(graph())[0], 'PITCH').node); g.nodes.push({ id: 'l', type: 'LFO', mod: 'L', x: 0, y: 0, p: { hz: 3 } }); R.wire(g, MC.NODES, { from: 'l', out: 0, to: jackOf(W.list(graph())[0], 'GATE').node, in: 0 }); });
  const take = async size => { const e = await engine(Hosts.expand(M.song)); e.call('noteOn', 1, 48, 100); return e.stereo(1, size).l; }, a = await take(128); assert(rms(a) > .001); for (const size of [64, 32]) { const b = await take(size); assert(a.every((v, i) => Math.abs(v - b[i]) < 1e-5), 'blocks of ' + size); }
  const e = await engine(Hosts.expand(M.song)); e.call('noteOn', 1, 48, 100); e.play(.3); e.call('noteOff', 1, 48); e.play(8); assert(peak(e.play(.2)) < 1e-4);
});
