#!/usr/bin/env node
// 6-Dimension Quantitative Genre Evaluation Model for Stellate 88
// Evaluates all genres statically + dynamically (B.build on seeds [1, 7],
// idiom_check.js rules, and genre-effects.js routing/DSP inspection).
//
// Dimensions (0-100 each):
//   D1 Structural & Build Validity   (metadata completeness, clean B.build, zero NaN/FX issues)
//   D2 Harmonic Idiom & Form Contrast (multi-cycle contrast, voicing fit, idiom_check pass rate)
//   D3 Melodic & Bass Theme Identity (validity, rhythmic contour, uniqueness across genres)
//   D4 Rhythmic Groove & Pocket      (meter alignment, kit balance, uniqueness across genres)
//   D5 Production, Spatial & Motion  (colour[m][9] pan discipline, FX motion arcs, DSP headroom)
//   D6 Nearest-Neighbor Distinctness (distance to closest sibling in feature space)
//
// Usage:
//   node tools/genre_model_eval.mjs [--json OUT] [--worst N] [--seeds 1,7]
import fs from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, parentPort, workerData } from 'worker_threads';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
global.window = global.window || {};
require(path.join(ROOT, 'ui/model.js'));
const B = require(path.join(ROOT, 'ui/stellate.js'));
const { inspect } = require(path.join(ROOT, 'tools/genre-effects.js'));
const { check: idiomCheck } = require(path.join(ROOT, 'tools/idiom_check.js'));

function classifyArchetype(g) {
  const txt = `${g.name || ''} ${g.family || ''} ${g.tradition || ''} ${(g.flags || []).join(' ')}`.toUpperCase();
  if (/EXPERIMENTAL|IDM|GLITCH|NOISE|AVANT|CONCRETE|MODULAR|HYPERPOP|DECONSTRUCT|INDUSTRIAL/.test(txt) && !/ROCK|METAL/.test(txt)) return 'EXPERIMENTAL_IDM';
  if (/DRUM\+BASS|JUNGLE|BREAKBEAT|AMEN|BIG BEAT|FOOTWORK|UK BASS|BROKEN BEAT|BREAKS/.test(txt)) return 'BREAKS_DNB';
  if (/AMBIENT|DRONE|DOWNTEMPO|CHILL|DREAM POP|SHOEGAZE|NEW AGE|ETHEREAL|SPACE ROCK|VAPORWAVE|DUNGEON|EXOTICA|POST-ROCK/.test(txt)) return 'AMBIENT_DREAM';
  if (/ACID HOUSE|DEEP HOUSE|HOUSE|UK GARAGE|AMAPIANO|KWAITO|GQOM|DISCO|NU DISCO|MADCHESTER|BAGGY|BALEARIC/.test(txt)) return 'HOUSE_ACID';
  if (/TECHNO|TRANCE|RAVE|EURODANCE|HI-NRG|GABBER|HARDSTYLE|HARDCORE|GOA|PSYTRANCE|ELECTRO BODY|INDUS/.test(txt)) return 'TECHNO_RAVE';
  if (/SYNTHWAVE|SYNTHPOP|NEW WAVE|CITY POP|ITALO|BOOGIE|RETRO|OUTRUN|DARKWAVE|COLDWAVE|ELECTROPOP|K-POP|J-POP/.test(txt)) return 'SYNTH_POP_WAVE';
  if (/JAZZ|BOSSA|BEBOP|SWING|BIG BAND|RAGTIME|NU JAZZ|ACID JAZZ|SMOOTH JAZZ|FUSION|COOL|HARD BOP|MODAL|MANOUCHE|TANGO/.test(txt)) return 'JAZZ_BOSSA';
  if (/DUB|REGGAE|DANCEHALL|SKA|ROCKSTEADY|CALYPSO|SOCA|SALSA|AFRO-CUBAN|SON|MAMBO|RUMBA|CUMBIA|SAMBA|BOLERO|CHA-CHA|MERENGUE/.test(txt)) return 'DUB_REGGAE_LATIN';
  if (/HIP-HOP|HIP HOP|BOOM BAP|LO-FI|TRAP|DRILL|GRIME|TRIP HOP|CRUNK|G-FUNK|PHONK|RAP|WHISPER|NOIR-HOP|BEAT MUSIC/.test(txt)) return 'HIPHOP_LOFI';
  if (/SOUL|FUNK|R&B|NEO-SOUL|GOSPEL|DISCO|QUIET STORM|NEW JACK|DOO-WOP|AFROBEAT/.test(txt)) return 'SOUL_FUNK_RNB';
  if (/ORCHESTRAL|SYMPHONIC|FILM SCORE|CLASSICAL|BAROQUE|ROMANTIC|CHAMBER|CHORALE|OPERA|MINUET|WALTZ|MARCH|MEDIEVAL|RENAISSANCE|GREGORIAN|TRAILER|EPIC/.test(txt)) return 'CLASSICAL_ORCH';
  if (/METAL|PUNK|ROCK|GRUNGE|EMO|GARAGE|SURF|PSYCH|PROG|BLUES ROCK|HARD-ROCK|GLAM|SHOEGAZE|INDIE/.test(txt)) return 'ROCK_INDIE_METAL';
  if (/FOLK|COUNTRY|BLUEGRASS|BLUES|AMERICANA|CELTIC|JIG|REEL|APPALACHIAN|SINGER|ACOUSTIC|BALLAD|FADO|FLAMENCO|IBERIAN/.test(txt)) return 'FOLK_COUNTRY_BLUES';
  return 'WORLD_TRAD';
}

