// VOICE MORE: the measures docs/VOICE-MEASURED.md lacked at first, taken the same way from the reference recordings and
// from the engine's singers (rendered through ui/s88engine.wasm by tools/voice_measure.mjs's sing):
//   repeats   how alike two repeats of the same note are: "row, row, row" (three notes on one pitch, each its word),
//             the pitch and level contours of each pair over their first 300 ms, RMS apart (cents, dB)
//   shape     a held vibrato's own shape: its rate's and extent's slow drift within the note (3-cycle means: SD Hz,
//             CV %), the slower component under it (SD of the 0.4 s contour, cents), the waveform (share of a cycle
//             within half the extent of its peak: 0.67 a sine, more a square; the rise's share of a cycle: 0.5 even)
//             and the phase of each low harmonic's level against the pitch (H1..H4, degrees, + leads)
//   tuning    women's scales: by vowel and f0, the harmonic envelope's lowest peak (R1 where LPC fails) and H1 against
//             the strongest of H2 and H3 (formant tuning: R1 on f0 lifts H1)
//   joins     a phrase's note joins: the share re-articulated (an unvoiced gap, or a dip over 9 dB) against legato,
//             the dip at a legato join and the gap at a re-articulated one
//   breath    an audible breath before a phrase that starts from silence: the share that have one, its length, its
//             level (1..6 kHz) against the phrase's
//   words     consonants: the unvoiced gaps (ms), the voiced dips (depth dB, ms), F2's time into the vowel, and the
//             pitch through them: the vowel's last 30 ms before a gap and its first 30 ms after against its steady
//             pitch, and the pitch at a voiced dip's floor against the vowel around it (cents)
//
//   node tools/voice_more.mjs ref OUT.json [--jobs 8]     the VocalSet subset ($STELLATE_REF/voice/vocalset/FULL)
//   node tools/voice_more.mjs eng OUT.json [--jobs 8]     the engine: every engine and type
//   node tools/voice_more.mjs table REF.json ENG.json [ENG2.json]   the tables (ENG2: a later engine beside it)
// The references stay outside the repo; this reads them and writes only the JSON asked for.
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { availableParallelism } from 'node:os';
import { referenceRoot } from './reference-root.mjs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { measure, sing, readWav, median, plateaus, voicedRuns, vibrato, words, filtfilt } from './voice_measure.mjs';
import { fit } from './wind_measure.mjs';

const mean = a => { const b = a.filter(Number.isFinite); return b.length ? b.reduce((s, x) => s + x, 0) / b.length : NaN; };
const sd = a => { const b = a.filter(Number.isFinite), m = mean(b); return b.length > 1 ? Math.sqrt(b.reduce((s, x) => s + (x - m) ** 2, 0) / (b.length - 1)) : NaN; };
const smooth = (a, w) => { const h = w >> 1; return a.map((_, i) => mean(a.slice(Math.max(0, i - h), i + h + 1))); };
// (a difference of pitch folded into +-600 cents: a tracker's octave error is not a singer's move)
const fold = c => Number.isFinite(c) ? ((((c + 600) % 1200) + 1200) % 1200) - 600 : c;
const circ = degs => { const d = degs.filter(Number.isFinite); if (!d.length) return NaN; const x = mean(d.map(v => Math.cos(v * Math.PI / 180))), y = mean(d.map(v => Math.sin(v * Math.PI / 180))); return Math.atan2(y, x) * 180 / Math.PI; };

// ---- the measures on one recording or render ------------------------------------------------------------------------

