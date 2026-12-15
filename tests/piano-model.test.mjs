// PIANO, the modelled grand (src/stellate88/Piano.cpp, docs/PIANO.md), through the shipped wasm engine: the factory
// MODEL GRAND on every key at every velocity, its tail, its determinism, its brightness and level against the
// TARGETS, its inharmonicity, its double decay, its knock and attack, the pedal, the dampers, the pitch wheel, other
// rates, and what sixteen voices cost (and the worst case: sixteen bass notes, fortissimo, the pedal down).
//   node tests/piano-model.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { analyse } from '../tools/piano_measure.mjs';

const engine = createRequire(import.meta.url)('../ui/s88engine.js');
const read = file => readFileSync(new URL('../ui/' + file, import.meta.url));
const wasmBinary = read('s88engine.wasm'), block = 128, rate = 48000;
const patches = JSON.parse(read('presets/patches.json'));
const GRAND = patches.find(p => p.name === 'MODEL GRAND').patch;
assert(GRAND, 'MODEL GRAND is a factory patch');
assert.deepEqual(GRAND.ops.filter(o => o.type !== 'OFF').map(o => o.type), ['PIANO'], 'MODEL GRAND is the PIANO kind alone');
assert(GRAND.ops.every(o => !o.sample), 'MODEL GRAND plays no samples');

const m = await engine({ wasmBinary });
m._s88_init(rate, block);
const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); m._s88_call(a, b); m._free(a); m._free(b); };
const song = (patch = GRAND, tracks = 1) => call('setSong', JSON.stringify({ tracks: Array.from({ length: tracks }, () => ({ patch, midiCh: 1, sends: [0, 0, 0] })) }));
// n blocks, mono; into `out` from `at` when given
function run(blocks, out = null, at = 0) {
  let peak = 0, sum = 0, finite = true;
  for (let i = 0; i < blocks; ++i) {
    m._s88_process(block);
    const l = m._s88_out_left() >> 2, r = m._s88_out_right() >> 2;
    for (let j = 0; j < block; ++j) {
      const x = 0.5 * (m.HEAPF32[l + j] + m.HEAPF32[r + j]);
      if (!Number.isFinite(x)) finite = false;
      peak = Math.max(peak, Math.abs(x)); sum += x * x;
      if (out) out[at + i * block + j] = x;
    }
  }
  return { peak, rms: Math.sqrt(sum / (blocks * block)), finite };
}
const ms = t => Math.ceil(t * rate / 1000 / block);
// every note let go and run until 40 blocks of zeros: a new song keeps the last one's ringing strings
function quiet() {
  for (let k = 0; k < 128; ++k) for (let t = 0; t < 2; ++t) call('noteOff', t, k);
  m._s88_midi(0, 176, 64, 0);
  let zero = 0, blocks = 0;
  while (zero < 40) { zero = run(1).peak === 0 ? zero + 1 : 0; assert(++blocks < ms(60000), 'falls silent'); }
}
const db = x => 20 * Math.log10(x);

// ---- every key, every velocity: it sounds, finite and unclipped -------------------------------------------------
const VELS = [1, 16, 32, 48, 64, 80, 96, 112, 127];
let quietest = Infinity, loudest = 0;
for (let key = 21; key <= 108; ++key) for (const vel of VELS) {
  song(); run(2);
  call('noteOn', 0, key, vel);
  const r = run(ms(120));
  assert(r.finite, `finite at ${key} v${vel}`);
  assert(r.rms > 1e-5, `sounds at ${key} v${vel} (${db(r.rms).toFixed(1)} dB)`);
  assert(r.peak < 1, `under full scale at ${key} v${vel} (peak ${db(r.peak).toFixed(1)} dBFS)`);
  quietest = Math.min(quietest, r.rms); loudest = Math.max(loudest, r.peak);
}
console.log(`every key 21..108 at ${VELS.length} velocities sounds: quietest ${db(quietest).toFixed(1)} dB rms, loudest peak ${db(loudest).toFixed(1)} dBFS`);