const args = process.argv.slice(2);
const jsonIdx = args.indexOf('--json');
const jsonOut = jsonIdx >= 0 ? args[jsonIdx + 1] : null;
const worstIdx = args.indexOf('--worst');
const worstN = worstIdx >= 0 ? Number(args[worstIdx + 1]) : 15;
const seedsIdx = args.indexOf('--seeds');
const seeds = seedsIdx >= 0 ? args[seedsIdx + 1].split(',').map(Number) : [1, 7];

const doc = JSON.parse(fs.readFileSync(path.join(ROOT, 'ui/genres.json'), 'utf8'));
B.setGenres(doc);
B.usePresets({
  patches: JSON.parse(fs.readFileSync(path.join(ROOT, 'ui/presets/patches.json'), 'utf8')),
  kits: JSON.parse(fs.readFileSync(path.join(ROOT, 'ui/presets/kits.json'), 'utf8')),
});
const genres = doc.genres;
const byName = new Map(genres.map(g => [g.name, g]));

const PURE_MODAL_OR_DRONE = new Set([
  'GAMELAN', 'VARNAM', 'GUQIN', 'TAQSIM', 'KHYAL', 'DASTGAH', 'TASNIF', 'KRITI',
]);
function isPureStatic(g) {
  if (PURE_MODAL_OR_DRONE.has(g.name) || g.practice === 'DRONE') return true;
  return /CHANT|DRONE|RAGA|GAMELAN|TALA|GREGORIAN|ZEMA|DHRUPAD|KHYAL|CARNATIC|STICHERON|SEQUENCE|ANTIPHON/i.test(
    `${g.name || ''} ${g.tradition || ''} ${g.family || ''}`
  );
}
function isDrumless(g) {
  return g.practice === 'DRONE' || /CHANT|GREGORIAN|ZEMA|GUQIN|TAQSIM|AMBIENT|DRONE|SONATA|NOCTURNE|ETUDE|STRING QT|CHORALE|ANTIPHON|SEQUENCE|AIR|PRELUDE|FUGUE|ALAP|MADRIGAL|MOTET/i.test(
    `${g.name || ''} ${g.tradition || ''} ${g.family || ''}`
  ) || !Object.keys(g.drums || {}).length;
}
function clamp(v, lo = 0, hi = 100) { return Math.max(lo, Math.min(hi, v)); }
function avg(arr) { return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0; }
function round1(v) { return Math.round(v * 10) / 10; }

