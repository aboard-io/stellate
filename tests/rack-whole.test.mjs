// A whole instrument in a rack (ui/os/core/rack-whole.js, src/stellate88/Graph.cpp): one module with its own sound and a few jacks,
// which another module beside it does not change.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { A, C, Doc, Hosts, M, MC, R, clone, engine, file, init, lib, mountRack, peak, pitchOf, rms } from './hosts-kit.mjs';
const W = window.S88Wholes, K = window.S88RackCase, LFO = {'lib': 'cabinet', 'fn': 'lfo901', 'title': 'CABINET 901 LFO', 'args': [5]};
const design = () => { const at = R.rackAt(M.song, 1); return M.song.micro[at.design]; }, graph = () => design().graph;
const heard = async (secs = .8, key = 48, then = null) => { const e = await engine(Hosts.expand(M.song)); e.call('noteOn', 1, key, 100); const s = e.stereo(secs); if (then) then(e); return s; };
const same = (a, b) => a.l.every((v, i) => v === b.l[i]) && a.r.every((v, i) => v === b.r[i]);
const put = async id => { await init(3); await mountRack(W.get(id).rack, 1); await C.exec('track.select', { t: 1 }); };
const number = (g, v, to) => { g.nodes.push({ id: 'one', type: 'NUMBER', mod: 'ONE', x: 0, y: 0, jout: { v: 'OUT' }, p: { v } }); R.wire(g, MC.NODES, { from: 'one', out: 0, to, in: 0 }); };
const edit = change => { const g = clone(graph()); change(g); const e = R.editOps(M.song, R.rackAt(M.song, 1), g); assert.equal(e.error, ''); assert(Doc.dispatch(e.ops, { label: 'E' }) !== false); };
/** the same synth as it was before it could stand whole in a rack: its rack of parts on a track, with its effects on that */
const before = async id => { await init(3); const b = await R.run(file(W.get(id).rack).replace(/^design\.whole(.*)$/m, (_, q) => ((/fx=(\[.*\])/.exec(q) || [])[1] ? JSON.parse(/fx=(\[.*\])/.exec(q)[1]) : []).map(x => 'insert.add track=' + (/^track\.select track=(\d)/m.exec(file(W.get(id).rack)) || [0, 1])[1] + ' type="' + x + '"').join('\n')), { lib }); assert(b.ok, b.error); let x = b.built[0]; const L = window.S88WestLab, s = window.S88LabStore.get('west').fresh();
  // (the West Distributor's page has always put it on a track set as its drawing is: S88RackPlayer's build, and west.keep)
  if (id === 'west') { let g = clone(x.graph); L.dial(g, s); g = R.retire(g); x = { ...x, graph: g, entry: R.entry(g, L.RACK, x.about, x.entry.gain), name: L.RACK }; assert(!L.unit(g)); }
  Doc.dispatch(R.mountOps(M.song, 1, x), { label: 'R' }); if (id === 'west') Doc.dispatch(L.tank(M.song, 1, s), { label: 'R' }); await C.exec('track.select', { t: 1 }); };
const away = (a, b) => { let d = 0, n = 0; for (let i = 0; i < a.l.length; ++i) { d += (a.l[i] - b.l[i]) ** 2 + (a.r[i] - b.r[i]) ** 2; n += a.l[i] ** 2 + a.r[i] ** 2; } return 10 * Math.log10(d / n + 1e-20); };
const catalog = JSON.parse(readFileSync(new URL('../ui/spl/racks.json', import.meta.url), 'utf8')), OUTPUT = catalog.modules.find(m => m.title === 'EURO OUTPUT');
const net = () => JSON.parse(Hosts.expand(M.song).tracks[1].patch.ops[0].net || '{"slots":[],"cables":[]}'), outsOf = name => R.rackOf(graph()).modules.find(m => m.name === name).jacks.filter(j => j.dir === 'out');
const cord = (from, to, more = {}) => C.exec('rack.wire', { from: from.node, out: from.port, to: to.node, in: to.port, ...more });
const put2 = async def => { const had = new Set(R.rackOf(graph()).modules.map(m => m.name)); assert.notEqual(await C.exec('rack.module', { def }), false, A.rackError); return R.rackOf(graph()).modules.find(m => !had.has(m.name)).name; };
const jackOf = (x, name) => R.rackOf(graph()).modules.find(m => m.name === x.name).jacks.find(j => j.name === name);

for (const w of W.ALL.filter(q => !q.machine)) test(w.title + ' is one module, and another beside it changes nothing of it', async () => {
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
  for (const id of ['walnut', 'fm6', 'silverfish']) {
    await put(id); const x = W.list(graph())[0], a = await heard(1); edit(g => number(g, 1, jackOf(x, 'PITCH').node)); const b = await heard(1), p = pitchOf(a.l), q = pitchOf(b.l);
    assert(Math.abs(q.hz / p.hz - 2) < .02, id + ' ' + p.hz + ' ' + q.hz);
  }
});

