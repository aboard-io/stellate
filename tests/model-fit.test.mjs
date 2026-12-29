// A MODEL FROM A RECORDING (ui/fit-*.js, wasm/build_fit.sh) without a page: a guitar whose settings are known plays five
// notes, those notes are the recording, and
//   1. the notes are found in it: where they begin, their pitch, and what is said of the ones that cannot be used;
//   2. the search finds the guitar again from the library's nylon guitar, and the note held back agrees;
//   3. the browser's fitter and the native one (tools/fit) give the same answer from the same seed, for each kind;
//   4. the preset kept is an ordinary one: the shipped engine plays it as the fitter did.
//   node tests/model-fit.test.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { render, writeWav } from '../tools/wind_measure.mjs';
import { catalog, named, port, record } from './model-recording.mjs';
import { native, buildNative } from '../tools/fit/fit.mjs';

const require = createRequire(import.meta.url), ui = new URL('../ui/', import.meta.url).pathname;
const N = require('../ui/fit-notes.js'), J = require('../ui/fit-job.js'), Search = require('../ui/fit-search.js');
const R = J.RATE;
const ok = words => console.log('ok ' + words);

// Every family preset can be probed. Only offer the recording worker voices
// it knows how to synthesize. The picker uses this same catalogue.
{
  const voices = JSON.parse(readFileSync(new URL('../tools/model-lab-voices.json', import.meta.url)));
  const family = JSON.parse(readFileSync(ui + 'presets/patches.json')).filter(p => p.patch.instrument);
  assert.deepEqual(family.map(p => p.patch.instrument.id).sort(), Object.keys(voices).sort());
  const unsupported = [];
  for (const {name, patch} of family) {
    const before = structuredClone(patch);
    const {id} = patch.instrument;
    const probe = J.resonator(patch), [op] = probe.ops;
    const {type, wave, bindings, limits} = voices[id];
    assert.equal(probe.instrument, undefined);
    assert.equal(probe.ops.length, voices[id].second ? 2 : 1);
    assert.deepEqual([op.type, op.wave], [type, wave], name);
    // Move all eight controls off their defaults, including values of zero.
    const edited = structuredClone(patch);
    for (const [key, [min, max]] of Object.entries(limits))
      edited.instrument.controls[key] = patch.instrument.controls[key] === min ? max : min;
    const raw = J.resonator(edited);
    for (const [key, field] of Object.entries(bindings)) {
      const [scope, k] = field.split('.');
      const actual = scope === 'patch' ? raw[k] : scope === 'rack' ? raw.rack[k]
        : scope === 'second' ? raw.ops[1][k] : raw.ops[0][field];
      assert.equal(actual, edited.instrument.controls[key], id + '.' + key);
    }
    const entry = catalog.find(m => m.full === name);
    if (probe.ops.length === 1 && J.fits(op) && !patch.filter && name.endsWith(', model'))
      assert.deepEqual(entry?.patch, { ...probe, player: 0 }, name);
    else { unsupported.push(id); assert.equal(entry, undefined, name); }
    op.pos = -1;
    assert.deepEqual(patch, before, name);
  }
  assert.deepEqual(unsupported.sort(), [
    'agogo', 'bagpipe', 'bandoneon', 'brass-section', 'distortion-guitar',
    'gm-kit', 'kettle-drum', 'overdriven-guitar', 'rock-organ', 'woodblock'
  ]);
  ok('all family voices expose a raw resonator and supported models reach the recording room');
}

