// WIND MEASURE: what a wind or brass note does, measured (docs/WIND.md, TARGETS). For a WAV, a sample of the library
// (ui/samples.wav), or a note rendered through the shipped wasm (ui/s88engine.wasm) for a named preset, key, velocity
// and a breath curve (sent as channel pressure), it reports:
//   the harmonics' levels over time; the spectral centroid against loudness (the brightness-loudness law); the spectral
//   envelope and its cutoff (a broken line through the harmonics' levels, pooled over every note given); the attack
//   (10 to 90 %, and what happens in it: noise before tone, the pitch's scoop); vibrato rate and depth in pitch, in
//   brightness and in level; the noise-to-harmonic ratio; pitch against level (a real sax goes a little flat as it
//   gets loud); and for brass the growth of each harmonic with the first's level (brassiness: slope n of L_n against
//   L_1, 1 for a linear horn, rising with n as the wave steepens).
//
//   node tools/wind_measure.mjs --wav file.wav [--f0 220]
//   node tools/wind_measure.mjs --sample "TENOR SAX" [--root 56]        every root of the sample, or one
//   node tools/wind_measure.mjs --preset "Scooped tenor, sampled" --key 56 --vel 100 [--vels 30,60,90,127]
//        [--dur 2] [--breath "0:0,0.15:1,1.5:1"] [--route "PRESSURE>TABLE X:60"] [--op pos=10] [--wav-out note.wav]
//   add --json for the numbers alone, --harmonics to print the harmonics' levels over time
//
// The analysis (readWav, analyse, pool, ...) is exported for tests/wind_measure.test.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import presetLibrary from '../ui/library.js';
const { named } = presetLibrary; // (a preset by the name it has or one it had)

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// ---- signal basics

/** In-place radix-2 FFT of re, im (length a power of two). */
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; ++i) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; ++k) {
        const p = i + k, q = p + len / 2;
        const tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr;
        re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}
const pow2 = n => { let p = 1; while (p < n) p <<= 1; return p; };
const db = x => 20 * Math.log10(Math.max(x, 1e-12));
const median = a => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length & 1 ? s[h] : (s[h - 1] + s[h]) / 2; };
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
/** Least squares y = a + b x: { a, b, r, n }. */
export function fit(xs, ys) {
  const n = xs.length;
  if (n < 2) return { a: NaN, b: NaN, r: NaN, n };
  const mx = mean(xs), my = mean(ys);
  let sxx = 0, sxy = 0, syy = 0;
  for (let i = 0; i < n; ++i) { const dx = xs[i] - mx, dy = ys[i] - my; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; }
  const b = sxx > 0 ? sxy / sxx : NaN;
  return { a: my - b * mx, b, r: sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : NaN, n };
}
// the 4-term Blackman-Harris window (side lobes 92 dB down, main lobe +-4 bins), and its coherent gain
function bh(n) { const w = new Float64Array(n); for (let i = 0; i < n; ++i) { const t = 2 * Math.PI * i / n; w[i] = 0.35875 - 0.48829 * Math.cos(t) + 0.14128 * Math.cos(2 * t) - 0.01168 * Math.cos(3 * t); } return w; }
const BH_GAIN = 0.35875;

// ---- WAV in and out

/** A WAV (PCM 16, 24 or 32, or float 32; any channels, the first read) as { sr, data: Float32Array }. */
export function readWav(buf) {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') throw new Error('not a WAV');
  let p = 12, fmt = null;
  while (p + 8 <= buf.length) {
    const id = buf.toString('ascii', p, p + 4), size = v.getUint32(p + 4, true), body = p + 8;
    if (id === 'fmt ') fmt = { tag: v.getUint16(body, true), ch: v.getUint16(body + 2, true), sr: v.getUint32(body + 4, true), bits: v.getUint16(body + 14, true) };
    if (id === 'data' && fmt) {
      const bytes = fmt.bits / 8, n = Math.floor(Math.min(size, buf.length - body) / bytes / fmt.ch), data = new Float32Array(n);
      for (let i = 0; i < n; ++i) {
        const q = body + i * bytes * fmt.ch;
        data[i] = fmt.tag === 3 ? v.getFloat32(q, true) : fmt.bits === 16 ? v.getInt16(q, true) / 32768
          : fmt.bits === 24 ? ((v.getUint8(q) | v.getUint8(q + 1) << 8 | v.getInt8(q + 2) << 16) / 8388608) : v.getInt32(q, true) / 2147483648;
      }
      return { sr: fmt.sr, data };
    }
    p = body + size + (size & 1);
  }
  throw new Error('no data in the WAV');
}
/** Float samples as a 32-bit float mono WAV. */
export function writeWav(sr, data) {
  const b = Buffer.alloc(44 + data.length * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + data.length * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(3, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 4, 28); b.writeUInt16LE(4, 32);
  b.writeUInt16LE(32, 34); b.write('data', 36); b.writeUInt32LE(data.length * 4, 40);
  for (let i = 0; i < data.length; ++i) b.writeFloatLE(data[i], 44 + i * 4);
  return b;
}

/**
 * An AIFF (or uncompressed AIFF-C: big-endian PCM 8, 16, 24 or 32 bit) as { sr, data: Float32Array }, the channels
 * averaged. The rate is an 80-bit extended float. (For the recorded winds of docs/FIT.md, read in place.)
 */
export function readAiff(buf) {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), tag = o => buf.toString('ascii', o, o + 4);
  if (tag(0) !== 'FORM' || (tag(8) !== 'AIFF' && tag(8) !== 'AIFC')) throw new Error('not an AIFF file');
  let comm = null, data = -1;
  for (let o = 12; o + 8 <= buf.length;) {
    const size = v.getUint32(o + 4);
    if (tag(o) === 'COMM') {
      const e = v.getUint16(o + 16) & 0x7fff, hi = v.getUint32(o + 18), lo = v.getUint32(o + 22);
      comm = { ch: v.getUint16(o + 8), frames: v.getUint32(o + 10), bits: v.getUint16(o + 14), sr: (hi * 2 ** 32 + lo) * 2 ** (e - 16383 - 63) };
    }
    if (tag(o) === 'SSND') data = o + 16 + v.getUint32(o + 8);
    o += 8 + size + (size & 1);
  }
  if (!comm || data < 0) throw new Error('AIFF without COMM or SSND');
  const by = (comm.bits + 7) >> 3, n = Math.min(comm.frames, Math.floor((buf.length - data) / (by * comm.ch))), out = new Float32Array(n);
  for (let i = 0; i < n; ++i) {
    let s = 0;
    for (let c = 0; c < comm.ch; ++c) {
      const q = data + (i * comm.ch + c) * by;
      s += by === 1 ? v.getInt8(q) / 128 : by === 2 ? v.getInt16(q) / 32768 : by === 3 ? ((v.getInt8(q) << 16) | (v.getUint8(q + 1) << 8) | v.getUint8(q + 2)) / 8388608 : v.getInt32(q) / 2147483648;
    }
    out[i] = s / comm.ch;
  }
  return { sr: Math.round(comm.sr), data: out };
}
/** A WAV or an AIFF by its first bytes. */
export function readAudio(buf) { return buf.toString('ascii', 0, 4) === 'FORM' ? readAiff(buf) : readWav(buf); }