/** A held vibrato note's shape (frames of one plateau). */
export function vibShape(fr) {
  const v = vibrato(fr);
  if (!v.present) return null;
  const f = fr.filter(q => Number.isFinite(q.cents)), dt = f[1].t - f[0].t, c = f.map(q => q.cents);
  const slow = smooth(smooth(c, Math.round(0.36 / dt)), Math.round(0.36 / dt)), y = c.map((q, i) => q - slow[i]);
  const ys = smooth(y, Math.max(3, Math.round(0.2 / v.rate / dt)));
  const ex = [];
  for (let i = 1; i + 1 < ys.length; ++i) {
    const mx = ys[i] > ys[i - 1] && ys[i] >= ys[i + 1], mn = ys[i] < ys[i - 1] && ys[i] <= ys[i + 1];
    if (!mx && !mn) continue;
    const last = ex[ex.length - 1];
    if (last && last.max === mx) { if ((mx && ys[i] > last.v) || (!mx && ys[i] < last.v)) ex[ex.length - 1] = { i, v: ys[i], max: mx }; continue; }
    if (last && (i - last.i) * dt < 0.3 / v.rate) continue;
    ex.push({ i, v: ys[i], max: mx });
  }
  const rates = [], exts = [], rise = [];
  let within = 0, n = 0;
  for (let k = 2; k < ex.length; ++k) {
    const T = (ex[k].i - ex[k - 2].i) * dt;
    rates.push(1 / T);
    exts.push(Math.abs(ex[k - 1].v - (ex[k].v + ex[k - 2].v) / 2) / 2);
    // the rise: from a trough to the next peak, as a share of the cycle
    if (!ex[k - 2].max && ex[k - 1].max) rise.push((ex[k - 1].i - ex[k - 2].i) * dt / T);
    else if (ex[k - 2].max && !ex[k - 1].max) rise.push((ex[k].i - ex[k - 1].i) * dt / T);
    // within half the extent of this half cycle's peak
    const A = Math.abs(ex[k - 1].v - (ex[k].v + ex[k - 2].v) / 2) / 2, mid = (ex[k - 1].v + (ex[k].v + ex[k - 2].v) / 2) / 2;
    const a = Math.round((ex[k - 2].i + ex[k - 1].i) / 2), b = Math.round((ex[k - 1].i + ex[k].i) / 2);
    for (let i = a; i < b; ++i) { ++n; if (Math.abs(ys[i] - mid) > 0.5 * A) ++within; }
  }
  if (rates.length < 5) return null;
  const r3 = smooth(rates, 3), e3 = smooth(exts, 3);
  const ts = f.map(q => q.t), l = fit(ts, slow);
  const H = h => v.harmonics?.find(q => q.h === h);
  return {
    rate: v.rateCycles, extent: v.extent,
    rateSlowSdHz: sd(r3), extentSlowCvPct: 100 * sd(e3) / mean(e3),
    slowCents: sd(slow.map((q, i) => q - (l.a + l.b * ts[i]))),
    nearPeak: n ? within / n : NaN, rise: median(rise),
    ph: [1, 2, 3, 4].map(h => H(h)?.phaseDeg ?? NaN), am: [1, 2, 3, 4].map(h => H(h)?.depth ?? NaN),
  };
}

/** Repeats: the notes of a plateau list on one pitch, in a row (row, row, row): contours over their first 300 ms. */
export function repeats(frames, notes) {
  let same = [];
  for (let k = 0; k < notes.length; ++k) {
    const run = [notes[k]];
    while (k + run.length < notes.length && run.length < 3 && Math.abs(notes[k + run.length].cents - notes[k].cents) < 60) run.push(notes[k + run.length]);
    if (run.length >= 2) { same = run; break; }
  }
  if (same.length < 2) return null;
  const dt = frames[1].t - frames[0].t, L = Math.round(0.3 / dt);
  const cont = n => { const a = frames.slice(n.i0, n.i0 + L); return { c: a.map(q => fold(q.cents - n.cents)), l: a.map(q => q.level - n.level) }; };
  const C = same.map(cont), dc = [], dl = [];
  for (let a = 0; a < C.length; ++a) for (let b = a + 1; b < C.length; ++b) {
    let sc = 0, sl = 0, m = 0;
    for (let i = 0; i < L; ++i) if (Number.isFinite(C[a].c[i]) && Number.isFinite(C[b].c[i])) { sc += (C[a].c[i] - C[b].c[i]) ** 2; sl += (C[a].l[i] - C[b].l[i]) ** 2; ++m; }
    if (m > 20) { dc.push(Math.sqrt(sc / m)); dl.push(Math.sqrt(sl / m)); }
  }
  return dc.length ? { cents: median(dc), db: median(dl), n: same.length } : null;
}

