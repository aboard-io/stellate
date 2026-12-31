#!/usr/bin/env node
// GM-128 + Drum Kit physical-model audit (docs/GM-MODELS.md).
// Measures every General MIDI program (0..127) and the Channel 10 drum kit in the built WebAssembly engine in node:
//   - which physical model of our own could play it (file, preset name) or none,
//   - whether the GM path (ui/spl/libraries/gm-table.spl / gm-drums.spl) uses it,
//   - 1-voice CPU (% of real time at 48 kHz) and memory for the table patch and our own model,
//   - quality on held-out notes from ../stellate-ref using tools/wind_measure.mjs and build/engine/s88fit's objective.
// Never invents a score: instruments without recordings in --ref are reported as "not measured".
//
//   node tools/fit/audit.mjs [--ref ../stellate-ref] [--out build/gm-measurements.md] [--cache /tmp/s88-gm-audit-cache]
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { banks } from '../../tests/banks.mjs';
import { createRequire } from 'node:module';
import { basename, dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { analyse, readAudio, segmentNotes, writeWav } from '../wind_measure.mjs';
import presetLibrary from '../../ui/library.js';
const { named } = presetLibrary;

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const engine = resolve(process.env.S88_ENGINE_DIR || join(ROOT, 'ui'));
const BUILD = join(ROOT, existsSync(join(ROOT, 'build/CMakeCache.txt')) ? 'build' : 'build/engine');
const FIT_BIN = join(BUILD, 's88fit');
const SR = 48000;
const BLOCK = 128;

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const FROM_CACHE = process.argv.includes('--from-cache');
const REF_DIR = resolve(ROOT, arg('ref', '../stellate-ref'));
const OUT_MD = resolve(ROOT, arg('out', 'build/gm-measurements.md'));
const CACHE_DIR = arg('cache', '/tmp/s88-gm-audit-cache');
const OUT_JSON = arg('json', join(CACHE_DIR, 'table-results.json'));
const GM_TABLE = createRequire(import.meta.url)(join(ROOT, 'ui/os/doc/gm-table.js'));

const r1 = x => Number.isFinite(x) ? Math.round(x * 10) / 10 : NaN;
const r2 = x => Number.isFinite(x) ? Math.round(x * 100) / 100 : NaN;
const median = a => { a = a.filter(Number.isFinite); if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length & 1 ? s[h] : (s[h - 1] + s[h]) / 2; };

// ---- 1. Memory accounting (exact ROM sizes from repo files + C++ per-voice state sizes) ---------------------------
// Model memory: per-voice slot (Kinds.h memLen*4 + stateBytes = 18 KB; 4-op sections = 72 KB) + per-model ROM table.
const MODEL_MEM = {
  'Piano.cpp':      { voiceKb: 18, romKb: 42.0 },
  'StruckKeys.cpp': { voiceKb: 18, romKb: 2.7 },  // 18 * 684 floats = 49.2 KB / 18
  'Guitar.cpp':     { voiceKb: 18, romKb: 3.2 },  // GuitarTables.h (~45 KB / 14)
  'Bowed.cpp':      { voiceKb: 18, romKb: 8.0 },  // BOWED + WoodTables.h (~32 KB / 4)
  'Brass.cpp':      { voiceKb: 18, romKb: 0.8 },  // BRASS + BrassTune.h + Radiation
  'Reed.cpp':       { voiceKb: 18, romKb: 0.6 },  // WIND + Radiation
  'Flue.cpp':       { voiceKb: 18, romKb: 0.5 },  // FLUE + Radiation
  'FreeReed.cpp':   { voiceKb: 18, romKb: 0.3 },  // FREE + Radiation
  'Organ.cpp':      { voiceKb: 18, romKb: 0.5 },  // ORGAN
  'Tonewheel.cpp':  { voiceKb: 18, romKb: 1.5 },  // wheel gearing & drawbar tables
  'Struck.cpp':     { voiceKb: 18, romKb: 1.5 },  // StruckTables.h (~40 KB / 27 skins)
  'Speech.cpp':     { voiceKb: 16, romKb: 12.0 }, // TractData.h (optional vox-ml.bin 3.4 MB)
  'Drums.cpp':      { voiceKb: 2,  romKb: 0.2 },  // analog drum circuits
  'Syrinx.cpp':     { voiceKb: 18, romKb: 0.4 },  // bird syrinx unit
};

// ---- 2. Mapping of all 128 GM programs + Drum Kit to our own models and ../stellate-ref study recordings ----------
const FAMILIES = [
  'Piano', 'Chromatic Percussion', 'Organ', 'Guitar',
  'Bass', 'Strings', 'Ensemble', 'Brass',
  'Reed', 'Pipe', 'Synth Lead', 'Synth Pad',
  'Synth FX', 'Ethnic', 'Percussive', 'Sound FX',
];

// Each entry: model { file, preset, ops?, note?, kitPad? }, rec { dir, match?, reject?, multiNote?, keyRange?, defaultKey? }
const PROG_META = {
  // Family 0: Piano
  0:  { model: { file: 'Piano.cpp', preset: 'Grand piano, model' }, rec: { dir: 'piano-iowa', match: /^Piano\.(mf|ff)\./i, keyRange: [36, 84] }, defaultKey: 60 },
  1:  { model: { file: 'StruckKeys.cpp', preset: 'Upright piano, model' }, rec: { dir: 'keys/upright-vcsl-yamaha', reject: /_Rel_/i, keyRange: [36, 84] }, defaultKey: 60 },
  2:  { model: { file: 'StruckKeys.cpp', preset: 'Electric grand, model' }, rec: { dir: 'epianos/gregsullivan/CP80', match: /-(F|MF|MP)\.flac$/i, keyRange: [36, 84] }, defaultKey: 60 },
  3:  { model: null, rec: { dir: 'keys/upright-vsco2-player', match: /dyn2|dyn1/i, keyRange: [36, 84] }, defaultKey: 60 },
  4:  { model: { file: 'StruckKeys.cpp', preset: 'Tine piano, model' }, rec: { dir: 'epianos/rhodes-jrhodes3d', match: /_2\.flac$/i, keyRange: [36, 84] }, defaultKey: 60 },
  5:  { model: { file: 'StruckKeys.cpp', preset: 'Reed piano, model' }, rec: { dir: 'epianos/gregsullivan/Wurlitzer EP200', match: /f\.flac$/i, keyRange: [36, 84] }, defaultKey: 60 },
  6:  { model: { file: 'StruckKeys.cpp', preset: 'Harpsichord, model' }, rec: { dir: 'keys/harpsichord-vcsl-french', reject: /_Rel_/i, keyRange: [41, 84] }, defaultKey: 60 },
  7:  { model: { file: 'StruckKeys.cpp', preset: 'Clav, model' }, rec: null, defaultKey: 60 },
  // Family 1: Chromatic Percussion
  8:  { model: { file: 'StruckKeys.cpp', preset: 'Celesta, model' }, rec: { dir: 'mallets/celesta-bickford', multiNote: true, keyRange: [60, 96] }, defaultKey: 72 },
  9:  { model: { file: 'StruckKeys.cpp', preset: 'Glockenspiel, model' }, rec: { dir: 'mallets/glockenspiel-vcsl', match: /glock_loud/i, keyRange: [72, 100] }, defaultKey: 79 },
  10: { model: { file: 'StruckKeys.cpp', preset: 'Music box, model' }, rec: null, defaultKey: 76 },
  11: { model: { file: 'StruckKeys.cpp', preset: 'Vibraphone, model' }, rec: { dir: 'mallets/vibraphone-iowa/dynamics', match: /shortsustain\.ff|dampen\.mf|shortsustain\.mf/i, multiNote: true, keyRange: [53, 84] }, defaultKey: 64 },
  12: { model: { file: 'StruckKeys.cpp', preset: 'Marimba, model' }, rec: { dir: 'mallets/marimba-iowa/notes', match: /Marimba\.cord\.ff\./i, keyRange: [45, 84] }, defaultKey: 60 },
  13: { model: { file: 'StruckKeys.cpp', preset: 'Xylophone, model' }, rec: { dir: 'mallets/xylophone-iowa/notes', match: /hardrubber\.ff\./i, keyRange: [65, 96] }, defaultKey: 72 },
  14: { model: { file: 'StruckKeys.cpp', preset: 'Tubular bells, model' }, rec: { dir: 'mallets/tubular-bells-1-vcsl', match: /_ff_|_f_/i, keyRange: [55, 79] }, defaultKey: 64 },
  15: { model: { file: 'Guitar.cpp', preset: 'Dulcimer, model' }, rec: null, defaultKey: 60 },
  // Family 2: Organ
  16: { model: { file: 'Tonewheel.cpp', preset: 'Tonewheel organ, model' }, rec: null, defaultKey: 60 },
  17: { model: { file: 'Tonewheel.cpp', preset: 'Tonewheel organ, model' }, rec: null, defaultKey: 60 },
  18: { model: { file: 'Tonewheel.cpp', preset: 'Tonewheel organ, model' }, rec: null, defaultKey: 60 },
  19: { model: { file: 'Organ.cpp', preset: 'Pipe organ, model' }, rec: { dir: 'organs/pipeorgan-vcsl/Loud', keyRange: [40, 84] }, defaultKey: 60 },
  20: { model: { file: 'FreeReed.cpp', preset: 'Harmonium, model' }, rec: { dir: 'organs/harmonium-euterpea', keyRange: [40, 81] }, defaultKey: 60 },
  21: { model: { file: 'FreeReed.cpp', preset: 'Accordion, model' }, rec: { dir: 'organs/accordion-tinysol', match: /-mf-N-N\.wav$/i, keyRange: [41, 84] }, defaultKey: 60 },
  22: { model: { file: 'FreeReed.cpp', preset: 'Harmonica, model' }, rec: { dir: 'organs/harmonica-hohner-special20-c-vcsl/Sustains', keyRange: [60, 88] }, defaultKey: 67 },
  23: { model: { file: 'FreeReed.cpp', preset: 'Bandoneon, model', ops: 2 }, rec: null, defaultKey: 60 },
  // Family 3: Guitar
  24: { model: { file: 'Guitar.cpp', preset: 'Nylon guitar, model' }, rec: { dir: 'guitars/classical-iowa', multiNote: true, keyRange: [40, 76] }, defaultKey: 55 },
  25: { model: { file: 'Guitar.cpp', preset: 'Steel guitar, model' }, rec: { dir: 'guitars/steel-discordgm-martin', keyRange: [40, 76] }, defaultKey: 55 },
  26: { model: { file: 'Guitar.cpp', preset: 'Electric guitar, model' }, rec: { dir: 'guitars/archtop-karoryfer-shiny/Samples', reject: /release|noise|mute|slide/i, match: /_rr1/i, keyRange: [40, 76] }, defaultKey: 55 },
  27: { model: { file: 'Guitar.cpp', preset: 'Electric guitar, model' }, rec: { dir: 'guitars/electric-freepats-fsbs-direct', keyRange: [40, 76] }, defaultKey: 55 },
  28: { model: null, rec: null, defaultKey: 55 },
  29: { model: null, rec: null, defaultKey: 55 },
  30: { model: null, rec: null, defaultKey: 55 },
  31: { model: null, rec: null, defaultKey: 64 },
  // Family 4: Bass
  32: { model: { file: 'Guitar.cpp', preset: 'Upright bass, model' }, rec: { dir: 'guitars/upright-dsmolken/pizz', reject: /noise|slap|rel/i, match: /^pizz_.*_m[ab]\.wav$/i, keyRange: [28, 58] }, defaultKey: 40 },
  33: { model: { file: 'Guitar.cpp', preset: 'Finger bass, model' }, rec: { dir: 'guitars/bass-freepats-yr-finger', keyRange: [28, 55] }, defaultKey: 40 },
  34: { model: { file: 'Guitar.cpp', preset: 'Picked bass, model' }, rec: { dir: 'guitars/bass-freepats-yr-picked', keyRange: [28, 55] }, defaultKey: 40 },
  35: { model: null, rec: null, defaultKey: 40 },
  36: { model: null, rec: null, defaultKey: 40 },
  37: { model: null, rec: null, defaultKey: 40 },
  38: { model: null, rec: null, defaultKey: 36 },
  39: { model: null, rec: null, defaultKey: 36 },
  // Family 5: Strings
  40: { model: { file: 'Bowed.cpp', preset: 'Violin, model' }, rec: { dir: 'strings/violin-iowa/dynamics', match: /arco\.mf\./i, multiNote: true, keyRange: [55, 88] }, defaultKey: 69 },
  41: { model: { file: 'Bowed.cpp', preset: 'Viola, model' }, rec: { dir: 'strings/viola-iowa/dynamics', match: /arco\..*\.mf\./i, multiNote: true, keyRange: [48, 81] }, defaultKey: 60 },
  42: { model: { file: 'Bowed.cpp', preset: 'Cello, model' }, rec: { dir: 'strings/cello-iowa/dynamics', match: /arco\.mf\./i, multiNote: true, keyRange: [36, 72] }, defaultKey: 48 },
  43: { model: { file: 'Bowed.cpp', preset: 'Double bass, model' }, rec: { dir: 'strings/doublebass-iowa/dynamics', match: /arco\..*\.mf\./i, multiNote: true, keyRange: [28, 58] }, defaultKey: 40 },
  44: { model: null, rec: { dir: 'strings/doublebass-vsco2/Trem', match: /_v2_rr1\.wav$/i, keyRange: [28, 58] }, defaultKey: 60 },
  45: { model: null, rec: { dir: 'strings/doublebass-vsco2/Pizz', match: /_v[13]_rr1\.wav$/i, keyRange: [28, 58] }, defaultKey: 60 },
  46: { model: { file: 'Guitar.cpp', preset: 'Harp, model' }, rec: { dir: 'guitars/harp-vcsl-concert', match: /_mf1\.wav$|_f1\.wav$/i, keyRange: [36, 84] }, defaultKey: 60 },
  47: { model: { file: 'Struck.cpp', preset: 'Kettle drum, built' }, rec: { dir: 'drums/vcsl/timpani-1', match: /Hit_v2_rr1/i, keyRange: [36, 60] }, defaultKey: 45 },
  // Family 6: Ensemble
  48: { model: { file: 'Bowed.cpp', preset: 'String quartet, model', ops: 4 }, rec: null, defaultKey: 60 },
  49: { model: null, rec: null, defaultKey: 60 },
  50: { model: null, rec: null, defaultKey: 60 },
  51: { model: null, rec: null, defaultKey: 60 },
  52: { model: { file: 'Speech.cpp', preset: 'Wide choir, sung' }, rec: { dir: 'voice/vocalset/FULL', match: /long_tones\/straight\/.*_a\.wav$/i, keyRange: [45, 79] }, defaultKey: 60 },
  53: { model: { file: 'Speech.cpp', preset: 'Contralto, sung' }, rec: { dir: 'voice/vocalset/FULL', match: /long_tones\/straight\/.*_[ou]\.wav$/i, keyRange: [45, 79] }, defaultKey: 60 },
  54: { model: null, rec: null, defaultKey: 60 },
  55: { model: null, rec: null, defaultKey: 60 },
  // Family 7: Brass
  56: { model: { file: 'Brass.cpp', preset: 'Trumpet, model' }, rec: { dir: 'winds-iowa/dynamics', match: /^Trumpet\.novib\.mf\./i, multiNote: true, keyRange: [52, 84] }, defaultKey: 65 },
  57: { model: { file: 'Brass.cpp', preset: 'Trombone, model' }, rec: { dir: 'winds-iowa/dynamics', match: /^TenorTrombone\.mf\./i, multiNote: true, keyRange: [40, 77] }, defaultKey: 53 },
  58: { model: { file: 'Brass.cpp', preset: 'Tuba, model' }, rec: { dir: 'winds-iowa/dynamics', match: /^Tuba\.mf\./i, multiNote: true, keyRange: [26, 65] }, defaultKey: 41 },
  59: { model: { file: 'Brass.cpp', preset: 'Muted trumpet, model' }, rec: null, defaultKey: 65 },
  60: { model: { file: 'Brass.cpp', preset: 'French horn, model' }, rec: { dir: 'winds-iowa/dynamics', match: /^Horn\.mf\./i, multiNote: true, keyRange: [35, 77] }, defaultKey: 57 },
  61: { model: { file: 'Brass.cpp', preset: 'Brass section, model', ops: 4 }, rec: null, defaultKey: 60 },
  62: { model: null, rec: null, defaultKey: 60 },
  63: { model: null, rec: null, defaultKey: 60 },
  // Family 8: Reed
  64: { model: { file: 'Reed.cpp', preset: 'Soprano sax, model' }, rec: { dir: 'winds-iowa/dynamics', match: /^SopSax\.NoVib\.mf\./i, multiNote: true, keyRange: [56, 87] }, defaultKey: 68 },
  65: { model: { file: 'Reed.cpp', preset: 'Alto sax, model' }, rec: { dir: 'winds-iowa/dynamics', match: /^AltoSax\.NoVib\.mf\./i, multiNote: true, keyRange: [49, 80] }, defaultKey: 62 },
  66: { model: { file: 'Reed.cpp', preset: 'Tenor sax, model' }, rec: { dir: 'flutes-reeds/tenorsax-vcsl/Non-Vibrato', match: /_NV_Main_.*_vl2_rr1\.wav$/i, keyRange: [44, 75] }, defaultKey: 56 },
  67: { model: { file: 'Reed.cpp', preset: 'Baritone sax, model' }, rec: { dir: 'flutes-reeds/bari-mtg-wav', match: /^bar_m_/i, keyRange: [37, 68] }, defaultKey: 48 },
  68: { model: { file: 'Reed.cpp', preset: 'Oboe, model' }, rec: { dir: 'flutes-reeds/oboe-iowa/dynamics', match: /^oboe\.mf\./i, multiNote: true, keyRange: [58, 91] }, defaultKey: 69 },
  69: { model: { file: 'Reed.cpp', preset: 'English horn, model' }, rec: null, defaultKey: 62 }, // archive-org/CorAnglais is extended air/click FX only
  70: { model: { file: 'Reed.cpp', preset: 'Bassoon, model' }, rec: { dir: 'flutes-reeds/bassoon-iowa/dynamics', match: /^Bassoon\.mf\./i, multiNote: true, keyRange: [34, 72] }, defaultKey: 48 },
  71: { model: { file: 'Reed.cpp', preset: 'Clarinet, model' }, rec: { dir: 'flutes-reeds/clarinet-bb-iowa/dynamics', match: /^BbClar\.mf\./i, multiNote: true, keyRange: [50, 89] }, defaultKey: 62 },
  // Family 9: Pipe
  72: { model: { file: 'Flue.cpp', preset: 'Piccolo, model' }, rec: { dir: 'flutes-reeds/piccolo-vsco2', keyRange: [74, 102] }, defaultKey: 84 },
  73: { model: { file: 'Flue.cpp', preset: 'Flute, model' }, rec: { dir: 'flutes-reeds/flute-iowa/dynamics', match: /^flute\.nonvib\.mf\./i, multiNote: true, keyRange: [60, 96] }, defaultKey: 72 },
  74: { model: { file: 'Flue.cpp', preset: 'Recorder, model' }, rec: { dir: 'flutes-reeds/baroque-soprano-recorder-vcsl/Sustain', reject: /_rel/i, keyRange: [72, 96] }, defaultKey: 79 },
  75: { model: { file: 'Flue.cpp', preset: 'Pan pipes, model' }, rec: null, defaultKey: 72 },
  76: { model: null, rec: null, defaultKey: 67 },
  77: { model: { file: 'Flue.cpp', preset: 'Shakuhachi, model' }, rec: null, defaultKey: 69 },
  78: { model: null, rec: null, defaultKey: 79 },
  79: { model: { file: 'Flue.cpp', preset: 'Ocarina, model' }, rec: { dir: 'flutes-reeds/ocarina-typical-vcsl', reject: /_rel/i, match: /Sus/i, keyRange: [64, 88] }, defaultKey: 72 },
  // Families 10..12: Synth Lead (80..87), Synth Pad (88..95), Synth FX (96..103) -> none (synth patches)
  // Family 13: Ethnic
  104: { model: { file: 'Guitar.cpp', preset: 'Sitar, model' }, rec: { dir: 'guitars/sitar-discordgm', keyRange: [45, 76] }, defaultKey: 57 },
  105: { model: { file: 'Guitar.cpp', preset: 'Banjo, model' }, rec: { dir: 'guitars/ganjo', match: /^Banjo_Common/i, keyRange: [50, 79] }, defaultKey: 62 },
  106: { model: null, rec: null, defaultKey: 60 },
  107: { model: { file: 'Guitar.cpp', preset: 'Koto, model' }, rec: null, defaultKey: 60 },
  108: { model: { file: 'StruckKeys.cpp', preset: 'Kalimba, model' }, rec: { dir: 'drums/kalimba-freepats', keyRange: [55, 88] }, defaultKey: 67 },
  109: { model: null, rec: null, defaultKey: 62 },
  110: { model: { file: 'Bowed.cpp', preset: 'Violin, model' }, rec: null, defaultKey: 69 },
  111: { model: null, rec: null, defaultKey: 65 },
  // Family 14: Percussive
  112: { model: { file: 'StruckKeys.cpp', preset: 'Crotales, model' }, rec: { dir: 'mallets/crotales-iowa/notes', match: /\.ff\./i, keyRange: [72, 108] }, defaultKey: 84 },
  113: { model: null, rec: { dir: 'drums/vcsl/agogo-bells', match: /v2_rr1/i, keyRange: [48, 96] }, defaultKey: 72 },
  114: { model: { file: 'StruckKeys.cpp', preset: 'Steel pan, model' }, rec: { dir: 'drums/steelpan-jlearman', match: /_1\.flac$/i, keyRange: [53, 88] }, defaultKey: 65 },
  115: { model: { file: 'Struck.cpp', preset: 'World kit, model (woodblock)', kitName: 'World kit, model', kitPad: 2 }, rec: { dir: 'drums/vcsl/woodblock', match: /_f_rr1/i, keyRange: [40, 108] }, defaultKey: 72 },
  116: { model: null, rec: null, defaultKey: 48 },
  117: { model: { file: 'Struck.cpp', preset: 'Jazz kit, model (tom)', kitName: 'Jazz kit, model', kitPad: 4 }, rec: { dir: 'drums/vcsl/tom-1', match: /v2_rr1/i, keyRange: [36, 72] }, defaultKey: 50 },
  118: { model: { file: 'Drums.cpp', preset: 'Init kit (tom)', kitName: 'Init kit', kitPad: 4 }, rec: null, defaultKey: 50 },
  119: { model: null, rec: null, defaultKey: 60 },
  // Family 15: Sound FX
  123: { model: { file: 'Syrinx.cpp', preset: 'none (WILD syrinx unit only)' }, rec: null, defaultKey: 79 },
  126: { model: null, rec: null, defaultKey: 60 }, // Applause is unpitched crowd noise, not measurable by harmonic/pitch objective
};

// ---- 3. SPL interpreter for universal-gm.spl and gm-drums.spl -----------------------------------------------------
function makeSplEnv() {
  const ctx = { console, Math, JSON, Date, Array, Object, String, Number, Boolean, RegExp, Error, parseInt, parseFloat, isNaN, isFinite };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(readFileSync(join(ROOT, 'ui/os/core/spl.js'), 'utf8'), ctx);
  const libDir = join(ROOT, 'ui/spl/libraries'), libs = {};
  for (const f of readdirSync(libDir)) if (/(?<!\.test)\.spl$/.test(f)) libs[f.replace(/\.spl$/, '')] = readFileSync(join(libDir, f), 'utf8');
  return { spl: ctx.S88Spl, libs };
}
async function evalSplInst(env, src) {
  let captured = null;
  const session = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 };
  const r = await env.spl.run(src, {
    song: () => ({ bpm: 120, tracks: [] }),
    has: id => id === 'design.instrument',
    check: () => [],
    exec: (id, args) => { if (id === 'design.instrument') captured = args.instrument; return true; },
    whyNot: () => '',
    lib: name => env.libs[name] || null,
  }, session);
  if (!r || !r.ok || !captured) throw new Error('SPL eval failed: ' + (r?.error ?? 'no inst'));
  return typeof captured === 'string' ? JSON.parse(captured) : captured;
}

