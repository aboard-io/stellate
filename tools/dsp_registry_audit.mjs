#!/usr/bin/env node
// STELLATE 88 — C++ <-> UI DSP Registry Parity Audit
// Learned from Airwindows Consolidated (AirwinRegistry single source of truth):
// verifies that ui/model.js stays strictly aligned with src/stellate88/ C++ tables
// (INSERT_NAMES, FilterLib.h, W_COUNT, DR_COUNT, VT_COUNT, PD_COUNT, PL_COUNT, HM_COUNT).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const modelH = fs.readFileSync(path.join(ROOT, 'src/stellate88/Model.h'), 'utf8');
const modelCpp = fs.readFileSync(path.join(ROOT, 'src/stellate88/Model.cpp'), 'utf8');
const labsInc = fs.readFileSync(path.join(ROOT, 'src/stellate88/LabRegistry.inc'), 'utf8');
const filterLibH = fs.readFileSync(path.join(ROOT, 'src/stellate88/FilterLib.h'), 'utf8');
const modelJs = fs.readFileSync(path.join(ROOT, 'ui/model.js'), 'utf8');

function loadUiModel() {
  const ctx = {
    window: {},
    console,
    Math,
    Date,
    JSON,
    Object,
    Array,
    Number,
    String,
    Boolean,
    RegExp,
    Error,
    Map,
    Set,
    Float32Array,
    Int16Array,
    Int32Array,
    Uint8Array,
    Uint32Array,
    performance: { now: () => 0 },
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(modelJs, ctx, { filename: 'ui/model.js' });
  return ctx.window.S88;
}

function parseCppStringArray(src, varName) {
  const re = new RegExp(`const\\s+char\\*\\s+const\\s+${varName}\\s*\\[[^\\]]*\\]\\s*=\\s*\\{([\\s\\S]*?)\\};`);
  const m = src.match(re);
  if (!m) throw new Error(`Could not find C++ array ${varName}`);
  const out = [];
  const strRe = /"((?:\\.|[^"\\])*)"/g;
  let sm;
  while ((sm = strRe.exec(m[1])) !== null) out.push(sm[1].replace(/\\"/g, '"'));
  return out;
}

function parseFilterLibNames(src) {
  const m = src.match(/static\s+const\s+FilterInfo\s+T\s*\[\s*FILTER_COUNT\s*\]\s*=\s*\{([\s\S]*?)\};/);
  if (!m) throw new Error('Could not find FilterInfo T[FILTER_COUNT]');
  const out = [];
  const rowRe = /\{\s*"((?:\\.|[^"\\])*)"\s*,/g;
  let rm;
  while ((rm = rowRe.exec(m[1])) !== null) out.push(rm[1]);
  return out;
}

function countCppEnum(src, enumName, endToken) {
  const re = new RegExp(`enum\\s+${enumName}\\s*\\{([\\s\\S]*?)\\};`);
  const m = src.match(re);
  if (!m) throw new Error(`Could not find enum ${enumName}`);
  const body = m[1].replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
  let val = 0;
  for (const raw of body.split(',')) {
    const tok = raw.trim();
    if (!tok) continue;
    const parts = tok.split('=').map(s => s.trim());
    if (parts[0] === endToken) return val;
    if (parts.length === 2 && /^-?\d+$/.test(parts[1])) val = Number(parts[1]);
    val += 1;
  }
  throw new Error(`Could not find end token ${endToken} in enum ${enumName}`);
}

const M = loadUiModel();
const errors = [];
const checks = [];

function checkList(label, cppArr, uiArr) {
  const okLen = cppArr.length === uiArr.length;
  const mismatches = [];
  const minLen = Math.min(cppArr.length, uiArr.length);
  for (let i = 0; i < minLen; i++) {
    if (cppArr[i] !== uiArr[i]) mismatches.push(`[${i}] C++="${cppArr[i]}" vs UI="${uiArr[i]}"`);
  }
  if (!okLen) {
    errors.push(`${label}: count mismatch (C++=${cppArr.length}, UI=${uiArr.length})`);
  }
  if (mismatches.length) {
    errors.push(`${label}: name mismatches: ${mismatches.slice(0, 6).join(', ')}`);
  }
  checks.push({
    label,
    cpp: cppArr.length,
    ui: uiArr.length,
    ok: okLen && mismatches.length === 0,
    detail: mismatches.slice(0, 3).join('; '),
  });
}

function checkCount(label, cppCount, uiCount, note = '') {
  const ok = cppCount === uiCount;
  if (!ok) errors.push(`${label}: count mismatch (C++=${cppCount}, UI=${uiCount})${note ? ' ' + note : ''}`);
  checks.push({ label, cpp: cppCount, ui: uiCount, ok, detail: note });
}

// A send plays the same labs as an insert: each of its names is one the engine has.
// (INSERT_NAMES takes the labs' from LabRegistry.inc)
const labs = [...labsInc.matchAll(/^LAB\((\w+)/gm)].map(m => m[1]);
const withLabs = modelCpp.replace(
  /#define LAB\([^\n]*#id,\n#include "LabRegistry\.inc"\n#undef LAB/,
  labs.map(id => `"${id}",`).join(' '));
const inserts = parseCppStringArray(withLabs, 'INSERT_NAMES');
for (const name of M.FX_TYPES || [])
  if (!inserts.includes(name)) errors.push(`Send FX: the engine has no "${name}"`);
checkList(
  'Insert FX (INSERT_NAMES vs M.INSERT_TYPES)',
  inserts,
  (M.INSERT_TYPES || []).map(x => (typeof x === 'string' ? x : x.name))
);
checkList('Filters (FilterLib.h vs M.FILTERS)', parseFilterLibNames(filterLibH), M.FILTERS || []);
checkCount('Oscillator Waves (W_COUNT vs M.WAVES)', countCppEnum(modelH, 'Wave', 'W_COUNT'), (M.WAVES || []).length);
checkCount('Drum Models (DR_COUNT vs M.DRUM_MODELS)', countCppEnum(modelH, 'DrumModel', 'DR_COUNT'), (M.DRUM_MODELS || []).length);
checkCount('Voice Types (VT_COUNT vs M.VOICE_TYPES)', countCppEnum(modelH, 'VoiceType', 'VT_COUNT'), (M.VOICE_TYPES || []).length);
checkCount('PD Shapes (PD_COUNT vs M.PD_SHAPES)', countCppEnum(modelH, 'PdShape', 'PD_COUNT'), (M.PD_SHAPES || []).length);
checkCount('Pluck Excite (PL_COUNT vs M.PLUCK_EXCITE)', countCppEnum(modelH, 'PluckExcite', 'PL_COUNT'), (M.PLUCK_EXCITE || []).length);
checkCount('Harmony Modes (HM_COUNT vs M.HARMONY)', countCppEnum(modelH, 'Harmony', 'HM_COUNT'), (M.HARMONY || []).length);

console.log('=== STELLATE 88 DSP REGISTRY PARITY AUDIT ===');
for (const c of checks) {
  console.log(`${c.ok ? 'ok  ' : 'FAIL'} ${c.label.padEnd(48)} C++=${String(c.cpp).padStart(3)}  UI=${String(c.ui).padStart(3)}${c.detail ? '  (' + c.detail + ')' : ''}`);
}

if (errors.length) {
  console.error(errors.join('\n'));
  console.error(`\nAUDIT RESULT: FAIL (${errors.length} mismatch${errors.length === 1 ? '' : 'es'})`);
  process.exit(1);
}
console.log(`\nAUDIT RESULT: PASS (${checks.length}/${checks.length} registries in exact parity)`);
