// MODEL GRAND against the recorded concert grand (docs/PIANO.md 5 and 9), key by key: what each reads, its target
// and tolerance, and whether it is in. The targets are the recorded grand's own numbers, read from the survey
// (docs/piano-survey.json, REF GRAND: node tools/piano_measure.mjs --ref DIR), so the recordings themselves are not
// needed here. Not a test (tests/piano-model.test.mjs holds what is reached); a measure, through the shipped wasm.
//
//   node tools/piano_targets.mjs [--only B,stretch,level,bright,centroid,attack,rise,knock,ring,beat,release] [--preset NAME] [--json OUT]
//   node tools/piano_targets.mjs --survey FILE --source NAME --model 2   a profile against its own grand (PROFILES, 9.14:
//        the survey tools/piano_profile.mjs made, outside the repository; --model the PIANO kind's MODEL row, 2 GRAND 2)
//
// The dynamics are played at the velocities tools/piano_fit.mjs fitted them at: pp 33, mf 80, ff 112, with the PIANO
// operator's VEL at 50, the hammer as fitted (the preset's own touch, VEL 0, is even: docs/PIANO.md 9.9).
import { readFileSync, writeFileSync } from 'node:fs';
import { analyse, renderNote } from './piano_measure.mjs';
import presetLibrary from '../ui/library.js';
const { named } = presetLibrary; // (a preset by the name it has or one it had)

const args = process.argv.slice(2), opt = {};
for (let i = 0; i < args.length; ++i) if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[i + 1] && !args[i + 1].startsWith('--') ? args[++i] : true;
const PRESET = opt.preset ?? 'Grand piano, model', ONLY = opt.only ? new Set(String(opt.only).split(',')) : null;
const want = g => !ONLY || ONLY.has(g);
const VEL = { pp: 33, mf: 80, ff: 112 };
const REF = JSON.parse(readFileSync(opt.survey ?? new URL('../docs/piano-survey.json', import.meta.url), 'utf8')).sources[opt.source ?? 'REF GRAND (recorded concert grand, pp mf ff)'];
const ref = (key, dyn) => REF.filter(t => t.key === key && t.dyn === dyn).sort((a, b) => (b.named === key) - (a.named === key))[0];
const KEYS = [...new Set(REF.map(t => t.key))].filter(k => ref(k, 'ff')).sort((a, b) => a - b);

// the preset with the hammer as fitted: the PIANO operator's VEL at 50
const PATCH = named(JSON.parse(readFileSync(new URL('../ui/presets/patches.json', import.meta.url), 'utf8')), PRESET)?.patch;
const FITTED = PATCH ? { ops: PATCH.ops.map(o => (o.type === 'PIANO' ? { ...o, vel: 50, ...(opt.model ? { wave: +opt.model } : {}) } : o)) } : null;
const cache = new Map();
async function note(key, dyn, seconds = 2.5, release = null) {
  const k = [key, dyn, seconds, release].join(':');
  if (!cache.has(k)) { const { x, rate } = await renderNote(PRESET, key, VEL[dyn], seconds, release, FITTED); cache.set(k, analyse(x, rate, { key, release, long: seconds > 5 })); }
  return cache.get(k);
}
const rows = [];
let misses = 0;
function check(group, where, value, lo, hi, target, unit = '') {
  const ok = value != null && Number.isFinite(value) && value >= lo && value <= hi;
  if (!ok) ++misses;
  const v = value == null || !Number.isFinite(value) ? '-' : Math.abs(value) < 0.01 ? value.toExponential(2) : value.toFixed(2);
  rows.push({ group, where, value, lo, hi, target, ok });
  console.log(`${ok ? 'ok  ' : 'MISS'} ${group.padEnd(24)} ${String(where).padEnd(6)} ${v.padStart(9)}${unit.padEnd(6)} target ${target} [${lo < -1e9 ? '-inf' : +lo.toPrecision(3)}, ${hi > 1e9 ? 'inf' : +hi.toPrecision(3)}]`);
}
const share = r => (r.bandsDb ?? r.bands)['4000-16000'];
const p = (r, n) => r.partials.find(q => q.n === n);

