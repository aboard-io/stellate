// Measure a struck string note: partials, inharmonicity, decay slopes, beating, attack, brightness and knock.
// The numbers behind docs/PIANO.md. Not a test: a measure (its own test is tests/piano-measure.test.mjs).
//
//   node tools/piano_measure.mjs FILE.wav [--key 60 | --f0 261.6] [--from S] [--to S] [--release S] [--json OUT]
//   node tools/piano_measure.mjs --preset "Layered grand, sampled" --key 60 --vel 96 [--seconds 10] [--release 3]
//   node tools/piano_measure.mjs --sample "WARM GRAND" --zone 60 --layer 4      (a zone of ui/samples.wav)
//   node tools/piano_measure.mjs --survey [OUT.json]                             (every source docs/PIANO.md reads)
//   node tools/piano_measure.mjs --ref DIR [--out docs/piano-survey.json] [--source NAME]   (the recorded grand's takes, AIFF)
//   node tools/piano_measure.mjs FILE.aiff --key 60 --long                        (AIFF too; --long: the ring's windows)
//
// FILE.wav: PCM 16, 24 or 32 bit, or float 32, any rate; channels are averaged to mono.
// What each number is, and its limits:
// - Partials: a Hann window from 5 ms after the onset, up to 1 s long, zero padded 8 times or more, peaks found near
//   n f0 sqrt(1 + B n^2) and refined by a parabola on the dB spectrum. f0 and B by least squares on
//   (f_n / n)^2 = f0^2 + f0^2 B n^2, outliers over three times the median residual dropped once.
// - Tracks: a Hann frame of four periods (12 to 150 ms) every 10 ms, one DFT bin a partial. Decay is a line through
//   the dB track, early from the partial's peak to 0.3 s, mid 0.3 to 1 s, late from 1 s to the end, each only where
//   the track is 15 dB over its floor (the louder level half way to a neighbour, at the same time).
// - Beating: the dB track after the peak, less a quadratic trend, its strongest period between 1.5 / span and the
//   frame's limit (0.8 / frame length, 5 Hz in the deep bass). Reported when its depth is 1 dB or more and it stands
//   eight times over the median.
// - Attack: 10 to 90 percent of the peak of the running maximum of a 1 ms RMS envelope, in the first 0.3 s.
// - Centroid and bands: amplitude weighted, 20 Hz to the lower of 16 kHz and Nyquist, over the first 0.3 s.
// - Knock: the first 50 ms fitted by least squares with every found partial (cosine and sine, each times 1, t and
//   t^2); the remainder, corrected for the degrees of freedom the fit used, against the fitted partials, in dB.
//   Partials above those found count as knock, so this reads high in the deep bass.
// - Release (--release S, the key up S seconds after the onset): the broadband and fundamental slope over 50 to
//   500 ms after release, and the time to fall 40 dB.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import presetLibrary from '../ui/library.js';
const { named } = presetLibrary; // (a preset by the name it has or one it had)

const TWO_PI = 2 * Math.PI;

// ---- input ------------------------------------------------------------------------------------------------------
export function readWav(buf) {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const tag = o => String.fromCharCode(buf[o], buf[o + 1], buf[o + 2], buf[o + 3]);
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new Error('not a WAV file');
  let fmt = null, data = null;
  for (let o = 12; o + 8 <= buf.length;) {
    const id = tag(o), size = v.getUint32(o + 4, true);
    if (id === 'fmt ') {
      fmt = { format: v.getUint16(o + 8, true), channels: v.getUint16(o + 10, true), rate: v.getUint32(o + 12, true), bits: v.getUint16(o + 22, true) };
      if (fmt.format === 0xfffe && size >= 40) fmt.format = v.getUint16(o + 32, true);  // (extensible: the sub-format's tag)
    }
    if (id === 'data') data = [o + 8, Math.min(size, buf.length - o - 8)];
    o += 8 + size + (size & 1);
  }
  if (!fmt || !data) throw new Error('WAV without fmt or data');
  const { channels, bits, rate, format } = fmt;
  const bytes = bits / 8, frames = Math.floor(data[1] / (bytes * channels)), out = new Float64Array(frames);
  for (let i = 0; i < frames; ++i) {
    let s = 0;
    for (let c = 0; c < channels; ++c) {
      const o = data[0] + (i * channels + c) * bytes;
      if (format === 3) s += bits === 64 ? v.getFloat64(o, true) : v.getFloat32(o, true);
      else if (bits === 16) s += v.getInt16(o, true) / 32768;
      else if (bits === 24) s += ((buf[o] | buf[o + 1] << 8 | buf[o + 2] << 16) << 8 >> 8) / 8388608;
      else if (bits === 32) s += v.getInt32(o, true) / 2147483648;
      else if (bits === 8) s += (buf[o] - 128) / 128;
    }
    out[i] = s / channels;
  }
  return { x: out, rate };
}

