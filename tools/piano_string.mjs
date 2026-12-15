// THE STRING (docs/PIANO.md 9.12): each partial of a note read straight from the sound. A partial is heterodyned to
// 0 Hz, low-passed and decimated to 25 Hz (100 over 600 Hz), and its level in dB from its loudest to where it meets
// the take's noise is read as two straight lines joined at a knee, then the aftersound less its quadratic trend as a
// periodogram (0.05 to 4 Hz). What it gives a partial:
//   fast, slow   the prompt sound's and the aftersound's rates, dB/s
//   knee         when the prompt sound has fallen to the aftersound, s
//   after        the aftersound's line at the start against the prompt sound's, dB
//   beat, depth  the strongest slow wave in the aftersound, Hz, and its depth peak to peak, dB; phase, its phase at
//                the blow (0: the level at its top); wobble, the residual's rms, dB
// Two-stage decay and beats are the coupled strings' and polarisations' doing (Weinreich 1977; Gough 1981; Aramaki,
// Bensa, Daudet, Guillemain and Kronland-Martinet 2001): --solve and --grid turn them into the bridge's values.
//
//   node tools/piano_string.mjs --ref DIR [--keys 36,48,60] [--dyn ff] [--parts 6] [--json OUT]   the recording
//   node tools/piano_string.mjs --model [--keys ...] [--vel 112] [--seconds 16] [NAME=VALUE ...]  build/piano_fit note
//   node tools/piano_string.mjs --solve REF.json [--rounds 4] [--hold eps,sigma,b3] [--out SOLVED.json]   the bridge's values from the readings
//   node tools/piano_string.mjs --grid [--keys ...] [--jobs 16] [--out GRID.json]   the aftersound's level, loss and phase
//   node tools/piano_string.mjs --unison REF.json [--out UNISON.json]   each key's own mistuning (9.16, below)
//   node tools/piano_string.mjs --unison-write UNISON.json --profile ref|second_grand|third_grand   into DETUNE and HORIZ
//   node tools/piano_string.mjs --unison-ring DIR --profile P --keys 45,48,... [--rounds 2] [--keep OLDTOOL]   HORIZ kept at
//        the mf ring (the recording's, or --keep: an older build's, the tables as they were)
//   node tools/piano_string.mjs --smooth SOLVED.json [--lambda 1] [--only horiz,polHz] [--per-key] [--json OUT]   across the
//        keys, as Piano.cpp's tables: knots every 9 keys, or (--per-key) at every key the recording has
//
// --solve: each key's values are moved straight to what the recording's readings ask, partial by partial, a round at a
// time: the prompt sound's rate (fast - slow) scales the bridge's resistance (EPS, and its tilt with frequency,
// EPS_TILT: a straight line in log-log through the partials' ratios); the aftersound's level scales HORIZ (and HORIZ_Q
// from its trend with n); the aftersound's rate moves SIGMA and B3 (sigma + b3 w^2, least squares over the partials);
// the beat is POL_HZ x n^POL_Q, a straight line in log-log through the recording's beat rates (no model needed: the
// split is the beat); the depth scales POL_SHARE. Each step is the model's own reading against the recording's, the
// one value each reading depends on most moved by their ratio: a fixed point, not a search. EPS_X is set to 0.
import { execFileSync, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFileSync, writeFileSync, mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { analyse, findPartials, onsetAndAttack, refRead } from './piano_measure.mjs';

const TWO_PI = 2 * Math.PI, DB = 20 / Math.LN10;
const FD0 = 25; // the envelope's rate, Hz (100 for partials over 600 Hz: the treble's beats are faster)

// the complex envelope of partial f (Hz) from t0 to t1 (s after onset): three boxes of rate/FD, every rate/FD-th sample
export function envelope(x, rate, onset, f, t0, t1, FD = FD0) {
  const L = Math.max(1, Math.round(rate / FD)), a = onset + Math.round(t0 * rate), b = Math.min(x.length, onset + Math.round(t1 * rate));
  const n = b - a;
  if (n < 4 * L) return null;
  let re = new Float64Array(n), im = new Float64Array(n);
  const cw = Math.cos(TWO_PI * f / rate), sw = Math.sin(TWO_PI * f / rate);
  let c = Math.cos(TWO_PI * f * (a - onset) / rate), s = -Math.sin(TWO_PI * f * (a - onset) / rate);
  for (let i = 0; i < n; ++i) { re[i] = x[a + i] * c; im[i] = x[a + i] * s; const t = c * cw + s * sw; s = s * cw - c * sw; c = t; }
  const box = v => { const o = new Float64Array(v.length - L + 1); let acc = 0; for (let i = 0; i < v.length; ++i) { acc += v[i]; if (i >= L) acc -= v[i - L]; if (i >= L - 1) o[i - L + 1] = acc / L; } return o; };
  for (let k = 0; k < 3; ++k) { re = box(re); im = box(im); }
  const delay = 1.5 * (L - 1); // (three boxes: the centre of the window)
  const t = [], yr = [], yi = [];
  for (let i = 0; i < re.length; i += L) { t.push(t0 + (i + delay) / rate); yr.push(2 * re[i]); yi.push(2 * im[i]); }
  return { t: Float64Array.from(t), re: Float64Array.from(yr), im: Float64Array.from(yi) };
}

function gauss(A, b, n) {
  A = Float64Array.from(A); b = Float64Array.from(b);
  for (let i = 0; i < n; ++i) {
    let p = i;
    for (let r = i + 1; r < n; ++r) if (Math.abs(A[r * n + i]) > Math.abs(A[p * n + i])) p = r;
    if (Math.abs(A[p * n + i]) < 1e-300) return null;
    if (p !== i) { for (let c = 0; c < n; ++c) [A[i * n + c], A[p * n + c]] = [A[p * n + c], A[i * n + c]]; [b[i], b[p]] = [b[p], b[i]]; }
    for (let r = i + 1; r < n; ++r) { const f = A[r * n + i] / A[i * n + i]; if (!f) continue; for (let c = i; c < n; ++c) A[r * n + c] -= f * A[i * n + c]; b[r] -= f * b[i]; }
  }
  const x = new Float64Array(n);
  for (let i = n - 1; i >= 0; --i) { let s = b[i]; for (let c = i + 1; c < n; ++c) s -= A[i * n + c] * x[c]; x[i] = s / A[i * n + i]; }
  return x;
}
// one partial's level in dB, 25 a second: two straight lines, the prompt sound and the aftersound, joined at the knee
// (each line least squares on its side, the knee where the two together fit best); then the aftersound less its own
// quadratic trend, and the strongest slow wave in that (a periodogram, 0.05 to 4 Hz): the beat, its depth peak to peak
export function readPartial(x, rate, onset, f, { t0 = 0.06, t1 = 20, floorDb = -Infinity, FD = FD0 } = {}) {
  const env = envelope(x, rate, onset, f, t0, t1, FD);
  if (!env) return null;
  const t = Array.from(env.t), lv = t.map((_, i) => DB * Math.log(Math.hypot(env.re[i], env.im[i]) + 1e-30));
  // from its loudest in the first 0.3 s to where it stays under the floor + 12 dB (or 70 dB under its top) for 0.5 s
  let i0 = 0;
  for (let i = 0; i < t.length && t[i] < 0.3; ++i) if (lv[i] > lv[i0]) i0 = i;
  const top = lv[i0];
  let end = t.length;
  for (let i = i0, run = 0; i < lv.length; ++i) { if (lv[i] < Math.max(floorDb + 12, top - 70)) { if (++run > FD / 2) { end = i - run; break; } } else run = 0; }
  const T = t.slice(i0, end), L = lv.slice(i0, end).map(v => v - top), N = T.length;
  if (N < FD) return null;
  const fitLine = (a, b) => { let n = 0, st = 0, sy = 0, stt = 0, sty = 0; for (let i = a; i < b; ++i) { n++; st += T[i]; sy += L[i]; stt += T[i] * T[i]; sty += T[i] * L[i]; } const d = n * stt - st * st, m = d > 0 ? (n * sty - st * sy) / d : 0, c = (sy - m * st) / n; let e = 0; for (let i = a; i < b; ++i) e += (L[i] - c - m * T[i]) ** 2; return { m, c, e }; };
  const one = fitLine(0, N);
  let best = { e: one.e, k: 0 };
  for (let k = Math.round(0.15 * FD); k < N - FD; ++k) { const l = fitLine(0, k), r = fitLine(k, N); if (l.m < r.m - 0.5 && l.e + r.e < best.e) best = { e: l.e + r.e, k, l, r }; }
  const out = { span: +(T[N - 1] - T[0]).toFixed(1), top: +top.toFixed(1) };
  let a = 0;
  if (best.k && best.e < 0.7 * one.e) {
    out.fast = +best.l.m.toFixed(2); out.slow = +best.r.m.toFixed(2); out.knee = +T[best.k].toFixed(2);
    out.after = +(best.r.c + best.r.m * T[0] - (best.l.c + best.l.m * T[0])).toFixed(1); // (the aftersound's line at the start against the prompt sound's)
    a = best.k;
  } else { out.fast = null; out.slow = +one.m.toFixed(2); out.knee = 0; out.after = 0; }
  // the beat: over the aftersound (from the knee, at least 1.5 s of it), less a quadratic
  const ts = T.slice(a), ys = L.slice(a), n = ts.length;
  const span = n ? ts[n - 1] - ts[0] : 0;
  if (n > 2 * FD && span > 1.5) {
    const M = [0, 0, 0, 0, 0, 0, 0, 0, 0], v = [0, 0, 0];
    for (let i = 0; i < n; ++i) { const u = ts[i] - ts[0], q = [1, u, u * u]; for (let r = 0; r < 3; ++r) { v[r] += q[r] * ys[i]; for (let c = 0; c < 3; ++c) M[r * 3 + c] += q[r] * q[c]; } }
    const c = gauss(Float64Array.from(M), Float64Array.from(v), 3);
    const r = ys.map((y, i) => { const u = ts[i] - ts[0]; return y - c[0] - c[1] * u - c[2] * u * u; });
    let bk = null, bp = 0, ph = 0;
    const pw = [];
    for (let fb = Math.max(0.05, 1.5 / span); fb <= Math.max(4, FD / 3); fb += 0.01) {
      let cs = 0, sn = 0;
      for (let i = 0; i < n; ++i) { const p = TWO_PI * fb * ts[i]; cs += r[i] * Math.cos(p); sn += r[i] * Math.sin(p); }
      const P = cs * cs + sn * sn; pw.push(P);
      if (P > bp) { bp = P; bk = fb; ph = Math.atan2(-sn, cs); }
    }
    pw.sort((p, q) => p - q);
    out.beat = +bk.toFixed(2); out.depth = +(4 * Math.sqrt(bp) / n).toFixed(1); out.phase = +ph.toFixed(2); out.clear = bp > 8 * pw[pw.length >> 1]; // (phase: the beat's at the blow, 0 the level at its top, +-pi at its bottom)
    let e = 0; for (const q of r) e += q * q; out.wobble = +Math.sqrt(e / n).toFixed(2);
  }
  return out;
}

// a note: its partials 1..P
export function readNote(x, rate, key, { parts = 6, known = null, t1 = 20 } = {}) {
  const { onset } = onsetAndAttack(x, rate);
  const guess = 440 * 2 ** ((key - 69) / 12);
  const fp = findPartials(x, rate, onset, guess, { seconds: 1, maxPartials: parts + 4, maxHz: 2000 + 20 * guess, known });
  const f0 = fp.fit?.f0 ?? guess, B = fp.fit?.B ?? 0;
  const out = [];
  for (let n = 1; n <= parts; ++n) {
    const pk = fp.parts.find(p => p.n === n);
    const f = pk ? pk.f : n * f0 * Math.sqrt(1 + B * n * n);
    // the floor: the level half way to the next partial, late in the take
    const FD = f0 > 600 ? 100 : FD0;
    const mid = envelope(x, rate, onset, f + f0 / 2, 0.06, t1, FD);
    let floorDb = -Infinity;
    if (mid) { const lv = Array.from(mid.t, (_, i) => DB * Math.log(Math.hypot(mid.re[i], mid.im[i]) + 1e-30)).sort((a, b) => a - b); floorDb = lv[lv.length >> 2]; }
    const r = readPartial(x, rate, onset, f, { t1, floorDb, FD });
    if (r) out.push({ n, hz: +f.toFixed(2), ...r });
  }
  return out;
}

const fmt = (v, w = 6) => (v == null ? '-' : String(v)).padStart(w);
export function print(label, rows) {
  for (const r of rows)
    console.log(`${label.padEnd(9)} p${r.n} ${fmt(r.hz, 8)} Hz  fast ${fmt(r.fast)} slow ${fmt(r.slow)} dB/s  knee ${fmt(r.knee, 5)} s  after ${fmt(r.after)} dB  ` +
      `beat ${fmt(r.beat, 5)} Hz ${fmt(r.depth, 5)} dB${r.clear ? ' ' : '?'} ${fmt(r.phase, 5)} wobble ${fmt(r.wobble, 5)}  over ${r.span} s`);
}

// ---- THE UNISONS, REFITTED (docs/PIANO.md 9.16): each key's own mistuning, Weinreich's model inverted ---------------
// A unison's vertical strings, mistuned by delta and coupled through the bridge by eps, ring as an in-phase mode (the
// prompt sound, losing sigma + S eps) and modes that the bridge barely sees: their share of the blow grows as
// (n delta / eps)^2 (a mistuning in cents is n times as many radians a second at partial n, and the coupling eps_n varies
// slowly), and while n delta stays under eps they lose sigma + n^2 delta^2 / eps-ish, no beat (Weinreich 1977, his
// strong coupling). The horizontal polarisation's aftersound (HORIZ) is the same at every partial and loses its own
// share of the bridge's loss (HLOSS). So the aftersound's growth with the partial and its rate tell the mistuning from
// the polarisation: with HORIZ_Q held at 0 (the tables' value), each key is solved (solveKey: EPS, EPS_TILT, SIGMA,
// HORIZ, HLOSS) at each mistuning on a grid, the misfit the partials' aftersound levels, rates and prompt rates against
// the recording's (the model's own eigenmodes, every slow one summed), and the mistuning the misfit's least, refined by
// a parabola in its logarithm. The curve is kept: a flat one says the recording cannot tell (the key is flagged)
export const UN_GRID = [0.03, 0.06, 0.1, 0.17, 0.25, 0.35, 0.5, 0.7, 1, 1.4, 2, 2.8, 4];
function slowSum(key, st, d, parts) {
  const modes = TOOL_MODES(key, st), f1 = 440 * 2 ** ((key - 69 + d.cents / 100) / 12), out = [];
  for (let n = 1; n <= parts; ++n) {
    const fn = n * f1 * Math.sqrt((1 + d.B * n * n) / (1 + d.B));
    const mine = modes.filter(m => Math.abs(m.hz - fn) < 0.25 * f1 && Math.abs(m.hz - fn) < 30);
    if (!mine.length) continue;
    const top = Math.max(...mine.map(m => m.db)), strong = mine.filter(m => m.db > top - 25);
    const prompt = strong.reduce((a, m) => (m.dbs > a.dbs ? m : a));
    const slow = mine.filter(m => m !== prompt && m.dbs < 0.6 * prompt.dbs && m.db > top - 90);
    if (!slow.length) continue;
    const P = slow.reduce((a, m) => a + 10 ** (m.db / 10), 0), R = slow.reduce((a, m) => a + m.dbs * 10 ** (m.db / 10), 0) / P;
    out.push({ n, fast: prompt.dbs, slow: R, after: 10 * Math.log10(P) - prompt.db });
  }
  return out;
}
export function unisonMisfit(R, M) {
  let e = 0, w = 0;
  for (const r of R) {
    if (!(r.knee > 0 && r.knee < 6 && r.after < -8 && r.slow < 0 && r.fast < Math.min(-4, 2.5 * r.slow))) continue;
    const m = M.find(q => q.n === r.n);
    const wt = r.n === 1 ? 3 : r.n === 2 ? 2 : 1;
    w += wt;
    if (!m) { e += wt * 225; continue; }
    e += wt * Math.min(225, (m.after - r.after) ** 2 + ((m.slow + r.slow) / 2) ** 2 + ((m.fast + r.fast) / 4) ** 2); // (a partial off by 15 dB or more counts 15: one wild partial does not decide) // (the model's rates are losses, dB/s > 0; the readings' slopes < 0)
  }
  return w ? Math.sqrt(e / w) : NaN;
}
async function unison(refFile, outFile, rounds = 3, parts = 6) {
  const ref = JSON.parse(readFileSync(refFile, 'utf8')), out = {};
  for (const key of Object.keys(ref).map(Number).sort((a, b) => a - b)) {
    const d = JSON.parse(execFileSync(TOOL, ['design', String(key)], { encoding: 'utf8' }));
    if (d.strings < 2) continue;
    const curve = [];
    for (const cents of UN_GRID) {
      let st = { eps: d.eps, epsTilt: d.epsTilt, horiz: d.horiz, horizQ: 0, sigma: d.sigma, b3: d.b3, hloss: d.hloss, polHz: d.polHz, polQ: d.polQ, polShare: d.polShare || 0.3, polPhase: d.polPhase, epsX: 0, detune: cents / d.own };
      for (let r = 0; r < rounds; ++r) { const s = solveKey(ref[key], { ...d, key }, st, parts); delete s.n; s.horizQ = 0; s.detune = st.detune; for (const a of ['polHz', 'polQ', 'polShare', 'polPhase']) s[a] = st[a]; st = s; }
      curve.push({ cents, e: unisonMisfit(ref[key], slowSum(key, st, { ...d, key }, parts)), st });
    }
    const ok = curve.filter(c => Number.isFinite(c.e));
    if (!ok.length) continue;
    let i = ok.reduce((b, c, j) => (c.e < ok[b].e ? j : b), 0), best = ok[i].cents;
    if (i > 0 && i < ok.length - 1) { // (a parabola through the least and its neighbours, in log cents)
      const [a, b, c] = [ok[i - 1], ok[i], ok[i + 1]].map(q => [Math.log(q.cents), q.e]), den = (a[0] - b[0]) * (a[0] - c[0]) * (b[0] - c[0]);
      const A = (c[0] * (b[1] - a[1]) + b[0] * (a[1] - c[1]) + a[0] * (c[1] - b[1])) / den, B = (c[0] ** 2 * (a[1] - b[1]) + b[0] ** 2 * (c[1] - a[1]) + a[0] ** 2 * (b[1] - c[1])) / den;
      if (A > 0) best = Math.exp(Math.min(Math.log(ok[i + 1].cents), Math.max(Math.log(ok[i - 1].cents), -B / (2 * A))));
    }
    const span = Math.max(...ok.map(c => c.e)) - ok[i].e, flat = span < 0.5;
    out[key] = { key, cents: +best.toFixed(3), e: +ok[i].e.toFixed(2), flat, curve: ok.map(c => [c.cents, +c.e.toFixed(2), +(+c.st.horiz).toPrecision(4)]), ...Object.fromEntries(Object.entries(ok[i].st).map(([a, v]) => [a, +(+v).toPrecision(4)])) };
    console.log(`${key}: ${best.toFixed(3)} cents (misfit ${ok[i].e.toFixed(2)}${flat ? ', flat: the recording cannot tell' : ''})  ${ok.map(c => `${c.cents}:${c.e.toFixed(1)}`).join(' ')}`);
  }
  if (outFile) writeFileSync(outFile, JSON.stringify(out, null, 1));
  return out;
}

// each key's reading from its misfit curve: the mistunings within 1 of the least (the curve's own tolerance). Bounded
// both ways: the least (weight 3); only above (the least at the grid's bottom): an upper bound, the geometric middle
// of the grid's bottom and the bound (weight 1); only below: a lower bound, the least (weight 1); neither: unread (0)
export function unisonReading(r) {
  const c = r.curve, emin = Math.min(...c.map(q => q[1])), inside = c.filter(q => q[1] <= emin + 1).map(q => q[0]);
  const lo = Math.min(...inside), hi = Math.max(...inside), g0 = UN_GRID[0], g1 = UN_GRID[UN_GRID.length - 1];
  if (lo <= g0 && hi >= g1) return { key: r.key, kind: 'none', w: 0 };
  // (a poor fit, misfit 9 or more, and a reading at the grid's top, are not used: at 57, 69 and 81 of the reference
  // the solve's best lay at 3 to 4 cents with misfits of 7.5 to 13, and put a beat whose trough made partial 1 climb
  // 14 dB/s from 1 to 3 s where the recording falls 3.5. The aftersound there is HORIZ's, restored by --unison-ring)
  if (emin >= 9) return { key: r.key, kind: 'poor', w: 0 };
  if (lo <= g0) return { key: r.key, kind: 'below ' + hi, cents: Math.sqrt(g0 * hi), w: 1 };
  if (hi >= g1) return { key: r.key, kind: 'above ' + lo, w: 0 };
  return { key: r.key, kind: `${lo}-${hi}`, cents: Math.min(hi, Math.max(lo, r.cents)), w: 3 };
}
// the readings to DETUNE: a smooth trend across the keys (in the logarithm, knots every 9 keys, a stiff penalty), each
// read key's own residual about it kept (an unread key: the trend), and HORIZ at the read keys scaled by what the
// mistuning took of the aftersound (the solve's HORIZ at the key's mistuning over its HORIZ at the grid's bottom, the
// rest of pass four's fit kept). Prints the residuals' spread (rms, ln): the engine's scatter between the read keys
export function unisonTables(un, lambda = 4) {
  const rd = Object.values(un).map(unisonReading), used = rd.filter(q => q.w > 0);
  const trendK = smoothKnots(used.map(q => [q.key, q.cents, q.w]), lambda, true);
  const at = k => { let j = 0; while (j < trendK.length - 2 && k > trendK[j + 1][0]) ++j; const [k0, v0] = trendK[j], [k1, v1] = trendK[j + 1], u = clamp((k - k0) / (k1 - k0), 0, 1); return v0 * (v1 / v0) ** u; };
  const res = used.map(q => [q.key, Math.log(q.cents / at(q.key)), q.w]);
  const sd = Math.sqrt(res.reduce((a, [, r, w]) => a + w * r * r, 0) / res.reduce((a, [, , w]) => a + w, 0));
  const detune = [], horiz = [];
  for (const q of rd) {
    const own = q.w > 0 ? q.cents : at(q.key);
    detune.push([q.key, +own.toPrecision(3)]);
    // (HORIZ's share: the solve's at the grid point nearest the key's mistuning over the solve's at the grid's bottom)
    const r = un[q.key], best = r.curve.reduce((b, c) => (Math.abs(Math.log(c[0] / own)) < Math.abs(Math.log(b[0] / own)) ? c : b));
    if (q.w > 0 && r.curve[0][2] > 0 && best[2] > 0) horiz.push([q.key, clamp(best[2] / r.curve[0][2], 0.25, 1.2)]);
  }
  return { readings: rd, trend: trendK, sd, detune, horiz, lo: Math.min(...used.map(q => q.key)), hi: Math.max(...used.map(q => q.key)) };
}
// written into the tables: DETUNE's knots between the first and the last key read replaced by the keys' own (the old
// knots kept outside them, where the recording cannot tell), DETUNE_FRESH the old DETUNE (a fresh concert tuning: the
// fit's mistuning before this, CONDITION 0) unless there is one, HORIZ at the read keys times the share above
export async function unisonWrite(un, profile) {
  const { writeTables, writeProfile, readTable } = await import('./piano_fit.mjs');
  const t = unisonTables(un), ns = profile === 'ref' ? null : profile;
  const old = readTable('DETUNE', ns ?? 'ref'), oldH = readTable('HORIZ', ns ?? 'ref');
  const src = readFileSync(new URL(ns ? '../src/stellate88/PianoProfiles.h' : '../src/stellate88/Piano.cpp', import.meta.url), 'utf8');
  const hasFresh = ns ? (() => { const a = src.indexOf(`namespace ${ns} {`), b = src.indexOf(`} // namespace ${ns}`); return src.slice(a, b).includes('DETUNE_FRESH'); })() : /const Knot DETUNE_FRESH\[\]/.test(src);
  const interp = (tab, k, log) => { let j = 0; while (j < tab.length - 2 && k > tab[j + 1][0]) ++j; const [k0, v0] = tab[j], [k1, v1] = tab[j + 1], u = clamp((k - k0) / (k1 - k0), 0, 1); return log ? v0 * (v1 / v0) ** u : v0 + (v1 - v0) * u; };
  const merge = (tab, pts) => [...tab.filter(([k]) => k < t.lo || k > t.hi), ...pts].sort((a, b) => a[0] - b[0]);
  const fresh = hasFresh ? readTable('DETUNE_FRESH', ns ?? 'ref') : old;
  const detune = merge(fresh, t.detune.filter(([k]) => k >= t.lo && k <= t.hi));
  const horiz = [...oldH.filter(([k]) => !t.horiz.some(([q]) => q === k)), ...t.horiz.map(([k, r]) => [k, +(interp(oldH, k, false) * r).toPrecision(3)])].sort((a, b) => a[0] - b[0]);
  const tables = { DETUNE: { knots: detune }, HORIZ: { knots: horiz }, ...(hasFresh ? {} : { DETUNE_FRESH: { knots: old } }) };
  if (ns) writeProfile(tables, ns); else writeTables(tables, 'ref');
  console.log(`${profile}: DETUNE ${detune.map(([k, v]) => k + ':' + v).join(' ')}\n  HORIZ ${horiz.map(([k, v]) => k + ':' + v).join(' ')}\n  residual spread ${t.sd.toFixed(2)} (ln), read keys ${t.lo} to ${t.hi}`);
  return t;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2), opt = {}, over = [];
  for (let i = 0; i < args.length; ++i) {
    if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[i + 1] && !args[i + 1].startsWith('--') && !args[i + 1].includes('=') ? args[++i] : true;
    else if (args[i].includes('=')) over.push(args[i]);
  }
  const keys = String(opt.keys ?? '24,36,45,48,57,60,69,72,84').split(',').map(Number), parts = +(opt.parts ?? 6), all = {};
  if (opt.ref) {
    const survey = JSON.parse(readFileSync(new URL('../docs/piano-survey.json', import.meta.url), 'utf8')).sources['REF GRAND (recorded concert grand, pp mf ff)'];
    const dyn = opt.dyn ?? 'ff';
    for (const key of keys) {
      const t = survey.find(s => s.key === key && s.dyn === dyn && s.named === key) ?? survey.find(s => s.key === key && s.dyn === dyn);
      if (!t) continue;
      const a = refRead({ file: join(opt.ref, t.file) });
      const rows = readNote(a.x, a.rate, key, { parts, t1: Math.min(t.seconds - 3, +(opt.t1 ?? 16)) });
      print(`${key} ${dyn}`, rows);
      all[key] = rows;
    }
  } else if (opt.model) {
    const vel = +(opt.vel ?? 112), seconds = +(opt.seconds ?? 16), dir = mkdtempSync(join(tmpdir(), 'pstr-'));
    for (const key of keys) {
      const f = join(dir, `${key}.f32`);
      execFileSync(new URL('../build/piano_fit', import.meta.url).pathname, ['note', String(key), String(vel), String(seconds), f, ...over]);
      const b = readFileSync(f), x = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
      const rows = readNote(x, 44100, key, { parts, t1: seconds - 0.5 });
      print(`${key} v${vel}`, rows);
      all[key] = rows;
    }
    rmSync(dir, { recursive: true });
  }
  if (opt.json && opt.json !== true) writeFileSync(opt.json, JSON.stringify(all, null, 1));
}

