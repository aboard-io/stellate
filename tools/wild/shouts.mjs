// Short shouts measured, and SHOUT measured the same way (docs/WILD.md). A shout has no steady vowel, so these are measures of
// the whole of it: how it swells and stops, how its pitch moves, how bright and how rough it is. What is printed is the
// middle and the spread of a folder, never one file's. The recordings are studied and stay where they are.
//   node tools/wild/shouts.mjs FOLDER [name pattern]      a folder of recordings (read only)
//   node tools/wild/shouts.mjs unit ['{"rough":0.4}']     the unit shout (UnitShout.cpp), the same spread
//   node tools/wild/shouts.mjs model                      SHOUT over its words, two sizes and three efforts (build/s88wild)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readWav, track } from '../voice_measure.mjs';

const mid = (a, q = 0.5) => { const b = a.filter(Number.isFinite).sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(q * b.length))] : NaN; };
const dB = x => 10 * Math.log10(x + 1e-14);
function spectrum(x, a, n) { // power in a Hann window, by a plain FFT
  const re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < n; ++i) re[i] = (x[a + i] || 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n));
  for (let i = 1, j = 0; i < n; ++i) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) [re[i], re[j]] = [re[j], re[i]]; }
  for (let l = 2; l <= n; l <<= 1) for (let i = 0; i < n; i += l) for (let k = 0; k < l / 2; ++k) {
    const w = -2 * Math.PI * k / l, c = Math.cos(w), s = Math.sin(w), p = i + k, q = p + l / 2, r = re[q] * c - im[q] * s, m = re[q] * s + im[q] * c;
    re[q] = re[p] - r; im[q] = im[p] - m; re[p] += r; im[p] += m;
  }
  return Float64Array.from({ length: n / 2 }, (_, i) => re[i] ** 2 + im[i] ** 2);
}
export function shout(x, sr) {
  const h = Math.round(sr / 100), E = [];
  for (let i = 0; i + h < x.length; i += h) { let e = 0; for (let j = 0; j < h; ++j) e += x[i + j] ** 2; E.push(dB(e / h)); }
  const top = Math.max(...E), on = E.findIndex(v => v > top - 20), up = E.findIndex(v => v > top - 3), off = E.length - 1 - [...E].reverse().findIndex(v => v > top - 20);
  const P = new Float64Array(1024); // (the spectrum over all of it)
  for (let i = on * h; i < off * h; i += 1024) spectrum(x, i, 2048).forEach((v, k) => { P[k] += v; });
  const band = (lo, hi) => { let e = 0; for (let k = 1; k < 1024; ++k) { const f = k * sr / 2048; if (f >= lo && f < hi) e += P[k]; } return e; };
  let c = 0, t = 0; for (let k = 1; k < 1024; ++k) { const f = k * sr / 2048; if (f < 8000) { c += f * P[k]; t += P[k]; } }
  const F = track(x, sr, { fmin: 70, fmax: 1000 }).filter(f => f.t > on / 100 && f.t < off / 100), V = F.filter(f => f.voiced && f.f0 > 0);
  const f = V.map(v => 12 * Math.log2(v.f0)), n = f.length, third = k => mid(f.slice(Math.floor(k * n), Math.max(Math.floor(k * n) + 1, Math.floor((k + 0.15) * n))));
  const crest = n ? mid(f, 0.95) : NaN;
  return { ms: (off - on) * 10, rise: (up - on) * 10, fall: (off - (E.length - 1 - [...E].reverse().findIndex(v => v > top - 3))) * 10,
    f0: n ? 2 ** (mid(f) / 12) : NaN, scoop: n > 12 ? crest - third(0) : NaN, drop: n > 12 ? crest - third(0.85) : NaN,
    alpha: dB(band(1000, 5000)) - dB(band(50, 1000)), over: dB(band(1800, 8000)) - dB(band(50, 1800)), air: dB(band(5000, 10000)) - dB(band(50, 5000)), centre: c / t,
    voiced: n / Math.max(1, F.length), rough: mid(V.map(v => v.ap)) };
}
export function table(rows) {
  const K = ['ms', 'rise', 'fall', 'f0', 'scoop', 'drop', 'alpha', 'over', 'air', 'centre', 'voiced', 'rough'], D = { voiced: 2, rough: 3, scoop: 1, drop: 1, alpha: 1, over: 1, air: 1 };
  for (const k of K) { const a = rows.map(r => r[k]); console.log(k.padEnd(8), [0.1, 0.25, 0.5, 0.75, 0.9].map(q => mid(a, q).toFixed(D[k] || 0).padStart(8)).join('')); }
}
const [, , what, like] = process.argv;
if (what) {
  const dir = mkdtempSync(join(tmpdir(), 's88shout-')), w = join(dir, 'a.wav'), rows = [];
  const add = () => { const a = readWav(readFileSync(w)); rows.push(shout(a.data, a.sr)); };
  if (what === 'unit') {
    const set = JSON.parse(like || '{}');
    for (const [size, note] of [[1, 52], [1, 59], [1.18, 64], [1.18, 71]]) for (const effort of [0.65, 0.8, 0.95]) for (let word = 1; word < 12; ++word) {
      execFileSync('build/s88wild', ['net', JSON.stringify({ slots: [{ unit: 'shout', set: { size, effort, word, ...set } }] }), w, 'secs=1.6', 'hold=0.3', 'vel=1', `note=${note}`]); add();
    }
  } else if (what === 'model') {
    for (const [posY, note] of [[54, 52], [54, 59], [76, 64], [76, 71]]) for (const pos of [80, 100, 120]) for (let word = 1; word < 12; ++word) {
      execFileSync('build/s88wild', ['play', 'SHOUT', w, 'secs=1.6', 'hold=0.3', 'vel=1', `note=${note}`, `posY=${posY}`, `pos=${pos}`, 'posZ=24', `cons=${word * 9}`, 'dens=0']); add();
    }
  } else for (const f of readdirSync(what).filter(f => /\.(aiff?|wav)$/i.test(f) && new RegExp(like || '.', 'i').test(f))) {
    try { execFileSync('afconvert', ['-f', 'WAVE', '-d', 'LEI16@44100', '-c', '1', join(what, f), w], { stdio: 'pipe' }); add(); } catch { /* not a sound */ }
  }
  rmSync(dir, { recursive: true });
  console.log(rows.length, 'sounds; a tenth are under the first column, a quarter, half, three quarters, nine tenths');
  table(rows);
}
