// GUITAR FIT: the guitars (src/stellate88/Guitar.cpp) fitted to recordings of real guitars, measured by
// tools/guitar_measure.mjs (docs/GUITAR.md 4). The model is modal and linear once plucked, so most of what a guitar is
// made of is read from the measurements straight, a stage at a time, each a least-squares solve on the notes fitted:
//   A. the strings' inharmonicity: B0 a string from every note's B over 2^(fret / 6) (B goes as 1 / L^2);
//   B. the losses: each partial's two decays (the fast one the polarisation across the top, the slow one along it) as
//      the string's own (a + b f + c f^2, a string each) and the bridge's (the body's conductance G(f) on a sixth of an
//      octave grid, shared by every string, times the string's coupling w; the slow polarisation's hG of it). G, a, b
//      and c are non-negative least squares on the fast and slow rates together, w and hG by turns;
//   C. the pluck and the body: each partial's level at the pluck as the note's level, the comb sin(n pi d / L) / n of a
//      pluck d from the bridge, the release's low-pass (a corner by dynamic) and the body's response H(f) (the grid,
//      shared by every note). H and the levels are least squares for given d and corners, which a simplex searches;
//   D. the slow polarisation's level (R on the grid, the medians), the level by dynamic and string;
//   E. the knock: the body's low modes from the early sound between the partials, as peaks of the high notes'.
// A held-out note (every fifth of each string and dynamic, in key order, from the second) is used in no stage. The
// fit is then judged by rendering every note, fitted and held out, through the model (build/guitar_probe, the kind
// alone, with the literature's tables for "before" and the fitted ones for "after") and measuring the render as the
// recording was measured (the same code): the loss below, per note.
//
//   node tools/guitar_fit.mjs --model nylon [--fit] [--judge] [--write] [--report DIR]
//   node tools/guitar_fit.mjs --header          GuitarTables.h from tools/guitar/fitted/*.json and the literature
//
// --fit fits and saves tools/guitar/fitted/<model>.json; --judge renders and scores before and after (needs
// build/guitar_probe: its top says how to build it); --write writes src/stellate88/GuitarTables.h when the judge
// accepted (the held-out notes improve, and none of the playability checks the probe makes fails). The recordings'
// measurements are read from $STELLATE_REF/fit-cache/guitar-<set>.json (tools/guitar_measure.mjs).
// The fit in use is now tools/pluck's (docs/GUITAR.md 8), and GuitarTables.h is written by tools/pluck/table.py: do not
// write the header (--write, --header) from here, it would take the newer fits out.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { referenceRoot } from './reference-root.mjs';
import { basename, dirname, join } from 'node:path';
import { simplex } from './guitar_measure.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(referenceRoot, 'fit-cache');
export const NG = 49, GRID = Array.from({ length: NG }, (_, i) => 50 * 2 ** (i / 6));
const MODELS = ['nylon', 'steel', 'electric', 'bass', 'picked', 'upright'];
const NAMES = { nylon: 'NYLON', steel: 'STEEL', electric: 'ELECTRIC', bass: 'BASS', picked: 'PICKED', upright: 'UPRIGHT' };

// ---- the literature's guitars: the model before any fit ("before" in the judge), and what a value no recording can
// show keeps. Sources in docs/GUITAR.md 2
const peaks = (base, list) => GRID.map(f => base + list.reduce((s, [hz, a, q]) => s + a / (1 + (q * (f / hz - hz / f)) ** 2), 0));
const resp = (list, lo = 90, loSlope = 12, hi = 5000, hiSlope = 6) => Array.from({ length: 217 }, (_, i) => 25 * 2 ** (i / 24)).map(f => {
  let d = list.reduce((s, [hz, a, q]) => s + a / (1 + (q * (f / hz - hz / f)) ** 2), 0);
  if (f < lo) d -= loSlope * Math.log2(lo / f);
  if (f > hi) d -= hiSlope * Math.log2(f / hi);
  return +d.toFixed(2);
});
const GUITAR = [40, 45, 50, 55, 59, 64];
const NOBURST = Array(7).fill(-200); // (the literature's guitars have no pluck noise: the model before pass two)
export const LITERATURE = {
  nylon: {
    strings: 6, open: GUITAR, scale: 0.65, frets: 19,
    B0: [2e-5, 2e-5, 2e-5, 5e-5, 5e-5, 5e-5], la: Array(6).fill(0.6), lb: Array(6).fill(0.0015), lc: Array(6).fill(5e-7),
    w: [1, 1, 1, 0.85, 0.85, 1], gain: Array(6).fill(0),
    G: peaks(0.4, [[100, 2, 4], [200, 1.5, 5], [400, 0.6, 5]]).map(v => +v.toFixed(3)), hG: 0.25,
    H: resp([[100, 6, 4], [200, 5, 5]]), R: Array(NG).fill(-10), polCents: 0.4,
    pluckM: 0.12, fc: [1500, 2500, 4000], lev: [-30, -22, -15],
    body: [[100, 20, -26], [210, 25, -30], [400, 30, -40]], pickupM: 0, pickHz: 0, pickQ: 0, symp: 1, relLoss: 30, relMs: 25,
  },
  steel: {
    strings: 6, open: GUITAR, scale: 0.645, frets: 20,
    B0: [1.5e-5, 1.5e-5, 1.5e-5, 2e-5, 3e-5, 4e-5], la: Array(6).fill(0.4), lb: Array(6).fill(0.0008), lc: Array(6).fill(3e-7),
    w: [1, 1, 1, 1, 0.9, 0.8], gain: Array(6).fill(0),
    G: peaks(0.3, [[98, 1.6, 4], [190, 1.3, 5], [380, 0.5, 5]]).map(v => +v.toFixed(3)), hG: 0.2,
    H: resp([[98, 6, 4], [190, 5, 5], [380, 2, 4]], 85, 12, 6000, 6), R: Array(NG).fill(-10), polCents: 0.3,
    pluckM: 0.13, fc: [2500, 4000, 6000], lev: [-30, -22, -15],
    body: [[98, 18, -24], [190, 25, -28], [380, 30, -38]], pickupM: 0, pickHz: 0, pickQ: 0, symp: 1, relLoss: 30, relMs: 20,
  },
  electric: {
    strings: 6, open: GUITAR, scale: 0.648, frets: 22,
    B0: [1.5e-5, 1.5e-5, 1.5e-5, 2e-5, 3e-5, 4e-5], la: Array(6).fill(0.25), lb: Array(6).fill(0.0005), lc: Array(6).fill(2e-7),
    w: [1, 1, 1, 1, 0.9, 0.8], gain: Array(6).fill(0),
    G: Array(NG).fill(0.06), hG: 0.5, H: Array(217).fill(0), R: Array(NG).fill(-6), polCents: 0.2,
    pluckM: 0.1, fc: [2000, 3500, 6000], lev: [-30, -22, -15],
    body: [], pickupM: 0.04, pickHz: 3500, pickQ: 2.5, symp: 0.3, relLoss: 30, relMs: 20,
  },
  bass: {
    strings: 4, open: [28, 33, 38, 43], scale: 0.864, frets: 20,
    B0: [1e-4, 8e-5, 6e-5, 5e-5], la: Array(4).fill(0.3), lb: Array(4).fill(0.0008), lc: Array(4).fill(5e-7),
    w: [1, 1, 1, 1], gain: Array(4).fill(0),
    G: Array(NG).fill(0.06), hG: 0.5, H: Array(217).fill(0), R: Array(NG).fill(-6), polCents: 0.2,
    pluckM: 0.12, fc: [800, 1500, 2500], lev: [-30, -22, -15],
    body: [], pickupM: 0.1, pickHz: 3000, pickQ: 1.5, symp: 0.3, relLoss: 25, relMs: 25,
  },
  // the same bass played with a pick: a harder, nearer pluck (the strings and pickup the fit's own, from its own notes)
  picked: {
    strings: 4, open: [28, 33, 38, 43], scale: 0.864, frets: 20,
    B0: [1e-4, 8e-5, 6e-5, 5e-5], la: Array(4).fill(0.3), lb: Array(4).fill(0.0008), lc: Array(4).fill(5e-7),
    w: [1, 1, 1, 1], gain: Array(4).fill(0),
    G: Array(NG).fill(0.06), hG: 0.5, H: Array(217).fill(0), R: Array(NG).fill(-6), polCents: 0.2,
    pluckM: 0.08, fc: [1500, 3000, 5000], lev: [-30, -22, -15],
    body: [], pickupM: 0.1, pickHz: 3000, pickQ: 1.5, symp: 0.3, relLoss: 25, relMs: 25,
  },
  // a double bass plucked: gut-like steel strings on a long scale, in fifths as recorded (C1 G1 D2 A2), a big body (its
  // air near 60 Hz, the top near 100 to 200 Hz, Askenfelt 1982), the fat finger's wide, soft pluck
  upright: {
    strings: 4, open: [24, 31, 38, 45], scale: 1.06, frets: 24,
    B0: [1e-4, 1e-4, 4e-5, 2e-5], la: Array(4).fill(0.5), lb: Array(4).fill(0.002), lc: Array(4).fill(1e-6),
    w: [1, 1, 1, 1], gain: Array(4).fill(0),
    G: peaks(0.6, [[60, 2, 4], [110, 2, 4], [200, 1.5, 4]]).map(v => +v.toFixed(3)), hG: 0.2,
    H: resp([[60, 6, 3], [110, 6, 4], [200, 4, 4]], 55, 12, 1500, 9), R: Array(NG).fill(-8), polCents: 0.3,
    pluckM: 0.25, fc: [400, 700, 1200], lev: [-30, -22, -15],
    body: [[60, 12, -24], [110, 18, -28], [200, 20, -34]], pickupM: 0, pickHz: 0, pickQ: 0, symp: 1, relLoss: 20, relMs: 30,
  },
};