// ---- the solve ----------------------------------------------------------------------------------------------------
const TOOL = new URL('../build/piano_fit', import.meta.url).pathname;
const run = promisify(execFile);
const med = a => { const s = a.filter(Number.isFinite).sort((p, q) => p - q); return s.length ? s[s.length >> 1] : NaN; };
// least squares y = a + b x
function lsq(xs, ys) { const n = xs.length; if (n < 2) return null; let sx = 0, sy = 0, sxx = 0, sxy = 0; for (let i = 0; i < n; ++i) { sx += xs[i]; sy += ys[i]; sxx += xs[i] * xs[i]; sxy += xs[i] * ys[i]; } const d = n * sxx - sx * sx; if (!(Math.abs(d) > 1e-12)) return null; const b = (n * sxy - sx * sy) / d; return { a: (sy - b * sx) / n, b }; }
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const SOLVED = ['eps', 'epsTilt', 'horiz', 'horizQ', 'polHz', 'polQ', 'polShare', 'polPhase', 'sigma', 'b3', 'hloss'];
// One key, from the recording's readings (R) and the model's own modes (build/piano_fit modes: every eigenmode of the
// free note, its rate and its size), partial by partial. In the model a partial's prompt sound is its in-phase vertical
// mode, losing sigma_n + P_n (P_n the bridge's resistance, eps_n S Re Y_n: linear in eps_n), and its aftersound the
// two eigen-polarisations, losing sigma_n + r_n P_n (r_n the horizontal's share of that resistance, hloss), at
// horiz_n / 2 of it (sigma_n = sigma + b3 w^2). So, a partial at a time, linearly: P* = (a_fast - a_slow) / (1 - r_n),
// sigma_n* = a_fast - P*, eps_n* = eps_n P* / P_n, horiz_n* = horiz_n 10^((after - after_model) / 20). Then straight
// lines through the partials: log eps_n* against log (f / 500 Hz) (EPS, EPS_TILT), sigma_n* against w^2 (SIGMA, B3),
// log horiz_n* against log n (HORIZ, HORIZ_Q), log beat against log n (POL_HZ, POL_Q); POL_SHARE from the depth (the
// first harmonic of 20 log10 |1 + s e^(i phi)| is 17.37 s dB peak to peak). A partial the recording shows in one
// stage: its aftersound from the start if its rate is the key's aftersound's (after -3 dB), else its prompt sound to
// the noise (not used). Linear throughout, repeated twice so the modes' own small shifts settle: no search
const TOOL_MODES = (key, st) => execFileSync(TOOL, ['modes', String(key), '112', ...Object.entries(st).map(([k, v]) => `${k}=${v}`)], { encoding: 'utf8' })
  .trim().split('\n').map(l => l.split(' ').map(Number)).map(([hz, dbs, db]) => ({ hz, dbs, db }));