/** Harmonic-envelope peaks of a plateau's median harmonic levels: the lowest peak's frequency, H1 against max(H2, H3). */
function tuningOf(frames, n) {
  const mid = frames.slice(n.i0, n.i1 + 1).filter(q => q.harm && q.t > n.t0 + 0.08 && q.t < n.t1 - 0.05);
  if (mid.length < 8) return null;
  const f0 = median(mid.map(q => q.f0)), H = Math.min(6, ...mid.map(q => q.harm.length));
  const L = Array.from({ length: H }, (_, h) => median(mid.map(q => q.harm[h])));
  let pk = 0; while (pk + 1 < H && L[pk + 1] > L[pk]) ++pk;
  // the peak between harmonics, parabolic in log frequency
  let r1 = (pk + 1) * f0;
  if (pk > 0 && pk + 1 < H) { const a = L[pk - 1], b = L[pk], c = L[pk + 1], den = a - 2 * b + c; if (den < 0) r1 = f0 * (pk + 1) * 2 ** (0.5 * (a - c) / den * Math.log2((pk + 2) / (pk + 1))); }
  return { f0, r1, h1Over: L[0] - Math.max(L[1] ?? -99, L[2] ?? -99), h1h2: L[0] - (L[1] ?? NaN) };
}

/** Joins between a phrase's notes, the pitch through its consonants, the voiced dips, the breath before it. */
export function phrase(x, sr, frames) {
  const dt = frames[1].t - frames[0].t, notes = plateaus(frames, { minS: 0.08 }), out = {};
  const top = Math.max(...frames.map(q => q.level));
  const J = [];
  for (let k = 1; k < notes.length; ++k) {
    const A = notes[k - 1], B = notes[k];
    if (B.t0 - A.t1 > 0.6) continue;
    const mid = frames.slice(A.i1, B.i0 + 1), un = mid.filter(q => !q.voiced).length * dt * 1000;
    const dip = Math.max(A.level, B.level) - Math.min(...frames.slice(Math.max(A.i0, A.i1 - 4), B.i0 + 5).map(q => q.level));
    J.push({ re: un > 20 || dip > 9, dip, gap: un, same: Math.abs(B.cents - A.cents) < 50 });
  }
  const leg = J.filter(j => !j.re), re = J.filter(j => j.re);
  Object.assign(out, { joins: J.length, reShare: J.length ? re.length / J.length : NaN, legatoDipDb: median(leg.map(j => j.dip)), reGapMs: median(re.map(j => j.gap)),
    sameReShare: J.filter(j => j.same).length ? J.filter(j => j.same && j.re).length / J.filter(j => j.same).length : NaN });
  // the pitch at a consonant: a voiced run's last 30 ms and the next one's first 30 ms against their steady
  const runs = voicedRuns(frames, 0.2), exitC = [], entryC = [];
  const steady = r => median(frames.slice(r.i0, r.i1 + 1).filter(q => q.t > r.t0 + 0.08 && q.t < r.t1 - 0.06).map(q => q.cents));
  const w = Math.max(2, Math.round(0.03 / dt));
  for (let k = 1; k < runs.length; ++k) {
    const A = runs[k - 1], B = runs[k];
    if (B.t0 - A.t1 > 0.4) continue;
    const sa = steady(A), sb = steady(B);
    exitC.push(fold(median(frames.slice(A.i1 - w + 1, A.i1 + 1).map(q => q.cents)) - sa));
    entryC.push(fold(median(frames.slice(B.i0, B.i0 + w).map(q => q.cents)) - sb));
  }
  Object.assign(out, { exitCents: median(exitC), entryCents: median(entryC), entryAbsCents: median(entryC.map(Math.abs)) });
  // voiced dips: a level minimum 6 dB under the median of the 300 ms around, voiced all through
  const lv = frames.map(q => q.level), dips = [];
  for (let i = 3; i + 3 < frames.length; ++i) {
    if (!frames[i].voiced || !(lv[i] <= lv[i - 1] && lv[i] < lv[i + 1])) continue;
    const a = Math.max(0, i - Math.round(0.15 / dt)), b = Math.min(frames.length, i + Math.round(0.15 / dt));
    const around = frames.slice(a, b).filter(q => q.voiced);
    if (around.length < (b - a) * 0.9) continue;
    const ref = median(around.map(q => q.level));
    if (ref - lv[i] < 6) continue;
    let s = i, e = i; while (s > a && lv[s - 1] < ref - 3) --s; while (e + 1 < b && lv[e + 1] < ref - 3) ++e;
    const pc = median(around.map(q => q.cents));
    if (dips.length && i - dips[dips.length - 1].i < 0.08 / dt) continue;
    dips.push({ i, db: ref - lv[i], ms: (e - s + 1) * dt * 1000, cents: fold(frames[i].cents - pc) });
  }
  Object.assign(out, { voicedDips: dips.length, dipDb: median(dips.map(d => d.db)), dipMs: median(dips.map(d => d.ms)), dipCents: median(dips.map(d => d.cents)) });
  // a breath before a phrase from silence: 1..6 kHz over the floor for 80 ms or more within 600 ms of the voicing
  const hp = filtfilt(filtfilt(Float64Array.from(x), sr, 'hp', 1000), sr, 'lp', 6000), hop = Math.round(0.01 * sr), env = [];
  for (let i = 0; i + hop <= hp.length; i += hop) { let s = 0; for (let j = 0; j < hop; ++j) s += hp[i + j] ** 2; env.push(10 * Math.log10(s / hop + 1e-20)); }
  const floor = [...env].sort((p, q) => p - q)[Math.floor(env.length * 0.1)];
  const bre = [];
  for (const r of voicedRuns(frames, 0.3)) {
    const before = frames.filter(q => q.t > r.t0 - 0.3 && q.t < r.t0);
    if (before.length < 0.25 / dt || before.some(q => q.voiced || q.level > top - 30)) continue; // (from silence)
    const k1 = Math.floor(r.t0 / 0.01) - 3, k0 = Math.max(0, k1 - 60);
    let len = 0, best = 0, pk = -999;
    for (let k = k0; k < k1; ++k) { if (env[k] > floor + 10) { ++len; pk = Math.max(pk, env[k]); best = Math.max(best, len); } else len = 0; }
    const ph = median(env.slice(Math.floor(r.t0 / 0.01), Math.floor(r.t1 / 0.01)));
    bre.push({ has: best >= 8, ms: best * 10, db: pk - ph });
  }
  Object.assign(out, { phrases: bre.length, breathShare: bre.length ? bre.filter(b => b.has).length / bre.length : NaN, breathMs: median(bre.filter(b => b.has).map(b => b.ms)), breathDb: median(bre.filter(b => b.has).map(b => b.db)) });
  const W = words(x, sr, frames);
  Object.assign(out, { gapMs: W.gapMs, gaps: W.gaps, f2Ms: W.f2TransitionMs });
  out.repeats = repeats(frames, notes);
  return out;
}

