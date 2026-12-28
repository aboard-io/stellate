// S88_ENGINE_DIR=build/mine node tests/riveter.test.mjs
// Listen at the track stem. The stimulus passes through the same clip reader in every run.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), base = resolve(process.env.S88_ENGINE_DIR || 'ui', 's88engine');
globalThis.window = globalThis;
for (const f of ['model', 'os/core/micro', 'os/core/micro-frame', 'os/core/spl', 'os/core/spl-bands', 'os/core/spl-effect', 'os/core/micro-ported', 'kit/fx-riveter'])
  (0, eval)(readFileSync('ui/' + f + '.js', 'utf8'));
const sheet = S88Effect.sheet(S88Micro.NATIVE_FACES.RIVETER), type = 'RIVETER';
const T = S88.INSERT_TYPES.find(t => t.name === type), start = T.params.map(q => q.def);
assert.equal(start.length, 108);
assert.deepEqual(sheet.params.map(q => q.def), start);
assert(sheet.params.every(q => q.movable));
assert.equal(new Set(sheet.presets.map(p => JSON.stringify(p.values))).size, 14);
const tap = i => 12 + 6 * i;
const one = Object.assign(start.slice(), { 0: 0, 2: 0, 6: 0, 8: 0, 10: 0, 12: 25, 13: 100, 14: 50, 19: 0, 25: 0 });
const set = changes => Object.assign(one.slice(), changes);
const peak = a => a.reduce((v, x) => Math.max(v, Math.abs(x)), 0);
const wave = (n, f) => Float32Array.from({ length: n }, (_, j) => f(j));

const { ruler, change } = S88Riveter;
const present = p => p.filter((n, k) => k >= 12 && k % 6 === 1 && n > 0).length;
const song = { swing: 62, swingDiv: 8, tracks: [{ shuffle: 21 }] };
let points = 0;
for (const { name, values } of sheet.presets) {
  const p = Object.assign(start.slice(), values);
  assert(present(p) > 0, name);
  const less = change(p, false), more = change(p, true);
  assert.equal(present(less), Math.ceil(present(p) / 2));
  assert.equal(present(more), 2 * present(p));
  for (let i = 0; i < 16; ++i) {
    const k = tap(i);
    if (p[k + 1]) assert.deepEqual(more.slice(k, k + 6), p.slice(k, k + 6));
  }
}
for (const grid of [0, 33, 67, 100]) for (const order of [0, 100]) for (const length of [0, 17, 33, 50, 67, 83, 100]) {
  const g = ruler(set({ 0: length, 1: grid, 2: 100, 3: order }), song, 0);
  for (let v = 0; v <= 100; ++v) {
    const x = g.at(v);
    assert(x >= 0 && x <= 1 && Math.abs(x - g.at(g.time(x))) < .00001, [grid, order, length, v, x].join());
    ++points;
  }
}
assert.equal(ruler(set({ 0: 100 }), { bpm: 60 }).heard, 16);
assert.equal(ruler(set({ 0: 100 }), { bpm: 20 }).heard, 4);
assert.equal(ruler(set({ 0: 50, 2: 100 }), { swing: 60 }).at(6.25), 1.2 / 16);
assert.equal(ruler(set({ 3: 100 })).at(25), 13 / 16);
console.log('108 settings, 14 patterns,', points, 'places drawn and read back');
if (process.argv.includes('--settings')) process.exit(0);

async function open(rate) {
  const m = await require(base + '.js')({ wasmBinary: readFileSync(base + '.wasm'), print() {}, printErr() {} });
  m._s88_init(rate, 512);
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  function call(name, ...args) {
    const a = str(name), b = str(JSON.stringify(args));
    try { return JSON.parse(m.UTF8ToString(m._s88_call(a, b))); }
    finally { m._free(a); m._free(b); }
  }
  const at = m._s88_stems(1) >> 2, stride = m._s88_stem_layout(3);
  function audio(x) {
    const pair = wave(2 * x.length, j => x[j >> 1]);
    const media = call('audioPut', 0, { name: 'Test', rate }, Buffer.from(pair.buffer).toString('base64'));
    assert(media > 0);
    return { media, n: x.length };
  }
  function run({ media, n }, p, { block = [128], slot, song, each } = {}) {
    const track = { mode: 4, level: 100, pan: 0, patterns: [{ len: 16, notes: [] }],
      inserts: p ? [{ type, p, on: 1, mix: 100, ...slot }] : [], clips: [{ media, at: 0, lock: 0 }] };
    call('stop'); call('allOff'); m._s88_process(128);
    assert.equal(call('setSong', JSON.stringify({ v: 4, bpm: 120, tracks: [track], mix: { limiter: 0, consoleOn: 0, gain: 0 },
      scenes: [{ id: 'a', pats: [0] }], sections: [{ scene: 'a', bars: 32 }], ...song })), true);
    call('transport', { mode: 'SONG' }); call('locate', { bar: 0 });
    for (let i = 0; i < 48; ++i) m._s88_process(128);
    call('play');
    const out = [new Float32Array(n), new Float32Array(n)];
    for (let i = 0, k = 0; i < n; ++k) {
      each?.(i, call);
      const size = Math.min(block[k % block.length], n - i);
      m._s88_process(size);
      out.forEach((y, ch) => y.set(m.HEAPF32.subarray(at + ch * stride, at + ch * stride + size), i));
      i += size;
    }
    return out;
  }
  return { run, audio, m, call };
}