export function modelPartials(key, st, d, parts) {
  const modes = TOOL_MODES(key, st), f1 = 440 * 2 ** ((key - 69 + d.cents / 100) / 12), out = [];
  for (let n = 1; n <= parts; ++n) {
    const fn = n * f1 * Math.sqrt((1 + d.B * n * n) / (1 + d.B));
    const mine = modes.filter(m => Math.abs(m.hz - fn) < 0.25 * f1 && Math.abs(m.hz - fn) < 30);
    if (!mine.length) continue;
    const top = Math.max(...mine.map(m => m.db)), strong = mine.filter(m => m.db > top - 25);
    const prompt = strong.reduce((a, m) => (m.dbs > a.dbs ? m : a));
    const slow = mine.filter(m => m.dbs < 0.6 * prompt.dbs).sort((a, b) => b.db - a.db);
    if (!slow.length) continue;
    const h = slow[0], h2 = slow.find(m => m !== h && Math.abs(m.dbs - h.dbs) < 0.05 * h.dbs + 0.01);
    const share = h2 ? 10 ** ((h2.db - h.db) / 20) : 0;
    out.push({ n, hz: fn, fast: prompt.dbs, slow: h.dbs, after: h.db - prompt.db + 10 * Math.log10(1 + share * share) });
  }
  return out;
}
export function solveKey(R, d, st, parts = 6) {
  const D = 20 / Math.LN10, M = modelPartials(d.key, st, d, parts), out = { ...st }, n = { eps: 0, sigma: 0, horiz: 0, beat: 0 };
  // a reading in two stages is used when it is one: the aftersound 8 dB or more under the prompt sound's start, the
  // prompt sound 4 dB/s or faster and 2.5 times the aftersound's rate, the knee inside the first 6 s
  const two = R.filter(r => r.knee > 0 && r.knee < 6 && r.after < -8 && r.slow < 0 && r.fast < Math.min(-4, 2.5 * r.slow));
  const keySlow = med(two.map(r => r.slow));
  const E = [], Sg = [], H = [], HL = [];
  // (partial 1 counts three times, partial 2 twice: the fundamental's ring is what a listener follows longest)
  for (const r of R.flatMap(r => Array(r.n === 1 ? 3 : r.n === 2 ? 2 : 1).fill(r))) {
    const m = M.find(q => q.n === r.n);
    if (!m) continue;
    const w = 2 * Math.PI * m.hz, sigN = st.sigma + st.b3 * w * w, P = m.fast / D - sigN, rr = clamp((m.slow / D - sigN) / P, 0, 0.9);
    if (!(P > 0)) continue;
    if (two.includes(r)) {
      const Pst = (-r.fast / D + r.slow / D) / (1 - rr);
      E.push([Math.log(m.hz / 500), Math.log(Pst / P)]);
      Sg.push(-r.slow / D - rr * Pst - sigN);
      if (rr > 0) HL.push(Math.log(Math.max(0.05, (-r.slow / D - sigN) / (m.slow / D - sigN))));
      H.push([Math.log(r.n), (r.after - m.after) / D]);
    } else if (r.slow < 0 && r.slow > -60 && Number.isFinite(keySlow)) {
      if (Math.abs(r.slow - keySlow) < Math.max(1.5, 0.5 * Math.abs(keySlow))) { // (its aftersound from the start)
        H.push([Math.log(r.n), (Math.max(-3, m.after) - m.after) / D]);
        Sg.push(-r.slow / D - rr * P - sigN);
        if (rr > 0) HL.push(Math.log(Math.max(0.05, (-r.slow / D - sigN) / (m.slow / D - sigN))));
      }
    }
  }
  const lim = (v, a) => clamp(v, -a, a);
  const e = E.filter(p => Number.isFinite(p[1]));
  const le = e.length >= 3 ? lsq(e.map(p => p[0]), e.map(p => p[1])) : null;
  if (le && Math.abs(le.b) < 1.2) { const mid = med(e.map(p => p[0])); out.eps = st.eps * Math.exp(lim(le.a + le.b * mid, 1)); out.epsTilt = clamp(st.epsTilt + lim(0.8 * le.b, 0.6), -1.5, 1.5); out.eps *= Math.exp(-(out.epsTilt - st.epsTilt) * mid); n.eps = e.length; }
  else if (e.length) { out.eps = st.eps * Math.exp(lim(med(e.map(p => p[1])), 0.7)); n.eps = e.length; }
  const sg = Sg.filter(Number.isFinite);
  if (sg.length) { out.sigma = clamp(st.sigma + lim(med(sg), 0.5 * st.sigma + 0.05), 0.02, 3); n.sigma = sg.length; }
  const hl = HL.filter(Number.isFinite);
  if (hl.length) out.hloss = clamp(st.hloss * Math.exp(lim(med(hl), 1)), 0.003, 1);
  const hs = H.filter(p => Number.isFinite(p[1]));
  const lh = hs.length >= 4 ? lsq(hs.map(p => p[0]), hs.map(p => p[1])) : null;
  if (lh) {
    const mid = med(hs.map(p => p[0]));
    out.horiz = clamp(st.horiz * Math.exp(lim(lh.a + lh.b * mid, 1.4)), 1e-3, 3);
    out.horizQ = clamp(st.horizQ + lim(0.7 * lh.b, 0.6), -1.5, 1.5) ; n.horiz = hs.length;
    out.horiz = clamp(out.horiz * Math.exp(-(out.horizQ - st.horizQ) * mid), 1e-3, 3); // (held at the middle partial)
  } else if (hs.length) { out.horiz = clamp(st.horiz * Math.exp(lim(med(hs.map(p => p[1])), 1.4)), 1e-3, 3); n.horiz = hs.length; }
  const clear = R.filter(r => r.clear && r.depth > 0);
  const share = clamp(med(clear.flatMap(r => Array(r.n === 1 ? 3 : r.n === 2 ? 2 : 1).fill(r.depth))) / 17.37, 0.03, 0.95);
  if (Number.isFinite(share)) out.polShare = share;
  // the phase: partials 1 and 2 (3 and 2 times), a mean of unit phasors
  const ph = clear.filter(r => r.n <= 2 && Number.isFinite(r.phase)).flatMap(r => Array(r.n === 1 ? 3 : 2).fill(r.phase));
  if (ph.length) out.polPhase = Math.atan2(ph.reduce((a, v) => a + Math.sin(v), 0), ph.reduce((a, v) => a + Math.cos(v), 0));
  const beats = clear.filter(r => r.beat > 0).map(r => [Math.log(r.n), Math.log(r.beat)]);
  const lb = beats.length >= 4 ? lsq(beats.map(p => p[0]), beats.map(p => p[1])) : null;
  if (lb && lb.b > -1 && lb.b < 1.5) { out.polHz = Math.exp(lb.a); out.polQ = lb.b; n.beat = beats.length; }
  else if (beats.length) { out.polHz = Math.exp(med(beats.map(p => p[1]))); out.polQ = 0; n.beat = beats.length; }
  out.n = n;
  return out;
}
async function solve(refFile, outFile, rounds = 4, hold = []) {
  const ref = JSON.parse(readFileSync(refFile, 'utf8')), out = {};
  for (const key of Object.keys(ref).map(Number)) {
    const d = JSON.parse(execFileSync(TOOL, ['design', String(key)], { encoding: 'utf8' }));
    let st = { eps: d.eps, epsTilt: d.epsTilt, horiz: d.horiz, horizQ: d.horizQ, sigma: d.sigma, b3: d.b3, hloss: d.hloss, polHz: d.polHz, polQ: d.polQ, polShare: d.polShare || 0.3, polPhase: d.polPhase, epsX: 0 }, n;
    for (let r = 0; r < rounds; ++r) { const s = solveKey(ref[key], { ...d, key }, st); n = s.n; delete s.n; for (const h of hold) for (const a of SOLVED) if (a.startsWith(h)) s[a] = st[a]; st = s; }
    out[key] = { key, ...st, n };
    console.log(`${key}: ` + SOLVED.map(a => `${a} ${+st[a].toPrecision(3)}`).join(' ') + `   (partials: ${JSON.stringify(n)})`);
  }
  if (outFile) writeFileSync(outFile, JSON.stringify(out, null, 1));
}
// across the keys: a value's knots (Piano.cpp's, every 9 keys from 21 to 108) by least squares with a penalty on the
// second difference (lambda), in the logarithm for the values that are positive
const KNOTS11 = [21, 28, 36, 45, 54, 63, 72, 81, 90, 99, 108];
export function smoothKnots(pts, lambda, log, KNOTS = KNOTS11) {
  const K = KNOTS.length, A = new Float64Array(K * K), b = new Float64Array(K);
  for (const [k, v0, wt = 1] of pts) {
    const v = log ? Math.log(v0) : v0;
    let j = 0;
    while (j < K - 2 && k > KNOTS[j + 1]) ++j;
    const u = clamp((k - KNOTS[j]) / (KNOTS[j + 1] - KNOTS[j]), 0, 1), w = [[j, 1 - u], [j + 1, u]];
    for (const [p, wp] of w) { b[p] += wt * wp * v; for (const [q, wq] of w) A[p * K + q] += wt * wp * wq; }
  }
  for (let j = 1; j < K - 1; ++j) { const c = [[j - 1, 1], [j, -2], [j + 1, 1]]; for (const [p, cp] of c) for (const [q, cq] of c) A[p * K + q] += lambda * cp * cq; }
  for (let j = 0; j < K; ++j) A[j * K + j] += 1e-9;
  const x = gauss(A, b, K);
  return KNOTS.map((k, j) => [k, log ? Math.exp(x[j]) : x[j]]);
}
// the solved keys' values to Piano.cpp's knots. The decay's values (EPS, EPS_TILT, SIGMA, B3, HORIZ, HORIZ_Q) only
// where the recording shows both stages in most partials (keys 33 to 84: below, one string and its aftersound from the
// start; above, too few partials over the noise for long enough), the tables' own values holding the ends; the
// polarisations' (POL_*) from every key with a beat
export const DECAY_FROM = 33, DECAY_TO = 84;
export function smoothAll(st, lambda, which = SOLVED, perKey = false) {
  const KNOTS = perKey ? [...new Set([21, ...Object.keys(st).map(Number), 108])].sort((a, b) => a - b) : KNOTS11;
  const tables = Object.fromEntries(KNOTS.map(k => [k, JSON.parse(execFileSync(TOOL, ['design', String(k)], { encoding: 'utf8' }))]));
  const out = {};
  const count = { eps: 'eps', epsTilt: 'eps', sigma: 'sigma', b3: 'sigma', hloss: 'sigma', horiz: 'horiz', horizQ: 'horiz', polHz: 'beat', polQ: 'beat', polShare: 'beat', polPhase: 'beat' };
  for (const a of which) {
    const log = ['eps', 'horiz', 'polHz', 'sigma', 'b3', 'hloss'].includes(a), pol = a.startsWith('pol') || (perKey && (a.startsWith('horiz') || a === 'hloss'));
    let pts = Object.values(st).filter(v => v[a] != null && Number.isFinite(v[a]) && (pol || (v.key >= DECAY_FROM && v.key <= DECAY_TO)))
      .map(v => [v.key, a === 'b3' ? Math.max(v[a], 2e-11) : log ? Math.max(v[a], 1e-6) : v[a], Math.min(6, v.n[count[a]] || 1)]);
    if (a === 'polPhase') { pts.sort((p, q) => p[0] - q[0]); for (let i = 1; i < pts.length; ++i) while (pts[i][1] - pts[i - 1][1] > Math.PI) pts[i][1] -= 2 * Math.PI, 0; for (let i = 1; i < pts.length; ++i) while (pts[i - 1][1] - pts[i][1] > Math.PI) pts[i][1] += 2 * Math.PI; } // (unwrapped, key to key)
    if (!pol) for (const k of KNOTS) if (k < DECAY_FROM - 4 || k > DECAY_TO + 4) pts.push([k, a === 'b3' ? Math.max(tables[k][a], 2e-11) : tables[k][a], 6]);
    out[a] = smoothKnots(pts, lambda, log, KNOTS);
  }
  return out;
}
// the aftersound's level at mf, key by key, kept: HORIZ at the keys a set read moved by its ring's difference
// (tools/piano_real.mjs's ring: partials 1 to 4 at 2.5-3.5 s against their peak, the reading pass four fitted at 45 and
// 54 to 63) against the set's mf take, a ratio a round (held to 6 dB, HORIZ within 0.02 to 1.5). The mistuning a key
// now has rings too, so its HORIZ's share is less; this is what keeps the sum where the recording has it
export async function unisonRing(dir, profile, keys, rounds = 2, keepTool = null) {
  // (tools/piano_real.mjs run apart: it reads partials through this file, and an import back would wait on itself)
  const { writeTables, writeProfile, readTable } = await import('./piano_fit.mjs');
  const ns = profile === 'ref' ? null : profile, P = { ref: 0, second_grand: 1, third_grand: 2 }[profile];
  const dirT = mkdtempSync(join(tmpdir(), 'pring-')), real = (...a) => { const f = join(dirT, 'r.json'); execFileSync('node', [new URL('./piano_real.mjs', import.meta.url).pathname, ...a, '--keys', keys.join(','), '--json', f], { env: { ...process.env, PIANO_PROFILE: String(P) } }); return Object.fromEntries(JSON.parse(readFileSync(f, 'utf8')).map(r => [r.key, r.ring])); };
  // (keepTool: another build of piano_fit, the tables as they were: its ring is the target, not the recording's. For a
  // profile whose ring the owner liked as it was: GRAND 3's, 2.8 dB over its own recording's, held)
  const rec = keepTool ? (() => { const t = join(dirT, 'keep'); execFileSync('cp', [keepTool, t]); const r = (() => { const f = join(dirT, 'k.json'); execFileSync('node', [new URL('./piano_real.mjs', import.meta.url).pathname, '--model', '--profile', String(P), '--keys', keys.join(','), '--json', f], { env: { ...process.env, PIANO_PROFILE: String(P), PIANO_FIT_TOOL: t } }); return Object.fromEntries(JSON.parse(readFileSync(f, 'utf8')).map(q => [q.key, q.ring])); })(); return r; })() : real('--set', 'X', '--dir', dir);
  for (let round = 0; round < rounds; ++round) {
    const H = readTable('HORIZ', ns ?? 'ref'), moved = [], mod = real('--model', '--profile', String(P));
    const interp = k => { let j = 0; while (j < H.length - 2 && k > H[j + 1][0]) ++j; const [k0, v0] = H[j], [k1, v1] = H[j + 1], u = clamp((k - k0) / (k1 - k0), 0, 1); return v0 + (v1 - v0) * u; };
    for (const key of Object.keys(rec).map(Number)) {
      const m = mod[key];
      if (!Number.isFinite(m) || !Number.isFinite(rec[key])) continue;
      const d = clamp(rec[key] - m, -6, 6);
      moved.push([key, +clamp(interp(key) * 10 ** (d / 20), 0.02, 1.5).toPrecision(3), m, rec[key]]);
    }
    const knots = [...H.filter(([k]) => !moved.some(q => q[0] === k)), ...moved.map(q => [q[0], q[1]])].sort((a, b) => a[0] - b[0]);
    if (ns) writeProfile({ HORIZ: { knots } }, ns); else writeTables({ HORIZ: { knots } }, 'ref');
    console.log(`${profile} round ${round + 1}: ` + moved.map(q => `${q[0]} ${q[2].toFixed(1)}/${q[3]} -> ${q[1]}`).join(', '));
    execFileSync('c++', ['-std=c++17', '-O2', '-pthread', '-DPIANO_FIT', '-Isrc/stellate88', '-Ithird_party/musl-math', 'tools/piano_fit.cpp', 'src/stellate88/Piano.cpp', 'build/libs88_engine.a', 'build/libs88_musl_math.a', ...(process.platform === 'darwin' ? ['-framework', 'Accelerate'] : []), '-o', TOOL], { cwd: new URL('..', import.meta.url).pathname });
  }
  rmSync(dirT, { recursive: true });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2), opt = {};
  for (let i = 0; i < args.length; ++i) if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[i + 1] && !args[i + 1].startsWith('--') ? args[++i] : true;
  if (opt.grid) await grid(String(opt.keys ?? '22,24,33,36,39,45,48,54,57,60,63,69,72,78,81,84,87,93,96,105,108').split(',').map(Number), +(opt.jobs ?? 16), opt.out);
  if (opt.unison) await unison(opt.unison, opt.out, +(opt.rounds ?? 3)); // (THE UNISONS, REFITTED: PIANO_PROFILE for a profile)
  if (opt['unison-ring']) await unisonRing(opt['unison-ring'], String(opt.profile ?? 'ref'), String(opt.keys).split(',').map(Number), +(opt.rounds ?? 2), opt.keep ? String(opt.keep) : null);
  if (opt['unison-write']) await unisonWrite(JSON.parse(readFileSync(opt['unison-write'], 'utf8')), String(opt.profile ?? 'ref')); // (ref, second_grand, third_grand)
  if (opt.solve) await solve(opt.solve, opt.out, +(opt.rounds ?? 4), opt.hold ? String(opt.hold).split(',') : []);
  if (opt.smooth) {
    const st = JSON.parse(readFileSync(opt.smooth, 'utf8')), sm = smoothAll(st, +(opt.lambda ?? 1), opt.only ? String(opt.only).split(',') : SOLVED, !!opt['per-key']);
    const NAME = { eps: 'EPS', epsTilt: 'EPS_TILT', horiz: 'HORIZ', horizQ: 'HORIZ_Q', polHz: 'POL_HZ', polQ: 'POL_Q', polShare: 'POL_SHARE', polPhase: 'POL_PHASE', sigma: 'SIGMA', b3: 'B3', hloss: 'HLOSS' };
    for (const a of Object.keys(sm)) console.log(`const Knot ${NAME[a]}[] = { ${sm[a].map(([k, v]) => `{ ${k}, ${+v.toPrecision(3)} }`).join(', ')} };`);
    if (opt.json && opt.json !== true) writeFileSync(opt.json, JSON.stringify(sm));
  }
}

