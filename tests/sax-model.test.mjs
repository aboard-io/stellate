// The simulated saxophone (WIND SAX, src/stellate88/Reed.cpp, docs/WIND.md) through the wasm engine, measured with
// tools/wind_measure.mjs: it is silent below the breath's threshold and speaks above it, brighter and louder blown
// harder; every note of the range in tune, the second register an octave up through the register hole; a tongued
// note starts faster than a breathed one; a slur on a MONO track joins the notes without a gap; the growl puts
// sidebands round each harmonic; NOISE puts air in the tone; a bitten lip chokes the reed; the four sizes; finite,
// silent after the release, deterministic; and what a voice costs.
// Since the review (docs/WIND.md 6): the same at 44.1 and 96 kHz; the throat tuned does not sing on after the breath
// stops; the altissimo speaks over several notes; a slur down over the register's break lands on its note.
//   node tests/sax-model.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyse, fft, releaseClick } from '../tools/wind_measure.mjs';
import { resonator } from '../tools/instruments/resonator.mjs';
import presetLibrary from '../ui/library.js';
const { named } = presetLibrary;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const dir = resolve(process.env.S88_ENGINE_DIR || join(root, 'ui'));
const S88Engine = require(join(dir, 's88engine.js'));
const wasmBinary = readFileSync(join(dir, 's88engine.wasm'));
const patches = JSON.parse(readFileSync(join(root, 'ui/presets/patches.json'), 'utf8'));
let sr = 48000;
const block = 128;

/** Plays `notes` ([{t, key, vel, off}], seconds) on a fresh engine, patch `preset` with operator A's fields `op`
 * changed; the track MONO if `mono`. Returns the left channel. */
async function play({ preset = 'Tenor sax, model', op = {}, notes, secs, mono = false, mod = null }) {
  const m = await S88Engine({ wasmBinary, print() {}, printErr() {} });
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(sr, block);
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); m._s88_call(a, b); m._free(a); m._free(b); };
  const found = named(patches, preset);
  assert(found, 'a preset named ' + preset);
  const patch = Object.keys(op).length ? resonator(found.patch, op) : structuredClone(found.patch);
  if (mod) patch.mod = mod;
  call('setSong', JSON.stringify({ v: 5, tracks: [{ patch, midiCh: 1, sends: [0, 0, 0], mode: mono ? 1 : 0 }] }));
  const total = Math.ceil(secs * sr / block) * block, out = new Float32Array(total);
  const ev = [];
  for (const n of notes) { ev.push([n.t, 0x90, n.key, n.vel ?? 100]); ev.push([n.off, 0x80, n.key, 0]); }
  ev.sort((a, b) => a[0] - b[0]);
  for (let i = 0, e = 0; i < total; i += block) {
    while (e < ev.length && ev[e][0] * sr < i + block) { m._s88_midi(0, ev[e][1], ev[e][2], ev[e][3]); ++e; }
    m._s88_process(block);
    const p = m._s88_out_left() >> 2;
    out.set(m.HEAPF32.subarray(p, p + block), i);
  }
  return out;
}
const note = (key, opt = {}) => play({ notes: [{ t: 0, key, vel: opt.vel ?? 100, off: opt.dur ?? 1.5 }], secs: (opt.dur ?? 1.5) + (opt.tail ?? 0.5), ...opt });
// the same note six times over on one engine, 1.5 s each: a player's notes differ, so one may stray a little, and a key is in tune if they are in the middle
const six = async (key, opt = {}) => {
  const at = [0, 2, 4, 6, 8, 10], x = await play({ ...opt, notes: at.map(t => ({ t, key, vel: opt.vel ?? 100, off: t + 1.5 })), secs: 12 });
  const all = at.map(t => {
    const y = x.subarray(Math.round(t * sr), Math.round((t + 2) * sr)), s = sustain(y, key), c = cents(s.f0, key);
    // (a tenor's second partial is so far over its first that the tracker now and then calls it the note: it is the octave only if the first is gone)
    const part = f => { let re = 0, im = 0; const a = Math.round(0.7 * sr), n = Math.round(0.5 * sr); for (let k = 0; k < n; ++k) { const w = (0.5 - 0.5 * Math.cos(2 * Math.PI * k / n)) * y[a + k]; re += w * Math.cos(2 * Math.PI * f * k / sr); im += w * Math.sin(2 * Math.PI * f * k / sr); } return Math.hypot(re, im); };
    return { s, c: Math.abs(c - 1200) < 50 && part(s.f0 / 2) > part(s.f0) * 10 ** (-24 / 20) ? c - 1200 : c };
  });
  return { ...all[0].s, mean: all.reduce((a, b) => a + b.c, 0) / 6, far: all.reduce((m, b) => (Math.abs(b.c) > Math.abs(m) ? b.c : m), 0) };
};
const hz = key => 440 * 2 ** ((key - 69) / 12);
const cents = (f, key) => 1200 * Math.log2(f / hz(key));
const rmsDb = (x, a, b) => { let s = 0; for (let i = Math.round(a * sr); i < Math.round(b * sr); ++i) s += x[i] * x[i]; return 10 * Math.log10(s / Math.max(1, Math.round((b - a) * sr)) + 1e-30); };
const sustain = (x, key, dur = 1.5) => analyse(x.subarray(0, Math.round(dur * sr)), sr, { f0: hz(key), maxH: 80 }).summary;
const results = [];
const check = (what, ok, detail) => { results.push([what, detail]); assert(ok, `${what}: ${detail}`); };

