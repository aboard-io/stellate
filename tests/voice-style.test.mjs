// VOICE STYLE's own proof (tools/voice_style.mjs): synthetic singers whose habits are known, measured within tolerances.
// A note held straight and then given vibrato; scooped onsets and fall-offs; a run of fast notes against a wide vibrato;
// hard-tuned notes against natural ones; period doubling; a compressed level against a free one; a known spectrum; a
// creak before the tone.
//   node tests/voice-style.test.mjs
import { style, vibratoCourse, melisma } from '../tools/voice_style.mjs';
import { track } from '../tools/voice_measure.mjs';

let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };
const near = (x, want, tol, what) => check(Number.isFinite(x) && Math.abs(x - want) <= tol, `${what}: ${Number.isFinite(x) ? Math.round(x * 1000) / 1000 : x} (want ${want} +- ${tol})`);
const SR = 44100;
let seed = 11;
const rand = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed / 4294967296; };

/**
 * A voice from a pitch contour cents(t) (re A4; NaN: silence), harmonics falling 1/h (or amp(h)), an amplitude env(t);
 * every second period scaled by alt (period doubling). Phase accumulated a sample at a time.
 */
function voice({ dur, cents, amp = h => 1 / h, env = () => 1, alt = 1, H = 40 }) {
  const n = Math.round(dur * SR), x = new Float32Array(n);
  let ph = 0, per = 0, g = 1, on = 0;
  for (let i = 0; i < n; ++i) {
    const t = i / SR, c = cents(t);
    const target = Number.isFinite(c) ? 1 : 0;
    on += (target - on) * 0.002; // (a 10 ms fade in and out)
    const f = 440 * 2 ** ((Number.isFinite(c) ? c : 0) / 1200);
    let s = 0;
    for (let h = 1; h <= H && h * f < SR / 2 - 500; ++h) s += amp(h) * Math.sin(2 * Math.PI * h * ph);
    x[i] = 0.2 * s * env(t) * on * g;
    ph += f / SR;
    if (ph >= 1) { ph -= 1; per ^= 1; g = per ? alt : 1; }
  }
  return x;
}
const C3 = -2100, A3 = -1200; // (cents re A4)

// 1. straight, then vibrato: a 3 s note, straight for 1.5 s, then 5.5 Hz at +-40 cents
{
  const x = voice({ dur: 3.4, cents: t => t < 0.2 || t > 3.2 ? NaN : A3 + (t > 1.7 ? 40 * Math.sin(2 * Math.PI * 5.5 * (t - 1.7)) : 0) });
  const fr = track(x, SR, { fmin: 80, fmax: 800 }).filter(f => f.voiced);
  const v = vibratoCourse(fr);
  near(v.onsetS, 1.5, 0.15, 'late vibrato: onset (s)');
  near(v.extent, 40, 6, 'late vibrato: extent (cents)');
  near(v.rate, 5.5, 0.3, 'late vibrato: rate (Hz)');
  const S = style(x, SR, { fmin: 80, fmax: 800 }).summary;
  near(S.vibrato.onsetFrac, 0.5, 0.08, 'style: vibrato onset, share of the note');
  near(S.vibrato.lateShare, 1, 0, 'style: the note counted as late vibrato');
}
// a note with vibrato throughout: onset at once, not late
{
  const x = voice({ dur: 2.4, cents: t => t < 0.2 || t > 2.2 ? NaN : A3 + 50 * Math.sin(2 * Math.PI * 5 * t) });
  const S = style(x, SR, { fmin: 80, fmax: 800 }).summary;
  near(S.vibrato.onsetS, 0, 0.1, 'vibrato throughout: onset (s)');
  near(S.vibrato.extent, 50, 7, 'vibrato throughout: extent (cents)');
}