async function measureItem(it) {
  let x, sr;
  if (it.wav) ({ sr, data: x } = readWav(readFileSync(it.wav)));
  else ({ sr, data: x } = await sing(it.sing));
  const { frames, summary } = measure(x, sr, it.opt ?? {});
  const out = {};
  if (it.what === 'held') {
    const ns = plateaus(frames, { minS: 1 });
    out.shapes = ns.map(n => vibShape(frames.filter(q => q.t >= n.t0 + 0.4 && q.t <= n.t1 - 0.15))).filter(Boolean);
  } else if (it.what === 'scale') {
    out.tuning = plateaus(frames, { minS: 0.2 }).map(n => tuningOf(frames, n)).filter(Boolean);
  } else if (it.what === 'phrase') {
    Object.assign(out, phrase(x, sr, frames));
    out.f2Ms ??= summary.words?.f2TransitionMs;
  }
  return out;
}

// ---- the items -------------------------------------------------------------------------------------------------------

const TYPE_OF = { f1: 'SOPRANO', f2: 'SOPRANO', f3: 'SOPRANO', f4: 'SOPRANO', f6: 'SOPRANO', f7: 'SOPRANO', f9: 'SOPRANO', f5: 'ALTO', f8: 'ALTO',
  m2: 'TENOR', m3: 'TENOR', m7: 'TENOR', m11: 'TENOR', m1: 'BASS', m5: 'BASS', m6: 'BASS', m10: 'BASS', m4: 'BASS', m8: 'BASS' };
const TYPES = ['BASS', 'TENOR', 'ALTO', 'SOPRANO'], ENGINES = ['KLATT', 'TUBE', 'FOF', 'CUBE'];