test('a cable in GATE takes the instrument over from the keys, and pulled out it gives them back', async () => {
  for (const id of ['walnut', 'fm6', 'quintet']) {
    await put(id); const x = W.list(graph())[0], jack = jackOf(x, 'GATE').node, a = await heard(); edit(g => number(g, 0, jack));
    const shut = await engine(Hosts.expand(M.song)); shut.call('noteOn', 1, 48, 100); assert(peak(shut.play(.5)) < 1e-6, id + ' shut, though a key is down');
    edit(g => R.param(g, MC.NODES, { id: 'one', name: 'v', value: 1 })); const e = await engine(Hosts.expand(M.song)); assert(rms(e.play(.6)) > .003, id + ' open, and no key was ever down');
    e.call('noteOn', 1, 48, 100); e.call('noteOn', 1, 52, 100); e.call('noteOn', 1, 55, 100); e.play(.1); e.call('noteOff', 1, 48); e.call('noteOff', 1, 52); e.call('noteOff', 1, 55); e.play(1); assert(rms(e.play(.4)) > .001, id + ' goes on when the keys are let go');
    assert.equal(net().slots.filter(q => q.own && q.unit !== 'rack' || q.own && q.name === 'u ' + x.name).length, 1, 'one of it, not one a key');
    edit(g => { g.nodes = g.nodes.filter(n => n.id !== 'one'); g.wires = g.wires.filter(q => q.from !== 'one'); }); assert(same(a, await heard()), id + ' as it was, once it is out');
  }
});

test('a chord held over a cable in GATE is one voice, at the last key', async () => {
  await put('fm6'); const x = W.list(graph())[0]; edit(g => number(g, 1, jackOf(x, 'GATE').node));
  // The cable holds one decaying envelope open. Compare the dry voices at the same age.
  const play = async keys => {
    const e = await engine(Hosts.expand(M.song));
    for (const k of keys) { if (k != null) e.call('noteOn', 1, k, 100); e.play(.02); }
    e.play(.3); return e.play(.6);
  };
  await C.exec('track.mode', { t: 1, v: 0 });
  const one = await play([60, null, null]), three = await play([52, 55, 60]); assert(Math.abs(rms(three) / rms(one) - 1) < .1, 'as loud: ' + rms(three) / rms(one)); assert(Math.abs(pitchOf(three).hz / pitchOf(one).hz - 1) < .01);
});

test('a jack moves what it says, and empty costs nothing', async () => {
  for (const [id, name, v] of [['fm6', 'BRIGHT', 1], ['fm6', 'FEEDBACK', 1], ['fm6', 'LEVEL', .5], ['chorus6', 'CUTOFF', 1], ['pinmatrix', 'CUTOFF', -1]]) {
    await put(id); const x = W.list(graph())[0], a = await heard(.6), size = design().wave.code.length; void size; edit(g => number(g, v, jackOf(x, name).node)); const b = await heard(.6);
    assert(!same(a, b), id + ' ' + name); if (name === 'LEVEL') assert(Math.abs(rms(b.l) / rms(a.l) - .5) < .12, String(rms(b.l) / rms(a.l)));
  }
});

test('a knob inside is a knob of the rack: a lane has it, and undo', async () => {
  await put('fm6'); const x = W.list(graph())[0], key = 'fm6>panel.index', p = Hosts.params(M.song, 1).find(q => q.key === key + '.v'); assert(p, 'listed'); const a = await heard();
  await C.exec('rack.param', { node: key, name: 'v', value: 0, even: true }); assert.equal(W.nodeOf(graph(), key).p.v, 0); assert(!same(a, await heard()));
  await C.exec('edit.undo', {}); await C.exec('instrument.assign', { t: 1, key: key + '.v' }); const q = Hosts.params(M.song, 1).find(z => z.key === key + '.v'); assert(q.slot >= 0); edit(g => number(g, 0, jackOf(x, 'BRIGHT').node));
  const sent = Hosts.expand(M.song).tracks[1].patch.ops[0], net = JSON.parse(sent.net); assert(net.cables.some(c => c[0] === 'knob.' + (q.slot + 1) && c[1].startsWith('u ')), 'its slot hears the knob'); void x;
  await C.exec('track.knob', { t: 1, key: key + '.v', value: 0 }); assert(!same(a, await heard()));
});

test('taken apart it is modules again, and sounds alike', async () => {
  await put('fm6'); const a = await heard(); assert.notEqual(await C.exec('rack.apart', { name: W.list(graph())[0].name }), false, A.rackError);
  assert.equal(W.list(graph()).length, 0); assert(R.rackOf(graph()).modules.length > 8); const b = await heard(); assert(Math.abs(rms(b.l) / rms(a.l) - 1) < .15, String(rms(b.l) / rms(a.l)));
});

