// Fit MODEL GRAND (src/stellate88/Piano.cpp) to the recorded concert grand, key by key, then smooth the fitted physics
// across the keyboard into Piano.cpp's tables (docs/PIANO.md 9). The machine learning a physical model suits: no
// gradients, a CMA-ES a key (tools/piano_fit.cpp, native) over the hammer, the felt, the strike point, the losses, the
// unison, the board and the knock, with one hammer speed a take, pp, mf and ff fitted together against a perceptual
// loss; then a smoothing spline a parameter across the keys, so the 88 keys stay one instrument. The Eb and Gb keys are
// held out: they are never fitted, and their loss under the smoothed tables says whether the fit generalises.
//
//   node tools/piano_measure.mjs --ref DIR                         first: the takes' notes, f0 and B into the survey
//   node tools/piano_fit.mjs --ref DIR --eval --tag before          every key's loss with the tables as built
//   node tools/piano_fit.mjs --ref DIR --fit [--gens 90] [--budget S] [--jobs N] [--keys 24,60] [--start TAG] [--tag fit]
//                                                                  the CMA-ES, a key a process, its candidates on threads
//   node tools/piano_fit.mjs --smooth [--write] [--from TAG]        the spline; --write puts the tables in Piano.cpp
//   node tools/piano_fit.mjs --ref DIR --eval --tag T; --balance T  GAIN from the takes' peaks against an eval's
//   node tools/piano_fit.mjs --ref DIR --eval --tag after           (after a rebuild) the loss with the new tables
//   node tools/piano_fit.mjs --report [--fitted fit3]               before, fitted, after, held out: docs/PIANO.md 9
//
// The tables in Piano.cpp came from: --fit (90 generations from the old tables), --smooth --from fit --write, then a
// second fit pulled toward those smoothed tables, --fit --prior 30 --sigma0 0.1 --free tilt --gens 60 --tag fit3,
// --smooth --from fit3 --write, KNOCK above 90 held by hand (its comment), --eval --tag pre; --balance pre. --tool
// FILE evaluates with another build of piano_fit (the old tables: Piano.cpp from git, built as build() below).
//
// DIR is the recorded grand's folder (Piano.<pp|mf|ff>.<note>.aiff; outside the repository, never committed). Work
// files go to build/piano-fit/ (git ignores build*/); the takes' features are kept in DIR/../piano-fit-cache (--cache
// DIR to move it, --cache none for none), so only the first run reads the AIFFs.
// The fit's speed (docs/PIANO.md, THE FIT, FASTER): the ring past 1.6 s is the voice's modes summed in closed form, not
// rendered (--exact renders every sample, as before); every key runs at once, each scoring its generation's candidates
// on threads, --jobs in all (default: this machine's cores). --budget S gives each key S seconds: after its --gens
// generations (or earlier, once it stalls) it restarts, BIPOP, until the time is up. --start TAG starts each key from an
// earlier fit's physics (the nearest key's where TAG has none), not the tables. A fit of the 19 keys, 90 generations,
// takes about 23 s on 20 cores (5.5 minutes before); an eval of all 24 a few seconds.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2), opt = {};
for (let i = 0; i < args.length; ++i) if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[i + 1] && !args[i + 1].startsWith('--') ? args[++i] : true;
const OUT = join(ROOT, 'build/piano-fit'), TOOL = resolve(ROOT, opt.tool ?? 'build/piano_fit'); // (--tool: another build of it, as the tables were before)
const CORES = +(opt.jobs ?? availableParallelism());
mkdirSync(OUT, { recursive: true });

