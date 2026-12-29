// Stellate 88 ModelKit — Layer 1 (MIT)
// Dedicated physical modeling SDK for BUILT instruments (exciters, resonators, radiators),
// spec validation, SPL code generation, and loading kits/model-kit/registry.json, instruments/, parts/.
// Zero static node:* imports; works natively in both browsers and Node.
import { isNode, readJson, optionalAsset } from '../shared/assets.mjs';
import { KitRangeError, KitTypeError } from '../shared/errors.mjs';
import {
  assertDenseArray,
  assertFiniteNumber,
  assertNonEmptyString,
  assertObject,
  errorCode,
  isRecord,
  ownProp,
  readFields,
  readOptionalFields,
} from '../shared/validate.mjs';

/**
 * @typedef {import('./index.d.ts').ModelParamValue} ModelParamValue
 * @typedef {import('./index.d.ts').ModelPartSpec} ModelPartSpec
 * @typedef {import('./index.d.ts').ModelJoinSpec} ModelJoinSpec
 * @typedef {import('./index.d.ts').ModelMoveSpec} ModelMoveSpec
 * @typedef {import('./index.d.ts').ModelMoveInput} ModelMoveInput
 * @typedef {import('./index.d.ts').ModelControlSpec} ModelControlSpec
 * @typedef {import('./index.d.ts').ModelSpec} ModelSpec
 * @typedef {import('./index.d.ts').ModelValidationResult} ModelValidationResult
 * @typedef {import('./index.d.ts').FittedModel} FittedModel
 * @typedef {import('./index.d.ts').ModelFitRun} ModelFitRun
 * @typedef {import('./index.d.ts').ModelRegistryData} ModelRegistryData
 * @typedef {import('./index.d.ts').LoadedModelRegistry} LoadedModelRegistry
 */

const MODEL_REGISTRY_URL = new URL('./registry.json', import.meta.url);
const INSTRUMENTS_URL = new URL('../../instruments/', import.meta.url);
const PARTS_URL = new URL('../../parts/', import.meta.url);

export const BUILT_LIMITS = Object.freeze({
  maxParts: 32,
  maxControls: 7,
  maxControlName: 8,
  maxTipLen: 79,
});

/** @type {readonly string[]} */
export const RESONATORS = Object.freeze([
  'bar', 'board', 'bolt', 'bore', 'bus', 'drum', 'duct', 'pipe',
  'plate', 'plate.free', 'slide', 'string.bridged', 'string.modes',
  'string.pickup', 'string.prepared', 'string.tangent', 'string.wave', 'tract', 'tube',
]);

/** @type {readonly string[]} */
export const EXCITERS = Object.freeze([
  'bow', 'ddsp', 'fold', 'folds', 'glottis', 'hammer', 'jet', 'jet.flute',
  'lips', 'mallet', 'osc.blep', 'osc.fm', 'osc.noise', 'osc.supersaw',
  'player', 'plectrum', 'rattle', 'reed', 'slap', 'tangent', 'wind',
]);

/** @type {readonly string[]} */
export const RADIATORS = Object.freeze([
  'air', 'bell', 'body', 'chorus.ens', 'filter.ladder', 'filter.svf',
  'none', 'pickup', 'room', 'shaper.fold',
]);

const ALL_KINDS = new Set([...RESONATORS, ...EXCITERS, ...RADIATORS]);
const EXCITER_SET = new Set(EXCITERS);

/**
 * Create a new mutable/serializable BUILT physical model specification (returns a fresh copy).
 * @param {string} [name='Untitled Model']
 * @returns {ModelSpec}
 */
export function createModelSpec(name = 'Untitled Model') {
  if (typeof name !== 'string') {
    throw new KitTypeError('INVALID_TYPE', 'name', 'Model name must be a string.');
  }
  return {
    instrument: name.trim() || 'Untitled Model',
    parts: [],
    joins: [],
    radiate: [],
    controls: [],
    play: { exciters: [], dampers: [], soft: 0.3, loud: 1, release: 0 },
    gain: 0.35,
    range: [36, 96],
  };
}