/**
 * The notes of a recording (one note, or a run of them with silence between): [{ start, end }] in seconds, where the
 * 10 ms RMS stands within `range` dB of the loudest stretch's (a note's own level, its median over its loudest half,
 * less 40 dB ends it), at least minS long, gaps shorter than 60 ms joined. The room's floor (the quietest 10 %) sets
 * a lower bound: nothing within 12 dB of it is a note.
 */
export function segmentNotes(x, sr, { range = 45, minS = 0.25 } = {}) {
  const hop = Math.round(sr * 0.01), lv = [];
  for (let i = 0; i + hop <= x.length; i += hop) { let s = 0; for (let j = 0; j < hop; ++j) s += x[i + j] * x[i + j]; lv.push(10 * Math.log10(s / hop + 1e-20)); }
  const sorted = [...lv].sort((a, b) => a - b), floor = sorted[Math.floor(sorted.length * 0.1)], top = sorted[sorted.length - 1];
  const thr = Math.max(top - range, floor + 12);
  const runs = [];
  for (let i = 0; i < lv.length;) {
    if (lv[i] < thr) { ++i; continue; }
    let j = i;
    while (j < lv.length && (lv[j] >= thr || lv.slice(j, j + 6).some(l => l >= thr))) ++j;
    runs.push([i, j]);
    i = j;
  }
  const notes = [];
  for (const [i, j] of runs) {
    const own = lv.slice(i, j).sort((a, b) => b - a), m = own[Math.floor(own.length / 4)];
    let a = i, b = j; // (the note's own ends: 40 dB under its level, within the run)
    while (a > 0 && lv[a - 1] > Math.max(m - 40, floor + 6)) --a;
    while (b < lv.length && lv[b] > Math.max(m - 40, floor + 6)) ++b;
    const last = notes[notes.length - 1];
    if (last && a * 0.01 < last.end) { last.end = Math.max(last.end, b * 0.01); last.level = Math.max(last.level, +m.toFixed(1)); continue; } // (one note's ends reached into the next run: one note)
    if ((b - a) * 0.01 >= minS) notes.push({ start: a * 0.01, end: b * 0.01, level: +m.toFixed(1) });
  }
  return notes;
}

/**
 * The release, and whether it clicks (docs/WIND.md 10.0). The release is found in the sound itself, so a recording and
 * a render are read alike: the steady level is the median 5 ms RMS over the note's middle, and the release starts where
 * the level, from its last steady point, falls 3 dB under it for good (`tOff`, seconds, when the note off is known, is
 * used instead). Over 20 ms before that to 60 ms after, against the note's own steady part (the 250 ms before the
 * release):
 *   jumpDb: the sharpest corner in the wave (its second difference against the level about it) against the steady
 *           part's own sharpest, dB. A tone that dies away has no sharper corner than it had while it sounded; a step,
 *           a cut or a slam has;
 *   riseDb: the release window's peak against the steady part's (a swell after the note off);
 *   hfDb:   the share of the power above 5 kHz (a fourth-order high-pass) in that window less its share in the steady
 *           part, dB: a click is broadband, a tone ringing down through a bore loses its highs first;
 *   decayMs: from 3 dB under to 40 dB under the steady level (null when the sound is cut first).
 * A release during the attack has no steady part before it: give `ref`, the result of the same note held (its
 * steadyCrest, steadyPeak and steadyHf are used). Returns null when no release is in the sound.
 */
