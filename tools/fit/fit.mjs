// THE FIT (docs/FIT.md): a modelled instrument fitted to recorded notes by one command, unattended.
//   node tools/fit/fit.mjs <instrument> --ref <dir> --budget <seconds> [--apply] [--out <dir>] [--threads N] [--from <report.json>]
// <instrument> names a description in tools/fit/instruments/ (what is fitted, its guard rails, how a note is played,
// which recordings are which notes). The command:
//   1. indexes the recordings under --ref (any depth): each file cut into notes (tools/wind_measure.mjs segmentNotes),
//      each note's pitch, dynamic, attack read; the notes in the model's range chosen, some held out;
//   2. measures first: the recordings' tuning and spectral envelope (its knee) against the model's, reported; then each
//      parameter the description marks linear (a noise level, a radiation corner or tilt) solved alone against the
//      part of the loss it owns, on the notes that part is read from, and held there;
//   3. searches the rest (build/s88fit fit: CMA-ES with BIPOP restarts on every core, for --budget seconds);
//   4. accepts or rejects: the held-out notes must improve, no check that passed before may fail, every value must
//      sit inside its guard rail, and the model must stay inside its CPU bound; otherwise the old values stay, and why;
//   5. reports (markdown and JSON) and renders the same notes before and after as WAVs, under --out (default
//      /Users/ford/dev/stellate-ref/fit-reports/<instrument>), outside the repository;
//   6. with --apply and an accepted fit: writes tools/fit/fitted/<TABLE>.json and src/stellate88/FitTables.h, rebuilds,
//      checks the shipped build scores as the fit did, and runs the kind's own tests (the description's `tests`); a
//      failure puts the old values back.
// The features of the recordings are cached in /Users/ford/dev/stellate-ref/fit-cache (or --cache).
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, basename } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { availableParallelism } from 'node:os';
import { analyse, readAudio, segmentNotes, writeWav } from '../wind_measure.mjs';

export const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const BIN = join(root, 'build/s88fit');
const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;
const median = a => { a = a.filter(Number.isFinite); if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length & 1 ? s[h] : (s[h - 1] + s[h]) / 2; };
const say = (...a) => { if (!process.env.FIT_QUIET) console.error(...a); };

// ---- the native engine ---------------------------------------------------------------------------------------------

/** Builds build/s88fit (cmake, the target alone). */
export function buildNative() {
  if (!existsSync(join(root, 'build/CMakeCache.txt'))) execFileSync('cmake', ['-S', root, '-B', join(root, 'build'), '-DCMAKE_BUILD_TYPE=Release'], { stdio: 'ignore' });
  const r = spawnSync('cmake', ['--build', join(root, 'build'), '--target', 's88fit', '-j', '8'], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('building s88fit failed:\n' + (r.stdout + r.stderr).split('\n').filter(l => /error/.test(l)).slice(0, 10).join('\n'));
}
/** Runs build/s88fit CMD on a job (written to a temporary file in the cache); its JSON answer. */
export function native(cmd, job, extra = [], cacheDir = job.cache) {
  mkdirSync(cacheDir, { recursive: true });
  const path = join(cacheDir, `job-${process.pid}-${cmd}.json`);
  writeFileSync(path, JSON.stringify(job));
  const out = execFileSync(BIN, [cmd, path, ...extra], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'inherit'] });
  return out.trim() ? JSON.parse(out) : null;
}

// ---- the shipped values: tools/fit/fitted/<TABLE>.json, and FitTables.h written from them --------------------------

export function readTable(table) { return JSON.parse(readFileSync(join(root, 'tools/fit/fitted', table + '.json'), 'utf8')); }
/** FitTables.h from every tools/fit/fitted/*.json, in a fixed order (BRASS, WIND, then the rest by name). */
export function tablesHeader(tables) {
  const f = v => { const s = String(+(+v).toPrecision(5)); return (s.includes('.') || s.includes('e') ? s : s + '.') + 'f'; };
  const out = [
    '// FitTables.h: written by node tools/fit/fit.mjs --apply from tools/fit/fitted/*.json (docs/FIT.md). Not edited by hand.',
    '// Each value is a line over a model\'s keys: lo at its lowest note, hi at its highest. Read through Fit.h\'s FITP.',
    '#pragma once', '', 'namespace s88 {', 'namespace fitted {', 'struct Line { float lo, hi; };', ''];
  for (const t of tables) {
    out.push(`// ${t.table} (${t.file}): ${t.models.join(', ')}`);
    for (const [name, p] of Object.entries(t.params))
      out.push(`constexpr Line ${t.table}_${name}[${t.models.length}] = { ${p.rows.map(([lo, hi]) => `{ ${f(lo)}, ${f(hi)} }`).join(', ')} };`);
    for (const [name, p] of Object.entries(t.keys ?? {})) // (a value a key: cents, measured)
      out.push(`constexpr float ${t.table}_${name}[${t.models.length}][${p.keys[0].length}] = {\n${p.keys.map(r => `    { ${r.map(f).join(', ')} },`).join('\n')}\n};`);
    out.push('');
  }
  out.push('} // namespace fitted', '} // namespace s88', '');
  return out.join('\n');
}
export function writeTables() {
  const dir = join(root, 'tools/fit/fitted');
  const names = readdirSync(dir).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
  const order = ['BRASS', 'WIND', ...names.filter(n => n !== 'BRASS' && n !== 'WIND').sort()].filter(n => names.includes(n));
  writeFileSync(join(root, 'src/stellate88/FitTables.h'), tablesHeader(order.map(readTable)));
}