// ---- the tail ends in silence, exactly, and the dampers hold the keys under them ---------------------------------
// key up after 200 ms against the same key held: 0.5 to 0.8 s after, the damped keys (up to 89) are well under the
// held note, the bass's slow dampers too; the top undamped ones (90 up) the same as held. All end in zeros
function tail(key, release) {
  song(); run(2);
  call('noteOn', 0, key, 96);
  run(ms(200));
  if (release) call('noteOff', 0, key);
  run(ms(500));
  const late = run(ms(300));
  if (!release) call('noteOff', 0, key);
  let blocks = 0, zero = 0;
  while (zero < 40 && blocks < ms(60000)) { const r = run(1); assert(r.finite); zero = r.peak === 0 ? zero + 1 : 0; ++blocks; }
  return { late: late.rms, silentAt: 1 + (blocks - zero) * block / rate, silent: zero >= 40 };
}
for (const key of [21, 30, 40, 50, 60, 70, 80, 89, 90, 96, 102, 108]) {
  const up = tail(key, true), held = tail(key, false), fall = db(up.late / held.late);
  console.log(`key ${key}: 0.5 to 0.8 s after key up ${fall.toFixed(1)} dB re held, silent ${up.silentAt.toFixed(2)} s after the blow`);
  assert(up.silent && held.silent, `silent after the tail at ${key}`);
  if (key <= 89) { assert(fall < -10, `damped at ${key}`); assert(up.silentAt < 7, `damped to silence at ${key}`); }
  else assert(Math.abs(fall) < 1, `undamped at ${key}`);
}

// ---- the same note twice is the same note ----------------------------------------------------------------------
function render(key, vel, seconds, patch = GRAND, pedal = false) {
  quiet(); song(patch); run(2);
  if (pedal) m._s88_midi(0, 176, 64, 127);
  const n = ms(seconds * 1000), out = new Float64Array(n * block);
  call('noteOn', 0, key, vel);
  run(n, out);
  return out;
}
for (const [key, vel] of [[30, 40], [60, 96], [100, 127]]) assert.deepEqual(render(key, vel, 0.5), render(key, vel, 0.5), `deterministic at ${key}`);
console.log('deterministic');

// ---- the level from velocity 32 to 127: 16 to 25 dB as the recordings' v2 to v4 (TARGETS: 4 dB either way) ---------
for (const key of [21, 24, 36, 48, 58, 70, 84, 93, 105]) {
  const peak = vel => { const x = render(key, vel, 0.6); return db(x.reduce((a, v) => Math.max(a, Math.abs(v)), 0)); };
  const span = peak(127) - peak(32);
  assert(span > 12 && span < 29, `level span at ${key}: ${span.toFixed(1)} dB`);
}
console.log('level span from velocity 32 to 127 within 12 to 29 dB at 21 to 105');

// ---- louder is brighter, by the TARGETS' amount; B within the table's tolerance ---------------------------------
// TARGETS (docs/PIANO.md 5): the centroid rises x2.1 to x2.5 from C1 to A#4, x1.8 at C6, x1.35 at A6, A7 (25%),
// the recordings' v2 to v4, here velocity 32 to 127. B: C1 1.8e-4 (factor 1.5), C2 1.4e-4 (1.5), C3 1.9e-4 (30%),
// A#3 2.4e-4 (30%), A#4 6.9e-4 (30%), C6 2.6e-3 (30%), A6 6e-3 to 1.1e-2 (factor 2), A7 2e-2 (factor 2)
const TARGET = [[24, 1.8e-4, 1.5, 2.1, 2.5], [36, 1.4e-4, 1.5, 2.1, 2.5], [48, 1.9e-4, 1.3, 2.1, 2.5], [58, 2.4e-4, 1.3, 2.1, 2.5],
  [70, 6.9e-4, 1.3, 2.1, 2.5], [84, 2.6e-3, 1.3, 1.8, 1.8], [93, 8e-3, 2, 1.35, 1.35], [105, 2e-2, 2, 1.35, 1.35]];
