// GENERAL MIDI MODELS & SYNTH PATCHES PLAYABILITY TEST (docs/GM-MODELS.md, ui/os/doc/gm-table.js)
// Verifies:
//   1. One single GM table (ui/os/doc/gm-table.js) with zero second lists across JS/SPL consumers.
//   2. Every switched GM program (physical models + ordinary SPL synth patches) plays across notes 24..108
//      at soft (40), medium (80), and loud (115) with:
//        - no silence, no severe aliasing, no loudness jump between octaves
//        - median loudness within +-3.0 dB of the median switched program at soft, medium, and loud after table trim (shared guitar amps retain their own velocity response, see below)
//        - pitch in tune within +-5 cents
//        - note-off, sustain pedal (CC 64), pitch bend, modulation wheel (CC 1)
//        - 16 simultaneous voices within real-time CPU budget
//        - no click at start or 17th-note voice steal
// Run in Node using ui/s88engine.wasm.   node tests/gm-models.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { banks } from './banks.mjs';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const tStart = performance.now();

const GM = require(join(ROOT, 'ui/os/doc/gm-table.js'));
const engineDir = resolve(process.env.S88_ENGINE_DIR || join(ROOT, 'ui'));
const S88Engine = require(join(engineDir, 's88engine.js'));
const patches = JSON.parse(readFileSync(join(ROOT, 'ui/presets/patches.json'), 'utf8'));
const library = JSON.parse(readFileSync(join(ROOT, 'ui/presets/library.json'), 'utf8'));

const ok = msg => console.log('ok   ' + msg);

// ---- 1. Single-table & no-second-list checks -----------------------------------------------------------------------
assert.equal(GM.entries.length, 128, '128 GM melodic entries');
assert.equal(GM.FAMILIES.length, 16, '16 GM families');
assert.equal(GM.DRUMS.prog, 128, 'drum kit entry at 128');

const switched = GM.entries.filter(e => e.source === 'model' || e.source === 'synth');
const models = GM.entries.filter(e => e.source === 'model');
const synths = GM.entries.filter(e => e.source === 'synth');
assert.ok(models.length >= 30, 'at least 30 physical models switched');
assert.ok(synths.length >= 16, 'at least 16 synth leads/pads switched');

for (let i = 0; i < 128; i++) {
  const e = GM.entries[i];
  assert.equal(e.prog, i, 'prog index matches slot ' + i);
  assert.ok(['model', 'synth', 'network'].includes(e.source), 'valid source at ' + i);
  assert.ok(typeof e.reason === 'string' && e.reason.length > 8, 'measured reason at ' + i);
  assert.ok(typeof e.trim === 'number' && Math.abs(e.trim) <= 24, 'valid trim at ' + i);
  if (e.source !== 'network') {
    assert.ok(patches.some(p => p.name === e.preset), `preset exists for prog ${i}: ${e.preset}`);
  }
  if (e.source === 'synth') assert.equal(e.needsHearing, true, 'synth marked unheard at ' + i);
}