// 1. Finite, silent after the release, deterministic
{
  const a = await note(56, { tail: 1 }), b = await note(56, { tail: 1 });
  check('finite', a.every(Number.isFinite), 'every sample a number');
  const peak = a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  check('peak under full scale', peak < 1 && peak > 0.02, 'peak ' + peak.toFixed(3));
  check('silent after the release', rmsDb(a, 2.3, 2.5) < -80, rmsDb(a, 1.85, 2.0).toFixed(1) + ' dB 350 ms after the release, ' + rmsDb(a, 2.3, 2.5).toFixed(1) + ' dB 800 ms after');
  check('deterministic', a.every((v, i) => v === b[i]), 'two renders the same to the sample');
}

// 2. The breath's threshold: too little and no tone; over it the note speaks; harder, louder and brighter
{
  const lv = [];
  for (const pos of [10, 20, 40, 60, 80, 100, 120]) {
    const x = await note(56, { op: { pos } }), s = sustain(x, 56);
    lv.push({ pos, level: +rmsDb(x, 0.5, 1.4).toFixed(1), f0: s.f0 || 0, centroid: s.centroid?.harmonics });
  }
  const sounding = lv.filter(r => r.level > -40 && Math.abs(cents(r.f0, 56)) < 40);
  check('no tone at a tenth of the breath', lv[0].level < -60, `BREATH 10: ${lv[0].level} dBFS`);
  check('the threshold between 8 and 35 % of BREATH', sounding.length && sounding[0].pos >= 20 && sounding[0].pos <= 40, 'first speaks at BREATH ' + (sounding[0]?.pos) + ': ' + lv.map(r => r.pos + ':' + r.level).join(' '));
  const lo = lv.find(r => r.pos === 60), hi = lv.find(r => r.pos === 120);
  check('louder blown harder', hi.level > lo.level + 1, `${lo.level} -> ${hi.level} dBFS`);
  check('brighter blown harder', hi.centroid > lo.centroid * 1.1, `centroid ${lo.centroid} -> ${hi.centroid} harmonics`);
}

// 3. In tune across the range, the second register an octave over the first (the register hole)
{
  const off = [], strays = [];
  for (const key of [44, 46, 48, 50, 52, 54, 56, 58, 60, 62, 64, 66, 68, 70, 72]) {
    const s = await six(key, { vel: 90 });
    off.push([key, Math.round(s.mean)]); strays.push([key, Math.round(s.far)]);
  }
  const worst = off.reduce((m, [, c]) => Math.max(m, Math.abs(c)), 0);
  check('the tenor in tune, Ab2 to C5', worst < 10, off.map(([k, c]) => k + ':' + c).join(' '));
  check('the tenor: no note far out', strays.every(([, c]) => Math.abs(c) < 20), strays.map(([k, c]) => k + ':' + c).join(' '));
  const a = sustain(await note(50), 50), b = sustain(await note(62), 62); // (D: the low fingering, and with the octave key)
  check('the octave key sounds the octave', Math.abs(1200 * Math.log2(b.f0 / a.f0) - 1200) < 30, `${a.f0} -> ${b.f0} Hz`);
}

