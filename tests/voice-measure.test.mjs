// VOICE MEASURE's own proof (tools/voice_measure.mjs): synthetic voices whose answers are known, measured within
// tolerances. A harmonic tone with a known vibrato, tilt and level modulation; known jitter; known formants (an impulse
// train through known resonators); pulsed noise against steady noise at a known HNR; a known transition and scoop.
//   node tests/voice-measure.test.mjs
import { measure, track, cycles, jitter, periodAverage, formantsOf, vibrato, transitions, edges, harmonicMeasures } from '../tools/voice_measure.mjs';

let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const near = (x, want, tol, what) => check(Number.isFinite(x) && Math.abs(x - want) <= tol, `${what}: ${Number.isFinite(x) ? Math.round(x * 1000) / 1000 : x} (want ${want} +- ${tol})`);
const SR = 44100;
let seed = 7;
const rand = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed / 4294967296; };
const gauss = () => { let s = 0; for (let i = 0; i < 12; ++i) s += rand(); return s - 6; };

/**
 * A voice: f0(t) (Hz, a function), each harmonic's amplitude amp(h, t, f0) (linear), period-by-period jitter (the f0 of
 * each period times 1 + jit * N(0,1)), an amplitude envelope env(t). Phase accumulated a sample at a time; the period's
 * jitter applied at each wrap.
 */
function voice({ dur, f0, amp, jit = 0, env = () => 1, H = 30 }) {
  const n = Math.round(dur * SR), x = new Float32Array(n);
  let ph = 0, j = 1;
  for (let i = 0; i < n; ++i) {
    const t = i / SR, f = f0(t) * j;
    let s = 0;
    for (let h = 1; h <= H && h * f < SR / 2 - 500; ++h) s += amp(h, t, f) * Math.sin(2 * Math.PI * h * ph);
    x[i] = s * env(t);
    ph += f / SR;
    if (ph >= 1) { ph -= 1; j = 1 + jit * gauss(); }
  }
  return x;
}
const fade = (dur, a = 0.05) => t => Math.min(1, t / a, (dur - t) / a);

// 1. vibrato, tilt, H1-H2, and the level moving with the pitch
{
  const dur = 4, rate = 5.5, ext = 50;
  const f0 = t => 200 * 2 ** (ext / 1200 * Math.sin(2 * Math.PI * rate * t));
  // harmonics falling 12 dB an octave (1 / h^2); the level 3 dB peak to peak, up with the pitch
  const x = voice({ dur, f0, amp: h => 1 / (h * h), env: t => fade(dur)(t) * 10 ** (1.5 / 20 * Math.sin(2 * Math.PI * rate * t)) });
  const S = measure(x, SR).summary, N = S.steady, v = N.vibrato;
  near(N.f0, 200, 2, 'vibrato tone: f0 (Hz)');
  check(v.present, 'vibrato tone: a vibrato found');
  near(v.rate, rate, 0.15, 'vibrato rate (Hz)');
  near(v.rateCycles, rate, 0.2, 'vibrato rate, cycle by cycle (Hz)');
  near(v.extent, ext, 6, 'vibrato extent (cents, half peak to peak)');
  check(v.rateCvPct < 5 && v.extentCvPct < 8, `a regular vibrato reads regular: rate CV ${v.rateCvPct.toFixed(1)} %, extent CV ${v.extentCvPct.toFixed(1)} %`);
  near(v.level.depth, 3, 0.8, 'level with the vibrato (dB peak to peak)');
  near(Math.abs(v.level.phaseDeg), 0, 25, 'level in phase with the pitch (degrees)');
  near(N.tiltDbOct, -12, 1.5, 'tilt (dB an octave)');
  near(N.h1h2, 12.04, 1, 'H1-H2 (dB; 1 / h^2: 12 dB)');
  check(N.jitterLocalPct < 0.5, `no jitter reads under 0.5 %: ${N.jitterLocalPct} %`);
}

// 2. an irregular vibrato reads irregular
{
  const dur = 4;
  let ph = 0, r = 5.5, e = 50, last = 0;
  const steps = [];
  for (let t = 0; t < dur; t += 1 / SR) { if (t - last > 0.18) { r = 5.5 * (1 + 0.15 * gauss()); e = 50 * (1 + 0.3 * gauss()); last = t; } steps.push([r, e]); }
  const cents = new Float64Array(steps.length);
  steps.forEach(([rr, ee], i) => { ph += rr / SR; cents[i] = ee * Math.sin(2 * Math.PI * ph); });
  const x = voice({ dur, f0: t => 200 * 2 ** (cents[Math.min(cents.length - 1, Math.round(t * SR))] / 1200), amp: h => 1 / (h * h), env: fade(dur) });
  const v = measure(x, SR).summary.steady.vibrato;
  check(v.rateCvPct > 8 && v.extentCvPct > 15, `an uneven vibrato reads uneven: rate CV ${v.rateCvPct.toFixed(1)} %, extent CV ${v.extentCvPct.toFixed(1)} %`);
}

// 3. jitter: each period's f0 off by 1 % (SD); the local jitter of such periods is 1 % x 2 / sqrt(pi) = 1.13 %
{
  const dur = 3, x = voice({ dur, f0: () => 150, amp: h => 1 / h, jit: 0.01, env: fade(dur) });
  const N = measure(x, SR).summary.steady;
  near(N.jitterLocalPct, 1.13, 0.25, 'jitter local (%)');
}

