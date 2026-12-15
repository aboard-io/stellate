// PROFILES (docs/PIANO.md 9.14): MODEL GRAND's model fitted to another recorded grand, unattended, as a profile (a named
// set of the model's tables in src/stellate88/PianoProfiles.h, which the PIANO kind's MODEL row plays). One command:
//
//   node tools/piano_profile.mjs --set second|third --dir DIR [--budget 120] [--jobs N] [--work DIR] [--from STEP] [--only STEP]
//
// DIR is the set's folder (outside the repository; its own name is not written here).
//
// The steps, in order (--from starts at one, --only runs one):
//   prepare  the set's sustained takes as Piano.<pp|mf|ff>.<note>.aiff at 44.1 kHz in WORK/<set>/ (through ffmpeg),
//            the layers nearest velocities 33, 80 and 112 by the set's own velocity map (SET.vel below)
//   survey   tools/piano_measure.mjs --ref on them, into WORK/<set>.survey.json (outside the repository)
//   clean    a key whose takes all agree on partial 1 and sit more than 50 cents from where their name and the B curve
//            put it is out of the survey (a take named for one note and tuned to another: SECOND GRAND's C8 reads a
//            semitone sharp, THIRD GRAND's A#0 too). It would drag the stretch and the top's tables after it
//   start    the loss with the profile's tables as they stand (at first the reference grand's): tag <profile>-start
//   fit      tools/piano_fit.mjs --fit, every key but the held-out ones, --budget seconds a key: <profile>-fit
//   write    the fit smoothed across the keys into the profile's tables; its B curve (BC) from the takes' measured B,
//            its stretch (TUNE_EXTRA) from their measured partial 1 less what that B asks for, and no LOUD_TOP (the
//            balance takes the reference grand's rule for the top instead)
//   refit    the reference grand's second stage (tools/piano_fit.mjs's steps): each key fitted again, pulled toward
//            the smoothed tables (--prior 30 --sigma0 0.1 --gens 60), <profile>-fit2, and smoothed into the tables
//            again. Without it the top's keys, each fitted alone, disagree and the spline between them fits none
//   balance  rebuilt, evaluated (<profile>-mid), GAIN from the takes' peaks, evaluated again (<profile>-after)
//   report   the losses, fitted and held-out keys, start against after
//   string   (THE UNISONS, docs/PIANO.md 9.15) the polarisations' tables, POL_HZ, POL_Q, POL_SHARE and POL_PHASE, from the
//            set's own ff takes as the reference grand's were (tools/piano_string.mjs: each partial's aftersound and beat
//            read, --solve on the profile's own modes, --smooth --per-key). Before it a profile had the reference's beat
//   board    (THE BOARD, docs/PIANO.md 9.16) the board's low modes and its level by key from the set's takes
//            (tools/piano_board.mjs --fit NAME --dir TAKES --write)
//   unison   (THE UNISONS, REFITTED, 9.16) each key's mistuning by Weinreich's model inverted on the ff readings
//            (piano_string.mjs --unison, then --unison-write: DETUNE, DETUNE_FRESH, HORIZ), then HORIZ moved until the
//            mf aftersound rings as the set's (--unison-ring, keys 36 to 84 the set has)
//   depth    POL_DEPTH: the beat's depth median at mf moved to the set's own (tools/piano_beats.mjs --fit-depth)
// The reference grand's equivalent, by hand of the same tools: piano_board.mjs --fit ref --dir IOWA --write;
// piano_string.mjs --unison REF.json --out UN.json, --unison-write UN.json --profile ref, --unison-ring IOWA --profile ref;
// piano_beats.mjs --fit-depth ref --dir IOWA --write
// WORK defaults to piano-fit-cache/sets two folders above DIR (beside the fit's own cache). Nothing of the
// recordings is written into the repository: only the profile's tables, which are physics.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2), opt = {};
for (let i = 0; i < args.length; ++i) if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[i + 1] && !args[i + 1].startsWith('--') ? args[++i] : true;
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const nameOf = k => FLAT[k % 12] + (Math.floor(k / 12) - 1);