// AIFF (and AIFF-C uncompressed): big-endian PCM 8, 16, 24 or 32 bit. The rate is an 80-bit extended float.
export function readAiff(buf) {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const tag = o => String.fromCharCode(buf[o], buf[o + 1], buf[o + 2], buf[o + 3]);
  if (tag(0) !== 'FORM' || (tag(8) !== 'AIFF' && tag(8) !== 'AIFC')) throw new Error('not an AIFF file');
  let comm = null, data = null;
  for (let o = 12; o + 8 <= buf.length;) {
    const id = tag(o), size = v.getUint32(o + 4, false);
    if (id === 'COMM') {
      const e = v.getUint16(o + 16, false), hi = v.getUint32(o + 18, false), lo = v.getUint32(o + 22, false);
      const rate = (hi * 2 ** 32 + lo) * 2 ** ((e & 0x7fff) - 16383 - 63);
      if (tag(8) === 'AIFC' && size >= 22 && !['NONE', 'twos'].includes(tag(o + 26))) throw new Error('compressed AIFF-C: ' + tag(o + 26));
      comm = { channels: v.getInt16(o + 8, false), frames: v.getUint32(o + 10, false), bits: v.getInt16(o + 14, false), rate: Math.round(rate) };
    }
    if (id === 'SSND') { const off = v.getUint32(o + 8, false); data = [o + 16 + off, Math.min(size - 8 - off, buf.length - o - 16 - off)]; }
    o += 8 + size + (size & 1);
  }
  if (!comm || !data) throw new Error('AIFF without COMM or SSND');
  const { channels, bits, rate } = comm, bytes = Math.ceil(bits / 8);
  const frames = Math.min(comm.frames, Math.floor(data[1] / (bytes * channels))), out = new Float64Array(frames);
  for (let i = 0; i < frames; ++i) {
    let s = 0;
    for (let c = 0; c < channels; ++c) {
      const o = data[0] + (i * channels + c) * bytes;
      if (bytes === 2) s += v.getInt16(o, false) / 32768;
      else if (bytes === 3) s += ((buf[o] << 16 | buf[o + 1] << 8 | buf[o + 2]) << 8 >> 8) / 8388608;
      else if (bytes === 4) s += v.getInt32(o, false) / 2147483648;
      else s += v.getInt8(o) / 128;
    }
    out[i] = s / channels;
  }
  return { x: out, rate };
}
// Where the note starts in a long take with silence (or room noise) before it: the first sample over a tenth of the
// take's peak, walked back while a 1 ms envelope stays over twice the take's noise (its quietest 50 ms), at most
// 30 ms, less 2 ms. analyse() then reads from there.
export function noteStart(x, rate) {
  let p = 0;
  for (let i = 0; i < x.length; ++i) if (Math.abs(x[i]) > Math.abs(x[p])) p = i;
  const peak = Math.abs(x[p]);
  let i = Math.max(0, p - rate);
  while (i < p && Math.abs(x[i]) < 0.1 * peak) ++i;
  const env = envelopeRms(x, rate, 1), w = Math.round(0.05 * rate);
  let noise = Infinity;
  for (let a = 0; a + w < x.length; a += w) { let s = 0; for (let j = a; j < a + w; ++j) s += x[j] * x[j]; noise = Math.min(noise, Math.sqrt(s / w)); }
  const stop = Math.max(0, i - Math.round(0.03 * rate));
  while (i > stop && env[i] > 2 * noise) --i;
  return { start: Math.max(0, i - Math.round(0.002 * rate)), noiseDbfs: db(noise) };
}
export const readAudio = buf => (String.fromCharCode(buf[0], buf[1], buf[2], buf[3]) === 'FORM' ? readAiff : readWav)(buf);

export function writeWav(x, rate) {
  const n = x.length, buf = Buffer.alloc(44 + 2 * n);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + 2 * n, 4); buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(2 * n, 40);
  for (let i = 0; i < n; ++i) buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(x[i] * 32767))), 44 + 2 * i);
  return buf;
}

const UI = new URL('../ui/', import.meta.url);
let library = null;
// A zone of the sample library: its audio as recorded (16 bit, at the zone's own rate) and the zone's notes.
export function libraryZone(name, root, layer = 1) {
  if (!library) {
    const wav = readFileSync(new URL('samples.wav', UI));
    library = { pcm: readWav(wav).x, zones: JSON.parse(readFileSync(new URL('samples.json', UI))) };
  }
  const zones = library.zones.filter(z => z.name === name);
  if (!zones.length) throw new Error('no sample named ' + name);
  const z = zones.find(z => z.root === root && (z.vel || 1) === layer) ?? zones.find(z => root >= z.lo && root <= z.hi && (z.vel || 1) === layer);
  if (!z) throw new Error(`no zone of ${name} at ${root} layer ${layer}`);
  const end = z.loop ? Math.min(z.loop[0], z.len) : z.len;  // (the loop's crossfade is not the recording)
  return { x: library.pcm.slice(z.offset, z.offset + end), rate: z.rate, zone: z, f0: 440 * 2 ** ((z.root - 69) / 12 + (z.tune || 0) / 1200) };
}

// A note through the shipped engine, the way tests/grand.test.mjs plays one: mono (left plus right over two).
let engineP = null;
async function engine() {
  if (engineP) return engineP;
  engineP = (async () => {
    const read = f => readFileSync(new URL(f, UI));
    const m = await createRequire(import.meta.url)('../ui/s88engine.js')({ wasmBinary: read('s88engine.wasm') });
    m._s88_init(48000, 128);
    const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
    const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); m._s88_call(a, b); m._free(a); m._free(b); };
    const samples = read('samples.wav'), data = m._malloc(samples.length), info = str(read('samples.json').toString());
    m.HEAPU8.set(samples, data); m._s88_load_library(info, data, samples.length); m._free(data); m._free(info);
    return { m, call, patches: JSON.parse(read('presets/patches.json')) };
  })();
  return engineP;
}
export async function renderNote(preset, key, vel, seconds = 3, release = null, patchEdit = null) {
  const { m, call, patches } = await engine(), block = 128, rate = 48000;
  const found = named(patches, preset);
  if (!found) throw new Error('no preset named ' + preset);
  const patch = patchEdit ? { ...found.patch, ...patchEdit } : found.patch;
  call('setSong', JSON.stringify({ tracks: [{ patch, sends: [0, 0, 0] }] }));
  for (let i = 0; i < 50; ++i) m._s88_process(block);
  const n = Math.ceil(seconds * rate / block) * block, out = new Float64Array(n);
  const off = release == null ? -1 : Math.round(release * rate / block) * block;
  call('noteOn', 0, key, vel);
  for (let i = 0; i < n; i += block) {
    if (i === off) call('noteOff', 0, key);
    m._s88_process(block);
    const l = m._s88_out_left() >> 2, r = m._s88_out_right() >> 2;
    for (let j = 0; j < block; ++j) out[i + j] = 0.5 * (m.HEAPF32[l + j] + m.HEAPF32[r + j]);
  }
  if (release == null) call('noteOff', 0, key);
  for (let i = 0; i < 1500; ++i) m._s88_process(block);  // (let the voice die before the next note)
  return { x: out, rate };
}

// ---- numerics ---------------------------------------------------------------------------------------------------
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; ++i) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -TWO_PI / len, wr = Math.cos(a), wi = Math.sin(a), half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < half; ++k) {
        const p = i + k, q = p + half;
        const tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr;
        re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}
