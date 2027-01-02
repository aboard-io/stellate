// A drum machine in a rack (ui/os/core/rack-tracks.js, src/stellate88/UnitTrack.cpp): a whole track as one module. Its beat, its kit
// and its strips are its own, and what stands beside it changes none of them.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { A, C, Doc, Hosts, M, R, clone, engine, init, peak, rms } from './hosts-kit.mjs';
const L = window.S88L, T = window.S88RackTracks, W = window.S88Wholes, O = window.S88Ops, DM = window.S88DrumMachines, OSC = { lib: 'cabinet', fn: 'lfo901', title: 'CABINET 901 LFO', args: [5] };
const tr = () => M.song.tracks[1], rack = () => T.rackOf(M.song, 1), names = () => W.list(rack().g).map(x => x.name);
const say = f => { const was = window.S88Host.say, l = []; window.S88Host.say = x => { l.push(x); }; return Promise.resolve(f()).then(v => { window.S88Host.say = was; return [v, l]; }); };
const kit = async (id, t = 1) => { await L.presetsReady('kits'); await C.exec('track.select', { t }); assert.notEqual(await C.exec('sound.put', { sound: { kit: clone(L.presetNamed('kits', W.get(id).kit).kit) }, name: W.get(id).title }), false); assert.equal(DM.of(M.song.tracks[t]).id, id); };
const beat = (steps, t = 1) => { for (const [pad, s] of steps) assert.notEqual(C.exec('drum.hit', { pad, s, on: true }, { at: { track: t, pattern: 0 } }), false); };
const start = async (id = 'boom') => { await init(3); await kit(id); beat([[0, 0], [1, 4], [3, 2], [3, 6], [0, 8], [2, 12]]); };
const heard = async (secs = 1.2, block = 128, then = null) => { const e = await engine(Hosts.expand(M.song)); e.call('play'); if (then) then(e); return e.stereo(secs, block); };
const same = (a, b) => a.l.every((v, i) => v === b.l[i]) && a.r.every((v, i) => v === b.r[i]);
const add = async def => assert.notEqual(await C.exec('rack.module', { def }), false, A.rackError);
const jack = (name, label, dir = 'out') => R.rackOf(rack().g).modules.find(m => m.name === name).jacks.find(j => j.name === label && j.dir === dir);
const cord = (from, to, more = {}) => assert.notEqual(C.exec('rack.wire', { from: from.node, out: from.port, to: to.node, in: to.port, ...more }), false, A.rackError);
/** machines A and B into a mixer, and that to OUT */
const mix = async (a, b) => { await add({ lib: 'euro-shapers', fn: 'stereomixer', title: 'EURO STEREO MIX', args: [] }); const m = R.rackOf(rack().g).modules.find(x => /STEREO MIX/.test(x.name)), io = d => m.jacks.filter(j => j.dir === d), I = n => io('in').find(j => new RegExp('^(IN )?' + n + '$').test(j.name)), Q = n => io('out').find(j => j.name === n); assert(I(1) && Q('LEFT'), m.jacks.map(j => j.dir + ' ' + j.name).join());
  [[a, 'OUT L'], [a, 'OUT R'], [b, 'OUT L'], [b, 'OUT R']].forEach(([n, l], k) => cord(jack(n, l), I(k + 1))); cord(Q('LEFT'), jack('OUT', 'L', 'in')); cord(Q('RIGHT'), jack('OUT', 'R', 'in')); };
const inside = (name, run, args) => { const l = [], was = window.S88Host.say, on = Doc.onRefused; window.S88Host.say = x => l.push(x); Doc.onRefused = x => l.push(x); const r = C.exec('rack.inside', { name, run, args }); window.S88Host.say = was; Doc.onRefused = on; if (r === false) A.rackError = A.rackError || JSON.stringify(l); return r; };

