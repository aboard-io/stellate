// tools/piano_measure.mjs on signals whose answers are known.
import assert from 'node:assert/strict';
import { analyse, readWav, writeWav, fitB, onsetAndAttack, brightness, knock } from '../tools/piano_measure.mjs';

const rate = 48000;
let seed = 7;
const noise = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 2147483648 - 1; };
const near = (got, want, tol, what) => assert(Math.abs(got - want) <= tol, `${what}: ${got} against ${want} (within ${tol})`);

// A stiff string's partials: f_n = n f0 sqrt(1 + B n^2), losses sigma_n = b1 + b3 w_n^2, levels 1/n.
function stiff({ f0, B, n = 30, seconds = 3, b1 = 0.8, b3 = 2e-8, attackS = 0 }) {
  const x = new Float64Array(Math.round(seconds * rate)), lead = 480;
  for (let k = 1; k <= n; ++k) {
    const f = k * f0 * Math.sqrt(1 + B * k * k);
    if (f > 0.45 * rate) break;
    const w = 2 * Math.PI * f, sigma = b1 + b3 * w * w;
    for (let i = lead; i < x.length; ++i) {
      const t = (i - lead) / rate, ramp = attackS ? Math.min(1, t / attackS) : 1;
      x[i] += ramp * Math.exp(-sigma * t) * Math.sin(w * t) / k * 0.3;
    }
  }
  return { x, lead, sigma: k => b1 + b3 * (2 * Math.PI * k * f0 * Math.sqrt(1 + B * k * k)) ** 2 };
}

// 1. f0 and B from the partials, and each partial's decay (dB/s = -20 log10(e) sigma).
for (const [f0, B] of [[65.41, 1.5e-4], [261.63, 4e-4], [1046.5, 2.5e-3]]) {
  const { x, sigma } = stiff({ f0, B });
  const r = analyse(x, rate, { f0: f0 * 1.003 });
  near(r.f0, f0, f0 * 2e-4, `f0 at ${f0}`);
  near(r.B, B, B * 0.05, `B at ${f0}`);
  assert(r.rmsCents < 0.2, 'residual ' + r.rmsCents);
  for (const p of r.partials.slice(0, 8)) {
    const want = -20 * Math.LOG10E * sigma(p.n);
    near(p.early, want, Math.max(0.6, 0.04 * -want), `early decay of partial ${p.n} at ${f0}`);
    if (want > -60) near(p.late, want, Math.max(0.6, 0.04 * -want), `late decay of partial ${p.n} at ${f0}`);
    assert.equal(p.beat, null, `no beat on partial ${p.n} at ${f0}`);
  }
  near(r.t60.late, 60 / (20 * Math.LOG10E * sigma(1)), 0.05 * 60 / (20 * Math.LOG10E * sigma(1)), 'T60 of the fundamental');
  console.log(`f0 ${f0}: ${r.f0} Hz, B ${r.B}, ${r.partialsFound} partials, rms ${r.rmsCents} cents`);
}
assert.equal(fitB([{ n: 1, f: 100 }, { n: 2, f: 200 }, { n: 3, f: 300 }]).B.toFixed(9), '0.000000000');

// 2. Two decays: a prompt part and a slow one. The early slope is the fast one's, the late the slow one's.
{
  const x = new Float64Array(4 * rate), f = 220;
  for (let i = 0; i < x.length; ++i) {
    const t = i / rate;
    x[i] = 0.5 * (Math.exp(-t / 0.08) + 0.005 * Math.exp(-t / 2)) * Math.sin(2 * Math.PI * f * t);
  }
  const p = analyse(x, rate, { f0: f }).partials[0];
  near(p.early, -20 * Math.LOG10E / 0.08, 12, 'prompt decay');
  near(p.late, -20 * Math.LOG10E / 2, 0.5, 'aftersound decay');
}