export let HELD_OUT = [39, 54, 63, 78, 87];             // Eb2, Gb3, Eb4, Gb5, Eb6: never fitted
export const VEL = { pp: 33, mf: 80, ff: 112 };         // the velocities the dynamics are played at (MIDI's usual marks)
// (PROFILES, docs/PIANO.md 9.14: --survey FILE --source NAME read another grand's survey, made by tools/piano_profile.mjs;
// --profile NAME fits, renders and writes that profile's tables in src/stellate88/PianoProfiles.h. Its held-out keys
// are every fifth of its keys from the third: the reference grand's five are its own)
const SURVEY = opt.source ?? 'REF GRAND (recorded concert grand, pp mf ff)';
const SURVEY_FILE = opt.survey ? resolve(opt.survey) : join(ROOT, 'docs/piano-survey.json');
export const PROFILES = { ref: 0, second_grand: 1, third_grand: 2 };
const PROFILE = opt.profile && opt.profile !== true ? String(opt.profile) : null;
if (PROFILE && !(PROFILE in PROFILES)) throw new Error('--profile: one of ' + Object.keys(PROFILES).join(', '));

function build() {
  execFileSync('c++', ['-std=c++17', '-O2', '-pthread', '-DPIANO_FIT', '-Isrc/stellate88', '-Ithird_party/musl-math', 'tools/piano_fit.cpp', 'src/stellate88/Piano.cpp',
    'build/libs88_engine.a', 'build/libs88_musl_math.a', ...(process.platform === 'darwin' ? ['-framework', 'Accelerate'] : []), '-o', TOOL], { cwd: ROOT, stdio: 'inherit' });
}

// ---- the takes, a job a key ----------------------------------------------------------------------------------------
// B: two exponentials in the key (Rigaud, David and Daudet's form), least squares in the logarithm, by Nelder and Mead
export function fitBCurve(pts) {
  const f = (c, k) => Math.exp(c[0] + c[1] * (k - 69)) + Math.exp(c[2] + c[3] * (k - 69));
  const err = c => pts.reduce((s, [k, B]) => s + Math.log(f(c, k) / B) ** 2, 0);
  let simplex = [[-7.54, 0.104, -9.56, -0.02]];
  for (let i = 0; i < 4; ++i) { const c = simplex[0].slice(); c[i] += i % 2 ? 0.02 : 0.5; simplex.push(c); }
  for (let it = 0; it < 4000; ++it) {
    simplex.sort((a, b) => err(a) - err(b));
    const n = 4, cen = Array(n).fill(0);
    for (let i = 0; i < n; ++i) for (let j = 0; j < n; ++j) cen[j] += simplex[i][j] / n;
    const at = t => cen.map((c, j) => c + t * (simplex[n][j] - c));
    const r = at(-1), er = err(r);
    if (er < err(simplex[0])) { const e = at(-2); simplex[n] = err(e) < er ? e : r; }
    else if (er < err(simplex[n - 1])) simplex[n] = r;
    else { const c = at(0.5); if (err(c) < err(simplex[n])) simplex[n] = c; else for (let i = 1; i <= n; ++i) simplex[i] = simplex[i].map((v, j) => simplex[0][j] + 0.5 * (v - simplex[0][j])); }
  }
  simplex.sort((a, b) => err(a) - err(b));
  return { c: simplex[0], rms: Math.sqrt(err(simplex[0]) / pts.length), B: k => f(simplex[0], k) };
}