test('taken apart with a cord in a jack of it, and after its face was turned', async () => {
  await put('fm6'); await C.exec('rack.module', { def: LFO }); const x = W.list(graph())[0], lfo = R.rackOf(graph()).modules.find(m => /LFO/.test(m.name)).jacks.find(j => j.dir === 'out');
  assert.notEqual(C.exec('rack.wire', { from: lfo.node, out: lfo.port, to: jackOf(x, 'BRIGHT').node, in: 0 }), false, A.rackError); const was = clone(graph()); R.entry(clone(graph()), 'X'); await heard(.1); assert.deepEqual(clone(graph()), was, 'played, it is not written on');
  assert.notEqual(C.exec('rack.face', { name: x.name, set: { index: .8 } }), false, A.rackError); await heard(.1);
  assert.notEqual(await C.exec('rack.apart', { name: x.name }), false, A.rackError); assert.equal(W.list(graph()).length, 0);
});

test('the controls of a drawn face turn what they turn, once, and one Undo puts them back', async () => {
  for (const [id, k] of [['fm6', 'index'], ['chorus6', 'cutoff'], ['additive', 'harm.3']]) {
    await put(id); const x = W.list(graph())[0], a = await heard(), was = clone(graph()); assert(k in window.S88SynthbookLab.faceOf(x), id + ' has ' + k);
    assert.notEqual(C.exec('rack.face', { name: x.name, set: { [k]: .95 } }), false, A.rackError); assert.equal(window.S88SynthbookLab.faceOf(W.list(graph())[0])[k], .95); assert(!same(a, await heard()), id + ' ' + k + ' is heard');
    await C.exec('edit.undo', {}); assert.deepEqual(clone(graph()), was); assert(same(a, await heard()));
  }
});

test('the West Distributor: its face is what it sounds like, its leads are its own, and its lab and it are one', async () => {
  const L = window.S88WestLab, x = () => W.list(graph())[0], turn = set => C.exec('rack.face', { name: x().name, set }); await put('west'); const a = await heard(), was = clone(graph()), s = L.faceOf(x());
  assert.deepEqual(s, window.S88LabStore.get('west').fresh()); const inner = id => x().node.inner.nodes.find(n => n.id === id).p;
  for (const [set, id, name, value] of [[{ level1: .2 }, 'distributor.level1', 'amt', .2], [{ 'compass1.x': 0, 'compass1.y': 1 }, 'dial1.from', 'v', .25], [{ 'pin3.c': .55 }, 'distributor.pin3C', 'b', .55]]) { assert.notEqual(turn(set), false, A.rackError); assert(Math.abs(inner(id)[name] - value) < 1e-6, id); assert(!same(a, await heard()), id + ' is heard'); await C.exec('edit.undo', {}); assert.deepEqual(clone(graph()), was); }
  assert.notEqual(turn({ 'lead2.c': 'mix4.1' }), false, A.rackError); assert.equal(L.toName(L.faceOf(x()).leads.find(l => L.fromName(l) === '2c')), 'mix4.1'); assert(x().node.inner.wires.some(w => w.from === 'dial2.vC' && w.to === 'mixer.open4')); assert.equal(turn({ 'lead2.c': '9z' }), false); assert.equal(turn({ nothing: 1 }), false);
  assert.notEqual(turn({ spring: .9 }), false); assert.equal(x().node.fx[0].p[4], 55); assert.equal(x().node.fx[0].mix, 63); assert.equal(M.song.tracks[1].inserts.filter(q => q && q.type !== 'OFF').length, 0, 'its tank is its own');
  await C.exec('rack.param', { node: W.find(graph(), 'distributor.level2'), name: 'amt', value: .11, even: true }); assert.equal(L.faceOf(x()).distLevel[1], .11, 'turned at the part, the face shows it');
  assert.equal(L.track(), 1); await C.exec('west.set', { control: 'level3', value: .33 }); assert.equal(inner('distributor.level3').amt, .33); assert.equal(inner('distributor.level2').amt, .11, 'and nothing else moves');
  await put('west'); edit(g => number(g, .5, jackOf(x(), 'LEVEL').node)); const half = await heard(); assert(Math.abs(rms(half.l) / rms(a.l) - .5) < .03, 'LEVEL ' + rms(half.l) / rms(a.l));
});