const pow2 = n => 2 ** Math.ceil(Math.log2(Math.max(2, n)));
const db = a => 20 * Math.log10(Math.max(a, 1e-12));
function line(ts, ys) {  // least squares y = a + b t
  const n = ts.length;
  if (n < 2) return null;
  let st = 0, sy = 0, stt = 0, sty = 0;
  for (let i = 0; i < n; ++i) { st += ts[i]; sy += ys[i]; stt += ts[i] * ts[i]; sty += ts[i] * ys[i]; }
  const d = n * stt - st * st;
  if (!(Math.abs(d) > 1e-15)) return null;
  const b = (n * sty - st * sy) / d;
  return { a: (sy - b * st) / n, b };
}
function median(a) { const s = Float64Array.from(a).sort(); return s.length ? s[s.length >> 1] : NaN; }
function solve(A, b, n) {  // Cholesky with a whisper of ridge; A is n x n row major, overwritten
  let tr = 0;
  for (let i = 0; i < n; ++i) tr += A[i * n + i];
  const ridge = 1e-9 * tr / n;
  for (let i = 0; i < n; ++i) A[i * n + i] += ridge;
  for (let j = 0; j < n; ++j) {
    let s = A[j * n + j];
    for (let k = 0; k < j; ++k) s -= A[j * n + k] ** 2;
    const d = Math.sqrt(Math.max(s, 1e-300));
    A[j * n + j] = d;
    for (let i = j + 1; i < n; ++i) {
      let t = A[i * n + j];
      for (let k = 0; k < j; ++k) t -= A[i * n + k] * A[j * n + k];
      A[i * n + j] = t / d;
    }
  }
  const y = Float64Array.from(b);
  for (let i = 0; i < n; ++i) { for (let k = 0; k < i; ++k) y[i] -= A[i * n + k] * y[k]; y[i] /= A[i * n + i]; }
  for (let i = n - 1; i >= 0; --i) { for (let k = i + 1; k < n; ++k) y[i] -= A[k * n + i] * y[k]; y[i] /= A[i * n + i]; }
  return y;
}

// ---- the measures -----------------------------------------------------------------------------------------------
export function envelopeRms(x, rate, ms = 1) {
  const w = Math.max(1, Math.round(rate * ms / 1000)), out = new Float64Array(x.length);
  let s = 0;
  for (let i = 0; i < x.length; ++i) {
    s += x[i] * x[i];
    if (i >= w) s -= x[i - w] * x[i - w];
    out[Math.max(0, i - (w >> 1))] = Math.sqrt(Math.max(s, 0) / w);
  }
  return out;
}

export function onsetAndAttack(x, rate) {
  const look = Math.min(x.length, Math.round(0.5 * rate));
  let peak = 0;
  for (let i = 0; i < look; ++i) peak = Math.max(peak, Math.abs(x[i]));
  let onset = 0;
  while (onset < look && Math.abs(x[onset]) < 0.01 * peak) ++onset;
  const env = envelopeRms(x, rate, 1), end = Math.min(x.length, onset + Math.round(0.3 * rate));
  let top = 0;
  for (let i = onset; i < end; ++i) top = Math.max(top, env[i]);
  let t10 = -1, t90 = -1, run = 0;
  for (let i = Math.max(0, onset - Math.round(0.005 * rate)); i < end; ++i) {
    run = Math.max(run, env[i]);
    if (t10 < 0 && run >= 0.1 * top) t10 = i;
    if (t90 < 0 && run >= 0.9 * top) { t90 = i; break; }
  }
  return { onset, attackMs: t10 >= 0 && t90 >= 0 ? 1000 * (t90 - t10) / rate : null, peakDbfs: db(peak) };
}

// The rise of the note's energy (docs/PIANO.md 10.1): the RMS over a period of f0 (2 to 10 ms, so that it follows the
// energy and not the waveform's crests), from where the 1 ms envelope first reaches a tenth of its peak (the fit's
// alignment: a key's own noise 20 to 30 ms ahead of the strings, the touch precursor, stays under it), the time from
// 10% to 90% of its largest value in the next 300 ms. attackMs, the 1 ms envelope's, reads when the waveform's crest
// first comes near its largest, which in the middle register is set by beats and swells, not by the blow
export function riseOf(x, rate, f0) {
  const e1 = envelopeRms(x, rate, 1), look = Math.min(x.length, Math.round(0.5 * rate));
  let pk = 0;
  for (let i = 0; i < look; ++i) pk = Math.max(pk, e1[i]);
  let a = 0;
  while (a < look && e1[a] < 0.1 * pk) ++a;
  const e = envelopeRms(x, rate, Math.min(10, Math.max(2, 1000 / f0))), end = Math.min(x.length, a + Math.round(0.3 * rate));
  let top = 0;
  for (let i = a; i < end; ++i) top = Math.max(top, e[i]);
  let t10 = -1, t90 = -1;
  for (let i = Math.max(0, a - Math.round(0.02 * rate)); i < end; ++i) {
    if (t10 < 0 && e[i] >= 0.1 * top) t10 = i;
    if (e[i] >= 0.9 * top) { t90 = i; break; }
  }
  return t10 >= 0 && t90 >= 0 ? 1000 * (t90 - t10) / rate : null;
}

export function spectrum(x, rate, from, len, pad = 8) {
  const n = Math.min(len, x.length - from), m = pow2(n * pad), re = new Float64Array(m), im = new Float64Array(m);
  let wsum = 0;
  for (let i = 0; i < n; ++i) { const w = 0.5 - 0.5 * Math.cos(TWO_PI * (i + 0.5) / n); re[i] = x[from + i] * w; wsum += w; }
  fft(re, im);
  const S = new Float64Array(m >> 1);
  for (let k = 0; k < S.length; ++k) S[k] = db(2 * Math.hypot(re[k], im[k]) / wsum);
  return { S, df: rate / m };
}

function peakNear(sp, fc, hw) {
  const { S, df } = sp, lo = Math.max(1, Math.floor((fc - hw) / df)), hi = Math.min(S.length - 2, Math.ceil((fc + hw) / df));
  if (hi <= lo) return null;
  let k = lo;
  for (let i = lo; i <= hi; ++i) if (S[i] > S[k]) k = i;
  if (k === lo || k === hi) return null;  // (a rising edge: the peak is someone else's)
  const a = S[k - 1], b = S[k], c = S[k + 1], d = a - 2 * b + c, p = d < 0 ? 0.5 * (a - c) / d : 0;
  const flo = Math.max(1, Math.floor((fc - hw * 1.4) / df)), fhi = Math.min(S.length - 1, Math.ceil((fc + hw * 1.4) / df));
  return { f: (k + p) * df, level: b - 0.25 * (a - c) * p, floor: median(S.subarray(flo, fhi)) };
}

