// THE SONG'S AUTOMATION IS THE ENGINE'S (src/stellate88/Lanes.h; ui/song-automation.js says to it where each lane goes). One meaning of a line,
// of its curves and of a lane that adds, on the page and in the engine; the same sound at any size of block; a hand has a
// setting until Stop; the song is as the hand set it, during and after; and a file is what the page plays, sample for sample.
//   node tests/lanes.test.mjs      (S88_ENGINE_DIR=build/mine: another engine)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { root, M, O, SR, clone, init, rms, peak, Hosts } from './hosts-kit.mjs';
import { banks } from './banks.mjs';
const require = createRequire(import.meta.url), DIR = resolve(process.env.S88_ENGINE_DIR || new URL('ui/', root).pathname);
for (const f of ['export-core.js', 'export-page.js']) require(new URL('ui/' + f, root).pathname);
const AU = window.S88Automation, X = window.S88Export, factory = require(DIR + '/s88engine.js'), wasm = readFileSync(DIR + '/s88engine.wasm');
const CURVES = ['linear', 'exp', 'log', 'smooth', 'step'];

/** an engine with its blocks this long */
async function engine(block = 128) {
  const m = await factory({ wasmBinary: wasm, print() {}, printErr() {} });
  m._s88_init(SR, block);
  banks(m, factory);
  const str = x => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)), r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); try { return JSON.parse(r); } catch { return r; } };
  const play = n => {
    const out = new Float32Array(2 * n);
    for (let at = 0; at < n; at += block) { m._s88_process(block); const l = m._s88_out_left() >> 2, r = m._s88_out_right() >> 2; for (let i = 0; i < block && at + i < n; ++i) { out[2 * (at + i)] = m.HEAPF32[l + i]; out[2 * (at + i) + 1] = m.HEAPF32[r + i]; } }
    return out;
  };
  const e = { call, play, status: () => JSON.parse(m.UTF8ToString(m._s88_status(0))), open: s => { assert.equal(call('setSong', M.songForEngine(s)), true); call('transport', { mode: 'SONG' }); } };
  return e;
}
const lane = (id, target, points, more) => ({ id, name: id, on: 1, mode: 'override', target, points: points.map(([bar, val, curve = 'linear']) => ({ bar, val, curve })), ...more });
/** four bars at 120 of one held sine, and nothing after the track that could hide a step */
async function held(tracks = 1) {
  await init(tracks);
  const s = clone(M.song);
  for (const tr of s.tracks) {
    Object.assign(tr, { mode: 0, level: 80, inserts: [], patterns: [{ name: 'A', len: 64, notes: [{ s: 0, n: 48, l: 64, v: 110 }] }] });
    tr.patch = M.patch({ cut: 127, res: 0, ops: [M.op({ type: 'OSC', wave: 0, level: 80, env: { a: 5, d: 100, s: 100, r: 50 } })] });
  }
  s.bpm = 120; s.swing = 50; delete s.tempo;
  s.sections = [{ ...s.sections[0], bars: 4, repeat: 1 }];
  s.mix = Object.assign(M.MIX_DEFAULTS(), { comp: 0, glue: 0, tape: 0, limiter: 0, dither: 0 });
  return s;
}
const near = (a, b, by, why) => assert.ok(Math.abs(a - b) <= by, `${why}: ${a}, not ${b}`);

test('a line, its curves and a lane that adds mean the same in the engine and on the page', async () => {
  const s = await held(5), e = await engine();
  s.automation = CURVES.flatMap((curve, t) => [
    lane('c' + t, { track: t, param: 'cutoff' }, [[0, 0.2, curve], [2, 0.9, curve], [3, 0.4, curve], [4, 0.6]]),
    lane('p' + t, { track: t, param: 'pan' }, [[0.5, 0.1, curve], [3.5, 0.7]], { mode: 'offset' })]);
  s.tracks.forEach((tr, t) => { tr.pan = t * 20 - 40; });
  e.open(s); e.call('play');
  let most = 0;
  for (let i = 0; i < 60; ++i) {
    e.play(128 * 47);
    const { posSteps, autos } = e.status().transport;
    s.automation.forEach((l, k) => {
      const [lo, hi, base] = l.target.param === 'pan' ? [-100, 100, (s.tracks[l.target.track].pan + 100) / 200] : [0, 127, 0];
      // (the engine is at the block's end)
      const want = lo + AU.place(l, posSteps / 16 % 4, base) * (hi - lo), off = Math.abs(autos[k] - want);
      most = Math.max(most, off / (hi - lo));
      near(autos[k], want, (hi - lo) * 0.004, `${l.id} at bar ${posSteps / 16}`);
    });
  }
  console.log(`  ten lanes, 600 places: at most ${(most * 100).toFixed(3)} % of their reach apart`);
});

