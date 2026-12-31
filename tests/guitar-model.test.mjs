// The guitars modelled (GUITAR: NYLON, STEEL, ELECTRIC, BASS, PICKED BASS, UPRIGHT, MUTED, HARMONICS, FRETLESS, SLAP, POP, SITAR, SHAMISEN; src/stellate88/Guitar.cpp, docs/GUITAR.md) through the
// wasm engine: each model over its whole range (E2 to E6 for the guitars, E1 to G4 for the electric basses, C1 to C4 for the upright) at pp, mf and ff:
// every sample a number, in tune (the fundamental's own peak against equal temperament), no DC, silent after the
// release, no click at the note off (tools/wind_measure.mjs releaseClick); louder and brighter played harder; a note
// repeated is not the same to the sample (the player's hand varies); six notes strummed together stay finite and under
// full scale; NECK moves a note to a lower string (darker, its comb elsewhere); and what a voice costs against
// the piano's.
//   node tests/guitar-model.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fft, releaseClick } from '../tools/wind_measure.mjs';
import { resonator } from '../tools/instruments/resonator.mjs';
import presetLibrary from '../ui/library.js';
const { named } = presetLibrary;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const S88Engine = require(join(root, 'ui/s88engine.js'));
const wasmBinary = readFileSync(join(root, 'ui/s88engine.wasm'));
const patches = JSON.parse(readFileSync(join(root, 'ui/presets/patches.json'), 'utf8'));
const sr = 48000, block = 128;

/** Plays `notes` ([{t, key, vel, off}], seconds) on a fresh engine with preset `preset`, operator A's fields `op`
 * changed. Returns the left channel. */
async function play({ preset, op = {}, patchOver = {}, mode = 0, notes, secs }) {
  const m = await S88Engine({ wasmBinary, print() {}, printErr() {} });
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(sr, block);
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); m._s88_call(a, b); m._free(a); m._free(b); };
  const found = named(patches, preset);
  assert(found, 'a preset named ' + preset);
  const patch = Object.keys(op).length ? resonator(found.patch, op) : structuredClone(found.patch);
  Object.assign(patch, patchOver);
  call('setSong', JSON.stringify({ v: 5, tracks: [{ patch, midiCh: 1, sends: [0, 0, 0], mode }] }));
  const total = Math.ceil(secs * sr / block) * block, out = new Float32Array(total);
  const ev = [];
  for (const n of notes) { ev.push([n.t, 0x90, n.key, n.vel ?? 80]); ev.push([n.off, 0x80, n.key, 0]); }
  ev.sort((a, b) => a[0] - b[0]);
  for (let i = 0, e = 0; i < total; i += block) {
    while (e < ev.length && ev[e][0] * sr < i + block) { m._s88_midi(0, ev[e][1], ev[e][2], ev[e][3]); ++e; }
    m._s88_process(block);
    const p = m._s88_out_left() >> 2;
    out.set(m.HEAPF32.subarray(p, p + block), i);
  }
  return out;
}
const hz = key => 440 * 2 ** ((key - 69) / 12);
const rmsDb = (x, a, b) => { let s = 0; const i0 = Math.round(a * sr), i1 = Math.min(x.length, Math.round(b * sr)); for (let i = i0; i < i1; ++i) s += x[i] * x[i]; return 10 * Math.log10(s / Math.max(1, i1 - i0) + 1e-30); };
const peakOf = x => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
// the fundamental's frequency: the spectrum's peak near the key over 0.1..1.1 s (a Hann window, 2^17 points, the peak's
// bin and its neighbours fitted with a parabola), in cents from equal temperament
function centsOf(x, key) {
  const a = Math.round(0.1 * sr), n = Math.round(1.0 * sr), N = 1 << 17, re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < n; ++i) re[i] = x[a + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1)));
  fft(re, im);
  const db = i => 10 * Math.log10(re[i] * re[i] + im[i] * im[i] + 1e-30), bin = sr / N, c = hz(key) / bin;
  let best = Math.round(c);
  for (let i = Math.round(c * 0.97); i <= Math.round(c * 1.03); ++i) if (db(i) > db(best)) best = i;
  const l = db(best - 1), m = db(best), r = db(best + 1), d = 0.5 * (l - r) / (l - 2 * m + r);
  return 1200 * Math.log2((best + d) * bin / hz(key));
}
// the spectral centroid over 0.05..0.5 s (Hz)
function centroid(x) {
  const a = Math.round(0.05 * sr), N = 1 << 15, re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < N && a + i < x.length; ++i) re[i] = x[a + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1)));
  fft(re, im);
  let s = 0, w = 0; for (let i = 1; i < N / 2; ++i) { const p = re[i] * re[i] + im[i] * im[i]; s += p * i * sr / N; w += p; }
  return s / w;
}
// the mean of sixteen strokes on one engine, cents
async function middle(preset, key, vel, strokes = 16) {
  const at = Array.from({ length: strokes }, (_, i) => i * 1.6), x = await play({ preset, notes: at.map(t => ({ t, key, vel, off: t + 1.2 })), secs: strokes * 1.6 });
  return at.reduce((a, t) => a + centsOf(x.subarray(Math.round(t * sr)), key), 0) / strokes;
}
const results = [];
const check = (what, ok, detail) => { results.push([(ok ? '' : 'FAIL ') + what, detail]); if (!process.env.SOFT) assert(ok, `${what}: ${detail}`); };
const MODELS = [['Nylon guitar, model', 40, 88], ['Steel guitar, model', 40, 88], ['Electric guitar, model', 40, 88], ['Finger bass, model', 28, 67], ['Picked bass, model', 28, 67], ['Upright bass, model', 24, 60],
  ['Muted guitar, model', 40, 84], ['Guitar harmonics, model', 52, 88], ['Fretless bass, model', 28, 67], ['Slap bass, model', 28, 67], ['Popped bass, model', 28, 67],
  ['Sitar, model', 48, 84], ['Shamisen, model', 48, 84]];