test('a drum machine with a module beside it is the same to the sample, and one Undo takes the module out', async () => {
  for (const id of ['boom', 'club', 'mayfly', 'sideboard', 'jacquard', 'glass', 'cascade', 'crate']) {
    await start(id); const alone = await heard(), was = JSON.stringify(M.song), plain = clone(tr()); assert(rms(alone.l) > .003 && peak(alone.l) < 1.5);
    await add(OSC); assert.equal(T.holder(M.song, 1).whole, id); assert(same(alone, await heard())); const { patch: _a, ...now } = tr(), { patch: _b, ...then } = plain; assert.deepEqual(clone(now), then); assert.deepEqual(names(), [W.get(id).title.toUpperCase()]);
    await C.exec('edit.undo', {}); assert.equal(JSON.stringify(M.song), was);
  }
});
test('two of the same machine in one rack, each with its own beat, kit and knobs', async () => {
  await start(); await add({ whole: 'boom', title: 'Boom Machine' }); const [a, b] = names(); assert.notEqual(a, b); const one = clone(tr().patterns), kit0 = clone(tr().kit);
  await mix(a, b);
  assert.notEqual(inside(b, 'drum.hit', { pad: 0, s: 6, on: true }), false, A.rackError); assert.notEqual(inside(b, 'track.knob', { key: 'SNARE.TONE', value: 90, t: 1 }), false, A.rackError);
  const id = W.headOf(W.at(rack().g, b).node), v = T.seen(M.song, 1, id).tracks[1]; assert.deepEqual(v.patterns[0].notes.map(n => [n.n, n.s]), [[0, 6]]);
  assert.deepEqual(clone(tr().patterns[0].notes), one[0].notes); assert.deepEqual(clone(tr().kit), kit0); assert.notDeepEqual(clone(v.kit), kit0);
  const both = await heard(); await C.exec('edit.undo', {}); await C.exec('edit.undo', {}); assert(!same(both, await heard()));
});
test('a second one is heard at once, as it is by itself, until a cord takes it elsewhere', async () => {
  await start(); const alone = await heard(); await add({ whole: 'club', title: 'Club Machine' }); assert(same(alone, await heard()), 'with nothing in its beat the first is as it was');
  const [a, b] = names(); inside(b, 'drum.hit', { pad: 0, s: 2, on: true }); const both = await heard(); assert(!same(alone, both)); assert(both.r.some((v, i) => Math.abs(v - alone.r[i]) > .001), 'on both sides');
  // (a module's own cord into OUT is beside them; a cord out of the second into anything takes it out)
  await add(OSC); const lfo = R.rackOf(rack().g).modules.find(m => m.name === '901 LFO').jacks.filter(j => j.dir === 'out').at(-1), n = rack().g.wires.length; cord(lfo, jack('OUT', 'L', 'in')); assert.equal(rack().g.wires.length, n + 1); assert(names().every(x => Object.values(rack().g.wires).some(w => w.normal && w.from.startsWith(W.headOf(W.at(rack().g, x).node) + '.')))); await C.exec('edit.undo', {});
  const rate = R.rackOf(rack().g).modules.find(m => m.name === '901 LFO').jacks.find(j => j.dir === 'in'); assert(rate); cord(jack(b, 'OUT L'), rate); assert(same(alone, await heard()), 'patched elsewhere it is not at OUT, and the first is'); void a;
});
test('it is the same at any block size, stopped, sent elsewhere in the song, and muted', async () => {
  const how = [[.8, 32], [.8, 64], [.8, 128]], moves = { stop: e => { e.stereo(.5); e.call('stop'); }, jump: e => { e.stereo(.33); e.call('stop'); e.call('play'); }, again: e => { e.stereo(.33); e.call('launchPattern', 1, 1); }, mute: e => { e.stereo(.2); e.call('set', 'tracks.1.mute', 1); } };
  await start(); await C.exec('pattern.new', {}, { at: { track: 1, pattern: 0 } }); assert.notEqual(C.exec('drum.hit', { pad: 1, s: 2, on: true }, { at: { track: 1, pattern: 1 } }), false); C.exec('pattern.launch', { i: 0 }, { at: { track: 1, pattern: 1 } });
  const hear = async () => { const out = []; for (const [s, b] of how) out.push(await heard(s, b)); for (const k in moves) out.push(await heard(.8, 128, moves[k])); return out; };
  const a = await hear(); await add(OSC); const b = await hear(); a.forEach((x, i) => assert(same(x, b[i]), 'case ' + i));
  // patched to nothing but straight to OUT by cords of its own hand, it still is
  cord(jack('BOOM MACHINE', 'OUT L'), jack('OUT', 'L', 'in')); cord(jack('BOOM MACHINE', 'OUT R'), jack('OUT', 'R', 'in')); assert(same(a[0], await heard(...how[0])));
});
test('through a module of the rack it is the sound it was, as loud, and in time', async () => {
  await start(); const a = await heard(); await add(OSC);
  const wide = clone(rack().g); wide.nodes.push({ id: 'thru', type: 'GAIN', mod: 'THRU', x: 0, y: 0, p: { amt: 1 } }); wide.wires = wide.wires.filter(w => !/^boom\./.test(w.from)); wide.wires.push({ from: 'boom.o_left', out: 'out', to: 'thru', in: 0 }, { from: 'thru', out: 0, to: 'out', in: 'L' }, { from: 'boom.o_right', out: 'out', to: 'out', in: 'R' });
  const r = T.change(M.song, 1, wide); assert.equal(r.error, ''); assert(Doc.dispatch(r.ops, { label: 'P' }) !== false); const s = Hosts.expand(M.song); assert.equal(s.tracks[1].lent, 1); assert(s.tracks.some(x => x.hears && x.joins === 1));
  const b = await heard(); let d = 0, n = 0, k = 0, best = 0; for (let lag = 0; lag < 64; ++lag) { let c = 0; for (let i = 0; i < 40000; ++i) c += a.l[i] * b.l[i + lag]; if (c > best) { best = c; k = lag; } }
  for (let i = 0; i < 40000; ++i) { d += b.l[i + k] ** 2; n += a.l[i] ** 2; } assert.equal(k, 0, 'in time'); assert(best / Math.sqrt(d * n) > .975, 'the same sound: ' + best / Math.sqrt(d * n)); // (all that differs is that the track's 5 Hz filter against an offset is passed twice more)
  assert(Math.abs(10 * Math.log10(d / n)) < .2, 'as loud: ' + 10 * Math.log10(d / n));
});
test('a cord into a drum strikes it, and one from a drum has it alone', async () => {
  await start(); const e0 = await engine(Hosts.expand(M.song)); e0.stereo(.1);
  await add({ lib: 'cabinet', fn: 'lfo901', title: 'CABINET 901 LFO', args: [8] }); const lfo = R.rackOf(rack().g).modules.find(m => m.name === '901 LFO').jacks.filter(j => j.dir === 'out').at(-1);
  await C.exec('drum.clear', { pad: 0 }, { at: { track: 1, pattern: 0 } }); for (const p of [1, 2, 3]) await C.exec('drum.clear', { pad: p }, { at: { track: 1, pattern: 0 } }); assert(rms((await heard()).l) < 1e-5, 'nothing is played');
  cord(lfo, jack('BOOM MACHINE', 'SD', 'in')); const s = Hosts.expand(M.song); assert.equal(s.tracks[1].struck, 1); assert(rms((await heard()).l) > .003, 'the LFO strikes the snare');
  const at = async b => { const x = (await heard(.8, b)).l; return x.findIndex(v => Math.abs(v) > 1e-3); }; assert.equal(await at(128), await at(32), 'as late whatever the block');
  // the snare by itself, and not in the rest
  await start(); await add(OSC); cord(jack('BOOM MACHINE', 'SD'), jack('OUT', 'L', 'in')); const one = Hosts.expand(M.song).tracks[1]; assert.equal(one.lentPads, 2); assert(rms((await heard()).l) > .001);
});
test('the ninth is refused, and so is one there is no track left for, each in words', async () => {
  await start(); for (const [t, n] of [[1, 3], [0, 3], [2, 2]]) { await C.exec('track.select', { t }); if (t !== 1) await kit('boom', t); for (let k = 1; k < n; ++k) await add({ whole: k % 2 ? 'club' : 'boom', title: 'M' }); } assert.equal(T.count(M.song), T.MOST); const was = JSON.stringify(M.song);
  A.rackError = ''; assert.equal(await C.exec('rack.module', { def: { whole: 'club', title: 'M' } }), false); assert.match(A.rackError, /8 drum machines/); assert.equal(JSON.stringify(M.song), was);
  await start(); await add({ whole: 'club', title: 'M' }); const s = clone(M.song); while (s.tracks.length < 31) s.tracks.push(clone(s.tracks[2])); s.scenes.forEach(q => { q.pats = s.tracks.map(() => 0); }); Doc.load(s); await C.exec('track.select', { t: 1 });
  assert.equal(Hosts.expand(M.song).tracks.length, 32); // (the second one is heard, so it has the last)
  const now = JSON.stringify(M.song), l = [], on = Doc.onRefused; Doc.onRefused = x => { l.push(x); }; A.rackError = ''; const [no, said] = await say(() => C.exec('rack.module', { def: { whole: 'boom', title: 'M' } })); Doc.onRefused = on; assert.equal(no, false); assert.match(l.concat(said, A.rackError).join(), /32 tracks/); assert.equal(JSON.stringify(M.song), now);
});
test('the keys go from one to another and nothing that plays changes', async () => {
  await start(); await add({ whole: 'club', title: 'Club Machine' }); await add(OSC); const [a, b] = names(); await mix(a, b); inside(b, 'drum.hit', { pad: 0, s: 6, on: true }); assert.equal(T.front(M.song, 1), 'boom');
  const both = await heard(), was = JSON.stringify(M.song); assert.notEqual(C.exec('rack.keys', { name: b }), false); assert.equal(T.front(M.song, 1), 'club'); assert.equal(DM.of(tr()).id, 'club'); const now = await heard(); assert(Math.abs(20 * Math.log10(rms(now.l) / rms(both.l))) < .5, 'as loud'); // (the noise in a snare is each track's own)
  assert.notEqual(C.exec('rack.keys', {}), false); assert.equal(T.front(M.song, 1), 'rack'); assert.equal(tr().mode, 0); assert.equal(T.count(M.song), 2); await C.exec('edit.undo', {}); await C.exec('edit.undo', {}); assert.equal(JSON.stringify(M.song), was);
});
test('taken out, its beat goes with it, and the one with the keys gives them up', async () => {
  await start(); await add({ whole: 'club', title: 'Club Machine' }); const [a, b] = names(), was = JSON.stringify(M.song); inside(b, 'drum.hit', { pad: 0, s: 6, on: true });
  assert.notEqual(C.exec('rack.remove', { name: b }), false); assert.deepEqual(Object.keys(tr().units), []); assert.deepEqual(Object.keys(tr().patterns[0].units || {}), []); await C.exec('edit.undo', {}); assert.equal(T.count(M.song), 2);
  assert.notEqual(C.exec('rack.remove', { name: a }), false, A.rackError); assert.equal(T.front(M.song, 1), 'club'); assert.equal(DM.of(tr()).id, 'club'); assert.deepEqual(tr().patterns[0].notes.map(n => [n.n, n.s]), [[0, 6]]); await C.exec('edit.undo', {}); await C.exec('edit.undo', {}); assert.equal(JSON.stringify(M.song), was);
});
test('one in a rack that the keys play has its own beat, and the song reads back as it was', async () => {
  await init(3); await C.exec('track.select', { t: 1 }); await (await import('./hosts-kit.mjs')).mountRack(W.get('walnut').rack, 1); await add({ whole: 'boom', title: 'Boom Machine' }); assert.equal(T.front(M.song, 1), 'rack'); assert.equal(tr().mode === 3, false);
  const m = names().find(n => /BOOM/.test(n)); inside(m, 'drum.hit', { pad: 0, s: 0, on: true }); const a = await heard(); assert(rms(a.l) > .003); const s = JSON.parse(JSON.stringify(M.song)); assert.deepEqual(clone(Hosts.strip(clone(Hosts.expand(M.song, true)), M.song)), s); Doc.load(s); assert.deepEqual(clone(M.song.tracks[1]), s.tracks[1]); assert(same(a, await heard()));
});
test('a song with none of them is given to the engine as it is: the very object', async () => {
  for (const id of ['first-light', 'night-shift', 'acid-jam', 'matrix-room', 'band-afrobeat', 'six-in-a-room']) { const s = JSON.parse(readFileSync(new URL('../ui/songs/' + id + '.json', import.meta.url), 'utf8')); assert.equal(T.expand(s), s); assert.equal(T.shrink(s, s), s); }
});