test('what a page has beside its drawing is in the instrument\'s menu, and every control of its lab is turned in a rack', async () => {
  const run = (name, set) => C.exec('rack.face', { name, set }), cur = () => M.song.tracks[1].patterns[M.song.tracks[1].cur];
  for (const w of W.ALL.filter(q => q.page)) {
    await put(w.id); await C.exec('rack.module', { def: LFO }); const x = () => W.list(graph())[0], L = W.lab(w), menu = W.menu(x()), base = clone(graph()), first = L.faceOf(x()), n = M.song.tracks[1].patterns.length;
    if (w.lab) { // the West Distributor: its patches, its scales, its leads
      assert.deepEqual(menu.map(q => q.key), ['patch', 'scale', 'leads']); const a = await heard();
      for (const q of menu.slice(0, 2)) { assert(q.choices.length > 2 && q.choices.some(([v]) => v === q.value), q.key); const other = q.choices.find(([v]) => v !== q.value)[0]; assert.notEqual(run(x().name, { [q.key]: other }), false, A.rackError); assert.equal(W.menu(x()).find(m => m.key === q.key).value, other); assert(!same(a, await heard()), q.key + ' is heard'); await C.exec('edit.undo', {}); assert.deepEqual(clone(graph()), base); }
      run(x().name, { 'lead2.c': 'mix4.1' }); assert.notEqual(run(x().name, { leads: 'own' }), false, A.rackError); assert.deepEqual(L.faceOf(x()).leads.map(l => [L.fromName(l), L.toName(l)]).sort(), first.leads.map(l => [L.fromName(l), L.toName(l)]).sort()); assert.equal(run(x().name, { patch: 'none' }), false);
      const S = window.S88LabStore.get('west'); for (const k of S.keys()) { const c = S.setting(first, k); assert.notEqual(run(x().name, { [k]: c.names ? c.names[1] : c.hi }), false, k + ': ' + A.rackError); } continue;
    }
    assert.equal(menu[0].key, 'as'); const all = [...L.controls(w.page).keys()]; assert.notEqual(run(x().name, Object.fromEntries(all.map(k => [k, .3]))), false, w.id + ': ' + A.rackError);
    for (const q of L.wiresOf(L.pageOf(w.page))) { const i = q.place.lastIndexOf('/'), m = x().node.inner.nodes.find(z => z.id === q.place.slice(0, i)), T = m && MC.NODES[m.type].params.find(z => z[0] === q.place.slice(i + 1)); if (T) assert(Math.max(q.lo, q.hi) > T[2] * 1.5, w.id + ' ' + q.control + ' has its way in the part it turns'); }
    assert.notEqual(run(x().name, { as: 'drawn' }), false, w.id + ': ' + A.rackError); assert.deepEqual(L.faceOf(x()), clone(L.sheetOf(L.pageOf(w.page))), w.id + ' as drawn');
    const p = L.pageOf(w.page), tune = menu.find(q => q.run); assert.equal(!!tune, !!(p.notes || (p.riff || []).length), w.id); if (!tune) continue;
    assert.notEqual(C.exec(tune.run, { name: x().name }), false, w.id); assert.equal(M.song.tracks[1].patterns.length, n + 1); assert.deepEqual(cur().notes.map(q => [q.s, q.n]), L.tuneAt(x()).notes.map(q => [q.s, q.n]));
    if (p.notes) { const was = JSON.stringify(cur().notes), k = all.find(q => { const s = { ...first, [q]: first[q] > .5 ? 0 : 1 }; return JSON.stringify(p.notes(s)) !== JSON.stringify(p.notes(first)); }); assert(k, w.id); run(x().name, { [k]: first[k] > .5 ? 0 : 1 }); assert.notEqual(JSON.stringify(cur().notes), was, w.id + ': a step moves its pattern'); }
  }
});

test('another program of an instrument in a case: what stands beside it and what is patched stay', async () => {
  await put('orrery'); await C.exec('rack.module', { def: LFO }); const x = W.list(graph())[0], lfo = R.rackOf(graph()).modules.find(m => /LFO/.test(m.name)).jacks.find(j => j.dir === 'out'); C.exec('rack.wire', { from: lfo.node, out: lfo.port, to: jackOf(x, 'CUTOFF').node, in: 0 });
  const other = JSON.parse((await import('node:fs')).readFileSync(new URL('../ui/spl/racks.json', import.meta.url), 'utf8')).racks.find(r => /^orrery-/.test(r.id)), a = await heard(), was = clone(graph()); assert(other, 'it has programs');
  assert.notEqual(await C.exec('rack.program', { name: x.name, id: other.id }), false, A.rackError); assert.equal(window.S88Wholes.at(graph(), x.name).node.program, other.id, 'its lit key'); assert(!same(a, await heard())); assert.equal(graph().wires.length, was.wires.length); assert.deepEqual(graph().case, was.case); assert.equal(R.rackOf(graph()).modules.length, R.rackOf(was).modules.length);
  await C.exec('edit.undo', {}); assert.deepEqual(clone(graph()), was); assert(same(a, await heard()));
});

test('a rack with a whole instrument in it, written as SPL and read again', async () => {
  await put('fm6'); await C.exec('rack.module', { def: LFO }); const was = clone(graph()), a = await heard(), text = Hosts.write(M.song, 1), { data, error } = await Hosts.read(text); assert(!error, error);
  await C.exec('instrument.put', { t: 1, data }); assert.deepEqual(clone(graph()).nodes.map(n => n.id).sort(), was.nodes.map(n => n.id).sort()); assert(same(a, await heard()));
});