/**
 * Validate a part parameter value at runtime.
 * @param {unknown} value
 * @param {string} path
 * @returns {ModelParamValue}
 */
function checkModelParamValue(value, path) {
  if (typeof value === 'number' || typeof value === 'string' || typeof value === 'boolean') return value;
  if (Array.isArray(value)) {
    return assertDenseArray(value, path, 'Parameter vector').map((v, i) => assertFiniteNumber(v, `${path}[${i}]`, 'Vector element'));
  }
  throw new KitTypeError('INVALID_TYPE', path, 'Model parameter must be a number, string, boolean, or numeric array.');
}

/**
 * Add a part (exciter, resonator, or radiator) to a model spec. Mutates and returns spec.
 * @param {ModelSpec} spec
 * @param {string} id
 * @param {string} kind
 * @param {Readonly<Record<string, ModelParamValue>>} [set={}]
 * @param {readonly string[]} [fit=[]]
 * @returns {ModelSpec}
 */
export function addPart(spec, id, kind, set = {}, fit = []) {
  assertObject(spec, 'spec', 'Model spec');
  if (!Array.isArray(spec.parts)) throw new KitTypeError('INVALID_TYPE', 'spec.parts', 'spec.parts must be an array.');
  const cleanId = assertNonEmptyString(id, 'id', 'Part id');
  const cleanKind = assertNonEmptyString(kind, 'kind', 'Part kind');
  const safeSet = readOptionalFields(set, 'set', 'Part parameters');
  const safeFit = fit === undefined ? [] : assertDenseArray(fit, 'fit', 'Fit parameters');
  /** @type {Record<string, ModelParamValue>} */
  const copiedSet = {};
  for (const [k, v] of safeSet.entries()) {
    copiedSet[k] = checkModelParamValue(v, `set.${k}`);
  }
  spec.parts.push({
    id: cleanId,
    kind: cleanKind,
    set: copiedSet,
    fit: safeFit.map(String),
  });
  return spec;
}

/**
 * Add a physical coupling join (e.g. `{ excite: 'mallet', on: 'bar' }`). Mutates and returns spec.
 * @param {ModelSpec} spec
 * @param {ModelJoinSpec} join
 * @returns {ModelSpec}
 */
export function addJoin(spec, join) {
  assertObject(spec, 'spec', 'Model spec');
  if (!Array.isArray(spec.joins)) throw new KitTypeError('INVALID_TYPE', 'spec.joins', 'spec.joins must be an array.');
  assertObject(join, 'join', 'Model join');
  spec.joins.push({ ...join });
  return spec;
}

/**
 * Add a macro control binding (`moves`: `[{ part, param, lo, hi, curve }]`). Mutates and returns spec.
 * @param {ModelSpec} spec
 * @param {string} name
 * @param {string} tip
 * @param {number} [value=0.5]
 * @param {readonly ModelMoveInput[]} [moves=[]]
 * @returns {ModelSpec}
 */
export function addControl(spec, name, tip, value = 0.5, moves = []) {
  assertObject(spec, 'spec', 'Model spec');
  if (!Array.isArray(spec.controls)) throw new KitTypeError('INVALID_TYPE', 'spec.controls', 'spec.controls must be an array.');
  const cleanName = assertNonEmptyString(name, 'name', 'Control name');
  if (typeof tip !== 'string') throw new KitTypeError('INVALID_TYPE', 'tip', 'Control tip must be a string.');
  const cleanValue = assertFiniteNumber(value, 'value', 'Control value');
  const safeMoves = assertDenseArray(moves, 'moves', 'Control moves');
  /** @type {ModelMoveSpec[]} */
  const copiedMoves = safeMoves.map((raw, i) => {
    const m = readFields(raw, `moves[${i}]`, `Move ${i}`);
    const part = assertNonEmptyString(m.get('part'), `moves[${i}].part`, 'Move part');
    const param = assertNonEmptyString(m.get('param'), `moves[${i}].param`, 'Move param');
    const lo = assertFiniteNumber(m.get('lo'), `moves[${i}].lo`, 'Move lo');
    const hi = assertFiniteNumber(m.get('hi'), `moves[${i}].hi`, 'Move hi');
    const curve = m.get('curve') === undefined ? 'linear' : m.get('curve');
    if (curve !== 'linear' && curve !== 'exp') {
      throw new KitTypeError('UNKNOWN_VALUE', `moves[${i}].curve`, `Unknown curve "${String(curve)}".`);
    }
    return { part, param, lo, hi, curve };
  });
  spec.controls.push({ name: cleanName, tip, value: cleanValue, moves: copiedMoves });
  return spec;
}