// 2. scooped onsets and fall-offs: four phrases, each starting 150 cents under (an exponential approach, 40 ms), each
// falling 400 cents over its last 150 ms
{
  const ph = [0.2, 1.4, 2.6, 3.8], len = 0.9;
  const cents = t => { for (const a of ph) if (t >= a && t < a + len) { const u = t - a, e = a + len - t; return A3 - 150 * Math.exp(-u / 0.04) - (e < 0.15 ? 400 * (1 - e / 0.15) : 0); } return NaN; };
  const S = style(voice({ dur: 5, cents }), SR, { fmin: 80, fmax: 800 }).summary;
  near(S.onsets.n, 4, 0, 'scoops: phrases');
  near(S.onsets.scoopCents, -110, 40, 'scoops: the first 15 ms against the note (cents)');
  near(S.onsets.fromBelow50, 1, 0, 'scoops: all from below');
  near(S.offsets.fallOff100, 1, 0, 'fall-offs: every phrase');
  check(S.offsets.endCents < -150, `fall-offs: the end ${S.offsets.endCents} cents under`);
}

// 3. a run: two phrases of eight notes at 8 a second (scales up and down, 30 ms glides), against a 1.6 s note with a
// +-100 cent vibrato (not a run)
{
  const steps = [0, 200, 400, 500, 700, 500, 400, 200, 0, 200, 400, 500];
  const cents = t => {
    if (t >= 0.2 && t < 1.7) { const u = (t - 0.2) * 8, k = Math.floor(u), f = u - k, a = steps[k], b = steps[Math.min(k + 1, steps.length - 1)]; return C3 + a + (f > 0.76 ? (b - a) * (f - 0.76) / 0.24 : 0); }
    if (t >= 2.0 && t < 3.6) return A3 + 100 * Math.sin(2 * Math.PI * 5.5 * t);
    return NaN;
  };
  const x = voice({ dur: 3.8, cents });
  const fr = track(x, SR, { fmin: 80, fmax: 800 });
  const m = melisma(fr);
  near(m.length, 1, 0, 'runs: one run found (the vibrato is not one)');
  if (m[0]) near(m[0].rate, 8, 1, 'runs: its rate (notes a second)');
}

// 4. tuning: hard-tuned notes (on the grid, flat, 5 ms steps) against natural ones (off by up to 25 cents, a slow
// wander of +-12 cents at 3 Hz, 80 ms glides)
{
  const mel = [0, 200, 400, 200, 700, 500, 400, 0], nd = 0.5;
  const tuned = t => { const k = Math.floor((t - 0.2) / nd); if (t < 0.2 || k >= mel.length) return NaN; const u = t - 0.2 - k * nd, prev = mel[Math.max(0, k - 1)]; return A3 + (u < 0.005 && k ? prev + (mel[k] - prev) * u / 0.005 : mel[k]); };
  const offs = [12, -20, 5, 25, -8, 18, -15, 3];
  const natural = t => { const k = Math.floor((t - 0.2) / nd); if (t < 0.2 || k >= mel.length) return NaN; const u = t - 0.2 - k * nd, prev = mel[Math.max(0, k - 1)] + offs[Math.max(0, k - 1)], cur = mel[k] + offs[k]; const w = Math.min(1, u / 0.08); return A3 + (k ? prev + (cur - prev) * (3 * w * w - 2 * w * w * w) : cur) + 12 * Math.sin(2 * Math.PI * 3 * t + k); };
  const T = style(voice({ dur: 4.4, cents: tuned }), SR, { fmin: 80, fmax: 800 }).summary.tuning;
  const N = style(voice({ dur: 4.4, cents: natural }), SR, { fmin: 80, fmax: 800 }).summary.tuning;
  check(T.inNoteSdCents < 2, `hard-tuned: in-note SD ${T.inNoteSdCents} cents (want under 2)`);
  check(T.gridShare10 > 0.95, `hard-tuned: share on the grid ${T.gridShare10} (want over 0.95)`);
  check(N.inNoteSdCents > 4, `natural: in-note SD ${N.inNoteSdCents} cents (want over 4)`);
  check(N.gridShare10 < 0.7, `natural: share on the grid ${N.gridShare10} (want under 0.7)`);
  check(T.transitionMs < N.transitionMs, `hard-tuned moves faster: ${T.transitionMs} ms against ${N.transitionMs}`);
}