test('two whole instruments in one rack, one playing the other', async () => {
  await put('fm6'); assert.notEqual(await C.exec('rack.module', { def: { whole: 'walnut' } }), false, A.rackError); const x = W.list(graph()); assert.equal(x.length, 2);
  const out = R.rackOf(graph()).modules.find(m => m.name === x[1].name).jacks.find(j => j.name === 'OSC 3'), a = await heard();
  await C.exec('rack.wire', { from: out.node, out: out.port, to: jackOf(x[0], 'BRIGHT').node, in: 0 }); assert(!same(a, await heard()));
});

test('it sounds the same whatever the block, and goes quiet when let go', async () => {
  await put('fm6'); edit(g => { number(g, .5, jackOf(W.list(graph())[0], 'PITCH').node); g.nodes.push({ id: 'l', type: 'LFO', mod: 'L', x: 0, y: 0, p: { hz: 3 } }); R.wire(g, MC.NODES, { from: 'l', out: 0, to: jackOf(W.list(graph())[0], 'GATE').node, in: 0 }); });
  const take = async size => { const e = await engine(Hosts.expand(M.song)); e.call('noteOn', 1, 48, 100); return e.stereo(1, size).l; }, a = await take(128); assert(rms(a) > .001); for (const size of [64, 32]) { const b = await take(size); assert(a.every((v, i) => Math.abs(v - b[i]) < 1e-5), 'blocks of ' + size); }
  edit(g => { g.nodes.find(n => n.id === 'l').p.hz = 0; g.nodes = g.nodes.filter(n => n.id !== 'l'); g.wires = g.wires.filter(q => q.from !== 'l'); }); const e = await engine(Hosts.expand(M.song)); e.call('noteOn', 1, 48, 100); e.play(.3); e.call('noteOff', 1, 48); e.play(8); assert(peak(e.play(.2)) < 1e-4);
});

test('each drawn one sounds as it did before it was one, to the sample, with another module beside it too', async () => {
  for (const w of W.ALL.filter(q => q.page)) {
    await before(w.id);
    const s = clone(M.song), track = s.tracks[1];
    const motion = ['chorus6', 'ensemble', 'tonewheel'].includes(w.id);
    assert.equal(track.inserts.some(x => x.type === 'MODLAB'), motion, w.id);
    if (motion) {
      const original = await heard(.5);
      // The rack files now specify ModLab directly. Its settings must survive a song reload.
      Doc.load(s);
      assert(away(original, await heard(.5)) < -85, w.id + ' original');
    }
    const a = await heard(.5);
    await put(w.id);
    assert(same(a, await heard(.5)), w.id);
    await C.exec('rack.module', { def: LFO });
    assert(same(a, await heard(.5)), w.id + ' beside a module');
  }
});

test('and with a cord in a jack of it, when it is one of several units: as loud, held as long, a soft key as soft', async () => {
  for (const id of ['fm6', 'additive', 'wavetable']) for (const vel of [100, 30]) {
    const take = async () => { const e = await engine(Hosts.expand(M.song)); e.call('noteOn', 1, 48, vel); const a = e.stereo(.5); e.call('noteOff', 1, 48); const b = e.stereo(.5); return { l: Float32Array.of(...a.l, ...b.l), r: Float32Array.of(...a.r, ...b.r) }; };
    await before(id); const a = await take(); await put(id); edit(g => number(g, 1, jackOf(W.list(graph())[0], 'LEVEL').node)); const b = await take(); assert.equal(Hosts.expand(M.song).tracks[1].patch.ops[0].type, 'NET'); assert(away(a, b) < -48, id + ' at ' + vel + ': ' + away(a, b));
  }
});

test('an output put beside it leaves it heard, until its own outputs are patched to that; taken out, it is heard again', async () => {
  for (const id of ['fm6', 'walnut', 'chorus6', 'fieldcase']) {
    await put(id); const x = W.list(graph())[0].name, a = await heard(), was = clone(graph()), name = await put2(OUTPUT); assert(same(a, await heard()), id + ' with an output');
    const outs = graph().wires.filter(q => q.normal && q.in === 'L' || q.normal && q.in === 0).map(q => q.from), ins = R.rackOf(graph()).modules.find(m => m.name === name).jacks.filter(j => j.dir === 'in'); assert(outs.length, 'its way out waits');
    assert.notEqual(cord(outsOf(x).find(j => j.node === outs[0]), ins[0]), false, A.rackError); const b = await heard(); assert(rms(b.l) > .1 * rms(a.l) && !same(a, b), id + ' through the output'); assert(rms(b.l) < 1.05 * rms(a.l), 'and once, not twice');
    await C.exec('rack.remove', { name }); assert(same(a, await heard()), id + ' once it is gone'); for (let i = 0; i < 3; ++i) await C.exec('edit.undo', {}); assert.deepEqual(clone(graph()), was);
  }
});