// ---- the recordings ------------------------------------------------------------------------------------------------

function walk(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p)); else if (/\.(aiff?|wav)$/i.test(e.name)) out.push(p);
  }
  return out.sort();
}
/**
 * Every note in the recordings the description claims: [{ file, start, end, key, cents, f0, dyn, model, attackMs,
 * level, vib }]. A file is cut into notes, each note's pitch read (YIN, its steady middle) and named by the nearest key;
 * the dynamic is the file name's (pp, mf, ff). Cached by file, size and time.
 */
export function indexRecordings(desc, refDir, cacheDir) {
  mkdirSync(cacheDir, { recursive: true });
  const notes = [];
  for (const file of walk(refDir)) {
    const name = basename(file), rule = desc.recordings.find(r => r.match.test(name));
    if (!rule) continue;
    const st = statSync(file), key = createHash('sha1').update(`${file}|${st.size}|${st.mtimeMs}|idx2`).digest('hex').slice(0, 16);
    const cp = join(cacheDir, `index-${key}.json`);
    let found;
    if (existsSync(cp)) found = JSON.parse(readFileSync(cp, 'utf8'));
    else {
      const a = readAudio(readFileSync(file));
      found = [];
      for (const s of segmentNotes(a.data, a.sr)) {
        const x = a.data.subarray(Math.round(s.start * a.sr), Math.round(s.end * a.sr));
        const res = analyse(x.subarray(0, Math.min(x.length, Math.round(2.5 * a.sr))), a.sr, {});
        const S = res.summary;
        if (!(S.f0 > 0)) continue;
        const k = 69 + 12 * Math.log2(S.f0 / 440);
        found.push({ start: r2(s.start), end: r2(s.end), sr: a.sr, f0: S.f0, key: Math.round(k), cents: r1(100 * (k - Math.round(k))), attackMs: S.attack?.ms ?? null, level: S.level, nhr: S.nhrDb, centroid: S.centroid?.hz });
      }
      writeFileSync(cp, JSON.stringify(found));
    }
    const dyn = desc.dynOf ? desc.dynOf(name) : (name.match(/\.(pp|mf|ff)\./) || [])[1] ?? 'ff';
    for (const n of found) notes.push({ ...n, file, dyn, model: rule.model, vib: /\.vib\./i.test(name), source: basename(dirname(file)) });
  }
  return notes;
}
/** The notes to fit and to hold out: in the model's range, in tune (within 40 cents of a key), plain (not vibrato
 * when a plain take exists), thinned evenly to the description's maximum; held out by the description's rule. */
export function chooseNotes(desc, all) {
  const ok = all.filter(n => {
    const [lo, hi] = desc.range[n.model];
    // (a note whose noise is over -10 dB of its harmonics is no note: a breath, a mis-cut, a key click)
    return n.key >= lo && n.key <= hi && Math.abs(n.cents) < 40 && n.end - n.start > 0.9 && (n.attackMs ?? 0) < 400 && !(n.nhr > -10);
  });
  const plainKeys = new Set(ok.filter(n => !n.vib).map(n => `${n.model}:${n.key}:${n.dyn}:${n.source}`));
  const pick = ok.filter(n => !n.vib || !plainKeys.has(`${n.model}:${n.key}:${n.dyn}:${n.source}`));
  const seen = new Set(), uniq = [];
  for (const n of pick) { const k = `${n.model}:${n.key}:${n.dyn}:${n.source}`; if (!seen.has(k)) { seen.add(k); uniq.push(n); } }
  uniq.sort((a, b) => a.model - b.model || a.key - b.key || a.dyn.localeCompare(b.dyn));
  const max = desc.maxNotes ?? 48;
  const step = Math.max(1, uniq.length / max);
  const chosen = [];
  for (let i = 0; i < uniq.length && chosen.length < max; i += step) chosen.push(uniq[Math.floor(i)]);
  return chosen.map(n => ({ ...n, group: desc.heldOut(n) ? 'held' : 'fit' }));
}

// ---- the job ------------------------------------------------------------------------------------------------------

