// THE UNISONS (docs/PIANO.md 9.15): how irregular a grand's beating is, read the same way from a recording and from the
// model. Each partial of each key is read by tools/piano_string.mjs (readNote: the prompt sound, the aftersound, the
// strongest slow wave in the aftersound: its rate, depth and phase), and the aftersound's wobble in two windows (early
// 1.5-5 s, late 6-15 s: the residual of the level less its quadratic trend, rms dB). Then the scatter:
//   partial  each key's beat rates against a straight line in log n (the model's POL_HZ x n^POL_Q): the residual's
//            median absolute value x 1.48 in ln (as an rms, robust to a misread partial) (0 when every partial follows one law), and the spread of the phases (1 - the mean resultant
//            length: 0 when every partial starts its beat at the same point)
//   key      partial 1's rate (the mean in ln of partials 1-3) against its own trend over the keys (a running median
//            in ln over the 5 nearest keys): the residual's rms in ln, from key to key
//   depth    the share of partials whose beat is under 1 dB deep (near dead in tune), and the depths' spread in ln
//   late     the late wobble over the early one, the median over partials 1-4 where both are under 4.5 dB (over it
//            the reading is the noise's) (under 1: the beat fades as the note
//            does, the strings losing at different rates)
//
//   node tools/piano_beats.mjs --set NAME --dir DIR [--dyn mf] [--parts 6] [--json OUT]   a recorded grand's takes
//   node tools/piano_beats.mjs --model [--profile 0|1|2] [--vel 80] [--keys ...] [--json OUT] [NAME=VALUE ...]
//        the model through build/piano_fit note (PIANO_PROFILE in its environment chooses the profile)
//   node tools/piano_beats.mjs --summary A.json B.json ...                                   the scatter, side by side
//   node tools/piano_beats.mjs --fit-depth ref|second|third --dir DIR [--rounds 3] [--write]  POL_DEPTH, the grand's own
//        beat depth: the model's depth median at mf (keys 24 to 96) moved to the set's own, a ratio a round
// DIR: a grand's takes as Piano.<pp|mf|ff>.<note>.aiff (the reference's folder, or a set tools/piano_profile.mjs prepared),
// outside the repository.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readNote, envelope } from './piano_string.mjs';
import { refRead } from './piano_measure.mjs';