for (const rate of [44100, 48000, 96000]) {
  const { run, audio, m, call } = await open(rate);
  const unit = call('net.units').find(u => u.name === 'fx:RIVETER');
  assert.deepEqual(unit.in.slice(4).map(q => q.def), start);
  const hit = 8192, impulse = audio(wave(rate, j => j === hit ? .2 : 0));
  const dry = run(impulse);
  assert(peak(dry[0]) > .1);
  assert.deepEqual(run(impulse, start, { slot: { on: 0 } }), dry);
  assert.deepEqual(run(impulse, start, { slot: { mix: 0 } }), dry);
  const all = one.slice();
  for (let i = 0; i < 16; ++i) all.splice(tap(i), 6, (i + 1) * 6.25, 100, i % 2 ? 100 : 0, 100, 50, 0);
  const got = run(impulse, all);
  for (const [c, y] of got.entries()) {
    const marks = Array.from(y, (v, i) => Math.abs(v) > .05 ? i : -1).filter(i => i >= 0);
    assert.deepEqual(marks, Array.from({ length: 8 }, (_, i) => hit + Math.round((i * 2 + c + 1) * rate / 32)));
  }
  const complex = set({ 6: 80, 9: 70, 16: 100, 19: 65, 23: 100, 25: 40, 28: 0 });
  const tail = run(impulse, complex);
  assert(peak(tail[0]) > .001);
  assert.deepEqual(run(impulse, complex, { block: [1, 11, 127, 256, 37, 511] }), tail);
  console.log(rate, 'Hz, 16 exact taps, bypass and uneven blocks identical');
  const sine = audio(wave(rate, j => .2 * Math.sin(2 * Math.PI * 220 * j / rate)));
  for (const [pitch, hz] of [[0, 110], [100, 440]]) {
    const [y] = run(sine, set({ 16: pitch }));
    let a = 0, b = 0, energy = 0;
    for (let j = rate / 2; j < rate; ++j) {
      const phase = j * 2 * Math.PI * hz / rate;
      a += y[j] * Math.cos(phase); b += y[j] * Math.sin(phase); energy += y[j] ** 2;
    }
    const purity = 4 * (a*a + b*b) / (rate * energy);
    console.log(hz, 'Hz fraction of power', purity);
    assert(energy > 1 && purity > .98);
  }
  if (rate !== 48000) continue;
  const index = a => a.findIndex(x => Math.abs(x) > .05) - hit;
  for (const [settings, delay] of [[{ 1: 33, 12: 33 }, 8000], [{ 1: 67, 12: 19 }, 4500], [{ 1: 100, 12: 17 }, 4080], [{ 0: 50, 2: 100, 12: 6 }, 7200]])
    assert.equal(index(run(impulse, set(settings), { song: { swing: 60 } })[0]), delay);
  const [steady] = run(sine, one);
  for (const [what, path, value] of [['drag', ['tracks', 0, 'inserts', 0, 'p', 12], 38], ['tempo', ['bpm'], 96]]) {
    const [y] = run(sine, one, { each(i, send) { if (i === 24576) send('setValues', [[path, value]]); } });
    const jump = peak(y.slice(24000, 36000).map((x, j) => x - y[23999 + j]));
    const changed = peak(y.slice(36000).map((x, j) => x - steady[36000 + j]));
    console.log(what, { jump, changed });
    assert(changed > .1 && jump < .009);
  }
  const loud = audio(wave(rate, j => j < rate / 2 ? 1 : 0));
  const [loop] = run(loud, set({ 1: 100, 12: 1, 6: 100, 7: 100 }));
  assert(peak(loop) <= 2.001 && peak(loop.slice(24100, 24500)) > .5 && peak(loop.slice(-1000)) < .05);
  console.log('maximum feedback', peak(loop), 'end', peak(loop.slice(-1000)));
  assert(m._s88_tap_watch(0, 0, 0, 1) >= 0);
  let lamps;
  run(impulse, all, { each(i) { if (i === 10240) lamps = JSON.parse(m.UTF8ToString(m._s88_status(0))).mix.insertNow[0].slice(111); } });
  assert(lamps.length === 16 && lamps[0] > 10 && peak(lamps.slice(1)) === 0);
}