const DYN = [['pp', 33], ['mf', 80], ['ff', 112]];

// 1. The whole range at three dynamics: finite, in tune, no DC, silent after the release, under full scale
for (const [preset, lo, hi] of MODELS) {
  let worst = [0, 0], stray = [0, 0], nan = 0, dc = 0, loud = 0, tail = -999, n = 0, peak = 0;
  for (let key = lo; key <= hi; key += 3) for (const [dyn, vel] of DYN) {
    const x = await play({ preset, notes: [{ t: 0, key, vel, off: 1.2 }], secs: 2.2 });
    ++n;
    if (!x.every(Number.isFinite)) ++nan;
    const pk = peakOf(x); peak = Math.max(peak, pk);
    if (pk >= 1) ++loud;
    let mean = 0; for (const v of x) mean += v; mean /= x.length;
    if (Math.abs(mean) > 1e-3 * pk) ++dc;
    // (a player's strokes differ: one may stray a little, and the note is in tune if its strokes are in the middle)
    let c = centsOf(x, key);
    if (Math.abs(c) > Math.abs(stray[0])) stray = [c, key];
    if (Math.abs(c) > 1.5) c = await middle(preset, key, vel);
    if (Math.abs(c) > Math.abs(worst[0])) worst = [c, key];
    tail = Math.max(tail, rmsDb(x, 2.0, 2.2) - 20 * Math.log10(pk));
  }
  const name = preset;
  check(name + ': finite', nan === 0, `${n} notes, ${nan} with a sample not a number`);
  check(name + ': under full scale', loud === 0, `the loudest peak ${peak.toFixed(3)}`);
  check(name + ': no DC', dc === 0, `${dc} of ${n} notes with a mean over 1/1000 of the peak`);
  check(name + ': in tune', Math.abs(worst[0]) < 3, `the worst ${worst[0].toFixed(2)} cents (key ${worst[1]}), ${n} notes`);
  check(name + ': no stroke far out', Math.abs(stray[0]) < 6, `the farthest of ${n} ${stray[0].toFixed(2)} cents (key ${stray[1]})`);
  check(name + ': silent after the release', tail < -80, `the loudest 0.8 s after a note off: ${tail.toFixed(1)} dB under the note's peak`);
}