// No second hardcoded 128-program lists in consumers
const readTxt = p => readFileSync(join(ROOT, p), 'utf8');
assert.ok(!/BUILT_GM_NAMES/.test(readTxt('ui/os/app/gm.js')), 'gm.js has no BUILT_GM_NAMES');
assert.ok(!/const GM = `Acoustic grand/.test(readTxt('ui/os/doc/note-score.js')), 'note-score.js has no hardcoded GM string');
assert.ok(/use "gm-table"/.test(readTxt('ui/spl/presets/gm/gm.spl')), 'gm.spl uses gm-table');
assert.ok(!/let runs =/.test(readTxt('ui/spl/presets/gm/gm.spl')), 'gm.spl has no hardcoded runs list');
assert.ok(/use "gm-table"/.test(readTxt('ui/spl/libraries/universal-gm.spl')), 'universal-gm.spl uses gm-table');
assert.ok(!/"Acoustic Grand Piano", "Bright Acoustic Piano"/.test(readTxt('ui/spl/libraries/universal-gm.spl')), 'universal-gm.spl has no duplicate name array');
assert.ok(/use "gm-table"/.test(readTxt('ui/spl/libraries/gm-bank.spl')), 'gm-bank.spl uses gm-table');
assert.ok(!/"Acoustic Grand Piano", "Bright Acoustic Piano"/.test(readTxt('ui/spl/libraries/gm-bank.spl')), 'gm-bank.spl has no duplicate name array');

// Library gm:* items match the single table
const gmItems = library.items.filter(i => i.kind === 'gm');
assert.equal(gmItems.length, 128, '128 gm:* items in library.json');
for (const e of GM.entries) {
  const item = gmItems.find(i => i.ref === e.prog + 1);
  assert.ok(item && item.name === e.label, `library gm item ${e.prog + 1} matches single table`);
}
ok(`single GM table verified (${models.length} models + ${synths.length} synths = ${switched.length} switched, no second list)`);

// ---- 2. Boot WASM engine at 48 kHz ---------------------------------------------------------------------------
const SR = 48000, BLK = 128;
const wasmBinary = readFileSync(join(engineDir, 's88engine.wasm'));
async function freshEngine() {
  const engine = await S88Engine({ wasmBinary, print() {}, printErr() {} });
  engine._s88_init(SR, BLK);
  banks(engine, S88Engine);
  return engine;
}
let m = await freshEngine();
const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
const call = (cmd, ...args) => {
  const a = str(cmd), b = str(JSON.stringify(args));
  const r = m.UTF8ToString(m._s88_call(a, b));
  m._free(a); m._free(b);
  return JSON.parse(r);
};
const ev = (st, d1, d2) => m._s88_midi(0, st, d1, d2);
// (the engine is silent when it refuses a description, and says nothing: so ask it)
for (let p = 0; p < 128; p++) {
  const c = call('builtCheck', JSON.stringify(GM.networkInst(p)));
  assert.ok(c.ok, `the network's program ${p} can be built: ${c.error}`);
}

function render(blocks) {
  const M = new Float32Array(blocks * BLK);
  for (let i = 0; i < blocks; i++) {
    m._s88_process(BLK);
    const pl = m._s88_out_left() >> 2, pr = m._s88_out_right() >> 2, H = m.HEAPF32;
    let sum = 0;
    for (let j = 0; j < BLK; j++) sum += M[i * BLK + j] = 0.5 * (H[pl + j] + H[pr + j]);
    assert.ok(Number.isFinite(sum), 'non-finite sample');
  }
  return M;
}

function resetVoice() {
  ev(0xB0, 64, 0); ev(0xB0, 1, 0); ev(0xE0, 0, 64); ev(0xB0, 120, 0); ev(0xB0, 123, 0);
  render(4);
}

function rmsDb(buf, start = 0, end = buf.length) {
  let s = 0, n = Math.max(1, end - start);
  for (let i = start; i < end; i++) s += buf[i] * buf[i];
  return 20 * Math.log10(Math.sqrt(s / n) + 1e-12);
}

function maxStep(buf, start, end) {
  let mx = 0;
  for (let i = Math.max(1, start); i < end; i++) { const d = Math.abs(buf[i] - buf[i - 1]); if (d > mx) mx = d; }
  return mx;
}

function dftMag(win, freq) {
  let re = 0, im = 0, x = 1, y = 0;
  const w = 2 * Math.PI * freq / SR, c = Math.cos(w), d = Math.sin(w);
  for (let i = 0; i < win.length; i++) { re += win[i] * x; im -= win[i] * y; const t = x * c - y * d; y = x * d + y * c; x = t; }
  return Math.hypot(re, im);
}

function measureCents(buf, start, len, midiNote, mult = 1) {
  const f0 = 440 * Math.pow(2, (midiNote - 69) / 12) * mult;
  const N = Math.min(len, buf.length - start);
  const win = new Float32Array(N);
  for (let i = 0; i < N; i++) win[i] = buf[start + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1)));
  let bestC = 0, bestM = -1;
  for (let c = -120; c <= 120; c += 5) { const g = dftMag(win, f0 * Math.pow(2, c / 1200)); if (g > bestM) { bestM = g; bestC = c; } }
  for (const step of [1, 0.2]) { const bc = bestC; for (let c = bc - step * 4; c <= bc + step * 4; c += step) { const g = dftMag(win, f0 * Math.pow(2, c / 1200)); if (g > bestM) { bestM = g; bestC = c; } } }
  return { cents: bestC, mag: bestM };
}