export function fitB(parts) {  // (f_n / n)^2 = f0^2 (1 + B n^2), by least squares in n^2
  const fit = ps => {
    const l = line(ps.map(p => p.n * p.n), ps.map(p => (p.f / p.n) ** 2));
    if (!l || l.a <= 0) return null;
    const f0 = Math.sqrt(l.a), B = l.b / l.a;
    const cents = ps.map(p => 1200 * Math.log2(p.f / (p.n * f0 * Math.sqrt(Math.max(1 + B * p.n * p.n, 1e-9)))));
    return { f0, B, cents, rms: Math.sqrt(cents.reduce((s, c) => s + c * c, 0) / cents.length) };
  };
  // Drop the worst partial while the fit is off by more than 2 cents rms, up to a third of them: a wrong peak (a
  // phantom, the soundboard, a missing fundamental's neighbour) must not bend the curve.
  let kept = parts.slice(), r = fit(kept);
  while (r && r.rms > 2 && kept.length > Math.max(3, Math.ceil(parts.length * 2 / 3))) {
    let w = 0;
    r.cents.forEach((c, i) => { if (Math.abs(c) > Math.abs(r.cents[w])) w = i; });
    kept.splice(w, 1);
    r = fit(kept) ?? r;
  }
  return r && { f0: r.f0, B: r.B, rmsCents: r.rms, used: kept.length };
}

export function findPartials(x, rate, onset, f0Guess, { seconds = 1, maxPartials = 64, maxHz = Infinity, known = null } = {}) {
  const from = onset + Math.round(0.005 * rate), len = Math.round(Math.min(seconds, (x.length - from) / rate) * rate);
  const sp = spectrum(x, rate, from, len), top = sp.S.reduce((m, v) => Math.max(m, v), -Infinity);
  const limit = Math.min(0.45 * rate, maxHz);
  const parts = [];
  let f0 = known?.f0 ?? f0Guess, B = known?.B ?? 0, misses = 0;  // (known: f0 and B from elsewhere, not refitted)
  for (let n = 1; n <= 400 && parts.length < maxPartials && misses < 6; ++n) {
    const fp = n * f0 * Math.sqrt(1 + Math.max(B, 0) * n * n);
    if (fp > limit) break;
    const pk = peakNear(sp, fp, 0.35 * f0);
    if (pk && pk.level > pk.floor + 12 && pk.level > top - 90 && Math.abs(pk.f - fp) < 0.35 * f0) {
      parts.push({ n, f: pk.f, level: pk.level });
      misses = 0;
      if (known) { /* (the curve is given) */ } else if (parts.length >= 3) { const r = fitB(parts); if (r && Math.abs(Math.log2(r.f0 / f0Guess)) < 0.06 && r.B > -2e-5 && r.B < 0.05) { f0 = r.f0; B = Math.max(r.B, 0); } }
      else if (parts.length >= 1 && n <= 2) f0 = parts.reduce((s, p) => s + p.f / p.n, 0) / parts.length;
    } else ++misses;
  }
  const fit = known ? { ...known, rmsCents: null, used: parts.length } : parts.length >= 3 ? fitB(parts) : null;
  return { parts, fit, windowS: len / rate, topDb: top };
}

// One DFT bin a frame along a partial: its level in dB at each frame's centre (seconds from the onset).
export function track(x, rate, onset, f, frame, hop, from = 0, to = Infinity) {
  const w = new Float64Array(frame);
  let wsum = 0;
  for (let i = 0; i < frame; ++i) { w[i] = 0.5 - 0.5 * Math.cos(TWO_PI * (i + 0.5) / frame); wsum += w[i]; }
  const cw = Math.cos(TWO_PI * f / rate), sw = Math.sin(TWO_PI * f / rate);
  const t = [], level = [];
  const first = Math.max(0, onset + Math.round(from * rate) - (frame >> 1));
  const last = Math.min(x.length - frame, onset + Math.round(Math.min(to, 1e6) * rate) - (frame >> 1));
  for (let s = first; s <= last; s += hop) {
    let re = 0, im = 0, c = 1, si = 0;
    for (let i = 0; i < frame; ++i) {
      const v = x[s + i] * w[i];
      re += v * c; im -= v * si;
      const tc = c * cw - si * sw; si = c * sw + si * cw; c = tc;
    }
    t.push((s + frame / 2 - onset) / rate);
    level.push(db(2 * Math.hypot(re, im) / wsum));
  }
  return { t, level };
}

function slope(tr, a, b, floor) {
  const ts = [], ys = [];
  for (let i = 0; i < tr.t.length; ++i) if (tr.t[i] >= a && tr.t[i] <= b && tr.level[i] > floor(tr.t[i]) + 15) { ts.push(tr.t[i]); ys.push(tr.level[i]); }
  if (ts.length < 5 || ts[ts.length - 1] - ts[0] < 0.6 * (b - a) * 0.5) return null;
  const l = line(ts, ys);
  return l ? +l.b.toFixed(2) : null;
}

export function beating(tr, from, to, maxHz, floor = () => -Infinity) {
  const ts = [], ys = [];
  for (let i = 0; i < tr.t.length; ++i) if (tr.t[i] >= from && tr.t[i] <= to && tr.level[i] > floor(tr.t[i]) + 15) { ts.push(tr.t[i]); ys.push(tr.level[i]); }
  const span = ts.length ? ts[ts.length - 1] - ts[0] : 0;
  if (ts.length < 20 || span < 0.6) return null;
  // detrend by a quadratic in t
  const n = ts.length, M = new Float64Array(9), v = new Float64Array(3), t0 = ts[0];
  for (let i = 0; i < n; ++i) {
    const u = ts[i] - t0, b = [1, u, u * u];
    for (let r = 0; r < 3; ++r) { v[r] += b[r] * ys[i]; for (let c = 0; c < 3; ++c) M[r * 3 + c] += b[r] * b[c]; }
  }
  const q = solve(M, v, 3), r = ys.map((y, i) => { const u = ts[i] - t0; return y - q[0] - q[1] * u - q[2] * u * u; });
  const lo = 1.5 / span, hi = Math.min(maxHz, 15);
  if (hi <= lo) return null;
  const grid = [], power = [];
  for (let fb = lo; fb <= hi; fb += Math.min(0.01, (hi - lo) / 200)) {
    let c = 0, s = 0;
    for (let i = 0; i < n; ++i) { const p = TWO_PI * fb * ts[i]; c += r[i] * Math.cos(p); s += r[i] * Math.sin(p); }
    grid.push(fb); power.push(c * c + s * s);
  }
  let k = 0;
  for (let i = 1; i < power.length; ++i) if (power[i] > power[k]) k = i;
  if (k === 0 || k === power.length - 1) return null;
  const depth = 2 * 2 * Math.sqrt(power[k]) / n;  // (peak to peak of the fitted sinusoid)
  const prominent = power[k] > 8 * median(power);
  return depth >= 1 && prominent ? { hz: +grid[k].toFixed(2), depthDb: +depth.toFixed(1) } : null;
}

