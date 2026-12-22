// The long tail of a piano note, 5 to 20 s after the blow: how pure it is (docs/PIANO.md 9.9). Three numbers a window:
//   between  the energy between the note's partials against the energy in them, dB, with the take's own noise (its
//            spectrum before the blow) taken away first, so a recording's hiss does not count as impurity
//   wobble   each partial's level less a quadratic trend, rms dB (partials 1 to 8 that stand 15 dB over the floor):
//            how much the partials swell and fade as their modes beat and trade energy
//   corr     the correlation of left and right (1 mono), and the spread of the level difference between them over
//            the windows, dB (the image moving as modes with their own positions decay at their own rates)
//
//   node tools/piano_tail.mjs --ref DIR [--keys 36,48,60,72,84] [--dyn mf]     the recorded grand's takes
//   node tools/piano_tail.mjs --model [--keys ...] [--vel 80] [--pedal] [--sympathy N] [--json OUT]   MODEL GRAND, the key held
//   --from S --to S   the span read (default 5 to 20 s); each number is given for its first third and the rest
//
// Windows: 1 s Blackman-Harris every 0.5 s (zero padded twice), partial bands +-max(6 Hz, 0.4 % of f), 20 Hz to
// 5 kHz; a pure partial reads about -75 dB between. The
// partials' frequencies come from the take's first second (tools/piano_measure.mjs findPartials).
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fft, findPartials, noteStart, track } from './piano_measure.mjs';
import presetLibrary from '../ui/library.js';
const { named } = presetLibrary; // (a preset by the name it has or one it had)

const TWO_PI = 2 * Math.PI;
const db = x => 10 * Math.log10(Math.max(x, 1e-30));
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const nameOf = k => NAMES[k % 12] + (Math.floor(k / 12) - 1);

// a stereo AIFF: both channels
export function readAiffStereo(buf) {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const tag = o => String.fromCharCode(buf[o], buf[o + 1], buf[o + 2], buf[o + 3]);
  let comm = null, data = null;
  for (let o = 12; o + 8 <= buf.length;) {
    const id = tag(o), size = v.getUint32(o + 4, false);
    if (id === 'COMM') {
      const e = v.getUint16(o + 16, false), hi = v.getUint32(o + 18, false), lo = v.getUint32(o + 22, false);
      comm = { channels: v.getInt16(o + 8, false), frames: v.getUint32(o + 10, false), bits: v.getInt16(o + 14, false), rate: Math.round((hi * 2 ** 32 + lo) * 2 ** ((e & 0x7fff) - 16383 - 63)) };
    }
    if (id === 'SSND') { const off = v.getUint32(o + 8, false); data = [o + 16 + off, size - 8 - off]; }
    o += 8 + size + (size & 1);
  }
  const { channels, bits, rate } = comm, bytes = bits / 8, frames = Math.min(comm.frames, Math.floor(data[1] / (bytes * channels)));
  const L = new Float64Array(frames), R = new Float64Array(frames);
  for (let i = 0; i < frames; ++i) {
    const o = data[0] + i * channels * bytes;
    L[i] = v.getInt16(o, false) / 32768;
    R[i] = channels > 1 ? v.getInt16(o + bytes, false) / 32768 : L[i];
  }
  return { L, R, rate };
}

// a window's power spectrum on an FFT of m points (n <= m samples, Blackman-Harris, sidelobes under -92 dB, over the window's sum of squares: the same
// scale for any n, so a shorter window of noise reads on the same grid); and the complex spectrum
function power(x, from, n, m) {
  const re = new Float64Array(m), im = new Float64Array(m);
  let w2 = 0;
  for (let i = 0; i < n; ++i) { const u = TWO_PI * (i + 0.5) / n, w = 0.35875 - 0.48829 * Math.cos(u) + 0.14128 * Math.cos(2 * u) - 0.01168 * Math.cos(3 * u); re[i] = (x[from + i] ?? 0) * w; w2 += w * w; }
  fft(re, im);
  const P = new Float64Array(m >> 1);
  for (let k = 0; k < P.length; ++k) P[k] = (re[k] * re[k] + im[k] * im[k]) / w2;
  return { P, re, im };
}

