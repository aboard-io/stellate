// The wave cube as a whole instrument in a rack (src/stellate88/UnitCube.cpp, ui/os/core/rack-whole.js): a set of waves, and a point in
// it that knobs, cords, the key and a walk of its own move. Its sound is the TABLE operator's of the same set at the same point.
import assert from 'node:assert/strict';
import test from 'node:test';
import { A, C, Doc, Hosts, M, MC, R, SR, clone, engine, init, mountRack, peak, rms } from './hosts-kit.mjs';
import { createRequire } from 'node:module';
createRequire(import.meta.url)('../ui/kit/rack-looks.js');
const W = window.S88Wholes, D = window.S88D, L = window.S88RackLooks;
const design = () => M.song.micro[R.rackAt(M.song, 1).design], graph = () => design().graph, cube = (i = 0) => W.list(graph()).filter(x => x.whole.id === 'wavecube')[i];
const put = async () => { await init(3); await mountRack('wave-cube', 1); await C.exec('track.select', { t: 1 }); await set({ wander: 0, key: 0, touch: 0, fall: 0, attack: .001, decay: .05, sustain: 1, step: 0 }); };
const scale = k => (Hosts.params(M.song, 1).find(p => p.key === k) || {}).scale || 1, key = (k, i = 0) => W.headOf(cube(i).node) + '.i_' + k + '.v', set = (o, i = 0) => C.exec('track.knobs', { t: 1, set: Object.fromEntries(Object.entries(o).map(([k, v]) => [key(k, i), v * scale(key(k, i))])) }), waves = (name, i = 0) => C.exec('rack.face', { name: cube(i).name, set: { waves: name } });
const note = async (secs = .6, n = 45) => { const e = await engine(Hosts.expand(M.song)); e.call('noteOn', 1, n, 100); e.play(.3); return e.play(secs); };
/** how strong each of the first 24 partials of note N is in X, over all of them together */
const partials = (x, n = 45) => { const hz = 440 * 2 ** ((n - 69) / 12), l = Array.from({ length: 24 }, (_, k) => { let a = 0, b = 0; for (let i = 0; i < x.length; ++i) { const w = .5 - .5 * Math.cos(2 * Math.PI * i / x.length), p = 2 * Math.PI * hz * (k + 1) * i / SR; a += x[i] * w * Math.cos(p); b += x[i] * w * Math.sin(p); } return Math.hypot(a, b); }), all = Math.hypot(...l); return l.map(v => v / all); };
const apart = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const operator = async (table, [x, y, z]) => { const s = clone(M.song), p = M.patch({ name: 'T' }); Object.assign(p.ops[0], { type: 'TABLE', table, pos: x * 127, posY: y * 127, posZ: z * 127, vel: 0, level: 100, env: { a: 1, d: 100, s: 100, r: 100 } }); for (const o of p.ops.slice(1)) o.type = 'OFF'; s.tracks[1].patch = p; s.tracks[1].mode = 0; const e = await engine(s); e.call('noteOn', 1, 45, 100); e.play(.3); return e.play(.6); };

test('it sounds as an operator does on the same waves at the same point', async () => {
  await put(); for (const [name, at] of [['FM CUBE', [40, 90, 20]], ['SUNG VOWEL CUBE', [100, 30, 70]], ['SAW', [50, 0, 0]], ['GRAND CUBE', [64, 80, 10]]]) {
    const p = at.map(v => v / 127); await waves(name); assert.equal(cube().node.config.set, name); await set({ x: p[0], y: p[1], z: p[2] });
    const far = apart(partials(await note()), partials(await operator(name, p))); assert(far < .03, name + ' is ' + far + ' from the operator');
  }
});

test('each of two in one rack has its own waves and its own place', async () => {
  await put(); await waves('FM CUBE'); await set({ x: .1, y: .1, z: .1 }); const one = partials(await note()), text = JSON.stringify(cube().node);
  assert.notEqual(await C.exec('rack.module', { def: { whole: 'wavecube' } }), false, A.rackError); assert.equal(JSON.stringify({ ...cube(0).node, x: 0, y: 0 }), JSON.stringify({ ...JSON.parse(text), x: 0, y: 0 })); await waves('SAW', 1); await set({ x: .9 }, 1);
  assert.equal(cube(0).node.config.set, 'FM CUBE'); assert(apart(one, partials(await note())) < 1e-3, 'the first is as it was');
  const g = clone(graph()), out = W.headOf(cube(1).node) + '.o_out', end = g.nodes.find(n => n.type === 'OUT').id; g.wires = g.wires.filter(w => w.to !== end); R.wire(g, MC.NODES, { from: out, out: 0, to: end, in: 0 }); const e = R.editOps(M.song, R.rackAt(M.song, 1), g); assert.equal(e.error, ''); Doc.dispatch(e.ops, { label: 'E' });
  const two = partials(await note()); assert(apart(one, two) > .1, 'the second is another sound');
});