test('its own effects are in its way out: a second one beside, with effects, changes nothing on the track, and goes whole', async () => {
  await put('fm6'); const a = await heard(), ins = JSON.stringify(M.song.tracks[1].inserts), tr = clone(M.song.tracks[1]); const name = await put2({ whole: 'chorus6' });
  assert.equal(JSON.stringify(M.song.tracks[1].inserts), ins); for (const k of ['mode', 'level', 'sends']) assert.deepEqual(clone(M.song.tracks[1][k]), tr[k], k); for (const k of ['gain', 'glide', 'glideMode', 'voices', 'keep', 'again', 'priority']) assert.deepEqual(M.song.tracks[1].patch[k], tr.patch[k], k); assert(same(a, await heard()));
  const two = await put2({ whole: 'chorus6' }), fx = n => W.at(graph(), n).node.fx; assert.equal(fx(name)[0].type, 'MODLAB'); C.exec('rack.face', { name: two, set: { chI: 1, chII: 1 } }); assert.notDeepEqual(fx(two), fx(name), 'each has its own chorus');
  const out = R.rackOf(graph()).modules.find(m => m.name === name).jacks.filter(j => j.dir === 'out'); edit(g => out.forEach((j, i) => R.wire(g, MC.NODES, { from: j.node, out: j.port, to: 'out', in: i, add: 1 }))); assert(!same(a, await heard())); assert.deepEqual(net().slots.filter(q => /^fx:/.test(q.unit)).map(q => q.name), ['u ' + name + ' fx1']);
  await C.exec('rack.remove', { name }); await C.exec('rack.remove', { name: two }); assert(same(a, await heard())); assert.equal(JSON.stringify(M.song.tracks[1].inserts), ins);
});

test('a module that would put its effect on the whole track is not put beside one: there is a module that hears only what it is given', async () => {
  await put('fm6'); const was = clone(M.song.tracks[1]), def = catalog.modules.find(m => m.title === 'EURO SPRINGS'); assert.equal(await C.exec('rack.module', { def }), false); assert.match(A.rackError, /EURO SPRING/); assert.deepEqual(clone(M.song.tracks[1]), was);
  assert.notEqual(await C.exec('rack.module', { effect: 'VERBLAB' }), false, A.rackError);
});

test('another program of one instrument leaves the one beside it, and the track, as they are', async () => {
  await put('quintet'); const second = await put2({ whole: 'orrery' }), first = W.list(graph())[0].name; const nodes = () => clone(graph().nodes.filter(n => n.mod === first)), was = nodes(), tr = clone(M.song.tracks[1]), key = (graph().moves || []).find(m => W.at(graph(), first) && m.node.startsWith(W.headOf(W.at(graph(), first).node) + '.'));
  assert(key, 'a knob of it is on the twelve'); await C.exec('track.knob', { t: 1, key: key.node + '.v', value: key.lo }); const rack = clone(M.song.tracks[1].patch.rack), mine = new Set(graph().moves.filter(m => m.node.startsWith(W.headOf(W.at(graph(), first).node))).map(m => m.slot)), a = await heard();
  assert.notEqual(await C.exec('rack.program', { name: second, id: 'orrery-temple' }), false, A.rackError); assert.deepEqual(nodes(), was); assert.deepEqual([...mine].map(k => M.song.tracks[1].patch.rack[k]), [...mine].map(k => rack[k]), 'where its knobs stand');
  for (const k of ['gain', 'glide', 'glideMode', 'voices']) assert.deepEqual(M.song.tracks[1].patch[k], tr.patch[k], k); assert.equal(M.song.tracks[1].mode, tr.mode); assert(same(a, await heard()));
});

test('a program that is one voice makes the track so, in the one undo; the next one gives it back its voices', async () => {
  await put('quintet'); assert.equal(M.song.tracks[1].mode, 0); const name = W.list(graph())[0].name, was = clone(M.song.tracks[1]);
  for (const id of ['quintet-flare', 'quintet-swarm', 'quintet-pack']) { await C.exec('rack.program', { name, id }); assert.equal(M.song.tracks[1].mode, 1, id); await C.exec('edit.undo', {}); assert.deepEqual(clone(M.song.tracks[1]), was); await C.exec('rack.program', { name, id }); await C.exec('rack.program', { name, id: 'quintet-felt' }); assert.equal(M.song.tracks[1].mode, 0, 'several again'); await C.exec('edit.undo', {}); await C.exec('edit.undo', {}); }
});