// 2. Harder is louder and brighter
for (const [preset, lo, hi] of MODELS) {
  const key = Math.round((lo + hi) / 2) - 6, got = [];
  for (const [, vel] of DYN) { const x = await play({ preset, notes: [{ t: 0, key, vel, off: 1 }], secs: 1.2 }); got.push([rmsDb(x, 0, 0.5), centroid(x)]); }
  check(preset + ': louder and brighter played harder', got[0][0] < got[1][0] && got[1][0] < got[2][0] && got[0][1] < got[2][1],
    got.map(([l, c], i) => `${DYN[i][0]} ${l.toFixed(1)} dB ${c.toFixed(0)} Hz`).join(', '));
}

// 3. No click at the note off: a long note, a short one and one let go 30 ms in, at pp, mf and ff, in the middle of
// each model's range and low in it, measured as the winds are (tools/wind_measure.mjs releaseClick: the sharpest corner
// of the wave after the note off, and its share over 5 kHz, each against the note's own while it sounded). The bound:
// 6 dB on each, as the winds' and the brass's
{
  // (where one note of a player's is over it, twelve of them are heard: the mean is held to the bound, and no one of them may be 4 dB over)
  const worst = [], strays = [];
  for (const [preset, lo, hi] of MODELS) for (const key of [lo + 5, Math.round((lo + hi) / 2)]) {
    const got = {};
    for (const [dyn, vel] of DYN) for (const [len, off] of [['long', /Muted/.test(preset) ? 0.15 : 1.2], ['short', 0.3], ['inattack', 0.03]]) { // (a muted string is gone long before 1.2 s)
      const x = await play({ preset, notes: [{ t: 0, key, vel, off }], secs: off + 0.6 });
      const c = releaseClick(x, sr, { tOff: off, ref: got[dyn + 'long'] });
      got[dyn + len] = c;
      const highs = c => (c.riseDb > -20 ? c.hfDb : -99), of = `${preset} ${key} ${dyn} ${len}`;
      if (c && (c.jumpDb >= 6 || highs(c) >= 6)) {
        const each = off + 1.6, at = Array.from({ length: 12 }, (_, i) => i * each), y = await play({ preset, notes: at.map(t => ({ t, key, vel, off: t + off })), secs: 12 * each });
        const all = at.map(t => releaseClick(y.subarray(Math.round(t * sr), Math.round((t + off + 0.6) * sr)), sr, { tOff: off, ref: got[dyn + 'long'] })).filter(Boolean), mid = f => all.reduce((a, c) => a + f(c), 0) / all.length;
        worst.push([of, mid(c => c.jumpDb), mid(highs)]); strays.push([of, Math.max(...all.map(c => Math.max(c.jumpDb, highs(c))))]);
      } else if (c) worst.push([of, c.jumpDb, highs(c)]);
      if (c && process.env.REL_DEBUG) console.log(preset, key, dyn, len, c.jumpDb, c.hfDb, c.riseDb, c.decayMs);
    }
  }
  const wj = worst.reduce((a, b) => (b[1] > a[1] ? b : a)), wh = worst.reduce((a, b) => (b[2] > a[2] ? b : a));
  check('no release far from the rest', strays.every(([, d]) => d < 10), strays.map(([w, d]) => `${w} ${d.toFixed(1)} dB`).join(', ') || 'none over the bound');
  check('no click at the release', wj[1] < 6 && wh[2] < 6, `${worst.length} releases, the sharpest corner ${wj[1]} dB (${wj[0]}), the most highs ${wh[2]} dB (${wh[0]})`);
}