// 5. period doubling: every second period at 0.3 of the amplitude (a subharmonic an octave down; the track takes the
// lower pitch) and at 0.7 (it keeps the upper), against none, and against a voice whose even harmonics are strong (a
// belt's H2 and H4: not a subharmonic)
{
  const cents = t => (t < 0.2 || t > 1.8 ? NaN : A3);
  const sub = o => style(voice({ dur: 2, cents, ...o }), SR, { fmin: 80, fmax: 800 }).summary.subharmonics;
  const D = sub({ alt: 0.3 }), D7 = sub({ alt: 0.7 }), P = sub({}), B = sub({ amp: h => (h === 2 || h === 4 ? 2 : 1) / h });
  near(D.alternationDb, -5.4, 2, 'doubled (0.3): Q / P, (0.35 / 0.65)^2 (dB)');
  check(D.over12Db > 0.8, `doubled (0.3): SHR ${D.alternationDb} dB, ${D.over12Db} of frames over -12`);
  near(D7.alternationDb, -15.1, 2.5, 'doubled (0.7): Q / P, (0.15 / 0.85)^2 (dB)');
  check(P.alternationDb < -25 && P.over12Db < 0.1, `plain: SHR ${P.alternationDb} dB, ${P.over12Db} of frames over -12`);
  check(B.alternationDb < -25 && B.over12Db < 0.1, `strong even harmonics: SHR ${B.alternationDb} dB, ${B.over12Db} of frames over -12`);
}

// 6. dynamics: phrases alternating 20 dB apart against the same 3 dB apart (a compressor's work)
{
  const cents = t => (t % 1 < 0.1 || t > 7.9 ? NaN : A3 + 300 * (Math.floor(t) % 2));
  const free = style(voice({ dur: 8, cents, env: t => (Math.floor(t) % 2 ? 0.1 : 1) }), SR, { fmin: 80, fmax: 800 }).summary.dynamics;
  const comp = style(voice({ dur: 8, cents, env: t => (Math.floor(t) % 2 ? 0.708 : 1) }), SR, { fmin: 80, fmax: 800 }).summary.dynamics;
  near(free.rangeDb, 20, 2, 'dynamics: the free range (dB)');
  near(comp.rangeDb, 3, 1.5, 'dynamics: the compressed range (dB)');
}

// 7. the spectrum: flat harmonics of 220 Hz to 5 kHz (4 under 1 kHz, 18 from 1 to 5): alpha 10 log10(18 / 4) = 6.5 dB
{
  const x = voice({ dur: 2, cents: t => (t < 0.2 || t > 1.8 ? NaN : 1200 * Math.log2(220 / 440)), amp: h => (h * 220 < 5000 ? 1 : 0) });
  const S = style(x, SR, { fmin: 80, fmax: 800 }).summary.spectrum;
  near(S.alphaLtas, 6.5, 0.8, 'spectrum: alpha ratio of the LTAS (dB)');
  near(S.alpha, 6.5, 0.8, 'spectrum: alpha ratio, frame by frame (dB)');
  near(S.h1h2, 0, 0.5, 'spectrum: H1-H2 (dB)');
}

// 8. creak before the tone: 150 ms of irregular pulses near 45 Hz, then a 220 Hz note; against the note alone
{
  const make = creak => {
    const n = Math.round(1.6 * SR), x = new Float32Array(n);
    if (creak) { let t = 0.25; while (t < 0.4) { const i = Math.round(t * SR); for (let j = 0; j < 400 && i + j < n; ++j) x[i + j] += 0.3 * Math.exp(-j / 60) * Math.sin(2 * Math.PI * 700 * j / SR); t += (1 / 45) * (0.85 + 0.3 * rand()); } }
    const v = voice({ dur: 1.6, cents: t => (t < 0.4 || t > 1.5 ? NaN : 1200 * Math.log2(220 / 440)) });
    for (let i = 0; i < n; ++i) x[i] += v[i];
    return x;
  };
  const W = style(make(true), SR, { fmin: 100, fmax: 800 }).summary.onsets, O = style(make(false), SR, { fmin: 100, fmax: 800 }).summary.onsets;
  near(W.creakShare, 1, 0, 'creak: found before the tone');
  near(O.creakShare, 0, 0, 'creak: none before a clean onset');
}

console.log(failures ? `${failures} FAILED` : 'all passed');
process.exit(failures ? 1 : 0);
