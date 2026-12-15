// tools/wind_measure.mjs on synthetic notes whose answers are known: harmonic levels, the centroid, pitch and vibrato,
// the noise-to-harmonic ratio, the attack and the noise before the tone, the scoop, the envelope's cutoff, the
// brightness-loudness law and brassiness, pitch against level, and a WAV through readWav.
//   node tests/wind_measure.test.mjs
import assert from 'node:assert/strict';
import { analyse, cutoff, pool, readWav, writeWav, againstLevel, vibrato, fit } from '../tools/wind_measure.mjs';

const sr = 48000;
let seed = 12345;
const rand = () => { seed = (seed * 1103515245 + 12345) >>> 0; return seed / 2 ** 32; };
const gauss = () => { let u = 0; for (let i = 0; i < 12; ++i) u += rand(); return u - 6; };
const near = (x, want, tol, what) => assert(Math.abs(x - want) <= tol, `${what}: ${x}, want ${want} +- ${tol}`);

/** A note: f0(t) Hz, amps(t) the harmonics' amplitudes, gain(t), noise(t) a white noise's RMS. */
function note(secs, f0, amps, gain = () => 1, noise = () => 0) {
  const x = new Float32Array(Math.round(secs * sr));
  let ph = 0;
  for (let i = 0; i < x.length; ++i) {
    const t = i / sr, a = amps(t), g = gain(t);
    ph += 2 * Math.PI * f0(t) / sr;
    let s = 0;
    for (let h = 0; h < a.length; ++h) s += a[h] * Math.sin((h + 1) * ph);
    x[i] = g * s + noise(t) * gauss();
  }
  return x;
}

// 1. Harmonic levels and the centroid: a steady tone, harmonics 1/h in amplitude
{
  const A = Array.from({ length: 10 }, (_, h) => 0.3 / (h + 1));
  const { summary: s } = analyse(note(1, () => 220, () => A), sr, { f0: 220 });
  near(s.f0, 220, 0.2, 'f0');
  A.forEach((a, h) => near(s.harmonicsDb[h], 20 * Math.log10(a), 0.3, 'harmonic ' + (h + 1)));
  const want = A.reduce((t, a, h) => t + (h + 1) * a, 0) / A.reduce((t, a) => t + a, 0);
  near(s.centroid.harmonics, want, 0.05, 'centroid');
  assert(s.nhrDb < -60, 'a pure tone has no noise: ' + s.nhrDb);
  assert(s.vibrato.pitch.depth < 1, 'no vibrato: ' + s.vibrato.pitch.depth);
}

// 2. Vibrato: 5.5 Hz, 60 cents peak to peak in pitch, and the brightness moving with it
{
  const cents = t => 30 * Math.sin(2 * Math.PI * 5.5 * t);
  const x = note(2, t => 330 * 2 ** (cents(t) / 1200), t => { const b = 1 + 0.3 * Math.sin(2 * Math.PI * 5.5 * t); return [0.3, 0.15 * b, 0.1 * b * b, 0.05 * b ** 3]; });
  const { summary: s } = analyse(x, sr, { f0: 330 });
  near(s.vibrato.pitch.rate, 5.5, 0.1, 'vibrato rate');
  near(s.vibrato.pitch.depth, 60, 6, 'vibrato depth');
  near(s.vibrato.brightness.rate, 5.5, 0.15, 'brightness vibrato rate');
  assert(s.vibrato.brightness.depth > 0.1, 'the brightness moves: ' + s.vibrato.brightness.depth);
  // (and the vibrato reader alone, on a track with a known answer)
  const fr = Array.from({ length: 200 }, (_, i) => ({ t: i * 0.01, c: 10 * Math.sin(2 * Math.PI * 6 * i * 0.01) + 0.5 * i * 0.01 }));
  const v = vibrato(fr, f => f.c, 'cents');
  near(v.rate, 6, 0.05, 'vibrato() rate'); near(v.depth, 20, 1, 'vibrato() depth');
}

// 3. The noise-to-harmonic ratio: white noise 20 dB under the harmonics' power, and 10 dB
for (const want of [-20, -10]) {
  const A = [0.2, 0.1, 0.07, 0.05], pw = A.reduce((t, a) => t + a * a / 2, 0);
  const { summary: s } = analyse(note(1, () => 196, () => A, () => 1, () => Math.sqrt(pw * 10 ** (want / 10) * 24000 / 12000)), sr, { f0: 196 });
  // (the ratio is read from 20 Hz to 12 kHz: the noise's power in that band is half of all of it at 48 kHz)
  near(s.nhrDb, want, 1.5, 'NHR');
}