// ---- the header

const num = v => { if (!Number.isFinite(v)) throw new Error('not a number in a table: ' + v); const s = Math.abs(v) < 1e-3 && v !== 0 ? v.toExponential(4) : String(+v.toPrecision(6)); return s; };
const arr = (a, n) => { const b = a.slice(0, n); while (b.length < n) b.push(0); return '{ ' + b.map(num).join(', ') + ' }'; };
function profC(name, p) {
  const b = p.body ?? [];
  return `    { "${name}", ${p.strings}, ${arr(p.open, 6)}, ${num(p.scale)}, ${p.frets},
      ${arr(p.B0, 6)},
      ${arr(p.la, 6)}, ${arr(p.lb, 6)}, ${arr(p.lc, 6)},
      ${arr(p.w, 6)}, ${arr(p.gain, 6)},
      ${arr(p.G, NG)}, ${num(p.hG)},
      ${arr(p.H, NH)},
      ${arr(p.R, NG)}, ${num(p.polCents)},
      ${num(p.pluckM)}, ${arr(p.fc, 3)}, ${arr(p.lev, 3)},
      ${b.length}, ${arr(b.map(x => x[0]), 6)}, ${arr(b.map(x => x[1]), 6)}, ${arr(b.map(x => x[2]), 6)},
      ${num(p.pickupM)}, ${num(p.pickHz)}, ${num(p.pickQ)}, ${num(p.symp)}, ${num(p.relLoss)}, ${num(p.relMs)},
      ${arr(p.burstDb ?? NOBURST, 7)}, ${num(p.burstMs ?? 8)}, ${arr(p.burstDyn ?? [0, 0, 0], 3)}, ${num(p.riseK ?? 1)} }`;
}
export function fittedOf(model) {
  const f = join(root, 'tools/guitar/fitted', model + '.json');
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
}
export function writeHeader() {
  // (a model's fit ships only when its judge accepted it: the held-out notes improve)
  const rows = MODELS.map(m => { const f = fittedOf(m), ok = f && f.judge && f.judge.accepted;
    return { m, p: ok ? f.prof : LITERATURE[m], from: ok ? `fitted ${f.made.slice(0, 10)}: ${f.note}; held-out loss ${f.judge.before.held.total} to ${f.judge.after.held.total}` : f ? 'its fit REJECTED (docs/GUITAR.md 5): the literature\'s values' : 'NOT FITTED: the literature\'s values' }; });
  const out = `// GUITAR's instruments (Guitar.h Prof), written by node tools/guitar_fit.mjs --header from tools/guitar/fitted/*.json
// (each the fit of a model to its recordings, docs/GUITAR.md 4) and the literature's values (tools/guitar_fit.mjs
// LITERATURE, the model before the fit). Generated: never edit by hand. Included by Guitar.cpp only, inside its namespace.
// clang-format off
${rows.map(r => `// ${NAMES[r.m]}: ${r.from}`).join('\n')}
const Prof FITTED[] = {
${rows.map(r => profC(NAMES[r.m], r.p)).join(',\n')}
};
#ifdef GUITAR_FIT
// (the literature's, for the fit's "before": tools/guitar_probe.cpp --literature)
const Prof LITERATURE_PROF[] = {
${MODELS.map(m => profC(NAMES[m], LITERATURE[m])).join(',\n')}
};
#endif
`;
  writeFileSync(join(root, 'src/stellate88/GuitarTables.h'), out);
}

// ---- the measurements

const SETOF = { nylon: 'nylon', steel: 'steel', electric: 'electric', bass: 'bass', picked: 'picked', upright: 'upright' };
export function notesOf(model) {
  const f = join(CACHE, 'guitar-' + SETOF[model] + '.json');
  if (!existsSync(f)) throw new Error('no measurements: node tools/guitar_measure.mjs --set ' + SETOF[model]);
  const notes = JSON.parse(readFileSync(f, 'utf8')).notes.filter(n => n.parts.length >= 3 && n.fret >= 0);
  // held out: every fifth note of each string and dynamic in key order, from the second
  const groups = new Map();
  for (const n of notes) { const k = n.string + '/' + n.dyn; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(n); }
  for (const g of groups.values()) { g.sort((a, b) => a.key - b.key || (a.take ?? 0) - (b.take ?? 0)); g.forEach((n, i) => { n.held = i % 5 === 1; }); }
  return notes;
}
const med = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const hat = (f, i) => { const x = 6 * Math.log2(Math.max(f, 1) / 50); if (x <= 0) return i === 0 ? 1 : 0; if (x >= NG - 1) return i === NG - 1 ? 1 : 0; const j = Math.floor(x); return i === j ? 1 - (x - j) : i === j + 1 ? x - j : 0; };
const hAt = (h, f) => { const x = Math.max(0, Math.min(h.length - 1.001, KH * Math.log2(f / H0))), i = Math.floor(x); return h[i] + (h[i + 1] - h[i]) * (x - i); };
const gridAt = (g, f) => { let v = 0; for (let i = 0; i < NG; ++i) { const h = hat(f, i); if (h) v += h * g[i]; } return v; };
// the body's response is finer: KH points an octave from H0, 25 Hz (NH of them, to 12.8 kHz; pass one's began at 50 Hz,
// and an upright's lowest fundamentals, 33 to 49 Hz, took its first point)
export const H0 = 25, KH = 24, NH = 9 * KH + 1, HGRID = Array.from({ length: NH }, (_, i) => H0 * 2 ** (i / KH));
const hatK = (K, n) => (f, i) => { const x = K * Math.log2(Math.max(f, 1) / H0); if (x <= 0) return i === 0 ? 1 : 0; if (x >= n - 1) return i === n - 1 ? 1 : 0; const j = Math.floor(x); return i === j ? 1 - (x - j) : i === j + 1 ? x - j : 0; };

// a linear least squares with bounds: min |A x - b|^2 + lambda |D x|^2 over x >= lo (lo -Infinity where free), by
// projected Gauss-Seidel on the normal equations (A given as rows of [index, value] pairs)
function solve(nx, rows, rhs, { lo = null, hi = null, smooth = [], lambda = 0, iters = 3000, x0 = null } = {}) {
  const AtA = Array.from({ length: nx }, () => new Float64Array(nx)), Atb = new Float64Array(nx);
  rows.forEach((r, k) => { for (const [i, a] of r) { Atb[i] += a * rhs[k]; for (const [j, c] of r) AtA[i][j] += a * c; } });
  for (const d of smooth) for (const [i, a] of d) for (const [j, c] of d) AtA[i][j] += lambda * a * c; // (each d a row of the penalty)
  for (let i = 0; i < nx; ++i) AtA[i][i] += 1e-9;
  const x = x0 ? Float64Array.from(x0) : new Float64Array(nx);
  for (let it = 0; it < iters; ++it) {
    let moved = 0;
    for (let i = 0; i < nx; ++i) {
      let g = -Atb[i]; const Ai = AtA[i]; for (let j = 0; j < nx; ++j) g += Ai[j] * x[j];
      let v = x[i] - g / AtA[i][i];
      if (lo && v < lo[i]) v = lo[i];
      if (hi && v > hi[i]) v = hi[i];
      moved = Math.max(moved, Math.abs(v - x[i])); x[i] = v;
    }
    if (moved < 1e-10) break;
  }
  return x;
}
const second = (i0, n) => Array.from({ length: n - 2 }, (_, k) => [[i0 + k, 1], [i0 + k + 1, -2], [i0 + k + 2, 1]]);

// ---- the stages

/** A: B0 a string, the median of every fitted note's B over 2^(fret / 6). */
function stageB(notes, P) {
  for (let s = 0; s < P.strings; ++s) {
    const v = notes.filter(n => n.string === s && n.B > 0).map(n => n.B / 2 ** (n.fret / 6));
    if (v.length >= 3) P.B0[s] = +med(v).toExponential(3);
  }
}
/** B: the losses. Returns the fit's relative error (the median of |model / measured - 1|). */
function stageLoss(notes, P) {
  const S = P.strings, nx = 3 * S + NG, data = [];
  // (the rates read off each partial's envelope, not its two-decay fit's parts, which trade against each other: the
  // early rate, over its first half second, is the fast polarisation's; the late one, from 1 s, the slow one's)
  for (const n of notes) { const top = Math.max(...n.parts.map(p => p[7])); for (const p of n.parts) {
    const [k, f, L0, s1, s2, r, last, pk, rms] = p;
    if (rms > 3 || !(s1 > 0) || f > 9000 || last < 0.3 || pk < top - 40) continue;
    const lw = Math.min(1, (pk - top + 40) / 20), fr = 2 ** (n.fret / 12);
    // (the early rate is the two polarisations' together: phi_f sigma_v + phi_s sigma_h, their shares by R, stage D's)
    const te = Math.min(0.3, last), early = -twoAt(p, te) / (8.686 * te), rr = 10 ** (gridAt(P.R, f) / 20);
    data.push({ s: n.string, fr, f, v: Math.max(0.05, early), slow: false, lw, phs: rr / (1 + rr) });
    if (last >= 1.6) { const t1 = Math.min(3, last), late = -(twoAt(p, t1) - twoAt(p, 1)) / (8.686 * (t1 - 1)); data.push({ s: n.string, fr, f, v: Math.max(0.02, late), slow: true, lw }); }
  } }
  // (the bridge's share only where a body has modes to take it, under 3 kHz: above, the string's own c f^2 rises)
  const lo = new Array(nx).fill(0), hi = new Array(nx).fill(Infinity);
  for (let i = 0; i < NG; ++i) if (GRID[i] > 3000) hi[3 * S + i] = 0;
  let w = P.w.slice(), hG = P.hG, x = null, rw = data.map(d => d.lw);
  const build = (w, hG) => {
    const rows = [], rhs = [];
    data.forEach((d, k) => {
      const fk = d.f / 1000, wt = rw[k] / Math.max(d.v, 0.3), r = [[3 * d.s, wt], [3 * d.s + 1, fk * wt], [3 * d.s + 2, fk * fk * wt]];
      const gw = w[d.s] * d.fr * (d.slow ? hG : 1 - d.phs + d.phs * hG);
      for (let i = 0; i < NG; ++i) { const h = hat(d.f, i); if (h) r.push([3 * S + i, h * gw * wt]); }
      rows.push(r); rhs.push(d.v * wt);
    });
    return { rows, rhs };
  };
  const model = (k, xx, ww, hh) => { const d = data[k], fk = d.f / 1000; let m = xx[3 * d.s] + xx[3 * d.s + 1] * fk + xx[3 * d.s + 2] * fk * fk; const gw = ww[d.s] * d.fr * (d.slow ? hh : 1 - d.phs + d.phs * hh); for (let i = 0; i < NG; ++i) { const h = hat(d.f, i); if (h) m += h * gw * xx[3 * S + i]; } return m; };
  const err = (w, hG) => { const { rows, rhs } = build(w, hG); x = solve(nx, rows, rhs, { lo, hi, smooth: second(3 * S, NG), lambda: 3, x0: x }); let e = 0; rows.forEach((r, k) => { let m = 0; for (const [i, a] of r) m += a * x[i]; e += (m - rhs[k]) ** 2; }); return Math.sqrt(e / rows.length); };
  let e = err(w, hG);
  for (let round = 0; round < 3; ++round) {
    // (robust: a rate more than 30 % off weighs less, as Huber's)
    rw = data.map((d, k) => { const r = Math.abs(model(k, x, w, hG) / d.v - 1); return d.lw * (r > 0.3 ? 0.3 / r : 1); });
    e = err(w, hG);
    for (let s = 1; s < S; ++s) { // (w_0 is 1: the gauge)
      let best = w[s], be = e;
      // (a string's tension against the lowest's: guitars are strung about even, so within 0.6 to 1.6)
      for (const m of [0.7, 0.85, 0.93, 1.07, 1.2, 1.4]) { const t = w.slice(); t[s] = Math.max(0.6, Math.min(1.6, w[s] * m)); const ee = err(t, hG); if (ee < be) { be = ee; best = t[s]; } }
      w[s] = best; e = err(w, hG);
    }
    let bh = hG, be = e;
    for (const m of [0.5, 0.75, 1.3, 1.8]) { const ee = err(w, Math.min(1, hG * m)); if (ee < be) { be = ee; bh = Math.min(1, hG * m); } }
    hG = bh; e = err(w, hG);
  }
  const rel = med(data.map((d, k) => Math.abs(model(k, x, w, hG) / d.v - 1)));
  for (let s = 0; s < S; ++s) { P.la[s] = +x[3 * s].toPrecision(4); P.lb[s] = +(x[3 * s + 1] / 1000).toPrecision(4); P.lc[s] = +(x[3 * s + 2] / 1e6).toPrecision(4); }
  P.G = Array.from(x.slice(3 * S), v => +v.toPrecision(4)); P.w = w.map(v => +v.toPrecision(3)); P.hG = +hG.toPrecision(3);
  return { rel, n: data.length };
}
/** C: the pluck and the body. Returns the rms dB on the notes fitted, and on `held` (each its own level, the rest as fitted). */
// the release's corner at its lowest (pass one: 500 Hz, which held the basses' pp and ff corners apart from where their
// recordings put them: a bass's ff is 6 dB an octave brighter than its pp from the second partial up, docs/GUITAR.md 4)
const FC_MIN = 60;
export function stagePluck(notes, P, { pickup = false, K = KH, lambda = 0.5, held = [], fixH = null, fixXp = null, blend = null } = {}) {
  const n = 9 * K + 1, hk = hatK(K, n), grid = Array.from({ length: n }, (_, i) => H0 * 2 ** (i / K));
  const used = notes.filter(n => n.parts.length >= 4);
  const ptsOf = list => { const pts = []; list.forEach((nt, i) => { for (const p of nt.parts) { const [k, f, , , , , last, L0, rms] = p; if (rms > 4 || f > 11000) continue; pts.push({ i, n: nt, k, f, L0 }); } }); return pts; }; // (L0: the partial's peak in the first 80 ms, steadier than the decays' line back)
  const pts = ptsOf(used);
  const dynI = { pp: 0, mp: 0.5, mf: 1, ff: 2 };
  const fcOf = (nt, fc) => { const u = dynI[nt.dyn] ?? 1; const l = fc.map(Math.log); return Math.exp(u < 1 ? l[0] + (l[1] - l[0]) * u : l[1] + (l[2] - l[1]) * (u - 1)); };
  const yOf = (p, d, fc, xp) => {
    const L = P.scale * 2 ** (-p.n.fret / 12), sn = Math.abs(Math.sin(Math.PI * p.k * d / L));
    let y = p.L0 - 20 * Math.log10(Math.max(sn, 0.02) / p.k) + 10 * Math.log10(1 + (p.f / fcOf(p.n, fc)) ** 2);
    if (pickup) {
      // (blend: a second pickup at blend.x2 m, blend.mix of the first's level, in phase: the two combs summed)
      const c1 = Math.sin(Math.PI * p.k * xp / L), c2 = blend ? Math.sin(Math.PI * p.k * blend.x2 / L) : 0;
      y -= 20 * Math.log10(Math.max(Math.abs(blend ? (c1 + blend.mix * c2) / (1 + blend.mix) : c1), 0.02));
      // (the coil's resonance is the engine's own, after: H is the rest. A two-pole low-pass at pickHz, its Q)
      const u = p.f / P.pickHz; y += 10 * Math.log10((1 - u * u) ** 2 + (u / P.pickQ) ** 2);
    }
    return { y, wt: sn < 0.1 ? 0.3 : 1 };
  };
  let H = null, g = null;
  const err = (q, keep = false) => {
    const d = Math.exp(q[0]), fc = [Math.exp(q[1]), Math.exp(q[2]), Math.exp(q[3])], xp = pickup ? (fixXp ?? (fixH ? P.pickupM : Math.exp(q[4]))) : 0;
    if (d < 0.02 || d > 0.4 || fc.some(v => v < FC_MIN || v > 30000) || (pickup && (xp < 0.01 || xp > 0.25))) return 1e9;
    if (fixH) { // (H the instrument's, fitted from its other notes: only each note's level is solved, its weighted mean)
      const sw = new Float64Array(used.length), sy = new Float64Array(used.length), res = [];
      for (const p of pts) { const { y, wt } = yOf(p, d, fc, xp), r = y - hAt(fixH, p.f); sw[p.i] += wt; sy[p.i] += wt * r; res.push([p.i, r, wt]); }
      const gg = Array.from(sy, (v, i) => sw[i] ? v / sw[i] : 0);
      let e = 0, w = 0; for (const [i, r, wt] of res) { e += wt * (r - gg[i]) ** 2; w += wt; }
      if (keep) { g = gg; H = Array.from({ length: n }, (_, i) => hAt(fixH, H0 * 2 ** (i / K))); }
      return Math.sqrt(e / Math.max(w, 1));
    }
    const nU = used.length, nx = nU + n, rows = [], rhs = [];
    for (const p of pts) {
      const { y, wt } = yOf(p, d, fc, xp), r = [[p.i, wt]];
      for (let i = 0; i < n; ++i) { const h = hk(p.f, i); if (h) r.push([nU + i, h * wt]); }
      rows.push(r); rhs.push(y * wt);
    }
    // (the gauge: H's mean over 200 Hz to 2 kHz is 0)
    const gauge = []; for (let i = 0; i < n; ++i) if (grid[i] >= 200 && grid[i] <= 2000) gauge.push([nU + i, 10]);
    rows.push(gauge); rhs.push(0);
    const x = solve(nx, rows, rhs, { smooth: second(nU, n), lambda: lambda * (K / 6) ** 3, iters: keep ? 3000 : 600 });
    let e = 0; rows.forEach((r, k) => { let m = 0; for (const [i, a] of r) m += a * x[i]; e += (m - rhs[k]) ** 2; });
    if (keep) { g = Array.from(x.slice(0, nU)); H = Array.from(x.slice(nU)); }
    return Math.sqrt(e / rows.length);
  };
  P.fc0 = P.fc.slice(); // (the literature's, for a dynamic not recorded)
  const q0 = [Math.log(P.pluckM), ...P.fc.map(Math.log)]; if (pickup && !fixH && fixXp == null) q0.push(Math.log(P.pickupM));
  const best = simplex(err, q0, q0.map(() => 0.25), 80);
  const e = err(best.p, true);
  const d = Math.exp(best.p[0]), fc = best.p.slice(1, 4).map(Math.exp), xp = pickup ? (fixXp ?? (fixH ? P.pickupM : Math.exp(best.p[4]))) : 0;
  // the held-out notes: each its own level, H and the pluck as fitted
  let he = 0, hn = 0;
  for (const nt of held) {
    const ps = ptsOf([nt]).map(p => { const { y, wt } = yOf(p, d, fc, xp); let hv = 0; for (let i = 0; i < n; ++i) { const h = hk(p.f, i); if (h) hv += h * H[i]; } return { r: y - hv, wt }; });
    if (ps.length < 3) continue;
    const off = ps.reduce((a, p) => a + p.r * p.wt, 0) / ps.reduce((a, p) => a + p.wt, 0);
    for (const p of ps) { he += p.wt * (p.r - off) ** 2; hn += p.wt; }
  }
  // (a dynamic not recorded: its corner the literature's against the nearest one recorded)
  const has = ['pp', 'mf', 'ff'].map(dd => used.some(nt => (dd === 'pp' ? nt.dyn === 'pp' : dd === 'ff' ? nt.dyn === 'ff' : nt.dyn === 'mf' || nt.dyn === 'mp')));
  for (let i = 0; i < 3; ++i) if (!has[i]) { const j = [i - 1, i + 1, i - 2, i + 2].find(k => k >= 0 && k < 3 && has[k]); if (j != null) fc[i] = fc[j] * P.fc0[i] / P.fc0[j]; }
  P.pluckM = +d.toPrecision(4); P.fc = fc.map(v => +v.toPrecision(4));
  if (pickup) P.pickupM = +xp.toPrecision(4);
  // H beyond the measured frequencies: held at its last measured value
  const fs = pts.map(p => p.f), iLo = grid.findIndex(f => f >= Math.min(...fs)), iHi = grid.length - 1 - [...grid].reverse().findIndex(f => f <= Math.max(...fs));
  P.H = H.map((v, i) => +(i < iLo ? H[iLo] : i > iHi ? H[iHi] : v).toFixed(2));
  // the levels: each note's g as the dynamic's level and the string's gain
  used.forEach((nt, i) => { nt.g = g[i]; });
  const dyns = ['pp', 'mf', 'ff'];
  const levBy = dyns.map(dd => med(used.filter(nt => nt.dyn === dd).map(nt => nt.g)));
  if (levBy.every(Number.isFinite)) P.lev = levBy.map(v => +v.toFixed(2));
  else { const all = med(used.map(nt => nt.g)); P.lev = [all - 9, all, all + 6].map(v => +v.toFixed(2)); } // (one dynamic recorded: the spread is the nylon's)
  for (let s = 0; s < P.strings; ++s) {
    const v = used.filter(nt => nt.string === s).map(nt => nt.g - (P.lev[dyns.indexOf(nt.dyn)] ?? P.lev[1]));
    P.gain[s] = v.length ? +med(v).toFixed(2) : 0;
  }
  delete P.fc0;
  return { rms: e, held: hn ? Math.sqrt(he / hn) : NaN, d: P.pluckM, fc: P.fc };
}
/** D: the slow polarisation's level against the fast one's, by frequency: each partial's late line drawn back to the
 * pluck (its intercept x, against the two together) as R = x / (1 - x); medians in each grid point's sixth of an octave. */
function stagePol(notes, P) {
  const pts = [];
  for (const n of notes) { const top = Math.max(...n.parts.map(p => p[7])); for (const p of n.parts) {
    if (p[8] > 3 || p[6] < 1.6 || p[7] < top - 30) continue;
    const t1 = Math.min(3, p[6]), slope = (twoAt(p, t1) - twoAt(p, 1)) / (t1 - 1), I = twoAt(p, 1) - slope;
    const x = Math.min(0.8, 10 ** (Math.min(0, I) / 20));
    pts.push([p[1], 20 * Math.log10(x / (1 - x))]);
  } }
  const R = GRID.map(f => { const v = pts.filter(([pf]) => Math.abs(Math.log2(pf / f)) < 1 / 6).map(p => p[1]); return v.length >= 5 ? med(v) : NaN; });
  const known = R.map((v, i) => [i, v]).filter(([, v]) => Number.isFinite(v));
  if (!known.length) return { n: 0 };
  P.R = R.map((v, i) => { if (Number.isFinite(v)) return +v.toFixed(1); const near = known.reduce((a, b) => Math.abs(b[0] - i) < Math.abs(a[0] - i) ? b : a); return +near[1].toFixed(1); });
  P.R = P.R.map((v, i) => +((P.R[Math.max(0, i - 1)] + v + P.R[Math.min(NG - 1, i + 1)]) / 3).toFixed(1));
  return { n: pts.length };
}
/** E: the body's low modes: the peaks of the fine spectrum between the partials, averaged over the notes over 250 Hz. */
function stageBody(notes, P) {
  const F = []; for (let f = 60; f <= 700; f *= 2 ** (1 / 24)) F.push(f);
  const avg = F.map((f, i) => { const v = notes.filter(n => n.f1 > 1.3 * f || n.f1 > 250).map(n => n.fine && n.fine[i] != null ? n.fine[i] - n.peakDb : NaN); return med(v); });
  const peaks = [];
  for (let i = 2; i < F.length - 2; ++i) if (Number.isFinite(avg[i]) && avg[i] >= avg[i - 1] && avg[i] >= avg[i + 1] && avg[i] > avg[i - 2] && avg[i] > avg[i + 2]) {
    const lo = Math.min(avg[i - 2], avg[i + 2]);
    if (avg[i] - lo > 2) peaks.push({ hz: F[i], db: avg[i], prom: avg[i] - lo });
  }
  peaks.sort((a, b) => b.db - a.db);
  // the three loudest a third of an octave apart at least (the air, the top's first modes). (The recordings' knock has
  // more, broadband, the finger's and the nail's noise: modes loud enough to match it swamp the partials near them)
  const keep = [];
  for (const p of peaks) if (keep.length < 3 && keep.every(q => Math.abs(Math.log2(q.hz / p.hz)) > 1 / 3)) keep.push(p);
  keep.sort((a, b) => a.hz - b.hz);
  P.body = keep.map(p => [+p.hz.toFixed(1), p.hz < 150 ? 20 : 25, +(p.db + 4).toFixed(1)]); // (the levels set after, by rendering)
  return { avg: avg.map(v => Number.isFinite(v) ? +v.toFixed(1) : null), peaks: keep };
}

// ---- the judge: the probe renders, the measure reads

const PROBE = join(root, 'build/guitar_probe');
export function profText(P) {
  const b = P.body ?? [], pad = (a, n) => { const c = a.slice(0, n); while (c.length < n) c.push(0); return c; };
  return [P.strings, ...pad(P.open, 6), P.scale, P.frets, ...pad(P.B0, 6), ...pad(P.la, 6), ...pad(P.lb, 6), ...pad(P.lc, 6), ...pad(P.w, 6), ...pad(P.gain, 6),
    ...P.G, P.hG, ...P.H, ...P.R, P.polCents, P.pluckM, ...P.fc, ...P.lev, b.length, ...pad(b.map(x => x[0]), 6), ...pad(b.map(x => x[1]), 6), ...pad(b.map(x => x[2]), 6),
    P.pickupM, P.pickHz, P.pickQ, P.symp, P.relLoss, P.relMs, ...(P.burstDb ?? NOBURST), P.burstMs ?? 8, ...(P.burstDyn ?? [0, 0, 0]), P.riseK ?? 1].join('\n');
}
const VEL = { pp: 33, mp: 56, mf: 80, ff: 112 };
// the NECK (posZ, 0..127) that puts a note on its recorded string: the hand at its fret (Guitar.cpp placeOf)
const placeZ = (fret, frets) => (Math.max(0, fret) / frets * 127).toFixed(4);
/** Every note rendered with P (null: the literature's) and measured. Returns the measurements, in the notes' order. */
export async function renderAll(model, notes, P, { tmp = '/private/tmp/guitar-judge', sr = 44100 } = {}) {
  const { analyseNote, highpass } = await import('./guitar_measure.mjs');
  mkdirSync(tmp, { recursive: true });
  const mi = MODELS.indexOf(model);
  const args = ['render'];
  if (P) { writeFileSync(join(tmp, 'prof.txt'), profText(P)); args.push('--prof', String(mi), join(tmp, 'prof.txt')); } else args.push('--literature');
  const lines = notes.map((n, i) => { const dur = Math.min(Math.max(n.dur, 1.5), 8); return `${join(tmp, i + '.f32')} ${mi} ${n.key} ${VEL[n.dyn] ?? 80} ${dur} ${dur} 64 64 ${placeZ(n.fret, (P ?? LITERATURE[model]).frets)} 50 50 0 ${1 + i} ${sr}`; });
  // (the probe in eight processes at once)
  const { spawn } = await import('node:child_process');
  const parts = 8, each = Math.ceil(lines.length / parts);
  await Promise.all(Array.from({ length: parts }, (_, k) => new Promise((ok, no) => {
    const mine = lines.slice(k * each, (k + 1) * each); if (!mine.length) return ok();
    const c = spawn(PROBE, args, { stdio: ['pipe', 'ignore', 'inherit'] });
    c.on('exit', code => code === 0 ? ok() : no(new Error('guitar_probe failed: ' + code)));
    c.stdin.end(mine.join('\n') + '\n');
  })));
  return notes.map((n, i) => {
    const b = readFileSync(join(tmp, i + '.f32')), y = new Float64Array(b.length / 4);
    for (let j = 0; j < y.length; ++j) y[j] = b.readFloatLE(4 * j);
    // (a little noise floor, as a recording has, 90 dB under its peak: the measure's floors need one)
    let pk = 0; for (const v of y) pk = Math.max(pk, Math.abs(v));
    let seed = 12345; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff - 0.5; };
    const pre = Math.round(0.05 * sr), x = new Float64Array(y.length + pre);
    for (let j = 0; j < x.length; ++j) x[j] = (j >= pre ? y[j - pre] : 0) + pk * 3e-5 * rnd();
    highpass(x, sr, 30);
    return analyseNote(x, sr, 0.05, x.length / sr, n.key);
  });
}
// a two-stage partial's level at t against its level at 0 (dB)
const twoAt = (p, t) => { const [, , L0, s1, s2, r] = p; const l1 = L0 - 10 * Math.log10(1 + 10 ** (r / 10)), l2 = l1 + r; return 10 * Math.log10(10 ** (l1 / 10) * Math.exp(-2 * s1 * t) + 10 ** (l2 / 10) * Math.exp(-2 * s2 * t)) - L0; };
/** One note's loss, the model's measure m against the recording's r (offset: the model's level less the recordings', dB). */
export function noteLoss(r, m, offset) {
  if (!m) return { total: 60, E: 20, D: 20, P: 20, K: 20, A: 20, V: 20, miss: true };
  const mp = new Map(m.parts.map(p => [p[0], p])), both = r.parts.filter(p => p[0] <= 24 && mp.has(p[0]));
  if (both.length < 2) return { total: 40, E: 15, D: 15, P: 10, K: 10, A: 10, V: 10, miss: true };
  // (each partial weighed by its level in the recording: full within 20 dB of the loudest, none 40 dB under it, as
  // they are heard and as they are measured: a partial in a comb's notch is noise)
  const top = Math.max(...r.parts.map(p => p[7])), wOf = p => Math.max(0, Math.min(1, (p[7] - top + 40) / 20));
  const dL = both.map(p => mp.get(p[0])[7] - p[7]), o = med(dL);
  let E = 0, we = 0; both.forEach((p, i) => { const w = wOf(p); E += w * Math.abs(dL[i] - o); we += w; }); E = we ? E / we : 0;
  let D = 0, nd = 0;
  for (const p of both) { const w = wOf(p); for (const t of [0.25, 1, 3]) if (t <= p[6]) { const d = Math.abs(twoAt(mp.get(p[0]), t) - twoAt(p, t)); if (Number.isFinite(d)) { D += w * d; nd += w; } } } // (a fit gone wrong reads NaN: left out)
  D = nd ? D / nd : 0;
  const cents = (p, f1) => 1200 * Math.log2(p[1] / (p[0] * f1));
  const pc = both.filter(p => p[0] <= 16).map(p => Math.abs(cents(mp.get(p[0]), m.f1) - cents(p, r.f1)));
  const Pc = pc.length ? pc.reduce((a, b) => a + b, 0) / pc.length : 0;
  // (the knock read down to the recording's floor only: under it the recording says nothing)
  const fl = r.floorDb - r.peakDb + 3;
  let K = 0, nk = 0; r.knock.forEach((v, i) => { const w = m.knock[i]; if (v != null && w != null) { K += Math.abs(Math.max(w - m.peakDb, fl) - Math.max(v - r.peakDb, fl)); ++nk; } }); K = nk ? K / nk : 0;
  // the attack (pass two): what is not the partials in the first 40 ms (guitar_measure.mjs burstOf), octave bands
  // against the note's peak, read down to 90 dB under it
  let A = 0, na = 0;
  for (let w = 0; w < 2; ++w) (r.burst?.[w] ?? []).forEach((v, b) => { const u = m.burst?.[w]?.[b]; if (v != null && u != null) { A += Math.abs(Math.max(u - m.peakDb, -90) - Math.max(v - r.peakDb, -90)); ++na; } });
  A = na ? A / na : 0;
  const V = Math.abs(m.rms05Db - offset - r.rms05Db);
  return { total: E + D + 0.5 * Pc + 0.3 * K + 0.3 * A + 0.5 * V, E, D, P: Pc, K, A, V };
}
export function scoreAll(notes, meas, levelKnown = true) {
  const offs = notes.map((n, i) => meas[i] ? meas[i].rms05Db - n.rms05Db : NaN), offset = med(offs.filter((v, i) => !notes[i].held));
  const per = notes.map((n, i) => { const l = noteLoss(n, meas[i], offset); if (!levelKnown) { l.total -= 0.5 * l.V; l.V = 0; } return l; });
  const group = held => { const ls = per.filter((l, i) => notes[i].held === held); const avg = k => ls.reduce((s, l) => s + l[k], 0) / Math.max(1, ls.length); return { n: ls.length, total: avg('total'), E: avg('E'), D: avg('D'), P: avg('P'), K: avg('K'), A: avg('A'), V: avg('V'), miss: ls.filter(l => l.miss).length }; };
  return { fit: group(false), held: group(true), offset, per };
}

/**
 * L (pass two): the level in the engine by loudness, not by the partials' offset. Pass one put every model's mf at
 * -22 dB; but that is the level of the pluck's partials before the response H and each string's gain, so NYLON (its H
 * low under 200 Hz and over 2 kHz, its D string 9.5 dB down) sounded 10 dB quieter than STEEL at the same number, and
 * its preset's trim made it up (+15 dB), which took a strum of six into the limiter. Here the levels move together so
 * the median of the fitted mf notes' rms over their first half second is LOUD dB: every model as loud as the others,
 * the trims small.
 */
export const LOUD = -26;
/**
 * V (pass two): each dynamic's level and each string's gain set by rendering: the level the judge reads (a note's rms
 * over its first half second), the render's against the recording's, after the set's median; the dynamics' medians, then
 * the strings'. (C sets them from the partials' peaks, which a note's loudness follows only roughly: pass one's level
 * loss rose after the fit.) Three rounds.
 */
async function stageLevels(model, notes, P, rounds = 3, { hToo = false } = {}) {
  const di = { pp: 0, mp: 0.5, mf: 1, ff: 2 }, out = [];
  for (let round = 0; round < rounds; ++round) {
    const meas = await renderAll(model, notes, P);
    const d = notes.map((n, i) => meas[i] ? n.rms05Db - meas[i].rms05Db : NaN), o = med(d.filter(Number.isFinite));
    const byDyn = [0, 1, 2].map(k => med(notes.map((n, i) => (di[n.dyn] === k ? d[i] - o : NaN)).filter(Number.isFinite)));
    byDyn.forEach((v, k) => { if (Number.isFinite(v)) P.lev[k] = +(P.lev[k] + v).toFixed(2); });
    const res = notes.map((n, i) => d[i] - o - (byDyn[Math.round(di[n.dyn] ?? 1)] ?? 0));
    for (let s = 0; s < P.strings; ++s) { const v = med(notes.map((n, i) => n.string === s ? res[i] : NaN).filter(Number.isFinite)); if (Number.isFinite(v)) P.gain[s] = +(P.gain[s] + v).toFixed(2); }
    // hToo: what is left, note by note, put into H at the note's fundamental (a note's loudness is mostly its
    // fundamental's): a weighted mean over the notes within a third of an octave (a Gaussian, sixth of an octave),
    // 0.7 of it. A body resonance the partials' peaks overstate (they are the first 80 ms; a resonance rings on) comes
    // down where the notes on it are too loud
    if (hToo) {
      const pts = notes.map((n, i) => [n.f1 ?? (440 * 2 ** ((n.key - 69) / 12)), res[i]]).filter(([, v]) => Number.isFinite(v));
      P.H = P.H.map((h, i) => {
        const f = HGRID[i]; let sw = 0, sv = 0;
        for (const [g, v] of pts) { const o = Math.log2(g / f); if (Math.abs(o) > 1 / 3) continue; const w = Math.exp(-0.5 * (o * 6) ** 2); sw += w; sv += w * v; }
        return sw > 2 ? +(h + 0.7 * sv / sw * Math.min(1, sw / 4)).toFixed(2) : h;
      });
    }
    const spread = med(res.filter(Number.isFinite).map(Math.abs));
    out.push({ byDyn: byDyn.map(v => +(+v).toFixed(2)), spread: +spread.toFixed(2) });
    console.log(`   round ${round}: dynamics ${byDyn.map(v => (+v).toFixed(2)).join(' ')}, the notes' median miss ${spread.toFixed(2)} dB`);
  }
  return out;
}
async function stageLoud(model, notes, P) {
  const mf = notes.filter(n => n.dyn === 'mf' || n.dyn === 'mp'), use = (mf.length >= 5 ? mf : notes).filter((n, i) => i % 2 === 0);
  const meas = await renderAll(model, use, P);
  const got = med(meas.filter(Boolean).map(m => m.rms05Db)), moved = +(LOUD - got).toFixed(2);
  P.lev = P.lev.map(v => +(v + moved).toFixed(2));
  return { moved, got: +got.toFixed(2) };
}