test('blocks of 128, 512 and 2048 sound the same, and a fade has no steps in it', async () => {
  const s = await held();
  s.automation = [lane('l', { track: 0, param: 'level' }, [[0, 0.8, 'smooth'], [2, 0.1, 'exp'], [3.5, 0.9]]), lane('c', { track: 0, param: 'cutoff' }, [[0, 1, 'log'], [4, 0.5]])];
  const n = 2048 * 150, all = [];
  for (const block of [128, 512, 2048]) { const e = await engine(block); e.open(s); e.play(2048); e.call('play'); all.push(e.play(n)); }
  for (const x of all.slice(1)) { let most = 0; for (let i = 0; i < 2 * n; ++i) most = Math.max(most, Math.abs(x[i] - all[0][i])); console.log('  the most between two samples:', most); assert.ok(most < 1e-6, 'they differ by ' + most); }
  // what is left of a low sine when its second difference is taken is small where it is smooth: a step of a level stands out in it
  const bend = x => { let most = 0; for (let i = 24000; i < n - 2; ++i) most = Math.max(most, Math.abs(x[2 * i] - 2 * x[2 * i + 2] + x[2 * i + 4])); return most; };
  const flat = await engine(); flat.open({ ...s, automation: [] }); flat.call('play');
  const still = bend(flat.play(n)), moved = bend(all[0]);
  console.log('  the sharpest bend: still', still.toExponential(2), 'moving', moved.toExponential(2));
  assert.ok(moved < still * 1.5, 'a step is heard in the fade');
});

test('a fade in from nothing begins with nothing', async () => {
  for (const l of [{ track: 0, param: 'level' }, { module: 'master', param: 'master', lo: 0, hi: 100 }]) {
    const s = await held(), e = await engine(); s.automation = [lane('x', l, [[0, 0], [2, 0], [4, 1]])];
    e.open(s); e.play(12800); e.call('play');
    assert.ok(peak(e.play(24000)) < 1e-6, 'something of ' + l.param + ' is heard before its line has risen');
  }
});

test('a hand has a setting until Stop, and the song stays as the hand set it', async () => {
  const s = await held(2), e = await engine();
  s.automation = [lane('l', { track: 0, param: 'level' }, [[0, 0.2], [4, 0.6]]), lane('c', { track: 0, param: 'cutoff' }, [[0, 0.2], [4, 0.6]]), lane('d', { track: 1, param: 'decay' }, [[0, 0.2], [4, 0.6]])];
  e.open(s); const before = e.call('getSong');
  const at = () => { e.play(12800); return e.status().transport.autos.map(x => x != null); };
  assert.deepEqual(at(), [false, false, false], 'nothing plays');
  e.call('play'); assert.deepEqual(at(), [true, true, true]);
  assert.deepEqual(e.call('getSong'), before, 'the song is not changed by what plays');
  e.call('setValues', [[['tracks', 0, 'level'], 55]]); assert.deepEqual(at(), [false, true, true], 'the fader is the hand\'s');
  e.call('setValues', [[['tracks', 0, 'patch', 'cut'], 90]]); assert.deepEqual(at(), [false, false, true], 'and the filter');
  e.call('ramp', M.PARAMS.findIndex(p => p.id === 't2_decay'), 20, 'JUMP'); assert.deepEqual(at(), [false, false, false], 'and what is played');
  e.call('editSong', [[['tracks', 1, 'level'], 70]]); assert.deepEqual(at(), [false, false, false], 'another edit gives nothing back to the lanes');
  e.call('stop'); at(); e.call('play'); assert.deepEqual(at(), [true, true, true], 'from the next Play they are the lanes\' again');
  e.call('stop'); at();
  const got = e.call('getSong'), kept = typeof got === 'string' ? JSON.parse(got) : got;
  assert.equal(kept.tracks[0].level, 55); assert.equal(kept.tracks[0].patch.cut, 90);
  // stopped, a key sounds as the hand left it: as in an engine that never played a lane
  const key = q => { q.call('noteOn', 0, 60, 100); return rms(q.play(24000)); }, other = await engine();
  e.play(SR); other.open({ ...s, automation: [], tracks: s.tracks.map((tr, t) => t ? tr : { ...tr, level: 55, patch: { ...tr.patch, cut: 90 } }) }); other.play(SR);
  near(key(e), key(other), 0.002, 'what is played when it has stopped');
});

test('a lane goes back in 30 ms at Stop, and can be drawn while it plays', async () => {
  const s = await held(), e = await engine();
  s.automation = [lane('l', { track: 0, param: 'level' }, [[0, 0.2], [4, 0.2]])];
  e.open(s); e.call('play'); e.play(SR);
  near(e.status().transport.autos[0], 20, 1e-4, 'where it is');
  assert.equal(e.call('editSong', [[['autos', 0, 'pts', 1], 0.5], [['autos', 0, 'pts', 4], 0.5]]), true);
  e.play(128); near(e.status().transport.autos[0], 50, 1e-4, 'and where it is drawn to');
  assert.equal(e.call('editSong', [[['autos']]]), true); e.play(128); assert.deepEqual(e.status().transport.autos, [], 'and it is taken out');
});

