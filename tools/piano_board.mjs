// THE BOARD (docs/PIANO.md 9.16): what sounds under a note's first partial. Every hammer blow strikes the soundboard and
// the case through the bridge, and their own low modes ring under the note whatever the key: the thump, and the board's
// low resonances. Read the same way from a recorded grand's takes and from the model:
//   low      the 60-200 Hz band's share of the note (dB, against the whole take's energy in the same window, both under
//            a Blackman-Harris window: its skirts would carry partial 1 into the band), over the first 0.1 s from the
//            blow and over 0.1-1 s; the band ends at 0.8 of partial 1 where that is lower (so the
//            strings' own partials are never in it), and keys whose partial 1 lies under 90 Hz are not read
//   floor    the same band in the take's last 0.5 s against the same window's whole: the room's own noise, as a share
//   modes    the takes' first 0.4 s from 30 to 330 Hz, keys whose partial 1 is over 400 Hz, each normalised by its own
//            first 0.1 s, averaged in power over the keys and dynamics of a set: the peaks are the board's and the case's
//            low modes (the same on every key); each mode's decay read key by key from the take's complex envelope at
//            its frequency (the slope from 20 ms to where it meets its floor, dB/s), its level the pooled peak
//
//   node tools/piano_board.mjs --dir DIR [--name NAME] [--json OUT]       a recorded grand (Piano.<pp|mf|ff>.<note>.aiff)
//   node tools/piano_board.mjs --model [--profile N] [--json OUT] [NAME=VALUE ...]  the model (build/piano_fit, 44.1 kHz)
//   node tools/piano_board.mjs --table A.json B.json ...                  the low band by register, side by side
//   node tools/piano_board.mjs --fit ref|second|third --dir DIR [--rounds 8] [--write]
//            THE BOARD's tables for that grand: its modes (the pooled peaks from 45 to 330 Hz, at most 12, each its decay
//            as read), then rounds of the model rendered at mf on the set's keys (build/piano_fit, the modes and a level
//            a key set from outside: PIANO_BOARD_MODES, boardDb), each mode's level moved by the pooled spectrum's
//            difference at it, each key's level by the low band's (early and late together); --write puts BOARD_MODE_T60,
//            BOARD_MODE_DB and BOARD_DB in Piano.cpp (ref) or the profile's namespace in PianoProfiles.h. Unattended:
//            tools/piano_profile.mjs runs it as its step 'board'
//   node tools/piano_board.mjs --burst DIR,DIR,DIR [--profile N]
//            THE STRIKE BY KEY: the strike's 2-8 kHz burst at ff (burst(), below), the grands' mean and the model's, by key
//
// Nothing of the recordings is written into the repository: DIR lies outside it, and OUT should too.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readAiff, noteStart, fft } from './piano_measure.mjs';
import { envelope } from './piano_string.mjs';

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const keyOf = name => { const m = /^([A-G])(b|#)?(-?\d)$/.exec(name); return m ? 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === 'b' ? -1 : m[2] === '#' ? 1 : 0) : null; };
const pitch = k => 440 * 2 ** ((k - 69) / 12);
const dB = p => 10 * Math.log10(Math.max(p, 1e-30));
const med = a => { const s = a.filter(Number.isFinite).sort((p, q) => p - q); return s.length ? (s.length & 1 ? s[s.length >> 1] : 0.5 * (s[s.length / 2 - 1] + s[s.length / 2])) : NaN; };
export const VEL = { pp: 33, mf: 80, ff: 112 };
export const WINDOWS = [[0, 0.1], [0.1, 1]];

// the power spectrum of x[a, a + n) under a Hann window (or a flat one with half-Hann ends, 'flat'), zero padded to N
function power(x, a, n, N, win = 'hann') {
  const re = new Float64Array(N), im = new Float64Array(N);
  const e = Math.max(1, Math.round(0.1 * n));
  for (let i = 0; i < n && a + i < x.length; ++i) {
    let w;
    if (win === 'hann') w = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / n);
    else if (win === 'bh') { const u = 2 * Math.PI * (i + 0.5) / n; w = 0.35875 - 0.48829 * Math.cos(u) + 0.14128 * Math.cos(2 * u) - 0.01168 * Math.cos(3 * u); }
    else w = i < e ? 0.5 - 0.5 * Math.cos(Math.PI * (i + 0.5) / e) : i >= n - e ? 0.5 - 0.5 * Math.cos(Math.PI * (n - i - 0.5) / e) : 1;
    re[i] = (a + i >= 0 ? x[a + i] : 0) * w;
  }
  fft(re, im);
  const P = new Float64Array(N >> 1);
  for (let k = 0; k < P.length; ++k) P[k] = re[k] * re[k] + im[k] * im[k];
  return P;
}
const bandSum = (P, df, lo, hi) => { let s = 0; for (let k = Math.ceil(lo / df); k <= Math.floor(hi / df) && k < P.length; ++k) s += P[k]; return s; };
const pow2 = n => 2 ** Math.ceil(Math.log2(n));
// the blow: the first sample over a tenth of the first 0.5 s's peak, less 3 ms. (Not onsetAndAttack's 1 %: the model's key
// thud, 20 to 30 ms ahead of the blow, passes 1 % of the peak in the treble and would start the windows on it)
export function blowAt(x, rate) {
  const look = Math.min(x.length, Math.round(0.5 * rate));
  let pk = 0; for (let i = 0; i < look; ++i) pk = Math.max(pk, Math.abs(x[i]));
  let i = 0; while (i < look && Math.abs(x[i]) < 0.1 * pk) ++i;
  return Math.max(0, i - Math.round(0.003 * rate));
}

// the low band's share in each window, and the room's floor in it; null for a key whose partial 1 is under 90 Hz
export function lowBand(x, rate, key, onset) {
  const f1 = pitch(key), hi = Math.min(200, 0.8 * f1), lo = 60;
  if (hi < 90) return null;
  const out = { key, hi: Math.round(hi) };
  const tail = Math.round(0.5 * rate), tailAt = x.length - tail;
  for (const [t0, t1] of WINDOWS) {
    const a = onset + Math.round(t0 * rate), n = Math.round((t1 - t0) * rate), N = pow2(n) * 2, df = rate / N;
    if (a + n > x.length) continue;
    const P = power(x, a, n, N, 'bh'), all = bandSum(P, df, 20, 0.45 * rate), band = bandSum(P, df, lo, hi);
    const tag = t0 === 0 ? 'early' : 'late';
    out[tag] = +(dB(band) - dB(all)).toFixed(1);
    if (tailAt > onset + 1.5 * rate) { // (the room: the same band at the take's end, scaled to this window's length)
      const Q = power(x, tailAt, tail, pow2(tail) * 2, 'bh'), dq = rate / (pow2(tail) * 2);
      out[tag + 'Floor'] = +(dB(bandSum(Q, dq, lo, hi) * n / tail * (df / dq)) - dB(all)).toFixed(1);
    }
  }
  return out;
}

// the pooled low spectrum of a set's takes (keys over 400 Hz), each take's own first 0.1 s as its 0 dB
export function pooled(takes, rate) {
  const n = Math.round(0.4 * rate), N = pow2(n) * 4, df = rate / N, K = Math.ceil(330 / df);
  const sum = new Float64Array(K);
  let count = 0;
  for (const t of takes) {
    if (pitch(t.key) < 400) continue;
    const P = power(t.x, t.onset - Math.round(0.002 * rate), n, N, 'flat');
    const ref = bandSum(power(t.x, t.onset, Math.round(0.1 * rate), pow2(0.1 * rate) * 2, 'flat'), rate / (pow2(0.1 * rate) * 2), 20, 0.45 * rate) * (N / (pow2(0.1 * rate) * 2));
    for (let k = 0; k < K; ++k) sum[k] += P[k] / ref;
    ++count;
  }
  for (let k = 0; k < K; ++k) sum[k] /= Math.max(1, count);
  return { S: sum, df, count };
}
// its peaks: local maxima over 30 Hz, smoothed over 3 Hz, standing 3 dB over the lower of their two valleys, strongest first
export function peaks(sp, max = 10) {
  const { S, df } = sp, w = Math.max(1, Math.round(1.5 / df)), L = new Float64Array(S.length);
  for (let k = 0; k < S.length; ++k) { let s = 0, c = 0; for (let j = k - w; j <= k + w; ++j) if (j >= 0 && j < S.length) { s += S[j]; ++c; } L[k] = dB(s / c); }
  const out = [];
  for (let k = Math.ceil(30 / df); k < S.length - 1; ++k) {
    if (!(L[k] > L[k - 1] && L[k] >= L[k + 1])) continue;
    let a = k, b = k;
    while (a > 0 && L[a - 1] <= L[a] + 0.01 && k - a < 40 / df) --a; // (the valley each side, within 40 Hz)
    while (b < S.length - 1 && L[b + 1] <= L[b] + 0.01 && b - k < 40 / df) ++b;
    let va = L[k], vb = L[k];
    for (let j = Math.max(0, k - Math.round(40 / df)); j < k; ++j) va = Math.min(va, L[j]);
    for (let j = k + 1; j < Math.min(S.length, k + Math.round(40 / df)); ++j) vb = Math.min(vb, L[j]);
    const prom = L[k] - Math.max(va, vb);
    if (prom >= 3) out.push({ hz: +(k * df).toFixed(1), db: +L[k].toFixed(1), prom: +prom.toFixed(1) });
  }
  out.sort((a, b) => b.db - a.db);
  return out.slice(0, max).sort((a, b) => a.hz - b.hz);
}
// a mode's decay in one take: the complex envelope at hz (10 Hz wide), dB/s from 20 ms to where it is 6 dB over its floor
export function decayAt(x, rate, onset, hz) {
  const env = envelope(x, rate, onset, hz, 0, 1.2, 10);
  if (!env) return null;
  const lv = Array.from(env.t, (t, i) => [t, 20 * Math.log10(Math.hypot(env.re[i], env.im[i]) + 1e-30)]);
  const floor = med(lv.filter(([t]) => t > 0.8).map(p => p[1]));
  let top = -Infinity, at = 0;
  for (const [t, l] of lv) if (t < 0.15 && l > top) { top = l; at = t; }
  if (top - floor < 10) return null;
  const pts = lv.filter(([t, l]) => t >= Math.max(at, 0.02) && l > floor + 6);
  const run = [];
  for (const p of pts) { if (run.length && p[0] - run[run.length - 1][0] > 0.15) break; run.push(p); }
  if (run.length < 3) return null;
  const mt = run.reduce((s, p) => s + p[0], 0) / run.length, ml = run.reduce((s, p) => s + p[1], 0) / run.length;
  let sxy = 0, sxx = 0; for (const [t, l] of run) { sxy += (t - mt) * (l - ml); sxx += (t - mt) ** 2; }
  return { slope: sxy / sxx, over: top - floor };
}

// a recorded grand's takes, Piano.<dyn>.<note>.aiff
export function readSet(dir, dyns = ['pp', 'mf', 'ff']) {
  const takes = [];
  for (const f of readdirSync(dir)) {
    const m = /^Piano\.(pp|mf|ff)\.([^.]+)\.aiff$/.exec(f);
    if (!m || !dyns.includes(m[1])) continue;
    const key = keyOf(m[2]);
    if (key == null) continue;
    const a = readAiff(readFileSync(join(dir, f))), x = a.x.subarray(noteStart(a.x, a.rate).start), rate = a.rate; // (as refRead: from the note's start)
    takes.push({ key, dyn: m[1], x, rate, onset: blowAt(x, rate) });
  }
  return takes.sort((a, b) => a.key - b.key || a.dyn.localeCompare(b.dyn));
}
// the model, through tools/piano_fit.cpp's build (PIANO_PROFILE)
export function modelTakes(keys, { profile = 0, dyns = ['pp', 'mf', 'ff'], seconds = 3, over = [], modes = null, levels = null, pows = null } = {}) {
  const d = mkdtempSync(join(tmpdir(), 'pboard-')), takes = [];
  const env = { ...process.env, PIANO_PROFILE: String(profile), ...(modes ? { PIANO_BOARD_MODES: modes.map(m => `${m.hz}:${m.t60}:${m.db}`).join(',') } : {}) };
  for (const key of keys) for (const dyn of dyns) {
    const f = join(d, `${key}.${dyn}.f32`);
    const lv = [...(levels && levels[key] != null ? [`boardDb=${levels[key]}`] : []), ...(pows && pows[key] != null ? [`boardPow=${pows[key]}`] : [])];
    execFileSync(new URL('../build/piano_fit', import.meta.url).pathname, ['note', String(key), String(VEL[dyn]), String(seconds), f, ...over, ...lv], { env });
    const b = readFileSync(f), x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
    takes.push({ key, dyn, x, rate: 44100, onset: blowAt(x, 44100) });
  }
  rmSync(d, { recursive: true });
  return takes;
}

// THE STRIKE BY KEY (docs/PIANO.md 9.16): the 2-8 kHz band in the first 30 ms from the blow against the same band at
// 100-250 ms, energy a sample, dB (Hann windows): how far the strike's burst stands out of the note, read at ff
export function burst(x, rate, onset) {
  const e = (a, b) => { const s = onset + Math.round(a * rate), n = Math.round((b - a) * rate), N = 1 << Math.ceil(Math.log2(n)), re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < n && s + i < x.length; ++i) re[i] = (x[s + i] ?? 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n));
    fft(re, im); let t = 0; for (let k = 1; k < N / 2; ++k) { const f = k * rate / N; if (f >= 2000 && f < 8000) t += re[k] ** 2 + im[k] ** 2; } return t / n; };
  return 10 * Math.log10(e(-0.002, 0.03) / Math.max(e(0.1, 0.25), 1e-30));
}
export const BURST_KEYS = [60, 63, 66, 69, 72, 75, 78, 81, 84, 87, 90, 93, 96];
// the three recorded grands' mean, key by key: each set's median over the keys within 3 of it
export function burstTargets(dirs) {
  const per = dirs.map(dir => readSet(dir, ['ff']).map(t => [t.key, burst(t.x, t.rate, t.onset)]));
  const med = a => { const b = [...a].sort((p, q) => p - q); return b.length % 2 ? b[b.length >> 1] : 0.5 * (b[b.length / 2 - 1] + b[b.length / 2]); };
  return Object.fromEntries(BURST_KEYS.map(k => { const v = per.map(r => r.filter(([q]) => Math.abs(q - k) <= 3).map(([, b]) => b)).filter(a => a.length).map(med); return [k, v.reduce((a, b) => a + b, 0) / v.length]; }));
}
// the model's against them, at ff (profile N): no table is fitted to it. The knock's 2, 4 and 8 kHz bands, raised 10 dB at
// 72 to 84, moved this reading by 0.4 dB: the model's burst is its strings' partials, not the knock (docs/PIANO.md 9.16)
export function burstTable(dirs, profile = 0) {
  const target = burstTargets(dirs), model = {};
  for (const k of BURST_KEYS) { const [t] = modelTakes([k], { profile, dyns: ['ff'], seconds: 0.6 }); model[k] = burst(t.x, t.rate, t.onset); }
  return BURST_KEYS.map(k => `${k} ${target[k].toFixed(1)} ${model[k].toFixed(1)}`).join('\n');
}

