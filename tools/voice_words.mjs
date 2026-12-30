// VOICE WORDS: how distinct the engine's sung sounds are, measured (docs/VOICE-MEASURED.md section 8; Paul on pass
// one: "The phonemes are not distinguishable and sound very synthesized"). Nothing is trained and nothing downloaded:
//   vowels      the five vowels (a e i o u) held, each engine, a man (TENOR, G3) and a woman (SOPRANO, D4): F1 and F2
//               (LPC over the held part), in Bark; the vowel space's area (the pentagon i e a o u) and the distance of
//               its closest pair. With --ref, the same of VocalSet's long tones (straight, the low note: f0 under
//               350 Hz), each singer, the medians of the men and the women.
//   consonants  twenty consonants each sung twenty ways (four vowels after it, five pitches), "AA1" then the
//               consonant and its vowel on the next note: the spectrum through the consonant (20 mel bands, three
//               slices of the 210 ms before and into the vowel's beat, in dB against the vowel), each token put to the
//               nearest centroid of the others (leave one out): the share right and the pairs most confused, each
//               engine. (Real singers' consonants have no labels here: the engine's own separability only.)
//   sibilants   a sung phrase's S and SH: their 4-8 kHz level against the phrase's vowels and their length, found the
//               same way in the engine's phrase and (--ref) in the pop a cappellas and VocalSet's excerpts.
//
//   node tools/voice_words.mjs [--engines 0,1,2,3] [--ref] [--parts vowels,consonants,sibilants] [--json out.json]
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { referenceRoot } from './reference-root.mjs';
import { fft } from './wind_measure.mjs';
import { sing, formantsOf, track, median, readWav, resampleTo } from './voice_measure.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const REF = join(referenceRoot, 'voice');
const ENGINES = ['KLATT', 'TUBE', 'FOF', 'CUBE'];
const bark = f => 13 * Math.atan(0.00076 * f) + 3.5 * Math.atan((f / 7500) ** 2);
const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;

// ---- vowels
const VOWELS = [['i', 'IY1'], ['e', 'E'], ['a', 'AA1'], ['o', 'O'], ['u', 'UW1']]; // (E, O: the pure vowels, VocalSet's e and o held)
function f1f2(x, sr, t0, t1, frames = null) {
  const F1 = [], F2 = [];
  for (let t = t0; t + 0.03 <= t1; t += 0.02) {
    if (frames) { const f = frames[Math.round(t / 0.005)]; if (!f || !f.voiced || f.f0 > 350) continue; }
    const s = Math.round(t * sr), fr = formantsOf(x.subarray(s, s + Math.round(0.03 * sr)), sr, { order: 12, rate: 11000 });
    const q = fr.filter(z => z.f > 200);
    if (q.length >= 2) { F1.push(q[0].f); F2.push(q[1].f); }
  }
  return F1.length >= 3 ? { F1: median(F1), F2: median(F2) } : null;
}
function space(pts) { // pts: {i,e,a,o,u: {F1,F2}} -> area (Bark^2) and the closest pair
  const order = ['i', 'e', 'a', 'o', 'u'].filter(k => pts[k]);
  const P = order.map(k => [bark(pts[k].F2), bark(pts[k].F1)]);
  let area = 0;
  for (let i = 0; i < P.length; ++i) { const [x0, y0] = P[i], [x1, y1] = P[(i + 1) % P.length]; area += x0 * y1 - x1 * y0; }
  let close = { d: Infinity };
  for (let i = 0; i < order.length; ++i) for (let j = i + 1; j < order.length; ++j) { const d = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]); if (d < close.d) close = { d: r2(d), pair: order[i] + '-' + order[j] }; }
  return { area: r1(Math.abs(area) / 2), closest: close, pts: Object.fromEntries(order.map(k => [k, { F1: Math.round(pts[k].F1), F2: Math.round(pts[k].F2) }])) };
}
async function engineVowels(eng) {
  const out = {};
  for (const [who, vt, key] of [['man', 1, 55], ['woman', 3, 62]]) {
    const pts = {};
    for (const [k, ph] of VOWELS) {
      const r = await sing({ preset: 'Lead singer, sung', set: { engine: eng, voiceType: vt, choir: 1 }, notes: [{ key, dur: 1.4, w: 'ah', ph }], seq: true, bpm: 120, vib: 0 }).catch(() => null);
      if (!r) continue;
      pts[k] = f1f2(r.data, r.sr, 0.5, 1.2);
    }
    out[who] = space(pts);
  }
  return out;
}
function wavOf(file) { const b = readFileSync(file); const w = readWav(b); return { sr: w.sr, data: Float32Array.from(w.data) }; }
function refVowels() {
  const dir = join(REF, 'vocalset/FULL'), res = { man: [], woman: [] };
  for (const s of readdirSync(dir)) {
    const who = s.startsWith('female') ? 'woman' : 'man', id = (who === 'woman' ? 'f' : 'm') + s.replace(/\D/g, '');
    const pts = {};
    for (const [k] of VOWELS) {
      const f = join(dir, s, 'long_tones/straight', `${id}_long_straight_${k}.wav`);
      if (!existsSync(f)) continue;
      const { sr, data } = wavOf(f), frames = track(data, sr);
      pts[k] = f1f2(data, sr, 0, data.length / sr / 3, frames); // (the first of its three notes: the low one)
    }
    if (Object.values(pts).filter(Boolean).length === 5) res[who].push({ id, ...space(pts) });
  }
  const sum = a => ({ n: a.length, area: r1(median(a.map(q => q.area))), closest: r2(median(a.map(q => q.closest.d))), pairs: a.map(q => q.closest.pair).join(' ') });
  return { man: sum(res.man), woman: sum(res.woman), singers: res };
}