export function jobs(dir) {
  const survey = JSON.parse(readFileSync(SURVEY_FILE, 'utf8')).sources[SURVEY];
  if (!survey) throw new Error('no ' + SURVEY + ' in ' + SURVEY_FILE + ': run node tools/piano_measure.mjs --ref DIR first');
  if (opt.source) { const ks = [...new Set(survey.map(t => t.key))].sort((a, b) => a - b); HELD_OUT = ks.filter((k, i) => i % 5 === 2); }
  const byKey = new Map();
  for (const t of survey) {
    const list = byKey.get(t.key) ?? [];
    const same = list.findIndex(u => u.dyn === t.dyn);
    if (same >= 0) { if (list[same].named !== t.key && t.named === t.key) list[same] = t; } // (two takes of one dynamic: the one named for its note)
    else list.push(t);
    byKey.set(t.key, list);
  }
  // B where the loudest take's fit was good (to C7: above it the partials are too few), the curve elsewhere
  const pts = [];
  for (const [key, list] of byKey) { const t = list.at(-1); if (t.B > 0 && t.fitRmsCents != null && t.fitRmsCents < 3 && key < 96) pts.push([key, t.B]); }
  const curve = fitBCurve(pts);
  const out = [];
  for (const [key, list] of [...byKey].sort((a, b) => a[0] - b[0])) {
    const t = list.at(-1), measured = pts.find(p => p[0] === key);
    const B = measured ? measured[1] : curve.B(key);
    // the tuning: where B was measured, partial 1 on the fitted curve (so the partials above fall where the
    // recording's do); elsewhere partial 1 as found (the loudest take's, then any)
    const p1c = list.map(u => u.p1Cents).filter(c => c != null && Math.abs(c) < 100).at(-1);
    const cents = measured ? 1200 * Math.log2(t.f0 * Math.sqrt(1 + B) / (440 * 2 ** ((key - 69) / 12))) : p1c ?? 0;
    out.push({ key, B, cents, measuredB: !!measured, held: HELD_OUT.includes(key), takes: list.map(u => ({ dyn: u.dyn, vel: VEL[u.dyn] / 127, file: join(dir, u.file) })) });
  }
  return { jobs: out, curve };
}
// the cache of the takes' features: beside the recordings' folder, never in the repository
const CACHE = opt.cache === 'none' ? null : opt.cache ? resolve(opt.cache) : opt.ref ? join(dirname(resolve(opt.ref)), 'piano-fit-cache') : null;
// a warm start: the physics and speeds of an earlier fit (the nearest fitted key's where that key was not fitted)
function startOf(j) {
  if (!opt.start) return [];
  const prev = JSON.parse(readFileSync(join(OUT, opt.start + '.json'), 'utf8')).filter(r => r.phys && !r.held);
  if (!prev.length) return [];
  const near = prev.reduce((a, r) => Math.abs(r.key - j.key) < Math.abs(a.key - j.key) ? r : a);
  const lines = Object.entries(near.phys).map(([k, v]) => `start ${k} ${v}`);
  j.takes.forEach((t, i) => { const u = near.takes.find(q => q.dyn === t.dyn); if (u && near.key === j.key) lines.push(`start speed${i} ${u.speed}`); });
  return lines;
}
function jobText(j, sets = {}, threads = 1) {
  return [`key ${j.key}`, `cents ${j.cents.toFixed(3)}`, `B ${j.B.toExponential(4)}`, ...(PROFILE ? [`profile ${PROFILES[PROFILE]}`] : []), ...(opt.prior ? [`prior ${opt.prior}`, `sigma0 ${opt.sigma0 ?? 0.1}`] : []), ...(opt.free ? [`free ${opt.free}`] : []), ...(opt.fix ? [`fix ${opt.fix}`] : []), ...j.takes.map(t => `take ${t.dyn} ${t.vel.toFixed(5)} ${t.file}`),
    ...Object.entries(sets).map(([k, v]) => `set ${k} ${v}`), ...(CACHE ? [`cache ${CACHE}`] : []), `threads ${threads}`, ...(opt.budget ? [`budget ${opt.budget}`] : []),
    ...(opt.exact ? ['exact 1'] : []), ...(opt.wA ? [`wA ${opt.wA}`] : []), ...(opt.wM ? [`wM ${opt.wM}`] : []), ...startOf(j)].join('\n') + '\n';
}