const lineName = p => p.fitp ?? p.name.toLowerCase();
const rowOf = (table, desc, p) => table ? table.params[p.name].rows[desc.models[0]] : [p.x0, p.x0];
/** The search's coordinates: each fitted parameter a constant or a line's two ends, starting at the shipped values. */
export function dimsFor(desc, table, which = p => !p.linear) {
  const dims = [];
  for (const p of desc.params.filter(which)) {
    const row = rowOf(table, desc, p);
    const [lo, hi] = p.search ?? p.rail;
    const clamp = v => Math.min(hi, Math.max(lo, v));
    if (p.line) { dims.push({ param: lineName(p), at: 0, lo, hi, log: p.log ? 1 : 0, x0: clamp(row[0]) }); dims.push({ param: lineName(p), at: 1, lo, hi, log: p.log ? 1 : 0, x0: clamp(row[1]) }); }
    else dims.push({ param: lineName(p), at: -1, lo, hi, log: p.log ? 1 : 0, x0: clamp((row[0] + row[1]) / 2) });
  }
  for (const g of desc.play ?? []) dims.push({ param: g.name, at: -1, lo: g.rail[0], hi: g.rail[1], log: 0, x0: g.x0 });
  return dims;
}
export function jobFor(desc, notes, dims, opts) {
  const ops = desc.op ?? {};
  return {
    kind: desc.kind, sr: notes[0]?.sr ?? 44100, threads: opts.threads, budget: opts.budget ?? 0, seed: opts.seed ?? 1, sigma0: desc.sigma0 ?? 0.2,
    cache: opts.cache, weights: desc.weights ?? {}, dims, set: opts.set ?? {},
    notes: notes.map(n => {
      const [lo, hi] = desc.range[n.model];
      const dur = Math.min(desc.dur ?? 1.6, n.end - n.start - 0.05);
      return {
        id: n.id ?? `${desc.modelNames[n.model]}-${n.key}-${n.dyn}-${n.source}`.replace(/[^A-Za-z0-9-]/g, ''),
        model: n.model, key: n.key, frac: (n.key - lo) / (hi - lo), f0: 440 * 2 ** ((n.key - 69) / 12), group: n.group, weight: n.weight ?? 1,
        dur: r2(dur), ref: n.file ? { file: n.file, start: Math.max(0, n.start - 0.05), end: n.start - 0.05 + dur } : undefined,
        op: ops[n.model] ?? {}, gesture: desc.gesture(n), ...(desc.masks?.[n.source] ? { mask: desc.masks[n.source] } : {}),
      };
    }).concat((desc.musts ?? []).map((m, i, all) => {
      // (what the model must still do that no recording shows: a note that must sound at little breath)
      const [lo, hi] = desc.range[m.model] ?? desc.tuneRange[m.model];
      return { id: `must-${i}-${m.model}-${m.key}`, model: m.model, key: m.key, frac: (m.key - lo) / (hi - lo), f0: 440 * 2 ** ((m.key - 69) / 12), group: 'must', must: m.minLevel, ...(m.brighterThan != null ? { brighterThan: notes.length + m.brighterThan, ratio: m.ratio } : {}), dur: 1.4, op: ops[m.model] ?? {}, gesture: { breath: m.breath, vel: 100, tongue: (ops[m.model] ?? {}).cons ?? 50, attack: m.attack ?? (ops[m.model] ?? {}).a ?? 30 } };
    })),
  };
}

// ---- the checks (each against the recordings, by group and dynamic) -------------------------------------------------

/** The rise from -20 dB to -6 dB of an attack envelope (dB against steady, 5 ms a point from 10 ms before the onset), ms. */
// (to -6 dB, not to the steady level: the recorded players swell for a few hundred ms after the attack, and the time to
// within 1 dB measured the swell, not the attack. The loss's own term, A, sees the whole envelope)
export function attackMs(att) {
  const i10 = att.findIndex(v => v >= -20), i90 = att.findIndex(v => v >= -6);
  return i10 < 0 || i90 < 0 ? NaN : Math.max(0, (i90 - i10) * 5);
}
/** Per note: the numbers the checks read, model against recording. */
export function noteNumbers(f, mask = {}) {
  const H = Math.min(f.ref.harm.length, f.model.harm.length);
  let s = 0;
  for (let h = 0; h < H; ++h) s += (f.model.harm[h] - f.ref.harm[h]) ** 2;
  return {
    // (a recording that is no measure of the attack or the noise, by its description's masks, gives neither)
    centroid: [f.ref.centroid, f.model.centroid], nhr: mask.N === 0 ? [NaN, NaN] : [f.ref.nhr, f.model.nhr], attack: mask.A === 0 ? [NaN, NaN] : [attackMs(f.ref.att), attackMs(f.model.att)],
    cents: f.model.cents - (Number.isFinite(f.ref.cents) ? f.ref.cents : 0), harmRms: Math.sqrt(s / Math.max(1, H)), level: [f.ref.level, f.model.level],
  };
}
/** The checks: per group (fit, held) and dynamic, the medians against their tolerances. Each { name, pass, miss } (miss
 * the error over its tolerance: under 1 passes). */