// ---- the aftersound by its envelope -------------------------------------------------------------------------------
// What the line readings cannot settle where the beat is deep (the knee and the aftersound's start blur into the
// beat): the aftersound's level (HORIZ), its loss (HLOSS) and the eigen-polarisations' phase at the blow (POL_PHASE),
// and the beat's depth (POL_SHARE x 0.6, 1, 1.5), chosen per key on a small grid (7 x 3 x 4 x 3) against the recorded take's partials 1 to 3, window by window (the
// survey's ring: 0.05-0.3, 0.3-1, 1-3, 3-10 s), each partial's levels against its own first window, and the slopes
// over 1-3 and 3-10 s, and partial 1's beat rate; partial 1 counts three times, partial 2 twice. The rest as the
// tables have it (the tables' HLOSS and POL_SHARE are the grid's middle)
async function grid(keys, jobs, outFile) {
  const survey = JSON.parse(readFileSync(new URL('../docs/piano-survey.json', import.meta.url), 'utf8')).sources['REF GRAND (recorded concert grand, pp mf ff)'];
  const dir = mkdtempSync(join(tmpdir(), 'pgrid-')), out = {};
  const tasks = [];
  for (const key of keys) {
    const t = survey.filter(q => q.key === key && q.dyn === 'ff').sort((a, b) => (b.named === key) - (a.named === key))[0];
    if (!t?.ring) continue;
    const d = JSON.parse(execFileSync(TOOL, ['design', String(key)], { encoding: 'utf8' }));
    for (const h of [0.25, 0.4, 0.63, 1, 1.6, 2.5, 4]) for (const l of [0.5, 1, 2]) for (const ph of [0, 0.5, 1, 1.5]) for (const r of [0.6, 1, 1.5])
      tasks.push({ key, t, st: { horiz: 0.25 * h, hloss: d.hloss * l, polPhase: ph * Math.PI, polShare: Math.min(0.95, d.polShare * r) } });
  }
  const score = (t, r) => {
    let e = 0;
    for (const n of [1, 2, 3]) {
      const a = t.ring.find(q => q.n === n)?.ring, b = r.partials.find(q => q.n === n)?.ring, w = n === 1 ? 3 : n === 2 ? 2 : 1;
      if (!a || !b || !a[0] || !b[0]) continue;
      for (const k of [1, 2, 3]) { if (!a[k]) continue; e += w * (b[k] ? Math.abs(b[k].db - b[0].db - (a[k].db - a[0].db)) : 20); }
      for (const k of [2, 3]) { if (!a[k]?.slope) continue; e += w * (b[k]?.slope != null ? Math.abs(b[k].slope - a[k].slope) : 10); }
    }
    // partial 1's slopes outside the survey's tolerance (0.4 of the slope, 1 dB/s at least) count 15 more
    const a1 = t.ring.find(q => q.n === 1)?.ring, b1 = r.partials.find(q => q.n === 1)?.ring;
    for (const k of [2, 3]) if (a1?.[k]?.slope != null && !(Math.abs((b1?.[k]?.slope ?? 99) - a1[k].slope) <= Math.max(1, 0.4 * Math.abs(a1[k].slope)))) e += 15;
    // and partial 1's beat, where the recording has one 3 dB deep: 10 a factor of e off, 15 when the model has none
    const rb = t.p1?.beat, mb = r.partials.find(q => q.n === 1)?.beat;
    if (rb && rb.depthDb >= 3) e += mb ? Math.min(15, 10 * Math.abs(Math.log(mb.hz / rb.hz))) : 15;
    return e;
  };
  let next = 0;
  const work = async () => {
    while (next < tasks.length) {
      const k = tasks[next++], f = join(dir, `${k.key}-${next}.f32`);
      await run(TOOL, ['note', String(k.key), '112', '10.5', f, ...Object.entries(k.st).map(([a, v]) => `${a}=${v}`)]);
      const b = readFileSync(f), x = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
      rmSync(f);
      k.e = score(k.t, analyse(x, 44100, { key: k.key, long: true, track: 3 }));
    }
  };
  await Promise.all(Array.from({ length: jobs }, work));
  for (const key of keys) {
    const mine = tasks.filter(t => t.key === key).sort((a, b) => a.e - b.e);
    if (!mine.length) continue;
    out[key] = { key, ...mine[0].st, e: mine[0].e, n: { horiz: 6, sigma: 6, beat: 6 } };
    console.log(`${key}: ` + Object.entries(mine[0].st).map(([a, v]) => `${a} ${+v.toPrecision(3)}`).join(' ') + `  misfit ${mine[0].e.toFixed(1)} (worst ${mine[mine.length - 1].e.toFixed(1)})`);
  }
  rmSync(dir, { recursive: true });
  if (outFile) writeFileSync(outFile, JSON.stringify(out, null, 1));
}