/**
 * Configure note playback (exciters, dampers, velocity drive, release time). Mutates and returns spec.
 * @param {ModelSpec} spec
 * @param {Partial<ModelSpec['play']>} [opts={}]
 * @returns {ModelSpec}
 */
export function setPlay(spec, opts = {}) {
  assertObject(spec, 'spec', 'Model spec');
  const safeOpts = readOptionalFields(opts, 'opts', 'Play options');
  const soft = safeOpts.has('soft') ? assertFiniteNumber(safeOpts.get('soft'), 'opts.soft', 'play.soft') : undefined;
  const loud = safeOpts.has('loud') ? assertFiniteNumber(safeOpts.get('loud'), 'opts.loud', 'play.loud') : undefined;
  const release = safeOpts.has('release') ? assertFiniteNumber(safeOpts.get('release'), 'opts.release', 'play.release') : undefined;
  const rawExciters = safeOpts.get('exciters');
  const exciters = rawExciters !== undefined ? assertDenseArray(rawExciters, 'opts.exciters', 'Play exciters').map(String) : undefined;
  const rawDampers = safeOpts.get('dampers');
  const dampers = rawDampers !== undefined ? assertDenseArray(rawDampers, 'opts.dampers', 'Play dampers').map(String) : undefined;
  spec.play = {
    ...spec.play,
    ...(exciters !== undefined ? { exciters } : {}),
    ...(dampers !== undefined ? { dampers } : {}),
    ...(soft !== undefined ? { soft } : {}),
    ...(loud !== undefined ? { loud } : {}),
    ...(release !== undefined ? { release } : {}),
  };
  return spec;
}

/**
 * Keep validation and code generation in step with ui/spl/libraries/instrument.spl.
 * @param {unknown} join
 * @returns {{ name: string; refs: string[]; args: unknown[] } | null}
 */
function joinCall(join) {
  if (!isRecord(join)) return null;
  const excite = ownProp(join, 'excite');
  const on = ownProp(join, 'on');
  const bridge = ownProp(join, 'bridge');
  const strings = ownProp(join, 'strings');
  const tie = ownProp(join, 'tie');
  const between = ownProp(join, 'between');
  const junction = ownProp(join, 'junction');
  const common = ownProp(join, 'common');
  const areas = ownProp(join, 'areas');
  if (typeof excite === 'string' && excite && typeof on === 'string' && on) {
    return { name: 'excite', refs: [excite, on], args: [excite, on] };
  }
  if (typeof bridge === 'string' && bridge && Array.isArray(strings)) {
    return { name: 'bridge', refs: [bridge, ...strings.map(String)], args: [bridge, strings] };
  }
  if (Array.isArray(tie) && tie.length === 2) {
    return { name: 'tie', refs: tie.map(String), args: [...tie, ownProp(join, 'area') ?? 0.001] };
  }
  if (typeof excite === 'string' && excite && Array.isArray(between) && between.length === 2) {
    return { name: 'between', refs: [excite, ...between.map(String)], args: [excite, ...between] };
  }
  if (typeof excite === 'string' && excite && Array.isArray(junction)) {
    const refs = [excite, ...junction.map(String)];
    if (common === 'flow') return { name: 'unison', refs, args: [excite, junction] };
    if (common === 'effort' && Array.isArray(areas) && areas.length === junction.length) {
      return { name: 'chest', refs, args: [excite, junction, areas] };
    }
  }
  return null;
}

