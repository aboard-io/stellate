// Stellate 88 ModelKit — Layer 1 (MIT)
// Dedicated physical modeling SDK for BUILT instruments (exciters, resonators, radiators),
// spec validation, SPL code generation, and loading kits/model-kit/registry.json, instruments/, parts/.
// Zero static node:* imports; works natively in both browsers and Node.
import { isNode, readJson, optionalAsset } from '../shared/assets.mjs';
import { KitRangeError, KitTypeError } from '../shared/errors.mjs';
import { assertDenseArray, assertFiniteNumber, assertNonEmptyString, assertRecord } from '../shared/validate.mjs';

/**
 * @typedef {import('./index.d.ts').ModelParamValue} ModelParamValue
 * @typedef {import('./index.d.ts').ModelPartSpec} ModelPartSpec
 * @typedef {import('./index.d.ts').ModelJoinSpec} ModelJoinSpec
 * @typedef {import('./index.d.ts').ModelMoveSpec} ModelMoveSpec
 * @typedef {import('./index.d.ts').ModelMoveInput} ModelMoveInput
 * @typedef {import('./index.d.ts').ModelControlSpec} ModelControlSpec
 * @typedef {import('./index.d.ts').ModelSpec} ModelSpec
 * @typedef {import('./index.d.ts').ModelValidationResult} ModelValidationResult
 * @typedef {import('./index.d.ts').ModelRegistryData} ModelRegistryData
 * @typedef {import('./index.d.ts').LoadedModelRegistry} LoadedModelRegistry
 */

const NODE_FS = 'node:fs/promises';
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
 * Add a part (exciter, resonator, or radiator) to a model spec. Mutates and returns spec.
 * @param {ModelSpec} spec
 * @param {string} id
 * @param {string} kind
 * @param {Readonly<Record<string, ModelParamValue>>} [set={}]
 * @param {readonly string[]} [fit=[]]
 * @returns {ModelSpec}
 */