export function brightness(x, rate, onset, seconds = 0.3) {
  const pre = Math.round(0.005 * rate), from = Math.max(0, onset - pre), n = Math.min(x.length - from, Math.round(seconds * rate) + pre);
  const fall = Math.round(0.05 * rate), m = pow2(n * 2), re = new Float64Array(m), im = new Float64Array(m);
  for (let i = 0; i < n; ++i) {
    const w = i < pre ? 0.5 - 0.5 * Math.cos(Math.PI * i / pre) : i > n - fall ? 0.5 + 0.5 * Math.cos(Math.PI * (i - (n - fall)) / fall) : 1;
    re[i] = x[from + i] * w;
  }
  fft(re, im);
  const df = rate / m, top = Math.min(16000, rate / 2), bands = [[20, 250], [250, 1000], [1000, 4000], [4000, 16000]];
  let num = 0, den = 0, total = 0;
  const e = bands.map(() => 0);
  for (let k = Math.ceil(20 / df); k * df < top; ++k) {
    const a = Math.hypot(re[k], im[k]), f = k * df;
    num += f * a; den += a; total += a * a;
    bands.forEach(([lo, hi], i) => { if (f >= lo && f < hi) e[i] += a * a; });
  }
  return { centroidHz: den > 0 ? +(num / den).toFixed(0) : null, bandsDb: Object.fromEntries(bands.map(([lo, hi], i) => [`${lo}-${hi}`, +(10 * Math.log10(Math.max(e[i], 1e-30) / Math.max(total, 1e-30))).toFixed(1)])), topHz: top };
}

export function knock(x, rate, onset, freqs, seconds = 0.05) {
  const from = Math.max(0, onset - Math.round(0.002 * rate)), n = Math.min(x.length - from, Math.round((seconds + 0.002) * rate));
  const fs = freqs.filter(f => f < 0.45 * rate).slice(0, 48), P = fs.length * 6;
  if (!fs.length || n < 2 * P) return null;
  const A = new Float64Array(P * P), b = new Float64Array(P), basis = new Float64Array(P);
  const fill = i => {
    const t = i / rate, u = i / n;
    for (let j = 0; j < fs.length; ++j) {
      const c = Math.cos(TWO_PI * fs[j] * t), s = Math.sin(TWO_PI * fs[j] * t), o = j * 6;
      basis[o] = c; basis[o + 1] = s; basis[o + 2] = c * u; basis[o + 3] = s * u; basis[o + 4] = c * u * u; basis[o + 5] = s * u * u;
    }
  };
  for (let i = 0; i < n; ++i) {
    fill(i);
    const y = x[from + i];
    for (let r = 0; r < P; ++r) {
      const br = basis[r];
      b[r] += br * y;
      const row = r * P;
      for (let c = 0; c <= r; ++c) A[row + c] += br * basis[c];
    }
  }
  for (let r = 0; r < P; ++r) for (let c = r + 1; c < P; ++c) A[r * P + c] = A[c * P + r];
  const coef = solve(A, b, P);
  let model = 0, resid = 0;
  for (let i = 0; i < n; ++i) {
    fill(i);
    let y = 0;
    for (let r = 0; r < P; ++r) y += coef[r] * basis[r];
    model += y * y; resid += (x[from + i] - y) ** 2;
  }
  resid *= n / (n - P);
  return { knockDb: +(10 * Math.log10(Math.max(resid, 1e-30) / Math.max(model, 1e-30))).toFixed(1), partials: fs.length };
}