/**
 * Validate a BUILT model spec against engine limits and part/curve rules.
 * Never throws on malformed data; returns `{ ok, errors }`.
 * @param {unknown} spec
 * @returns {ModelValidationResult}
 */
export function validateModelSpec(spec) {
  /** @type {string[]} */
  const errors = [];
  if (!isRecord(spec)) {
    return { ok: false, errors: ['Model spec must be an object'] };
  }
  const instrument = ownProp(spec, 'instrument');
  if (typeof instrument !== 'string' || !instrument.trim()) {
    errors.push('Model spec requires a non-empty instrument name');
  }
  for (const field of ['joins', 'radiate', 'controls']) {
    const val = ownProp(spec, field);
    if (val != null && !Array.isArray(val)) errors.push(`Model ${field} must be an array`);
  }
  const playRaw = ownProp(spec, 'play');
  const play = isRecord(playRaw) ? playRaw : null;
  for (const field of ['soft', 'loud', 'release']) {
    const fv = play ? ownProp(play, field) : undefined;
    if (fv != null && (typeof fv !== 'number' || !Number.isFinite(fv))) {
      errors.push(`play.${field} must be a finite number`);
    }
  }
  const gain = ownProp(spec, 'gain');
  if (gain != null && (typeof gain !== 'number' || !Number.isFinite(gain))) {
    errors.push('Model gain must be finite');
  }
  const range = ownProp(spec, 'range');
  if (range != null) {
    const lo = Array.isArray(range) ? range[0] : undefined;
    const hi = Array.isArray(range) ? range[1] : undefined;
    if (!Array.isArray(range)
      || range.length !== 2
      || typeof lo !== 'number' || !Number.isInteger(lo) || lo < 0 || lo > 127
      || typeof hi !== 'number' || !Number.isInteger(hi) || hi < 0 || hi > 127
      || lo > hi) {
      errors.push('Model range must be an ordered pair of MIDI keys in 0..127');
    }
  }
  const rawParts = ownProp(spec, 'parts');
  const parts = Array.isArray(rawParts) ? rawParts : [];
  if (!parts.length) errors.push('Model spec requires at least one part');
  if (parts.length > BUILT_LIMITS.maxParts) {
    errors.push(`Too many parts (${parts.length} > max ${BUILT_LIMITS.maxParts})`);
  }
  /** @type {Map<string, { id: string; kind: string }>} */
  const ids = new Map();
  for (const rawP of parts) {
    const pid = ownProp(rawP, 'id');
    const pkind = ownProp(rawP, 'kind');
    if (typeof pid !== 'string' || !pid.trim()) errors.push('Part is missing id');
    else if (ids.has(pid)) errors.push(`Duplicate part id: ${pid}`);
    else ids.set(pid, { id: pid, kind: typeof pkind === 'string' ? pkind : '' });
    if (typeof pkind !== 'string' || !ALL_KINDS.has(pkind)) errors.push(`Unknown part kind: ${String(pkind)}`);
  }
  const rawControls = ownProp(spec, 'controls');
  const controls = Array.isArray(rawControls) ? rawControls : [];
  if (controls.length > BUILT_LIMITS.maxControls) {
    errors.push(`Too many controls (${controls.length} > max ${BUILT_LIMITS.maxControls})`);
  }
  for (const rawC of controls) {
    const cname = ownProp(rawC, 'name');
    const ctip = ownProp(rawC, 'tip');
    const cval = ownProp(rawC, 'value');
    if (typeof cname !== 'string' || !cname.trim() || cname.length > BUILT_LIMITS.maxControlName) {
      errors.push(`Control name "${String(cname)}" must be 1..${BUILT_LIMITS.maxControlName} chars`);
    }
    if (typeof ctip === 'string' && ctip.length > BUILT_LIMITS.maxTipLen) {
      errors.push(`Control "${String(cname)}" tip exceeds ${BUILT_LIMITS.maxTipLen} chars`);
    }
    if (cval != null && (typeof cval !== 'number' || !Number.isFinite(cval) || cval < 0 || cval > 1)) {
      errors.push(`Control "${String(cname)}" needs a value in 0..1`);
    }
    const moves = ownProp(rawC, 'moves');
    if (!Array.isArray(moves)) {
      errors.push(`Control "${String(cname)}" needs an array of moves`);
      continue;
    }
    for (const rawM of moves) {
      const mparam = ownProp(rawM, 'param');
      const mlo = ownProp(rawM, 'lo');
      const mhi = ownProp(rawM, 'hi');
      const mcurve = ownProp(rawM, 'curve');
      const mpart = ownProp(rawM, 'part');
      if (!isRecord(rawM) || typeof mparam !== 'string' || !mparam.trim()
        || typeof mlo !== 'number' || !Number.isFinite(mlo)
        || typeof mhi !== 'number' || !Number.isFinite(mhi)) {
        errors.push(`Control "${String(cname)}" needs a parameter and finite lo and hi values`);
        continue;
      }
      if (mcurve != null && mcurve !== 'linear' && mcurve !== 'exp') {
        errors.push(`Control "${String(cname)}" has unknown curve: ${String(mcurve)}`);
      }
      if (typeof mpart !== 'string' || !ids.has(mpart)) {
        errors.push(`Control "${String(cname)}" targets unknown part: ${String(mpart)}`);
      }
      if (mcurve === 'exp' && (!(mlo > 0) || !(mhi > 0))) {
        errors.push(`Control "${String(cname)}" exp curve requires lo > 0 and hi > 0 (got ${mlo}, ${mhi})`);
      }
    }
  }
  const rawExciters = play ? ownProp(play, 'exciters') : undefined;
  const playExciters = Array.isArray(rawExciters) ? rawExciters : [];
  if (!playExciters.length) {
    errors.push('play.exciters must name at least one exciter part');
  }
  for (const rawEx of playExciters) {
    const ex = String(rawEx);
    const p = ids.get(ex);
    if (!p) errors.push(`play.exciters references missing part: ${ex}`);
    else if (!EXCITER_SET.has(p.kind)) errors.push(`play.exciters part "${ex}" has non-exciter kind: ${p.kind}`);
  }
  const rawDampers = play ? ownProp(play, 'dampers') : undefined;
  const playDampers = Array.isArray(rawDampers) ? rawDampers : [];
  for (const rawD of playDampers) {
    const damper = String(rawD);
    if (!ids.has(damper)) errors.push(`play.dampers references missing part: ${damper}`);
  }
  const rawJoins = ownProp(spec, 'joins');
  const joins = Array.isArray(rawJoins) ? rawJoins : [];
  for (const join of joins) {
    const coupling = joinCall(join);
    if (!coupling) {
      errors.push('Unknown join. Use excite, between, tie, bridge, chest or unison');
      continue;
    }
    for (const ref of coupling.refs) {
      if (!ids.has(ref) && !ids.has(ref.replace(/\.\d+$/, ''))) {
        errors.push(`Join references missing part: ${ref}`);
      }
    }
  }
  return { ok: errors.length === 0, errors };
}