// ---- 4. Built WASM engine runner in node (48 kHz) -----------------------------------------------------------------
async function bootWasm() {
  const require = createRequire(import.meta.url);
  const S88Engine = require(join(engine, 's88engine.js'));
  const m = await S88Engine({ wasmBinary: readFileSync(join(engine, 's88engine.wasm')), print() {}, printErr() {} });
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(SR, BLOCK);
  banks(m, S88Engine);
  const call = (cmd, ...args) => {
    const a = str(cmd), b = str(JSON.stringify(args));
    const r = m.UTF8ToString(m._s88_call(a, b));
    m._free(a); m._free(b);
    return JSON.parse(r);
  };
  function renderPatch(patch, key, vel = 100, dur = 1.4, tail = 0.25) {
    call('setSong', JSON.stringify({ v: 5, tracks: [{ patch, midiCh: 1, sends: [0, 0, 0] }] }), 1);
    const total = Math.ceil((dur + tail) * SR / BLOCK) * BLOCK;
    const out = new Float32Array(total);
    // Warm up 2 blocks silence, then time active audio rendering
    for (let w = 0; w < 2; ++w) m._s88_process(BLOCK);
    const t0 = process.hrtime.bigint();
    for (let n = 0; n < total; n += BLOCK) {
      if (n === 0 && key >= 0) m._s88_midi(0, 0x90, key, vel);
      if (key >= 0 && n <= dur * SR && n + BLOCK > dur * SR) m._s88_midi(0, 0x80, key, 0);
      m._s88_process(BLOCK);
      const p = m._s88_out_left() >> 2;
      out.set(m.HEAPF32.subarray(p, p + BLOCK), n);
    }
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    const pct = (ms / (total / SR * 1000)) * 100;
    return { data: out, pct };
  }
  return { renderPatch };
}