// 1. the notes
const KEYS = [45, 50, 55, 59, 64], nylon = named('Nylon guitar'), truth = { pos: 104, posY: 34, damp: 66, snap: 30 };
const { x, at } = await record(nylon, KEYS, truth);
let notes = N.find(x, R);
assert.deepEqual(notes.map(n => n.key), KEYS);
notes.forEach((n, i) => { assert.equal(n.why, ''); assert.ok(Math.abs(n.start - at[i]) < 0.03, `${n.start} against ${at[i]}`); assert.equal(n.sustained, false); assert.ok(Math.abs(n.cents) < 12); });
const hiss = new Float32Array(R * 3); let s = 7; for (let i = R; i < 2 * R; ++i) { s = Math.imul(s, 1664525) + 1013904223 | 0; hiss[i] = s / 2 ** 33; }
assert.deepEqual(N.find(hiss, R).map(n => n.why), ['unpitched']);
const loud = x.slice(0, Math.round((at[1] - 0.2) * R)), top = loud.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
assert.equal(N.find(loud.map(v => Math.max(-1, Math.min(1, v * 6 / top))), R)[0].why, 'clipped');
assert.equal(N.find(new Float32Array(R), R).length, 0);
const full = new Float32Array(R * 2); for (let i = R / 2; i < full.length; ++i) full[i] = 0.9999 * Math.sin(2 * Math.PI * 55 * i / R);
assert.equal(N.find(full, R)[0].why, '', 'as loud as it can be is not clipped');
const room = new Float32Array(R * 2); for (let i = 0; i < room.length; ++i) { s = Math.imul(s, 1664525) + 1013904223 | 0; room[i] = (s / 2 ** 31) * 1e-4; }
assert.equal(N.find(room, R).length, 0, 'quiet room floor is silent, not a fake note');
const cutShort = loud.slice(0, Math.round((at[0] + 0.45) * R));
assert.equal(N.judge(cutShort, R, { start: at[0], end: at[0] + 2 }).sustained, false, 'empty tail slice does not mark note sustained');
const sr22 = 22050, s22 = new Float32Array(sr22 * 3);
for (let i = sr22; i < sr22 * 2; ++i) s22[i] = 0.25 * Math.sin(2 * Math.PI * 440 * i / sr22);
const n22 = N.find(s22, sr22);
assert.equal(n22.length, 1);
assert.equal(n22[0].key, 69);
assert.ok(Math.abs(n22[0].start - 1) < 0.03);
const kept = N.held(notes);
assert.equal(kept.length, 1);
assert.ok(notes[kept[0]].key > 45 && notes[kept[0]].key < 64);
assert.deepEqual(N.held(notes.slice(0, 2)), []);
ok('five notes are found where they begin, at their pitch; hiss and clipping are named, one note is kept back');

// which instrument it is: the models themselves, one of each kind, and the recording above with its settings moved
{
  const p = port(), names = catalog.map(m => m.name), guess = async (samples, notes) => p.ask('guess', { samples, rate: R, notes, names });
  assert.equal((await guess(x, notes))[0].name, 'Nylon guitar');
  for (const [name, keys] of [
    ['Cello', [43, 50, 57]], ['Alto sax', [55, 62, 69]], ['Trumpet', [60, 67, 74]], ['Marimba', [48, 58, 67]],
    ['Grand piano', [40, 55, 70]], ['Flute', [64, 72, 80]], ['Pipe organ', [48, 60, 72]],
    ['Cornett', [60, 64, 67, 72]], ['Melodic tom', [45, 50, 55, 60]],
    ['Taiko', [43, 48, 53]], ['Shehnai', [60, 65, 70]], ['Shamisen', [55, 62, 69]], ['Whistle', [72, 79, 86]]
  ]) {
    const rec = await record(named(name), keys, {}), said = await guess(rec.x, N.find(rec.x, R));
    assert.ok(said.slice(0, 4).some(q => q.name === name), name + ': ' + said.slice(0, 4).map(q => q.name));
    if (name === 'Cornett' || name === 'Melodic tom') assert.equal(said[0].name, name, name + ' first guess');
    assert.ok(Math.abs(said.reduce((s, q) => s + q.p, 0) - 1) < 1e-6);
  }
  assert.deepEqual((await p.ask('guess', { samples: x, rate: R, notes, names: ['Harp', 'Oboe'] })).map(q => q.name), ['Harp', 'Oboe']);
}
ok('the guess knows the models, as likelihoods that add up to one');

