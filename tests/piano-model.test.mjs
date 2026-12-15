// PIANO, the modelled grand (src/stellate88/Piano.cpp, docs/PIANO.md), through the shipped wasm engine: the factory
// MODEL GRAND on every key at every velocity, its tail, its determinism, its brightness, level, inharmonicity, long
// ring, knock and attack against the recorded concert grand it was fitted to (docs/PIANO.md 9), the pedal, the dampers, the pitch wheel, other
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
// held note, the bass's slow dampers too; the top undamped ones (90 up) the same as held. All end in zeros. (Quiet
// first: the top's faint second stage, near -90 dB, outlives the notes struck above and would be counted here)
function tail(key, release) {
  quiet(); song(); run(2);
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

// ---- against the recorded concert grand (docs/PIANO.md 9; the numbers its survey reads, docs/piano-survey.json) ----
// pp, mf and ff are velocities 33, 80 and 112, as tools/piano_fit.mjs fitted them: with the operator's VEL at 50, the
// hammer as fitted (TRUE). MODEL GRAND itself plays with VEL 0, an even touch (docs/PIANO.md 9.9), checked below
const TRUE = { ...GRAND, ops: GRAND.ops.map(o => (o.type === 'PIANO' ? { ...o, vel: 50 } : o)) };
// the level from pp to ff (peak): the recording's span, 6 dB either way (the model's misses, A4's 33 dB and A7's 15,
// are in docs/PIANO.md 9)
const SPAN = [[24, null], [33, 27.4], [36, 21.0], [45, 23.3], [48, 25.7], [57, 20.4], [60, 28.0], [72, 26.0], [81, 22.5], [84, 26.3], [93, 25.0], [108, 24.2]];
for (const [key, want] of SPAN) {
  const peak = vel => { const x = render(key, vel, 0.6, TRUE); return db(x.reduce((a, v) => Math.max(a, Math.abs(v)), 0)); };
  const span = peak(112) - peak(33);
  console.log(`key ${key}: pp to ff ${span.toFixed(1)} dB${want ? ` (recording ${want})` : ''}`);
  assert(want ? Math.abs(span - want) <= 6 : span > 14 && span < 35, `level span at ${key}: ${span.toFixed(1)} dB`);
}
// the touch MODEL GRAND plays with (VEL 0): velocity 33 to 112 spans 10 to 20 dB, not the recording's 25; velocity 1
// is within 3 dB of the fitted pp (33) and 127 at least as loud as the fitted ff (112) less 2 dB: the whole range there
for (const key of [36, 60, 84]) {
  const peak = (vel, patch) => { const x = render(key, vel, 0.6, patch); return db(x.reduce((a, v) => Math.max(a, Math.abs(v)), 0)); };
  const span = peak(112, GRAND) - peak(33, GRAND), lo = peak(1, GRAND) - peak(33, TRUE), hi = peak(127, GRAND) - peak(112, TRUE);
  console.log(`key ${key}: the touch: 33 to 112 ${span.toFixed(1)} dB; velocity 1 ${lo.toFixed(1)} dB re the fitted pp, 127 ${hi.toFixed(1)} dB re the fitted ff`);
  assert(span > 10 && span < 20 && Math.abs(lo) < 3 && hi > -2, `the touch at ${key}`);
}

// ---- louder is brighter, by the recording's amount; B within 30% of the recording's -------------------------------
// B measured on the ff takes; the centroid's rise from mf to ff (the pp takes' top is the room's noise), 25%
const TARGET = [[24, 2.48e-4, null], [36, 1.34e-4, 1.29], [48, 1.16e-4, 1.27], [57, 2.27e-4, 1.29], [60, 3.14e-4, 1.59],
  [69, 7.39e-4, 1.33], [72, 1.10e-3, 1.47], [81, 1.89e-3, null]]; // (null: the rise the model misses, x1.39 against x1.86 at C1 and x1.45 against x1.15 at A5)
const misses = [];
for (const [key, B, rise0] of TARGET) {
  const mf = analyse(render(key, 80, 2, TRUE), rate, { key }), ff = analyse(render(key, 112, 2, TRUE), rate, { key });
  const rise = ff.centroidHz / mf.centroidHz;
  console.log(`key ${key}: B ${ff.B.toExponential(2)} (recording ${B.toExponential(2)}), centroid ${mf.centroidHz.toFixed(0)} -> ${ff.centroidHz.toFixed(0)} Hz, x${rise.toFixed(2)} (recording ${rise0 ? "x" + rise0 : "missed: docs/PIANO.md 9"}), peak ${mf.peakDbfs.toFixed(1)} -> ${ff.peakDbfs.toFixed(1)} dBFS`);
  assert(ff.B > B / 1.3 && ff.B < B * 1.3, `B at ${key}`);
  assert(ff.centroidHz > mf.centroidHz * 1.05, `louder is brighter at ${key}`);
  if (rise0 && (rise < rise0 / 1.25 || rise > rise0 * 1.25)) misses.push(`${key} x${rise.toFixed(2)}`);
}
assert.deepEqual(misses, [], 'centroid rise within 25% of the recording');

// ---- the long ring: partial 1's slope at ff over 1 to 3 s and 3 to 10 s, as the recording's (40% or 1 dB/s) -------
// (the keys the fit reaches; docs/PIANO.md 9 has every key), and the knock (5 dB) and the attack (a factor of 2) at ff
for (const [key, s13, s310, knock, attack] of [[36, -3.04, -2.17, null, null], [57, -3.46, -2.19, null, null], [84, -7.03, -6.55, -6.4, 8.8], [93, -14.19, null, -3.3, null]]) {
  const r = analyse(render(key, 112, 10.5, TRUE), rate, { key, long: true }), ring = r.partials.find(q => q.n === 1).ring;
  console.log(`key ${key}: partial 1 ${ring[2]?.slope} dB/s over 1 to 3 s, ${ring[3]?.slope} over 3 to 10 s; knock ${r.knock.knockDb} dB, attack ${r.attackMs.toFixed(1)} ms`);
  for (const [got, want] of [[ring[2]?.slope, s13], [ring[3]?.slope, s310]]) if (want != null) assert(Math.abs(got - want) <= Math.max(1, 0.4 * Math.abs(want)), `ring at ${key}: ${got} against ${want} dB/s`);
  if (knock != null) assert(Math.abs(r.knock.knockDb - knock) <= 5, `knock at ${key} within 5 dB of ${knock}`);
  if (attack != null) assert(r.attackMs > attack / 2 && r.attackMs < attack * 2, `attack at ${key}`);
}
for (const key of [48, 54, 60, 63, 72]) {
  const r = analyse(render(key, 112, 1, TRUE), rate, { key });
  console.log(`key ${key}: knock ${r.knock.knockDb} dB`);
  assert(r.knock.knockDb > -16 && r.knock.knockDb < -5, `knock at ${key} within the recording's -8 to -12 dB at ff, 4 dB either way`);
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

// ---- around the note (docs/PIANO.md 9.9): the other strings, the release, the image ---------------------------------
// stereo, both channels, into L and R from `at`
function runLR(blocks, L, R, at = 0) {
  for (let i = 0; i < blocks; ++i) {
    m._s88_process(block);
    const l = m._s88_out_left() >> 2, r = m._s88_out_right() >> 2;
    for (let j = 0; j < block; ++j) { L[at + i * block + j] = m.HEAPF32[l + j]; R[at + i * block + j] = m.HEAPF32[r + j]; }
  }
}
// a staccato note (key up after `hold` s) with the pedal down or up, `seconds` long, stereo
function staccato(key, vel, hold, seconds, pedal, patch = GRAND) {
  quiet(); song(patch); run(2);
  if (pedal) m._s88_midi(0, 176, 64, 127);
  const n = ms(seconds * 1000), L = new Float64Array(n * block), R = new Float64Array(n * block), up = ms(hold * 1000);
  call('noteOn', 0, key, vel);
  runLR(up, L, R);
  call('noteOff', 0, key);
  runLR(n - up, L, R, up * block);
  return { L, R, mono: L.map((x, i) => 0.5 * (x + R[i])) };
}
// the level (dB) at hz +- width in a 1 s Hann window from `from` s: the strongest DFT bin, read every 0.25 Hz
function levelAt(x, from, hz, width = 1.5) {
  const a = Math.round(from * rate), n = rate;
  let best = 0;
  for (let f = hz - width; f <= hz + width; f += 0.25) {
    let re = 0, im = 0;
    for (let i = 0; i < n; ++i) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / n), p = 2 * Math.PI * f * i / rate; re += x[a + i] * w * Math.cos(p); im -= x[a + i] * w * Math.sin(p); }
    best = Math.max(best, Math.hypot(re, im));
  }
  return db(best * 4 / n + 1e-12);
}
{
  // a staccato C3 with the pedal down: the open D3 (no partial of C3's near it) rings at its own fundamental; with
  // the pedal up its damper holds it. The D3's pitch: its equal-tempered 146.8 Hz, stretched a few cents flat
  const d3 = 146.83 * 2 ** (-3 / 1200);
  const down = staccato(48, 96, 0.12, 2.2, true), up = staccato(48, 96, 0.12, 2.2, false);
  const lDown = levelAt(down.mono, 1, d3), lUp = levelAt(up.mono, 1, d3), whole = levelAt(down.mono, 1, 130.8 * 2 ** (-3 / 1200));
  console.log(`pedal resonance: a staccato C3, D3's fundamental 1 to 2 s after: ${lDown.toFixed(1)} dB with the pedal down, ${lUp.toFixed(1)} up (C3's own ${whole.toFixed(1)})`);
  assert(lDown - lUp > 15, 'the pedal lets a silent key ring in sympathy');
  assert(lDown < whole - 10, 'a sympathetic string under the note that drives it');
  // with the pedal up the top strings (90 up, no dampers) still ring: C5's fourth partial on C7's fundamental
  const c7 = analyse(render(96, 80, 1), rate, { key: 96 }).partials.find(q => q.n === 1).hz; // (C7 as the model tunes it)
  const on = staccato(72, 96, 0.12, 2.2, false), off = staccato(72, 96, 0.12, 2.2, false, { ...GRAND, sympathy: 0 });
  const lOn = levelAt(on.mono, 1, c7, 2), lOff = levelAt(off.mono, 1, c7, 2);
  console.log(`undamped top strings: a staccato C5, at C7's fundamental 1 to 2 s after: ${lOn.toFixed(1)} dB, ${lOff.toFixed(1)} with no other strings`);
  assert(lOn - lOff > 10, 'the undamped top strings ring with the pedal up');
}
{
  // the release: key up after 1 s at velocity 80; the time to fall 20 and 40 dB (10 ms RMS of both channels): the
  // dampers stop the bass slower than the treble, every one within 2 s
  const fall = [];
  for (const key of [24, 48, 72, 89]) {
    const r = staccato(key, 80, 1, 3.2, false), w = 480, env = [];
    const at = ms(1000) * block;
    for (let s = at - 5 * w; s + w <= r.mono.length; s += w) { let e = 0; for (let i = s; i < s + w; ++i) e += r.mono[i] * r.mono[i]; env.push(10 * Math.log10(e / w + 1e-30)); }
    const ref = env[2], t = dbs => { const i = env.findIndex((e, j) => j >= 5 && e < ref - dbs); return i < 0 ? Infinity : (i - 5) * 0.01; };
    fall.push([key, t(20), t(40)]);
  }
  console.log('release: ' + fall.map(([k, a, b]) => `${k} -20 dB in ${a.toFixed(2)} s, -40 in ${b.toFixed(2)}`).join('; '));
  for (let i = 0; i < fall.length; ++i) assert(fall[i][2] > 0.2 && fall[i][2] < 2, `damped in 0.2 to 2 s at ${fall[i][0]}`);
  assert(fall[0][2] > 1.5 * fall[3][2], 'the bass dampers stop the strings slower than the treble ones');
}
{
  // the image from the bench: bass left, treble right; the channels a little apart (their correlation over a held C4)
  const lr = (key) => { const r = staccato(key, 80, 2, 2, false); let l = 0, rr = 0, x = 0; for (let i = 0; i < r.L.length; ++i) { l += r.L[i] ** 2; rr += r.R[i] ** 2; x += r.L[i] * r.R[i]; } return { ild: 10 * Math.log10(l / rr), corr: x / Math.sqrt(l * rr) }; };
  const bass = lr(36), mid = lr(60), top = lr(96);
  console.log(`stereo: C2 ${bass.ild.toFixed(1)} dB left over right, C7 ${top.ild.toFixed(1)}; correlation C2 ${bass.corr.toFixed(3)}, C4 ${mid.corr.toFixed(3)}, C7 ${top.corr.toFixed(3)}`);
  assert(bass.ild > 1 && top.ild < -3, 'bass left, treble right');
  assert(mid.corr > 0.5 && mid.corr < 0.995 && bass.corr < 0.95, 'the channels decorrelate a little');
}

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