function builtPatch(name, inst) {
  return {
    name: name.slice(0, 24), algo: 11, filter: 0,
    ops: [{ type: 'BUILT', inst, pos: 64, posY: 64, posZ: 64, damp: 50, snap: 50, cons: 50, breath: 50, ratio: 3, level: 95, keytrack: 1, vel: 60, env: { a: 2, d: 400, s: 100, r: 250 } }],
  };
}

// ---- 5. Study recording discovery & held-out note extraction (read-only from ../stellate-ref) ---------------------
function walkAudio(dir) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walkAudio(p));
    else if (/\.(wav|aiff?|flac)$/i.test(e.name)) out.push(p);
  }
  return out;
}

/** Decode WAV/AIFF directly or FLAC via ffmpeg into a cached 48 kHz mono float WAV in /tmp (never into the repo). */
function ensureWav48k(srcFile) {
  const st = statSync(srcFile);
  const h = createHash('sha1').update(`${srcFile}|${st.size}|${st.mtimeMs}|48k`).digest('hex').slice(0, 16);
  const out = join(CACHE_DIR, 'wav48', `${h}.wav`);
  if (existsSync(out)) return out;
  mkdirSync(dirname(out), { recursive: true });
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', srcFile, '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', out], { stdio: 'ignore' });
  return out;
}

