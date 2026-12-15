// MODEL GRAND against every row of docs/PIANO.md's TARGETS, key by key: what each reads, its target and tolerance,
// and whether it is in. The loop for fitting Piano.cpp's tables: change a table, rebuild the wasm (sh wasm/build.sh),
// run this. Not a test (tests/piano-model.test.mjs holds what is reached); a measure, through the shipped wasm.
//
//   node tools/piano_targets.mjs [--only level,bright,centroid,attack,decay,beat,knock,B,release] [--preset NAME] [--json OUT]
//
// Velocity 32 is read as WARM GRAND's v2 and 127 as its v4, as docs/PIANO.md does (the recordings' velocities are not
// known: section 2).
import { writeFileSync } from 'node:fs';
import { analyse, renderNote } from './piano_measure.mjs';

const args = process.argv.slice(2), opt = {};
for (let i = 0; i < args.length; ++i) if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[i + 1] && !args[i + 1].startsWith('--') ? args[++i] : true;
const PRESET = opt.preset ?? 'MODEL GRAND', ONLY = opt.only ? new Set(String(opt.only).split(',')) : null;
const want = g => !ONLY || ONLY.has(g);
const cache = new Map();
async function note(key, vel, seconds = 2, release = null) {
  const k = [key, vel, seconds, release].join(':');
  if (!cache.has(k)) { const { x, rate } = await renderNote(PRESET, key, vel, seconds, release); cache.set(k, analyse(x, rate, { key, release })); }
  return cache.get(k);
}
const rows = [];
let misses = 0;
function check(group, where, value, lo, hi, target, unit = '') {
  const ok = value != null && Number.isFinite(value) && value >= lo && value <= hi;
  if (!ok) ++misses;
  const v = value == null || !Number.isFinite(value) ? '-' : Math.abs(value) < 0.01 ? value.toExponential(2) : value.toFixed(2);
  rows.push({ group, where, value, lo, hi, target, ok });
  console.log(`${ok ? 'ok  ' : 'MISS'} ${group.padEnd(22)} ${String(where).padEnd(10)} ${v.padStart(9)}${unit.padEnd(6)} target ${target} [${lo < -1e9 ? '-inf' : +lo.toPrecision(3)}, ${hi > 1e9 ? 'inf' : +hi.toPrecision(3)}]`);
}
const band = (r, b) => r.bandsDb['4000-16000'];
const p = (r, n) => r.partials.find(q => q.n === n);

if (want('B')) for (const [key, B, tol] of [[24, 1.8e-4, 1.5], [36, 1.4e-4, 1.5], [48, 1.9e-4, 1.3], [58, 2.4e-4, 1.3], [70, 6.9e-4, 1.3], [84, 2.6e-3, 1.3], [93, 8e-3, 2], [105, 2e-2, 2]])
  check('B', key, (await note(key, 127)).B, B / tol, B * tol, B.toExponential(1));
// level span (peak, v32 to v127): 16 to 25 dB, 4 dB either way
if (want('level')) for (const key of [21, 24, 36, 48, 58, 70, 84, 93, 105])
  check('level span', key, (await note(key, 127)).peakDbfs - (await note(key, 32)).peakDbfs, 12, 29, '16 to 25 dB', ' dB');