/**
 * F (pass two): the pluck's noise, by rendering. Each round renders a third of the fitted notes and moves each octave
 * band's level by the median, over the notes, of the recording's attack residual less the render's (the first 15 ms,
 * each against its note's peak); each dynamic's level by its own notes' median over the bands; and the burst's length
 * by how much faster or slower the residual falls from the first 15 ms to the next 25 than the render's does.
 */
async function stageBurst(model, notes, P, rounds = 12) {
  P.burstDb = P.burstDb && P.burstDb[0] > -150 ? P.burstDb.slice() : Array(7).fill(-50); P.burstMs = P.burstMs ?? 8; P.burstDyn = P.burstDyn ?? [0, 0, 0];
  const some = notes.filter((n, i) => i % 3 === 0 && n.burst), dynI = { pp: 0, mp: 1, mf: 1, ff: 2 };
  // a band's attack, against the note's peak: under 3 kHz the knock's measure (the first 150 ms between the partials,
  // its third octaves in the band, power mean, read down to the recording's floor), over it the first 15 ms whole
  // (burstOf: where the partials are weak, the noise); w 1 the next 25 ms whole, for the burst's length
  const rel = (n, w, b, fl = -90) => {
    if (w === 0 && b < 5 && n.knock) { const lo = 125 * 2 ** b / Math.SQRT2, hi = lo * 2; let e = 0, c = 0;
      n.knock.forEach((v, i) => { const f = n.knockHz[i]; if (v != null && f >= lo && f < hi) { e += 10 ** (Math.max(v - n.peakDb, fl) / 10); ++c; } });
      return c ? 10 * Math.log10(e / c) : null; }
    return n.burst?.[w]?.[b] == null ? null : Math.max(n.burst[w][b] - n.peakDb, -90); };
  let last = null;
  // the release's rise first, the burst off: the longest that leaves the render's attack no louder than the
  // recording's in any band (the burst can add what is missing, never take away what is too much)
  { const keep = P.burstDb; P.burstDb = Array(7).fill(-200); let best = null;
    for (const k of [1, 2, 4, 8, 16, 32].filter(k => k / (2 * Math.PI * P.fc[1]) <= 0.003)) { // (a finger lets go in a few ms at most: Pavlidou 1997)
      P.riseK = k; const meas = await renderAll(model, some, P);
      let over = 0, c = 0; some.forEach((n, i) => { const m = meas[i]; if (!m || !m.burst) return; for (let b = 5; b < 7; ++b) { const v = rel(n, 0, b), u = rel(m, 0, b); if (v != null && u != null) { over += Math.max(0, u - v); ++c; } } });
      over = c ? over / c : 0; console.log(`   rise ${k}: the render's attack over the recording's by ${over.toFixed(2)} dB`);
      if (!best || over < best.over - 0.25) best = { k, over };
    }
    P.riseK = best.k; P.burstDb = keep; }
  for (let round = 0; round < rounds; ++round) {
    const meas = await renderAll(model, some, P);
    const dB = Array.from({ length: 7 }, () => []), dD = [[], [], []], fall = [];
    some.forEach((n, i) => { const m = meas[i]; if (!m || !m.burst) return;
      const ds = [];
      const fl = n.floorDb - n.peakDb + 3;
      for (let b = 0; b < 7; ++b) { const v = rel(n, 0, b, fl), u = rel(m, 0, b, fl); if (v == null || u == null) continue; dB[b].push(v - u); ds.push(v - u);
        if (b >= 5) { const v0 = rel(n, 0, b, fl), u0 = rel(m, 0, b, fl), v1 = rel(n, 1, b), u1 = rel(m, 1, b); if (v1 != null && u1 != null && v0 > -85) fall.push((v1 - v0) - (u1 - u0)); } }
      if (ds.length) dD[dynI[n.dyn] ?? 1].push(med(ds)); });
    const md = dB.map(a => a.length ? med(a) : 0), mdyn = dD.map(a => a.length >= 2 ? med(a) : null), mf = fall.length ? med(fall) : 0;
    last = { md: md.map(v => +v.toFixed(1)), mdyn, fall: +mf.toFixed(1) };
    // (the shape from the bands, less what the dynamics take; the dynamics against mf's)
    const ref = mdyn[1] ?? 0;
    // (at most 20 dB under the note in a band, and 30 ms: louder or longer, the noise is what the partials are measured
    // through, and it stands in for the body's ring and the room, which it is not: the upright's fit, uncapped, rose to
    // 0 dB and 60 ms and its held-out notes got worse)
    for (let b = 0; b < 7; ++b) P.burstDb[b] = +Math.max(-120, Math.min(-20, P.burstDb[b] + Math.max(-10, Math.min(10, md[b])))).toFixed(1);
    for (let d = 0; d < 3; ++d) if (d !== 1 && mdyn[d] != null) P.burstDyn[d] = +Math.max(-20, Math.min(20, P.burstDyn[d] + 0.8 * (mdyn[d] - ref))).toFixed(1);
    // (a residual falling 6 dB further over the next 25 ms than the render's: the burst a third shorter)
    P.burstMs = +Math.max(1, Math.min(30, P.burstMs * 2 ** (mf / 9))).toFixed(2);
    console.log(`   round ${round}: bands ${last.md.join(' ')}  dynamics ${mdyn.map(v => v == null ? '-' : v.toFixed(1)).join(' ')}  fall ${last.fall}  -> ${P.burstDb.join(' ')} / ${P.burstMs} ms / ${P.burstDyn.join(' ')}`);
  }
  return last;
}