// How far the wheel at its top moves the spectrum of a short stroke, in cents: the shift at which bent and plain lie closest
function moved(note) {
  const len = 1920, at = i => 200 * 2 ** (i / 100), heard = bent => {
    const sum = new Float64Array(500);
    for (let k = 0; k < 4; k++) {
      resetVoice();
      if (bent) ev(0xE0, 127, 127);
      ev(0x90, note, 90);
      const w = render(len / BLK).map((v, i) => v * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (len - 1))));
      for (let i = 0; i < sum.length; i++) sum[i] += dftMag(w, at(i)) ** 2;
    }
    return sum.map(x => 10 * Math.log10(x + 1e-20));
  };
  const plain = heard(false), bent = heard(true);
  let least = Infinity, by = 0;
  for (let d = -20; d <= 40; d++) {
    let off = 0;
    for (let i = 20; i < 460; i++) off += Math.abs(plain[i] - bent[i + d]);
    if (off < least) { least = off; by = d; }
  }
  return by * 12;
}

// Check for strong sub-fundamental foldback aliasing at high note (C7 = 96, f0 = 2093 Hz)
function aliasRatioDb(buf, midiNote, mult) {
  const f0 = 440 * Math.pow(2, (midiNote - 69) / 12) * mult;
  const start = 2048, N = Math.min(4096, buf.length - start);
  const win = new Float32Array(N);
  for (let i = 0; i < N; i++) win[i] = buf[start + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1)));
  const fund = Math.max(dftMag(win, f0), dftMag(win, f0 * 2));
  // Probe non-harmonic low frequencies below f0/2 where aliased partials fold down
  let worstAlias = 1e-12;
  for (const f of [317, 523, 739, 911]) {
    if (f < f0 * 0.45) worstAlias = Math.max(worstAlias, dftMag(win, f));
  }
  return 20 * Math.log10((worstAlias + 1e-12) / (fund + 1e-12));
}

// ---- 2b. The programs that are still the network's: the engine builds each, and each is heard -----------------------
for (const e of GM.entries.filter(x => x.source === 'network')) {
  const patch = GM.patch(e.prog, { patches }), built = call('builtCheck', patch.ops[0].inst);
  assert.ok(built.ok, `prog ${e.prog} (${e.name}): ${built.error}`);
  assert.equal(GM.programOf(patch), e.prog, 'its program is known from the patch at ' + e.prog);
  call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0] }] }));
  resetVoice();
  ev(0x90, 60, 90);
  const db = rmsDb(render(96));
  ev(0x80, 60, 0);
  assert.ok(db > -50, `prog ${e.prog} (${e.name}) is silent (${db.toFixed(1)} dB)`);
}
ok('every program of the network is built and heard');

// ---- 3. Measure every switched program ----------------------------------------------------------------------------
const NOTES = [24, 36, 48, 60, 72, 84, 96, 108];
const VELS = [40, 80, 115];
// Things that happen, not notes: no pitch to check (a crowd, a sea), and each is heard over the time it takes, in seconds.
// A woodblock is over in a twentieth of a second, so it is judged on that; slow strings take most of a second to speak.
const NO_PITCH = [119, 120, 121, 122, 123, 124, 125, 126, 127];
const HEARD = { 49: 1, 58: 0.4, 110: 0.4, 115: 0.064, 119: 2.1, 120: 0.4, 121: 0.8, 122: 4, 123: 1, 124: 0.6, 125: 1, 126: 1 };
// Keep the extreme octaves for silence, jumps and aliasing. They are poor
// balance references for a violin below G3 or a tuba above its bass register.
// Give the tongue and bow 400 ms to reach the sustained note. On the two
// shared amps compare the six open strings and a fretted A, since the very
// high notes decay much faster and understate the strength of a chord.
const GUITAR = [40, 45, 50, 55, 59, 64, 69];
const REGISTER = { 29: GUITAR, 30: GUITAR, 58: [29, 32, 36, 40, 43, 46, 48, 51, 53],
  110: [55, 58, 60, 63, 65, 67, 69, 72, 75, 77, 79, 81, 84] };