export function releaseClick(x, sr, { tOff = null, ref = null } = {}) {
  const hop = Math.round(sr * 0.001), W = Math.round(sr * 0.005), lv = [];
  for (let i = 0; i + W <= x.length; i += hop) { let s = 0; for (let j = 0; j < W; ++j) s += x[i + j] * x[i + j]; lv.push(10 * Math.log10(s / W + 1e-24)); }
  if (lv.length < 400) return null;
  const top = Math.max(...lv);
  const on = lv.findIndex(v => v > top - 20);
  let r;
  if (tOff != null) r = Math.round(tOff * 1000);
  else {
    // the steady level: the median over the middle of the sounding part; the release: the last time the level is within 3 dB of it
    const sounding = []; for (let i = on; i < lv.length; ++i) if (lv[i] > top - 25) sounding.push(i);
    const lastS = sounding[sounding.length - 1];
    const mid = lv.slice(on + Math.round((lastS - on) * 0.3), on + Math.round((lastS - on) * 0.8)).sort((a, b) => a - b);
    const st = mid[mid.length >> 1];
    r = -1;
    for (let i = lastS; i > on; --i) if (lv[i] >= st - 3) { r = i; break; }
    if (r < 0) return null;
  }
  let a0 = Math.round((r / 1000 - 0.27) * sr), a1 = Math.round((r / 1000 - 0.02) * sr);
  let b0 = Math.max(Math.round(0.006 * sr), a1); const b1 = Math.round((r / 1000 + 0.06) * sr);
  if (b1 > x.length - 2) return null;
  if (a0 < Math.round(0.01 * sr)) { // (released in the attack: against the attack before it, mostly the breath's noise,
    // when there is 8 ms of it; otherwise against the held note, `ref`)
    const sound = lv.findIndex(v => v > top - 40);
    a0 = Math.max(Math.round(0.006 * sr), sound * hop); a1 = Math.round((r / 1000 - 0.002) * sr);
    if (a1 - a0 < Math.round(0.008 * sr)) { if (!ref) return null; a0 = a1 = b0; }
    b0 = Math.max(b0, a1);
  }
  // (each corner against the level about it, 10 ms, never under the steady part's: a tone still swelling, or
  // dying away, keeps its shape and reads the same; a step, a cut or a slam reads high)
  const d2 = i => Math.abs(x[i + 1] - 2 * x[i] + x[i - 1]);
  const half = Math.round(0.005 * sr), fr = Math.round(0.0025 * sr);
  let stRms = 0; for (let i = a0; i < a1; ++i) stRms += x[i] * x[i]; stRms = Math.sqrt(stRms / Math.max(1, a1 - a0));
  const crest = (from, to) => { let m = 0; for (let f = from; f + fr <= to; f += fr) {
    let d = 0; for (let i = f; i < f + fr; ++i) d = Math.max(d, d2(i));
    let e = 0; for (let i = f - half; i < f + fr + half; ++i) e += x[i] * x[i];
    m = Math.max(m, d / Math.max(Math.sqrt(e / (fr + 2 * half)), stRms)); } return m; };
  if (ref) stRms = stRms || ref.steadyRms;
  const inAttack = a0 < Math.round((r / 1000 - 0.25) * sr) === false && r < 280;
  // (in the attack the sharpest corner it may have is the attack's own or, as the tone builds, the held note's)
  const ja = Math.max(a1 > a0 ? crest(a0 + half + 1, a1) : 0, inAttack && ref ? ref.steadyCrest : 0), jb = crest(b0 + 1, b1 - half - 1);
  let pa = 0, pb = 0; for (let i = a0; i < a1; ++i) pa = Math.max(pa, Math.abs(x[i])); for (let i = b0; i < b1; ++i) pb = Math.max(pb, Math.abs(x[i]));
  // the share over 5 kHz: two Butterworth high-pass biquads (Q 0.541, 1.307)
  const hp = q => { const w = 2 * Math.PI * Math.min(5000, sr * 0.4) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0n = 1 + al;
    return { b0: (1 + c) / 2 / a0n, b1: -(1 + c) / a0n, b2: (1 + c) / 2 / a0n, a1: -2 * c / a0n, a2: (1 - al) / a0n, z1: 0, z2: 0 }; };
  const run = (f, v) => { const y = f.b0 * v + f.z1; f.z1 = f.b1 * v - f.a1 * y + f.z2; f.z2 = f.b2 * v - f.a2 * y; return y; };
  const f1 = hp(0.5412), f2 = hp(1.3066);
  let ha = 0, ta = 0, hb = 0, tb = 0;
  for (let i = Math.max(0, a0 - Math.round(0.02 * sr)); i < b1; ++i) {
    const h = run(f2, run(f1, x[i]));
    if (i >= a0 && i < a1) { ha += h * h; ta += x[i] * x[i]; }
    if (i >= b0 && i < b1) { hb += h * h; tb += x[i] * x[i]; }
  }
  const share = (h, t) => 10 * Math.log10((h + 1e-24) / (t + 1e-24));
  if (a1 <= a0) { pa = ref.steadyPeak; }
  const shA = a1 > a0 ? share(ha, ta) : ref.steadyHf;
  const st = lv[Math.min(lv.length - 1, r)];
  let k40 = -1; for (let i = r; i < lv.length; ++i) if (lv[i] < st - 40) { k40 = i; break; }
  return { at: r / 1000, jumpDb: +(20 * Math.log10((jb + 1e-24) / (ja + 1e-24))).toFixed(1), riseDb: +(20 * Math.log10((pb + 1e-24) / (pa + 1e-24))).toFixed(1), hfDb: +(share(hb, tb) - shA).toFixed(1), decayMs: k40 < 0 ? null : k40 - r,
    steadyCrest: ja, steadyPeak: pa, steadyHf: shA, steadyRms: stRms };
}

/**
 * The parts a steady analysis leaves out: the release (from the last steady frame to 40 dB under the steady level, ms;
 * null when the take is cut first) and the low band (the power under 0.7 f0 against the whole, dB: rumble, breath and
 * the room under the note).
 */
export function tails(x, sr, f0, steadyEnd) {
  const hop = Math.round(sr * 0.005), lv = [];
  for (let i = 0; i + hop <= x.length; i += hop) { let s = 0; for (let j = 0; j < hop; ++j) s += x[i + j] * x[i + j]; lv.push(10 * Math.log10(s / hop + 1e-20)); }
  const e = Math.min(lv.length - 1, Math.round(steadyEnd / 0.005)), ref = lv.slice(Math.max(0, e - 40), e + 1).sort((a, b) => a - b)[20] ?? lv[e];
  let k = e;
  while (k < lv.length && lv[k] > ref - 40) ++k;
  const N = 8192, at = Math.max(0, Math.round(steadyEnd * sr) - N), re = new Float64Array(N), im = new Float64Array(N), w = bh(N);
  for (let j = 0; j < N; ++j) re[j] = (x[at + j] || 0) * w[j];
  fft(re, im);
  let lo = 0, all = 0;
  for (let b = 1; b < N / 2; ++b) { const p = re[b] * re[b] + im[b] * im[b], f = b * sr / N; all += p; if (f < 0.7 * f0 && f > 15) lo += p; }
  return { releaseMs: k < lv.length ? Math.round((k - e) * 5) : null, lowBandDb: +(10 * Math.log10(lo / (all + 1e-30) + 1e-12)).toFixed(1) };
}

// ---- pitch: YIN (de Cheveigne and Kawahara 2002), its difference function by FFT