// the three tunes of a genre (bass, chords, lead), as played at the first seed: a genre names a style and the generators
// write them, so what it has of its own is in the song and not in its record. The part of each that says most, two bars
// of it, a letter a step: how far above the key, or a rest
function tuneOf(song, t) {
  const pats = t >= 0 && song.tracks[t] ? song.tracks[t].patterns : [], most = [...pats].sort((a, b) => b.notes.length - a.notes.length)[0];
  if (!most) return '';
  const steps = Array(Math.min(32, most.len || 32)).fill('.');
  for (const n of [...most.notes].sort((a, b) => b.n - a.n)) if (n.s < steps.length) steps[Math.floor(n.s)] = (((n.n - (song.key || 0)) % 12 + 12) % 12).toString(12);
  return steps.join('');
}

/**
 * Keep only the measurements so each song can be collected after its seed is checked.
 * @param {{ name: string, motion?: { m: number, type: string }[] }} g
 */
function measure(g) {
  // Build songs on requested seeds
  let builtOk = 0;
  let themes = ['', '', ''];
  /** @type {Set<string>} */
  const fxIssues = new Set();
  let dspLoad = 0;
  let activeMotionCount = 0;
  let nonEmptyMelodic = 0;
  let harmonicChanges = 0;
  const issues = [];
  /** @type {string[]} */
  const localIdiomFails = [];

  for (const seed of seeds) {
    let song = null;
    try {
      song = B.build(null, { genre: g.name, seed });
      builtOk++;
    } catch (e) {
      issues.push(`build@${seed}:${e instanceof Error ? e.message : String(e)}`);
      continue;
    }
    const r = inspect(song);
    for (const x of r.issues) fxIssues.add(x);
    if (seed === seeds[0]) {
      themes = [1, 2, 3].map(m => tuneOf(song, song.band.members[m]));
      dspLoad = r.load;
      const ic = idiomCheck(song);
      localIdiomFails.push(...ic.failed);
      // Check motion inserts actually exist and move
      for (const x of g.motion || []) {
        const t = song.band.members[x.m];
        const tr = song.tracks[t];
        if (!tr) continue;
        const idx = tr.inserts.findIndex(ins => ins && ins.type === x.type);
        if (idx < 0) continue;
        const moving = tr.patterns.flatMap(p => p.lanes || [])
          .find(l => l.dst === 'INSERT ' + (idx + 1) + ' MIX' && new Set(l.vals).size > 1);
        if (moving) activeMotionCount++;
      }
      // Count active melodic members
      for (const m of [1, 2, 3]) {
        const t = song.band.members[m];
        if (t >= 0 && B.flatten(song, t).flat().length > 0) nonEmptyMelodic++;
      }
      // Count unique chord degrees in sequence
      const degs = new Set((song.progs || []).flatMap(p => p.chords.map(c => c.deg)));
      harmonicChanges = degs.size;
    }
  }
  return { name: g.name, themes, builtOk, issues, fxIssues, dspLoad, localIdiomFails,
    activeMotionCount, nonEmptyMelodic, harmonicChanges };
}

// Song builds dominate the run. Split the catalogue into contiguous ranges so
// merging results preserves order, including ties and the list of idiom misses.
if (parentPort && Array.isArray(workerData)) {
  parentPort.postMessage(workerData.map(measure));
  process.exit(0);
}

/** @param {unknown[]} batch @returns {Promise<ReturnType<typeof measure>[]>} */
function runBatch(batch) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: batch, argv: args });
    worker.once('error', reject);
    worker.once('message', rows => {
      if (Array.isArray(rows) && rows.length === batch.length) resolve(rows);
      else reject(new Error('Incomplete genre measurements'));
    });
    worker.once('exit', code => reject(new Error('Genre worker exited before reporting: ' + code)));
  });
}

const jobs = Math.min(3, availableParallelism());
const batchSize = Math.ceil(genres.length / jobs);
const batches = Array.from({ length: jobs }, (_, i) => genres.slice(i * batchSize, (i + 1) * batchSize));
const measurements = jobs === 1 ? genres.map(measure) : (await Promise.all(batches.map(runBatch))).flat();
const tunes = new Map();
for (const row of measurements) tunes.set(row.name, row.themes);

