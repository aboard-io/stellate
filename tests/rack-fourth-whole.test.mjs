// The Fourth Hand as a whole instrument in a rack (src/stellate88/UnitFourth.cpp, ui/os/core/rack-lab.js): the same watch as the one that
// is a track's instrument. It plays by itself with the song's clock, with no key down: stop, a jump and a rest are followed.
import assert from 'node:assert/strict';
import test from 'node:test';
import { A, C, Doc, Hosts, M, MC, R, SR, clone, engine, init, mountRack, peak, rms } from './hosts-kit.mjs';
const W = window.S88Wholes, L = window.S88RackLabs, Store = window.S88LabStore, F = window.S88Fourth, N = window.S88RackNet;
const design = () => M.song.micro[R.rackAt(M.song, 1).design], graph = () => design().graph, watch = (i = 0) => W.list(graph()).filter(x => x.whole.id === 'fourthhand')[i], state = (i = 0) => L.fourth.state(watch(i)), name = (i = 0) => watch(i).node.mod;
const face = (set, i = 0) => C.exec('rack.face', { name: name(i), set }), inside = (run, args, i = 0) => C.exec('rack.inside', { name: name(i), run, args });
const put = async () => { await init(3); await mountRack('fourth-hand', 1); await C.exec('track.select', { t: 1 }); };
const start = async () => { const e = await engine(Hosts.expand(M.song)); e.call('transport', { mode: 'PATTERN' }); return e; }, going = async () => { const e = await start(); e.call('play'); return e; };
const db = x => 20 * Math.log10(rms(x) + 1e-9);
/** how alike two sounds are, whatever their loudness: 1 is the same */
const like = (a, b) => { let s = 0; for (let i = 0; i < a.length; ++i) s += a[i] * b[i]; return s / a.length / rms(a) / rms(b); };

test('it plays with the song, as the one that is a track\'s instrument does, and no key is down', async () => {
  for (const id of ['tune', 'beat']) {
    await put(); await face({ use: id }); const mine = (await going()).play(6);
    await init(3); const kept = F.keep(F.start(id), M.song, window.S88Ops, window.S88Edits); Doc.dispatch(kept.ops, { label: 'K' }); const its = (await going()).play(6);
    assert(rms(mine) > .005 && Math.abs(db(mine) - db(its)) < 1, id + ': ' + db(mine) + ' and ' + db(its)); assert(like(mine, its) > .97, id + ' is the same sound: ' + like(mine, its));
  }
});

test('stop leaves what rings, a jump is where the song is, and a rest is a rest', async () => {
  await put(); let e = await start(); assert(peak(e.play(1)) < 1e-6, 'nothing before the song runs'); e.call('play'); const from = e.play(8); assert(rms(from) > .005);
  e.call('stop'); assert(rms(e.play(.1)) > 1e-4, 'the steel rings on'); e.play(8); assert(peak(e.play(1)) < 1e-4, 'and then it is still');
  // a jump forward and one back, in a song of eight bars: what the one that is a track's instrument plays there
  const bar = 240 / M.song.bpm, mine = clone(Hosts.expand(M.song)); mine.sections[0].bars = 8; await init(3); Doc.dispatch(F.keep(F.start('lullaby'), M.song, window.S88Ops, window.S88Edits).ops, { label: 'K' }); const its = clone(Hosts.expand(M.song)); its.sections[0].bars = 8;
  const jumps = async song => { const q = await engine(song); q.call('transport', { mode: 'SONG' }); q.call('play'); q.play(.7); q.call('locate', { bar: 5 }); const on = q.play(2.3); q.call('locate', { bar: 0 }); return [on, q.play(bar)]; }, [a, b] = [await jumps(mine), await jumps(its)];
  for (const k of [0, 1]) assert(like(a[k], b[k]) > .97, 'jump ' + (k + 1) + ': ' + like(a[k], b[k])); assert(like(a[0].subarray(0, a[1].length), a[1]) < .9, 'another place in the tune');
  await put();
  // in the song, a scene that rests the track rests the watch
  const s = clone(Hosts.expand(M.song)); s.scenes = [s.scenes[0], clone(s.scenes[0])]; s.scenes[1].pats[1] = -1; s.sections = [0, 1].map(k => ({ ...clone(s.sections[0] || { bars: 2 }), scene: k, bars: 2, reps: 1 })); const g = await engine(s); g.call('transport', { mode: 'SONG' }); g.call('play');
  const one = g.play(2 * bar), hush = g.play(2 * bar); assert(rms(one) > .005); assert(rms(hush.subarray(hush.length >> 1)) < rms(one) * .02, 'it rests: ' + rms(hush.subarray(hush.length >> 1)));
});