// runs `piano_fit what job` for each job, `n` processes at a time (every key at once when the cores allow); each
// prints one JSON line. A fit's process scores its candidates on as many threads as its population (14 to 16), or the
// cores: more threads than cores in all, so that as the quick keys finish the slow ones take up their cores
async function pool(list, what, extra = [], n = CORES) {
  const results = [];
  let next = 0;
  const threads = what === 'fit' ? Math.max(1, Math.min(16, CORES)) : 1;
  async function worker() {
    while (next < list.length) {
      const j = list[next++], file = join(OUT, `key${j.key}${PROFILE ? "-" + PROFILE : ""}.job`);
      writeFileSync(file, jobText(j, {}, threads));
      const line = await new Promise((resolve, reject) => {
        const p = spawn(TOOL, [what, file, ...extra]);
        let s = '';
        p.stdout.on('data', d => { s += d; });
        p.stderr.on('data', d => process.stderr.write(d));
        p.on('close', code => code ? reject(new Error(`piano_fit ${what} ${j.key}: exit ${code}`)) : resolve(s.trim()));
      });
      const r = JSON.parse(line);
      r.held = j.held;
      results.push(r);
      console.log(`key ${String(j.key).padStart(3)}${j.held ? ' (held out)' : ''}: ${what} loss ${r.loss.toFixed(2)}${what === 'fit' ? ` from ${r.before.toFixed(2)} (${r.evals} evaluations)` : ''}`);
    }
  }
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, worker));
  return results.sort((a, b) => a.key - b.key);
}

// ---- the smoothing: a linear spline on fixed knots, least squares with a penalty on its second differences ------------
// Each parameter in the units it is searched in (the logarithm for the ones that span decades), each key weighted
// one (none where the parameter does nothing: a single string's unison, a dynamic a key has no take of)
export const KNOTS = [21, 28, 36, 45, 54, 63, 72, 81, 90, 99, 108];
export function spline(pts, lambda = 1, knots = KNOTS) {
  const m = knots.length, A = Array.from({ length: m }, () => Array(m).fill(0)), b = Array(m).fill(0);
  const hat = (k) => { const w = Array(m).fill(0); if (k <= knots[0]) w[0] = 1; else if (k >= knots[m - 1]) w[m - 1] = 1; else { const i = knots.findIndex((x, j) => k >= x && k <= knots[j + 1]); const u = (k - knots[i]) / (knots[i + 1] - knots[i]); w[i] = 1 - u; w[i + 1] = u; } return w; };
  for (const [k, y, wt = 1] of pts) { const h = hat(k); for (let i = 0; i < m; ++i) { b[i] += wt * h[i] * y; for (let j = 0; j < m; ++j) A[i][j] += wt * h[i] * h[j]; } }
  for (let i = 1; i < m - 1; ++i) { const d = [i - 1, i, i + 1], c = [1, -2, 1]; for (let a = 0; a < 3; ++a) for (let z = 0; z < 3; ++z) A[d[a]][d[z]] += lambda * c[a] * c[z]; }
  for (let i = 0; i < m; ++i) A[i][i] += 1e-6;
  // Gauss
  for (let i = 0; i < m; ++i) {
    let p = i; for (let r = i + 1; r < m; ++r) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
    for (let r = i + 1; r < m; ++r) { const f = A[r][i] / A[i][i]; for (let c = i; c < m; ++c) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; }
  }
  const c = Array(m).fill(0);
  for (let i = m - 1; i >= 0; --i) { let s = b[i]; for (let j = i + 1; j < m; ++j) s -= A[i][j] * c[j]; c[i] = s / A[i][i]; }
  return { knots, c, at: k => hat(k).reduce((s, w, i) => s + w * c[i], 0) };
}