// 4. formants: an impulse train at 120 Hz through four known resonators
{
  const F = [700, 1220, 2600, 3500], B = [80, 90, 120, 150], dur = 1.5, n = Math.round(dur * SR);
  let y = new Float64Array(n);
  for (let i = 0; i < n; i += Math.round(SR / 120)) y[i] = 1;
  for (let k = 0; k < 4; ++k) {
    const r = Math.exp(-Math.PI * B[k] / SR), c = 2 * r * Math.cos(2 * Math.PI * F[k] / SR), out = new Float64Array(n);
    for (let i = 0; i < n; ++i) out[i] = y[i] + c * (out[i - 1] || 0) - r * r * (out[i - 2] || 0);
    y = out;
  }
  const fr = formantsOf(y.subarray(SR * 0.5, SR * 0.5 + Math.round(0.04 * SR)), SR);
  for (let k = 0; k < 3; ++k) near(fr[k]?.f, F[k], F[k] * 0.05, `F${k + 1} by LPC (Hz)`);
  const S = measure(Float32Array.from(y), SR).summary.steady;
  near(S.formants[0].f, 700, 50, 'F1 over the steady part (Hz; LPC leans toward the nearest harmonic, 720)');
  near(S.formants[1].f, 1220, 60, 'F2 over the steady part (Hz)');
  check(S.formants[0].bw < 250, `F1's bandwidth narrow: ${S.formants[0].bw} Hz`);
}

// 5. noise: a pulse-like tone with noise at a known HNR, the noise steady or gated to a fifth of each cycle
{
  const dur = 3, f0 = 160, H = 40, n = Math.round(dur * SR);
  const tone = voice({ dur, f0: () => f0, amp: h => 1 / h, H });
  let pt = 0; for (let i = SR; i < 2 * SR; ++i) pt += tone[i] * tone[i]; pt /= SR;
  const mk = gated => {
    const x = Float32Array.from(tone), g = new Float64Array(n);
    let pg = 0;
    for (let i = 0; i < n; ++i) { const ph = (i * f0 / SR) % 1; g[i] = gated ? (ph < 0.2 ? 1 : 0) : 1; pg += g[i] * g[i]; }
    pg /= n;
    const k = Math.sqrt(pt / 10 ** (20 / 10) / pg); // HNR 20 dB
    for (let i = 0; i < n; ++i) x[i] += k * g[i] * gauss();
    return x;
  };
  const steady = measure(mk(false), SR).summary.steady, pulsed = measure(mk(true), SR).summary.steady;
  near(steady.hnrDb, 20, 2.5, 'HNR of a tone with steady noise 20 dB under it (dB)');
  near(pulsed.hnrDb, 20, 2.5, 'HNR with the same noise pulsed (dB)');
  check(steady.noisePulse < 1.5, `steady noise reads steady: pulse ratio ${steady.noisePulse}`);
  check(pulsed.noisePulse > 2.5, `noise gated to a fifth of the cycle reads pulsed: pulse ratio ${pulsed.noisePulse}`);
  // the periodic part of a sawtooth-like tone is an impulse each cycle: its high band is concentrated
  check(steady.excitation > 2, `a phase-aligned tone's excitation is sharp: ${steady.excitation}`);
  // the same harmonics in scattered phases are not
  const scat = voice({ dur, f0: () => f0, amp: h => 1 / h, H });
  const ph = Array.from({ length: H + 1 }, (_, h) => -Math.PI * h * h / H);
  const sc = new Float32Array(n);
  for (let i = 0; i < n; ++i) { let s = 0; const p = i * f0 / SR; for (let h = 1; h <= H; ++h) s += Math.sin(2 * Math.PI * h * p + ph[h]) / h; sc[i] = s; }
  const S2 = measure(sc, SR).summary.steady;
  check(S2.excitation < steady.excitation - 0.6, `harmonics in chirp phases read less sharp: ${S2.excitation} against ${steady.excitation}`);
  void scat;
}

// 6. a transition: 220 to 262 Hz (300 cents), a logistic whose 20..80 % takes 100 ms; and a scoop of 100 cents at the onset
{
  const dur = 2, T = 1.0, k = Math.log(4) * 2 / 0.1; // (logistic: 20 % to 80 % in 2 ln 4 / k)
  const cents = t => 300 / (1 + Math.exp(-k * (t - T))) - 100 * Math.exp(-(t - 0.05) / 0.04) * (t > 0.05 ? 1 : 0);
  const x = voice({ dur, f0: t => 220 * 2 ** (cents(t) / 1200), amp: h => 1 / (h * h), env: t => t < 0.05 ? 0 : fade(dur - 0.05)(t - 0.05) });
  const S = measure(x, SR).summary;
  check(S.transitions?.n === 1, `one transition found: ${S.transitions?.n}`);
  near(S.transitions?.ms, 100, 20, 'transition 20..80 % (ms)');
  near(S.transitions?.shape, 2.12, 0.3, 'a logistic reads as an S: 5..95 % over 20..80 %');
  near(S.edges.scoopCents, -60, 25, 'scoop at the onset (cents; the first 15 ms, read through a 40 ms window)');
}

// 7. the singer's formant and SPR from known harmonic levels
{
  const L = Array.from({ length: 40 }, (_, i) => -6 * Math.log2(i + 1));
  L[12] = 0 - 3; // (13 x 220 = 2860 Hz, 3 dB under the strongest)
  const m = harmonicMeasures(L, 220);
  near(m.singersFormantDb, -3, 0.01, "singer's formant (dB re the strongest)");
  near(m.sprDb, -3, 0.01, 'singing power ratio (dB)');
}

console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