// 4. The attack: noise alone for 60 ms, then the tone rising over 40 ms, its pitch scooped up from 80 cents flat
{
  const x = note(1.2, t => 262 * 2 ** (-80 * Math.max(0, 1 - (t - 0.06) / 0.1) / 1200), () => [0.3, 0.15, 0.1, 0.05],
    t => t < 0.06 ? 0 : Math.min(1, (t - 0.06) / 0.04), t => t < 0.2 ? 0.02 : 0.001);
  const pre = new Float32Array(Math.round(0.1 * sr)), all = new Float32Array(pre.length + x.length);
  all.set(x, pre.length); // (100 ms of silence first)
  const { summary: s } = analyse(all, sr, { f0: 262 });
  near(s.attack.soundOnset, 0.1, 0.006, 'the sound begins');
  near(s.attack.toneOnset - 0.16, 0, 0.025, 'the tone begins');
  near(s.attack.noiseLeadMs, 60, 25, 'noise before the tone');
  // 10 % to 90 % of a linear rise of 40 ms: 32 ms (the 5 ms RMS window blurs it a little)
  near(s.attack.ms, 32, 6, 'attack time');
  assert(s.attack.scoopCents < -35, 'the scoop: ' + s.attack.scoopCents);
  assert(s.attack.settleMs > 40 && s.attack.settleMs < 140, 'settles: ' + s.attack.settleMs);
}

// 5. The cutoff: flat to 1 kHz, then falling 18 dB an octave (points in Hz and dB), and pooled over several notes
{
  const env = f => f < 1000 ? 0 : -18 * Math.log2(f / 1000);
  const pts = Array.from({ length: 40 }, (_, h) => [(h + 1) * 150, env((h + 1) * 150)]);
  const c = cutoff(pts);
  near(c.knee, 1000, 60, 'knee'); near(c.below, 0, 1, 'slope below'); near(c.above, -18, 1, 'slope above');
  const sums = [110, 165, 247, 370].map(f0 => ({ f0, harmonicsDb: Array.from({ length: 30 }, (_, h) => env((h + 1) * f0) - 6) }));
  const p = pool(sums);
  near(p.knee, 1000, 120, 'pooled knee'); near(p.above, -18, 2, 'pooled slope above');
}

// 6. Against level: a linear horn's spectrum (fixed shape, a gain ramp) has every slope 1 and the centroid still;
//    a steepening wave (harmonic n ~ a^n) has slope n; a brightening tone's centroid rises; a tone going flat when loud
{
  const ramp = t => 0.02 + 0.9 * t / 2;
  const lin = analyse(note(2, () => 233, () => [0.3, 0.2, 0.1, 0.08, 0.05, 0.03], ramp), sr, { f0: 233 });
  const L = againstLevel(lin.frames.filter(f => f.amps && f.voiced));
  assert(L.levelRangeDb > 20, 'the level moves: ' + L.levelRangeDb);
  for (const q of L.brassiness.slopes.slice(0, 5)) near(q.slope, 1, 0.05, 'linear slope ' + q.n);
  near(L.centroidPer10dB.harmonics, 0, 0.05, 'no brightening');
  const steep = analyse(note(2, () => 233, t => Array.from({ length: 8 }, (_, h) => 0.5 * ramp(t) ** (h + 1) / (h + 1))), sr, { f0: 233 });
  const B = againstLevel(steep.frames.filter(f => f.amps && f.voiced));
  for (const q of B.brassiness.slopes.slice(0, 5)) near(q.slope, q.n, 0.15, 'steepening slope ' + q.n);
  near(B.brassiness.rise, 1, 0.2, 'brassiness rise');
  assert(B.centroidPer10dB.harmonics > 0.1, 'brighter when louder: ' + B.centroidPer10dB.harmonics);
  // flat as it gets loud: -10 cents a 10 dB
  const flat = analyse(note(2, t => 300 * 2 ** (-(20 * Math.log10(ramp(t) / 0.02)) / 1200), () => [0.3, 0.1], ramp), sr, { f0: 300 });
  const F = againstLevel(flat.frames.filter(f => f.amps && f.voiced));
  near(F.centsPer10dB.cents, -10, 1, 'cents a 10 dB');
}

// 7. A WAV out and in, and a breath curve's table
{
  const x = note(0.5, () => 440, () => [0.5]);
  const back = readWav(writeWav(sr, x));
  assert.equal(back.sr, sr); assert.equal(back.data.length, x.length);
  assert(Math.abs(back.data[1234] - x[1234]) < 1e-7);
  const b16 = Buffer.alloc(44 + 4); b16.write('RIFF', 0); b16.write('WAVEfmt ', 8); b16.writeUInt32LE(16, 16); b16.writeUInt16LE(1, 20);
  b16.writeUInt16LE(1, 22); b16.writeUInt32LE(32000, 24); b16.writeUInt16LE(16, 34); b16.write('data', 36); b16.writeUInt32LE(4, 40);
  b16.writeInt16LE(16384, 44); b16.writeInt16LE(-32768, 46);
  const r = readWav(b16);
  assert.deepEqual([r.sr, r.data[0], r.data[1]], [32000, 0.5, -1]);
  near(fit([0, 1, 2], [1, 3, 5]).b, 2, 1e-12, 'fit');
}
console.log('wind_measure: all good');