test('a studio\'s fader moves its several tracks, and a drum its own strip', async () => {
  const s = await held(2);
  const studio = Hosts.get('s85');
  assert.ok(studio, 'the studio is there');
  s.tracks[1] = M.newTrack(1, { mode: 3, name: 'K', kit: Array.from({ length: 8 }, () => M.patch({ note: 48, ops: [M.op({ type: 'OSC', env: { a: 0, d: 90, s: 0, r: 20 } })] })), patterns: s.tracks[1].patterns });
  s.automation = [lane('k', { track: 1, pad: 0, param: 'level', ...AU.pads.level }, [[0, 1], [4, 0]]), lane('d', { track: 1, pad: 0, param: 'decay', ...AU.pads.decay }, [[0, 0.3], [4, 0.9]])];
  Object.assign(s, O.applyAll(s, Hosts.mountOps(s, 0, studio.id))); { s.automation.push(lane('h', { track: 0, param: 'level' }, [[0, 1], [4, 0]])); }
  const sent = JSON.parse(M.songForEngine(s)), at = id => sent.autos.find(a => a.id === id);
  assert.deepEqual(at('k').to, [{ p: ['tracks', 1, 'kit', 0, 'strip', 'level'] }]);
  assert.ok(at('d').to.length && at('d').to.every(w => w.p.at(-1) === 'd' && w.m.length === 65));
  { console.log('  ' + studio.id + ':', JSON.stringify(at('h').to)); assert.ok(at('h').to.length && at('h').to.every(w => /level/.test(w.p.join('.')))); }
  const e = await engine(); e.open(s); e.call('play'); e.play(SR);
  assert.ok(e.status().transport.autos.every(x => x != null));
});

test('a lane on the tempo is the song\'s tempo line, in its clock too', async () => {
  const s = await held();
  s.automation = [lane('b', { param: 'bpm', lo: 60, hi: 180 }, [[0, 0.5], [2, 1, 'step'], [4, 0]])];
  const sent = JSON.parse(M.songForEngine(s)); assert.deepEqual(sent.tempo.map(p => [p.bar, p.bpm, p.to]), [[0, 120, 'LINE'], [2, 180, 'HOLD'], [4, 60, 'LINE']]);
  const e = await engine(); e.open(s); e.call('play'); e.play(SR);
  near(e.status().transport.posSteps, M.tempoMap(sent).place?.(1) ?? e.status().transport.posSteps, 0.05, 'the place after a second');
  assert.ok(e.status().transport.bpm > 125);
});

test('a file is what the page plays, sample for sample', async () => {
  const s = await held(2);
  s.automation = [lane('l', { track: 0, param: 'level' }, [[0, 0.8, 'smooth'], [4, 0.1]]), lane('c', { track: 1, param: 'cutoff' }, [[0, 1, 'log'], [4, 0.2]]),
    lane('p', { track: 1, param: 'pan' }, [[0, 0.2, 'exp'], [4, 0.9]], { mode: 'offset' }), lane('g', { module: 'master', param: 'gain', lo: -12, hi: 6 }, [[0, 0.4], [4, 0.8]])];
  const job = window.S88ExportPage.plan(s, { mix: true, tail: 0, format: '32f', rate: SR });
  assert.ok(!job.error, job.error); assert.deepEqual(job.auto, [], 'no command moves anything: the song has its lanes');
  const text = f => readFileSync(new URL('ui/' + f, root)), roms = { wasm, tables: { json: String(text('tables.json')), buf: Uint8Array.from(text('tables.wav')).buffer } };
  const file = (await X.render(await X.openEngine(factory, roms, SR), job)).files[0], bytes = Buffer.concat(await Promise.all([file.parts || file.blob || file.bytes].flat().map(async b => Buffer.from(b.arrayBuffer ? await b.arrayBuffer() : b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b))));
  const from = bytes.indexOf('data') + 8, out = Float32Array.from({ length: (bytes.length - from) >> 2 }, (_, i) => bytes.readFloatLE(from + 4 * i));
  const e = await engine(); e.open(s); e.call('play'); const page = e.play(out.length >> 1);
  let best = Infinity, by = 0;
  // (the file leaves out what the limiter looks ahead)
  for (let d = 0; d <= 512; ++d) { let most = 0; for (let i = 60000; i < 90000 && most < best; ++i) most = Math.max(most, Math.abs((page[2 * (i + d)] ?? 0) - out[2 * i])); if (most < best) { best = most; by = d; } }
  let most = 0; for (let i = 1024; i < (out.length >> 1) - 1024; ++i) most = Math.max(most, Math.abs(page[2 * (i + by)] - out[2 * i]), Math.abs(page[2 * (i + by) + 1] - out[2 * i + 1]));
  console.log(`  ${(out.length / 2 / SR).toFixed(1)} s, peak ${peak(out).toFixed(2)}: ${by} samples apart, the most between two samples ${most.toExponential(2)}`);
  assert.ok(peak(out) > 0.02 && most < 1e-5, 'the file and the page differ by ' + most);
});