// 2. the search
const recordings = notes.map(n => J.cut(x, n)), s1 = Search(1, port), heard = [];
const got = await s1.fit(nylon, notes, kept, recordings, { evals: 900, better: b => heard.push(b.away.fit) });
const dim = J.dims(nylon.op).map(d => d.param), found = Object.fromEntries(dim.map((d, i) => [d.replace('op.', ''), got.best.values[i]]));
console.log('   found', Object.entries(truth).map(([k, v]) => `${k} ${v}: ${found[k].toFixed(0)}`).join(', '), ' held back', got.start.away.held.toFixed(2), 'to', got.best.away.held.toFixed(2), 'dB');
assert.ok(got.best.away.held < got.start.away.held * 0.45, 'the note held back is far closer');
assert.ok(got.best.away.fit < 1.6, 'and the others are nearly the recording: ' + got.best.away.fit);
assert.ok(Math.abs(found.damp - truth.damp) < 8 && Math.abs(found.snap - truth.snap) < 20 && Math.abs(found.pos - truth.pos) < 30);
assert.ok(heard.length > 1 && heard.at(-1) <= heard[0]);
const stop = new AbortController(), part = await s1.fit(nylon, notes, kept, recordings, { evals: 5000, stop: stop.signal, progress: () => stop.abort() });
assert.ok(part.best.away.fit < part.start.away.fit && part.evals < 100, 'Stop keeps the best so far');
// Extreme pitches: high note (>Nyquist/4) and short low A0 note both measure cleanly.
{
  const p = port(), hiNote = new Float32Array(Math.round(0.6 * R)), loNote = new Float32Array(Math.round(0.55 * R));
  for (let i = 0; i < hiNote.length; ++i) hiNote[i] = 0.2 * Math.sin(2 * Math.PI * 6271.9 * i / R);
  for (let i = 0; i < loNote.length; ++i) loNote[i] = 0.2 * Math.sin(2 * Math.PI * 27.5 * i / R);
  const piano = named('Grand piano'), ns = [{ key: 115, level: -20, sustained: false, start: 0, end: 0.6 }, { key: 21, level: -20, sustained: false, start: 0, end: 0.55 }];
  assert.deepEqual((await p.ask('open', { job: J.job(piano, ns, []), recordings: [hiNote, loNote] })).usable, [true, true]);
}
// Held-out guard: when the library preset is better on the held-out note, it wins over an overfitted search result.
{
  const clean = await record(nylon, KEYS, {}), cn = N.find(clean.x, R), ck = N.held(cn);
  const crecs = cn.map((n, i) => {
    const seg = J.cut(clean.x, n);
    if (ck.includes(i)) return seg;
    let z = 13 + i;
    return seg.map(v => { z = Math.imul(z, 1664525) + 1013904223 | 0; return v * 0.5 + (z / 2 ** 31) * 0.04; });
  });
  const guarded = await s1.fit(nylon, cn, ck, crecs, { evals: 120, stale: 1 });
  assert.ok(guarded.best.away.held <= guarded.start.away.held, 'never worse than library start on held-out note');
  assert.equal(guarded.best.values, null, 'library preset wins when better on held-out note');
}
// Hidden tab hold wakes immediately when aborted.
{
  const ac = new AbortController();
  const p = s1.fit(nylon, notes, kept, recordings, { evals: 500, stop: ac.signal, hold: () => new Promise(() => {}) });
  setTimeout(() => ac.abort(), 50);
  const res = await p;
  assert.ok(res && res.evals === 0, 'aborting while hidden wakes promptly');
}
ok('the search finds a known guitar again, guards held-out notes, and stops when told');