// one note's tail. L, R the channels; onset in samples; parts [{n, f}]
export function tailOf(L, R, rate, onset, parts, { from = 5, to = 20, noise = null } = {}) {
  const M = new Float64Array(L.length);
  for (let i = 0; i < L.length; ++i) M[i] = 0.5 * (L[i] + R[i]);
  const n = Math.round(1 * rate), m = 1 << Math.ceil(Math.log2(n * 2)), df = rate / m;
  const inBand = new Uint8Array(m >> 1), use = new Uint8Array(m >> 1);
  for (let k = 0; k < use.length; ++k) use[k] = k * df >= 20 && k * df <= 5000;
  for (const p of parts) {
    if (p.f > 5000) continue;
    const hw = Math.max(6, 0.004 * p.f);
    for (let k = Math.max(0, Math.floor((p.f - hw) / df)); k <= Math.min(use.length - 1, Math.ceil((p.f + hw) / df)); ++k) inBand[k] = 1;
  }
  // the noise: the mean power spectrum of 0.5 s windows before the blow (none for the model)
  let N = null;
  if (noise) {
    N = new Float64Array(m >> 1);
    let c = 0;
    const w = Math.min(n, noise);
    for (let a = 0; a + w <= noise; a += w >> 1) { const { P } = power(M, a, w, m); for (let k = 0; k < N.length; ++k) N[k] += P[k]; ++c; }
    if (c) for (let k = 0; k < N.length; ++k) N[k] /= c; else N = null;
  }
  const rows = [];
  for (let t = from; t + 1 <= to; t += 0.5) {
    const a = onset + Math.round(t * rate);
    if (a + n > M.length) break;
    const { P } = power(M, a, n, m), l = power(L, a, n, m), r = power(R, a, n, m);
    let ein = 0, ebt = 0, nb = 0, cx = 0, pl = 0, pr = 0;
    for (let k = 0; k < P.length; ++k) {
      if (!use[k]) continue;
      if (inBand[k]) { ein += P[k]; cx += l.re[k] * r.re[k] + l.im[k] * r.im[k]; pl += l.re[k] * l.re[k] + l.im[k] * l.im[k]; pr += r.re[k] * r.re[k] + r.im[k] * r.im[k]; }
      else { ebt += Math.max(0, P[k] - (N ? N[k] : 0)); nb += N ? N[k] : 0; }
    }
    // (the correlation and the level difference on the partials' bins only: the room's hum and hiss left out)
    rows.push({ t, between: db(ebt / ein), noiseShare: N ? db(nb / (ebt + nb)) : null, corr: cx / Math.sqrt(pl * pr + 1e-60), ild: db(pl / (pr + 1e-60)), level: db(ein + ebt) });
  }
  // wobble: partial tracks, 200 ms frames every 50 ms
  const floorDb = noise ? db(M.slice(0, noise).reduce((s, x) => s + x * x, 0) / Math.max(1, noise)) - 25 : -200;
  const wob = [];
  for (const p of parts.filter(q => q.n <= 8 && q.f < 5000)) {
    const tr = track(M, rate, onset, p.f, Math.round(0.2 * rate), Math.round(0.05 * rate), from, to);
    const ts = [], ys = [];
    const top = Math.max(...tr.level); // (and within 60 dB of the partial's own loudest in the tail: a model has no noise floor)
    for (let i = 0; i < tr.t.length; ++i) if (tr.level[i] > floorDb + 15 && tr.level[i] > top - 60) { ts.push(tr.t[i]); ys.push(tr.level[i]); }
    if (ts.length < 40) continue;
    // a quadratic trend by least squares
    const S = [0, 0, 0, 0, 0], T = [0, 0, 0];
    for (let i = 0; i < ts.length; ++i) { const u = ts[i] - from; let pw = 1; for (let j = 0; j < 5; ++j) { S[j] += pw; if (j < 3) T[j] += pw * ys[i]; pw *= u; } }
    const A = [[S[0], S[1], S[2]], [S[1], S[2], S[3]], [S[2], S[3], S[4]]];
    const det = a => a[0][0] * (a[1][1] * a[2][2] - a[1][2] * a[2][1]) - a[0][1] * (a[1][0] * a[2][2] - a[1][2] * a[2][0]) + a[0][2] * (a[1][0] * a[2][1] - a[1][1] * a[2][0]);
    const D = det(A), q = [0, 1, 2].map(c => det(A.map((r, i) => r.map((x, j) => (j === c ? T[i] : x)))) / D);
    let r2 = 0;
    for (let i = 0; i < ts.length; ++i) { const u = ts[i] - from; r2 += (ys[i] - q[0] - q[1] * u - q[2] * u * u) ** 2; }
    wob.push({ n: p.n, rmsDb: Math.sqrt(r2 / ts.length) });
  }
  const mean = (a, f) => a.length ? a.reduce((s, x) => s + f(x), 0) / a.length : NaN;
  const mid = from + (to - from) / 3; // (the two halves reported: the first third, and the rest)
  const part = (a, b) => rows.filter(r => r.t >= a && r.t < b);
  const ilds = rows.map(r => r.ild), ildMean = mean(ilds, x => x);
  return {
    between5: mean(part(from, mid), r => r.between), between10: mean(part(mid, to), r => r.between),
    corr5: mean(part(from, mid), r => r.corr), corr10: mean(part(mid, to), r => r.corr),
    ildSpread: Math.sqrt(mean(ilds, x => (x - ildMean) ** 2)),
    wobble: mean(wob, w => w.rmsDb), wobbleBy: wob.map(w => `${w.n}:${w.rmsDb.toFixed(1)}`).join(' '),
    rows,
  };
}