export function checks(job, feats) {
  const by = new Map();
  // (the pitch's offset over each model's notes taken off: the model's own tuning is set after the fit, at its presets)
  const offC = {};
  for (const m of new Set(job.notes.map(n => n.model))) offC[m] = median(feats.filter((f, i) => job.notes[i].model === m && job.notes[i].group !== 'must').map(f => noteNumbers(f).cents));
  feats.forEach((f, i) => {
    const n = job.notes[i], dyn = n.id.split('-')[2], k = `${n.group} ${dyn}`;
    if (n.group === 'must') return;
    const x = noteNumbers(f, n.mask);
    x.cents -= offC[n.model] || 0;
    (by.get(k) ?? by.set(k, []).get(k)).push(x);
  });
  const out = [];
  for (const [k, list] of [...by.entries()].sort()) {
    const cr = median(list.map(x => x.centroid[1] / x.centroid[0]));
    out.push({ name: `${k}: centroid`, value: `${Math.round(median(list.map(x => x.centroid[1])))} Hz against ${Math.round(median(list.map(x => x.centroid[0])))} Hz`, miss: Math.abs(cr - 1) / 0.25 });
    const hr = median(list.map(x => x.harmRms));
    out.push({ name: `${k}: harmonic envelope`, value: `${r1(hr)} dB rms`, miss: hr / 6 });
    const am = median(list.map(x => x.attack[1])), ar = median(list.map(x => x.attack[0]));
    if (Number.isFinite(am) && Number.isFinite(ar)) out.push({ name: `${k}: attack`, value: `${Math.round(am)} ms against ${Math.round(ar)} ms`, miss: Math.abs(am - ar) / Math.max(10, 0.5 * ar) });
    const nd = median(list.map(x => x.nhr[1] - Math.max(-45, x.nhr[0])));
    if (Number.isFinite(nd)) {
      out.push({ name: `${k}: noise between harmonics`, value: `${r1(median(list.map(x => x.nhr[1])))} dB against ${r1(median(list.map(x => x.nhr[0])))} dB`, miss: Math.abs(nd) / 6 });
    }
    const worst = Math.max(...list.map(x => Math.abs(x.cents)));
    // (against the recording's own pitch: the players are up to 30 c off the keys, and loud notes go sharp)
    out.push({ name: `${k}: pitch as recorded`, value: `worst ${Math.round(worst)} c`, miss: worst / 15 });
  }
  for (const c of out) c.pass = c.miss < 1;
  return out;
}
/** Harmonics short or long, by frequency band and dynamic, after the fit: where the model still misses. */
export function residuals(job, feats) {
  const bands = [[0, 500], [500, 1000], [1000, 2000], [2000, 4000], [4000, 11000]];
  const by = new Map();
  feats.forEach((f, i) => {
    const n = job.notes[i], dyn = n.id.split('-')[2], f0 = f.ref.f0;
    if (n.group === 'must') return;
    for (let h = 0; h < Math.min(f.ref.harm.length, f.model.harm.length); ++h) {
      const b = bands.findIndex(([a, z]) => (h + 1) * f0 >= a && (h + 1) * f0 < z);
      if (b < 0 || (f.ref.harm[h] <= -60 && f.model.harm[h] <= -60)) continue;
      const k = `${dyn} ${bands[b][0]}-${bands[b][1]} Hz`;
      (by.get(k) ?? by.set(k, []).get(k)).push(f.model.harm[h] - f.ref.harm[h]);
    }
  });
  return [...by.entries()].map(([k, v]) => ({ where: k, dB: r1(median(v)), n: v.length })).sort((a, b) => Math.abs(b.dB) - Math.abs(a.dB));
}

// ---- the command ---------------------------------------------------------------------------------------------------

export async function loadDescription(name) {
  const p = existsSync(name) ? name : join(root, 'tools/fit/instruments', name + '.mjs');
  return (await import(pathToFileURL(p).href)).default;
}
const valsAsSet = (vals) => { const set = {}, lo = {}, hi = {}; for (const v of vals) { if (v.at < 0) set[v.param] = v.value; else if (v.at === 0) lo[v.param] = v.value; else hi[v.param] = v.value; } return { set, lo, hi }; };

/** Linear parts first: each solved alone (a golden-section search over its rail) on the loss terms it owns. */
function solveLinear(desc, notes, table, opts) {
  const solved = {};
  for (const p of desc.params.filter(q => q.linear)) {
    const use = notes.filter(n => n.group === 'fit' && (!p.linear.dyn || p.linear.dyn.includes(n.dyn)));
    if (!use.length) continue;
    const w = { H: 0, T: 0, A: 0, N: 0, B: 0, C: 0, L: 0, ...p.linear.weights };
    const [lo, hi] = p.rail, logs = p.log;
    const at = u => logs ? lo * (hi / lo) ** u : lo + (hi - lo) * u;
    const cost = u => {
      const job = jobFor({ ...desc, weights: w }, use, [], { ...opts, set: { ...opts.set, ...solved, [lineName(p)]: at(u) } });
      return native('eval', job).fit;
    };
    // a coarse grid, then a golden section about its best
    const grid = [0, 0.2, 0.4, 0.6, 0.8, 1].map(u => [u, cost(u)]);
    let bi = 0; grid.forEach((g, i) => { if (g[1] < grid[bi][1]) bi = i; });
    let a = Math.max(0, grid[bi][0] - 0.2), b = Math.min(1, grid[bi][0] + 0.2);
    const gr = 0.618034;
    let c = b - gr * (b - a), d = a + gr * (b - a), fc = cost(c), fd = cost(d);
    for (let i = 0; i < 8; ++i) { if (fc < fd) { b = d; d = c; fd = fc; c = b - gr * (b - a); fc = cost(c); } else { a = c; c = d; fc = fd; d = a + gr * (b - a); fd = cost(d); } }
    solved[lineName(p)] = r2(at((a + b) / 2) * 100) / 100;
    say(`  ${p.name} solved on its own: ${solved[lineName(p)]} (was ${rowOf(table, desc, p).join('..')})`);
  }
  return solved;
}