// what each fitted value becomes: its table in Piano.cpp, lin or expo, the table's units, smoothed in the log or not
const TABLES = [
  { phys: 'Mh', table: 'HAMMER_G', expo: true, scale: 1e3, digits: 3 },
  { phys: 'F1', table: 'FELT_F1', expo: false, digits: 3 },
  { phys: 'p', table: 'FELT_P', expo: false, digits: 3 },
  { phys: 'mu', table: 'FELT_MU', expo: false, digits: 3, min: 0 },
  { phys: 'x0', table: 'STRIKE_AT', expo: false, digits: 4 },
  { phys: 'sigma', table: 'SIGMA', expo: true, digits: 3 },
  { phys: 'b3', table: 'B3', expo: true, digits: 3 },
  { phys: 'eps', table: 'EPS', expo: true, digits: 3 },
  { phys: 'detune', table: 'DETUNE', expo: true, digits: 3, from: 31 },    // (one string below 31: no unison)
  { phys: 'horiz', table: 'HORIZ', expo: false, digits: 3 , min: 0 },
  { phys: 'uneven', table: 'UNEVEN', expo: false, digits: 3, from: 31 , min: 0 },
  { phys: 'knock', table: 'KNOCK', expo: true, digits: 3 },
  { phys: 'board', table: 'BOARD', expo: false, digits: 3 , min: 0 },
  { phys: 'epsX', table: 'EPS_X', expo: false, digits: 3, min: 0 },
  { phys: 'hloss', table: 'HLOSS', expo: true, digits: 3 },
  { phys: 'hdetune', table: 'HDETUNE', expo: true, digits: 3 },
  { phys: 'bloom', table: 'BLOOM', expo: false, digits: 3 , min: 0 },
  { phys: 'epsTilt', table: 'EPS_TILT', expo: false, digits: 3 },
  { phys: 'bloomMs', table: 'BLOOM_MS', expo: true, digits: 3 },
  { phys: 'epsXq', table: 'EPS_XQ', expo: false, digits: 3 },
  { phys: 'phantom', table: 'PHANTOM', expo: true, digits: 3 },
  { phys: 'radHz', table: 'RADIATE_HZ', expo: true, digits: 3 },
];

export function smooth(fits, lambda = +(opt.lambda ?? 2)) {
  const tables = {};
  const fmt = (v, d) => +v.toPrecision(d);
  for (const T of TABLES) {
    const pts = fits.filter(f => !f.held && f.key >= (T.from ?? 0)).map(f => [f.key, T.expo ? Math.log(f.phys[T.phys] * (T.scale ?? 1)) : f.phys[T.phys] * (T.scale ?? 1)]);
    const s = spline(pts, lambda);
    tables[T.table] = { expo: T.expo, knots: KNOTS.map(k => [k, fmt(Math.max(T.min ?? -Infinity, T.expo ? Math.exp(s.at(k)) : s.at(k)), T.digits)]) };
  }
  // the hammer's speed at each dynamic (the logarithm), and the gain a key (dB): the recording's balance
  for (const dyn of ['pp', 'mf', 'ff']) {
    const pts = [];
    for (const f of fits) if (!f.held) for (const t of f.takes) if (t.dyn === dyn) pts.push([f.key, Math.log(t.speed)]);
    const s = spline(pts, lambda);
    tables['SPEED_' + dyn.toUpperCase()] = { expo: true, knots: KNOTS.map(k => [k, fmt(Math.exp(s.at(k)), 3)]) };
  }
  const g = spline(fits.filter(f => !f.held).map(f => [f.key, f.gain]), lambda);
  tables.GAIN_DB = { expo: false, knots: KNOTS.map(k => [k, fmt(g.at(k), 3)]) };
  return tables;
}

// the tables into Piano.cpp: each `const Knot NAME[] = { ... };` line replaced; GAIN from GAIN_DB, relative to C3
export function writeTables(tables, profile = PROFILE) {
  if (profile && profile !== 'ref') return writeProfile(tables, profile);
  const file = join(ROOT, 'src/stellate88/Piano.cpp');
  let src = readFileSync(file, 'utf8');
  const knotLine = (name, knots) => `const Knot ${name}[] = { ${knots.map(([k, v]) => `{ ${k}, ${v} }`).join(', ')} };`;
  const all = { ...tables };
  if (tables.GAIN_DB) { // (absent when --tables leaves it out)
    const g48 = spline(tables.GAIN_DB.knots, 0).at(48);
    all.GAIN = { knots: tables.GAIN_DB.knots.map(([k, v]) => [k, +(10 ** ((v - g48) / 20)).toPrecision(3)]) };
    delete all.GAIN_DB;
  }
  for (const [name, t] of Object.entries(all)) {
    const re = new RegExp(`const Knot ${name}\\[\\] = \\{[^;]*\\};`);
    if (!re.test(src)) throw new Error('no table ' + name + ' in Piano.cpp');
    src = src.replace(re, knotLine(name, t.knots));
  }
  writeFileSync(file, src);
}