const fmt = (x, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : '  -');
function line(label, r) {
  return `${label.padEnd(12)} between ${fmt(r.between5).padStart(6)} ${fmt(r.between10).padStart(6)} dB   wobble ${fmt(r.wobble, 2).padStart(5)} dB   corr ${fmt(r.corr5, 3)} ${fmt(r.corr10, 3)}   ILD spread ${fmt(r.ildSpread, 2)} dB   [${r.wobbleBy}]`;
}

// MODEL GRAND through the wasm, stereo, the key held for `seconds`
export async function renderStereo(key, vel, seconds, { patchEdit = null, pedal = false, events = [] } = {}) {
  const UI = new URL('../ui/', import.meta.url), read = f => readFileSync(new URL(f, UI));
  const m = await createRequire(import.meta.url)('../ui/s88engine.js')({ wasmBinary: read('s88engine.wasm') });
  const rate = 48000, block = 128;
  m._s88_init(rate, block);
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); m._s88_call(a, b); m._free(a); m._free(b); };
  const found = named(JSON.parse(read('presets/patches.json')), 'Grand piano, model');
  const patch = patchEdit ? { ...found.patch, ...patchEdit } : found.patch;
  call('setSong', JSON.stringify({ tracks: [{ patch, sends: [0, 0, 0] }] }));
  for (let i = 0; i < 20; ++i) m._s88_process(block);
  if (pedal) m._s88_midi(0, 176, 64, 127);
  const n = Math.ceil(seconds * rate / block) * block, L = new Float64Array(n), R = new Float64Array(n);
  const onset = Math.round(0.2 * rate / block) * block;
  const ev = [[onset, () => call('noteOn', 0, key, vel)], ...events.map(([t, f]) => [onset + Math.round(t * rate / block) * block, () => f(call, m)])];
  for (let i = 0; i < n; i += block) {
    for (const [at, f] of ev) if (at === i) f();
    m._s88_process(block);
    const l = m._s88_out_left() >> 2, r = m._s88_out_right() >> 2;
    for (let j = 0; j < block; ++j) { L[i + j] = m.HEAPF32[l + j]; R[i + j] = m.HEAPF32[r + j]; }
  }
  return { L, R, rate, onset };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2), opt = {};
  for (let i = 0; i < args.length; ++i) if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[i + 1] && !args[i + 1].startsWith('--') ? args[++i] : true;
  const keys = (opt.keys || '36,48,60,72,84').split(',').map(Number), out = {};
  if (opt.ref) {
    const dyn = opt.dyn || 'mf', files = readdirSync(opt.ref);
    for (const key of keys) {
      const f = files.find(x => x === `Piano.${dyn}.${nameOf(key)}.aiff`);
      if (!f) { console.log(`${nameOf(key)}: no take`); continue; }
      const { L, R, rate } = readAiffStereo(readFileSync(`${opt.ref}/${f}`));
      const M = L.map((x, i) => 0.5 * (x + R[i])), { start } = noteStart(M, rate);
      const pf = findPartials(M, rate, start, 440 * 2 ** ((key - 69) / 12), { seconds: 1, maxHz: 5000 });
      const r = tailOf(L, R, rate, start, pf.parts, { noise: Math.max(0, start - Math.round(0.01 * rate)), from: +(opt.from ?? 5), to: +(opt.to ?? 20) });
      out[key] = r;
      console.log(line(`REF ${nameOf(key)}`, r) + (r.rows[0]?.noiseShare != null ? `   noise share of between ${fmt(r.rows[0].noiseShare)} dB at 5 s` : ''));
    }
  } else {
    const vel = +(opt.vel || 80);
    for (const key of keys) {
      const { L, R, rate, onset } = await renderStereo(key, vel, +(opt.to ?? 20) + 0.6, { pedal: !!opt.pedal, patchEdit: opt.sympathy != null ? { sympathy: +opt.sympathy } : null });
      const M = L.map((x, i) => 0.5 * (x + R[i]));
      const pf = findPartials(M, rate, onset, 440 * 2 ** ((key - 69) / 12), { seconds: 1, maxHz: 5000 });
      const r = tailOf(L, R, rate, onset, pf.parts, { from: +(opt.from ?? 5), to: +(opt.to ?? 20) });
      out[key] = r;
      console.log(line(`MODEL ${nameOf(key)}`, r));
    }
  }
  if (opt.json) writeFileSync(opt.json, JSON.stringify(out, (k, v) => (k === 'rows' ? undefined : v), 1));
}