export async function run(argv) {
  const arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
  const name = argv[0];
  if (!name || (typeof name === 'string' && name.startsWith('--'))) { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).join('\n')); return null; }
  const desc = typeof name === 'object' ? name : await loadDescription(name);
  const refDir = arg('ref', desc.ref);
  if (!refDir || !existsSync(refDir)) throw new Error(`${desc.name}: no recordings folder (${refDir}): give --ref or the description's ref`);
  const opts = {
    budget: +arg('budget', 120), threads: +arg('threads', Math.max(1, availableParallelism() - 2)), seed: +arg('seed', 1),
    cache: arg('cache', '/Users/ford/dev/stellate-ref/fit-cache'), set: {},
  };
  const out = arg('out', join('/Users/ford/dev/stellate-ref/fit-reports', desc.name));
  mkdirSync(out, { recursive: true });
  const t0 = Date.now();
  if (!process.env.FIT_NO_BUILD) buildNative();
  // (--base <table.json>: the values to judge against, instead of the shipped ones)
  const table = desc.table ? (arg('base') ? JSON.parse(readFileSync(arg('base'), 'utf8')) : readTable(desc.table)) : null;

  // 1. the recordings
  const all = indexRecordings(desc, refDir, opts.cache);
  const notes = chooseNotes(desc, all);
  if (!notes.length) throw new Error('no recorded notes for ' + desc.name + ' under ' + refDir);
  say(`${desc.name}: ${all.length} recorded notes found, ${notes.filter(n => n.group === 'fit').length} to fit, ${notes.filter(n => n.group === 'held').length} held out`);

  // 2. measure first: tuning and the envelope's knee reported; the linear parts solved one at a time and held
  const measured = {
    recordedCents: r1(median(notes.map(n => n.cents))), recordedCentsSpread: r1(Math.max(...notes.map(n => Math.abs(n.cents)))),
  };
  // (--from <report.json>: no search, the values and the gesture a previous run found, judged and applied afresh, as
  // after a change to the checks or the tests)
  const from = arg('from') ? JSON.parse(readFileSync(arg('from'), 'utf8')) : null;
  const solved = from ? {} : solveLinear(desc, notes, table, opts);
  opts.set = { ...opts.set, ...solved };

  // 3. the search
  const dims = dimsFor(desc, table);
  const job = jobFor(desc, notes, dims, opts);
  if (!from) say(`  searching ${dims.length} dimensions for ${opts.budget} s on ${opts.threads} threads`);
  const res = from ? { vals: [], evals: 0, runs: 0, generations: 0, seconds: 0 } : native('fit', job);
  const { set: fset, lo: flo, hi: fhi } = valsAsSet(res.vals);
  if (from) {
    for (const [name, [lo, hi]] of Object.entries(from.rowsAfter)) { const p = desc.params.find(q => q.name === name); if (p) { flo[lineName(p)] = lo; fhi[lineName(p)] = hi; } }
    Object.assign(fset, from.gesture.after);
  }

  // the fitted values as each model's rows, and the gesture found
  const rows = {};
  for (const p of desc.params) {
    const k = lineName(p);
    const old = rowOf(table, desc, p);
    let row = old;
    if (k in solved) row = [solved[k], solved[k]];
    else if (k in fset) row = [fset[k], fset[k]];
    else if (k in flo) row = [flo[k], fhi[k] ?? flo[k]];
    rows[p.name] = row.map(v => +(+v).toPrecision(4));
  }
  const gestureFound = Object.fromEntries(Object.entries(fset).filter(([k]) => k.startsWith('play.')).map(([k, v]) => [k, r2(v)]));

  // measured after: each key's tuning with the new values (the old table kept when nothing moved)
  const tuned = retune(desc, rows, table, opts);
  if (tuned) say(`  retuned: the worst key ${tuned.worst} c off after`);

  // 4. acceptance: the job as the shipped values would be after (the fitted rows, no dims), checks before and after
  const gest = desc.play ? Object.fromEntries(desc.play.map(g => [g.name, gestureFound[g.name] ?? g.x0])) : {};
  const fixedJob = (rowsOf, gesture) => {
    const d = [];
    for (const p of desc.params) { const [lo, hi] = rowsOf[p.name]; d.push({ param: lineName(p), at: 0, lo: Math.min(lo, hi) - 1, hi: Math.max(lo, hi) + 1, x0: lo }, { param: lineName(p), at: 1, lo: Math.min(lo, hi) - 1, hi: Math.max(lo, hi) + 1, x0: hi }); }
    return jobFor(desc, notes, d, { ...opts, set: { ...gesture } });
  };
  const withTune = (job, tune) => { if (tune) job.notes.forEach(n => { const lo = (desc.tuneRange?.[n.model] ?? desc.range[n.model])[0]; n.set = { tune: keyAt(tune[n.model], n.key - lo) }; }); return job; };
  const oldRows = Object.fromEntries(desc.params.map(p => [p.name, rowOf(table, desc, p)]));
  const oldGesture = desc.play ? Object.fromEntries(desc.play.map(g => [g.name, g.x0])) : {};
  // (before: the shipped values played by the gesture fitted to them alone, so a better gesture is not counted as the
  // model's gain; after: the fitted values and gesture)
  const gBefore = desc.play?.length ? fitGestureOnly(desc, notes, oldRows, opts) : oldGesture;
  const jb = fixedJob(oldRows, gBefore), ja = withTune(fixedJob(rows, gest), tuned?.tune);
  const fb = native('features', jb), fa = native('features', ja);
  const sb = native('eval', jb), sa = native('eval', ja);
  const cb = checks(jb, fb), ca = checks(ja, fa);
  // (a check broken: passed before, and now over its tolerance by more than a tenth: a check at its edge is noise)
  const cbBy = new Map(cb.map(c => [c.name, c])), none = { pass: false, miss: NaN, value: 'not measured' };
  const broke = ca.filter(c => (cbBy.get(c.name) ?? none).pass && c.miss > 1.1);
  const railMiss = [];
  for (const p of desc.params) for (const v of rows[p.name]) if (v < p.rail[0] - 1e-9 || v > p.rail[1] + 1e-9) railMiss.push(`${p.name} ${v} outside ${p.rail.join('..')}`);
  const tb = native('time', { ...jb, notes: jb.notes.slice(0, 6) }).nsPerSample, ta = native('time', { ...ja, notes: ja.notes.slice(0, 6) }).nsPerSample;
  const reasons = [];
  if (!(sa.held < sb.held)) reasons.push(`the held-out notes did not improve (${r2(sb.held)} to ${r2(sa.held)})`);
  if (!(sa.fit < sb.fit)) reasons.push(`the fitted notes did not improve (${r2(sb.fit)} to ${r2(sa.fit)})`);
  for (const c of broke) reasons.push(`a check that passed fails: ${c.name} (${c.value})`);
  // (a check failing already may not get much worse: half again its miss, and half a tolerance more)
  for (const c of ca) { const b = cbBy.get(c.name); if (b && !b.pass && c.miss > 1.5 * b.miss + 0.5) reasons.push(`a failing check got much worse: ${c.name} (${b.value} to ${c.value})`); }
  // (a recorded note that sounded must still sound: a tone over its noise, not a breath through closed lips)
  ja.notes.forEach((n, i) => { if (n.group === 'must') return; const was = fb[i].model, now = fa[i].model; if (was.nhr < -10 && !(now.nhr < -10)) reasons.push(`${n.id} no longer sounds a note (noise ${r1(now.nhr)} dB against the harmonics)`); });
  for (const r of railMiss) reasons.push(`outside its guard rail: ${r}`);
  if (tuned?.bad.length) reasons.push(`keys that do not play their note at the preset: ${tuned.bad.join(', ')}`);
  ja.notes.forEach((n, i) => {
    if (n.group !== 'must') return;
    const s = sa.notes[i];
    if (!(s.level >= n.must) || !(Math.abs(s.cents) <= 40) || !(s.nhr < -10)) reasons.push(`${n.id} does not play its note: ${r1(s.level)} dB (at least ${n.must}), ${Math.round(s.cents)} c, noise ${r1(s.nhr)} dB`);
    if (n.brighterThan != null) { const r = s.centroid / sa.notes[n.brighterThan].centroid; if (!(r >= n.ratio)) reasons.push(`${n.id} is not brighter blown harder: its centroid ${r2(r)} times the softer's, at least ${n.ratio}`); }
  });
  if (desc.cpu && ta > Math.max(desc.cpu.nsPerSample, tb * (desc.cpu.slack ?? 1.15))) reasons.push(`over its CPU bound: ${Math.round(ta)} ns a sample (before ${Math.round(tb)}, bound ${desc.cpu.nsPerSample})`);
  const accepted = reasons.length === 0;

  // 5. the report and the WAVs
  const wavJob = j => ({ ...j, notes: j.notes.filter((n, i) => n.group !== 'must' && i % Math.max(1, Math.floor(j.notes.length / 12)) === 0) });
  native('render', wavJob(jb), [join(out, 'before')]);
  native('render', wavJob(ja), [join(out, 'after')]);
  const atRail = [];
  for (const d of res.vals) { const dim = dims.find(x => x.param === d.param && x.at === d.at); if (dim && (Math.abs(d.value - dim.lo) < 0.02 * (dim.hi - dim.lo) || Math.abs(d.value - dim.hi) < 0.02 * (dim.hi - dim.lo))) atRail.push(`${d.param}${d.at >= 0 ? (d.at ? ' (top)' : ' (bottom)') : ''} at ${r2(d.value)}, its rail ${dim.lo}..${dim.hi}`); }
  const report = {
    instrument: desc.name, when: new Date().toISOString(), seconds: Math.round((Date.now() - t0) / 1000), ref: refDir,
    notes: { fit: notes.filter(n => n.group === 'fit').map(n => `${n.key} ${n.dyn}`), held: notes.filter(n => n.group === 'held').map(n => `${n.key} ${n.dyn}`) },
    measured, solvedFirst: solved, retuned: tuned ? { worst: tuned.worst, bad: tuned.bad } : null, search: { dims: dims.length, evals: res.evals, runs: res.runs, generations: res.generations, seconds: r1(res.seconds) },
    loss: { before: { fit: r2(sb.fit), held: r2(sb.held) }, after: { fit: r2(sa.fit), held: r2(sa.held) } },
    accepted, reasons, rowsBefore: oldRows, rowsAfter: rows, gesture: { before: gBefore, after: gest },
    cpu: { before: Math.round(tb), after: Math.round(ta), bound: desc.cpu?.nsPerSample },
    checks: ca.map(c => { const b = cbBy.get(c.name) ?? none; return { name: c.name, before: b.value, after: c.value, passBefore: b.pass, pass: c.pass, missBefore: r2(b.miss), miss: r2(c.miss) }; }).sort((a, b) => b.miss - a.miss),
    residuals: residuals(ja, fa), atRail,
    musts: ja.notes.map((n, i) => n.group === 'must' ? { id: n.id, least: n.must, before: r1(sb.notes[i].level ?? NaN), after: r1(sa.notes[i].level ?? NaN) } : null).filter(Boolean),
    perNote: ja.notes.map((n, i) => n.group === 'must' ? null : ({ id: n.id, group: n.group, before: noteNumbers(fb[i]), after: noteNumbers(fa[i]), lossBefore: r2(sb.notes[i].total), lossAfter: r2(sa.notes[i].total) })).filter(Boolean),
  };
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 1));
  writeFileSync(join(out, 'report.md'), markdown(report));
  say(markdown(report).split('\n').slice(0, 14).join('\n'));

  // 6. apply
  if (argv.includes('--apply')) {
    if (!accepted) say(`  not applied: ${reasons.join('; ')}`);
    else if (desc.table) report.applied = apply(desc, rows, tuned?.tune, ja, sa);
    writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 1));
    writeFileSync(join(out, 'report.md'), markdown(report));
  }
  return report;
}