function refItems() {
  const FULL = join(referenceRoot, 'voice/vocalset/FULL'), items = [];
  for (const [id, type] of Object.entries(TYPE_OF)) {
    const dir = join(FULL, (id[0] === 'f' ? 'female' : 'male') + id.slice(1)), sid = id;
    const opt = { fmin: type === 'BASS' || type === 'TENOR' ? 55 : 100, fmax: type === 'BASS' || type === 'TENOR' ? 900 : 1500 };
    const add = (sub, what, tag, extra = {}) => { const d = join(dir, sub); if (!existsSync(d)) return; for (const f of readdirSync(d).filter(f => f.endsWith('.wav') && !f.includes('('))) items.push({ singer: sid, type, what, tag, file: f, wav: join(d, f), opt: { ...opt, ...extra } }); };
    add('long_tones/forte', 'held', 'forte');
    if (type === 'ALTO' || type === 'SOPRANO') { add('scales/straight', 'scale', 'straight'); add('arpeggios/straight', 'scale', 'straight'); }
    add('excerpts/straight', 'phrase', 'straight', { words: true });
    add('excerpts/vibrato', 'phrase', 'vibrato', { words: true });
  }
  return items;
}
// the engine's: as tools/voice_survey.mjs sings them (VOX LEAD, one singer, the reference's pitches by type)
const PITCH = { BASS: [48, 55, 64], TENOR: [48, 60, 65], ALTO: [60, 65, 77], SOPRANO: [60, 67, 77] };
const ROW = { lyric: 'row row row your boat gent- ly down the stream', steps: [0, 0, 0, 2, 4, 4, 2, 4, 5, 7], durs: [0.6, 0.6, 0.45, 0.15, 0.6, 0.45, 0.15, 0.45, 0.15, 1.2] };
function engItems(engines = [0, 1, 2, 3], preset = 'Lead singer, sung') {
  const items = [], SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 12, 11, 9, 7, 5, 4, 2, 0];
  for (const e of engines) for (let t = 0; t < 4; ++t) {
    const T = TYPES[t], [lo, mid, hi] = PITCH[T], singer = `E${e}-${T}`, set = { engine: e, voiceType: t, choir: 1, harmony: 0 };
    const opt = { fmin: t < 2 ? 55 : 100, fmax: t < 2 ? 900 : 1500 }, base = { singer, type: T, engine: ENGINES[e] };
    for (const [v, w] of [['a', 'ah'], ['i', 'ee'], ['u', 'oo']]) items.push({ ...base, what: 'held', tag: 'forte', file: v, opt, sing: { preset, set, lyric: w, vel: 127, notes: [lo, mid, hi].flatMap((k, i) => [{ key: k, dur: 3 }, ...(i < 2 ? [{ key: null, dur: 0.6 }] : [])]) } });
    if (t >= 2) for (const [v, w] of [['a', 'ah'], ['e', 'eh'], ['i', 'ee'], ['o', 'oh'], ['u', 'oo']]) items.push({ ...base, what: 'scale', tag: 'straight', file: v, opt, sing: { preset, set, lyric: w, vib: 0, notes: SCALE.map(s => ({ key: lo + s, dur: 0.8 })) } });
    for (const [tag, vib] of [['straight', 0], ['vibrato', null]]) items.push({ ...base, what: 'phrase', tag, file: 'row', opt: { ...opt, words: true }, sing: { preset, set, lyric: ROW.lyric, vib, notes: ROW.steps.map((s, i) => ({ key: mid + s, dur: ROW.durs[i] * 1.4 })) } });
  }
  return items;
}

async function run(items, jobs) {
  const out = new Array(items.length);
  let next = 0, done = 0;
  await Promise.all(Array.from({ length: Math.min(jobs, items.length) }, () => new Promise((res, rej) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { more: true } });
    const feed = () => { if (next >= items.length) { w.terminate().then(res); return; } const k = next++; w.postMessage({ k, item: items[k] }); };
    w.on('message', ({ k, r, error }) => { out[k] = { ...items[k], sing: undefined, r: r ?? { error } }; if (++done % 25 === 0) process.stderr.write(`  ${done} / ${items.length}\n`); feed(); });
    w.on('error', rej);
    feed();
  })));
  return out;
}
if (!isMainThread && workerData?.more) parentPort.on('message', async ({ k, item }) => { try { parentPort.postMessage({ k, r: await measureItem(item) }); } catch (e) { parentPort.postMessage({ k, error: String(e?.stack ?? e) }); } });