/** Extract held-out notes (every 5th note in key order from the 2nd, up to 6 notes) from a recording spec. */
function getHeldOutNotes(progId, recSpec) {
  if (!recSpec || !existsSync(REF_DIR)) return [];
  const dir = join(REF_DIR, recSpec.dir);
  if (!existsSync(dir)) return [];
  const cachePath = join(CACHE_DIR, `heldout-p${progId}-v1.json`);
  if (existsSync(cachePath)) return JSON.parse(readFileSync(cachePath, 'utf8'));
  let files = walkAudio(dir);
  if (recSpec.match) files = files.filter(f => recSpec.match.test(basename(f)) || recSpec.match.test(f.slice(dir.length)));
  if (recSpec.reject) files = files.filter(f => !recSpec.reject.test(basename(f)));
  if (!files.length) return [];
  // Thin file list evenly before decoding (multi-note Iowa files already contain ~12 chromatic notes each).
  const maxFiles = recSpec.multiNote ? 5 : 15;
  const step = Math.max(1, files.length / maxFiles);
  const pickedFiles = [];
  for (let i = 0; i < files.length && pickedFiles.length < maxFiles; i += step) pickedFiles.push(files[Math.floor(i)]);

  const [kLo, kHi] = recSpec.keyRange ?? [24, 108];
  const notes = [];
  for (const src of pickedFiles) {
    let wavPath;
    try { wavPath = ensureWav48k(src); } catch { continue; }
    const a = readAudio(readFileSync(wavPath));
    const segs = recSpec.multiNote ? segmentNotes(a.data, a.sr) : [{ start: 0, end: Math.min(a.data.length / a.sr, 1.6) }];
    for (const s of segs) {
      if (s.end - s.start < 0.35) continue;
      // Analyse 0.85 s (plenty for YIN pitch + steady harmonics) to keep cold indexing fast.
      const x = a.data.subarray(Math.round(s.start * a.sr), Math.round(Math.min(s.end, s.start + 0.85) * a.sr));
      const res = analyse(x, a.sr, {});
      const S = res.summary;
      if (!(S.f0 > 25 && S.f0 < 5000)) continue;
      const kf = 69 + 12 * Math.log2(S.f0 / 440), key = Math.round(kf);
      if (key < kLo || key > kHi || Math.abs(100 * (kf - key)) > 48) continue;
      if (S.nhrDb > -5) continue;
      notes.push({ wav: wavPath, start: r2(s.start), end: r2(Math.min(s.end, s.start + 1.5)), key, f0: r2(S.f0), harms: S.harmonicsDb, centroidHz: S.centroid?.hz ?? NaN, nhrDb: S.nhrDb });
    }
  }
  // Deduplicate by key, sort by key, hold out every 5th from the 2nd (same rule as tools/fit/fit.mjs).
  const byKey = new Map();
  for (const n of notes) if (!byKey.has(n.key)) byKey.set(n.key, n);
  const sorted = [...byKey.values()].sort((a, b) => a.key - b.key);
  let held = sorted.filter((_, i) => i % 5 === 1);
  if (held.length < 2 && sorted.length >= 2) held = sorted.filter((_, i) => i % 2 === 1);
  if (held.length > 6) {
    const hstep = held.length / 6, sub = [];
    for (let i = 0; i < 6; ++i) sub.push(held[Math.floor(i * hstep)]);
    held = sub;
  }
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(cachePath, JSON.stringify(held));
  return held;
}