test('one put beside another is played as it is alone: its hold, its loudness and its knobs come with it; what the track decides is said', async () => {
  await put('theremin'); const alone = await heard(.8), knobs = (graph().moves || []).length; await put('fm6'); await C.exec('track.mode', { t: 1, v: 0 }); const say = window.S88Host.say; let said = ''; window.S88Host.say = x => { said += x; }; const name = await put2({ whole: 'theremin' }); window.S88Host.say = say; assert.match(said, /several notes at once here, as its track does/);
  const n = W.at(graph(), name).node; assert.deepEqual(n.hand, { a: 1, d: 400, s: 100, r: 700, vel: 50 }); void knobs;
  const first = W.list(graph())[0].name, outs = outsOf(name); edit(g => { g.wires = g.wires.filter(q => q.to !== 'out'); outs.forEach((j, i) => R.wire(g, MC.NODES, { from: j.node, out: j.port, to: 'out', in: i })); }); assert(first); const b = await heard(.8); assert(Math.abs(rms(b.l) / rms(alone.l) - 1) < .1, 'as loud: ' + rms(b.l) / rms(alone.l));
  await put('fm6'); const w = await put2({ whole: 'walnut' }), head = W.headOf(W.at(graph(), w).node) + '.'; const moves = graph().moves.filter(m => m.node.startsWith(head)); assert(moves.length > 3, 'its knobs are on the twelve that are free'); assert.equal(new Set(graph().moves.map(m => m.slot)).size, graph().moves.length);
  for (const m of moves) { const node = graph().nodes.find(q => q.id === m.node), at = window.S88RackPasses.norm(m, node.p[m.param]); assert(Math.abs(M.song.tracks[1].patch.rack[m.slot] - at * 1000 / 10) < .01 || Math.abs(M.song.tracks[1].patch.rack[m.slot] - at) < .01, m.node); }
});

test('a cord from an effect that all share moves a pitch and opens a gate', async () => {
  await put('walnut'); const x = W.list(graph())[0]; assert.notEqual(await C.exec('rack.module', { effect: 'VERBLAB' }), false, A.rackError); const fx = R.rackOf(graph()).modules.find(m => /VERBLAB/.test(m.name)); const inL = fx.jacks.find(j => j.name === 'IN L'), outL = fx.jacks.find(j => j.name === 'OUT L');
  edit(g => { g.nodes.push({ id: 'l', type: 'LFO', mod: 'L', x: 0, y: 0, p: { hz: 5 } }); R.wire(g, MC.NODES, { from: 'l', out: 0, to: inL.node, in: 0 }); }); const a = await heard(.8); cord(outL, jackOf(x, 'PITCH')); assert(!same(a, await heard(.8)), 'the pitch hears it');
});

test('two gates in one block are two notes, and a pitch that steps with its gate is there when the note begins', async () => {
  // (a gate 0.9 ms long, three of them in 5 ms: a block of 128 is 2.7)
  await put('walnut'); const x = W.list(graph())[0], run = async size => { const e = await engine(Hosts.expand(M.song)); return e.stereo(.5, size).l; };
  edit(g => { g.nodes.push({ id: 'l', type: 'LFO', mod: 'L', x: 0, y: 0, p: { hz: 9 } }); R.wire(g, MC.NODES, { from: 'l', out: 0, to: jackOf(x, 'GATE').node, in: 0 }); R.wire(g, MC.NODES, { from: 'l', out: 0, to: jackOf(x, 'PITCH').node, in: 0 }); });
  const a = await run(128), b = await run(32); assert(rms(a) > .001); assert(a.every((v, i) => Math.abs(v - b[i]) < 1e-5), 'whatever the block');
});

test('a cord that says nothing changes nothing: its oscillators stand as far apart as they did with none', async () => {
  for (const id of ['theremin', 'pinmatrix', 'vector', 'tapekeys']) {
    await put(id); const a = await heard(.6); edit(g => number(g, 0, jackOf(W.list(graph())[0], 'PITCH').node)); assert.equal(Hosts.expand(M.song).tracks[1].patch.ops[0].type, 'NET'); const d = away(a, await heard(.6)); assert(d < -48, id + ': ' + d);
  }
});

test('a rack the engine cannot hold is refused before anything changes, and says why', async () => {
  await put('ensemble'); const text = JSON.stringify(graph()), g = clone(graph()), next = () => { const l = W.list(g); return l[l.length - 1]; }; let r = { error: '' }, k = 1; const b = (await R.run(file('sb-ensemble'), { lib })).built[0];
  // (each heard through the one before it, and each with a chorus of its own)
  for (; k < 24 && !r.error; ++k) { const to = next(), was = to.name; Object.assign(g, W.join(g, b, null).graph); const mine = next(), o = R.rackOf(g).modules.find(m => m.name === mine.name).jacks.find(j => j.dir === 'out'), i = R.rackOf(g).modules.find(m => m.name === was).jacks.find(j => j.name === 'LEVEL'); R.wire(g, MC.NODES, { from: o.node, out: o.port, to: i.node, in: i.port }); r = R.editOps(M.song, R.rackAt(M.song, 1), clone(g)); }
  assert.equal(k, 5, 'four ensembles fit and the fifth is refused'); assert.match(r.error, /^This rack has four heavy effects,/); assert(!r.ops || !r.ops.length); assert.equal(JSON.stringify(graph()), text);
});