// ---- the tables ------------------------------------------------------------------------------------------------------

const q = (a, p) => { const b = a.filter(Number.isFinite).sort((x, y) => x - y); if (!b.length) return NaN; const i = (b.length - 1) * p, k = Math.floor(i); return b[k] + (b[Math.min(k + 1, b.length - 1)] - b[k]) * (i - k); };
/** per singer the median, then over singers: med [lo, hi] */
function across(rows, get, by = 'singer') {
  const m = new Map();
  for (const r of rows) for (const v of [].concat(get(r) ?? [])) if (Number.isFinite(v)) (m.get(r[by]) ?? m.set(r[by], []).get(r[by])).push(v);
  const per = [...m.values()].map(median);
  return { med: median(per), lo: q(per, 0.25), hi: q(per, 0.75), n: per.length };
}
const fmt = x => !Number.isFinite(x) ? '-' : Math.abs(x) >= 100 ? String(Math.round(x)) : Math.abs(x) >= 10 ? x.toFixed(1) : x.toFixed(2);
export const MORE = [
  ['repeats: pitch contours of a repeated note, RMS apart', 'cents', 'phrase', r => r.r.repeats?.cents],
  ['repeats: level contours of a repeated note, RMS apart', 'dB', 'phrase', r => r.r.repeats?.db],
  ['vibrato shape: rate drift within a note (3-cycle means, SD)', 'Hz', 'held', r => r.r.shapes?.map(s => s.rateSlowSdHz)],
  ['vibrato shape: extent drift within a note (3-cycle means, CV)', '%', 'held', r => r.r.shapes?.map(s => s.extentSlowCvPct)],
  ['vibrato shape: the slower component under it (SD of the 0.4 s contour)', 'cents', 'held', r => r.r.shapes?.map(s => s.slowCents)],
  ['vibrato shape: share of a cycle near its peaks (0.67 a sine)', '', 'held', r => r.r.shapes?.map(s => s.nearPeak)],
  ['vibrato shape: the rise\'s share of a cycle (0.5 even)', '', 'held', r => r.r.shapes?.map(s => s.rise)],
  ...[0, 1, 2, 3].map(h => [`vibrato: H${h + 1}'s level against the pitch, depth`, 'dB p-p', 'held', r => r.r.shapes?.map(s => s.am[h])]),
  ...[0, 1, 2, 3].map(h => [`vibrato: H${h + 1}'s level against the pitch, phase (circular)`, 'deg', 'held', null, h]),
  ['joins: share of note joins re-articulated', '', 'phrase', r => r.r.reShare],
  ['joins: same-pitch joins re-articulated', '', 'phrase', r => r.r.sameReShare],
  ['joins: level dip at a legato join', 'dB', 'phrase', r => r.r.legatoDipDb],
  ['joins: gap at a re-articulated join', 'ms', 'phrase', r => r.r.reGapMs],
  ['breath: phrases from silence with a breath before', '', 'phrase', r => r.r.breathShare],
  ['breath: its length', 'ms', 'phrase', r => r.r.breathMs],
  ['breath: its level (1..6 kHz) against the phrase', 'dB', 'phrase', r => r.r.breathDb],
  ['words: unvoiced consonant gaps', 'ms', 'phrase', r => r.r.gapMs],
  ['words: voiced consonant dips, depth', 'dB', 'phrase', r => r.r.dipDb],
  ['words: voiced consonant dips, length (3 dB down)', 'ms', 'phrase', r => r.r.dipMs],
  ['words: voiced dips per second of phrase', '/s', 'phrase', null, 'dipRate'],
  ['words: F2 into the vowel', 'ms', 'phrase', r => r.r.f2Ms],
  ['words: pitch in a vowel\'s last 30 ms before a consonant', 'cents', 'phrase', r => r.r.exitCents],
  ['words: pitch in a vowel\'s first 30 ms after a consonant', 'cents', 'phrase', r => r.r.entryCents],
  ['words: the same, its size either way', 'cents', 'phrase', r => r.r.entryAbsCents],
  ['words: pitch at a voiced dip\'s floor against the vowel', 'cents', 'phrase', r => r.r.dipCents],
];