// 4. A note repeated is not the same twice (the seed varies the hand: level, the pluck's place and corner, the angle).
// Not from 0 s: a patch just loaded takes 0.3 s to glide to its own level
for (const [preset, lo, hi] of MODELS) {
  const key = Math.round((lo + hi) / 2), x = await play({ preset, notes: [{ t: 0.5, key, off: 1 }, { t: 1.5, key, off: 2 }], secs: 2.5 });
  const at = t => x.subarray(Math.round(t * sr), Math.round((t + 0.4) * sr)), a = at(0.5), b = at(1.5);
  let same = 0, diff = 0; for (let i = 0; i < a.length; ++i) { if (a[i] === b[i]) ++same; diff += (a[i] - b[i]) ** 2; }
  const rel = 10 * Math.log10(diff / a.reduce((s, v) => s + v * v, 0));
  check(preset + ': a repeated note varies', same < a.length / 2 && rel > -60 && rel < 0, `the second against the first: ${rel.toFixed(1)} dB of difference`);
}

// 5. Six strings strummed: E major and G major, down 15 ms apart, ff: finite, under full scale, silent after
for (const preset of ['Nylon guitar, model', 'Steel guitar, model', 'Electric guitar, model']) {
  for (const chord of [[40, 47, 52, 56, 59, 64], [43, 47, 50, 55, 59, 67]]) {
    const x = await play({ preset, notes: chord.map((key, i) => ({ t: 0.015 * i, key, vel: 112, off: 2 })), secs: 3 });
    const pk = peakOf(x);
    check(`${preset}: six strings at once (${chord.join(' ')})`, x.every(Number.isFinite) && pk < 1 && rmsDb(x, 2.8, 3) - 20 * Math.log10(pk) < -80,
      `peak ${pk.toFixed(3)}, ${(rmsDb(x, 2.8, 3) - 20 * Math.log10(pk)).toFixed(1)} dB 0.8 s after`);
  }
}

// 6. NECK: up the neck a note moves to a lower string, thicker and darker (the same pitch)
{
  const x0 = await play({ preset: 'Steel guitar, model', notes: [{ t: 0, key: 64, vel: 80, off: 1 }], secs: 1.2 });
  const x1 = await play({ preset: 'Steel guitar, model', op: { posZ: 100 }, notes: [{ t: 0, key: 64, vel: 80, off: 1 }], secs: 1.2 });
  const c0 = centroid(x0), c1 = centroid(x1);
  check('NECK: up the neck is darker', c1 < c0 && Math.abs(centsOf(x1, 64)) < 3, `E4 open ${c0.toFixed(0)} Hz, up the neck ${c1.toFixed(0)} Hz, ${centsOf(x1, 64).toFixed(2)} cents`);
}