test('its face is one command, one Undo, and goes with the song; its own commands reach it', async () => {
  const disc = (k = 0) => state().parts.filter(p => p.kind === 'pins')[k];
  await put(); assert.deepEqual(watch().node.config, { program: 'lullaby' }); const was = clone(graph()), depth = Doc.history.length, two = disc(1).id; await face({ felt: 40, ['g' + two + '.teeth']: 12 }); assert.equal(state().felt, 40); assert.equal(disc(1).teeth, 12); assert.equal(Doc.history.length, depth + 1); Doc.undo(); assert.deepEqual(graph(), was); Doc.redo();
  const now = clone(state()), d = now.parts.find(p => p.kind === 'pins'); d.pins[2].high = .39; d.pins[2].turn = .5; now.comb.held = 1; const acts = Store.acts('fourth', state(), now); assert(acts.length > 1); await face({ acts }); assert.equal(JSON.stringify(state()), JSON.stringify(F.read(now)));
  const pins = disc().pins.length; await inside('fourth.pin', { part: disc().id, turn: .3, tongue: 3, high: .3 }); assert.equal(disc().pins.length, pins + 1); await inside('fourth.bare', { part: two }); assert.equal(disc(1).pins.length, 0); const n = state().parts.length; await inside('fourth.take', { part: two }); assert.equal(state().parts.length, n - 1);
  const saved = JSON.parse(JSON.stringify(M.song)), told = clone(state()); await init(3); Doc.load(saved); assert.deepEqual(clone(state()), told); assert.equal(await inside('fourth.keep', {}), false); assert.equal(await face({ nothing: 1 }), false);
});

test('a finger on one of its wheels, by the name of its module: it falls behind, and is in time again', async () => {
  await put(); const e = await going(); e.play(2); const free = rms(e.play(2)); assert.equal(e.call('fourthTouch', 1, N.slotName(name()), 0, 0, 7), true); e.play(6); const held = rms(e.play(2)); assert(held < free * .1, free + ' ' + held +  'held, no pin moves'); e.call('fourthTouch', 1, N.slotName(name()), -1, 0, 0); e.play(5); assert(rms(e.play(2)) > free * .5, 'let go, it plays');
});

test('two in one rack are two, and both turn with the song', async () => {
  await put(); const alone = (await going()).play(4); assert.notEqual(await C.exec('rack.module', { def: { whole: 'fourthhand' } }), false, A.rackError); await face({ use: 'beat' }, 1); assert.equal(state(0).preset, 'lullaby'); assert.equal(state(1).preset, 'beat');
  const g = clone(graph()), out = g.nodes.find(n => n.type === 'OUT').id; g.wires = g.wires.filter(w => w.to !== out); ['left', 'right'].forEach((o, i) => { const id = 'mix' + i; g.nodes.push({ id, type: 'ADD', mod: 'MIX', x: 0, y: 0, p: {} }); [0, 1].forEach(k => R.wire(g, MC.NODES, { from: W.headOf(watch(k).node) + '.o_' + o, out: 0, to: id, in: k })); R.wire(g, MC.NODES, { from: id, out: 0, to: out, in: i }); });
  const r = R.editOps(M.song, R.rackAt(M.song, 1), g); assert(!r.error, r.error); Doc.dispatch(r.ops, { label: 'BOTH' }); const both = (await going()).play(4); assert(db(both) > db(alone) + 1, 'both are heard'); assert.equal(N.netOf(design()).slots.filter(s => s.unit === 'fourthhand').length, 2);
  await face({ use: 'empty' }, 0); await face({ use: 'empty' }, 1); assert(peak((await going()).play(2)) < 1e-4, 'with nothing on the plate it is silent');
});

test('a key plucks a tongue; a cord in CRANK holds it still; what it plucks plays the rack', async () => {
  await put(); let e = await start(); e.call('noteOn', 1, 64, 100); const hand = e.play(.5); assert(rms(hand) > .003, 'by hand, the song not running: ' + rms(hand)); e.call('noteOff', 1, 64);
  // (with its cords: a NUMBER in CRANK, and an oscillator that its plucks open)
  const head = W.headOf(watch().node), wire = async (...l) => { const g = clone(graph()); for (const [n, w] of l) { if (n) g.nodes.push({ x: 0, y: 0, p: {}, ...n }); for (const q of w) { if (q.cut) g.wires = g.wires.filter(z => z.to !== q.cut); else R.wire(g, MC.NODES, q); } } const r = R.editOps(M.song, R.rackAt(M.song, 1), g); assert(!r.error, r.error); Doc.dispatch(r.ops, { label: 'CORD' }); };
  await wire([{ id: 'none', type: 'NUMBER', p: { v: 0 } }, [{ from: 'none', out: 0, to: head + '.i_crank', in: 0 }]]); assert(peak((await going()).play(2)) < 1e-4, 'nobody at the crank'); Doc.undo();
  const out = graph().nodes.find(n => n.type === 'OUT').id; await wire([null, [{ cut: out }, { from: head + '.o_gate', out: 0, to: out, in: 0 }]]); const gates = (await going()).play(4); let ups = 0; for (let i = 1; i < gates.length; ++i) if (Math.abs(gates[i] - gates[i - 1]) > .02) ++ups; assert(ups > 10, 'its plucks go up and down: ' + ups);
});