function table(ref, engs) {
  const L = [];
  const rowsOf = (set, what, T, e) => set.filter(r => r.what === what && r.type === T && (e == null || r.engine === e) && !r.r.error);
  const rowsOfFile = (set, what, T, e) => rowsOf(set, what, T, e).filter(r => what !== 'phrase' || /row/.test(r.file));
  for (const [name, unit, what, get, h] of MORE) {
    if (get == null && h === 'dipRate') continue;
    const val = get ?? (r => r.r.shapes?.map(s => s.ph[h]));
    const agg = get ? across : (rows, g) => { const per = new Map(); for (const r of rows) for (const v of [].concat(g(r) ?? [])) if (Number.isFinite(v)) (per.get(r.singer) ?? per.set(r.singer, []).get(r.singer)).push(v); const m = [...per.values()].map(circ); return { med: circ(m), lo: NaN, hi: NaN, n: m.length }; };
    const all = agg(ref.filter(r => r.what === what && !r.r.error && (what !== 'phrase' || /row/.test(r.file))), val);
    L.push(`${name} (${unit}) all: ${fmt(all.med)} [${fmt(all.lo)}, ${fmt(all.hi)}] n ${all.n}`);
    for (const T of TYPES) {
      const R = agg(rowsOfFile(ref, what, T), val);
      if (!R.n) continue;
      const cells = ENGINES.map(e => engs.map(E => fmt(agg(rowsOf(E, what, T, e), val).med)).join(' > '));
      L.push(` ${T} ${fmt(R.med)} [${fmt(R.lo)}, ${fmt(R.hi)}] | ` + ENGINES.map((e, i) => `${e} ${cells[i]}`).join(' | '));
    }
  }
  // formant tuning: by vowel and f0 band, women, H1 over max(H2, H3) and the lowest envelope peak
  const bands = [[0, 450], [450, 600], [600, 750], [750, 2000]];
  L.push('tuning (women, straight scales): H1 over max(H2, H3) dB / lowest envelope peak Hz, by f0 band: real | KLATT TUBE FOF CUBE (SOPRANO and ALTO pooled)');
  for (const v of ['a', 'e', 'i', 'o', 'u']) {
    const cell = (rows, b, k) => { const per = new Map(); for (const r of rows) for (const t of r.r.tuning ?? []) if (t.f0 >= b[0] && t.f0 < b[1]) (per.get(r.singer) ?? per.set(r.singer, []).get(r.singer)).push(t[k]); return median([...per.values()].map(median)); };
    const rr = ref.filter(r => r.what === 'scale' && new RegExp(`_${v}\\.wav$`).test(r.file));
    const parts = bands.map(b => {
      const er = ENGINES.map(e => engs.map(E => { const x = E.filter(r => r.what === 'scale' && r.file === v && r.engine === e); return `${fmt(cell(x, b, 'h1Over'))}/${fmt(cell(x, b, 'r1'))}`; }).join('>'));
      return `${b[0]}-${b[1]} Hz: ${fmt(cell(rr, b, 'h1Over'))}/${fmt(cell(rr, b, 'r1'))} | ${er.join(' ')}`;
    });
    L.push(`  ${v}: ` + parts.join('  ;  '));
  }
  return L.join('\n');
}

// ---- main ------------------------------------------------------------------------------------------------------------
if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const [cmd, a, b, c] = process.argv.slice(2), ji = process.argv.indexOf('--jobs'), jobs = ji > 0 ? +process.argv[ji + 1] : Math.max(1, availableParallelism() - 2);
  const ei = process.argv.indexOf('--engines'), engines = ei > 0 ? process.argv[ei + 1].split(',').map(Number) : [0, 1, 2, 3];
  const pi = process.argv.indexOf('--preset'), preset = pi > 0 ? process.argv[pi + 1] : 'Lead singer, sung';
  if (cmd === 'ref') writeFileSync(a, JSON.stringify(await run(refItems(), jobs)));
  else if (cmd === 'eng') writeFileSync(a, JSON.stringify(await run(engItems(engines, preset), jobs)));
  else if (cmd === 'table') console.log(table(JSON.parse(readFileSync(a, 'utf8')), [b, c].filter(Boolean).map(f => JSON.parse(readFileSync(f, 'utf8')))));
  else { console.error('usage: node tools/voice_more.mjs ref|eng OUT.json [--jobs 8] | table REF.json ENG.json [ENG2.json]'); process.exit(2); }
}