// 3. Beating: two strings 0.8 Hz apart, the second at half the level. Depth: 20 log10(1.5 / 0.5) = 9.5 dB.
{
  const x = new Float64Array(5 * rate);
  for (let i = 0; i < x.length; ++i) {
    const t = i / rate;
    x[i] = 0.3 * Math.exp(-0.3 * t) * (Math.sin(2 * Math.PI * 330 * t) + 0.5 * Math.sin(2 * Math.PI * 330.8 * t + 1));
  }
  const p = analyse(x, rate, { f0: 330 }).partials[0];
  near(p.beat.hz, 0.8, 0.05, 'beat rate');
  near(p.beat.depthDb, 9.5, 3, 'beat depth');
}

// 4. Attack: a linear rise over 10 ms reads 8 ms from 10 to 90 percent.
{
  const { x, lead } = stiff({ f0: 440, B: 5e-4, n: 8, attackS: 0.01, seconds: 1 });
  const a = onsetAndAttack(x, rate);
  near(a.attackMs, 8, 1, 'attack time');
  near(a.onset, lead, 12, 'onset');
}

// 5. Centroid: two equal sines at 500 and 1500 Hz centre on 1000 Hz.
{
  const x = new Float64Array(rate);
  for (let i = 0; i < x.length; ++i) x[i] = 0.2 * (Math.sin(2 * Math.PI * 500 * i / rate) + Math.sin(2 * Math.PI * 1500 * i / rate));
  const b = brightness(x, rate, 0);
  near(b.centroidHz, 1000, 25, 'centroid');
  near(b.bandsDb['250-1000'], -3, 0.3, 'band level');
}

// 6. Knock: partials plus a noise burst at -20 dB in the first 50 ms reads about -20 dB.
{
  const f0 = 196, freqs = [1, 2, 3, 4, 5, 6].map(n => n * f0 * Math.sqrt(1 + 3e-4 * n * n));
  const n = Math.round(0.052 * rate), x = new Float64Array(rate), s = new Float64Array(n), z = new Float64Array(n);
  for (let i = 0; i < x.length; ++i) freqs.forEach((f, k) => { x[i] += 0.2 / (k + 1) * Math.exp(-2 * i / rate) * Math.sin(2 * Math.PI * f * i / rate + k); });
  let ps = 0, pz = 0;
  for (let i = 0; i < n; ++i) { s[i] = x[i]; z[i] = noise(); ps += s[i] ** 2; pz += z[i] ** 2; }
  const g = Math.sqrt(ps / pz * 10 ** (-20 / 10));
  for (let i = 0; i < n; ++i) x[i] += g * z[i];
  const k = knock(x, rate, 0, freqs);
  near(k.knockDb, -20, 1.5, 'knock level');
  const quiet = knock(x.map((v, i) => i < n ? s[i] : v), rate, 0, freqs);
  assert(quiet.knockDb < -60, 'no knock without noise ' + quiet.knockDb);
}

// 7. Release: a key up at 1 s with a 60 dB/s damper reads -60 dB/s; a WAV round trip keeps the signal.
{
  const x = new Float64Array(2 * rate);
  for (let i = 0; i < x.length; ++i) {
    const t = i / rate, g = t < 1 ? Math.exp(-0.5 * t) : Math.exp(-0.5) * 10 ** (-60 * (t - 1) / 20);
    x[i] = 0.4 * g * Math.sin(2 * Math.PI * 261.63 * t);
  }
  const r = analyse(x, rate, { key: 60, release: 1 });
  near(r.release.broadbandDbPerS, -60, 3, 'release slope');
  near(r.release.fundamentalDbPerS, -60, 3, 'fundamental release slope');
  near(r.release.fall40S, 0.67, 0.05, 'time to fall 40 dB');
  const back = readWav(writeWav(x, rate));
  assert.equal(back.rate, rate);
  near(back.x[12345], x[12345], 1e-4, 'WAV round trip');
}
console.log('piano measure: ok');