// (PROFILES) a profile's tables: its namespace in PianoProfiles.h, each table replaced or added before its PROFILE line;
// GAIN from GAIN_DB as for the reference grand; BC (its B curve) and any other table given as { knots } or { values }
export function profileBlock(src, profile) {
  const a = src.indexOf(`namespace ${profile} {`), b = src.indexOf(`} // namespace ${profile}`);
  if (a < 0 || b < 0) throw new Error('no namespace ' + profile + ' in PianoProfiles.h');
  return [a, b];
}
export function writeProfile(tables, profile) {
  const file = join(ROOT, 'src/stellate88/PianoProfiles.h');
  let src = readFileSync(file, 'utf8');
  const [a, b] = profileBlock(src, profile);
  let block = src.slice(a, b);
  const all = { ...tables };
  if (all.GAIN_DB) {
    const g48 = spline(all.GAIN_DB.knots, 0).at(48);
    all.GAIN = { knots: all.GAIN_DB.knots.map(([k, v]) => [k, +(10 ** ((v - g48) / 20)).toPrecision(3)]) };
    delete all.GAIN_DB;
  }
  for (const [name, t] of Object.entries(all)) {
    const line = t.values ? `constexpr double ${name}[${t.values.length}] = { ${t.values.join(', ')} };` : `const Knot ${name}[] = { ${t.knots.map(([k, v]) => `{ ${k}, ${v} }`).join(', ')} };`;
    const re = t.values ? new RegExp(`constexpr double ${name}\\[\\d+\\] = \\{[^;]*\\};`) : new RegExp(`const Knot ${name}\\[\\] = \\{[^;]*\\};`);
    if (re.test(block)) block = block.replace(re, line);
    else block = block.replace('const Profile PROFILE', line + '\nconst Profile PROFILE');
  }
  writeFileSync(file, src.slice(0, a) + block + src.slice(b));
}
// a table as written: the reference grand's in Piano.cpp, or the profile's own (the reference grand's where it has none)
export function readTable(name, profile = PROFILE) {
  const re = new RegExp(`const Knot ${name}\\[\\] = \\{([^;]*)\\};`);
  let m = null;
  if (profile && profile !== 'ref') { const src = readFileSync(join(ROOT, 'src/stellate88/PianoProfiles.h'), 'utf8'), [a, b] = profileBlock(src, profile); m = re.exec(src.slice(a, b)); }
  m ??= re.exec(readFileSync(join(ROOT, 'src/stellate88/Piano.cpp'), 'utf8'));
  return [...m[1].matchAll(/\{ ([\d.]+), ([\d.e+-]+) \}/g)].map(q => [+q[1], +q[2]]);
}

// ---- the balance: GAIN from the takes' peaks -------------------------------------------------------------------------
// The fit's gain a key is weakly held at the top (pp there is near the room's noise, and the loss moves little with
// the level), so the keys' balance is set apart: each key's recorded peak less the model's (an eval's, with the tables
// as built), the mean over its takes, smoothed, and GAIN multiplied by it, C3 (48) kept at its level
function balance(tag) {
  const ev = JSON.parse(readFileSync(join(OUT, tag + '.json'), 'utf8'));
  const pts = ev.filter(r => !r.held).map(r => [r.key, r.takes.reduce((s, t) => s + t.recPeak - t.peak, 0) / r.takes.length]);
  // (PROFILES: a profile has no LOUD_TOP of its own. The reference grand's rule is put in the balance instead: where the
  // recording's top falls more than 6 dB under its middle (C4's peak), half the fall past 6 dB is given back)
  const prof = PROFILE && PROFILE !== 'ref';
  if (prof) {
    const rec = spline(ev.filter(r => !r.held).map(r => [r.key, r.takes.reduce((s, t) => s + t.recPeak, 0) / r.takes.length]), +(opt.lambda ?? 2)), r60 = rec.at(60);
    for (const p of pts) { const r = rec.at(p[0]) - r60; if (r < -6) p[1] += -(r + 6) / 2; }
  }
  const d = spline(pts, +(opt.lambda ?? 2)), d48 = d.at(48);
  const knots = readTable('GAIN');
  const at = k => { for (let i = 1; i < knots.length; ++i) if (k <= knots[i][0]) { const [a, va] = knots[i - 1], [b, vb] = knots[i]; return va * (vb / va) ** ((k - a) / (b - a)); } return knots.at(-1)[1]; };
  const g48 = at(48);
  const out = KNOTS.map(k => [k, +(at(k) / g48 * 10 ** ((d.at(k) - d48) / 20)).toPrecision(3)]);
  for (const [k, v] of pts) console.log(`key ${k}: recording less model ${v.toFixed(1)} dB, spline ${d.at(k).toFixed(1)}`);
  console.log('GAIN', out.map(([k, v]) => `${k}:${v}`).join(' '));
  if (prof) return writeProfile({ GAIN: { knots: out } }, PROFILE);
  const file = join(ROOT, 'src/stellate88/Piano.cpp');
  let src = readFileSync(file, 'utf8');
  src = src.replace(/const Knot GAIN\[\] = \{([^;]*)\};/, `const Knot GAIN[] = { ${out.map(([k, v]) => `{ ${k}, ${v} }`).join(', ')} };`);
  writeFileSync(file, src);
}