// The sets: where the sustains are, how a file names its note and layer, the octave to add to the name, and each
// layer's nominal MIDI velocity. SECOND GRAND's come from its own map (Data/notes.txt: each layer's lovel to hivel, the
// middle); THIRD GRAND gives none, so its four layers are taken as evenly spread over 1 to 127
function secondVel(dir) {
  const map = {};
  for (const m of readFileSync(join(dir, 'Data/notes.txt'), 'utf8').matchAll(/vel_(\d+)\.txt" lovel=(\d+) hivel=(\d+)/g)) map[+m[1]] = (+m[2] + +m[3]) / 2;
  return map;
}
export const SETS = {
  second: { profile: 'second_grand', name: 'SECOND GRAND', sub: 'Samples', re: /^([A-G]#?)(-?\d)v(\d+)\.flac$/, octave: 0, vel: secondVel },
  third: { profile: 'third_grand', name: 'THIRD GRAND', sub: 'Sustains', re: /^GPiano_sus_([A-G]#?)(-?\d)_v(\d)_rr1_Player\.wav$/, octave: 1, vel: () => ({ 1: 16, 2: 48, 3: 79, 4: 111 }) },
};
const DYN = { pp: 33, mf: 80, ff: 112 };

const set = SETS[opt.set];
if (!set || !opt.dir) { console.log('usage: node tools/piano_profile.mjs --set ' + Object.keys(SETS).join('|') + ' --dir DIR [--budget S] [--from STEP] [--only STEP]'); process.exit(1); }
set.dir = resolve(opt.dir);
const WORK = resolve(opt.work ?? join(dirname(dirname(set.dir)), 'piano-fit-cache/sets'));
const TAKES = join(WORK, opt.set), SURVEY = join(WORK, opt.set + '.survey.json'), P = set.profile;
const STEPS = ['prepare', 'survey', 'clean', 'start', 'fit', 'write', 'refit', 'balance', 'report', 'string', 'board', 'unison', 'depth'];
const from = STEPS.indexOf(opt.from ?? 'prepare'), want = s => (opt.only ? opt.only === s : STEPS.indexOf(s) >= from);
const node = (...a) => { const t = Date.now(); console.log('> node ' + a.join(' ')); const r = spawnSync('node', a, { cwd: ROOT, stdio: 'inherit' }); if (r.status) throw new Error(a[0] + ' failed'); console.log(`  (${((Date.now() - t) / 1000).toFixed(0)} s)`); };
const fitArgs = ['--ref', TAKES, '--survey', SURVEY, '--source', set.name, '--profile', P, ...(opt.jobs ? ['--jobs', String(opt.jobs)] : [])];

// ---- prepare ---------------------------------------------------------------------------------------------------------
if (want('prepare')) {
  mkdirSync(TAKES, { recursive: true });
  const files = readdirSync(join(set.dir, set.sub)).map(f => [f, set.re.exec(f)]).filter(([, m]) => m);
  const vel = set.vel(set.dir), layers = [...new Set(files.map(([, m]) => +m[3]))].filter(l => vel[l] != null); // (the layers the set has)
  const pick = {}; // dyn -> layer: the layer nearest its velocity, each layer once
  const used = new Set();
  for (const [dyn, v] of Object.entries(DYN)) { const l = layers.filter(x => !used.has(x)).sort((a, b) => Math.abs(vel[a] - v) - Math.abs(vel[b] - v))[0]; pick[dyn] = l; used.add(l); }
  console.log(`${set.name}: layers ${Object.entries(pick).map(([d, l]) => `${d} v${l} (velocity ${vel[l]})`).join(', ')}`);
  let n = 0;
  for (const [f, m] of files) {
    const key = 12 * (+m[2] + set.octave + 1) + NOTE[m[1][0]] + (m[1][1] === '#' ? 1 : 0), dyn = Object.keys(pick).find(d => pick[d] === +m[3]);
    if (!dyn || key < 21 || key > 108) continue;
    const out = join(TAKES, `Piano.${dyn}.${nameOf(key)}.aiff`);
    if (!existsSync(out)) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(set.dir, set.sub, f), '-ar', '44100', '-c:a', 'pcm_s24be', out]);
    ++n;
  }
  console.log(`${n} takes in ${TAKES}`);
}
if (want('survey')) node('tools/piano_measure.mjs', '--ref', TAKES, '--out', SURVEY, '--source', set.name, '--names');
if (want('clean')) {
  const { fitBCurve } = await import('./piano_fit.mjs');
  const all = JSON.parse(readFileSync(SURVEY, 'utf8')), survey = all.sources[set.name];
  const loud = new Map();
  for (const t of survey) { const l = loud.get(t.key); if (!l || 'pp mf ff'.indexOf(t.dyn) > 'pp mf ff'.indexOf(l.dyn)) loud.set(t.key, t); }
  const curve = fitBCurve([...loud].filter(([k, t]) => t.B > 0 && t.fitRmsCents != null && t.fitRmsCents < 3 && k < 96).map(([k, t]) => [k, t.B]));
  const B = k => curve.B(Math.min(108, Math.max(21, k))), off = [];
  for (const key of [...new Set(survey.map(t => t.key))]) {
    const c = survey.filter(t => t.key === key && t.p1Cents != null && Math.abs(t.p1Cents) < 150).map(t => t.p1Cents);
    if (c.length < 2 || Math.max(...c) - Math.min(...c) > 10) continue; // (a reading that fails is not a mistuned take)
    const d = c.reduce((a, b) => a + b, 0) / c.length - stretchCents(key, B);
    if (Math.abs(d) > 50) off.push([key, d]);
  }
  all.sources[set.name] = survey.filter(t => !off.some(([k]) => k === t.key));
  writeFileSync(SURVEY, JSON.stringify(all));
  console.log(off.length ? `out of the survey: ${off.map(([k, d]) => `${nameOf(k)} (${k}), partial 1 ${d.toFixed(0)} cents off`).join(', ')}` : 'every key where its name puts it');
}
if (want('start')) node('tools/piano_fit.mjs', ...fitArgs, '--eval', '--tag', P + '-start');
// (EPS_X, the bridge's reactance, is held at 0 as the reference grand has it since 9.12: the two polarisations give the
// beat. Left free, the fit spends it on the beat again and slows the prompt sound)
if (want('fit')) node('tools/piano_fit.mjs', ...fitArgs, '--fit', '--fix', 'epsX', '--budget', String(opt.budget ?? 120), '--tag', P + '-fit');

// ---- write: the fit's tables, and what is measured straight from the takes: B and the stretch -------------------------
export function stretchCents(key, B) {
  const k = Math.min(108, Math.max(21, key));
  const oct = L => {
    const U = L + 12, fu = 440 * 2 ** ((U - 69) / 12), m = Math.min(6, Math.max(1, Math.floor(600 / fu + 0.5)));
    const bl = B(L), bu = B(U);
    return 865.617 * (Math.log(1 + 4 * m * m * bl) - Math.log(1 + bl) + Math.log(1 + bu) - Math.log(1 + m * m * bu));
  };
  let c = 0;
  const step = 0.25;
  if (k >= 69) for (let x = 69; x < k; x += step) c += oct(x + Math.min(step, k - x) / 2 - 6) / 12 * Math.min(step, k - x);
  else for (let x = k; x < 69; x += step) c -= oct(x + Math.min(step, 69 - x) / 2 - 6) / 12 * Math.min(step, 69 - x);
  return c;
}
if (want('write')) {
  node('tools/piano_fit.mjs', '--smooth', '--from', P + '-fit', '--write', '--profile', P);
  const { fitBCurve, spline, writeProfile } = await import('./piano_fit.mjs');
  const survey = JSON.parse(readFileSync(SURVEY, 'utf8')).sources[set.name];
  const loud = new Map();
  for (const t of survey) { const l = loud.get(t.key); if (!l || 'pp mf ff'.indexOf(t.dyn) > 'pp mf ff'.indexOf(l.dyn)) loud.set(t.key, t); }
  const pts = [...loud].filter(([k, t]) => t.B > 0 && t.fitRmsCents != null && t.fitRmsCents < 3 && k < 96).map(([k, t]) => [k, t.B]);
  const curve = fitBCurve(pts);
  const bc = curve.c.map(v => +v.toPrecision(5));
  const B = k => { const x = Math.min(108, Math.max(21, k)) - 69; return Math.exp(bc[0] + bc[1] * x) + Math.exp(bc[2] + bc[3] * x); };
  // the stretch: partial 1 as measured (the loudest take's) less the stretch the B curve asks for, smoothed, A4 at 0
  const TK = [21, 28, 36, 45, 54, 63, 72, 81, 90, 96, 100, 104, 108];
  const sp = spline([...loud].filter(([, t]) => t.p1Cents != null && Math.abs(t.p1Cents) < 100).map(([k, t]) => [k, t.p1Cents - stretchCents(k, B)]), 0.3, TK);
  const at69 = sp.at(69);
  const tune = TK.map(k => [k, +(sp.at(k) - at69).toFixed(1)]);
  console.log(`B curve ${bc.join(', ')} (rms ${curve.rms.toFixed(3)} in ln B, ${pts.length} keys); TUNE_EXTRA ${tune.map(p => p.join(':')).join(' ')}`);
  writeProfile({ BC: { values: bc }, TUNE_EXTRA: { knots: tune }, LOUD_TOP: { knots: [[21, 0], [108, 0]] }, EPS_X: { knots: [[21, 0], [108, 0]] } }, P);
}
if (want('refit')) {
  node('tools/piano_fit.mjs', ...fitArgs, '--fit', '--fix', 'epsX', '--prior', '30', '--sigma0', '0.1', '--gens', '60', '--budget', String(Math.round((opt.budget ?? 120) / 2)), '--tag', P + '-fit2');
  node('tools/piano_fit.mjs', '--smooth', '--from', P + '-fit2', '--write', '--profile', P);
}
if (want('balance')) {
  node('tools/piano_fit.mjs', ...fitArgs, '--eval', '--tag', P + '-mid');
  node('tools/piano_fit.mjs', '--balance', P + '-mid', '--profile', P);
  node('tools/piano_fit.mjs', ...fitArgs, '--eval', '--tag', P + '-after');
}
if (want('report')) {
  const read = tag => JSON.parse(readFileSync(join(ROOT, 'build/piano-fit', tag + '.json'), 'utf8'));
  const start = read(P + '-start'), fit = existsSync(join(ROOT, 'build/piano-fit', P + '-fit2.json')) ? read(P + '-fit2') : existsSync(join(ROOT, 'build/piano-fit', P + '-fit.json')) ? read(P + '-fit') : [], after = read(P + '-after');
  const mean = (l, held) => { const r = l.filter(x => !!x.held === held); return r.reduce((s, x) => s + x.loss, 0) / Math.max(1, r.length); };
  console.log(`\n${set.name} (${P}): key, held out, loss with the reference grand's tables, fitted alone, as the profile's tables`);
  for (const r of after) console.log(`${String(r.key).padStart(3)} ${r.held ? 'held' : '    '}  ${start.find(x => x.key === r.key)?.loss.toFixed(2).padStart(6)}  ${(fit.find(x => x.key === r.key)?.loss ?? NaN).toFixed(2).padStart(6)}  ${r.loss.toFixed(2).padStart(6)}`);
  console.log(`mean, fitted keys: ${mean(start, false).toFixed(2)} with the reference grand's tables, ${fit.length ? mean(fit, false).toFixed(2) : '-'} fitted alone, ${mean(after, false).toFixed(2)} as the profile`);
  console.log(`mean, held-out keys: ${mean(start, true).toFixed(2)} with the reference grand's tables, ${mean(after, true).toFixed(2)} as the profile`);
}

// ---- string: the polarisations, read from the set's takes (THE UNISONS) ------------------------------------------------
if (want('string')) {
  const { readNote } = await import('./piano_string.mjs');
  const { refRead } = await import('./piano_measure.mjs');
  const { writeProfile } = await import('./piano_fit.mjs');
  const ref = {};
  for (const f of readdirSync(TAKES).filter(f => f.startsWith('Piano.ff.'))) {
    const m = /^([A-G])(b?)(-?\d)$/.exec(f.split('.')[2]);
    if (!m) continue;
    const key = 12 * (+m[3] + 1) + NOTE[m[1]] - (m[2] ? 1 : 0);
    const a = refRead({ file: join(TAKES, f) });
    ref[key] = readNote(a.x, a.rate, key, { parts: 6, t1: Math.min(a.x.length / a.rate - 3, 16) });
  }
  const refFile = join(WORK, opt.set + '.string.json'), solved = join(WORK, opt.set + '.solved.json'), sm = join(WORK, opt.set + '.pol.json');
  writeFileSync(refFile, JSON.stringify(ref));
  const env = { ...process.env, PIANO_PROFILE: String(Object.keys(SETS).indexOf(opt.set) + 1) };
  const run = (...a) => { console.log('> node ' + a.join(' ')); const r = spawnSync('node', a, { cwd: ROOT, stdio: 'inherit', env }); if (r.status) throw new Error(a[0] + ' failed'); };
  run('tools/piano_string.mjs', '--solve', refFile, '--out', solved);
  run('tools/piano_string.mjs', '--smooth', solved, '--per-key', '--only', 'polHz,polQ,polShare,polPhase', '--json', sm);
  const t = JSON.parse(readFileSync(sm, 'utf8')), NAME = { polHz: 'POL_HZ', polQ: 'POL_Q', polShare: 'POL_SHARE', polPhase: 'POL_PHASE' };
  writeProfile(Object.fromEntries(Object.entries(t).map(([a, knots]) => [NAME[a], { knots: knots.map(([k, v]) => [k, +v.toPrecision(3)]) }])), P);
  console.log(`${set.name}: POL_HZ, POL_Q, POL_SHARE and POL_PHASE written to ${P}`);
}

// (docs/PIANO.md 9.16) the board, the unisons refitted, the beat's depth: each rebuilds build/piano_fit first
const fitBuild = () => execFileSync('c++', ['-std=c++17', '-O2', '-pthread', '-DPIANO_FIT', '-Isrc/stellate88', '-Ithird_party/musl-math', 'tools/piano_fit.cpp', 'src/stellate88/Piano.cpp', 'build/libs88_engine.a', 'build/libs88_musl_math.a', ...(process.platform === 'darwin' ? ['-framework', 'Accelerate'] : []), '-o', 'build/piano_fit'], { cwd: ROOT, stdio: 'inherit' });
const runIn = (...a) => { console.log('> node ' + a.join(' ')); const r = spawnSync('node', a, { cwd: ROOT, stdio: 'inherit' }); if (r.status) throw new Error(a[0] + ' failed'); };
if (want('board')) { fitBuild(); runIn('tools/piano_board.mjs', '--fit', opt.set, '--dir', TAKES, '--write'); }
if (want('unison')) {
  fitBuild();
  const refFile = join(WORK, opt.set + '.string.json'), un = join(WORK, opt.set + '.unison.json');
  runIn('tools/piano_string.mjs', '--unison', refFile, '--out', un);
  runIn('tools/piano_string.mjs', '--unison-write', un, '--profile', P);
  fitBuild();
  const keys = readdirSync(TAKES).filter(f => f.startsWith('Piano.mf.')).map(f => { const m = /^([A-G])(b?)(-?\d)$/.exec(f.split('.')[2]); return m ? 12 * (+m[3] + 1) + NOTE[m[1]] - (m[2] ? 1 : 0) : 0; }).filter(k => k >= 36 && k <= 84).sort((a, b) => a - b);
  runIn('tools/piano_string.mjs', '--unison-ring', TAKES, '--profile', P, '--keys', keys.join(','), '--rounds', '3', ...(opt['keep-ring'] ? ['--keep', String(opt['keep-ring'])] : []));
}
if (want('depth')) { fitBuild(); runIn('tools/piano_beats.mjs', '--fit-depth', opt.set, '--dir', TAKES, '--rounds', '4', '--write'); }