/**
 * Serialize a validated BUILT model spec to executable `use "instrument"` SPL code.
 * @param {ModelSpec} spec
 * @returns {string}
 */
export function modelSpecToSpl(spec) {
  assertObject(spec, 'spec', 'Model spec');
  const title = assertNonEmptyString(spec.instrument, 'spec.instrument', 'Instrument name');
  /** @param {unknown} v */
  const fmt = v => JSON.stringify(v);
  /** @param {unknown} value @param {string} path */
  const number = (value, path) => {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new KitRangeError('OUT_OF_RANGE', path, 'Expected a finite number in the model.');
    }
    return String(value);
  };
  const lines = [
    `# @title ${title.replace(/[\r\n]+/g, ' ')}`,
    'use "instrument"',
    `let i = instrument(${fmt(title)})`,
  ];
  for (const p of spec.parts || []) {
    lines.push(`part(i, ${fmt(p.id)}, ${fmt(p.kind)}, ${fmt(p.set || {})}, ${fmt(p.fit || [])})`);
  }
  for (let idx = 0; idx < (spec.joins || []).length; idx++) {
    const j = spec.joins[idx];
    const call = joinCall(j);
    if (!call) throw new KitTypeError('UNKNOWN_VALUE', `spec.joins[${idx}]`, 'Unknown model join.');
    lines.push(`${call.name}(i, ${call.args.map(fmt).join(', ')})`);
  }
  for (const r of spec.radiate || []) {
    lines.push(`radiate(i, ${fmt(r.from)}, ${fmt(r.to)})`);
  }
  const pl = spec.play || { exciters: [], dampers: [], soft: 0.3, loud: 1, release: 0 };
  lines.push(`play(i, ${fmt(pl.exciters || [])}, ${fmt(pl.dampers || [])}, ${number(pl.soft ?? 0.3, 'spec.play.soft')}, ${number(pl.loud ?? 1, 'spec.play.loud')}, ${number(pl.release ?? 0, 'spec.play.release')})`);
  for (let ci = 0; ci < (spec.controls || []).length; ci++) {
    const c = spec.controls[ci];
    if (!c) continue;
    const moves = (c.moves || [])
      .map((m, mi) => `move(${fmt(m.part)}, ${fmt(m.param)}, ${number(m.lo, `spec.controls[${ci}].moves[${mi}].lo`)}, ${number(m.hi, `spec.controls[${ci}].moves[${mi}].hi`)}, ${fmt(m.curve || 'linear')})`)
      .join(', ');
    lines.push(`control(i, ${fmt(c.name)}, ${fmt(c.tip || '')}, ${number(c.value ?? 0.5, `spec.controls[${ci}].value`)}, [${moves}])`);
  }
  if (Array.isArray(spec.range) && spec.range.length === 2) {
    lines.push(`keys_for(i, ${number(spec.range[0], 'spec.range[0]')}, ${number(spec.range[1], 'spec.range[1]')})`);
  }
  if (spec.gain != null) lines.push(`i.gain = ${number(spec.gain, 'spec.gain')}`);
  lines.push('design.instrument instrument=i');
  return lines.join('\n') + '\n';
}