const DB = 20 / Math.LN10;
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const keyOf = name => { const m = /^([A-G])(b|#)?(-?\d)$/.exec(name); return m ? 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === 'b' ? -1 : m[2] === '#' ? 1 : 0) : null; };

// the aftersound's wobble in a window: the level less its quadratic trend, rms dB
export function wobble(x, rate, onset, f, a, b) {
  const env = envelope(x, rate, onset, f, a, b, f > 600 ? 100 : 25);
  if (!env || env.t.length < 20) return null;
  const t = Array.from(env.t), y = t.map((_, i) => DB * Math.log(Math.hypot(env.re[i], env.im[i]) + 1e-30));
  const n = t.length, M = new Float64Array(9), v = new Float64Array(3);
  for (let i = 0; i < n; ++i) { const u = t[i] - t[0], q = [1, u, u * u]; for (let r = 0; r < 3; ++r) { v[r] += q[r] * y[i]; for (let c = 0; c < 3; ++c) M[r * 3 + c] += q[r] * q[c]; } }
  // (3x3 by Cramer)
  const det = m => m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
  const D = det(M), c = [0, 1, 2].map(k => { const m = Float64Array.from(M); for (let r = 0; r < 3; ++r) m[r * 3 + k] = v[r]; return det(m) / D; });
  let e = 0;
  for (let i = 0; i < n; ++i) { const u = t[i] - t[0]; e += (y[i] - c[0] - c[1] * u - c[2] * u * u) ** 2; }
  // (a wobble under the noise is not a beat: the level must stand 20 dB over the take's end)
  return +Math.sqrt(e / n).toFixed(2);
}

export function readKey(x, rate, key, parts, t1) {
  const rows = readNote(x, rate, key, { parts, t1 });
  // (the onset as readNote found it: read again, cheaply)
  let onset = 0, pk = 0;
  for (let i = 0; i < Math.min(x.length, rate); ++i) if (Math.abs(x[i]) > pk) { pk = Math.abs(x[i]); onset = i; }
  for (const r of rows) {
    r.early = wobble(x, rate, onset, r.hz, 1.5, Math.min(5, t1));
    r.late = t1 > 9 ? wobble(x, rate, onset, r.hz, 6, Math.min(15, t1)) : null;
  }
  return rows;
}

const ln = Math.log, med = a => { const s = a.filter(Number.isFinite).sort((p, q) => p - q); return s.length ? s[s.length >> 1] : NaN; };
const rms = a => { const s = a.filter(Number.isFinite); return s.length ? Math.sqrt(s.reduce((p, v) => p + v * v, 0) / s.length) : NaN; };
// the scatter of a grand's readings: { key: rows }
export function scatter(all, { lo = 33, hi = 84 } = {}) {
  const keys = Object.keys(all).map(Number).filter(k => k >= lo && k <= hi).sort((a, b) => a - b);
  const partRes = [], phaseSpread = [], depths = [], ratio = [], k1 = [];
  for (const k of keys) {
    const rows = all[k].filter(r => r.n <= 6 && r.beat > 0 && r.clear);
    if (rows.length >= 3) {
      const xs = rows.map(r => ln(r.n)), ys = rows.map(r => ln(r.beat)), n = xs.length;
      const mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
      let sxy = 0, sxx = 0; for (let i = 0; i < n; ++i) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; }
      const b = sxx > 0 ? sxy / sxx : 0;
      partRes.push(1.48 * med(ys.map((y, i) => Math.abs(y - my - b * (xs[i] - mx))))); // (robust: the median absolute residual, as an rms)
      const C = rows.reduce((a, r) => a + Math.cos(r.phase), 0) / n, S = rows.reduce((a, r) => a + Math.sin(r.phase), 0) / n;
      phaseSpread.push(1 - Math.hypot(C, S));
    }
    for (const r of all[k].filter(r => r.n <= 6 && r.depth != null)) depths.push(r.clear ? r.depth : 0);
    // (a wobble of 4.5 dB or more is the noise's: a Rayleigh envelope reads 5.6 dB rms)
    for (const r of all[k].filter(r => r.n <= 4 && r.early > 0.05 && r.early < 4.5 && r.late != null && r.late < 4.5)) ratio.push(r.late / r.early);
    const low = all[k].filter(r => r.n <= 3 && r.beat > 0 && r.clear);
    if (low.length) k1.push([k, low.reduce((a, r) => a + ln(r.beat), 0) / low.length]);
  }
  const keyRes = k1.map(([k, v], i) => { const near = k1.slice(Math.max(0, i - 2), i + 3).map(p => p[1]); return v - med(near); });
  const lnDepth = depths.filter(d => d >= 1).map(ln), mD = lnDepth.reduce((a, b) => a + b, 0) / Math.max(1, lnDepth.length);
  return {
    keys: keys.length,
    partialRes: +med(partRes).toFixed(3),
    phaseSpread: +med(phaseSpread).toFixed(2),
    keyRes: +rms(keyRes).toFixed(3),
    dead: +(depths.filter(d => d < 1).length / Math.max(1, depths.length)).toFixed(2),
    depthSpread: +Math.sqrt(lnDepth.reduce((a, v) => a + (v - mD) ** 2, 0) / Math.max(1, lnDepth.length)).toFixed(2),
    depthMedian: +med(depths).toFixed(1),
    lateOverEarly: +med(ratio).toFixed(2),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2), opt = {}, over = [];
  for (let i = 0; i < args.length; ++i) {
    if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[i + 1] && !args[i + 1].startsWith('--') && !args[i + 1].includes('=') ? args[++i] : true;
    else if (args[i].includes('=')) over.push(args[i]);
  }
  const parts = +(opt.parts ?? 6), all = {};
  if (opt.set) {
    const dir = opt.dir, dyn = opt.dyn ?? 'mf';
    if (!dir) { console.error('--set NAME needs --dir DIR: the folder of its Piano.<pp|mf|ff>.<note>.aiff takes (outside the repository)'); process.exit(2); }
    for (const f of readdirSync(dir).filter(f => f.startsWith(`Piano.${dyn}.`))) {
      const key = keyOf(f.split('.')[2]);
      if (key == null || (opt.keys && !String(opt.keys).split(',').map(Number).includes(key))) continue;
      const a = refRead({ file: join(dir, f) });
      const t1 = Math.min(a.x.length / a.rate - 1, 16);
      all[key] = readKey(a.x, a.rate, key, parts, t1);
      process.stderr.write('.');
    }
  } else if (opt.model) {
    const vel = +(opt.vel ?? 80), seconds = +(opt.seconds ?? 16), d = mkdtempSync(join(tmpdir(), 'pbeat-'));
    const keys = String(opt.keys ?? '24,33,36,39,40,43,45,47,48,50,52,54,55,57,59,60,62,63,64,65,67,69,71,72,74,76,78,81,84,87,93,96').split(',').map(Number);
    const env = { ...process.env, PIANO_PROFILE: String(opt.profile ?? 0) };
    for (const key of keys) {
      const f = join(d, `${key}.f32`);
      execFileSync(new URL('../build/piano_fit', import.meta.url).pathname, ['note', String(key), String(vel), String(seconds), f, ...over], { env });
      const b = readFileSync(f), x = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
      all[key] = readKey(x, 44100, key, parts, seconds - 0.5);
      process.stderr.write('.');
    }
    rmSync(d, { recursive: true });
  }
  if (opt['fit-depth']) { // (THE UNISONS, REFITTED, docs/PIANO.md 9.16) POL_DEPTH: the depth's median at the set's own
    const name = String(opt['fit-depth']), ns = { ref: 'ref', second: 'second_grand', third: 'third_grand' }[name], P = { ref: 0, second: 1, third: 2 }[name];
    const rec = {};
    for (const f of readdirSync(opt.dir).filter(f => f.startsWith('Piano.mf.'))) { const key = keyOf(f.split('.')[2]); if (key == null) continue; const a = refRead({ file: join(opt.dir, f) }); rec[key] = readKey(a.x, a.rate, key, parts, Math.min(a.x.length / a.rate - 1, 16)); }
    const target = scatter(rec).depthMedian, d = mkdtempSync(join(tmpdir(), 'pdepth-'));
    const keys = [24, 33, 36, 39, 40, 43, 45, 47, 48, 50, 52, 54, 55, 57, 59, 60, 62, 63, 64, 65, 67, 69, 71, 72, 74, 76, 78, 81, 84, 87, 93, 96];
    const { readTable, writeTables, writeProfile } = await import('./piano_fit.mjs');
    let x = readTable('POL_DEPTH', ns)[0][1];
    for (let round = 0; round < +(opt.rounds ?? 3); ++round) {
      const m = {};
      for (const key of keys) {
        const f = join(d, `${key}.f32`);
        execFileSync(new URL('../build/piano_fit', import.meta.url).pathname, ['note', String(key), '80', '16', f, `polDepth=${x}`], { env: { ...process.env, PIANO_PROFILE: String(P) } });
        const b = readFileSync(f); m[key] = readKey(new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4), 44100, key, parts, 15.5);
      }
      const got = scatter(m).depthMedian;
      console.log(`${name} round ${round + 1}: POL_DEPTH ${x.toFixed(3)}, depth median ${got} dB against ${target}`);
      x = Math.min(4, Math.max(0.25, x * (target / got) ** 0.9));
    }
    rmSync(d, { recursive: true });
    x = +x.toFixed(3);
    console.log(`${name}: POL_DEPTH ${x}`);
    if (opt.write) { const t = { POL_DEPTH: { knots: [[21, x], [108, x]] } }; if (ns === 'ref') writeTables(t, 'ref'); else writeProfile(t, ns); }
  }
  if (opt.set || opt.model) {
    process.stderr.write('\n');
    for (const [k, rows] of Object.entries(all))
      console.log(`${String(k).padStart(3)}  ` + rows.map(r => `p${r.n} ${r.clear ? (r.beat ?? '-') : '~'}Hz ${r.depth ?? '-'}dB ${r.early ?? '-'}/${r.late ?? '-'}`).join('  '));
    console.log(JSON.stringify(scatter(all)));
    if (opt.json && opt.json !== true) writeFileSync(opt.json, JSON.stringify(all));
  }
  if (opt.summary) {
    const files = [opt.summary, ...process.argv.slice(2).filter(a => a.endsWith('.json') && a !== opt.summary)];
    for (const f of files) if (existsSync(f)) console.log(f.split('/').pop().padEnd(28), JSON.stringify(scatter(JSON.parse(readFileSync(f, 'utf8')))));
  }
}