// Collision maps across the catalogue
const themeFreq = new Map();
const drumFreq = new Map();
const cycleFreq = new Map();
for (const g of genres) {
  const tk = JSON.stringify(tunes.get(g.name));
  const dk = JSON.stringify(g.drums || {});
  const ck = JSON.stringify(g.cycles || []);
  themeFreq.set(tk, (themeFreq.get(tk) || 0) + 1);
  drumFreq.set(dk, (drumFreq.get(dk) || 0) + 1);
  cycleFreq.set(ck, (cycleFreq.get(ck) || 0) + 1);
}

// Feature vectors for D6 nearest-neighbor distance
function parseThemeNotes(str) {
  const out = [];
  for (const c of String(str || '')) {
    if (c === '.' || c === '-') continue;
    const v = c === 'a' ? 9 : c === 'b' ? 10 : Number(c);
    if (Number.isFinite(v)) out.push(v);
  }
  return out;
}
function drumSignature(drums) {
  const bits = [];
  for (const lane of ['K', 'S', 'H', 'O', 'C', 'R', 'T', 'B']) {
    const s = String((drums && drums[lane]) || '');
    for (let i = 0; i < 16; i++) bits.push(s[i] === 'x' ? 1 : 0);
  }
  return bits;
}
function featureVec(g) {
  const c2 = (g.colour && g.colour[2]) || [];
  const c3 = (g.colour && g.colour[3]) || [];
  return {
    bpm: (g.bpm || 120) / 180,
    swing: (g.swing || 50) / 75,
    mode: g.mode || 'ION',
    chord: g.chord || 'PLAIN',
    cycles: JSON.stringify(g.cycles || []),
    themes: JSON.stringify(tunes.get(g.name)),
    drums: drumSignature(g.drums),
    themeStr: tunes.get(g.name).join('|'),
    motion: (g.motion || []).map(x => `${x.m}:${x.type}`).sort().join(','),
    pan: (Number(c2[9] || 0) - Number(c3[9] || 0)) / 100,
    arch: classifyArchetype(g),
  };
}
function hammingFrac(a, b) {
  let diff = 0, total = Math.max(a.length, b.length, 1);
  for (let i = 0; i < total; i++) if ((a[i] || 0) !== (b[i] || 0)) diff++;
  return diff / total;
}
function strDist(a, b) {
  if (a === b) return 0;
  let diff = 0, maxL = Math.max(a.length, b.length, 1);
  for (let i = 0; i < maxL; i++) if (a[i] !== b[i]) diff++;
  return diff / maxL;
}
function featureDist(a, b) {
  let d = 0;
  d += 0.14 * Math.min(1, Math.abs(a.bpm - b.bpm) * 2.5);
  d += 0.06 * Math.min(1, Math.abs(a.swing - b.swing) * 3);
  d += 0.10 * (a.mode === b.mode ? 0 : 1);
  d += 0.06 * (a.chord === b.chord ? 0 : 1);
  d += 0.14 * (a.cycles === b.cycles ? 0 : 0.4 + 0.6 * strDist(a.cycles, b.cycles));
  d += 0.24 * (a.themes === b.themes ? 0 : 0.35 + 0.65 * strDist(a.themeStr, b.themeStr));
  d += 0.18 * hammingFrac(a.drums, b.drums) * 2.4;
  d += 0.08 * (a.motion === b.motion ? 0 : 1);
  return Math.min(1, d);
}

const featByName = new Map(genres.map(g => [g.name, featureVec(g)]));
const nnCache = new Map();
for (const g of genres) {
  const fv = featByName.get(g.name);
  let minD = 1;
  let closest = '';
  for (const o of genres) {
    if (o.name === g.name) continue;
    const d = featureDist(fv, featByName.get(o.name));
    if (d < minD) { minD = d; closest = o.name; }
  }
  nnCache.set(g.name, { minD, closest });
}

const VALID_MODES = new Set(Object.keys(B.MODES || {}));
const VALID_METERS = new Set((B.meters || []).map(m => m.id));
const LUSH_ARCHS = new Set(['JAZZ_BOSSA', 'SOUL_FUNK_RNB', 'AMBIENT_DREAM']);