// 2b. Cornett, Melodic tom (multi-hit, single hit, multi-strength), and wrong-instrument refusal
{
  const gp = port(), names = catalog.map(m => m.name);
  globalThis.window = globalThis;
  require('../ui/model.js');
  const synth = async (model, keys, set, { vels = null, dur = 1.0, gap = 1.5 } = {}) => {
    const base = structuredClone(model.patch), { env, ...rest } = set;
    Object.assign(base.ops[0], rest);
    if (env) base.ops[0].env = { ...base.ops[0].env, ...env };
    const patch = globalThis.S88.patch(base), out = new Float32Array(Math.round((keys.length * gap + 1.2) * R));
    for (let i = 0; i < keys.length; ++i) {
      const start = Math.round((0.25 + i * gap) * R);
      const { data } = await render({ patch, key: keys[i], vel: vels ? vels[i] : 96, dur, tail: 0.3, sr: R });
      for (let j = 0; j < Math.min(data.length, out.length - start); ++j) out[start + j] += data[j];
    }
    return out;
  };
  // Cornett recovery + held-out
  const cor = named('Cornett'), corSet = { pos: 64, posY: 56, posZ: 50, damp: 20, cons: 18 };
  const cx = await synth(cor, [60, 64, 67, 72], corSet, { dur: 1.3, gap: 1.8 });
  const cn = N.find(cx, R).filter(n => !n.why), ck = N.held(cn), cr = cn.map(n => J.cut(cx, n));
  assert.equal(cn.length, 4);
  assert.equal((await gp.ask('guess', { samples: cx, rate: R, notes: cn, names }))[0].name, 'Cornett');
  const cGot = await s1.fit(cor, cn, ck, cr, { evals: 700 });
  const cFound = Object.fromEntries(J.dims(cor.op).map((d, i) => [d.param, cGot.best.values[i]]));
  assert.ok(cGot.best.away.held < cGot.start.away.held * 0.25 && cGot.best.away.held < 1.5, 'Cornett held: ' + cGot.best.away.held);
  assert.ok(Math.abs(cFound['op.pos'] - corSet.pos) < 18 && Math.abs(cFound['op.posY'] - corSet.posY) < 6 && Math.abs(cFound['op.posZ'] - corSet.posZ) < 12);

  // Melodic tom: multi-hit + held-out, single hit, and multi-strength
  const tom = named('Melodic tom'), tomSet = { pos: 108, posZ: 40, fine: -20, env: { a: 0, d: 380, s: 0, r: 900 } };
  const tx = await synth(tom, [45, 50, 55, 60], tomSet);
  const tn = N.find(tx, R).filter(n => !n.why), tk = N.held(tn), tr = tn.map(n => J.cut(tx, n));
  assert.equal(tn.length, 4);
  assert.equal((await gp.ask('guess', { samples: tx, rate: R, notes: tn, names }))[0].name, 'Melodic tom');
  const tGot = await s1.fit(tom, tn, tk, tr, { evals: 700 });
  assert.ok(tGot.best.away.held < tGot.start.away.held * 0.3 && tGot.best.away.held < 1.8, 'Tom held: ' + tGot.best.away.held);

  // Melodic tom single soft hit
  const tx1 = await synth(tom, [50], { pos: 34, posZ: 15, fine: 18, env: { a: 0, d: 1500, s: 0, r: 900 } }, { vels: [54] });
  const tn1 = N.find(tx1, R).filter(n => !n.why);
  assert.equal(tn1.length, 1);
  assert.equal((await gp.ask('guess', { samples: tx1, rate: R, notes: tn1, names }))[0].name, 'Melodic tom');
  const tGot1 = await s1.fit(tom, tn1, [], [J.cut(tx1, tn1[0])], { evals: 600 });
  assert.ok(tGot1.best.away.fit < 1.6, 'Tom 1-hit fit: ' + tGot1.best.away.fit);

  // Melodic tom multi-strength across pitches
  const txM = await synth(tom, [43, 48, 53, 58], { pos: 60, posZ: 50, fine: -30, vel: 25, env: { a: 0, d: 520, s: 0, r: 900 } }, { vels: [62, 114, 84, 122] });
  const tnM = N.find(txM, R).filter(n => !n.why), tkM = N.held(tnM);
  assert.equal(tnM.length, 4);
  const tGotM = await s1.fit(tom, tnM, tkM, tnM.map(n => J.cut(txM, n)), { evals: 700 });
  assert.ok(tGotM.best.away.held < tGotM.start.away.held * 0.3 && tGotM.best.away.held < 2.0, 'Tom multi-strength held: ' + tGotM.best.away.held);

  // Wrong instrument: Marimba forced into Cornett, and Cornett forced into Melodic tom stay far (>= 9 dB)
  const mx = await synth(named('Marimba'), [48, 55, 62], {});
  const mn = N.find(mx, R).filter(n => !n.why), mk = N.held(mn);
  const mGuess = await gp.ask('guess', { samples: mx, rate: R, notes: mn, names });
  assert.ok((mGuess.find(q => q.name === 'Cornett')?.p || 0) < 0.05, 'Marimba is not guessed as Cornett');
  const badCor = await s1.fit(cor, mn, mk, mn.map(n => J.cut(mx, n)), { evals: 350 });
  assert.ok((badCor.best.away.held ?? badCor.best.away.fit) >= 9, 'Marimba forced into Cornett stays far');

  const cGuess = await gp.ask('guess', { samples: cx, rate: R, notes: cn, names });
  assert.ok((cGuess.find(q => q.name === 'Melodic tom')?.p || 0) < 0.05, 'Cornett is not guessed as Melodic tom');
  const badTom = await s1.fit(tom, cn, ck, cr, { evals: 350 });
  assert.ok((badTom.best.away.held ?? badTom.best.away.fit) >= 9, 'Cornett forced into Melodic tom stays far');
  gp.close();
}
ok('Cornett and Melodic tom recover known settings (1 hit, multi-hit, multi-strength) and wrong instruments stay far');