test('an instrument nothing is patched to costs nothing, and the only one heard is a voice of the track and no more', async () => {
  await put('fm6'); const alone = Hosts.expand(M.song).tracks[1].patch.ops[0]; assert.notEqual(alone.type, 'NET'); const text = JSON.stringify(alone);
  await C.exec('rack.module', { def: { whole: 'pinmatrix' } }); await C.exec('rack.module', { def: { whole: 'walnut' } }); await C.exec('rack.module', { def: LFO }); assert.equal(JSON.stringify(Hosts.expand(M.song).tracks[1].patch.ops[0]), text, 'the engine is told the same');
  edit(g => number(g, 0, jackOf(W.list(graph())[0], 'PITCH').node)); assert.deepEqual(net().slots.filter(s => s.unit !== 'rack' || s.config).map(s => s.name).filter(n => /VCS|WALNUT/.test(n)), [], 'and those not patched are not in the patch');
});

test('a drawing with steps on it ships with the pattern those steps are, so a step pressed is a note', async () => {
  const LB = window.S88SynthbookLab, plain = l => JSON.stringify(l.map(n => [n.s, n.n, n.l, n.v]).sort((a, b) => a[0] - b[0] || a[1] - b[1])); let n = 0;
  for (const w of W.ALL) { const p = w.page && LB.pageOf(w.page); if (!p || !p.notes) continue; ++n; await init(3); const b = await R.run(file(w.rack), { lib }); Doc.dispatch(R.mountOps(M.song, 1, b.built[0], { notes: true }), { label: 'R' }); await C.exec('track.select', { t: 1 }); const x = () => W.list(graph())[0], notes = () => M.song.tracks[1].patterns[0].notes; assert.equal(plain(notes()), plain(p.notes(LB.faceOf(x()))), w.id);
    const id = p.spec.steps[0].id + '.2', was = plain(notes()); await C.exec('rack.face', { name: x().name, set: { [id]: 1 } }); assert.notEqual(plain(notes()), was, w.id); assert.equal(plain(notes()), plain(p.notes(LB.faceOf(x())))); Doc.undo(); assert.equal(plain(notes()), was);
    Doc.dispatch([window.S88Ops.set(['tracks', 1, 'patterns', 0, 'notes'], [{ s: 1, n: 50, l: 1, v: 90 }])], { label: 'MINE' }); await C.exec('rack.face', { name: x().name, set: { [id]: 1 } }); assert.equal(plain(notes()), '[[1,50,1,90]]', 'a pattern of one\'s own is left alone'); }
  assert(n > 0);
});

test('a song from before they had jacks has them once it is read, and sounds as it did', async () => {
  const raw = JSON.parse(readFileSync(new URL('../ui/songs/six-in-a-room.json', import.meta.url), 'utf8')), jack = n => n.type === 'MODEL IN' && (n.port === 'pitch' || n.port === 'gate'), ins = e => e.graph.nodes.filter(jack).length;
  for (const e of raw.micro) for (const x of W.list(e.graph)) if (!x.whole.own) e.graph.nodes = e.graph.nodes.filter(n => !jack(n)); // (as such a song was: the shipped one has them now)
  Doc.load(clone(raw)); const s = clone(M.song); for (const e of s.micro) for (const x of W.list(e.graph)) if (!x.whole.own) { assert.equal(ins(e), 2, e.name); const outs = e.graph.wires.filter(w => w.to === 'out'); assert(outs.length && outs.every(w => w.normal === 1), e.name); }
  Doc.load(clone(s)); assert.equal(JSON.stringify(M.song.micro), JSON.stringify(s.micro), 'read again it is the same'); assert.equal(window.S88Schema.validate(s).length, 0);
  const t = raw.tracks.findIndex(q => /WALNUT/.test(JSON.stringify(q.patch))); const take = async song => { const e = await engine(Hosts.expand(song)); e.call('noteOn', t, 48, 100); return e.stereo(.5); }; assert(t >= 0 && same(await take(raw), await take(s)));
  Doc.load(s); await C.exec('track.select', { t }); const had = R.rackOf(M.song.micro[R.rackAt(M.song, t).design].graph).modules.length; await C.exec('rack.module', { def: LFO }); const g = M.song.micro[R.rackAt(M.song, t).design].graph; assert(R.rackOf(g).modules.length > had && !!g.case, A.rackError); assert.equal(R.rackOf(g).modules.find(m => m.name === 'WALNUT').jacks.filter(j => /^(PITCH|GATE)$/.test(j.name)).length, 2);
});