// ---- consonants
const CONS = ['B', 'D', 'G', 'P', 'T', 'K', 'M', 'N', 'L', 'R', 'W', 'Y', 'F', 'V', 'S', 'Z', 'SH', 'TH', 'DH', 'HH'];
const NEXT = ['AA1', 'IY1', 'UW1', 'EH1'];
const MEL = 20;
function melBank(sr, N) {
  const mel = f => 2595 * Math.log10(1 + f / 700), inv = m => 700 * (10 ** (m / 2595) - 1);
  const lo = mel(100), hi = mel(Math.min(11000, sr / 2 - 100)), c = Array.from({ length: MEL + 2 }, (_, i) => inv(lo + (hi - lo) * i / (MEL + 1)));
  return Array.from({ length: MEL }, (_, b) => { const w = new Float64Array(N / 2); for (let k = 0; k < N / 2; ++k) { const f = k * sr / N; w[k] = f > c[b] && f < c[b + 2] ? (f < c[b + 1] ? (f - c[b]) / (c[b + 1] - c[b]) : (c[b + 2] - f) / (c[b + 2] - c[b + 1])) : 0; } return w; });
}
function melDb(x, sr, a, b, bank) {
  const N = 1024, out = new Float64Array(MEL);
  let frames = 0;
  for (let s = a; s + N <= b; s += N / 4, ++frames) {
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; ++i) re[i] = (x[s + i] ?? 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
    fft(re, im);
    for (let m = 0; m < MEL; ++m) { let e = 0; const w = bank[m]; for (let k = 0; k < N / 2; ++k) if (w[k]) e += w[k] * (re[k] * re[k] + im[k] * im[k]); out[m] += e; }
  }
  return Array.from(out, e => 10 * Math.log10(e / Math.max(1, frames) + 1e-20));
}
async function engineConsonants(eng, { bpm = 100 } = {}) {
  const tokens = [];
  const pitches = [50, 53, 55, 57, 60];
  for (const C of CONS) for (const V of NEXT) for (const key of [pitches[(CONS.indexOf(C) + NEXT.indexOf(V)) % 5]]) {
    const step = 60 / bpm / 4;
    const r = await sing({ preset: 'Lead singer, sung', set: { engine: eng, voiceType: 1, choir: 1 }, seq: true, bpm, vib: 0, tail: 0.3, notes: [{ key, dur: 4 * step, w: 'ah', ph: 'AA1' }, { key: key + 2, dur: 4 * step, w: 'ba', ph: `${C} ${V}` }] }).catch(e => { console.error(e.message); return null; });
    if (!r) continue;
    const sr = r.sr, x = r.data, beat = Math.round(4 * step * sr), bank = melBank(sr, 1024);
    const vow = melDb(x, sr, beat + Math.round(0.1 * sr), beat + Math.round(0.25 * sr), bank), vl = Math.max(...vow);
    const f = [];
    for (const [a, b] of [[-0.21, -0.12], [-0.13, -0.04], [-0.05, 0.05]]) for (const v of melDb(x, sr, beat + Math.round(a * sr), beat + Math.round(b * sr) + 1024, bank)) f.push(v - vl);
    tokens.push({ C, V, key, f });
  }
  // a second set at other pitches, for twenty tokens a consonant
  for (const C of CONS) for (const V of NEXT) for (let p = 0; p < 4; ++p) {
    const key = pitches[(CONS.indexOf(C) + NEXT.indexOf(V) + 1 + p) % 5] + (p === 3 ? 7 : 0);
    const step = 60 / bpm / 4;
    const r = await sing({ preset: 'Lead singer, sung', set: { engine: eng, voiceType: 1, choir: 1 }, seq: true, bpm, vib: 0, tail: 0.3, notes: [{ key, dur: 4 * step, w: 'ah', ph: 'AA1' }, { key: key + 2, dur: 4 * step, w: 'ba', ph: `${C} ${V}` }] }).catch(() => null);
    if (!r) continue;
    const sr = r.sr, x = r.data, beat = Math.round(4 * step * sr), bank = melBank(sr, 1024);
    const vow = melDb(x, sr, beat + Math.round(0.1 * sr), beat + Math.round(0.25 * sr), bank), vl = Math.max(...vow);
    const f = [];
    for (const [a, b] of [[-0.21, -0.12], [-0.13, -0.04], [-0.05, 0.05]]) for (const v of melDb(x, sr, beat + Math.round(a * sr), beat + Math.round(b * sr) + 1024, bank)) f.push(v - vl);
    tokens.push({ C, V, key, f });
  }
  return classify(tokens);
}
function classify(tokens) {
  const D = tokens[0].f.length, mu = new Float64Array(D), sd = new Float64Array(D);
  for (const t of tokens) for (let i = 0; i < D; ++i) { t.f[i] = Math.max(t.f[i], -60); mu[i] += t.f[i] / tokens.length; }
  for (const t of tokens) for (let i = 0; i < D; ++i) sd[i] += (t.f[i] - mu[i]) ** 2 / tokens.length;
  const z = tokens.map(t => ({ ...t, z: t.f.map((v, i) => (v - mu[i]) / Math.sqrt(sd[i] + 1e-9)) }));
  const conf = {};
  let right = 0;
  for (const t of z) {
    let best = null, bd = Infinity;
    for (const C of CONS) {
      const others = z.filter(q => q.C === C && q !== t);
      if (!others.length) continue;
      let d = 0;
      for (let i = 0; i < D; ++i) { let m = 0; for (const q of others) m += q.z[i]; d += (t.z[i] - m / others.length) ** 2; }
      if (d < bd) { bd = d; best = C; }
    }
    if (best === t.C) ++right; else { const k = [t.C, best].sort().join('-'); conf[k] = (conf[k] ?? 0) + 1; }
  }
  const pairs = Object.entries(conf).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `${k} ${n}`);
  const per = {};
  for (const C of CONS) { const mine = z.filter(t => t.C === C); per[C] = mine.length; }
  return { tokens: z.length, correct: r2(right / z.length), confused: pairs };
}