// 4. The sizes: each preset's middle note in tune, each a different colour
{
  const sizes = [['Soprano sax, model', 68], ['Alto sax, model', 61], ['Tenor sax, model', 56], ['Baritone sax, model', 49]];
  for (const [preset, key] of sizes) {
    const s = await six(key, { preset });
    check(preset + ' in tune', Math.abs(s.mean) < 10 && Math.abs(s.far) < 20, `${key}: ${Math.round(s.mean)} c, the farthest ${Math.round(s.far)}, centroid ${s.centroid?.hz} Hz, level ${s.level}`);
  }
}

// 5. Articulation: a hard tongue starts the note sooner than the breath alone
{
  // (from the key to within 6 dB of the held level, in 5 ms steps)
  const rise = x => { const held = rmsDb(x, 0.8, 1.2); for (let t = 0; t < 1; t += 0.005) if (rmsDb(x, t, t + 0.005) > held - 6) return Math.round(t * 1000); return 1000; };
  const t = rise(await note(56, { op: { cons: 95 } })), b = rise(await note(56, { op: { cons: 0 } }));
  check('tongued attack faster than breathed', t < b * 0.8, `TONGUE 95: ${t} ms, TONGUE 0: ${b} ms to within 6 dB`);
}

// 6. Legato on a MONO track: the second note slurred in, no gap; struck again on a POLY track it starts over
{
  const notes = [{ t: 0, key: 56, vel: 100, off: 0.85 }, { t: 0.8, key: 58, vel: 100, off: 1.6 }];
  const slur = await play({ notes, secs: 2, mono: true });
  let dip = 0;
  for (let t = 0.75; t < 0.95; t += 0.005) dip = Math.min(dip, rmsDb(slur, t, t + 0.01) - rmsDb(slur, 0.6, 0.7));
  check('a slur holds the tone', dip > -6, `deepest dip ${dip.toFixed(1)} dB at the change`);
  const s2 = analyse(slur.subarray(Math.round(1.1 * sr), Math.round(1.6 * sr)), sr, { f0: hz(58) }).summary;
  check('the slur reaches the new note', Math.abs(cents(s2.f0, 58)) < 30, `${s2.f0} Hz`);
}

// 7. The growl: the hum (about 115 Hz) puts sidebands between the harmonics
{
  const side = x => {
    const N = 1 << 15, re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; ++i) re[i] = x[Math.round(0.4 * sr) + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
    fft(re, im);
    const mag = f => { const k = Math.round(f * N / sr); let m = 0; for (let j = k - 3; j <= k + 3; ++j) m = Math.max(m, Math.hypot(re[j], im[j])); return m; };
    const f0 = hz(56);
    return 20 * Math.log10((mag(f0 + 115) + mag(f0 - 115) + 1e-12) / (mag(f0) + 1e-12));
  };
  const plain = side(await note(56)), growl = side(await note(56, { op: { snap: 80 } }));
  check('growl sidebands at f0 +- 115 Hz', growl > plain + 12 && growl > -30, `sidebands ${plain.toFixed(1)} dB -> ${growl.toFixed(1)} dB under the fundamental`);
}

// 8. NOISE: air in the tone
{
  const a = sustain(await note(56, { op: { breath: 0 } }), 56), b = sustain(await note(56, { op: { breath: 90 } }), 56);
  check('NOISE raises the noise', b.nhrDb > a.nhrDb + 6, `NHR ${a.nhrDb} -> ${b.nhrDb} dB`);
}