// the 4-16 kHz share's rise a dB of level: 1.3 to 1.7 to C6, 0.6 to 0.8 at A6, A7; 0.3 either way
if (want('bright')) for (const key of [21, 24, 36, 48, 58, 70, 84, 93, 105]) {
  const s = await note(key, 32), l = await note(key, 127), top = key >= 90;
  check('treble share dB/dB', key, (band(l) - band(s)) / (l.peakDbfs - s.peakDbfs), top ? 0.3 : 1.0, top ? 1.1 : 2.0, top ? '0.6 to 0.8' : '1.3 to 1.7');
}
// the centroid's rise v32 to v127: x2.1 to x2.5 to A#4, x1.8 at C6, x1.35 at A6, A7 (25%); and soft at 58, 570 Hz
if (want('centroid')) {
  for (const [key, lo, hi] of [[24, 2.1, 2.5], [36, 2.1, 2.5], [48, 2.1, 2.5], [58, 2.1, 2.5], [70, 2.1, 2.5], [84, 1.8, 1.8], [93, 1.35, 1.35], [105, 1.35, 1.35]])
    check('centroid rise', key, (await note(key, 127)).centroidHz / (await note(key, 32)).centroidHz, lo * 0.75, hi * 1.25, lo === hi ? 'x' + lo : `x${lo} to x${hi}`);
  check('centroid soft', 58, (await note(58, 32)).centroidHz, 570 * 0.75, 570 * 1.25, '570 Hz', ' Hz');
}
// attack 10 to 90%, velocity 127: 3.5 to 11 ms through the middle and treble (50%), about 22 ms at C2
if (want('attack')) {
  for (const key of [58, 70, 84, 93, 105]) check('attack', key, (await note(key, 127)).attackMs, 1.75, 16.5, '3.5 to 11 ms', ' ms');
  check('attack', 36, (await note(36, 127)).attackMs, 11, 33, '22 ms', ' ms');
}
// partial 1's early (to 0.3 s) and second stage (0.3 to 1 s), velocity 127: 30% and 40%
if (want('decay')) for (const [key, e, m] of [[84, -54, -14], [93, -118, -39], [105, -127, -29]]) {
  const r = p(await note(key, 127), 1);
  check('p1 early', key, r?.early, e * 1.3, e * 0.7, e + ' dB/s', ' dB/s');
  check('p1 second stage', key, r?.mid, m * 1.4, m * 0.6, m + ' dB/s', ' dB/s');
}
// unison beats on partial 1, read over 2 s as the recordings are: 1 to 1.6 Hz at A#3 to C6 (30%), 7 to 14 dB deep
// (4 dB); 2 to 4 Hz at A6, A7 (40%)
if (want('beat')) {
  for (const key of [58, 70, 84]) {
    const b = p(await note(key, 127), 1)?.beat;
    check('p1 beat rate', key, b?.hz, 0.7, 2.1, '1 to 1.6 Hz', ' Hz');
    check('p1 beat depth', key, b?.depthDb, 3, 18, '7 to 14 dB', ' dB');
  }
  for (const key of [93, 105]) check('p1 beat rate', key, p(await note(key, 127), 1)?.beat?.hz, 1.2, 5.6, '2 to 4 Hz', ' Hz');
}
// knock in the first 50 ms, velocity 127: -11 to -18 dB through the bass and middle, -6 at C5 to C6, 0 at A7 (4 dB)
if (want('knock')) {
  for (const key of [24, 36, 48, 58, 70]) check('knock', key, (await note(key, 127)).knock?.knockDb, -22, -7, '-11 to -18 dB', ' dB');
  check('knock', 84, (await note(84, 127)).knock?.knockDb, -10, -2, '-6 dB', ' dB');
  check('knock', 105, (await note(105, 127)).knock?.knockDb, -4, 4, '0 dB', ' dB');
  const s = (await note(24, 64)).knock?.knockDb, l = (await note(24, 127)).knock?.knockDb;
  check('knock rises, bass', 24, l - s, 3, 60, 'rises (-31 to -18)', ' dB');
}
// key up at 1 s, velocity 96: slower in the bass, none from 90 up (open: no recordings; the shape only)
if (want('release')) {
  let last = -Infinity;
  for (const key of [21, 45, 60, 81]) {
    const r = await note(key, 96, 2, 1);
    check('key up dB/s', key, r.release?.broadbandDbPerS, -400, Math.min(-10, last === -Infinity ? -10 : 0), 'falls', ' dB/s');
  }
  // the top keys have no dampers: 0.3 to 0.8 s after key up, the level of the same note held
  const rms = (x, a, b) => { let s = 0; for (let i = Math.round(a * 48000); i < Math.round(b * 48000); ++i) s += x[i] * x[i]; return Math.sqrt(s); };
  for (const key of [93, 105]) {
    const up = await renderNote(PRESET, key, 96, 2, 1), held = await renderNote(PRESET, key, 96, 2);
    check('undamped: key up re held', key, 20 * Math.log10(rms(up.x, 1.3, 1.8) / rms(held.x, 1.3, 1.8)), -1, 1, 'as held', ' dB');
  }
}
console.log(`\n${rows.length - misses} of ${rows.length} in (${PRESET})`);
if (opt.json && opt.json !== true) writeFileSync(opt.json, JSON.stringify(rows, null, 1));