/** f0 of x[at .. at + 2W) by YIN: { f0, ap } (ap the aperiodicity, 0 a pure tone, near 1 noise), f0 0 when none. */
export function yin(x, at, W, sr, fmin = 40, fmax = 2000, thresh = 0.15) {
  const N = 2 * W, M = pow2(2 * N);
  const ar = new Float64Array(M), ai = new Float64Array(M), br = new Float64Array(M), bi = new Float64Array(M);
  for (let j = 0; j < N; ++j) { const s = x[at + j] || 0; br[j] = s; if (j < W) ar[j] = s; }
  fft(ar, ai); fft(br, bi);
  for (let k = 0; k < M; ++k) { const r = ar[k] * br[k] + ai[k] * bi[k], i = ar[k] * bi[k] - ai[k] * br[k]; ar[k] = r; ai[k] = -i; }
  fft(ar, ai); // (the inverse, by conjugation: r(tau) = ar[tau] / M)
  const cum = new Float64Array(N + 1);
  for (let j = 0; j < N; ++j) cum[j + 1] = cum[j] + (x[at + j] || 0) ** 2;
  const e0 = cum[W];
  if (e0 < 1e-10) return { f0: 0, ap: 1 };
  const lo = Math.max(2, Math.floor(sr / fmax)), hi = Math.min(W - 1, Math.ceil(sr / fmin));
  const d = new Float64Array(hi + 2), c = new Float64Array(hi + 2);
  let run = 0;
  c[0] = 1;
  for (let t = 1; t <= hi + 1; ++t) {
    d[t] = Math.max(0, e0 + (cum[t + W] - cum[t]) - 2 * ar[t] / M);
    run += d[t];
    c[t] = run > 0 ? d[t] * t / run : 1;
  }
  let best = -1;
  for (let t = lo; t <= hi; ++t) if (c[t] < thresh) { while (t + 1 <= hi && c[t + 1] < c[t]) ++t; best = t; break; }
  if (best < 0) { best = lo; for (let t = lo; t <= hi; ++t) if (c[t] < c[best]) best = t; }
  const a = c[best - 1], b = c[best], g = c[best + 1], den = a - 2 * b + g;
  const off = den > 0 ? Math.max(-1, Math.min(1, 0.5 * (a - g) / den)) : 0;
  return { f0: sr / (best + off), ap: Math.max(0, b) };
}

// ---- one frame's spectrum: harmonics, centroid, noise

/** The frame x[at .. at + N) under the Blackman-Harris window: its power spectrum. */
function spectrum(x, at, N, win) {
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let j = 0; j < N; ++j) re[j] = (x[at + j] || 0) * win[j];
  fft(re, im);
  const P = new Float64Array(N / 2 + 1);
  for (let k = 0; k <= N / 2; ++k) P[k] = re[k] * re[k] + im[k] * im[k];
  return P;
}
/**
 * The harmonics of f0 in a power spectrum P (frame N, rate sr): amplitudes (a sine of amplitude 1 reads 1), the harmonic
 * centroid (Beauchamp's: sum k A_k / sum A_k, in harmonics) and the noise-to-harmonic ratio (dB): the noise's density
 * read between the harmonics (each harmonic's main lobe, +-4 bins, left out), times the whole band, against what the
 * harmonics' lobes hold above it. Up to maxH harmonics, below fmax.
 */
export function harmonics(P, N, sr, f0, maxH = 40, fmax = 12000) {
  const bin = sr / N, scale = 2 / (N * BH_GAIN), top = Math.min(N / 2 - 5, Math.floor(Math.min(fmax, sr / 2) / bin));
  const amps = [], inLobe = new Uint8Array(N / 2 + 1);
  const span = f0 / bin < 10 ? Math.max(1, Math.floor(f0 / bin / 2) - 1) : 4; // (close harmonics: a narrower lobe)
  for (let h = 1; h <= maxH && h * f0 / bin < top; ++h) {
    const c = h * f0 / bin, k0 = Math.round(c);
    let pk = k0;
    for (let k = Math.max(1, k0 - 2); k <= k0 + 2; ++k) if (P[k] > P[pk]) pk = k;
    // the peak between bins: parabolic on the log, the amplitude at its top
    const l = Math.log(P[pk - 1] + 1e-30), m = Math.log(P[pk] + 1e-30), r = Math.log(P[pk + 1] + 1e-30), den = l - 2 * m + r;
    const off = den < 0 ? 0.5 * (l - r) / den : 0;
    amps.push(Math.sqrt(Math.exp(m - 0.25 * (l - r) * off)) * scale);
    for (let k = Math.max(0, pk - span); k <= Math.min(N / 2, pk + span); ++k) inLobe[k] = 1;
  }
  let total = 0, noise = 0, nNoise = 0, nAll = 0, lobes = 0;
  const k20 = Math.max(1, Math.ceil(20 / bin));
  for (let k = k20; k <= top; ++k) { total += P[k]; ++nAll; if (inLobe[k]) lobes += P[k]; else { noise += P[k]; ++nNoise; } }
  const density = nNoise ? noise / nNoise : 0, noisePow = density * nAll, harmPow = Math.max(1e-30, lobes - density * (nAll - nNoise), lobes * 1e-3); // (NHR at most +30 dB: noise alone)
  let sa = 0, ska = 0;
  amps.forEach((a, i) => { sa += a; ska += (i + 1) * a; });
  return { amps, centroid: sa > 0 ? ska / sa : NaN, nhr: 10 * Math.log10(Math.max(noisePow, 1e-30) / harmPow), total };
}

// ---- a whole note

/**
 * Analyse a note. x: Float32Array, sr; opt.f0 a hint (Hz) for the expected pitch; opt.breath(t) the breath at t (s)
 * when the note was rendered with a curve; opt.sustain [t0, t1] the steady part (s) when known (a sample's loop).
 * Returns frames (10 ms apart) and the summary.
 */