// 9. EMBOUCHURE: bitten shut, the reed chokes
{
  // (twelve bites: what is left is the reed's own small leak, a dB or two either way as he bites)
  const at = Array.from({ length: 12 }, (_, i) => i * 2), x = await play({ op: { posY: 127 }, notes: at.map(t => ({ t, key: 56, vel: 100, off: t + 1.5 })), secs: 24 });
  const all = at.map(t => rmsDb(x, t + 0.5, t + 1.4)), mean = all.reduce((a, b) => a + b, 0) / 12, most = Math.max(...all);
  check('a bitten reed chokes', mean < -60 && most < -56, `${mean.toFixed(1)} dBFS on the mean of twelve, the loudest ${most.toFixed(1)}`);
}

// 10. VOCAL TRACT: an altissimo note speaks with the throat tuned to it, and since the player keeps to the one breath
// that sounds it (docs/WIND.md 15) with the throat open as well
{
  const open = sustain(await note(78, { op: { posZ: 40, pos: 100 } }), 78), tuned = sustain(await note(78, { op: { posZ: 110, pos: 100 } }), 78);
  check('the altissimo speaks, the throat open or tuned', Math.abs(cents(tuned.f0, 78)) < 50 && Math.abs(cents(open.f0, 78)) < 50, `open ${Math.round(cents(open.f0, 78))} c, tuned ${Math.round(cents(tuned.f0, 78))} c`);
}

// 10b. The altissimo over several notes, each with the throat tuned to it (THROAT 115)
{
  const off = [], cracks = [];
  // (up here, with the throat nearly at its end, a player's reed now and then comes in low: one stroke in fifty at 80 was
  // 56 cents flat, and none in fifty with the preset's own throat. The key is in tune by its mean; one stroke may crack, not land on another note)
  for (const key of [77, 78, 79, 80]) { const s = await six(key, { op: { posZ: 115 } }); off.push([key, Math.round(s.mean)]); cracks.push([key, Math.round(s.far)]); }
  check('altissimo with the throat: no stroke on another note', cracks.every(([, c]) => Math.abs(c) < 70), cracks.map(([k, c]) => k + ':' + c).join(' '));
  check('altissimo with the throat, tenor 77 to 80', off.every(([, c]) => Math.abs(c) < 30), off.map(([k, c]) => k + ':' + c).join(' '));
}

// 10c. The tract and the reed do not sing on their own: the throat tuned, the breath let go, silence
{
  const x = await note(80, { op: { posZ: 127 }, dur: 1, tail: 2 });
  check('silent after the release with the throat tuned', rmsDb(x, 2.6, 3.0) < -100, rmsDb(x, 2.6, 3.0).toFixed(1) + ' dBFS 1.6 s after');
}

// 10d. A slur down over the register's break (MONO) lands on its note, not its octave
{
  const notes = [{ t: 0, key: 64, vel: 100, off: 0.65 }, { t: 0.6, key: 54, vel: 100, off: 1.5 }];
  const x = await play({ notes, secs: 1.7, mono: true });
  // (by its partials, not by a pitch tracker: a recorded tenor's second partial is 16 dB over its first on this very note,
  // and a tracker calls that the octave. Up in the octave the first and the third partial are not there at all: 40 dB down)
  const part = f => { let re = 0, im = 0; const a = Math.round(1.0 * sr), n = Math.round(0.45 * sr);
    for (let k = 0; k < n; ++k) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * k / n), v = w * x[a + k]; re += v * Math.cos(2 * Math.PI * f * k / sr); im += v * Math.sin(2 * Math.PI * f * k / sr); }
    return Math.hypot(re, im); };
  const near = h => { let best = [0, 0]; for (let c = -40; c <= 40; c += 2) { const m = part(hz(54) * h * 2 ** (c / 1200)); if (m > best[0]) best = [m, c]; } return best; };
  const [p1, p2, p3] = [near(1), near(2), near(3)], under = q => 20 * Math.log10(q[0] / p2[0]);
  check('a slur down over the break lands on the note', under(p1) > -24 && under(p3) > -30 && [p1, p2, p3].every(q => Math.abs(q[1]) < 30 && Math.abs(q[1] - p1[1]) <= 8),
    `64 to 54: partials 1 and 3 ${under(p1).toFixed(0)} and ${under(p3).toFixed(0)} dB on the second, at ${p1[1]}, ${p2[1]}, ${p3[1]} c`);
}