const misses = [];
for (const [key, B, tol, lo, hi] of TARGET) {
  const soft = analyse(render(key, 32, 2), rate, { key }), loud = analyse(render(key, 127, 2), rate, { key });
  const rise = loud.centroidHz / soft.centroidHz;
  console.log(`key ${key}: B ${loud.B.toExponential(2)} (target ${B.toExponential(1)}), centroid ${soft.centroidHz.toFixed(0)} -> ${loud.centroidHz.toFixed(0)} Hz, x${rise.toFixed(2)} (target x${lo}${hi > lo ? ' to x' + hi : ''}), peak ${soft.peakDbfs.toFixed(1)} -> ${loud.peakDbfs.toFixed(1)} dBFS`);
  assert(loud.B > B / tol && loud.B < B * tol, `B at ${key}`);
  assert(loud.centroidHz > soft.centroidHz * 1.2, `louder is brighter at ${key}`);
  if (rise < lo * 0.75 || rise > hi * 1.25) misses.push(`${key} x${rise.toFixed(2)}`);
}
assert.deepEqual(misses, [], 'centroid rise within 25% of the TARGETS');

// ---- the double decay: a fast first stage, then the slow aftersound, where the unisons have three strings ----------
// partial 1's early (0 to 0.3 s) and mid (0.3 to 1 s) decay in dB/s, as the recordings show them (TARGETS: C6
// -54 then -14, A6 -118 then -39, A7 -127 then -29)
// (30% on the first, 40% on the second, as the TARGETS); and the knock (4 dB) and the attack (50%) as measured
for (const [key, e, mid, knock] of [[84, -54, -14, -6], [93, -118, -39, -9], [105, -127, -29, 0]]) {
  const r = analyse(render(key, 127, 3), rate, { key }), p1 = r.partials.find(q => q.n === 1);
  console.log(`key ${key}: partial 1 ${p1.early.toFixed(1)} dB/s early, ${p1.mid.toFixed(1)} dB/s after; knock ${r.knock.knockDb} dB, attack ${r.attackMs.toFixed(1)} ms`);
  assert(p1.early < p1.mid - 15, `double decay at ${key}`);
  assert(p1.early < e * 0.7 && p1.early > e * 1.3, `early decay at ${key} within 30% of ${e} dB/s`);
  assert(p1.mid < mid * 0.6 && p1.mid > mid * 1.4, `second stage at ${key} within 40% of ${mid} dB/s`);
  assert(Math.abs(r.knock.knockDb - knock) <= 4, `knock at ${key} within 4 dB of ${knock}`);
  assert(r.attackMs > 1.75 && r.attackMs < 16.5, `attack at ${key}`);
}
for (const key of [36, 48, 58, 70]) {
  const r = analyse(render(key, 127, 1), rate, { key });
  console.log(`key ${key}: knock ${r.knock.knockDb} dB`);
  assert(r.knock.knockDb > -22 && r.knock.knockDb < -7, `knock at ${key} within the bass and middle's -11 to -18 dB, 4 dB either way`);
}

// ---- the pedal: a held key with the pedal down sounds the other strings -------------------------------------------
const power = a => a.reduce((s, x) => s + x * x, 0);
const up = render(48, 96, 1.5), down = render(48, 96, 1.5, GRAND, true);
const dry = render(48, 96, 1.5, { ...GRAND, sympathy: 0 }), dryDown = render(48, 96, 1.5, { ...GRAND, sympathy: 0 }, true);
assert.deepEqual(dry, dryDown, 'with no strings to ring, the pedal does not change a held note');
const opened = 10 * Math.log10(power(down.map((x, i) => x - up[i])) / power(up));
console.log(`pedal down: the other strings ${opened.toFixed(1)} dB re the held note`);
assert(opened > -40 && opened < -3, 'the pedal opens the other strings');
// and the pedal holds a key let go: key up under the pedal rings on
song(); run(2); m._s88_midi(0, 176, 64, 127); m._s88_midi(0, 144, 60, 96);
const before = run(ms(200)); m._s88_midi(0, 128, 60, 0);
const pedalled = run(ms(300));
assert(db(pedalled.rms / before.rms) > -12, 'the pedal holds a key let go');