export function analyse(x0, sr, opt = {}) {
  const hop = Math.round(sr * 0.005), fmin = opt.f0 ? opt.f0 / 2.2 : 30, fmax = opt.f0 ? opt.f0 * 2.2 : 2000;
  const W = pow2(Math.ceil(sr / fmin * 1.2)), Wy = Math.min(W, 4096);
  // the envelope: RMS over 5 ms every 1 ms (for the attack)
  const eh = Math.max(1, Math.round(sr * 0.001)), ew = Math.round(sr * 0.005), env = [];
  for (let i = 0; i + ew <= x0.length; i += eh) { let s = 0; for (let j = 0; j < ew; ++j) s += x0[i + j] * x0[i + j]; env.push(Math.sqrt(s / ew)); }
  const peak = Math.max(...env, 1e-12);
  // the signal padded with silence both ends, so the first and last frames are read whole (times are the unpadded)
  const pad = Math.max(2 * Wy, pow2(Math.ceil(10 * sr / fmin)) / 2 + 1), x = new Float32Array(x0.length + 2 * pad);
  x.set(x0, pad);
  // pitch frames, each centred on its time
  const frames = [];
  for (let at = pad - Wy; at + 2 * Wy <= pad + x0.length + Wy; at += hop) {
    let s = 0;
    for (let j = 0; j < 2 * Wy; ++j) s += x[at + j] * x[at + j];
    const rms = Math.sqrt(s / (2 * Wy)), t = (at + Wy) / sr, tc = t - pad / sr;
    const y = rms > peak * 1e-3 ? yin(x, at, Wy, sr, fmin, fmax) : { f0: 0, ap: 1 };
    frames.push({ t: tc, rms, level: db(rms), f0: y.f0, ap: y.ap, voiced: y.f0 > 0 && y.ap < 0.25 });
  }
  const voiced = frames.filter(f => f.voiced);
  const f0 = opt.f0 && !voiced.length ? opt.f0 : median(voiced.map(f => f.f0));
  if (!(f0 > 0)) return { frames, summary: { f0: NaN, error: 'no pitch found' } };
  // spectra: a frame long enough to part the harmonics (10 bins between them)
  const N = Math.max(2048, pow2(Math.ceil(10 * sr / f0))), win = bh(N);
  for (const f of frames) {
    f.cents = f.voiced ? 1200 * Math.log2(f.f0 / f0) : NaN;
    const at = Math.round(f.t * sr + pad - N / 2);
    if (at < 0 || at + N > x.length || f.rms < peak * 1e-3) continue;
    const h = harmonics(spectrum(x, at, N, win), N, sr, f.voiced ? f.f0 : f0, opt.maxH ?? 40, opt.fmaxHz ?? 12000);
    f.amps = h.amps; f.centroid = h.centroid; f.nhr = h.nhr;
    if (opt.breath) f.breath = opt.breath(f.t);
  }
  return { frames, env, envHop: eh / sr, summary: summarise(frames, env, eh / sr, f0, sr, { ...opt, hop: hop / sr, window: 2 * Wy / sr }) };
}

function summarise(frames, env, envHop, f0, sr, opt) {
  const S = { f0: +f0.toFixed(2) }, hop = opt.hop;
  // ---- the steady part: given, or where the level is within 6 dB of its median over the loud frames
  const loud = frames.filter(f => f.amps && f.voiced);
  const top = Math.max(...frames.map(f => f.level));
  let steady;
  if (opt.sustain) steady = loud.filter(f => f.t >= opt.sustain[0] && f.t <= opt.sustain[1]);
  else {
    const near = loud.filter(f => f.level > top - 12), m = median(near.map(f => f.level));
    steady = near.filter(f => Math.abs(f.level - m) < 6);
  }
  if (!steady.length) steady = loud;
  S.steady = steady.length ? [+steady[0].t.toFixed(3), +steady[steady.length - 1].t.toFixed(3)] : null;
  const sLevel = median(steady.map(f => f.level));
  // ---- attack: the RMS envelope's 10 % and 90 % of the steady level; sound and tone onsets
  const sAmp = median(steady.map(f => f.rms)); // (the steady RMS; the envelope is RMS too)
  const firstOver = v => { const i = env.findIndex(e => e >= v); return i < 0 ? NaN : i * envHop; };
  const t10 = firstOver(0.1 * sAmp), t90 = firstOver(0.9 * sAmp), sound = firstOver(sAmp * 0.01); // (-40 dB: the sound begins)
  let tone = NaN;
  for (let i = 0; i + 2 < frames.length; ++i) if (frames[i].voiced && frames[i + 1].voiced && frames[i + 2].voiced && frames[i].level > sLevel - 30) { tone = frames[i].t; break; }
  S.attack = { t10: r3(t10), t90: r3(t90), ms: r1((t90 - t10) * 1000), soundOnset: r3(sound), toneOnset: r3(tone), noiseLeadMs: r1((tone - sound) * 1000), pitchWindowMs: r1(opt.window * 1000) };
  const early = frames.filter(f => f.amps && f.t >= sound && f.t <= t90 + 0.02);
  if (early.length) S.attack.nhrDb = r1(median(early.map(f => f.nhr)));
  // the scoop: the pitch at the tone's onset against the steady pitch, and when it settles within 10 cents for 50 ms
  const after = frames.filter(f => f.t >= tone && f.voiced && Math.abs(f.cents) < 600); // (an octave off is YIN's error, not a scoop)
  if (after.length) {
    const sc = median(steady.map(f => f.cents));
    S.attack.scoopCents = r1(after[0].cents - sc);
    let settle = NaN;
    for (let i = 0; i < after.length; ++i) if (after.slice(i, i + 10).every(f => Math.abs(f.cents - sc) < 10) && i + 10 <= after.length) { settle = after[i].t; break; }
    S.attack.settleMs = r1((settle - tone) * 1000);
  }
  // ---- steady: harmonics, centroid, noise, pitch
  if (steady.length) {
    const H = Math.min(...steady.map(f => f.amps.length));
    S.harmonicsDb = Array.from({ length: H }, (_, h) => r1(db(median(steady.map(f => f.amps[h])))));
    S.centroid = { harmonics: r2(median(steady.map(f => f.centroid))), hz: Math.round(median(steady.map(f => f.centroid)) * f0) };
    S.nhrDb = r1(median(steady.map(f => f.nhr)));
    S.level = r1(sLevel);
    S.envelope = cutoff(S.harmonicsDb.map((d, h) => [(h + 1) * f0, d]));
    S.vibrato = {
      pitch: vibrato(steady, f => f.cents, 'cents', hop),
      brightness: vibrato(steady, f => f.centroid, 'harmonics', hop),
      level: vibrato(steady, f => f.level, 'dB', hop),
    };
  }
  // ---- against level (needs the level to move: a breath curve, a velocity sweep, the attack and release)
  Object.assign(S, againstLevel(loud));
  if (opt.breath) S.byBreath = byBreath(loud);
  return S;
}
const r1 = x => Number.isFinite(x) ? Math.round(x * 10) / 10 : null, r2 = x => Number.isFinite(x) ? Math.round(x * 100) / 100 : null, r3 = x => Number.isFinite(x) ? Math.round(x * 1000) / 1000 : null;