let idiomMissCount = 0;
const idiomMisses = [];
let fxIssueGenres = 0;
let buildFailures = 0;
const perGenre = [];

for (const row of measurements) {
  const g = byName.get(row.name);
  const arch = classifyArchetype(g);
  const pure = isPureStatic(g);
  const drumless = isDrumless(g);
  const { builtOk, issues, fxIssues, dspLoad, localIdiomFails, activeMotionCount,
    nonEmptyMelodic, harmonicChanges } = row;
  if (localIdiomFails.length) {
    idiomMissCount += localIdiomFails.length;
    idiomMisses.push({ name: g.name, failed: localIdiomFails });
  }
  if (builtOk < seeds.length) buildFailures++;
  if (fxIssues.size) fxIssueGenres++;

  // D1: Structural & Build Validity (0-100)
  let d1 = 100;
  if (!VALID_MODES.has(g.mode)) { d1 -= 25; issues.push('invalid_mode'); }
  if (!VALID_METERS.has(g.meter)) { d1 -= 20; issues.push('invalid_meter'); }
  if (!Number.isFinite(g.bpm) || g.bpm < 35 || g.bpm > 260) { d1 -= 15; issues.push('bad_bpm'); }
  if (!g.year) { d1 -= 8; issues.push('no_year'); }
  if (!g.place || !String(g.place).trim()) { d1 -= 10; issues.push('no_place'); }
  const kin = Array.isArray(g.kin) ? g.kin : [];
  const validKin = kin.filter(k => byName.has(k) && k !== g.name);
  if (validKin.length === 0) { d1 -= 15; issues.push('no_kin'); }
  else if (validKin.length < 4) { d1 -= 6; issues.push('thin_kin'); }
  if (!Array.isArray(g.colour) || g.colour.length !== 4 || g.colour.some(r => !Array.isArray(r) || r.length !== 10)) {
    d1 -= 15; issues.push('bad_colour');
  }
  if (builtOk < seeds.length) d1 -= 35;
  if (fxIssues.size) { d1 -= Math.min(25, fxIssues.size * 10); issues.push('fx:' + [...fxIssues].join(',')); }
  d1 = clamp(d1);

  // D2: Harmonic Idiom & Form Contrast (0-100)
  const cycCount = new Set((g.cycles || []).map(c => JSON.stringify(c))).size;
  let d2 = 72;
  if (pure) {
    d2 = 94;
  } else {
    if (cycCount >= 3) d2 += 14;
    else if (cycCount === 2) d2 += 6;
    else { d2 -= 28; issues.push('single_cycle'); }
    if (harmonicChanges >= 4) d2 += 6;
    else if (harmonicChanges >= 2) d2 += 2;
    else { d2 -= 20; issues.push('static_harmony'); }
    if (g.chord && g.chord !== 'PLAIN') d2 += 8;
    else if (LUSH_ARCHS.has(arch)) { d2 -= 10; issues.push('plain_lush_chord'); }
    else d2 += 2;
    if ((cycleFreq.get(JSON.stringify(g.cycles || [])) || 1) > 8) d2 -= 6;
  }
  if (localIdiomFails.length) { d2 -= Math.min(45, localIdiomFails.length * 25); issues.push('idiom:' + localIdiomFails.join(';')); }
  d2 = clamp(d2);

  // D3: Melodic & Bass Theme Identity (0-100)
  const themes = tunes.get(g.name);
  let d3 = 82;
  {
    const noteLists = themes.map(parseThemeNotes);
    if (noteLists.some(ns => ns.length === 0)) { d3 -= 20; issues.push('empty_theme'); }
    // Rhythmic & pitch variety reward
    const melodyNotes = noteLists[2] || [];
    const uniquePitches = new Set(melodyNotes).size;
    if (uniquePitches >= 4) d3 += 6;
    else if (uniquePitches <= 1 && !pure) d3 -= 10;
    const density = (melodyNotes.length) / Math.max(1, (themes[2] || '').length);
    if (density >= 0.18 && density <= 0.75) d3 += 5;
    else if (density < 0.08) d3 -= 8;
    // Penalize exact theme collisions heavily!
    const tColl = themeFreq.get(JSON.stringify(themes)) || 1;
    if (tColl === 1) d3 += 7;
    else if (tColl === 2) d3 += 1;
    else if (tColl <= 4) d3 -= 8;
    else if (tColl <= 10) d3 -= 18;
    else d3 -= Math.min(42, 20 + Math.round(tColl * 0.6));
    if (tColl > 5) issues.push(`theme_coll:${tColl}`);
  }
  if (nonEmptyMelodic < 3) { d3 -= 15; issues.push('silent_member'); }
  d3 = clamp(d3);

  // D4: Rhythmic Groove & Pocket (0-100)
  const drums = g.drums || {};
  const lanes = Object.keys(drums);
  let d4 = 84;
  if (drumless && lanes.length === 0) {
    d4 = 94;
  } else if (lanes.length === 0) {
    d4 = 52; issues.push('no_drums');
  } else {
    const stepHits = lanes.reduce((sum, k) => sum + (String(drums[k] || '').match(/x/g) || []).length, 0);
    if (stepHits === 0) { d4 -= 35; issues.push('empty_drums'); }
    else if (stepHits >= 6 && stepHits <= 40) d4 += 6;
    if (lanes.length >= 3) d4 += 4;
    const dColl = drumFreq.get(JSON.stringify(drums)) || 1;
    if (dColl === 1) d4 += 6;
    else if (dColl === 2) d4 += 1;
    else if (dColl <= 4) d4 -= 8;
    else d4 -= Math.min(35, 14 + dColl * 2);
    if (dColl > 3) issues.push(`drum_coll:${dColl}`);
  }
  d4 = clamp(d4);

  // D5: Production, Spatial & Motion Design (0-100)
  let d5 = 66;
  const col = g.colour || [];
  if (col.length === 4 && col.every(r => Array.isArray(r) && r.length === 10)) {
    const panK = Number(col[0][9] || 0);
    const panB = Number(col[1][9] || 0);
    const pan2 = Number(col[2][9] || 0);
    const pan3 = Number(col[3][9] || 0);
    if (Math.abs(panK) <= 8 && Math.abs(panB) <= 8) d5 += 10;
    else { d5 -= 10; issues.push('wide_low_end'); }
    if (Math.abs(pan2) >= 4 || Math.abs(pan3) >= 4) d5 += 8;
    else if (!pure) d5 -= 4;
  }
  const hasMotion = Array.isArray(g.motion) && g.motion.length > 0;
  if (hasMotion && activeMotionCount > 0) d5 += 14;
  else if (hasMotion && activeMotionCount === 0) { d5 -= 12; issues.push('dead_motion'); }
  else if (pure) d5 += 10;
  else if (arch === 'FOLK_COUNTRY_BLUES' || arch === 'WORLD_TRAD') d5 += 6;
  if (dspLoad > 0 && dspLoad < 950) d5 += 2;
  else if (dspLoad >= 1000) { d5 -= 12; issues.push('high_dsp'); }
  d5 = clamp(d5);

  // D6: Nearest-Neighbor Distinctiveness (0-100)
  const nn = nnCache.get(g.name);
  const d6 = clamp(Math.round(nn.minD * 220));

  const overall = round1(0.20 * d1 + 0.20 * d2 + 0.20 * d3 + 0.16 * d4 + 0.12 * d5 + 0.12 * d6);
  perGenre.push({
    name: g.name,
    arch,
    pure,
    overall,
    d1, d2, d3, d4, d5, d6,
    nnDist: round1(nn.minD * 100),
    closest: nn.closest,
    themeColl: themeFreq.get(JSON.stringify(themes)) || 1,
    drumColl: drumFreq.get(JSON.stringify(drums)) || 1,
    issues,
  });
}