// ---- sibilants: the frames whose 4-8 kHz band is over the 0.1-2 kHz band by 6 dB, within 35 dB of the loudest
function sibilants(x, sr) {
  const N = 1024, hop = Math.round(0.01 * sr), fr = [];
  for (let s = 0; s + N <= x.length; s += hop) {
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; ++i) re[i] = x[s + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
    fft(re, im);
    let lo = 0, hi = 0, all = 0;
    for (let k = 1; k < N / 2; ++k) { const f = k * sr / N, p = re[k] * re[k] + im[k] * im[k]; all += p; if (f >= 100 && f < 2000) lo += p; else if (f >= 4000 && f < 8000) hi += p; }
    fr.push({ lo: 10 * Math.log10(lo + 1e-20), hi: 10 * Math.log10(hi + 1e-20), all: 10 * Math.log10(all + 1e-20) });
  }
  const top = Math.max(...fr.map(f => f.all));
  const voiced = fr.filter(f => f.lo > f.hi + 10 && f.all > top - 25).map(f => f.all), vlev = median(voiced);
  const runs = [];
  let s = -1;
  for (let i = 0; i <= fr.length; ++i) {
    const on = i < fr.length && fr[i].hi > fr[i].lo + 6 && fr[i].all > top - 35;
    if (on && s < 0) s = i;
    if (!on && s >= 0) { if (i - s >= 3) runs.push({ ms: (i - s) * 10, db: Math.max(...fr.slice(s, i).map(f => f.hi)) - vlev }); s = -1; }
  }
  return { n: runs.length, ms: r1(median(runs.map(r => r.ms))), db: r1(median(runs.map(r => r.db))) };
}
const PHRASE = 'Soft voi- ces shift through thin fog now, sing sweet- ly sis- ter, so- lace starts'.split(' ');
async function engineSibilants(eng) {
  const notes = PHRASE.map((w, i) => ({ key: [55, 57, 59, 60, 59, 57, 55, 57, 59, 60, 62, 60, 59, 57][i % 14], dur: 0.3, w }));
  const r = await sing({ preset: 'Lead singer, sung', set: { engine: eng, voiceType: 1, choir: 1 }, seq: true, bpm: 100, notes, tail: 0.5 });
  return sibilants(r.data, r.sr);
}
function decode(file) { // (an mp3 or flac read through ffmpeg, mono 44.1 kHz, the first 60 s)
  const raw = execFileSync('ffmpeg', ['-v', 'quiet', '-t', '60', '-i', file, '-ac', '1', '-ar', '44100', '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  return { sr: 44100, data: new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4) };
}
function refSibilants() {
  const pop = readdirSync(join(REF, 'pop-ccmixter')).filter(f => /\.(mp3|flac|wav)$/.test(f)).slice(0, 24).map(f => { try { return sibilants(...Object.values(decode(join(REF, 'pop-ccmixter', f))).reverse()); } catch { return null; } }).filter(q => q && q.n > 3);
  const dir = join(REF, 'vocalset/FULL'), cls = [];
  for (const s of readdirSync(dir)) for (const ex of ['caro', 'dona', 'row']) {
    const id = (s.startsWith('female') ? 'f' : 'm') + s.replace(/\D/g, ''), f = join(dir, s, 'excerpts/straight', `${id}_${ex}_straight.wav`);
    if (existsSync(f)) { const w = wavOf(f), q = sibilants(w.data, w.sr); if (q.n >= 1) cls.push(q); }
  }
  const sum = a => ({ files: a.length, ms: r1(median(a.map(q => q.ms))), db: r1(median(a.map(q => q.db))) });
  return { pop: sum(pop), classical: sum(cls) };
}

const args = process.argv.slice(2), opt = k => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : null; };
const engines = (opt('engines') ?? '0,1,2,3').split(',').map(Number), parts = (opt('parts') ?? 'vowels,consonants,sibilants').split(',');
const out = { engines: {} };
for (const e of engines) {
  const o = out.engines[ENGINES[e]] = {};
  if (parts.includes('vowels')) o.vowels = await engineVowels(e);
  if (parts.includes('consonants')) o.consonants = await engineConsonants(e);
  if (parts.includes('sibilants')) o.sibilants = await engineSibilants(e);
  console.log(ENGINES[e], JSON.stringify({ man: o.vowels && { area: o.vowels.man.area, closest: o.vowels.man.closest }, woman: o.vowels && { area: o.vowels.woman.area, closest: o.vowels.woman.closest }, consonants: o.consonants, sibilants: o.sibilants }));
}
if (args.includes('--ref')) {
  out.ref = {};
  if (parts.includes('vowels')) { out.ref.vowels = refVowels(); console.log('REF vowels', JSON.stringify({ man: out.ref.vowels.man, woman: out.ref.vowels.woman })); }
  if (parts.includes('sibilants')) { out.ref.sibilants = refSibilants(); console.log('REF sibilants', JSON.stringify(out.ref.sibilants)); }
}
if (opt('json')) writeFileSync(opt('json'), JSON.stringify(out, null, 1));