/**
 * Over frames whose level moves: the centroid against level (the brightness-loudness law: harmonics, and Hz, a 10 dB),
 * pitch against level (cents a 10 dB), and brassiness: the slope of each harmonic's level against the first's
 * (1 for a linear horn; near n where the wave steepens, Hirschberg et al. 1996), and the slopes' own rise with n.
 */
export function againstLevel(frames, maxN = 12) {
  const f = frames.filter(x => x.amps && x.amps.length > 1 && Number.isFinite(x.centroid) && x.level > Math.max(...frames.map(y => y.level)) - 40);
  if (f.length < 4) return {};
  const lv = f.map(x => x.level), range = Math.max(...lv) - Math.min(...lv);
  const out = { levelRangeDb: r1(range) };
  if (range < 6) { out.note = 'the level moves less than 6 dB: nothing against level is read'; return out; }
  const c = fit(lv, f.map(x => x.centroid));
  out.centroidPer10dB = { harmonics: r2(c.b * 10), r: r2(c.r) };
  const v = f.filter(x => x.cents === x.cents), p = fit(v.map(x => x.level), v.map(x => x.cents));
  out.centsPer10dB = { cents: r1(p.b * 10), r: r2(p.r) };
  const l1 = f.map(x => db(x.amps[0])), slopes = [];
  for (let n = 2; n <= maxN; ++n) {
    const g = f.filter(x => x.amps.length >= n && x.amps[n - 1] > x.amps[0] * 0.003);
    if (g.length < 4) break;
    const s = fit(g.map(x => db(x.amps[0])), g.map(x => db(x.amps[n - 1])));
    slopes.push({ n, slope: r2(s.b), r: r2(s.r) });
  }
  const good = slopes.filter(s => s.r >= 0.7); // (a harmonic that does not follow the level at all is noise, not a slope)
  out.brassiness = { slopes, rise: r2(fit(good.map(s => s.n), good.map(s => s.slope)).b), l1Range: r1(Math.max(...l1) - Math.min(...l1)) };
  return out;
}

/** Pitch, level and centroid by the breath (in tenths). */
function byBreath(frames) {
  const bins = new Map();
  for (const f of frames) { if (!(f.breath >= 0)) continue; const k = Math.round(f.breath * 10) / 10; (bins.get(k) ?? bins.set(k, []).get(k)).push(f); }
  return [...bins.entries()].sort((a, b) => a[0] - b[0]).map(([b, g]) => ({
    breath: b, level: r1(median(g.map(f => f.level))), cents: r1(median(g.filter(f => f.cents === f.cents).map(f => f.cents))),
    centroid: r2(median(g.map(f => f.centroid))), nhrDb: r1(median(g.map(f => f.nhr))), n: g.length,
  }));
}

/**
 * Vibrato in one track of the steady frames (10 ms apart): the strongest periodicity between 3 and 9 Hz (Hann, zero
 * padded to 0.02 Hz), its rate and peak-to-peak depth, and the share of the track's variance it explains.
 */
export function vibrato(frames, get, unit, hop = 0.01) {
  const pts = frames.map(f => [f.t, get(f)]).filter(p => Number.isFinite(p[1]));
  if (pts.length * hop < 0.3) return { rate: null, depth: null, unit, note: 'under 0.3 s steady: too short to read' };
  const l = fit(pts.map(p => p[0]), pts.map(p => p[1])), y = pts.map(p => p[1] - (l.a + l.b * p[0])), n = y.length;
  const M = pow2(Math.max(n, Math.ceil(1 / hop / 0.02))), re = new Float64Array(M), im = new Float64Array(M);
  let wsum = 0, v = 0;
  for (let i = 0; i < n; ++i) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / n); re[i] = y[i] * w; wsum += w; v += y[i] * y[i]; }
  fft(re, im);
  let best = -1, bm = 0;
  for (let k = Math.ceil(3 * M * hop); k <= Math.floor(9 * M * hop); ++k) { const m = Math.hypot(re[k], im[k]); if (m > bm) { bm = m; best = k; } }
  const a = 2 * bm / wsum; // (the sinusoid's amplitude)
  const share = v > 0 ? Math.min(1, (a * a / 2) / (v / n)) : 0;
  return { rate: r2(best / (M * hop)), depth: r1(2 * a), unit, share: r2(share) };
}

/**
 * The spectral envelope's cutoff: a broken line (two straight pieces in dB against octaves, meeting at the knee)
 * through points [Hz, dB], the knee where the squared error is least. Returns the knee (Hz), the slopes below and
 * above it (dB an octave). (Benade's tone-hole lattice cutoff shows as such a knee over a horn's notes pooled.)
 */