export const RING = [[0.05, 0.3], [0.3, 1], [1, 3], [3, 10], [10, 30], [30, 60]];
// Everything about one note. opts: f0 (a guess: the key's pitch), from/to (seconds of x to read), release (seconds
// after the onset the key went up), track (how many partials to follow, 24).
export function analyse(x0, rate, opts = {}) {
  const a = Math.round((opts.from ?? 0) * rate), b = Math.min(x0.length, Math.round((opts.to ?? Infinity) * rate) || x0.length);
  const x = x0.subarray ? x0.subarray(a, b) : x0.slice(a, b);
  const { onset, attackMs, peakDbfs } = onsetAndAttack(x, rate);
  const dur = (x.length - onset) / rate;
  const guess = opts.f0 ?? (opts.key != null ? 440 * 2 ** ((opts.key - 69) / 12) : 261.63);
  const release = opts.release ?? null;
  const { parts, fit } = findPartials(x, rate, onset, guess, { seconds: Math.min(1, release ?? 1), maxPartials: opts.maxPartials ?? 64, known: opts.known ?? null });
  const f0 = fit?.f0 ?? (parts[0] ? parts[0].f / parts[0].n : guess);
  const frame = Math.round(Math.min(0.15, Math.max(0.012, 4 / f0)) * rate), hop = Math.round(0.01 * rate);
  const end = Math.min(dur, release ?? Infinity), maxBeat = Math.min(0.8 * rate / frame, 15);
  const strongest = parts.length ? Math.max(...parts.map(p => p.level)) : 0;
  const tracked = parts.slice(0, opts.track ?? 24).map(p => {
    const tr = track(x, rate, onset, p.f, frame, hop, 0, end);
    // The floor: the louder of the levels half way to each neighbour, which falls as their leakage does.
    const up = track(x, rate, onset, p.f + f0 / 2, frame, hop * 5, 0, end), down = track(x, rate, onset, Math.max(p.f - f0 / 2, f0 / 4), frame, hop * 5, 0, end);
    const floor = t => {
      const i = Math.max(0, Math.min(up.t.length - 1, Math.round((t - (up.t[0] ?? 0)) / (5 * hop / rate))));
      return up.level.length ? Math.max(up.level[i], down.level[i] ?? -240) : -240;
    };
    let k = 0;
    for (let i = 0; i < tr.t.length && tr.t[i] <= 0.15; ++i) if (tr.level[i] > tr.level[k]) k = i;
    const tp = tr.t[k] ?? 0;
    const out = {
      n: p.n, hz: +p.f.toFixed(3), cents: +(1200 * Math.log2(p.f / (p.n * f0))).toFixed(2), levelDb: +(p.level - strongest).toFixed(1),
      early: slope(tr, tp, 0.3, floor), mid: end >= 0.8 ? slope(tr, 0.3, Math.min(1, end), floor) : null,
      late: end >= 1.5 ? slope(tr, 1, end - frame / rate / 2, floor) : null,
      beat: beating(tr, tp + 0.05, end - frame / rate / 2, maxBeat, floor),
    };
    // the long ring (opts.long): each window's mean level (dB re the strongest partial's peak) and slope (dB/s), where
    // the track is 10 dB over its floor for at least half the window
    if (opts.long) out.ring = RING.map(([w0, w1]) => {
      const ts = [], ys = [];
      for (let i = 0; i < tr.t.length; ++i) if (tr.t[i] >= w0 && tr.t[i] < w1 && tr.level[i] > floor(tr.t[i]) + 10) { ts.push(tr.t[i]); ys.push(tr.level[i]); }
      const span = Math.min(w1, end) - w0;
      if (span <= 0 || ts.length < 5 || ts.length * hop / rate < 0.5 * span) return null;
      const l = line(ts, ys);
      return { db: +(ys.reduce((a, b) => a + b, 0) / ys.length - strongest).toFixed(1), slope: l ? +l.b.toFixed(2) : null };
    });
    if (release != null && dur > release + 0.5) {
      const after = track(x, rate, onset, p.f, frame, hop, release, Math.min(dur, release + 0.6));
      const ts = [], ys = [];
      after.t.forEach((t, i) => { if (t >= release + 0.05 && t <= release + 0.5 && after.level[i] > floor(t) + 15) { ts.push(t); ys.push(after.level[i]); } });
      const l = ts.length >= 5 ? line(ts, ys) : null;
      out.release = l ? +l.b.toFixed(1) : null;
    }
    return out;
  });
  const fund = tracked.find(p => p.n === 1) ?? tracked[0];
  const t60 = s => (s != null && s < 0 ? +(-60 / s).toFixed(2) : null);
  const res = {
    rate, seconds: +dur.toFixed(3), onsetS: +((a + onset) / rate).toFixed(4), peakDbfs: +peakDbfs.toFixed(1), attackMs: attackMs && +attackMs.toFixed(2), riseMs: (r => r && +r.toFixed(2))(riseOf(x, rate, f0)),
    f0: +f0.toFixed(3), centsFromEqual: opts.key != null ? +(1200 * Math.log2(f0 / (440 * 2 ** ((opts.key - 69) / 12)))).toFixed(1) : null,
    p1Hz: parts[0]?.n === 1 ? +parts[0].f.toFixed(3) : null,
    p1CentsFromEqual: parts[0]?.n === 1 && opts.key != null ? +(1200 * Math.log2(parts[0].f / (440 * 2 ** ((opts.key - 69) / 12)))).toFixed(1) : null,
    B: fit ? +fit.B.toExponential(3) : null, rmsCents: fit?.rmsCents != null ? +fit.rmsCents.toFixed(2) : null, partialsFound: parts.length,
    frameMs: +(1000 * frame / rate).toFixed(1), beatLimitHz: +maxBeat.toFixed(1),
    ...brightness(x, rate, onset),
    knock: knock(x, rate, onset, parts.map(p => p.f)),
    t60: fund ? { n: fund.n, early: t60(fund.early), mid: t60(fund.mid), late: t60(fund.late) } : null,
    partials: tracked,
  };
  res.centroidHarmonic = res.centroidHz ? +(res.centroidHz / f0).toFixed(2) : null;
  if (release != null && dur > release + 0.3) {
    const env = envelopeRms(x, rate, 10), at = onset + Math.round(release * rate);
    const ts = [], ys = [];
    for (let i = at + Math.round(0.05 * rate); i < Math.min(x.length, at + Math.round(0.5 * rate)); i += Math.round(0.005 * rate)) { ts.push((i - at) / rate); ys.push(db(env[i])); }
    const l = line(ts, ys), ref = db(env[Math.max(0, at - Math.round(0.01 * rate))]);
    let fall40 = null;
    for (let i = at; i < x.length; ++i) if (db(env[i]) < ref - 40) { fall40 = +((i - at) / rate).toFixed(3); break; }
    res.release = { atS: release, broadbandDbPerS: l ? +l.b.toFixed(1) : null, fall40S: fall40, fundamentalDbPerS: fund?.release ?? null };
  }
  return res;
}

// ---- report -----------------------------------------------------------------------------------------------------
const fmt = (v, d = 1) => v == null ? '-' : typeof v === 'number' ? v.toFixed(d) : String(v);
export function table(r, title = '') {
  const L = [];
  if (title) L.push(title);
  L.push(`f0 ${fmt(r.f0, 3)} Hz (${fmt(r.centsFromEqual)} cents from equal; partial 1 ${fmt(r.p1CentsFromEqual)}), B ${r.B ?? '-'} (rms ${fmt(r.rmsCents, 2)} cents, ${r.partialsFound} partials)`);
  L.push(`peak ${fmt(r.peakDbfs)} dBFS, attack ${fmt(r.attackMs, 2)} ms, centroid ${fmt(r.centroidHz, 0)} Hz (harmonic ${fmt(r.centroidHarmonic, 2)}), knock ${fmt(r.knock?.knockDb)} dB`);
  L.push(`bands ${Object.entries(r.bandsDb).map(([k, v]) => k + ' ' + v).join(', ')} dB; T60 of partial ${r.t60?.n}: early ${fmt(r.t60?.early, 2)}, mid ${fmt(r.t60?.mid, 2)}, late ${fmt(r.t60?.late, 2)} s`);
  if (r.release) L.push(`release at ${r.release.atS} s: ${fmt(r.release.broadbandDbPerS)} dB/s broadband, ${fmt(r.release.fundamentalDbPerS)} dB/s fundamental, 40 dB down in ${fmt(r.release.fall40S, 3)} s`);
  L.push('  n        Hz   cents   level  early    mid   late   beat Hz  depth' + (r.release ? '  release' : ''));
  for (const p of r.partials) {
    L.push(`${String(p.n).padStart(3)} ${fmt(p.hz, 2).padStart(9)} ${fmt(p.cents, 2).padStart(7)} ${fmt(p.levelDb).padStart(7)} ${fmt(p.early).padStart(6)} ${fmt(p.mid).padStart(6)} ${fmt(p.late).padStart(6)} ${fmt(p.beat?.hz, 2).padStart(9)} ${fmt(p.beat?.depthDb).padStart(6)}` + (r.release ? fmt(p.release).padStart(9) : ''));
  }
  return L.join('\n');
}