// 3. the browser's and the native fitter
buildNative();
const tmp = mkdtempSync(join(tmpdir(), 's88model-'));
try {
  for (const [name, keys, set] of [
    ['Nylon guitar', KEYS, truth], ['Oboe', [62, 67, 72], { pos: 96, damp: 44 }], ['Marimba', [48, 55, 60], { pos: 90, damp: 60 }],
    ['Cello', [48, 55, 62], { posY: 60 }], ['Grand piano', [48, 60, 67], { pos: 92 }], ['Trumpet', [60, 65, 70], { damp: 74 }],
    ['Cornett', [60, 64, 67], { pos: 70, posZ: 40, damp: 30 }], ['Melodic tom', [45, 50, 55], { pos: 96, posZ: 25, fine: -15 }]
  ]) {
    const model = named(name), rec = await record(model, keys, set), list = rec.at.map((start, i) => ({ key: keys[i], level: -20, sustained: false, start, end: start + 2 }));
    const mine = list.map(n => J.cut(rec.x, n)), web = await s1.fit(model, list, [], mine, { evals: 100, stale: 1 });
    const job = J.job(model, list, [], { evals: 100, stale: 1 });
    mine.forEach((a, i) => writeFileSync(join(tmp, i + '.wav'), writeWav(R, a)));
    job.notes.forEach((n, i) => { n.ref = { file: join(tmp, i + '.wav'), start: 0, end: 9 }; });
    const there = native('fit', job, [], tmp);
    assert.equal(there.evals, web.evals, name);
    const best = web.best.values ?? job.dims.map(d => d.x0); // (nothing better: where it began)
    const off = Math.max(...there.vals.map((v, i) => Math.abs(v.value - best[i]) / Math.max(1, Math.abs(v.value))));
    assert.ok(off <= 1e-5, `${name}: the two differ by ${off}`); // (the native tool prints six figures)
  }
} finally { rmSync(tmp, { recursive: true }); }
ok('the browser and the native fitter agree to the six figures printed, for six kinds of instrument');