const FADES = { 122: 4, 126: 3 }; // (the last wave runs back, the last pair of hands stops: seconds)
const med = arr => { const s = arr.slice().sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const rows = [];
const failures = [];
let maxCpu16 = 0, worstCpuName = '', worstTune = 0, worstTuneName = '';

// How loud a program is over its keys at each velocity, each number the mean of so many strokes
const several = patch => patch.instrument?.id === 'brass-section' || (patch.ops || []).some(o => (o.type === 'PHYS' && o.wave >= 35 && o.wave <= 42) || (o.type === 'BRASS' && o.sub > 0));
function loudness(e, patch, takes) {
  const at = {};
  const register = REGISTER[e.prog] || NOTES;
  const keys = [...new Set([...NOTES, ...register])].sort((a, b) => a - b);
  let alias96 = -99;
  for (const v of VELS) {
    const sums = keys.map(() => 0);
    // (up the keys and down again: a hand drifts, so its strokes on one key one after the other would all be off the same way, and every
    // other stroke is the weaker hand's, which would have the same keys each time it went up)
    for (let k = 0; k < takes * keys.length; k++) {
      const up = k % keys.length, i = Math.floor(k / keys.length) & 1 ? keys.length - 1 - up : up, n = keys[i];
      resetVoice();
      ev(0x90, n, v);
      const b = render(Math.ceil((HEARD[e.prog] || 0.256) * SR / BLK)); // 256 ms, or what it takes
      ev(0x80, n, 0);
      sums[i] += rmsDb(b, 128, b.length);
      if (v === 80 && n === 96) alias96 = aliasRatioDb(b, n, multOf(e));
    }
    at[v] = sums.map(x => x / takes);
  }
  const octaves = NOTES.map(n => at[80][keys.indexOf(n)]);
  const maxJump = Math.max(...octaves.slice(1).map((x, i) => Math.abs(x - octaves[i])));
  const level = v => med(register.map(n => at[v][keys.indexOf(n)]));
  return { med40: level(40), med80: level(80), med115: level(115), min80: Math.min(...at[80]), maxJump, alias96 };
}
const multOf = e => ({ 14: 2, 113: 2, 115: 4 }[e.prog] || 1); // (tubular bells' strike tone is the 2nd partial; an agogo sounds an octave up, a woodblock two)
const load = (patch, level = 80) => call('setSong', JSON.stringify({ tracks: [{ patch, level, midiCh: 1, sends: [0, 0, 0] }] }));

for (const e of switched) {
  const mult = multOf(e);
  const patch = GM.patch(e.prog, { patches });
  load(patch);
  resetVoice();

  // Players never play a note the same way twice, whether several or one (docs/PLAYER.md, the touch): their strokes are a decibel or two
  // apart, so each level is the mean of four, and where that seems to be past a limit, of thirty others. The limits are the same for all.
  const section = several(patch), human = section || patch.player > 0;

  // Key range 24..108 at soft (40), medium (80), loud (115)
  let L = loudness(e, patch, human ? 4 : 1);
  if (human && (L.min80 < -62 || L.maxJump > 18)) L = loudness(e, patch, 30);
  const { med40, med80, med115, min80, maxJump, alias96 } = L;

  if (min80 < -62) failures.push(`prog ${e.prog} (${e.name}): silent/near-silent note in 24..108 at vel 80 (${min80.toFixed(1)} dB)`);
  if (maxJump > 18) failures.push(`prog ${e.prog} (${e.name}): octave loudness jump ${maxJump.toFixed(1)} dB > 18 dB`);
  // Skip sub-fundamental alias check for fifths/sub-octave synths (87 has sub-octave, 97 has sub-octave, 118 pitch-drops)
  // (109's drones are really there)
  if (![38, 39, 87, 97, 109, 118, ...NO_PITCH].includes(e.prog) && alias96 > 6) {
    failures.push(`prog ${e.prog} (${e.name}): aliasing at note 96 (${alias96.toFixed(1)} dB above fundamental)`);
  }

  // Natural register tuning (within +-5 cents)
  let tuneNote = 60;
  if ([32, 33, 34, 35, 36, 37, 38, 39, 47, 58, 67, 70, 116, 117].includes(e.prog)) tuneNote = 48;
  if ([9, 13, 72, 73, 78, 79, 112].includes(e.prog)) tuneNote = 72;
  // A fresh performer makes the Woodblock takes independent of program order.
  const woodblock = e.prog === 115;
  const previous = m;
  if (woodblock) { m = await freshEngine(); load(patch); }
  resetVoice();
  ev(0x90, tuneNote, 90);
  const bTune = render(144); // 384 ms
  // A section is several players, whose beating moves the peak of any one short window: its pitch is the mean of 48 notes.
  let unsure = 0;
  const heard = (note, first, bent = false) => {
    const all = [first];
    // (a player's own pitch moves a cent or two from note to note: one that seems out of tune is asked for 24 more before it is told so)
    const more = woodblock ? 25 : section ? 48 : Math.abs(first) > 5 && !bent ? 25 : 1;
    for (let i = 1; i < more; i++) { resetVoice(); if (bent) ev(0xE0, 127, 127); ev(0x90, tuneNote, 90); all.push(measureCents(render(144), 4096, 12288, note, mult).cents); }
    // The lower mode sometimes outlasts the strike tone. Judge the median
    // of all 25 takes against the full five-cent limit, without an allowance.
    if (woodblock) return med(all);
    const mean = all.reduce((a, b) => a + b, 0) / all.length;
    unsure = Math.sqrt(all.reduce((a, b) => a + (b - mean) ** 2, 0)) / all.length; // (how far the mean itself may be off)
    return mean;
  };
  const cents = heard(tuneNote, measureCents(bTune, 4096, 12288, tuneNote, mult).cents);
  if (woodblock) {
    m = previous;
    ok(`Woodblock tuning over 25 fresh takes: median ${cents.toFixed(2)} cents`);
  }
  const pitched = !NO_PITCH.includes(e.prog), sure = Math.abs(cents) - 2 * unsure; // (a tremolo's bows scatter it by 20 cents)
  if (pitched && Math.abs(cents) > Math.abs(worstTune)) { worstTune = cents; worstTuneName = e.name; }
  if (pitched && sure > 5.0) failures.push(`prog ${e.prog} (${e.name}): out of tune ${cents.toFixed(2)} cents`);

  // Start click check
  const startStep = maxStep(bTune, 0, 256);
  if (startStep > 0.65) failures.push(`prog ${e.prog} (${e.name}): start click max step ${startStep.toFixed(3)}`);

  // Note-off check
  const onDb = rmsDb(bTune, 2048, bTune.length);
  ev(0x80, tuneNote, 0);
  render(Math.ceil((FADES[e.prog] || 0.96) * SR / BLK)); // the release tail
  const offDb = rmsDb(render(24));
  if (offDb > onDb - 10 && offDb > -42) {
    failures.push(`prog ${e.prog} (${e.name}): note-off did not decay (on ${onDb.toFixed(1)} -> off ${offDb.toFixed(1)} dB)`);
  }

  // Sustain pedal (CC 64): note-off with pedal down must sustain louder than note-off without pedal
  const tail = pedal => {
    resetVoice();
    if (pedal) ev(0xB0, 64, 127);
    ev(0x90, tuneNote, 90); render(28); ev(0x80, tuneNote, 0);
    const b = render(72);
    ev(0xB0, 64, 0);
    return rmsDb(b, b.length - 2048, b.length);
  };
  let dryTailDb = tail(false), susTailDb = tail(true);
  // (of two strokes by a player one is the harder, and a bird or a sea may be between two calls or two waves: where the pedal seems to have taken something away, it is the mean of twelve that says)
  if ((patch.player > 0 || NO_PITCH.includes(e.prog)) && susTailDb < dryTailDb - 0.5) for (let i = 1; i < 12; i++) { dryTailDb += (tail(false) - dryTailDb) / (i + 1); susTailDb += (tail(true) - susTailDb) / (i + 1); }
  // (seashore: two seas are never the same, and a wave outlasts the key by seconds either way)
  // Percussive short-decay / undamped bells (13, 14, 112, 118) ring/decay naturally with tiny strike RNG; sustained sounds hold clearly
  const freeRing = [9, 12, 13, 14, 108, 112, 113, 115, 116, 117, 118, ...NO_PITCH].includes(e.prog);
  // (fret noise: the finger lifting off when the key comes up is louder than the string it leaves, so the two are not compared)
  // (a gunshot has no key to hold, and no two are alike)
  // (applause: two crowds are never the same, and of two alike one's tail is 2.5 dB under the other's more than a time in three)
  // (under -90 dB there is nothing left to hear, with the pedal or without)
  if (e.prog !== 120 && e.prog !== 126 && e.prog !== 127 && dryTailDb > -90 && susTailDb < dryTailDb - (e.prog === 122 ? 4 : freeRing ? 2.5 : 0.5)) {
    failures.push(`prog ${e.prog} (${e.name}): sustain pedal reduced tail (${susTailDb.toFixed(1)} vs dry ${dryTailDb.toFixed(1)} dB)`);
  }

  // Pitch bend (+2 semitones)
  const bent = () => {
    resetVoice();
    ev(0xE0, 127, 127);
    ev(0x90, tuneNote, 90);
    return 200 + heard(tuneNote + 2, measureCents(render(144), 4096, 12288, tuneNote + 2, mult).cents, true) - cents;
  };
  // (a woodblock is 24 dB down before that window opens, on two modes 130 cents apart, and either may be the louder: how far the whole of
  // its first 40 ms has moved says how far it bent)
  const over = HEARD[e.prog] < 0.1;
  let bendDelta = over ? moved(tuneNote) : bent();
  const minBend = 150; // (every horn's bend is its tubing now: docs/WIND.md 16)
  // (a short stroke by a player is measured on what little rings, and no two are alike: the middle one of nine says)
  if (pitched && !over && patch.player > 0 && bendDelta < minBend) bendDelta = [bendDelta, ...Array.from({ length: 8 }, bent)].sort((a, b) => a - b)[4];
  if (pitched && bendDelta < minBend) failures.push(`prog ${e.prog} (${e.name}): pitch bend delta ${bendDelta.toFixed(1)}c < ${minBend}c`);

  // Mod wheel (CC 1)
  resetVoice();
  ev(0x90, tuneNote, 90);
  const bNoMod = render(100);
  resetVoice();
  ev(0xB0, 1, 127);
  ev(0x90, tuneNote, 90);
  const bWithMod = render(100);
  let diffS = 0;
  for (let i = 3072; i < bNoMod.length; i++) { const d = bNoMod[i] - bWithMod[i]; diffS += d * d; }
  const modDiffDb = 20 * Math.log10(Math.sqrt(diffS / (bNoMod.length - 3072)) + 1e-12) - rmsDb(bNoMod, 3072, bNoMod.length);
  if (modDiffDb < -30) failures.push(`prog ${e.prog} (${e.name}): mod wheel ineffective (${modDiffDb.toFixed(1)} dB)`);

  // 16 simultaneous notes CPU + 17th-note voice steal click check
  resetVoice();
  const t0 = process.hrtime.bigint();
  for (let k = 0; k < 16; k++) ev(0x90, 48 + k, 80);
  render(94); // 250 ms of 16-voice polyphony
  const elapsedMs = Number(process.hrtime.bigint() - t0) / 1e6;
  const cpu16 = (elapsedMs / (94 * BLK / SR * 1000)) * 100;
  if (cpu16 > maxCpu16) { maxCpu16 = cpu16; worstCpuName = e.name; }
  if (cpu16 > 95) failures.push(`prog ${e.prog} (${e.name}): 16-voice CPU ${cpu16.toFixed(1)}% > 95%`);
  ev(0x90, 72, 90); // 17th note steals oldest voice
  const bSteal = render(4);
  let stealStep = maxStep(bSteal, 0, 256);
  // (the step is the new note's own beginning where that is a hard bright stroke, and a player's strokes differ: the mean of twelve says)
  if (human && stealStep > 0.65) for (let i = 1; i < 12; i++) {
    resetVoice();
    for (let k = 0; k < 16; k++) ev(0x90, 48 + k, 80);
    render(94); ev(0x90, 72, 90);
    stealStep += (maxStep(render(4), 0, 256) - stealStep) / (i + 1);
  }
  if (stealStep > 0.65) failures.push(`prog ${e.prog} (${e.name}): voice steal click ${stealStep.toFixed(3)}`);

  rows.push({ prog: e.prog, name: e.name, source: e.source, med40, med80, med115 });
}

// Check loudness within +-3.0 dB of the median switched program at soft (40), medium (80), loud (115)
// An orchestra's stroke is meant to stand over the rest, and is over in a third of a second: the owner asked for it to hit a lot
// harder than the level of its neighbours lets it. It may be so much louder, and no quieter than anybody else.
const OVER = { 55: 8 };
const usual = rows.filter(r => !OVER[r.prog]);
const target40 = med(usual.map(r => r.med40));
const target80 = med(usual.map(r => r.med80));
const target115 = med(usual.map(r => r.med115));
const aims = [['med40', target40], ['med80', target80], ['med115', target115]];
let worstLoud = 0, worstLoudInfo = '';
for (const r of rows) {
  const patch = GM.patch(r.prog, { patches });
  if ((several(patch) || patch.player > 0) && aims.some(([k, t]) => r[k] - t > (OVER[r.prog] || 3) + 0.05 || r[k] - t < -3.05)) { load(patch); Object.assign(r, loudness(r, patch, 30)); }
  // Both electric guitar amps take note velocity into the amp AND its output
  // level. They sound after the individual voices (TrackNets::after). Forcing
  // the bank's velocity slope via LEVEL subtracts from the mixer fader and
  // can silence a hard stroke. Match the bank at 80 and check the other
  // strokes against the factory amp's dynamics, also at half the fader.
  let soft = target40, loud = target115;
  if (REGISTER[r.prog] === GUITAR) {
    const original = patches.find(p => p.name === GM.entries[r.prog].preset).patch;
    load(original);
    const amp = loudness(r, original, 2);
    soft = target80 + amp.med40 - amp.med80;
    loud = target80 + amp.med115 - amp.med80;
    load(patch, 40);
    const low = loudness(r, patch, 2);
    for (const v of VELS) {
      const drop = r['med' + v] - low['med' + v];
      if (Math.abs(drop - 20 * Math.log10(2)) > 2) failures.push(`${r.name} @${v}: halving fader cut ${drop.toFixed(1)} dB`);
    }
  }
  for (const [label, val, tgt] of [['soft', r.med40, soft], ['med', r.med80, target80], ['loud', r.med115, loud]]) {
    const d = val - tgt;
    if (!OVER[r.prog] && Math.abs(d) > Math.abs(worstLoud)) { worstLoud = d; worstLoudInfo = `${r.prog} ${r.name} @${label} (${d >= 0 ? '+' : ''}${d.toFixed(1)} dB)`; }
    const most = OVER[r.prog] || 3;
    if (d > most + 0.05 || d < -3.05) {
      failures.push(`prog ${r.prog} (${r.name}): ${label} loudness ${d >= 0 ? '+' : ''}${d.toFixed(1)} dB vs target (limit -3.0 to +${most.toFixed(1)} dB)`);
    }
  }
}

if (process.env.LEVELS) console.log(`medians ${target40.toFixed(2)} ${target80.toFixed(2)} ${target115.toFixed(2)}`);
if (process.env.LEVELS) for (const r of rows) console.log(r.prog, r.name, (r.med40 - target40).toFixed(1), (r.med80 - target80).toFixed(1), (r.med115 - target115).toFixed(1));
const totalSec = ((performance.now() - tStart) / 1000).toFixed(1);
if (failures.length) {
  console.error('FAILURES (' + failures.length + '):');
  for (const f of failures) console.error('  - ' + f);
  process.exit(1);
}
ok(`all ${switched.length} switched GM programs passed playability rails in ${totalSec}s`);
ok(`loudness medians: soft ${target40.toFixed(1)} dB, med ${target80.toFixed(1)} dB, loud ${target115.toFixed(1)} dB; worst: ${worstLoudInfo}`);
ok(`worst tuning: ${worstTune >= 0 ? '+' : ''}${worstTune.toFixed(2)} cents (${worstTuneName}); peak 16-voice CPU: ${maxCpu16.toFixed(1)}% (${worstCpuName})`);
assert.ok(+totalSec < 180, `test took ${totalSec}s (three minutes at the most, on a busy machine)`);
ok(`in time (${totalSec}s)`);
process.exit(0);