/**
 * Parse a ModelFitRun entry from registry.json.
 * @param {unknown} raw
 * @param {string} path
 * @returns {ModelFitRun}
 */
function parseFitRun(raw, path) {
  const f = readFields(raw, path, 'Model fit run');
  const scopeRaw = f.get('scope');
  const backendRaw = f.get('backend');
  const refitRaw = f.get('refitCount');
  /** @type {Record<string, number>} */
  const byFamily = {};
  const bf = readOptionalFields(f.get('byFamily'), `${path}.byFamily`, 'Scores by family');
  for (const [k, v] of bf.entries()) {
    if (typeof v === 'number' && Number.isFinite(v)) byFamily[k] = v;
  }
  return {
    timestamp: typeof f.get('timestamp') === 'string' ? String(f.get('timestamp')) : '',
    modelCount: typeof f.get('modelCount') === 'number' ? Number(f.get('modelCount')) : 0,
    ...(typeof refitRaw === 'number' ? { refitCount: refitRaw } : {}),
    ...(scopeRaw === 'percussion' || scopeRaw === 'all' ? { scope: scopeRaw } : {}),
    ...(typeof backendRaw === 'string' ? { backend: backendRaw } : {}),
    avgScore: typeof f.get('avgScore') === 'number' ? Number(f.get('avgScore')) : 0,
    totalNans: typeof f.get('totalNans') === 'number' ? Number(f.get('totalNans')) : 0,
    byFamily,
  };
}

