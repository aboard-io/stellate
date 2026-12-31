// A RACK'S AUX OUTs (docs/RACKS.md, Other outputs): what the compiler makes of them, the song's field and its commands, and
// the engine sending each to its GROUP. Timing, voices, mute and solo to the sample are tests/s88rackouts.cpp's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInThisContext } from 'node:vm';
import { H, C, MC, M, R, SR, Doc, clone, engine, init, mountRack, rms, root } from './hosts-kit.mjs';
const near = (a, b, tol, what) => assert(Math.abs(a - b) <= tol * Math.max(a, b), `${what}: ${a} for ${b}`);
/** a sine at the key into OUT times MAIN, and what OUTS adds: [number, side, sine or square, amt] */
const graph = (outs, main = 0.5) => { const g = { knobs: ['', '', '', ''], defaults: [0, 50, 50, 50], nodes: [{ id: 'in', type: 'IN' }, { id: 'out', type: 'OUT' }, { id: 's', type: 'SINE' }, { id: 'g', type: 'GAIN', p: { amt: main } }, { id: 'd', type: 'MULT' }], wires: [{ from: 'in', out: 0, to: 's', in: 0 }, { from: 's', out: 0, to: 'g', in: 0 }, { from: 'g', out: 0, to: 'out', in: 0 }, { from: 's', out: 0, to: 'd', in: 0 }, { from: 's', out: 0, to: 'd', in: 1 }] };
  outs.forEach(([n, side, from, amt = 1], i) => { g.nodes.push({ id: 'x' + i, type: 'AUX OUT', p: { n, amt } }); for (const c of side) g.wires.push({ from, out: 0, to: 'x' + i, in: c }); }); return g; };
const sends = r => r.prog.code.filter(c => c[0] === 'BSEND').map(c => c[4]);
const voice = g => { const r = MC.compile(g, 'T', false, true); assert(r.ok, r.error); return r; }, block = g => { const r = MC.compile(g, 'T'); assert(r.ok, r.error); return r; };
const play = (r, n = 4800) => { const m = MC.machine(r.prog, SR / 110, { note: 45 }), L = [], Q = []; m.note(1, 1); for (let i = 0; i < n; ++i) { const p = (i * 110 / SR) % 1, o = m.run([p], [p], [50, 50, 50, 50], 120, 0, 0); L.push(o.L[0]); Q.push(o.R[0]); } return [L, Q]; };