const stats = {
  total: genres.length,
  seeds,
  uniqueThemes: themeFreq.size,
  uniqueDrums: drumFreq.size,
  uniqueCycles: cycleFreq.size,
  noPlace: genres.filter(g => !g.place || !String(g.place).trim()).length,
  noYear: genres.filter(g => !g.year).length,
  noKin: genres.filter(g => !Array.isArray(g.kin) || g.kin.length === 0).length,
  thinKin: genres.filter(g => !Array.isArray(g.kin) || g.kin.filter(k => byName.has(k) && k !== g.name).length < 4).length,
  singleCycle: genres.filter(g => new Set((g.cycles || []).map(c => JSON.stringify(c))).size <= 1).length,
  withMotion: genres.filter(g => Array.isArray(g.motion) && g.motion.length > 0).length,
  richChords: genres.filter(g => g.chord && g.chord !== 'PLAIN').length,
  centeredLeads: genres.filter(g => g.colour && g.colour[2] && g.colour[3] && g.colour[2][9] === 0 && g.colour[3][9] === 0).length,
  buildFailures,
  fxIssueGenres,
  idiomMissCount,
  idiomMisses,
  scores: {
    overall: round1(avg(perGenre.map(x => x.overall))),
    d1: round1(avg(perGenre.map(x => x.d1))),
    d2: round1(avg(perGenre.map(x => x.d2))),
    d3: round1(avg(perGenre.map(x => x.d3))),
    d4: round1(avg(perGenre.map(x => x.d4))),
    d5: round1(avg(perGenre.map(x => x.d5))),
    d6: round1(avg(perGenre.map(x => x.d6))),
  },
  byArchetype: {},
  worst: [...perGenre].sort((a, b) => a.overall - b.overall).slice(0, worstN),
  best: [...perGenre].sort((a, b) => b.overall - a.overall).slice(0, 10),
};