test('a cord moves the point, and its jack is the knob\'s', async () => {
  await put(); await waves('FM CUBE'); await set({ x: .2, y: .5, z: .5 }); const a = partials(await note()); await set({ x: .8 }); const b = partials(await note()); await set({ x: .2 }); assert(apart(a, b) > .05);
  const g = clone(graph()), jack = R.rackOf(g).modules.find(m => m.name === cube().name).jacks.find(j => j.name === 'X').node; g.nodes.push({ id: 'one', type: 'NUMBER', mod: 'ONE', x: 0, y: 0, jout: { v: 'OUT' }, p: { v: .6 } }); R.wire(g, MC.NODES, { from: 'one', out: 0, to: jack, in: 0 });
  const e = R.editOps(M.song, R.rackAt(M.song, 1), g); assert.equal(e.error, ''); Doc.dispatch(e.ops, { label: 'E' }); const far = apart(b, partials(await note())); assert(far < .03, 'six tenths on two tenths is eight: ' + far);
});

test('a pull of the point is one step back, and so is another set of waves', async () => {
  await put(); await set({ x: .2, y: .2 }); await waves('FM CUBE'); const was = JSON.stringify(M.song); for (let i = 1; i < 9; ++i) await C.exec('track.knobs', { t: 1, set: { [key('x')]: 20 + i * 5, [key('y')]: 20 + i * 3 } }, { merge: 'one pull' });
  assert.notEqual(JSON.stringify(M.song), was); Doc.undo(); assert.equal(JSON.stringify(M.song), was); await waves('ORGAN CUBE'); assert.equal(cube().node.config.set, 'ORGAN CUBE'); Doc.undo(); assert.equal(JSON.stringify(M.song), was);
  assert.equal(await waves('NO SUCH WAVES'), false); assert.match(A.rackError, /NO SUCH WAVES/); assert.equal(JSON.stringify(M.song), was);
});

test('other waves under a held note are heard at once, with no gap and no click', async () => {
  await put(); await waves('FM CUBE'); await set({ x: .5, y: .5, z: .5 }); const e = await engine(Hosts.expand(M.song)); e.call('noteOn', 1, 45, 100); e.play(.3); const a = e.play(.4); await waves('ORGAN CUBE'); assert.equal(e.call('setSong', JSON.stringify(Hosts.expand(M.song))), true); const b = e.play(.5), late = b.subarray(SR * .1);
  let least = 9; for (let i = 0; i + 480 < b.length; i += 480) least = Math.min(least, rms(b.subarray(i, i + 480))); assert(least > .2 * rms(late), 'never silent: ' + least);
  const jump = x => { let m = 0; for (let i = 1; i < x.length; ++i) m = Math.max(m, Math.abs(x[i] - x[i - 1])); return m; }; assert(jump(b) < 1.6 * Math.max(jump(a), jump(late)), 'a jump of ' + jump(b)); assert(apart(partials(a), partials(late)) > .05);
});

test('it reads a set the song has drawn, by the name that set has now', async () => {
  await put(); const wave = Float32Array.from({ length: 256 }, (_, i) => Math.sin(i / 256 * 6 * Math.PI)); Doc.dispatch([window.S88Ops.set(['tables'], (M.song.tables || []).concat([{ name: 'THREE', frames: [D.frameToB64(wave)] }]))], { label: 'T' });
  await waves('THREE'); const a = partials(await note()); assert(a[2] > .99, 'the third partial alone: ' + a[2]);
  await C.exec('table.set', { value: D.tableSets(M.song).findIndex(q => q.name === 'THREE') }); await C.exec('table.rename', { value: 'TIERCE' }); assert.equal(cube().node.config.set, 'TIERCE'); assert(apart(a, partials(await note())) < 1e-3);
});

test('it walks by the song\'s own beat, so a song sounds the same each time', async () => {
  await put(); await set({ wander: .8, round: 2 }); const go = async () => { const e = await engine(Hosts.expand(M.song)); e.call('play'); e.play(.2); e.call('noteOn', 1, 45, 100); return e.play(1.2); }, a = await go(), b = await go(); assert(a.every((v, i) => v === b[i])); assert(peak(a) > .02);
  assert(apart(partials(a.subarray(0, SR >> 2)), partials(a.subarray(SR >> 1, (SR >> 1) + (SR >> 2)))) > .03, 'and it moves');
});

test('the page can see where the point is', async () => {
  await put(); await set({ x: .25, y: .5, z: .75 }); const e = await engine(Hosts.expand(M.song)), head = W.headOf(cube().node), plan = L.plan(design(), ['x', 'y', 'z'].map(k => ({ at: [{ node: head + '.o_at_' + k, port: 0 }] }))); assert.equal(plan.asks.length, 3);
  const tap = e.call('tapWatch', 0, 1, -1, 8); e.call('rackLook', 7, 1, R.rackAt(M.song, 1).op, plan.size, plan.asks); e.call('noteOn', 1, 48, 100); e.play(.4); const q = Uint8Array.from(atob(e.call('tapPack', tap.id)), c => c.charCodeAt(0)), v = new DataView(q.buffer), f = Array.from({ length: v.getUint32(8, true) }, (_, i) => v.getFloat32(24 + 4 * i, true)), got = { lo: 0, hi: 0, last: 0 };
  assert.deepEqual([0, 1, 2].map(i => (L.engine(f, plan.at[i], got), Math.round(got.last * 100))), [25, 50, 75]);
});