// ---- the report ------------------------------------------------------------------------------------------------------
function report() {
  const read = tag => existsSync(join(OUT, tag + '.json')) ? JSON.parse(readFileSync(join(OUT, tag + '.json'), 'utf8')) : [];
  const before = read('before'), fit = read(opt.fitted ?? 'fit3'), after = read('after');
  const by = (l, k) => l.find(r => r.key === k);
  const keys = [...new Set([...before, ...after].map(r => r.key))].sort((a, b) => a - b);
  console.log('key  held  before   fitted   after    (after: S L D A by take)');
  const sum = { fit: [0, 0], held: [0, 0], fitB: [0, 0], heldB: [0, 0], fitF: [0, 0] };
  for (const k of keys) {
    const b = by(before, k), f = by(fit, k), a = by(after, k), held = HELD_OUT.includes(k);
    console.log(`${String(k).padStart(3)}  ${held ? 'yes ' : '    '}  ${(b?.loss ?? NaN).toFixed(2).padStart(6)}   ${(f?.loss ?? NaN).toFixed(2).padStart(6)}   ${(a?.loss ?? NaN).toFixed(2).padStart(6)}   ${(a?.takes ?? []).map(t => `${t.dyn} ${t.S.toFixed(1)}/${t.L.toFixed(1)}/${t.D.toFixed(1)}/${t.A.toFixed(1)}`).join('  ')}`);
    const s = held ? sum.held : sum.fit, sb = held ? sum.heldB : sum.fitB;
    if (a) { s[0] += a.loss; s[1]++; }
    if (b) { sb[0] += b.loss; sb[1]++; }
    if (f) { sum.fitF[0] += f.loss; sum.fitF[1]++; }
  }
  const m = ([s, n]) => (n ? s / n : NaN).toFixed(2);
  console.log(`mean, fitted keys: before ${m(sum.fitB)}, fitted one by one ${m(sum.fitF)}, smoothed tables ${m(sum.fit)}`);
  console.log(`mean, held-out keys: before ${m(sum.heldB)}, smoothed tables ${m(sum.held)}`);
}