export function readBoard(takes) {
  const rate = takes[0].rate, low = [];
  for (const t of takes) { const r = lowBand(t.x, t.rate, t.key, t.onset); if (r) low.push({ dyn: t.dyn, ...r }); }
  const sp = pooled(takes, rate), modes = peaks(sp);
  for (const m of modes) {
    const s = takes.filter(t => pitch(t.key) >= 400).map(t => decayAt(t.x, t.rate, t.onset, m.hz)).filter(Boolean);
    m.dbs = +med(s.map(q => q.slope)).toFixed(0);
    m.t60 = m.dbs < 0 ? +(-60 / m.dbs).toFixed(3) : null;
    m.n = s.length;
  }
  return { low, modes, takes: sp.count };
}
// the low band's medians by register and dynamic
export const REGISTERS = [[45, 56], [57, 64], [65, 76], [77, 88], [89, 108]];
export function summary(low) {
  const o = {};
  for (const [a, b] of REGISTERS) for (const dyn of ['pp', 'mf', 'ff']) {
    const r = low.filter(q => q.key >= a && q.key <= b && q.dyn === dyn);
    if (!r.length) continue;
    o[`${a}-${b} ${dyn}`] = { early: +med(r.map(q => q.early)).toFixed(1), late: +med(r.map(q => q.late)).toFixed(1), floor: +med(r.map(q => q.lateFloor)).toFixed(1) };
  }
  return o;
}