export function addPart(spec, id, kind, set = {}, fit = []) {
  assertRecord(spec, 'spec', 'Model spec');
  if (!Array.isArray(spec.parts)) throw new KitTypeError('INVALID_TYPE', 'spec.parts', 'spec.parts must be an array.');
  const cleanId = assertNonEmptyString(id, 'id', 'Part id');
  const cleanKind = assertNonEmptyString(kind, 'kind', 'Part kind');
  const safeSet = set === undefined ? {} : assertRecord(set, 'set', 'Part parameters');
  const safeFit = fit === undefined ? [] : assertDenseArray(fit, 'fit', 'Fit parameters');
  spec.parts.push({
    id: cleanId,
    kind: cleanKind,
    set: /** @type {Record<string, ModelParamValue>} */ ({ ...safeSet }),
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
  assertRecord(spec, 'spec', 'Model spec');
  if (!Array.isArray(spec.joins)) throw new KitTypeError('INVALID_TYPE', 'spec.joins', 'spec.joins must be an array.');
  assertRecord(join, 'join', 'Model join');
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
  assertRecord(spec, 'spec', 'Model spec');
  if (!Array.isArray(spec.controls)) throw new KitTypeError('INVALID_TYPE', 'spec.controls', 'spec.controls must be an array.');
  const cleanName = assertNonEmptyString(name, 'name', 'Control name');
  if (typeof tip !== 'string') throw new KitTypeError('INVALID_TYPE', 'tip', 'Control tip must be a string.');
  const cleanValue = assertFiniteNumber(value, 'value', 'Control value');
  const safeMoves = assertDenseArray(moves, 'moves', 'Control moves');
  /** @type {ModelMoveSpec[]} */
  const copiedMoves = safeMoves.map((raw, i) => {
    const m = assertRecord(raw, `moves[${i}]`, `Move ${i}`);
    const part = assertNonEmptyString(m['part'], `moves[${i}].part`, 'Move part');
    const param = assertNonEmptyString(m['param'], `moves[${i}].param`, 'Move param');
    const lo = assertFiniteNumber(m['lo'], `moves[${i}].lo`, 'Move lo');
    const hi = assertFiniteNumber(m['hi'], `moves[${i}].hi`, 'Move hi');
    const curve = m['curve'] === undefined ? 'linear' : m['curve'];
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
  assertRecord(spec, 'spec', 'Model spec');
  const safeOpts = opts === undefined ? {} : assertRecord(opts, 'opts', 'Play options');
  for (const field of ['soft', 'loud', 'release']) {
    if (safeOpts[field] !== undefined) {
      assertFiniteNumber(safeOpts[field], `opts.${field}`, `play.${field}`);
    }
  }
  spec.play = { ...spec.play, .../** @type {Partial<ModelSpec['play']>} */ (safeOpts) };
  return spec;
}

/**
 * Keep validation and code generation in step with ui/spl/libraries/instrument.spl.
 * @param {unknown} join
 * @returns {{ name: string; refs: string[]; args: unknown[] } | null}
 */
function joinCall(join) {
  if (!join || typeof join !== 'object' || Array.isArray(join)) return null;
  const j = /** @type {Record<string, unknown>} */ (join);
  const { excite, on, bridge, strings, tie, between, junction, common, areas } = j;
  if (typeof excite === 'string' && excite && typeof on === 'string' && on) {
    return { name: 'excite', refs: [excite, on], args: [excite, on] };
  }
  if (typeof bridge === 'string' && bridge && Array.isArray(strings)) {
    return { name: 'bridge', refs: [bridge, ...strings.map(String)], args: [bridge, strings] };
  }
  if (Array.isArray(tie) && tie.length === 2) {
    return { name: 'tie', refs: tie.map(String), args: [...tie, j['area'] ?? 0.001] };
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
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) {
    return { ok: false, errors: ['Model spec must be an object'] };
  }
  const s = /** @type {Record<string, unknown>} */ (spec);
  if (typeof s['instrument'] !== 'string' || !s['instrument'].trim()) {
    errors.push('Model spec requires a non-empty instrument name');
  }
  for (const field of ['joins', 'radiate', 'controls']) {
    if (s[field] != null && !Array.isArray(s[field])) errors.push(`Model ${field} must be an array`);
  }
  const play = s['play'] && typeof s['play'] === 'object' && !Array.isArray(s['play'])
    ? /** @type {Record<string, unknown>} */ (s['play'])
    : null;
  for (const field of ['soft', 'loud', 'release']) {
    if (play?.[field] != null && (typeof play[field] !== 'number' || !Number.isFinite(play[field]))) {
      errors.push(`play.${field} must be a finite number`);
    }
  }
  if (s['gain'] != null && (typeof s['gain'] !== 'number' || !Number.isFinite(s['gain']))) {
    errors.push('Model gain must be finite');
  }
  const range = s['range'];
  if (range != null && (
    !Array.isArray(range)
    || range.length !== 2
    || !range.every(n => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 127)
    || /** @type {number} */ (range[0]) > /** @type {number} */ (range[1])
  )) {
    errors.push('Model range must be an ordered pair of MIDI keys in 0..127');
  }
  const parts = Array.isArray(s['parts']) ? s['parts'] : [];
  if (!parts.length) errors.push('Model spec requires at least one part');
  if (parts.length > BUILT_LIMITS.maxParts) {
    errors.push(`Too many parts (${parts.length} > max ${BUILT_LIMITS.maxParts})`);
  }
  /** @type {Map<string, { id: string; kind: string }>} */
  const ids = new Map();
  for (const rawP of parts) {
    const p = rawP && typeof rawP === 'object' ? /** @type {Record<string, unknown>} */ (rawP) : null;
    const pid = p?.['id'];
    const pkind = p?.['kind'];
    if (typeof pid !== 'string' || !pid.trim()) errors.push('Part is missing id');
    else if (ids.has(pid)) errors.push(`Duplicate part id: ${pid}`);
    else ids.set(pid, { id: pid, kind: typeof pkind === 'string' ? pkind : '' });
    if (typeof pkind !== 'string' || !ALL_KINDS.has(pkind)) errors.push(`Unknown part kind: ${String(pkind)}`);
  }
  const controls = Array.isArray(s['controls']) ? s['controls'] : [];
  if (controls.length > BUILT_LIMITS.maxControls) {
    errors.push(`Too many controls (${controls.length} > max ${BUILT_LIMITS.maxControls})`);
  }
  for (const rawC of controls) {
    const c = rawC && typeof rawC === 'object' ? /** @type {Record<string, unknown>} */ (rawC) : null;
    const cname = c?.['name'];
    const ctip = c?.['tip'];
    const cval = c?.['value'];
    if (typeof cname !== 'string' || !cname.trim() || cname.length > BUILT_LIMITS.maxControlName) {
      errors.push(`Control name "${String(cname)}" must be 1..${BUILT_LIMITS.maxControlName} chars`);
    }
    if (typeof ctip === 'string' && ctip.length > BUILT_LIMITS.maxTipLen) {
      errors.push(`Control "${String(cname)}" tip exceeds ${BUILT_LIMITS.maxTipLen} chars`);
    }
    if (cval != null && (typeof cval !== 'number' || !Number.isFinite(cval) || cval < 0 || cval > 1)) {
      errors.push(`Control "${String(cname)}" needs a value in 0..1`);
    }
    const moves = c?.['moves'];
    if (!Array.isArray(moves)) {
      errors.push(`Control "${String(cname)}" needs an array of moves`);
      continue;
    }
    for (const rawM of moves) {
      const m = rawM && typeof rawM === 'object' ? /** @type {Record<string, unknown>} */ (rawM) : null;
      const mparam = m?.['param'];
      const mlo = m?.['lo'];
      const mhi = m?.['hi'];
      const mcurve = m?.['curve'];
      const mpart = m?.['part'];
      if (!m || typeof mparam !== 'string' || !mparam.trim()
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
  const playExciters = Array.isArray(play?.['exciters']) ? play['exciters'] : [];
  if (!playExciters.length) {
    errors.push('play.exciters must name at least one exciter part');
  }
  for (const rawEx of playExciters) {
    const ex = String(rawEx);
    const p = ids.get(ex);
    if (!p) errors.push(`play.exciters references missing part: ${ex}`);
    else if (!EXCITER_SET.has(p.kind)) errors.push(`play.exciters part "${ex}" has non-exciter kind: ${p.kind}`);
  }
  const playDampers = Array.isArray(play?.['dampers']) ? play['dampers'] : [];
  for (const rawD of playDampers) {
    const damper = String(rawD);
    if (!ids.has(damper)) errors.push(`play.dampers references missing part: ${damper}`);
  }
  const joins = Array.isArray(s['joins']) ? s['joins'] : [];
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
  assertRecord(spec, 'spec', 'Model spec');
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
 * Read the fitted model catalogue and calibration history bundled with ModelKit.
 * Node lists instrument and part directories. Browsers return model IDs as
 * strings and an empty parts list. A missing registry yields an empty catalogue.
 * @returns {Promise<LoadedModelRegistry>}
 */
export async function loadModelRegistry() {
  const raw = await optionalAsset(MODEL_REGISTRY_URL, readJson, { models: [], runs: [], latest: null });
  const registry = /** @type {ModelRegistryData} */ (raw);
  /** @type {string[]} */
  let instruments = [];
  /** @type {string[]} */
  let parts = [];
  if (isNode) {
    const fsMod = /** @type {{ readdir(u: URL, o: { withFileTypes: true }): Promise<Array<{ name: string; isDirectory(): boolean }>> }} */ (
      await import(NODE_FS)
    );
    /** @param {URL} url */
    async function listDirs(url) {
      try {
        const entries = await fsMod.readdir(url, { withFileTypes: true });
        return entries.filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
      } catch (error) {
        const code = typeof error === 'object' && error !== null ? /** @type {{ code?: unknown }} */ (error).code : undefined;
        if (code === 'ENOENT') return [];
        throw error;
      }
    }
    [instruments, parts] = await Promise.all([listDirs(INSTRUMENTS_URL), listDirs(PARTS_URL)]);
  } else if (Array.isArray(registry?.models)) {
    instruments = registry.models
      .map(m => m?.id ?? m?.name)
      .filter(id => id != null)
      .map(String)
      .sort();
  }
  return { registry, instruments, parts };
}