const archGroups = {};
for (const x of perGenre) (archGroups[x.arch] = archGroups[x.arch] || []).push(x);
for (const [k, list] of Object.entries(archGroups)) {
  stats.byArchetype[k] = {
    count: list.length,
    overall: round1(avg(list.map(x => x.overall))),
    d1: round1(avg(list.map(x => x.d1))),
    d2: round1(avg(list.map(x => x.d2))),
    d3: round1(avg(list.map(x => x.d3))),
    d4: round1(avg(list.map(x => x.d4))),
    d5: round1(avg(list.map(x => x.d5))),
    d6: round1(avg(list.map(x => x.d6))),
  };
}

console.log(`=== STELLATE 88 GENRE MODEL EVALUATION (${stats.total} genres, seeds ${seeds.join(',')}) ===`);
console.log(`Overall: ${stats.scores.overall}/100  | D1=${stats.scores.d1} D2=${stats.scores.d2} D3=${stats.scores.d3} D4=${stats.scores.d4} D5=${stats.scores.d5} D6=${stats.scores.d6}`);
console.log(`Uniqueness: themes=${stats.uniqueThemes}/${stats.total} drums=${stats.uniqueDrums}/${stats.total} cycles=${stats.uniqueCycles}/${stats.total}`);
console.log(`Health: buildFail=${stats.buildFailures} fxIssues=${stats.fxIssueGenres} idiomMiss=${stats.idiomMissCount} noPlace=${stats.noPlace} thinKin=${stats.thinKin} singleCycle=${stats.singleCycle} withMotion=${stats.withMotion} richChords=${stats.richChords}`);
if (stats.idiomMisses.length) console.log('Idiom misses:', stats.idiomMisses.map(m => `${m.name}(${m.failed.join('; ')})`).join(', '));
console.log('\nLowest scoring genres:');
for (const w of stats.worst.slice(0, worstN)) {
  console.log(`  ${String(w.overall).padStart(5)}  ${w.name.padEnd(20)} [${w.arch.padEnd(18)}] D=[${w.d1},${w.d2},${w.d3},${w.d4},${w.d5},${w.d6}] tc=${w.themeColl} dc=${w.drumColl} nn=${w.nnDist} (${w.closest}) ${w.issues.join(' ')}`);
}

if (jsonOut) {
  fs.mkdirSync(path.dirname(path.resolve(jsonOut)), { recursive: true });
  fs.writeFileSync(jsonOut, JSON.stringify({ stats, perGenre }, null, 2));
  console.log(`\nSaved JSON snapshot to ${jsonOut}`);
}