// 7. Articulations (pass two): a string is one voice. (a) A note plucked again on the string sounding stops the old
// one (the sum after the second pluck is the second note alone), where on another string both ring; (b) a hammer-on
// (a note held, the next on the same string within reach, overlapping): the pitch moves with no new pluck (no new
// attack: the 30 ms after it quieter than a pluck's); (c) a slide (a glide) on a fretted string passes each fret, in
// tune at each, on the upright smoothly; (d) a palm mute (DECAY low): the highs gone fast and the note short
{
  // the fundamental's track: each 10 ms, a 43 ms frame's spectral peak between lo and hi Hz (parabolic), the frame's
  // middle at the time given
  const f0 = (x, lo, hi) => {
    const N = 1 << 15, W = 2048, out = [];
    for (let t = 0; t * sr + W / 2 < x.length; t += 0.01) {
      const a = Math.round(t * sr) - W / 2, re = new Float64Array(N), im = new Float64Array(N);
      for (let i = 0; i < W; ++i) re[i] = (x[a + i] ?? 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (W - 1)));
      fft(re, im); const p = i => Math.log(re[i] ** 2 + im[i] ** 2 + 1e-30);
      let best = Math.ceil(lo * N / sr); for (let i = best; i <= Math.floor(hi * N / sr); ++i) if (p(i) > p(best)) best = i;
      const d = 0.5 * (p(best - 1) - p(best + 1)) / (p(best - 1) - 2 * p(best) + p(best + 1) || 1);
      out.push((best + d) * sr / N);
    }
    return out;
  };
  for (const preset of ['Nylon guitar, model', 'Electric guitar, model', 'Finger bass, model']) {
    const name = preset, top = /bass/i.test(preset) ? 43 : 65, under = /bass/i.test(preset) ? 38 : 59;
    // (a) the top string (on the guitars at its first fret: an open E4 is also the low E's 4th partial and the A's 3rd,
    // and those strings, which nobody stopped, rightly ring on at its pitch), then seven frets up on it (out of a slur's reach), or the next string down: the first
    // note's fundamental (its level by a 0.2 s DFT at its frequency) from 0.8 s on against the same note alone
    const tone = (x, f, a, b) => { let re = 0, im = 0, n = 0; for (let i = Math.round(a * sr); i < Math.round(b * sr); ++i, ++n) { re += x[i] * Math.cos(2 * Math.PI * f * i / sr); im += x[i] * Math.sin(2 * Math.PI * f * i / sr); } return 20 * Math.log10(Math.hypot(re, im) / n + 1e-30); };
    const first = await play({ preset, notes: [{ t: 0, key: top, vel: 100, off: 2 }], secs: 2 });
    const same = await play({ preset, notes: [{ t: 0, key: top, vel: 100, off: 2 }, { t: 0.6, key: top + 7, vel: 100, off: 2 }], secs: 2 });
    const cross = await play({ preset, notes: [{ t: 0, key: top, vel: 100, off: 2 }, { t: 0.6, key: under, vel: 100, off: 2 }], secs: 2 });
    const ref = tone(first, hz(top), 0.8, 1.0), dSame = tone(same, hz(top), 0.8, 1.0) - ref, dCross = tone(cross, hz(top), 0.8, 1.0) - ref;
    check(`${name}: a string plucked again stops its old note; another string rings on`, dSame < -20 && Math.abs(dCross) < 3, `the first note's fundamental 0.2 s after: plucked again on its string ${dSame.toFixed(1)} dB, a note on another string ${dCross.toFixed(1)} dB`);
    if (/nylon/i.test(preset)) { // (and the open E4: what the low E and the A picked up of it, no more: with the struck string's part left in them it was -9.5 dB)
      const e = await play({ preset, notes: [{ t: 0, key: 64, vel: 100, off: 2 }], secs: 1.1 });
      const again = await play({ preset, notes: [{ t: 0, key: 64, vel: 100, off: 2 }, { t: 0.6, key: 71, vel: 100, off: 2 }], secs: 1.1 });
      const d = tone(again, hz(64), 0.8, 1.0) - tone(e, hz(64), 0.8, 1.0);
      check(`${name}: the strings that answer keep only what they picked up`, d < -12 && d > -40, `an open E4 0.2 s after its string is plucked again: ${d.toFixed(1)} dB`);
    }
    // (b) a hammer-on: a held note, two frets up on the same string 0.4 s later, held over it
    const lo = top - 4, hiK = top - 2;
    // (eight of each: a player's plucks differ by a few dB, his hammers hardly)
    const eight = Array.from({ length: 8 }, (_, i) => i * 2.4), go = off => play({ preset, notes: eight.flatMap(t => [{ t, key: lo, vel: 100, off: t + off }, { t: t + 0.4, key: hiK, vel: 100, off: t + 1.2 }]), secs: 8 * 2.4 });
    const hams = await go(1.2), plks = await go(0.38), ham = hams.subarray(0, Math.round(1.4 * sr)), mean = f => eight.reduce((a, t) => a + f(t), 0) / 8;
    const tr = f0(ham, hz(lo) * 0.9, hz(hiK) * 1.1), at = Math.round(0.7 / 0.01), want = hz(hiK);
    const inTune = Math.abs(1200 * Math.log2(tr[at] / want)) < 30, attH = mean(t => rmsDb(hams, t + 0.4, t + 0.43) - rmsDb(hams, t + 0.33, t + 0.39)), attP = mean(t => rmsDb(plks, t + 0.4, t + 0.43) - rmsDb(plks, t + 0.33, t + 0.37));
    check(`${name}: a hammer-on moves the pitch with no new pluck`, inTune && attH < attP - 3, `at 0.7 s ${tr[at].toFixed(1)} Hz for ${want.toFixed(1)}; the 30 ms after it ${attH.toFixed(1)} dB on the note before, a pluck's ${attP.toFixed(1)} dB`);
    // (d) palm mute: DECAY 0 against 50, the level 0.5 s in and the brightness
    const open = await play({ preset, notes: [{ t: 0, key: top - 7, vel: 100, off: 1 }], secs: 1.1 });
    const mute = await play({ preset, op: { damp: 0 }, notes: [{ t: 0, key: top - 7, vel: 100, off: 1 }], secs: 1.1 });
    const dl = (rmsDb(mute, 0.5, 0.7) - rmsDb(mute, 0, 0.05)) - (rmsDb(open, 0.5, 0.7) - rmsDb(open, 0, 0.05)), cOpen = centroid(open), cMute = centroid(mute);
    check(`${name}: a palm mute is short and dark`, dl < -15 && cMute < cOpen, `0.5 s in ${dl.toFixed(1)} dB under the open note's fall, ${cMute.toFixed(0)} Hz against ${cOpen.toFixed(0)} Hz`);
  }
  // (c) a slide, A2 to C#3 up the A string (a glide of 300 ms): the fundamental by 10 ms frames passes the frets between
  for (const [preset, steps] of [['Nylon guitar, model', true], ['Upright bass, model', false]]) {
    const k0 = /upright/i.test(preset) ? 33 : 45, k1 = k0 + 4;
    const x = await play({ preset, patchOver: { glide: 300 }, notes: [{ t: 0, key: k0, vel: 100, off: 1.5 }, { t: 0.4, key: k1, vel: 100, off: 1.5 }], secs: 1.6 });
    const trk = f0(x, hz(k0) * 0.9, hz(k1) * 1.1), tr = trk.slice(Math.round(0.42 / 0.01), Math.round(0.75 / 0.01)).map(f => 12 * Math.log2(f / hz(k0)));
    const between = tr.filter(s => s > 0.5 && s < 3.5), onFret = between.filter(s => Math.abs(s - Math.round(s)) < 0.2).length;
    const end = 12 * Math.log2(trk[Math.round(1.0 / 0.01)] / hz(k0));
    const ok = Math.abs(end - 4) < 0.3 && between.length >= 2 && (steps ? onFret >= 0.7 * between.length : true);
    check(`${preset}: a slide ${steps ? 'passes each fret' : 'is smooth'}`, ok, `${between.length} frames between, ${onFret} on a fret; at 1 s ${end.toFixed(2)} semitones up`);
  }
}