/** Measure harmonic envelope RMS (dB) via wind_measure.mjs on a rendered note against its held-out recording. */
function windHarmRms(refNote, rendered) {
  const res = analyse(rendered.subarray(0, Math.min(rendered.length, Math.round(0.9 * SR))), SR, { f0: refNote.f0 });
  const mHarms = res.summary?.harmonicsDb;
  if (!mHarms?.length || !refNote.harms?.length) return NaN;
  const norm = h => {
    const tot = 10 * Math.log10(h.reduce((s, d) => s + 10 ** (d / 10), 1e-12));
    return h.map(d => Math.max(-60, d - tot));
  };
  const a = norm(refNote.harms), b = norm(mHarms);
  const H = Math.min(a.length, b.length, 24);
  if (!H) return NaN;
  let s2 = 0;
  for (let i = 0; i < H; ++i) s2 += (a[i] - b[i]) ** 2;
  return Math.sqrt(s2 / H);
}

/** Score a set of rendered held-out notes with build/engine/s88fit score-wav (exact fitter objective). */
function fitterScoreBatch(items) {
  if (!items.length) return [];
  const job = {
    kind: 'brass', sr: SR, threads: 8, cache: join(CACHE_DIR, 'fit-feats'),
    weights: { H: 1, T: 0.3, A: 0.3, N: 0.3, B: 0.5, C: 1, L: 0.2 },
    dims: [], set: {},
    notes: items.map((it, idx) => ({
      id: `n${idx}`, model: it.groupId, key: it.key, f0: it.f0, group: 'held',
      dur: r2(Math.min(1.4, it.end - it.start)),
      ref: { file: it.refWav, start: it.start, end: Math.min(it.end, it.start + 1.4) },
      modelFile: it.modelWav,
    })),
  };
  const jobPath = join(CACHE_DIR, `audit-score-${process.pid}.json`);
  writeFileSync(jobPath, JSON.stringify(job));
  const out = JSON.parse(execFileSync(FIT_BIN, ['score-wav', jobPath], { encoding: 'utf8', maxBuffer: 1 << 28 }));
  return out.notes;
}