// B where the recording's fit was good (to C7), 30%
if (want('B')) for (const key of KEYS) {
  const t = ref(key, 'ff');
  if (!(t.B > 0) || t.fitRmsCents == null || t.fitRmsCents > 3 || key >= 96) continue;
  check('B', key, (await note(key, 'ff')).B, t.B / 1.3, t.B * 1.3, t.B.toExponential(2));
}
// the stretch: partial 1 against A4's, cents (the recorded grand was tuned about 4 cents over A440); 6 cents, 15 from C7
if (want('stretch')) {
  const k4 = KEYS.reduce((a, k) => (Math.abs(k - 69) < Math.abs(a - 69) && ref(k, 'ff').p1Cents != null ? k : a), KEYS[0]); // (A4, or the key nearest it)
  const a4 = ref(k4, 'ff').p1Cents, m4 = (await note(k4, 'ff')).p1CentsFromEqual;
  for (const key of KEYS) {
    const t = ref(key, 'ff'), m = (await note(key, 'ff')).p1CentsFromEqual;
    if (t.p1Cents == null || key === k4) continue;
    const want = t.p1Cents - a4, tol = key >= 96 ? 15 : 6;
    check('stretch re A4, cents', key, m - m4, want - tol, want + tol, want.toFixed(1), ' c');
  }
}
// the level from pp to ff (peak): 5 dB either way
if (want('level')) for (const key of KEYS) {
  const pp = ref(key, 'pp'), ff = ref(key, 'ff');
  if (!pp) continue;
  const span = ff.peak - pp.peak, m = (await note(key, 'ff')).peakDbfs - (await note(key, 'pp')).peakDbfs;
  check('level span pp-ff', key, m, span - 5, span + 5, span.toFixed(1) + ' dB', ' dB');
}
// brightness from mf to ff (the pp takes' top band is the room's noise): the 4-16 kHz share a dB of level, 0.5
// either way; the centroid's rise, 20%
if (want('bright') || want('centroid')) for (const key of KEYS) {
  const mf = ref(key, 'mf'), ff = ref(key, 'ff');
  if (!mf) continue;
  const M = await note(key, 'mf'), F = await note(key, 'ff');
  if (want('bright')) {
    const t = (share(ff) - share(mf)) / (ff.peak - mf.peak), m = (share(F) - share(M)) / (F.peakDbfs - M.peakDbfs);
    check('4-16 kHz dB/dB mf-ff', key, m, t - 0.5, t + 0.5, t.toFixed(2));
  }
  if (want('centroid')) { const t = ff.centroid / mf.centroid; check('centroid rise mf-ff', key, F.centroidHz / M.centroidHz, t / 1.2, t * 1.2, 'x' + t.toFixed(2)); }
}
// the attack at ff (10 to 90%), a factor of 2; the knock at ff (the first 50 ms), 5 dB
if (want('attack')) for (const key of KEYS) { const t = ref(key, 'ff').attackMs; if (t) check('attack ff', key, (await note(key, 'ff')).attackMs, t / 2, t * 2, t.toFixed(1) + ' ms', ' ms'); }
// the rise of the energy at mf (riseMs: 10 to 90% of the RMS over a period), across the middle four octaves (C2 to C6),
// 30% either way
if (want('rise')) for (const key of KEYS) { const t = ref(key, 'mf')?.riseMs; if (t && key >= 36 && key <= 84) check('rise mf', key, (await note(key, 'mf')).riseMs, t / 1.3, t * 1.3, t.toFixed(1) + ' ms', ' ms'); }
if (want('knock')) for (const key of KEYS) { const t = ref(key, 'ff').knock; if (t != null) check('knock ff', key, (await note(key, 'ff')).knock?.knockDb, t - 5, t + 5, t + ' dB', ' dB'); }
// the long ring: partial 1's slope at ff over 1 to 3 s and 3 to 10 s (dB/s), 40% or 1 dB/s, whichever is wider
if (want('ring')) for (const key of KEYS) {
  const t = ref(key, 'ff').ring?.find(q => q.n === 1)?.ring;
  if (!t) continue;
  const m = p(await note(key, 'ff', 10.5), 1)?.ring;
  for (const [w, name] of [[2, '1-3 s'], [3, '3-10 s']]) {
    const s = t[w]?.slope;
    if (s == null) continue;
    const tol = Math.max(1, 0.4 * Math.abs(s));
    check(`p1 slope ff ${name}`, key, m?.[w]?.slope, s - tol, s + tol, s + ' dB/s', ' dB/s');
  }
}
// unison beats on partial 1 at ff, where the recording's are 3 dB deep or more: the rate within a factor of 2.5, read
// over 15 s (the recording's over its whole take: beats down to 0.1 Hz)
if (want('beat')) for (const key of KEYS) {
  const b = ref(key, 'ff').p1?.beat;
  if (!b || b.depthDb < 3) continue;
  check('p1 beat rate ff', key, p(await note(key, 'ff', 15), 1)?.beat?.hz, b.hz / 2.5, b.hz * 2.5, b.hz + ' Hz', ' Hz');
}
// key up at 1 s, mf: slower in the bass, none from 90 up (the recordings have no key-up: the shape only)
if (want('release')) {
  for (const key of [21, 45, 60, 81]) {
    const r = await note(key, 'mf', 2, 1);
    check('key up dB/s', key, r.release?.broadbandDbPerS, -400, -10, 'falls', ' dB/s');
  }
  const rms = (x, a, b) => { let s = 0; for (let i = Math.round(a * 48000); i < Math.round(b * 48000); ++i) s += x[i] * x[i]; return Math.sqrt(s); };
  for (const key of [93, 105]) {
    // (THE PEDALS: each after the same key held, so both start over the same tail: renderNote lets the last note
    // ring only 4 s, and an undamped 93 is still over a quiet 105's level then. That, not the key up, was the 9 dB)
    await renderNote(PRESET, key, VEL.mf, 2, null, FITTED);
    const up = await renderNote(PRESET, key, VEL.mf, 2, 1, FITTED);
    await renderNote(PRESET, key, VEL.mf, 2, null, FITTED);
    const held = await renderNote(PRESET, key, VEL.mf, 2, null, FITTED);
    check('undamped: key up re held', key, 20 * Math.log10(rms(up.x, 1.3, 1.8) / rms(held.x, 1.3, 1.8)), -1, 1, 'as held', ' dB');
  }
}
console.log(`\n${rows.length - misses} of ${rows.length} in (${PRESET})`);
if (opt.json && opt.json !== true) writeFileSync(opt.json, JSON.stringify(rows, null, 1));