// 8. The cost of a voice, against the piano's (the wasm, this machine; reported: a busy machine reads high)
{
  // (the least of three: what else the machine does only ever adds)
  const cost = async (preset, key) => Math.min(await once(preset, key), await once(preset, key), await once(preset, key));
  const once = async (preset, key) => {
    const t0 = process.hrtime.bigint();
    await play({ preset, notes: [{ t: 0, key, vel: 80, off: 9.5 }], secs: 10 });
    const t1 = process.hrtime.bigint();
    await play({ preset, notes: [], secs: 10 });
    return Number(t1 - t0 - (process.hrtime.bigint() - t1)) / (10 * sr); // (ns a sample, the empty engine's taken off)
  };
  const piano = await cost('Grand piano, model', 52), got = [];
  for (const [preset, lo] of MODELS) got.push([preset, await cost(preset, lo + 12)]);
  results.push(['cost', `ns a sample a voice (a held note, 10 s): ${got.map(([n, c]) => `${n} ${c.toFixed(0)}`).join(', ')}; MODEL GRAND ${piano.toFixed(0)}`]);
  assert(got.every(([, c]) => c < 2 * Math.max(piano, 20)), 'a guitar costs no more than twice the piano');
}

for (const [what, detail] of results) console.log(`ok  ${what}: ${detail}`);