// ---- the survey docs/PIANO.md reads -----------------------------------------------------------------------------
const KEYS = [21, 33, 45, 57, 60, 69, 81, 93, 105], VELS = [32, 64, 96, 127];
function brief(r) {
  const p = n => r.partials.find(q => q.n === n);
  return {
    f0: r.f0, cents: r.centsFromEqual, p1Cents: r.p1CentsFromEqual, B: r.B, rmsCents: r.rmsCents, parts: r.partialsFound, peak: r.peakDbfs, attackMs: r.attackMs, riseMs: r.riseMs,
    centroid: r.centroidHz, harm: r.centroidHarmonic, bands: r.bandsDb, knock: r.knock?.knockDb,
    p1: p(1) && { early: p(1).early, mid: p(1).mid, late: p(1).late, beat: p(1).beat },
    p2: p(2) && { early: p(2).early, mid: p(2).mid, late: p(2).late, beat: p(2).beat },
    p4: p(4) && { early: p(4).early, mid: p(4).mid, late: p(4).late, beat: p(4).beat },
    hi: (() => { const q = r.partials.filter(q => q.early != null).at(-1); return q && { n: q.n, early: q.early }; })(),
    t60: r.t60, release: r.release ?? undefined,
  };
}
function row(label, b) {
  const bt = q => q?.beat ? `${q.beat.hz}/${q.beat.depthDb}` : '-';
  return [label.padEnd(26), fmt(b.f0, 2).padStart(8), fmt(b.cents).padStart(6), (b.B == null ? '-' : b.B.toExponential(2)).padStart(9), String(b.parts).padStart(3),
    fmt(b.peak).padStart(6), fmt(b.attackMs).padStart(6), fmt(b.centroid, 0).padStart(6), fmt(b.knock).padStart(6),
    fmt(b.p1?.early).padStart(6), fmt(b.p1?.mid).padStart(6), fmt(b.p1?.late).padStart(6), fmt(b.p2?.early).padStart(6), fmt(b.p2?.late).padStart(6),
    bt(b.p1).padStart(9), bt(b.p2).padStart(9)].join(' ');
}
const HEAD = 'source'.padEnd(26) + '      f0  cents         B  np   peak    atk  centr  knock  p1 ea  p1 mi  p1 la  p2 ea  p2 la   beat p1   beat p2';

export async function survey() {
  const out = { units: 'decay in dB/s (early 0 to 0.3 s, mid 0.3 to 1 s, late after 1 s), beat Hz/depth dB, attack ms, centroid Hz, knock dB', sources: {} };
  const say = (label, b) => { console.log(row(label, b)); return b; };
  console.log(HEAD);
  const gp = out.sources['GRAND PIANO'] = [];
  for (const root of [34, 46, 62, 74, 90]) {
    const z = libraryZone('GRAND PIANO', root, 1);
    gp.push({ key: root, ...say(`GRAND PIANO ${root}`, brief(analyse(z.x, z.rate, { f0: z.f0, key: root }))) });
  }
  const wg = out.sources['WARM GRAND (VCSL)'] = [];
  for (const root of [24, 36, 48, 58, 70, 84, 93, 105]) for (const layer of [1, 2, 3, 4]) {
    const z = libraryZone('WARM GRAND', root, layer);
    wg.push({ key: root, layer, ...say(`WARM GRAND ${root} v${layer}`, brief(analyse(z.x, z.rate, { f0: z.f0, key: root }))) });
  }
  for (const name of ['Layered grand, sampled', 'Grand piano, model']) { // (the sampled grand, and the modelled one: Piano.cpp)
    const cg = out.sources[`${name} (engine)`] = [];
    for (const key of KEYS) for (const vel of VELS) {
      const { x, rate } = await renderNote(name, key, vel, 10);
      cg.push({ key, vel, ...say(`${name} ${key} v${vel}`, brief(analyse(x, rate, { key }))) });
    }
    const rel = out.sources[`${name} release at 3 s, vel 96`] = [];
    for (const key of KEYS) {
      const { x, rate } = await renderNote(name, key, 96, 5, 3);
      const r = analyse(x, rate, { key, release: 3 - 0 });
      rel.push({ key, ...r.release });
      console.log(`${name} release ${key}: ${fmt(r.release?.broadbandDbPerS)} dB/s, fundamental ${fmt(r.release?.fundamentalDbPerS)} dB/s, 40 dB in ${fmt(r.release?.fall40S, 3)} s`);
    }
  }
  return out;
}