export function cutoff(points) {
  const p = points.filter(q => Number.isFinite(q[1]) && q[1] > -100).map(q => [Math.log2(q[0]), q[1]]);
  if (p.length < 5) return { knee: null, note: 'too few harmonics' };
  let best = null;
  const lo = Math.min(...p.map(q => q[0])), hi = Math.max(...p.map(q => q[0]));
  for (let k = lo + 0.5; k <= hi - 0.5; k += 1 / 24) {
    // y = a + b1 min(x - k, 0) + b2 max(x - k, 0): linear in a, b1, b2
    const rows = p.map(([x, y]) => [1, Math.min(x - k, 0), Math.max(x - k, 0), y]);
    const s = solve3(rows);
    if (!s) continue;
    const err = rows.reduce((e, r) => e + (r[3] - (s[0] + s[1] * r[1] + s[2] * r[2])) ** 2, 0);
    if (!best || err < best.err) best = { err, k, s };
  }
  if (!best) return { knee: null };
  return { knee: Math.round(2 ** best.k), below: r1(best.s[1]), above: r1(best.s[2]), rms: r1(Math.sqrt(best.err / p.length)), n: p.length };
}
function solve3(rows) { // least squares of [1, u, v] -> y by the normal equations
  const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], b = [0, 0, 0];
  for (const r of rows) for (let i = 0; i < 3; ++i) { b[i] += r[i] * r[3]; for (let j = 0; j < 3; ++j) A[i][j] += r[i] * r[j]; }
  const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const D = det(A);
  if (Math.abs(D) < 1e-9) return null;
  return [0, 1, 2].map(c => det(A.map((row, i) => row.map((x, j) => j === c ? b[i] : x))) / D);
}

/**
 * Several notes' steady harmonics pooled into one envelope: each note's levels taken to its harmonics' total power
 * (0 dB), then averaged in sixth-octave bands (so the high bands, where the harmonics crowd, do not outweigh the low),
 * and the broken line fitted through the bands.
 */
export function pool(summaries) {
  const bands = new Map();
  for (const s of summaries) {
    if (!s.harmonicsDb) continue;
    const tot = 10 * Math.log10(s.harmonicsDb.reduce((a, d) => a + 10 ** (d / 10), 0));
    s.harmonicsDb.forEach((d, h) => { const b = Math.round(Math.log2((h + 1) * s.f0) * 6); (bands.get(b) ?? bands.set(b, []).get(b)).push(d - tot); });
  }
  const pts = [...bands.entries()].sort((a, b) => a[0] - b[0]).map(([b, ds]) => [2 ** (b / 6), mean(ds)]);
  return { ...cutoff(pts), bands: pts.map(([f, d]) => [Math.round(f), r1(d)]) };
}

// ---- sources: the library's samples, the shipped wasm

/** A sample of ui/samples.wav by its name in ui/samples.json: [{ root, sr, data, loop }] (one a root). */
export function librarySample(name) {
  const lib = JSON.parse(readFileSync(join(root, 'ui/samples.json'), 'utf8'));
  const list = (Array.isArray(lib) ? lib : lib.samples ?? lib.zones ?? []).filter(z => z.name === name);
  if (!list.length) throw new Error('no sample named ' + name);
  const wav = readFileSync(join(root, 'ui/samples.wav'));
  const at = wav.indexOf('data', 12) + 8;
  return list.map(z => {
    const data = new Float32Array(z.len);
    for (let i = 0; i < z.len; ++i) data[i] = wav.readInt16LE(at + 2 * (z.offset + i)) / 32768;
    return { root: z.root, sr: z.rate, data, loop: z.loop, tune: z.tune ?? 0 };
  });
}

/** A breath curve "t:v,t:v,..." (seconds, 0..1) as a function of time, straight between the points. */
export function curve(spec) {
  const pts = spec.split(',').map(s => s.split(':').map(Number)).sort((a, b) => a[0] - b[0]);
  return t => {
    if (t <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; ++i) if (t <= pts[i][0]) { const [t0, v0] = pts[i - 1], [t1, v1] = pts[i]; return v0 + (v1 - v0) * (t - t0) / (t1 - t0); }
    return pts[pts.length - 1][1];
  };
}

/**
 * A note through the shipped wasm: the preset's patch on one track (MIDI channel 1), the key held dur seconds at vel,
 * the breath curve sent as channel pressure every block, extra routes "SRC>DST:amt" added. Left channel, 48 kHz.
 */
export async function render({ preset, key, vel = 100, dur = 2, tail = 0.5, breath = null, routes = [], ops = [], sr = 48000 }) {
  const require = createRequire(import.meta.url);
  const S88Engine = require(join(root, 'ui/s88engine.js'));
  const m = await S88Engine({ wasmBinary: readFileSync(join(root, 'ui/s88engine.wasm')), print() {}, printErr() {} });
  const block = 128;
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(sr, block);
  const libJson = readFileSync(join(root, 'ui/samples.json'), 'utf8'), libBytes = readFileSync(join(root, 'ui/samples.wav'));
  { const pj = str(libJson), pb = m._malloc(libBytes.length); m.HEAPU8.set(libBytes, pb); m._s88_load_library(pj, pb, libBytes.length); m._free(pj); m._free(pb); }
  const tw = readFileSync(join(root, 'ui/tables.wav')), tjs = readFileSync(join(root, 'ui/tables.json'), 'utf8');
  { const pj = str(tjs), pb = m._malloc(tw.length); m.HEAPU8.set(tw, pb); m._s88_load_tables(pj, pb, tw.length); m._free(pj); m._free(pb); }
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); const r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); return r; };
  const patches = JSON.parse(readFileSync(join(root, 'ui/presets/patches.json'), 'utf8'));
  const found = named(patches, preset);
  if (!found) throw new Error('no preset named ' + preset);
  const patch = JSON.parse(JSON.stringify(found.patch));
  for (const o of ops) { const [k, v] = o.split('='); patch.ops[0][k] = Number.isFinite(+v) ? +v : v; } // (operator A's fields: --op pos=10)
  const srcs = ['OFF', 'MOD ENV', 'LFO 1', 'LFO 2', 'GLOBAL LFO', 'VELOCITY', 'KEY', 'MOD WHEEL', 'RANDOM', 'AMP ENV', 'LANE', 'SINGER', 'LFO 3', 'LFO 4', 'RELEASE VEL', 'PRESSURE'];
  for (const r of routes) {
    const [, s, d, a] = r.match(/^(.+?)>(.+):(-?[\d.]+)$/) ?? [];
    if (!s || srcs.indexOf(s) < 0) throw new Error('a route is SRC>DST:amt, SRC one of ' + srcs.join(', '));
    (patch.mod ??= []).push({ src: srcs.indexOf(s), dst: d, amt: +a });
  }
  call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0] }] }));
  const total = Math.ceil((dur + tail) * sr / block) * block, out = new Float32Array(total);
  let last = -1;
  for (let n = 0; n < total; n += block) {
    const t = n / sr;
    if (breath) { const v = Math.max(0, Math.min(127, Math.round(breath(t) * 127))); if (v !== last) { m._s88_midi(0, 0xD0, v, 0); last = v; } }
    if (n === 0) m._s88_midi(0, 0x90, key, vel);
    if (n <= dur * sr && n + block > dur * sr) m._s88_midi(0, 0x80, key, 0);
    m._s88_process(block);
    const p = m._s88_out_left() >> 2;
    out.set(m.HEAPF32.subarray(p, p + block), n);
  }
  return { sr, data: out };
}

