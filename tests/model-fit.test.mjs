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
import { native, buildNative } from '../tools/fit/fit.mjs';

const require = createRequire(import.meta.url), ui = new URL('../ui/', import.meta.url).pathname;
const N = require('../ui/fit-notes.js'), J = require('../ui/fit-job.js'), Search = require('../ui/fit-search.js');
const Fit = require('../ui/s88fit.js'), answers = require('../ui/fit-worker.js'), wasm = readFileSync(ui + 's88fit.wasm');
// a worker without a thread
const port = () => { const ready = Fit({ wasmBinary: wasm }).then(answers); return { ask: async (what, m = {}) => (await ready)[what](m), close() {} }; };
const catalog = J.catalog(JSON.parse(readFileSync(ui + 'presets/patches.json', 'utf8')));
const named = name => catalog.find(m => m.name === name), R = J.RATE;
const ok = words => console.log('ok ' + words);

/** the notes of a model played with some settings changed, and where each was put in one recording */
async function record(model, keys, set, gap = 0.5) {
  const p = port(), as = { ...model, op: { ...model.op, ...set } }, notes = keys.map(key => ({ key, level: -20, sustained: false, start: 0, end: 2.2 }));
  const job = J.job(as, notes, []);
  await p.ask('open', { job: { ...job, dims: [] }, recordings: keys.map(() => new Float32Array(R)) });
  const parts = [];
  for (let i = 0; i < keys.length; ++i) parts.push((await p.ask('hear', { values: [], note: i })).audio);
  const pad = Math.round(gap * R), at = [], x = new Float32Array(parts.reduce((n, a) => n + a.length + pad, pad));
  let n = pad;
  for (const a of parts) { at.push(n / R); x.set(a, n); n += a.length + pad; }
  return { x, at };
}
const cut = (x, note) => { const a = Math.max(0, Math.round((note.start - 0.02) * R)); return x.slice(a, a + Math.round(Math.max(0.6, J.seconds(note)) * R)); };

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
const kept = N.held(notes);
assert.equal(kept.length, 1);
assert.ok(notes[kept[0]].key > 45 && notes[kept[0]].key < 64);
assert.deepEqual(N.held(notes.slice(0, 2)), []);
ok('five notes are found where they begin, at their pitch; hiss and clipping are named, one note is kept back');

// 2. the search
const recordings = notes.map(n => cut(x, n)), s1 = Search(1, port), heard = [];
const got = await s1.fit(nylon, notes, kept, recordings, { evals: 900, better: b => heard.push(b.away.fit) });
const dim = J.dims(nylon.op).map(d => d.param), found = Object.fromEntries(dim.map((d, i) => [d.replace('op.', ''), got.best.values[i]]));
console.log('   found', Object.entries(truth).map(([k, v]) => `${k} ${v}: ${found[k].toFixed(0)}`).join(', '), ' held back', got.start.away.held.toFixed(2), 'to', got.best.away.held.toFixed(2), 'dB');
assert.ok(got.best.away.held < got.start.away.held * 0.45, 'the note held back is far closer');
assert.ok(got.best.away.fit < 1.6, 'and the others are nearly the recording: ' + got.best.away.fit);
assert.ok(Math.abs(found.damp - truth.damp) < 8 && Math.abs(found.snap - truth.snap) < 20 && Math.abs(found.pos - truth.pos) < 30);
assert.ok(heard.length > 1 && heard.at(-1) <= heard[0]);
const stop = new AbortController(), part = await s1.fit(nylon, notes, kept, recordings, { evals: 5000, stop: stop.signal, progress: () => stop.abort() });
assert.ok(part.best.away.fit < part.start.away.fit && part.evals < 100, 'Stop keeps the best so far');
ok('the search finds a known guitar again, and stops when told');

// 3. the browser's and the native fitter
buildNative();
const tmp = mkdtempSync(join(tmpdir(), 's88model-'));
try {
  for (const [name, keys, set] of [['Nylon guitar', KEYS, truth], ['Oboe', [62, 67, 72], { pos: 96, damp: 44 }], ['Marimba', [48, 55, 60], { pos: 90, damp: 60 }], ['Cello', [48, 55, 62], { posY: 60 }], ['Grand piano', [48, 60, 67], { pos: 92 }], ['Trumpet', [60, 65, 70], { damp: 74 }]]) {
    const model = named(name), rec = await record(model, keys, set), list = rec.at.map((start, i) => ({ key: keys[i], level: -20, sustained: false, start, end: start + 2 }));
    const mine = list.map(n => cut(rec.x, n)), web = await s1.fit(model, list, [], mine, { evals: 100, stale: 1 });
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
for (const [name, key, values] of [['Nylon guitar', 55, got.best.values], ['Oboe', 67], ['Marimba', 55], ['Violin', 69], ['Trumpet', 65], ['Grand piano', 60]]) {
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
s1.close();