/** A key's value of each fitted row (the search's parameter names), at frac over the model's range. */
function rowSet(desc, rows, frac) {
  const o = {};
  for (const p of desc.params) { const [lo, hi] = rows[p.name]; o[lineName(p)] = lo + (hi - lo) * Math.min(1, Math.max(0, frac)); }
  return o;
}
const keyAt = (row, d) => { const x = Math.min(row.length - 1, Math.max(0, d)), j = Math.min(row.length - 2, Math.floor(x)); return row[j] + (row[j + 1] - row[j]) * (x - j); };
/**
 * Measure first, after: the model with the fitted rows played at each preset (its breath, velocity 100), every key of
 * every model the rows go to (the carried ones too: this needs no recording), the cents each plays off its key read
 * and added to the key's correction (a sharp note: its bore made longer), twice. Returns { model: cents a key } and
 * the worst left.
 */
export function retune(desc, rows, table, opts) {
  const T = table?.keys?.TUNE;
  if (!T) return null;
  const tune = {}, models = [...desc.models, ...(desc.carry ?? [])], bad = [];
  let worst = 0;
  for (const m of models) tune[m] = [...T.keys[m]];
  for (let pass = 0; pass < 3; ++pass) {
    const notes = [];
    for (const m of models) {
      const [lo, hi] = desc.tuneRange?.[m] ?? desc.range[m] ?? desc.range[desc.models[0]];
      const op = desc.op[m] ?? desc.op[desc.models[0]];
      for (let k = lo; k <= Math.min(hi, lo + tune[m].length - 1); ++k) notes.push({ id: `${desc.modelNames[m]}-${k}-tune`, model: m, key: k, frac: (k - lo) / (hi - lo), f0: 440 * 2 ** ((k - 69) / 12), dur: 1.2, op, set: { ...rowSet(desc, rows, (k - lo) / (hi - lo)), tune: tune[m][k - lo] ?? tune[m].at(-1) }, gesture: { breath: op.pos ?? 90, vel: 100, tongue: op.cons ?? 50, attack: op.a ?? 30 } });
    }
    const f = native('features', { kind: desc.kind, sr: 44100, threads: opts.threads, cache: opts.cache, dims: [], set: {}, notes });
    worst = 0;
    if (pass === 2) {
      // (the last pass also heard as a listener would: each key rendered and its pitch found by YIN over a wide range,
      // so a note that jumped to another slot is caught, which the fitter's own pitch, near the key, cannot see)
      const dir = join(opts.cache, `tune-${process.pid}`);
      native('render', { kind: desc.kind, sr: 44100, threads: opts.threads, cache: opts.cache, dims: [], set: {}, notes }, [dir]);
      for (const n of notes) {
        const a = readAudio(readFileSync(join(dir, n.id + '.wav')));
        const S = analyse(a.data.subarray(Math.round(0.3 * a.sr), Math.round(1.1 * a.sr)), a.sr, {}).summary;
        const c = S.f0 > 0 ? 1200 * Math.log2(S.f0 / n.f0) : NaN;
        if (!(Math.abs(c) < 50)) bad.push(`${desc.modelNames[n.model]} ${n.key} (${Number.isFinite(c) ? Math.round(c) + ' c' : 'no pitch'})`);
      }
    }
    f.forEach((x, i) => {
      const n = notes[i], c = x.model.cents, lo = (desc.tuneRange?.[n.model] ?? desc.range[n.model] ?? desc.range[desc.models[0]])[0];
      if (!Number.isFinite(c) || Math.abs(c) > 150 || x.model.level < -80) { if (pass === 2) bad.push(`${desc.modelNames[n.model]} ${n.key}`); return; } // (no note: left as it was)
      if (pass < 2) tune[n.model][n.key - lo] = r1(tune[n.model][n.key - lo] + c);
      worst = Math.max(worst, Math.abs(c));
    });
    // past the range the table holds its last measured key
    for (const m of models) { const [lo, hi] = desc.tuneRange?.[m] ?? desc.range[m] ?? desc.range[desc.models[0]]; for (let d = hi - lo + 1; d < tune[m].length; ++d) tune[m][d] = tune[m][hi - lo]; }
  }
  return { tune, worst: r1(worst), bad: [...new Set(bad)] };
}