test('a voice keeps its AUX OUTs apart, a pair each; one side alone is both; two of one number are added', () => {
  assert.deepEqual(sends(voice(graph([[1, 'L', 's'], [3, 'LR', 'd']]))), [8, 9, 12, 13]);
  assert.deepEqual(sends(voice(graph([[2, 'L', 's'], [2, 'R', 'd']]))), [10, 11]);
  assert.deepEqual(sends(voice(graph([[2, '', 's']]))), [], 'one with no cord is nothing');
  assert.deepEqual(voice(graph([])).prog, block(graph([])).prog, 'a rack with none is the same program');
});
test('with nowhere else to go they are in the main output: an effect, and a voice printed', () => {
  assert.deepEqual(sends(block(graph([[1, 'L', 's'], [2, 'R', 'd', 0.5]]))), []);
  const want = play(block(graph([], 1.5))), got = play(block(graph([[1, 'L', 's']]))), kept = play(voice(graph([[1, 'L', 's']])));
  for (const [x, c] of [[got, 0], [got, 1], [kept, 0]]) { const off = Math.max(...x[c].map((v, i) => Math.abs(v - want[c][i]))); assert(off < 1e-6, off + ' ' + x[c][100] + ' for ' + want[c][100]); }
});
test('a side of its own makes the rack stereo, and leaves the main output in the middle', () => {
  const g = graph([[1, 'LR', 's']]); g.wires.find(w => w.to === 'x0' && w.in === 'R').from = 'd'; assert(MC.auxWide(g)); assert.equal(R.entry(g, 'T').wave.wide, 1);
  const silent = clone(g); silent.nodes.find(n => n.type === 'AUX OUT').p.amt = 0; const [l, r] = play(voice(silent)); assert(rms(l) > 0.3); assert(l.every((v, i) => v === r[i]));
});
test('track.auxOut: a bus, a new one, back, and what a removed bus leaves', async () => {
  await init(3); assert.deepEqual(C.get('track.auxOut').value.choices(), ['MAIN', 'A NEW BUS']);
  for (const k of [0, 1, 2]) C.act('track.auxOut', { t: 1, k }, k + 1);
  assert.equal(M.song.buses.length, 3); assert.deepEqual(M.song.tracks[1].auxOut, [1, 2, 3, 0]);
  C.act('bus.remove', { g: 1 }); assert.deepEqual(M.song.tracks[1].auxOut, [1, 0, 2, 0]);
  const same = clone(M.song); Doc.dispatch(R.auxOps(M.song, 1, 3, 3), { label: 'T' }); assert.equal(M.song.buses.length, 3); assert.deepEqual(M.song.tracks[1].auxOut, [1, 0, 2, 3]); H.V.undo(); assert.deepEqual(clone(M.song), same, 'one undo step');
});
test('BUTTONS APART: as loud with its drums in buses as without; each group has its own; OUTPUT has the rest', async () => {
  await init(3); await mountRack('eurorack-drums-apart', 1); for (const k of [0, 1, 2]) C.act('track.auxOut', { t: 1, k }, k + 1);
  const hear = async f => { const s = clone(M.song); f(s); const e = await engine(s); e.call('noteOn', 1, 48, 110); return e.play(2.4); }, only = g => hear(s => { s.tracks[1].level = 0; s.buses.forEach((x, i) => { x.mute = i === g ? 0 : 1; }); });
  const all = rms(await hear(() => {})), plain = rms(await hear(s => { s.tracks[1].auxOut = [0, 0, 0, 0]; })); near(all, plain, 0.15, 'as loud');
  const [kick, snare, hats] = [await only(0), await only(1), await only(2)], bright = x => rms(x.map((v, i) => v - (x[i - 1] || 0))) / rms(x);
  for (const [n, x] of [['kick', kick], ['snare', snare], ['hats', hats]]) assert(rms(x) > 0.002, n + ' is heard ' + rms(x));
  assert(bright(kick) < bright(snare) && bright(snare) < bright(hats), [kick, snare, hats].map(bright).join());
  assert(rms(await hear(s => s.buses.forEach(g => { g.mute = 1; }))) > 0.002, 'the main output'); assert.equal(rms(await hear(s => { s.tracks[1].mute = 1; })), 0, 'the track muted');
});
test('export: each output is in the stem of its bus, and the stems add up to the mix', async () => {
  await init(3); const b = await mountRack('eurorack-drums-apart', 1); for (const k of [0, 1, 2]) C.act('track.auxOut', { t: 1, k }, k + 1);
  const song = clone(M.song); song.tracks[1].patterns[0] = { name: 'A', len: 16, notes: b.notes }; song.tracks[1].inserts = [M.insert({ type: 'FUZZLAB', on: 1, mix: 100 })];
  // The first drive stage oversamples, so the track needs compensation.
  song.tracks[1].inserts[0].p[9] = 4; song.sections = [{ scene: song.scenes[0].id, bars: 2 }]; song.scenes[0].pats = song.scenes[0].pats.map(() => 0);
  runInThisContext(readFileSync(new URL('ui/export-core.js', root), 'utf8')); const X = globalThis.S88Export, buf = f => { const q = readFileSync(new URL('ui/' + f, root)); return q.buffer.slice(q.byteOffset, q.byteOffset + q.length); };
  const at = (process.env.S88_ENGINE_DIR ? process.cwd() + '/' + process.env.S88_ENGINE_DIR : new URL('ui', root).pathname) + '/s88engine', roms = { program: readFileSync(at + '.wasm'), lib: { json: readFileSync(new URL('ui/samples.json', root), 'utf8'), buf: buf('samples.wav') }, tables: { json: readFileSync(new URL('ui/tables.json', root), 'utf8'), buf: buf('tables.wav') }, cards: [] };
  const e = await X.openEngine(createRequire(import.meta.url)(at + '.js'), roms, SR), r = await X.render(e, { song, rate: SR, format: '32f', times: Float64Array.from({ length: 33 }, (_, i) => i * 15 / song.bpm), from: 0, to: 32, tail: 0, meter: { num: 4, den: 4 }, stems: true });
  const read = async f => { const q = new Uint8Array(await new Blob(f.parts).arrayBuffer()), v = new DataView(q.buffer); let at = 12; while (String.fromCharCode(...q.subarray(at, at + 4)) !== 'data') at += 8 + v.getUint32(at + 4, true); return Float32Array.from({ length: v.getUint32(at + 4, true) / 4 }, (_, i) => v.getFloat32(at + 8 + 4 * i, true)); };
  const pre = await read(r.stems.pre), sum = new Float32Array(pre.length), loud = {}; for (const f of r.stems.files) { const x = await read(f); loud[f.name] = rms(x); if (r.stems.adds.includes(f.name)) x.forEach((v, i) => { sum[i] += v; }); }
  assert(r.pdc > 0, 'the track is late'); assert(rms(pre) > 0.005); assert(pre.reduce((m, v, i) => Math.max(m, Math.abs(v - sum[i])), 0) < 1e-5);
  assert.equal(Object.keys(loud).filter(n => /Bus [123]/.test(n) && loud[n] > 0.001).length, 3, JSON.stringify(loud));
});
H.done?.();