// 4. the preset, played by the engine as it ships
globalThis.window = globalThis;
require('../ui/model.js');
for (const [name, key, values] of [['Nylon guitar', 55, got.best.values], ['Oboe', 67], ['Marimba', 55], ['Violin', 69], ['Trumpet', 65], ['Grand piano', 60], ['Cornett', 64], ['Melodic tom', 50]]) {
  const model = named(name), dims = J.dims(model.op), v = values ?? dims.map(d => d.param === 'tone.tilt' ? 84 : d.param === 'tone.peak' ? 44 : d.x0);
  const patch = globalThis.S88.patch(J.preset(model, v, { name: 'Mine', from: 'A recording of 5 notes' }));
  assert.equal(patch.from, 'A recording of 5 notes');
  const { data } = await render({ patch, key, vel: 96, dur: 2.2, tail: 0, sr: R }), note = [{ key, level: -20, sustained: false, start: 0, end: 2.2 }], p = port();
  const job = J.job(model, note, []);
  await p.ask('open', { job, recordings: [data] });
  const parts = await p.ask('score', { pairs: [0, 0], values: Float64Array.from(v), cheap: false }), d = J.distance(parts, job.weights);
  console.log(`   ${name}: the engine and the fitter differ by ${d.toFixed(2)} dB`);
  assert.ok(d < (name === 'Violin' ? 2.2 : 1.5), name + ' ' + d); // (a bow's hand drifts from its own dice: no two strokes are the same)
}
ok('the preset is an ordinary one: the shipped engine plays what the fitter played');

// 5. audio layer: sample-rate resampling, long-file cap, and mic teardown on close during addModule
{
  let resampled = 0, stoppedTracks = 0, released = 0, resumeCalls = 0, resolveMod;
  const saved = { OAC: globalThis.OfflineAudioContext, AC: globalThis.AudioContext, nav: globalThis.navigator, S88Rooms: globalThis.S88Rooms, S88App: globalThis.S88App, S88Web: globalThis.S88Web };
  try {
    globalThis.S88FitJob = J;
    globalThis.S88Rooms = {};
    globalThis.S88App = { modelFrom: { notes: [], usable: () => [] } };
    globalThis.S88Web = { compare: () => ({ reference: { gain: { value: 0 } }, release: () => ++released }) };
    globalThis.OfflineAudioContext = class {
      constructor(ch, len, sr) { this.len = len; this.sr = sr; }
      async decodeAudioData() { return { sampleRate: 44100, length: 44100 * 200, numberOfChannels: 1, getChannelData: () => new Float32Array(44100 * 200) }; }
      createBuffer(ch, len, sr) { return { len, sr, copyToChannel() {} }; }
      createBufferSource() { return { connect() {}, start() {} }; }
      async startRendering() { ++resampled; return { getChannelData: () => new Float32Array(this.len) }; }
    };
    globalThis.AudioContext = class {
      constructor() { this.sampleRate = 44100; this.audioWorklet = { addModule: () => new Promise(ok => { resolveMod = ok; }) }; }
      resume() { ++resumeCalls; }
      close() {}
    };
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop: () => ++stoppedTracks }] }) } } });
    require('../ui/room-model-audio.js');
    const audio = globalThis.S88Rooms.modelAudio(() => {});
    const x = await audio.read({ arrayBuffer: async () => new ArrayBuffer(8) });
    assert.equal(resampled, 1, 'non-48kHz decoded audio is resampled to 48kHz');
    assert.ok(x.length <= 180 * R + 2, 'long decoded file is capped near 3 minutes before resampling');
    const rec = audio.record(() => {});
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(resumeCalls, 1, 'AudioContext resumed on record');
    audio.close();
    resolveMod();
    await rec;
    assert.equal(stoppedTracks, 1, 'closing during addModule stops mic tracks');
  } finally {
    globalThis.OfflineAudioContext = saved.OAC;
    globalThis.AudioContext = saved.AC;
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: saved.nav });
    globalThis.S88Rooms = saved.S88Rooms;
    globalThis.S88App = saved.S88App;
    globalThis.S88Web = saved.S88Web;
  }
  ok('audio read resamples and caps long files; mic stops cleanly on teardown');
}
s1.close();