/**
 * Parse a FittedModel entry from registry.json.
 * @param {unknown} raw
 * @param {string} path
 * @returns {FittedModel}
 */
function parseFittedModel(raw, path) {
  const f = readFields(raw, path, 'Fitted model');
  const paramsRaw = f.get('params');
  const baseVecRaw = f.get('baseVec');
  const bestVecRaw = f.get('bestVec');
  return {
    id: typeof f.get('id') === 'number' ? Number(f.get('id')) : 0,
    prog: typeof f.get('prog') === 'number' ? Number(f.get('prog')) : 0,
    name: typeof f.get('name') === 'string' ? String(f.get('name')) : '',
    family: typeof f.get('family') === 'string' ? String(f.get('family')) : '',
    sample: typeof f.get('sample') === 'string' ? String(f.get('sample')) : '',
    params: Array.isArray(paramsRaw) ? paramsRaw.map(String) : [],
    baseVec: Array.isArray(baseVecRaw) ? baseVecRaw.map(v => (typeof v === 'number' ? v : 0)) : [],
    bestVec: Array.isArray(bestVecRaw) ? bestVecRaw.map(v => (typeof v === 'number' ? v : 0)) : [],
    baseScore: typeof f.get('baseScore') === 'number' ? Number(f.get('baseScore')) : 0,
    bestScore: typeof f.get('bestScore') === 'number' ? Number(f.get('bestScore')) : 0,
    delta: typeof f.get('delta') === 'number' ? Number(f.get('delta')) : 0,
    rmsDb: typeof f.get('rmsDb') === 'number' ? Number(f.get('rmsDb')) : 0,
    nans: typeof f.get('nans') === 'number' ? Number(f.get('nans')) : 0,
  };
}

/**
 * Parse ModelRegistryData at runtime.
 * @param {unknown} raw
 * @returns {ModelRegistryData}
 */
function parseModelRegistry(raw) {
  const f = readFields(raw, 'registry', 'Model registry');
  const rawModels = f.get('models');
  const rawRuns = f.get('runs');
  const rawLatest = f.get('latest');
  const models = Array.isArray(rawModels)
    ? rawModels.map((m, i) => parseFittedModel(m, `registry.models[${i}]`))
    : [];
  const runs = Array.isArray(rawRuns)
    ? rawRuns.map((r, i) => parseFitRun(r, `registry.runs[${i}]`))
    : [];
  const latest = isRecord(rawLatest) ? parseFitRun(rawLatest, 'registry.latest') : null;
  return { models, runs, latest };
}

/**
 * Read the fitted model catalogue and calibration history bundled with ModelKit.
 * Node lists instrument and part directories. Browsers return model IDs as
 * strings and an empty parts list. A missing registry yields an empty catalogue.
 * @returns {Promise<LoadedModelRegistry>}
 */
export async function loadModelRegistry() {
  const raw = await optionalAsset(MODEL_REGISTRY_URL, readJson, null);
  const registry = raw === null ? { models: [], runs: [], latest: null } : parseModelRegistry(raw);
  /** @type {string[]} */
  let instruments = [];
  /** @type {string[]} */
  let parts = [];
  if (isNode) {
    const fsMod = await import('node:fs/promises');
    /** @param {URL} url */
    async function listDirs(url) {
      try {
        const entries = await fsMod.readdir(url, { withFileTypes: true });
        return entries.filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
      } catch (error) {
        if (errorCode(error) === 'ENOENT') return [];
        throw error;
      }
    }
    [instruments, parts] = await Promise.all([listDirs(INSTRUMENTS_URL), listDirs(PARTS_URL)]);
  } else {
    instruments = registry.models
      .map(m => m.id ?? m.name)
      .filter(id => id != null)
      .map(String)
      .sort();
  }
  return { registry, instruments, parts };
}