// ---- the recorded concert grand (outside the repo: docs/PIANO.md 9) -----------------------------------------------
// Files named Piano.<pp|mf|ff>.<note>.aiff (flats as b: Bb0, Eb2, Gb3), each one long take. Every take is read from
// its note's start (noteStart) to its end, with the long ring's windows (RING).
export const NOTE = n => { const m = /^([A-G])(b|#)?(-?\d)$/.exec(n); return m && 12 * (+m[3] + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === 'b' ? -1 : m[2] === '#' ? 1 : 0); };
export function refTakes(dir) {
  return readdirSync(dir).map(f => /^Piano\.(pp|mf|ff)\.([A-G]b?\d)\.aiff$/.exec(f)).filter(Boolean)
    .map(m => ({ file: join(dir, m[0]), dyn: m[1], note: m[2], key: NOTE(m[2]) })).sort((a, b) => a.key - b.key || 'pp mf ff'.indexOf(a.dyn) - 'pp mf ff'.indexOf(b.dyn));
}
// A take's note is the one it sounds (some of the lowest takes are named a semitone or two from what they sound):
// partial 1 from a first look (partials under 2 kHz), the key nearest it. f0 and B are fitted on the loudest take of
// each key, partials under 2 kHz, at most 30 (above that the deep bass's search loses count), and the softer takes
// are read on that curve: their own fits are noise
export function refRead(take) {
  const { x, rate } = readAiff(readFileSync(take.file)), ns = noteStart(x, rate);
  return { x: x.subarray(ns.start), rate, startS: ns.start / rate, noiseDbfs: ns.noiseDbfs };
}
export function refKey(t) {
  if (t.named >= 90) { // (the top: partial 1 is the strongest peak within a tone and a half of the name)
    const f = 440 * 2 ** ((t.named - 69) / 12), sp = spectrum(t.x, t.rate, onsetAndAttack(t.x, t.rate).onset + Math.round(0.005 * t.rate), Math.round(0.5 * t.rate));
    let k = Math.floor(f * 0.9 / sp.df);
    for (let i = k; i < f * 1.1 / sp.df; ++i) if (sp.S[i] > sp.S[k]) k = i;
    return Math.round(69 + 12 * Math.log2(k * sp.df / 440) - 0.3);  // (less the stretch, about 30 cents at the top)
  }
  const look = findPartials(t.x, t.rate, onsetAndAttack(t.x, t.rate).onset, 440 * 2 ** ((t.named - 69) / 12), { maxPartials: 12, maxHz: 2000 });
  const f0 = look.fit?.f0 ?? (look.parts[0] && look.parts[0].f / look.parts[0].n);
  return f0 ? Math.round(69 + 12 * Math.log2(f0 / 440)) : t.named;
}
export function refSurvey(dir, trustNames = false) {
  const takes = refTakes(dir).map(t => { const a = refRead(t); return { ...t, named: t.key, ...a }; });
  // (PROFILES: --names keeps every take at the key its name gives. Sets whose names were checked by pitch need it: in
  // the deep bass and at C8 the first look finds another peak, and moved A0 to 16 and C8 to 109)
  if (!trustNames) for (const t of takes) t.key = refKey(t);
  const out = [], loudest = new Map();
  for (const t of takes) { const l = loudest.get(t.key); if (!l || 'pp mf ff'.indexOf(t.dyn) > 'pp mf ff'.indexOf(l.dyn)) loudest.set(t.key, t); }
  const curve = new Map();
  for (const [key, t] of loudest) {
    const r = findPartials(t.x, t.rate, onsetAndAttack(t.x, t.rate).onset, 440 * 2 ** ((key - 69) / 12), { maxPartials: 30, maxHz: 2000 + 20 * 440 * 2 ** ((key - 69) / 12) });
    if (r.fit && r.fit.B > 0) curve.set(key, { f0: r.fit.f0, B: r.fit.B, rmsCents: r.fit.rmsCents, used: r.fit.used });
  }
  console.log('note    dyn key   peak  noise   B          p1 cents  atk ms  centroid  4-16k  knock  p1 T60 late  p1 beat   p1 ring dB/s by window');
  takes.sort((a, b) => a.key - b.key || 'pp mf ff'.indexOf(a.dyn) - 'pp mf ff'.indexOf(b.dyn));
  for (const t of takes) {
    const known = curve.get(t.key);
    const r = analyse(t.x, t.rate, { key: t.key, long: true, track: 20, known: known && { f0: known.f0, B: known.B } });
    const b = brief(r), p1 = r.partials.find(q => q.n === 1);
    const ring = r.partials.slice(0, 16).map(q => ({ n: q.n, levelDb: q.levelDb, ring: q.ring }));
    out.push({ file: t.file.split('/').pop(), named: t.named, dyn: t.dyn, key: t.key, seconds: r.seconds, noiseDbfs: +t.noiseDbfs.toFixed(1), fitRmsCents: known?.rmsCents && +known.rmsCents.toFixed(2), ...b, ring });
    console.log(`${(t.note + (t.named !== t.key ? '>' + t.key : '')).padEnd(7)} ${t.dyn}  ${String(t.key).padStart(3)} ${fmt(r.peakDbfs).padStart(6)} ${fmt(t.noiseDbfs).padStart(6)}  ${(r.B ?? 0).toExponential(2).padStart(9)} ${fmt(r.p1CentsFromEqual).padStart(8)} ${fmt(r.attackMs).padStart(7)} ${fmt(r.centroidHz, 0).padStart(8)} ${fmt(r.bandsDb['4000-16000']).padStart(6)} ${fmt(r.knock?.knockDb).padStart(6)} ${fmt(r.t60?.late).padStart(9)}  ${(p1?.beat ? p1.beat.hz + '/' + p1.beat.depthDb : '-').padStart(9)}   ${(p1?.ring ?? []).map(w => w ? fmt(w.slope) : '-').join(' ')}`);
  }
  return out;
}

// ---- command line -----------------------------------------------------------------------------------------------
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2), opt = {}, pos = [];
  for (let i = 0; i < args.length; ++i) {
    if (args[i].startsWith('--')) { const k = args[i].slice(2); opt[k] = args[i + 1] && !args[i + 1].startsWith('--') ? args[++i] : true; }
    else pos.push(args[i]);
  }
  const num = k => opt[k] != null && opt[k] !== true ? +opt[k] : undefined;
  if (opt.ref) { // the recorded grand, into the survey's REF GRAND (the rest of the survey kept)
    // (PROFILES, docs/PIANO.md 9.14: --source NAME --out FILE, another grand's survey in a file of its own, outside the
    // repository; a new file is made)
    const out = opt.out ?? 'docs/piano-survey.json', res = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : { sources: {} };
    res.sources[opt.source ?? 'REF GRAND (recorded concert grand, pp mf ff)'] = refSurvey(opt.ref, !!opt.names);
    writeFileSync(out, JSON.stringify(res, null, 1));
  } else if (opt.survey) {
    const res = await survey();
    if (opt.survey !== true) {
      // (the recorded grand's section is kept: it is read from files outside the repository, by --ref)
      const REF = 'REF GRAND (recorded concert grand, pp mf ff)';
      try { const old = JSON.parse(readFileSync(opt.survey, 'utf8')).sources[REF]; if (old) res.sources[REF] = old; } catch { /* (a new file) */ }
      writeFileSync(opt.survey, JSON.stringify(res, null, 1));
    }
  } else {
    let x, rate, title, key = num('key'), f0 = num('f0');
    if (opt.preset) {
      ({ x, rate } = await renderNote(opt.preset, key ?? 60, num('vel') ?? 96, num('seconds') ?? 3, num('release')));
      title = `${opt.preset} key ${key ?? 60} velocity ${num('vel') ?? 96}`;
      key ??= 60;
      if (opt.wav) writeFileSync(opt.wav, writeWav(x, rate));
    } else if (opt.sample) {
      const z = libraryZone(opt.sample, num('zone') ?? 60, num('layer') ?? 1);
      ({ x, rate } = z); f0 ??= z.f0; key ??= z.zone.root;
      title = `${opt.sample} zone ${z.zone.root} layer ${z.zone.vel ?? 1} (${(x.length / rate).toFixed(2)} s at ${rate} Hz)`;
    } else if (pos[0]) {
      ({ x, rate } = readAudio(readFileSync(pos[0])));
      if (opt.long) x = x.subarray(noteStart(x, rate).start);
      title = pos[0];
    } else {
      console.log('usage: see the top of tools/piano_measure.mjs');
      process.exit(1);
    }
    const r = analyse(x, rate, { key, f0, from: num('from'), to: num('to'), release: num('release'), long: !!opt.long });
    console.log(table(r, title));
    if (opt.long) for (const p of r.partials) console.log(`ring ${p.n}: ` + (p.ring ?? []).map((w, i) => `${RING[i].join('-')} s ${w ? fmt(w.db) + ' dB ' + fmt(w.slope) + ' dB/s' : '-'}`).join(', '));
    if (opt.json) writeFileSync(opt.json, JSON.stringify(r, null, 1));
  }
}