// ---- command line --------------------------------------------------------------------------------------------------
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const keysWanted = opt.keys ? new Set(String(opt.keys).split(',').map(Number)) : null;
  if (opt.fit || opt.eval) {
    if (!opt.ref) throw new Error('--ref DIR: the recorded grand');
    if (!opt['no-build']) build();
    const { jobs: all, curve } = jobs(opt.ref);
    console.log(`B curve: exp(${curve.c[0].toFixed(3)} + ${curve.c[1].toFixed(4)} (k - 69)) + exp(${curve.c[2].toFixed(3)} + ${curve.c[3].toFixed(4)} (k - 69)), rms ${curve.rms.toFixed(3)} in ln B`);
    writeFileSync(join(OUT, 'bcurve.json'), JSON.stringify(curve.c));
    const list = all.filter(j => (!keysWanted || keysWanted.has(j.key)) && (opt.eval || !j.held));
    const t0 = Date.now();
    const res = await pool(list, opt.fit ? 'fit' : 'eval', opt.fit ? [String(opt.gens ?? 90)] : [], Math.min(CORES, list.length));
    const mean = res.filter(r => !r.held).reduce((s, r) => s + r.loss, 0) / Math.max(1, res.filter(r => !r.held).length);
    console.log(`${res.length} keys in ${((Date.now() - t0) / 1000).toFixed(1)} s, mean loss ${mean.toFixed(3)}${opt.fit ? `, ${res.reduce((s, r) => s + r.evals, 0)} evaluations` : ''}`);
    const tag = opt.tag ?? (opt.fit ? 'fit' : 'eval');
    const prev = existsSync(join(OUT, tag + '.json')) && keysWanted ? JSON.parse(readFileSync(join(OUT, tag + '.json'), 'utf8')).filter(r => !keysWanted.has(r.key)) : [];
    writeFileSync(join(OUT, tag + '.json'), JSON.stringify([...prev, ...res].sort((a, b) => a.key - b.key), null, 1));
  }
  if (opt.joint) { // the joint fit: --joint eps,horiz,... [--gens G] [--budget S] [--tag T]: those parameters for every fitted key at once
    if (!opt.ref) throw new Error('--ref DIR: the recorded grand');
    if (!opt['no-build']) build();
    const { jobs: all } = jobs(opt.ref);
    const list = all.filter(j => !j.held && (!keysWanted || keysWanted.has(j.key)));
    const lines = [];
    for (const j of list) { const f = join(OUT, `key${j.key}${PROFILE ? "-" + PROFILE : ""}.job`); writeFileSync(f, jobText(j, {}, 1)); lines.push(`job ${f}`); }
    for (const p of String(opt.joint).split(',')) lines.push(`param ${p}`);
    lines.push(`threads ${CORES}`, `sigma0 ${opt.sigma0 ?? 0.1}`, ...(opt.budget ? [`budget ${opt.budget}`] : []));
    const lf = join(OUT, PROFILE ? 'joint-' + PROFILE + '.list' : 'joint.list');
    writeFileSync(lf, lines.join('\n') + '\n');
    const t0 = Date.now();
    const out = execFileSync(TOOL, ['joint', lf, String(opt.gens ?? 200)], { maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'inherit'] }).toString();
    const res = out.trim().split('\n').map(l => JSON.parse(l));
    const mean = res.reduce((a, r) => a + r.loss, 0) / res.length;
    console.log(`joint fit of ${res.length} keys in ${((Date.now() - t0) / 1000).toFixed(1)} s: mean loss ${mean.toFixed(3)}, ${res[0]?.evals} evaluations of every key`);
    writeFileSync(join(OUT, (opt.tag ?? 'joint') + '.json'), JSON.stringify(res, null, 1));
  }
  if (opt.smooth) {
    const fits = JSON.parse(readFileSync(join(OUT, (opt.from ?? 'fit') + '.json'), 'utf8'));
    const all = smooth(fits), keep = opt.tables ? new Set(String(opt.tables).split(',')) : null; // (--tables EPS,HORIZ: only those written, 9.14)
    const tables = keep ? Object.fromEntries(Object.entries(all).filter(([n]) => keep.has(n) || keep.has(TABLES.find(t => t.table === n)?.phys))) : all;
    writeFileSync(join(OUT, 'tables.json'), JSON.stringify(tables, null, 1));
    for (const [name, t] of Object.entries(tables)) console.log(`${name.padEnd(10)} ${t.knots.map(([k, v]) => `${k}:${v}`).join(' ')}`);
    if (opt.write) writeTables(tables);
  }
  if (opt.balance) balance(opt.balance === true ? 'after' : opt.balance);
  if (opt.report) report();
}
