// THE UNISONS (docs/PIANO.md 9.15): what real grands share, read the same way from three recorded grands and from the
// model, key by key at mf. The owner heard THIRD GRAND's profile as "more real" than the reference's; these readings ask
// which of its differences carry that, a swapped group of tables at a time (PIANO_SWAP, Piano.cpp's fit build).
//   ring     partials 1 to 4 at 2.5-3.5 s against their own peak in the first 0.3 s, dB (the median): the aftersound
//   between  the energy between the partials against the energy in them at 1-2 s (a 1 s Blackman-Harris window,
//            partial bands +-max(6 Hz, 0.4 %), 30 Hz to 5 kHz), dB: what is not a clean line
//   noise    the same over the first 40 ms from the onset (Hann, partial bands +-30 Hz), dB: the strike's own noise
//   wobble   partials 1 to 6, the level less its quadratic trend over 1.5-5 s, rms dB (the median): decay irregularity
//   p2..p4   partials 2, 3 and 4 against partial 1, their peaks in the first 0.3 s, dB: the body of the note
//   centroid the spectral centroid of 0.05-0.5 s over partial 1's frequency
//
//   node tools/piano_real.mjs --set NAME --dir DIR [--keys 48,...] [--json OUT]
//   node tools/piano_real.mjs --model [--profile N] [--swap NAME,NAME] [--vel 80] [--keys ...] [--json OUT] [NAME=VALUE ...]
//   node tools/piano_real.mjs --table A.json B.json ...                            the medians over the keys, side by side
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { envelope } from './piano_string.mjs';
import { refRead, fft, findPartials, onsetAndAttack } from './piano_measure.mjs';
import { wobble } from './piano_beats.mjs';

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const keyOf = name => { const m = /^([A-G])(b|#)?(-?\d)$/.exec(name); return m ? 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === 'b' ? -1 : m[2] === '#' ? 1 : 0) : null; };
const med = a => { const s = a.filter(Number.isFinite).sort((p, q) => p - q); return s.length ? s[s.length >> 1] : NaN; };
const dB = p => 10 * Math.log10(Math.max(p, 1e-30));

// power spectrum of x[a .. a + n) under a window, zero padded to N
function power(x, a, n, N, win) {
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < n && a + i < x.length; ++i) {
    const u = i / (n - 1);
    const w = win === 'bh' ? 0.35875 - 0.48829 * Math.cos(2 * Math.PI * u) + 0.14128 * Math.cos(4 * Math.PI * u) - 0.01168 * Math.cos(6 * Math.PI * u) : 0.5 - 0.5 * Math.cos(2 * Math.PI * u);
    re[i] = x[a + i] * w;
  }
  fft(re, im);
  const P = new Float64Array(N / 2);
  for (let i = 0; i < N / 2; ++i) P[i] = re[i] * re[i] + im[i] * im[i];
  return P;
}
function between(P, df, fs, half, lo = 30, hi = 5000) {
  let inn = 0, out = 0;
  for (let i = Math.ceil(lo / df); i < Math.min(P.length, hi / df); ++i) {
    const f = i * df;
    if (fs.some(g => Math.abs(f - g) <= half(g))) inn += P[i]; else out += P[i];
  }
  return dB(out) - dB(inn);
}

export function readReal(x, rate, key) {
  const { onset } = onsetAndAttack(x, rate);
  const guess = 440 * 2 ** ((key - 69) / 12);
  const fp = findPartials(x, rate, onset, guess, { seconds: 1, maxPartials: 40, maxHz: 5000 });
  const f0 = fp.fit?.f0 ?? guess, B = fp.fit?.B ?? 0;
  const fs = [];
  for (let n = 1; ; ++n) { const pk = fp.parts.find(p => p.n === n), f = pk ? pk.f : n * f0 * Math.sqrt(1 + B * n * n); if (f > 5000) break; fs.push(f); }
  const out = { key };
  const peaks = [], rings = [], wob = [];
  for (let n = 1; n <= 6 && n <= fs.length; ++n) {
    const env = envelope(x, rate, onset, fs[n - 1], 0, 3.6, fs[n - 1] > 600 ? 100 : 25);
    if (!env) continue;
    const lv = Array.from(env.t, (t, i) => [t, 20 * Math.log10(Math.hypot(env.re[i], env.im[i]) + 1e-30)]);
    const pk = Math.max(...lv.filter(([t]) => t < 0.3).map(p => p[1])), late = lv.filter(([t]) => t >= 2.5 && t <= 3.5).map(p => p[1]);
    peaks[n] = pk;
    if (n <= 4 && late.length) rings.push(late.reduce((a, b) => a + b, 0) / late.length - pk);
    const w = wobble(x, rate, onset, fs[n - 1], 1.5, 5);
    if (w != null && w < 4.5) wob.push(w);
  }
  out.ring = +med(rings).toFixed(1);
  out.wobble = +med(wob).toFixed(2);
  for (const n of [2, 3, 4]) out['p' + n] = peaks[n] != null && peaks[1] != null ? +(peaks[n] - peaks[1]).toFixed(1) : null;
  {
    const n = Math.round(rate), N = 2 * 65536 > 2 * n ? 131072 : 262144, P = power(x, onset + Math.round(1 * rate), n, N, 'bh');
    out.between = +between(P, rate / N, fs, g => Math.max(6, 0.004 * g)).toFixed(1);
  }
  {
    const n = Math.round(0.04 * rate), N = 8192, P = power(x, onset, n, N, 'hann');
    out.noise = +between(P, rate / N, fs, () => 30).toFixed(1);
  }
  {
    const n = Math.round(0.45 * rate), N = 32768, P = power(x, onset + Math.round(0.05 * rate), n, N, 'hann');
    let s = 0, w = 0; for (let i = 1; i < P.length; ++i) { const f = i * rate / N; if (f > 10000) break; s += f * P[i]; w += P[i]; }
    out.centroid = +(s / w / fs[0]).toFixed(2);
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2), opt = {}, over = [];
  for (let i = 0; i < args.length; ++i) {
    if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[i + 1] && !args[i + 1].startsWith('--') && !args[i + 1].includes('=') ? args[++i] : true;
    else if (args[i].includes('=')) over.push(args[i]);
  }
  const want = opt.keys ? String(opt.keys).split(',').map(Number) : null, all = [];
  if (opt.set) {
    const dir = opt.dir, dyn = opt.dyn ?? 'mf';
    if (!dir) { console.error('--set NAME needs --dir DIR: the folder of its Piano.<pp|mf|ff>.<note>.aiff takes (outside the repository)'); process.exit(2); }
    for (const f of readdirSync(dir).filter(f => f.startsWith(`Piano.${dyn}.`))) {
      const key = keyOf(f.split('.')[2]);
      if (key == null || key < 33 || key > 96 || (want && !want.includes(key))) continue;
      const a = refRead({ file: join(dir, f) });
      all.push(readReal(a.x, a.rate, key));
    }
  } else if (opt.model) {
    const vel = +(opt.vel ?? 80), d = mkdtempSync(join(tmpdir(), 'preal-'));
    const env = { ...process.env, PIANO_PROFILE: String(opt.profile ?? 0), ...(opt.swap ? { PIANO_SWAP: String(opt.swap) } : {}), ...(opt.from ? { PIANO_SWAP_FROM: String(opt.from) } : {}) };
    for (const key of want ?? [36, 40, 43, 45, 48, 50, 52, 55, 57, 60, 62, 64, 67, 69, 72, 76, 79, 84]) {
      const f = join(d, `${key}.f32`);
      execFileSync(process.env.PIANO_FIT_TOOL ?? new URL('../build/piano_fit', import.meta.url).pathname, ['note', String(key), String(vel), '6', f, ...over], { env });
      const b = readFileSync(f), x = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
      all.push(readReal(x, 44100, key));
    }
    rmSync(d, { recursive: true });
  }
  if (all.length) {
    all.sort((a, b) => a.key - b.key);
    for (const r of all) console.log(JSON.stringify(r));
    console.log('median 36-72', JSON.stringify(summary(all)));
    if (opt.json && opt.json !== true) writeFileSync(opt.json, JSON.stringify(all));
  }
  if (opt.table) for (const f of [opt.table, ...args.filter(a => a.endsWith('.json') && a !== opt.table)]) console.log(f.split('/').pop().padEnd(30), JSON.stringify(summary(JSON.parse(readFileSync(f, 'utf8')))));
}
export function summary(all, lo = 36, hi = 72) {
  const r = all.filter(q => q.key >= lo && q.key <= hi), o = {};
  for (const k of ['ring', 'between', 'noise', 'wobble', 'p2', 'p3', 'p4', 'centroid']) o[k] = +med(r.map(q => q[k])).toFixed(2);
  return o;
}