/** The gesture alone fitted to given rows (the shipped ones), so "before" is the model played as well as it can be. */
function fitGestureOnly(desc, notes, rowsOf, opts) {
  const d = [];
  for (const p of desc.params) { const [lo, hi] = rowsOf[p.name]; d.push({ param: lineName(p), at: 0, lo: lo - 1e-6, hi: lo + 1e-6, x0: lo }, { param: lineName(p), at: 1, lo: hi - 1e-6, hi: hi + 1e-6, x0: hi }); }
  const set = {};
  for (const g of desc.play) set[g.name] = g.x0;
  const job = jobFor(desc, notes, [...d.map(x => ({ ...x, at: x.at })), ...desc.play.map(g => ({ param: g.name, at: -1, lo: g.rail[0], hi: g.rail[1], log: 0, x0: g.x0 }))], { ...opts, budget: Math.max(10, Math.round(opts.budget / 6)) });
  // (the rows' dims are pinned: a range of a millionth)
  const res = native('fit', job);
  const out = {};
  for (const v of res.vals) if (v.param.startsWith('play.')) out[v.param] = r2(v.value);
  return out;
}

/** Writes the rows, rebuilds, checks the build scores as the fit did, runs the kind's tests; undoes on a failure. */
function apply(desc, rows, tune, ja, sa) {
  const path = join(root, 'tools/fit/fitted', desc.table + '.json');
  const before = readFileSync(path, 'utf8'), header = readFileSync(join(root, 'src/stellate88/FitTables.h'), 'utf8');
  const t = JSON.parse(before);
  for (const m of [...desc.models, ...(desc.carry ?? [])]) for (const p of desc.params) t.params[p.name].rows[m] = rows[p.name];
  if (tune) for (const [m, row] of Object.entries(tune)) t.keys.TUNE.keys[m] = row;
  writeFileSync(path, JSON.stringify(t, null, 1) + '\n');
  writeTables();
  const undo = why => { writeFileSync(path, before); writeFileSync(join(root, 'src/stellate88/FitTables.h'), header); buildNative(); say('  undone: ' + why); return { done: false, why }; };
  try { buildNative(); } catch (e) { return undo(`the build failed: ${e.message.split('\n')[1] ?? e.message}`); }
  // the shipped build, no values set, scores as the fit's after
  const plain = { ...ja, dims: [], set: Object.fromEntries(Object.entries(ja.set).filter(([k]) => k.startsWith('play.'))), notes: ja.notes.map(n => ({ ...n, set: {} })) };
  const s = native('eval', plain);
  if (Math.abs(s.fit - sa.fit) > 0.05 + 0.01 * sa.fit) return undo(`the build scores ${s.fit}, the fit ${sa.fit}`);
  // the kind's tests read the shipped wasm: rebuilt first (wasm/build.sh, when Emscripten is here)
  const wasm = () => spawnSync('sh', [join(root, 'wasm/build.sh')], { cwd: root, encoding: 'utf8' });
  if (desc.tests?.length && spawnSync('sh', ['-c', 'command -v em++'], { encoding: 'utf8' }).status === 0) {
    const w = wasm();
    if (w.status !== 0) return undo('the wasm build failed');
  }
  for (const cmd of desc.tests ?? []) {
    say('  ' + cmd.join(' '));
    const r = spawnSync(cmd[0], cmd.slice(1), { cwd: root, encoding: 'utf8', env: { ...process.env, SOFT: '' } });
    if (r.status !== 0) { const u = undo(`${cmd.join(' ')} failed: ${(r.stdout + r.stderr).split('\n').filter(l => /FAIL|Error|assert/i.test(l)).slice(0, 4).join(' | ')}`); if (desc.tests?.length) wasm(); return u; }
  }
  return { done: true };
}