// ---- the pitch wheel bends the strings (all their partials), and back -------------------------------------------
{
  quiet(); song(); run(2);
  call('noteOn', 0, 60, 96);
  const n = ms(400), a = new Float64Array(n * block), b = new Float64Array(n * block), c = new Float64Array(n * block);
  run(n, a);
  m._s88_midi(0, 0xE0, 0, 127);                         // (full up)
  const bent = run(n, b);
  m._s88_midi(0, 0xE0, 0, 64);                          // (centre)
  run(n, c);
  const f1 = x => analyse(x, rate, { key: 60 }).partials.find(q => q.n === 1)?.hz;
  const up = 1200 * Math.log2(f1(b) / f1(a)), back = 1200 * Math.log2(f1(c) / f1(a));
  console.log(`pitch wheel: partial 1 ${up.toFixed(0)} cents up, ${back.toFixed(1)} back`);
  assert(bent.finite && up > 100 && Math.abs(back) < 3, 'the wheel bends the strings and brings them back');
}

// ---- other rates: 44.1 and 96 kHz, every sixth key at the extremes of velocity: finite, sounding, unclipped ----------
for (const sr of [44100, 96000]) {
  m._s88_init(sr, block); song(); run(2);
  for (let key = 21; key <= 108; key += 6) for (const vel of [1, 127]) {
    call('noteOn', 0, key, vel);
    const r = run(Math.ceil(0.15 * sr / block));
    call('noteOff', 0, key);
    assert(r.finite && r.rms > 1e-6 && r.peak < 1, `${sr} Hz: key ${key} v${vel}`);
  }
  console.log(`${sr} Hz: every sixth key sounds, finite, unclipped`);
}
m._s88_init(rate, block);

// ---- sixteen voices: the pool and the time --------------------------------------------------------------------
// the kind costs 6 slots a voice (Kinds.cpp); sixteen notes across two tracks, each held 2 s
song(GRAND, 2); run(2);
const chord = [36, 43, 48, 52, 55, 60, 64, 67, 72, 76, 79, 84, 88, 91, 96, 100];
chord.forEach((k, i) => call('noteOn', i % 2, k, 90));
const t0 = performance.now(), r16 = run(ms(2000)), took = performance.now() - t0;
assert(r16.finite && r16.peak > 0);
console.log(`16 voices: ${(took / 2).toFixed(0)} ms a second of audio (${(took / 20).toFixed(1)}% of one core), the whole engine, wasm`);
assert(took / 2 < 500, 'sixteen voices run in under half real time');
// the worst case: sixteen bass notes (21 to 36) fortissimo with the pedal down, on two tracks (every string open,
// the most partials a note has, the board's other strings at three partials)
quiet(); song(GRAND, 2); run(2);
m._s88_midi(0, 176, 64, 127);
for (let i = 0; i < 16; ++i) call('noteOn', i % 2, 21 + i, 127);
const t1 = performance.now(), worst = run(ms(2000)), took1 = performance.now() - t1;
assert(worst.finite && worst.peak > 0);
console.log(`16 bass voices, fortissimo, the pedal down: ${(took1 / 2).toFixed(0)} ms a second of audio (${(took1 / 20).toFixed(1)}% of one core)`);
assert(took1 / 2 < 500, 'the worst case runs in under half real time');
console.log('piano-model: ok');