// ---- 6. Main audit ------------------------------------------------------------------------------------------------
mkdirSync(CACHE_DIR, { recursive: true });
mkdirSync(join(CACHE_DIR, 'renders'), { recursive: true });

let idlePct, rows, drumTableCpu, drumModCpu;
if (FROM_CACHE && existsSync(OUT_JSON)) {
  const cached = JSON.parse(readFileSync(OUT_JSON, 'utf8'));
  idlePct = cached.idlePct;
  rows = cached.rows;
  drumTableCpu = cached.drumKit.tableCpu;
  drumModCpu = cached.drumKit.modCpu;
  console.error(`Loaded cached audit measurements from ${OUT_JSON} (${rows.length} programs)`);
} else {
console.error('Starting the engine at 48 kHz...');
const env = makeSplEnv();
const gmNames = await evalSplInst(env, 'use "universal-gm"\ndesign.instrument instrument=json(universal_gm_names())');
const patches = JSON.parse(readFileSync(join(ROOT, 'ui/presets/patches.json'), 'utf8'));
const kits = JSON.parse(readFileSync(join(ROOT, 'ui/presets/kits.json'), 'utf8'));
const wasm = await bootWasm();

// Idle baseline (empty track, 0 voices)
const idlePatch = { name: 'idle', algo: 11, filter: 0, ops: [{ type: 'OFF' }] };
idlePct = Math.min(...[0, 1, 2].map(() => wasm.renderPatch(idlePatch, -1, 0, 1.0, 0.2).pct));
console.error(`Idle engine baseline: ${r2(idlePct)}% of real time at 48 kHz`);

function resolveModelPatch(modelInfo) {
  if (!modelInfo || !modelInfo.preset || modelInfo.preset.startsWith('none')) return null;
  if (modelInfo.kitName) {
    const k = kits.find(x => x.name === modelInfo.kitName);
    return k?.kit?.[modelInfo.kitPad] ?? null;
  }
  const p = named(patches, modelInfo.preset);
  return p ? p.patch : null;
}

const modelCpuCache = new Map();
rows = [];
const scoreItems = []; // batched into one s88fit score-wav call

for (let prog = 0; prog < 128; ++prog) {
  const name = gmNames[prog], famIdx = Math.floor(prog / 8), fam = FAMILIES[famIdx];
  const meta = PROG_META[prog] ?? { model: null, rec: null, defaultKey: 60 };
  const key = meta.defaultKey ?? 60;

  const tablePatch = GM_TABLE.patch(prog, { patches });
  if (!tablePatch) throw Error('Missing GM preset ' + prog);
  const nRuns = [wasm.renderPatch(tablePatch, key, 100, 1.2, 0.2).pct, wasm.renderPatch(tablePatch, key, 100, 1.2, 0.2).pct];
  const tableCpu = r2(Math.max(0.01, Math.min(...nRuns) - idlePct));

  // 2) Our own model (if any)
  const mPatch = resolveModelPatch(meta.model);
  let modelCpu = null;
  if (mPatch) {
    const ck = meta.model.preset;
    if (!modelCpuCache.has(ck)) {
      const mRuns = [wasm.renderPatch(mPatch, key, 100, 1.2, 0.2).pct, wasm.renderPatch(mPatch, key, 100, 1.2, 0.2).pct];
      modelCpuCache.set(ck, r2(Math.max(0.01, Math.min(...mRuns) - idlePct)));
    }
    modelCpu = modelCpuCache.get(ck);
  }
  const memInfo = meta.model && MODEL_MEM[meta.model.file]
    ? { voiceKb: MODEL_MEM[meta.model.file].voiceKb * (meta.model.ops ?? 1), romKb: MODEL_MEM[meta.model.file].romKb }
    : null;

  // 3) Held-out recordings (if present in ../stellate-ref)
  const held = getHeldOutNotes(prog, meta.rec);
  const tableWind = [], modWind = [];
  const tableScoreIdx = [], modScoreIdx = [];
  for (const h of held) {
    const nr = wasm.renderPatch(tablePatch, h.key, 100, 1.4, 0.2);
    const nWav = join(CACHE_DIR, 'renders', `p${prog}-table-k${h.key}.wav`);
    writeFileSync(nWav, writeWav(SR, nr.data));
    tableWind.push(windHarmRms(h, nr.data));
    tableScoreIdx.push(scoreItems.length);
    scoreItems.push({ groupId: prog * 2, key: h.key, f0: h.f0, refWav: h.wav, start: h.start, end: h.end, modelWav: nWav });

    if (mPatch) {
      const mr = wasm.renderPatch(mPatch, h.key, 100, 1.4, 0.2);
      const mWav = join(CACHE_DIR, 'renders', `p${prog}-mod-k${h.key}.wav`);
      writeFileSync(mWav, writeWav(SR, mr.data));
      modWind.push(windHarmRms(h, mr.data));
      modScoreIdx.push(scoreItems.length);
      scoreItems.push({ groupId: prog * 2 + 1, key: h.key, f0: h.f0, refWav: h.wav, start: h.start, end: h.end, modelWav: mWav });
    }
  }
  rows.push({
    prog, name, famIdx, fam,
    model: meta.model, gmUsesModel: false,
    tableCpu, modelCpu,
    modelMem: memInfo ? `${memInfo.voiceKb} KB/v + ${memInfo.romKb} KB` : '—',
    heldCount: held.length, recDir: meta.rec?.dir ?? null,
    tableWindRms: r1(median(tableWind)), modWindRms: r1(median(modWind)),
    tableScoreIdx, modScoreIdx,
  });
  if ((prog + 1) % 16 === 0) console.error(`  audited ${prog + 1}/128 programs (${scoreItems.length} held-out renders queued)...`);
}

// Channel 10: GM Drum Kit (47 zones in gm-drums.spl vs our Struck.cpp + Drums.cpp fitted kits)
const drumInst = await evalSplInst(env, readFileSync(join(ROOT, 'ui/spl/instruments/gm-drums.spl'), 'utf8'));
const drumPatch = builtPatch('GM Drum Kit', drumInst);
const drumKeys = [36, 38, 42, 46, 48, 49, 51, 56]; // kick, snare, hats, tom, crash, ride, cowbell
drumTableCpu = r2(median(drumKeys.map(k => Math.max(0.01, wasm.renderPatch(drumPatch, k, 100, 0.8, 0.2).pct - idlePct))));
const jazzKit = kits.find(k => k.name === 'Jazz kit, model');
drumModCpu = jazzKit
  ? r2(median(jazzKit.kit.map(p => Math.max(0.01, wasm.renderPatch(p, 60, 100, 0.8, 0.2).pct - idlePct))))
  : null;

// Score all held-out renders in ONE parallel C++ s88fit score-wav pass
console.error(`Scoring ${scoreItems.length} held-out renders with s88fit objective...`);
const fitNotes = fitterScoreBatch(scoreItems);
for (const row of rows) {
  row.tableFitLoss = row.tableScoreIdx.length ? r1(median(row.tableScoreIdx.map(i => fitNotes[i].total))) : NaN;
  row.modFitLoss = row.modScoreIdx.length ? r1(median(row.modScoreIdx.map(i => fitNotes[i].total))) : NaN;
}

writeFileSync(OUT_JSON, JSON.stringify({ sr: SR, idlePct: r2(idlePct), drumKit: { tableCpu: drumTableCpu, modCpu: drumModCpu }, rows }, null, 2));
}

// Overlay live routing from the single GM table (ui/os/doc/gm-table.js)
for (const row of rows) {
  const g = GM_TABLE.entry(row.prog);
  row.gmSource = g.source;
  row.gmPreset = g.preset;
  row.gmTrim = g.trim;
  row.gmReason = g.reason;
  row.gmUsesModel = g.source === 'model';
}

const md = ['# General MIDI measurements', '', 'Median error on held-out notes in dB. A dash means no measurement.', '',
  '| Program | Preset | Trim (dB) | CPU (%) | Error (dB) |', '| --- | --- | ---: | ---: | ---: |'];
for (const r of rows) md.push(`| ${r.prog} | ${r.gmPreset} | ${r.gmTrim} | ${r.tableCpu} | ${Number.isFinite(r.tableFitLoss) ? r.tableFitLoss : '—'} |`);
md.push('', `Drum kit CPU at 48 kHz, ${drumTableCpu}%. See [instrument coverage](../docs/INSTRUMENT-COVERAGE.md).`, '');
writeFileSync(OUT_MD, md.join('\n'));