// 10e. The same horn at 44.1 and 96 kHz: in tune, finite, under full scale, with the controls at their ends
for (const rate of [44100, 96000]) {
  sr = rate;
  const a = await six(56), b = await six(70);
  const x = await note(44, { op: { pos: 127, posY: 0, damp: 0, snap: 100, breath: 100, posZ: 127 }, vel: 127 });
  const peak = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  check(`at ${rate} Hz`, Math.abs(a.mean) < 10 && Math.abs(b.mean) < 10 && Math.abs(a.far) < 20 && Math.abs(b.far) < 20 && x.every(Number.isFinite) && peak < 1,
    `56: ${Math.round(a.mean)} c, the farthest ${Math.round(a.far)}, 70: ${Math.round(b.mean)} c, the farthest ${Math.round(b.far)}, every control at its end: peak ${peak.toFixed(3)}`);
}
sr = 48000;

const MIDS = [['Soprano sax, model', 72], ['Alto sax, model', 65], ['Tenor sax, model', 60], ['Baritone sax, model', 53]];

// RELEASE. No click at the note off (docs/WIND.md 10.0): every model at pp, mf and ff (BREATH 45, 85, 125), a short note
// (0.3 s), a long one (1.2 s) and one let go in its attack (30 ms), in the middle of its range, measured by
// tools/wind_measure.mjs releaseClick: the sharpest corner of the wave after the note off and its share over 5 kHz,
// each against the note's own while it sounded. The recorded releases (winds-iowa dynamics/, notes that stop before the
// next) reach 0 to 2 dB on the corner and -0.1 to 3 dB on the highs at their 90th percentile (the tuba's 8 and 18,
// its breath outlasting a low tone); a click reads 10 dB and more (the soprano's tongued stop read 14 before the fix).
// The bound: 6 dB on each.
{
  const worst = [];
  for (const [preset, key] of MIDS) {
    const got = {};
    for (const [dyn, pos] of [['pp', 45], ['mf', 85], ['ff', 125]]) for (const [len, off] of [['long', 1.2], ['short', 0.3], ['inattack', 0.03]]) {
      const x = await play({ preset, op: { pos }, notes: [{ t: 0, key, vel: 100, off }], secs: off + 0.6 });
      const c = releaseClick(x, sr, { tOff: off, ref: got[dyn + 'long'] });
      got[dyn + len] = c;
      // (the high share counts only where the release is within 20 dB of the note: under that it is the breath's noise
      // outlasting a tone that never built, as the recordings' tuba's does)
      if (c) worst.push([`${preset.slice(6)} ${dyn} ${len}`, c.jumpDb, c.riseDb > -20 ? c.hfDb : -99]);
      if (c && process.env.REL_DEBUG) console.log(preset, dyn, len, c.jumpDb, c.hfDb, c.riseDb, c.decayMs);
    }
  }
  const wj = worst.reduce((a, b) => (b[1] > a[1] ? b : a)), wh = worst.reduce((a, b) => (b[2] > a[2] ? b : a));
  check('no click at the release', wj[1] < 6 && wh[2] < 6, `${worst.length} releases, the sharpest corner ${wj[1]} dB (${wj[0]}), the most highs ${wh[2]} dB (${wh[0]})`);
}

// 11. The cost of a voice: seconds of one held note rendered a second of CPU (the wasm, this machine; reported)
{
  const t0 = process.hrtime.bigint();
  await play({ notes: [{ t: 0, key: 56, vel: 100, off: 9.5 }], secs: 10 });
  const secs = Number(process.hrtime.bigint() - t0) / 1e9;
  results.push(['cost', `10 s of one voice in ${secs.toFixed(2)} s (${(10 / secs).toFixed(0)}x real time, the engine included)`]);
  assert(secs < 10, 'one voice runs faster than real time');
}

for (const [what, detail] of results) console.log(`ok  ${what}: ${detail}`);