// ---- the report

function line(label, s) {
  const a = s.attack ?? {}, v = s.vibrato ?? {}, e = s.envelope ?? {};
  const vib = x => x && x.rate ? `${x.rate} Hz ${x.depth} ${x.unit} p-p (${Math.round((x.share ?? 0) * 100)} %)` : (x?.note ?? '-');
  const out = [
    `${label}: f0 ${s.f0} Hz, steady ${s.steady?.join('..') ?? '-'} s, level ${s.level} dBFS`,
    `  harmonics (dB): ${(s.harmonicsDb ?? []).slice(0, 16).join(' ')}`,
    `  centroid ${s.centroid?.harmonics} harmonics (${s.centroid?.hz} Hz), NHR ${s.nhrDb} dB, envelope knee ${e.knee ?? '-'} Hz (${e.below ?? '-'} / ${e.above ?? '-'} dB/oct)`,
    `  attack ${a.ms} ms (10..90 %), noise leads tone by ${a.noiseLeadMs} ms (pitch window ${a.pitchWindowMs} ms), attack NHR ${a.nhrDb ?? '-'} dB, scoop ${a.scoopCents ?? '-'} c, settles in ${a.settleMs ?? '-'} ms`,
    `  vibrato: pitch ${vib(v.pitch)}; brightness ${vib(v.brightness)}; level ${vib(v.level)}`,
  ];
  if (s.note) out.push('  ' + s.note);
  else if (s.centroidPer10dB) {
    out.push(`  over ${s.levelRangeDb} dB: centroid ${s.centroidPer10dB.harmonics} harmonics a 10 dB (r ${s.centroidPer10dB.r}), pitch ${s.centsPer10dB.cents} c a 10 dB (r ${s.centsPer10dB.r})`);
    out.push(`  brassiness: L_n against L_1 slopes ${s.brassiness.slopes.map(q => q.n + ':' + q.slope).join(' ')}, rise ${s.brassiness.rise} a harmonic`);
  }
  if (s.byBreath) out.push('  by breath: ' + s.byBreath.map(b => `${b.breath}: ${b.level} dB ${b.cents} c ${b.centroid} h`).join(' | '));
  return out.join('\n');
}

async function main(argv) {
  const arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
  const has = k => argv.includes('--' + k);
  const results = [];
  if (arg('wav')) {
    const { sr, data } = readWav(readFileSync(arg('wav')));
    results.push(['WAV ' + arg('wav'), analyse(data, sr, { f0: +arg('f0', 0) || undefined }).summary]);
  } else if (arg('sample')) {
    for (const z of librarySample(arg('sample'))) {
      if (arg('root') && +arg('root') !== z.root) continue;
      const f0 = 440 * 2 ** ((z.root - 69 - z.tune / 100) / 12);
      results.push([`${arg('sample')} root ${z.root}`, analyse(z.data, z.sr, { f0, sustain: [z.loop[0] / z.sr, z.loop[1] / z.sr] }).summary]);
    }
  } else if (arg('preset')) {
    const key = +arg('key', 60), dur = +arg('dur', 2), breath = arg('breath') ? curve(arg('breath')) : null;
    const routes = argv.flatMap((a, i) => a === '--route' ? [argv[i + 1]] : []), ops = argv.flatMap((a, i) => a === '--op' ? [argv[i + 1]] : []);
    const vels = (arg('vels') ?? arg('vel', '100')).split(',').map(Number);
    const all = [];
    for (const vel of vels) {
      const { sr, data } = await render({ preset: arg('preset'), key, vel, dur, breath, routes, ops });
      if (arg('wav-out')) writeFileSync(vels.length > 1 ? arg('wav-out').replace(/\.wav$/, `-${vel}.wav`) : arg('wav-out'), writeWav(sr, data));
      const a = analyse(data.subarray(0, Math.round(dur * sr)), sr, { f0: 440 * 2 ** ((key - 69) / 12), breath });
      const st = a.summary.steady ?? [0, dur]; // (the steady part of each: the attack's own brightening is not the law)
      all.push(...a.frames.filter(f => f.amps && f.voiced && f.t >= st[0] + 0.1 && f.t <= st[1]));
      results.push([`${arg('preset')} key ${key} vel ${vel}`, a.summary]);
      if (has('harmonics')) for (const f of a.frames.filter((f, i) => f.amps && i % 10 === 0)) console.log(`  ${f.t.toFixed(2)} s ${f.level.toFixed(1)} dB: ${f.amps.slice(0, 12).map(x => db(x).toFixed(0)).join(' ')}`);
    }
    if (vels.length > 1) results.push([`${arg('preset')} key ${key} over velocities ${vels.join(',')}`, againstLevel(all)]);
  } else {
    console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).slice(0, 17).join('\n'));
    return;
  }
  if (results.length > 1 && results.every(r => r[1].harmonicsDb)) results.push(['pooled envelope', { envelope: pool(results.map(r => r[1])) }]);
  if (has('json')) { console.log(JSON.stringify(Object.fromEntries(results), null, 1)); return; }
  for (const [label, s] of results) {
    if (s.harmonicsDb) console.log(line(label, s));
    else if (s.envelope?.bands) console.log(`${label}: knee ${s.envelope.knee} Hz, ${s.envelope.below} dB/oct below, ${s.envelope.above} above (rms ${s.envelope.rms} dB)\n  bands (Hz dB): ${s.envelope.bands.map(b => b.join(' ')).join(', ')}`);
    else console.log(label + ': ' + JSON.stringify(s));
  }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main(process.argv.slice(2));