export function markdown(R) {
  const L = [];
  L.push(`# THE FIT: ${R.instrument}`, '', `${R.when}, ${R.seconds} s. Recordings: ${R.ref}.`, '');
  L.push(`**${R.accepted ? 'Accepted' : 'Rejected'}.** ${R.reasons.length ? R.reasons.join('. ') + '.' : ''}`, '');
  if (R.applied) L.push(R.applied.done ? 'Applied: the values written, the build rebuilt and its tests passed.' : `Not applied, the old values kept: ${R.applied.why}.`, '');
  L.push(`Loss (lower is better): fitted notes ${R.loss.before.fit} to ${R.loss.after.fit}, held-out notes ${R.loss.before.held} to ${R.loss.after.held}.`, '');
  L.push(`Notes: ${R.notes.fit.length} fitted, ${R.notes.held.length} held out (${R.notes.held.join(', ')}).`, '');
  L.push(`Search: ${R.search.dims} dimensions, ${R.search.evals} candidates, ${R.search.runs} runs, ${R.search.seconds} s. CPU: ${R.cpu.before} to ${R.cpu.after} ns a sample (bound ${R.cpu.bound ?? 'none'}).`, '');
  L.push(`Measured first: the recordings sit ${R.measured.recordedCents} c off the keys (the worst ${R.measured.recordedCentsSpread} c). Solved alone and held: ${Object.entries(R.solvedFirst).map(([k, v]) => `${k} ${v}`).join(', ') || 'nothing'}.`, '');
  L.push('## Checks, by size of miss (miss over 1 fails)', '', '| check | before | after | miss before | miss after |', '|---|---|---|---|---|');
  for (const c of R.checks) L.push(`| ${c.pass ? '' : 'FAIL '}${c.name} | ${c.before} | ${c.after} | ${c.missBefore} | ${c.miss} |`);
  L.push('', '## What the fit could not fix', '', 'Harmonics against the recordings after the fit (median dB, model less recording, by dynamic and band):', '');
  for (const r of R.residuals.slice(0, 12)) L.push(`- ${r.where}: ${r.dB > 0 ? '+' : ''}${r.dB} dB (${r.n} harmonics)`);
  L.push('', R.atRail.length ? 'Values the search pushed against their guard rails (the model wants more than the physics allows here: a missing part):' : 'No value ended at its guard rail.', '');
  for (const a of R.atRail) L.push(`- ${a}`);
  L.push('', '## Values', '', '| value | before | after |', '|---|---|---|');
  for (const [k, v] of Object.entries(R.rowsAfter)) L.push(`| ${k} | ${R.rowsBefore[k].join(' .. ')} | ${v.join(' .. ')} |`);
  L.push('', `Gesture (how the recordings were played, fitted, not shipped): before ${JSON.stringify(R.gesture.before)}, after ${JSON.stringify(R.gesture.after)}.`, '');
  return L.join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  run(process.argv.slice(2)).catch(e => { console.error(e.message); process.exit(1); });
}