async function main(argv) {
  const arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
  const has = k => argv.includes('--' + k);
  if (has('header')) { writeHeader(); console.log('src/stellate88/GuitarTables.h written'); return; }
  if (has('targets')) {
    // the measurements the fit is judged on, as numbers (no audio, no file names): tools/guitar/targets/<model>.json
    for (const m of MODELS) {
      let notes; try { notes = notesOf(m); } catch { continue; }
      const r1 = v => Math.round(v * 10) / 10, r3 = v => +v.toPrecision(3);
      const out = { model: NAMES[m], made: new Date().toISOString().slice(0, 10),
        note: 'each note: key, string, fret, dynamic, held out (1) or fitted (0), f1 cents, B, peak dB, rms over 0.5 s dB, duration s; partials to the 16th [n, Hz, level at the pluck dB, fast and slow decay 1/s, slow against fast dB, valid to s, peak dB]; knock dB by third octave from 50 Hz',
        notes: notes.map(n => [n.key, n.string, n.fret, n.dyn, n.held ? 1 : 0, r1(n.cents), r3(n.B), n.peakDb, n.rms05Db, r1(n.dur),
          n.parts.filter(p => p[0] <= 16).map(p => [p[0], r1(p[1]), r1(p[2]), r3(p[3]), r3(p[4]), r1(p[5]), r1(p[6]), r1(p[7])]), n.knock.map(v => v == null ? null : r1(v))]) };
      const f = join(root, 'tools/guitar/targets', m + '.json'); mkdirSync(dirname(f), { recursive: true });
      writeFileSync(f, JSON.stringify(out).replace(/\],\[(\d+),(\d),/g, '],\n[$1,$2,'));
      console.log(f + ': ' + notes.length + ' notes');
    }
    return;
  }
  const model = arg('model', 'nylon');
  if (!MODELS.includes(model)) throw new Error('--model is one of ' + MODELS.join(', '));
  const notes = notesOf(model), fitted = notes.filter(n => !n.held);
  const levelKnown = !['electric', 'steel', 'picked'].includes(model); // (normalised, or one dynamic: no level to fit)
  const file = join(root, 'tools/guitar/fitted', model + '.json');
  console.log(`${NAMES[model]}: ${notes.length} notes, ${fitted.length} fitted, ${notes.length - fitted.length} held out`);
  if (arg('stage')) {
    // one stage over the model's current fit (pass two): --stage burst
    const F = fittedOf(model); if (!F) throw new Error('nothing fitted: --fit first');
    const P = JSON.parse(JSON.stringify(F.prof)), log = F.stages ?? {};
    if (arg('stage') === 'burst') { log.burst = await stageBurst(model, fitted, P); console.log(`F. burst ${P.burstDb.join(' ')} dB, ${P.burstMs} ms, dynamics ${P.burstDyn.join(' ')}`); }
    else if (arg('stage') === 'dyn') {
      log.pluck = stagePluck(fitted, P, { pickup: P.pickupM > 0, held: notes.filter(n => n.held) });
      console.log(`C. pluck ${P.pluckM} m, corners ${P.fc.join(' ')} Hz${P.pickupM > 0 ? ', pickup ' + P.pickupM + ' m' : ''}; rms ${log.pluck.rms.toFixed(2)} dB (held out ${log.pluck.held.toFixed(2)}); levels ${P.lev.join(' ')}, gains ${P.gain.join(' ')}`);
      if (levelKnown) { log.levels = await stageLevels(model, fitted, P); console.log(`V. levels ${P.lev.join(' ')}, gains ${P.gain.join(' ')}`); }
      log.loud = await stageLoud(model, fitted, P); console.log(`L. levels ${P.lev.join(' ')}`);
    }
    else if (arg('stage') === 'pluck') {
      log.pluck = stagePluck(fitted, P, { pickup: P.pickupM > 0, held: notes.filter(n => n.held) });
      console.log(`C. pluck ${P.pluckM} m, corners ${P.fc.join(' ')} Hz; rms ${log.pluck.rms.toFixed(2)} dB (held out ${log.pluck.held.toFixed(2)})`);
      console.log('   H: ' + P.H.map((v, i) => i % KH === 0 ? `${HGRID[i].toFixed(0)}:${(+v).toFixed(1)}` : null).filter(Boolean).join(' '));
      log.loud = await stageLoud(model, fitted, P); console.log(`L. levels ${P.lev.join(' ')}`);
    }
    else if (arg('stage') === 'levels') {
      if (levelKnown) { log.levels = await stageLevels(model, fitted, P, has('h') ? 4 : 3, { hToo: has('h') }); console.log(`V. levels ${P.lev.join(' ')}, gains ${P.gain.join(' ')}`); }
      log.loud = await stageLoud(model, fitted, P); console.log(`L. levels ${P.lev.join(' ')}`);
    }
    else if (arg('stage') === 'loud') { log.loud = await stageLoud(model, fitted, P); console.log(`L. levels ${P.lev.join(' ')} (moved ${log.loud.moved} dB: an mf note's rms over its first half second, the median, at ${LOUD} dB)`); }
    else throw new Error('--stage is one of: burst, pluck, dyn, levels, loud');
    // (a stage's result is judged again before it ships, --judge; but loud moves only the level, which a set recorded
    // normalised cannot judge: it keeps the judgement it had. Pass two shipped STEEL and PICKED as the literature for
    // two commits when it did not)
    const keep = arg('stage') === 'loud' && F.judge ? { judge: F.judge } : {};
    writeFileSync(file, JSON.stringify({ made: new Date().toISOString(), note: F.note, prof: P, stages: log, ...keep, ...(F.tied ? { tied: F.tied } : {}) }, null, 1));
    console.log('saved ' + file);
  }
  if (has('fit')) {
    const P = JSON.parse(JSON.stringify(LITERATURE[model])), log = {};
    // --from-bass: PICKED as the fingered BASS played with a pick, its strings, losses, polarisations, pickup and H the
    // BASS's fit and only the pluck and levels its own. Judged 2026-12-16: REJECTED (held out 17.11 to 20.72: the picked
    // recordings are another bass, docs/GUITAR.md 4), so PICKED is fitted on its own notes, every stage
    const base = model === 'picked' && has('from-bass') ? fittedOf('bass') : null;
    if (model === 'picked' && has('from-bass') && !(base && base.judge && base.judge.accepted)) throw new Error('PICKED wants an accepted BASS fit first');
    if (base) {
      for (const k of ['B0', 'la', 'lb', 'lc', 'w', 'G', 'hG', 'R', 'H', 'polCents', 'pickupM', 'pickHz', 'pickQ', 'symp', 'relLoss', 'relMs']) P[k] = JSON.parse(JSON.stringify(base.prof[k]));
      log.pluck = stagePluck(fitted, P, { pickup: true, held: notes.filter(n => n.held), fixH: base.prof.H }); // (the pickup where the BASS's fit put it)
      console.log(`C. (from BASS: strings, losses, pickup, H) pluck ${P.pluckM} m, corners ${P.fc.join(' ')} Hz; rms ${log.pluck.rms.toFixed(2)} dB (held out ${log.pluck.held.toFixed(2)}); levels ${P.lev.join(' ')}`);
    }
    if (!base) {
    stageB(fitted, P); log.B0 = P.B0;
    console.log('A. B0 by string: ' + P.B0.join(' '));
    log.pol = stagePol(fitted, P);
    console.log('D. R: ' + P.R.map((v, i) => i % 6 === 0 ? `${GRID[i].toFixed(0)}:${v}` : null).filter(Boolean).join(' '));
    log.loss = stageLoss(fitted, P);
    console.log(`B. losses: median error ${(log.loss.rel * 100).toFixed(1)} % over ${log.loss.n} rates; w ${P.w.join(' ')}, hG ${P.hG}`);
    for (let s = 0; s < P.strings; ++s) console.log(`   string ${s}: a ${P.la[s]} b ${P.lb[s]} c ${P.lc[s]}`);
    console.log('   G: ' + P.G.map((v, i) => i % 3 === 0 ? `${GRID[i].toFixed(0)}:${(+v).toFixed(2)}` : null).filter(Boolean).join(' '));
    if (has('cv')) for (const K of [3, 6, 12, 24, 48]) for (const lam of [0.5, 2, 8]) { const Q = JSON.parse(JSON.stringify(P)); const r = stagePluck(fitted, Q, { pickup: P.pickupM > 0, K, lambda: lam, held: notes.filter(n => n.held) }); console.log(`   (H at ${K} an octave, smoothing ${lam}: fitted ${r.rms.toFixed(2)} dB, held out ${r.held.toFixed(2)} dB)`); }
    log.pluck = stagePluck(fitted, P, { pickup: P.pickupM > 0, held: notes.filter(n => n.held) });
    console.log(`C. pluck ${P.pluckM} m, corners ${P.fc.join(' ')} Hz${P.pickupM > 0 ? ', pickup ' + P.pickupM + ' m' : ''}; rms ${log.pluck.rms.toFixed(2)} dB (held out ${log.pluck.held.toFixed(2)}); levels ${P.lev.join(' ')}, gains ${P.gain.join(' ')}`);
    console.log('   H: ' + P.H.map((v, i) => i % KH === 0 ? `${HGRID[i].toFixed(0)}:${(+v).toFixed(1)}` : null).filter(Boolean).join(' '));
    }
    if (P.pickupM <= 0) { log.body = stageBody(fitted, P); console.log('E. body modes: ' + (P.body ?? []).map(b => b.join('/')).join(' ')); }
    // the after-stage: the body's levels set by rendering (the knock's bands at each mode against the recordings')
    if (P.pickupM <= 0 && existsSync(PROBE)) {
      const some = fitted.filter((n, i) => i % 3 === 0);
      for (let round = 0; round < 4; ++round) {
        const meas = await renderAll(model, some, P);
        for (const b of P.body) {
          const bi = meas[0].knockHz.reduce((a, f, i) => Math.abs(Math.log(f / b[0])) < Math.abs(Math.log(meas[0].knockHz[a] / b[0])) ? i : a, 0);
          const d = med(some.map((n, i) => meas[i] && meas[i].knock[bi] != null && n.knock[bi] != null ? (n.knock[bi] - n.peakDb) - (meas[i].knock[bi] - meas[i].peakDb) : NaN));
          if (Number.isFinite(d)) b[2] = +Math.min(-6, b[2] + Math.max(-20, Math.min(20, 0.8 * d))).toFixed(1); // (-6 dB at most: louder, the mode swamps the partials near it)
        }
      }
      console.log('   body after rendering: ' + P.body.map(b => b.join('/')).join(' '));
    }
    // (pass two) the pluck's noise, then the level in the engine by loudness (stageLoud: the judge's level term is
    // taken after the set's median offset, so it does not see this)
    if (existsSync(PROBE)) {
      log.burst = await stageBurst(model, fitted, P); console.log(`F. burst ${P.burstDb.join(' ')} dB, ${P.burstMs} ms, dynamics ${P.burstDyn.join(' ')}, rise ${P.riseK}`);
      log.loud = await stageLoud(model, fitted, P); console.log(`L. levels ${P.lev.join(' ')}`);
    }
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify({ made: new Date().toISOString(), note: `${fitted.length} notes fitted, ${notes.length - fitted.length} held out`, prof: P, stages: log }, null, 1));
    console.log('saved ' + file);
  }
  if (has('judge')) {
    const F = fittedOf(model);
    if (!F) throw new Error('nothing fitted: --fit first');
    const t = Date.now();
    // --base DIR: the before is that fit (DIR/<model>.json: pass one's, say), not the literature
    const base = arg('base') ? JSON.parse(readFileSync(join(arg('base'), model + '.json'), 'utf8')).prof : null;
    const before = scoreAll(notes, await renderAll(model, notes, base), levelKnown), after = scoreAll(notes, await renderAll(model, notes, F.prof), levelKnown);
    const row = (k, g) => `${k.padEnd(6)} n ${String(g.n).padStart(3)}  total ${g.total.toFixed(2).padStart(6)}  spectrum ${g.E.toFixed(2)} dB  decay ${g.D.toFixed(2)} dB  partials ${g.P.toFixed(2)} c  knock ${g.K.toFixed(2)} dB  attack ${g.A.toFixed(2)} dB  level ${g.V.toFixed(2)} dB  missed ${g.miss}`;
    console.log(base ? 'before (' + arg('base') + '):' : 'before (the literature):'); console.log('  ' + row('fit', before.fit)); console.log('  ' + row('held', before.held));
    console.log('after (fitted):'); console.log('  ' + row('fit', after.fit)); console.log('  ' + row('held', after.held));
    const ok = [after.fit.total, after.held.total, before.fit.total, before.held.total].every(Number.isFinite) && after.fit.total < before.fit.total && after.held.total < before.held.total;
    console.log(ok ? 'ACCEPTED: fitted and held-out notes both improve' : 'REJECTED: ' + (after.held.total >= before.held.total ? 'the held-out notes do not improve' : 'the fitted notes do not improve'));
    console.log(`(${((Date.now() - t) / 1000).toFixed(0)} s)`);
    const strip = g => Object.fromEntries(Object.entries(g).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(3) : v]));
    F.judge = { when: new Date().toISOString(), accepted: ok, against: arg('base') ? 'base ' + basename(arg('base')) : 'literature', before: { fit: strip(before.fit), held: strip(before.held) }, after: { fit: strip(after.fit), held: strip(after.held) } };
    writeFileSync(file, JSON.stringify(F, null, 1));
    if (arg('report')) {
      mkdirSync(arg('report'), { recursive: true });
      writeFileSync(join(arg('report'), model + '-judge.json'), JSON.stringify({ before: before.per, after: after.per, notes: notes.map(n => ({ key: n.key, string: n.string, fret: n.fret, dyn: n.dyn, held: n.held })) }));
    }
  }
  if (has('write')) {
    const F = fittedOf(model);
    if (!F || !F.judge || !F.judge.accepted) { console.log('not written: ' + (!F ? 'nothing fitted' : !F.judge ? 'not judged' : 'rejected')); return; }
    writeHeader(); console.log('src/stellate88/GuitarTables.h written');
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2)).catch(e => { console.error(e); process.exit(1); });