// ---- the fit ----------------------------------------------------------------------------------------------------
export const GRANDS = { ref: { profile: 0, ns: 'ref' }, second: { profile: 1, ns: 'second_grand' }, third: { profile: 2, ns: 'third_grand' } };
// a set's modes: the pooled peaks from 45 to 330 Hz (mf and ff takes), the strongest 12 at least 6 Hz apart, each its decay
export function setModes(takes) {
  const sp = pooled(takes.filter(t => t.dyn !== 'pp'), takes[0].rate), all = peaks(sp, 40).filter(p => p.hz >= 45 && p.hz <= 330).sort((a, b) => b.db - a.db), keep = [];
  for (const p of all) if (keep.length < 12 && keep.every(q => Math.abs(q.hz - p.hz) >= 6)) keep.push(p);
  keep.sort((a, b) => a.hz - b.hz);
  for (const m of keep) {
    const s = takes.filter(t => pitch(t.key) >= 400 && t.dyn !== 'pp').map(t => decayAt(t.x, t.rate, t.onset, m.hz)).filter(Boolean);
    const dbs = med(s.map(q => q.slope));
    m.t60 = +Math.min(2.5, Math.max(0.15, dbs < 0 ? -60 / dbs : 1)).toFixed(3);
  }
  return { modes: keep.map(m => ({ hz: m.hz, t60: m.t60, db: m.db })), sp };
}
const levelAt = (sp, hz) => { let s = 0, c = 0; for (let k = Math.round((hz - 2) / sp.df); k <= Math.round((hz + 2) / sp.df); ++k) { s += sp.S[k]; ++c; } return dB(s / c); };
export function fitBoard(name, dir, rounds = 8) {
  const G = GRANDS[name], rec = readSet(dir, ['mf', 'ff']), { modes, sp } = setModes(rec);
  const recLow = { mf: {}, ff: {} };
  for (const t of rec) { const r = lowBand(t.x, t.rate, t.key, t.onset); if (r) recLow[t.dyn][t.key] = r; }
  const keys = Object.keys(recLow.mf).map(Number).filter(k => k <= 108).sort((a, b) => a - b);
  const both = r => 0.5 * (r.early + r.late);
  const poolKeys = [...new Set(rec.filter(t => pitch(t.key) >= 400).map(t => t.key))];
  const top = Math.max(...modes.map(q => q.db));
  for (const m of modes) m.db = +(m.db - top).toFixed(1); // (the strongest at 0 dB)
  const levels = Object.fromEntries(keys.map(k => [k, 55])), pows = Object.fromEntries(keys.map(k => [k, 0]));
  console.log(`${name}: ${keys.length} keys read, modes ${modes.map(m => `${m.hz} Hz ${m.t60} s ${m.db} dB`).join('; ')}`);
  for (let round = 0; round < rounds; ++round) {
    const mt = modelTakes(keys, { profile: G.profile, dyns: ['mf', 'ff'], seconds: 1.5, modes, levels, pows });
    let err = 0, errS = 0;
    for (const key of keys) {
      const at = dyn => { const t = mt.find(q => q.key === key && q.dyn === dyn); return t && lowBand(t.x, t.rate, t.key, t.onset); };
      const r = at('mf'), q = recLow.mf[key], rf = at('ff'), qf = recLow.ff[key];
      if (!r || !q) continue;
      // (energy shares: once the board carries the band, its share moves dB for dB with the level; under the strings'
      // own floor it moves less, so the step is the mean difference, held to 12 dB a round)
      const d = both(q) - both(r);
      err += d * d;
      levels[key] = +(levels[key] + Math.max(-12, Math.min(12, d))).toFixed(1);
      // (the power: the band's change from mf to ff, the model's against the recording's; a power of 1 moves the ff
      // board about 8 dB against the mf one on most keys)
      if (rf && qf) {
        const ds = (both(r) - both(rf)) - (both(q) - both(qf));
        errS += ds * ds;
        pows[key] = +Math.max(-0.5, Math.min(2, pows[key] + 0.7 * ds / 8)).toFixed(2);
      }
    }
    const near = k => keys.reduce((a, b) => Math.abs(b - k) < Math.abs(a - k) ? b : a);
    const pk = modelTakes(poolKeys, { profile: G.profile, dyns: ['mf'], seconds: 0.6, modes, levels: Object.fromEntries(poolKeys.map(k => [k, levels[near(k)]])), pows: Object.fromEntries(poolKeys.map(k => [k, pows[near(k)]])) });
    const msp = pooled(pk, 44100), dif = modes.map(m => levelAt(sp, m.hz) - levelAt(msp, m.hz)), mean = dif.reduce((a, b) => a + b, 0) / dif.length;
    modes.forEach((m, i) => { m.db = +(m.db + 0.7 * (dif[i] - mean)).toFixed(1); });
    console.log(`round ${round + 1}: low band at mf rms error ${Math.sqrt(err / keys.length).toFixed(1)} dB, its mf to ff change ${Math.sqrt(errS / keys.length).toFixed(1)} dB; modes ${modes.map(m => m.db).join(' ')}`);
  }
  const pw = keys.map((k, i) => [k, med([pows[keys[Math.max(0, i - 1)]], pows[k], pows[keys[Math.min(keys.length - 1, i + 1)]]])]);
  // the level by key: a running median of three, then knots at the keys read
  const lv = keys.map((k, i) => [k, med([levels[keys[Math.max(0, i - 1)]], levels[k], levels[keys[Math.min(keys.length - 1, i + 1)]]])]);
  return { modes, levels: lv, pows: pw };
}
export function writeBoard(name, fit) {
  return import('./piano_fit.mjs').then(({ writeTables, writeProfile }) => {
    const ns = GRANDS[name].ns;
    const tables = {
      BOARD_MODE_T60: { knots: fit.modes.map(m => [m.hz, m.t60]) },
      BOARD_MODE_DB: { knots: fit.modes.map(m => [m.hz, m.db]) },
      BOARD_DB: { knots: fit.levels.map(([k, v]) => [k, +v.toFixed(1)]) },
      BOARD_POW: { knots: fit.pows.map(([k, v]) => [k, +v.toFixed(2)]) },
    };
    if (ns === 'ref') writeTables(tables, 'ref'); else writeProfile(tables, ns);
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2), opt = {}, over = [];
  for (let i = 0; i < args.length; ++i) {
    if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[i + 1] && !args[i + 1].startsWith('--') && !args[i + 1].includes('=') ? args[++i] : true;
    else if (args[i].includes('=')) over.push(args[i]);
  }
  let r = null;
  if (opt.burst) console.log('key  grands  model\n' + burstTable(String(opt.burst).split(','), +(opt.profile ?? 0))); // --burst DIR,DIR,DIR: the strike's burst by key
  if (opt.fit) {
    const f = fitBoard(String(opt.fit), opt.dir, +(opt.rounds ?? 8));
    console.log(JSON.stringify(f));
    if (opt.write) await writeBoard(String(opt.fit), f);
  } else if (opt.dir) r = { name: opt.name ?? opt.dir, ...readBoard(readSet(opt.dir)) };
  else if (opt.model) {
    const keys = opt.keys ? String(opt.keys).split(',').map(Number) : [45, 48, 52, 55, 57, 60, 62, 64, 67, 69, 72, 76, 79, 81, 84, 88, 91, 96, 100, 105];
    r = { name: 'model ' + (opt.profile ?? 0), ...readBoard(modelTakes(keys, { profile: +(opt.profile ?? 0), over })) };
  }
  if (r) {
    if (opt.verbose) for (const q of r.low) console.log(JSON.stringify(q));
    console.log(r.name, `(${r.takes} takes pooled)`);
    console.log('modes', JSON.stringify(r.modes));
    for (const [k, v] of Object.entries(summary(r.low))) console.log(k.padEnd(12), JSON.stringify(v));
    if (opt.json && opt.json !== true) writeFileSync(opt.json, JSON.stringify(r));
  }
  if (opt.table) {
    const files = [opt.table, ...args.filter(a => a.endsWith('.json') && a !== opt.table)];
    const rs = files.map(f => JSON.parse(readFileSync(f, 'utf8')));
    const rows = new Set(rs.flatMap(q => Object.keys(summary(q.low))));
    console.log(''.padEnd(12), rs.map(q => String(q.name).slice(0, 22).padEnd(24)).join(''));
    for (const k of rows) console.log(k.padEnd(12), rs.map(q => { const v = summary(q.low)[k]; return (v ? `${v.early} / ${v.late} (${v.floor})` : '').padEnd(24); }).join(''));
  }
}
