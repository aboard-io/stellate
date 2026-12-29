// Stellate 88 ModelKit — Layer 1 (MIT)
// Dedicated physical modeling SDK for BUILT instruments (exciters, resonators, radiators),
// spec validation, SPL code generation, and loading kits/model-kit/registry.json, instruments/, parts/.
// Zero static node:* imports; works natively in both browsers and Node.
import { isNode, readJson, optionalAsset } from '../shared/assets.mjs';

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

export const RESONATORS = Object.freeze([
  'bar', 'board', 'bolt', 'bore', 'bus', 'drum', 'duct', 'pipe',
  'plate', 'plate.free', 'slide', 'string.bridged', 'string.modes',
  'string.pickup', 'string.prepared', 'string.tangent', 'string.wave', 'tract', 'tube',
]);

export const EXCITERS = Object.freeze([
  'bow', 'ddsp', 'fold', 'folds', 'glottis', 'hammer', 'jet', 'jet.flute',
  'lips', 'mallet', 'osc.blep', 'osc.fm', 'osc.noise', 'osc.supersaw',
  'plectrum', 'rattle', 'reed', 'slap', 'tangent', 'wind',
]);

export const RADIATORS = Object.freeze([
  'air', 'bell', 'body', 'chorus.ens', 'filter.ladder', 'filter.svf',
  'none', 'pickup', 'room', 'shaper.fold',
]);

const ALL_KINDS = new Set([...RESONATORS, ...EXCITERS, ...RADIATORS]);
const EXCITER_SET = new Set(EXCITERS);

/** Create a new mutable/serializable BUILT physical model specification. */
export function createModelSpec(name = 'Untitled Model') {
  return {
    instrument: String(name).trim() || 'Untitled Model',
    parts: [],
    joins: [],
    radiate: [],
    controls: [],
    play: { exciters: [], dampers: [], soft: 0.3, loud: 1, release: 0 },
    gain: 0.35,
    range: [36, 96],
  };
}

/** Add a part (exciter, resonator, or radiator) to a model spec. */
export function addPart(spec, id, kind, set = {}, fit = []) {
  spec.parts.push({ id: String(id), kind: String(kind), set: { ...set }, fit: [...fit] });
  return spec;
}

/** Add a physical coupling join (e.g. `{ excite: 'mallet', on: 'bar' }`). */
export function addJoin(spec, join) {
  spec.joins.push({ ...join });
  return spec;
}

/** Add a macro control binding (`moves`: `[{ part, param, lo, hi, curve }]`). */
export function addControl(spec, name, tip, value = 0.5, moves = []) {
  spec.controls.push({
    name: String(name),
    tip: String(tip),
    value: Number(value),
    moves: moves.map(m => ({ ...m, curve: m.curve || 'linear' })),
  });
  return spec;
}

/** Configure note playback (exciters, dampers, velocity drive, release time). */
export function setPlay(spec, opts = {}) {
  spec.play = { ...spec.play, ...opts };
  return spec;
}

// Keep validation and code generation in step with ui/spl/libraries/instrument.spl.
function joinCall(join) {
  if (!join) return null;
  const { excite, on, bridge, strings, tie, between, junction, common, areas } = join;
  if (excite && on) return { name: 'excite', refs: [excite, on], args: [excite, on] };
  if (bridge && Array.isArray(strings)) {
    return { name: 'bridge', refs: [bridge, ...strings], args: [bridge, strings] };
  }
  if (Array.isArray(tie) && tie.length === 2) {
    return { name: 'tie', refs: tie, args: [...tie, join.area ?? 0.001] };
  }
  if (excite && Array.isArray(between) && between.length === 2) {
    return { name: 'between', refs: [excite, ...between], args: [excite, ...between] };
  }
  if (excite && Array.isArray(junction)) {
    const refs = [excite, ...junction];
    if (common === 'flow') return { name: 'unison', refs, args: [excite, junction] };
    if (common === 'effort' && Array.isArray(areas) && areas.length === junction.length) {
      return { name: 'chest', refs, args: [excite, junction, areas] };
    }
  }
  return null;
}

/** Validate a BUILT model spec against engine limits and part/curve rules. */
export function validateModelSpec(spec) {
  const errors = [];
  if (!spec || typeof spec !== 'object') {
    return { ok: false, errors: ['Model spec must be an object'] };
  }
  if (typeof spec.instrument !== 'string' || !spec.instrument.trim()) {
    errors.push('Model spec requires a non-empty instrument name');
  }
  for (const field of ['joins', 'radiate', 'controls']) {
    if (spec[field] != null && !Array.isArray(spec[field])) errors.push(`Model ${field} must be an array`);
  }
  for (const field of ['soft', 'loud', 'release']) {
    if (spec.play?.[field] != null && !Number.isFinite(spec.play[field])) {
      errors.push(`play.${field} must be a finite number`);
    }
  }
  if (spec.gain != null && !Number.isFinite(spec.gain)) errors.push('Model gain must be finite');
  if (spec.range != null && (!Array.isArray(spec.range) || spec.range.length !== 2 ||
      !spec.range.every(n => Number.isInteger(n) && n >= 0 && n <= 127) || spec.range[0] > spec.range[1])) {
    errors.push('Model range must be an ordered pair of MIDI keys in 0..127');
  }
  const parts = Array.isArray(spec.parts) ? spec.parts : [];
  if (!parts.length) errors.push('Model spec requires at least one part');
  if (parts.length > BUILT_LIMITS.maxParts) {
    errors.push(`Too many parts (${parts.length} > max ${BUILT_LIMITS.maxParts})`);
  }
  const ids = new Map();
  for (const p of parts) {
    if (typeof p?.id !== 'string' || !p.id.trim()) errors.push('Part is missing id');
    else if (ids.has(p.id)) errors.push(`Duplicate part id: ${p.id}`);
    else ids.set(p.id, p);
    if (!ALL_KINDS.has(p?.kind)) errors.push(`Unknown part kind: ${p?.kind}`);
  }
  const controls = Array.isArray(spec.controls) ? spec.controls : [];
  if (controls.length > BUILT_LIMITS.maxControls) {
    errors.push(`Too many controls (${controls.length} > max ${BUILT_LIMITS.maxControls})`);
  }
  for (const c of controls) {
    if (typeof c?.name !== 'string' || !c.name.trim() || c.name.length > BUILT_LIMITS.maxControlName) {
      errors.push(`Control name "${c?.name}" must be 1..${BUILT_LIMITS.maxControlName} chars`);
    }
    if ((c?.tip || '').length > BUILT_LIMITS.maxTipLen) {
      errors.push(`Control "${c?.name}" tip exceeds ${BUILT_LIMITS.maxTipLen} chars`);
    }
    if (c?.value != null && (!Number.isFinite(c.value) || c.value < 0 || c.value > 1)) {
      errors.push(`Control "${c.name}" needs a value in 0..1`);
    }
    if (!Array.isArray(c?.moves)) {
      errors.push(`Control "${c?.name}" needs an array of moves`);
      continue;
    }
    for (const m of c.moves) {
      if (!m || typeof m.param !== 'string' || !m.param.trim() || !Number.isFinite(m.lo) || !Number.isFinite(m.hi)) {
        errors.push(`Control "${c.name}" needs a parameter and finite lo and hi values`);
        continue;
      }
      if (m.curve != null && m.curve !== 'linear' && m.curve !== 'exp') {
        errors.push(`Control "${c.name}" has unknown curve: ${m.curve}`);
      }
      if (!ids.has(m.part)) errors.push(`Control "${c?.name}" targets unknown part: ${m.part}`);
      if (m.curve === 'exp' && (!(m.lo > 0) || !(m.hi > 0))) {
        errors.push(`Control "${c?.name}" exp curve requires lo > 0 and hi > 0 (got ${m.lo}, ${m.hi})`);
      }
    }
  }
  const gesture = spec.play?.gesture;
  if (gesture !== undefined && (!['bow', 'brass', 'wind'].includes(gesture?.role) ||
      !controls.some(c => c?.name && c.name === gesture.control))) {
    errors.push('play.gesture needs bow, brass or wind and a control name');
  }
  const playExciters = Array.isArray(spec.play?.exciters) ? spec.play.exciters : [];
  if (!playExciters.length) {
    errors.push('play.exciters must name at least one exciter part');
  }
  for (const ex of playExciters) {
    const p = ids.get(ex);
    if (!p) errors.push(`play.exciters references missing part: ${ex}`);
    else if (!EXCITER_SET.has(p.kind)) errors.push(`play.exciters part "${ex}" has non-exciter kind: ${p.kind}`);
  }
  for (const damper of Array.isArray(spec.play?.dampers) ? spec.play.dampers : []) {
    if (!ids.has(damper)) errors.push(`play.dampers references missing part: ${damper}`);
  }
  for (const join of Array.isArray(spec.joins) ? spec.joins : []) {
    const coupling = joinCall(join);
    if (!coupling) {
      errors.push('Unknown join. Use excite, between, tie, bridge, chest or unison');
      continue;
    }
    const refs = coupling.refs;
    for (const ref of refs) {
      // SPL ports may name the part directly or use a numbered suffix (id.N).
      if (!ids.has(ref) && !ids.has(String(ref).replace(/\.\d+$/, ''))) {
        errors.push(`Join references missing part: ${ref}`);
      }
    }
  }
  return { ok: errors.length === 0, errors };
}

/** Serialize a validated BUILT model spec to executable `use "instrument"` SPL code. */
export function modelSpecToSpl(spec) {
  const fmt = v => JSON.stringify(v);
  const number = value => {
    if (!Number.isFinite(value)) throw new TypeError('Expected a finite number in the model');
    return String(value);
  };
  const lines = [
    `# @title ${spec.instrument.replace(/[\r\n]+/g, ' ')}`,
    'use "instrument"',
    `let i = instrument(${fmt(spec.instrument)})`,
  ];
  for (const p of spec.parts || []) {
    lines.push(`part(i, ${fmt(p.id)}, ${fmt(p.kind)}, ${fmt(p.set || {})}, ${fmt(p.fit || [])})`);
  }
  for (const j of spec.joins || []) {
    const call = joinCall(j);
    if (!call) throw new TypeError('Unknown model join');
    lines.push(`${call.name}(i, ${call.args.map(fmt).join(', ')})`);
  }
  for (const r of spec.radiate || []) {
    lines.push(`radiate(i, ${fmt(r.from)}, ${fmt(r.to)})`);
  }
  const pl = spec.play || {};
  lines.push(`play(i, ${fmt(pl.exciters || [])}, ${fmt(pl.dampers || [])}, ${number(pl.soft ?? 0.3)}, ${number(pl.loud ?? 1)}, ${number(pl.release ?? 0)})`);
  if (pl.gesture) lines.push(`i.play.gesture = ${fmt(pl.gesture)}`);
  for (const c of spec.controls || []) {
    const moves = (c.moves || [])
      .map(m => `move(${fmt(m.part)}, ${fmt(m.param)}, ${number(m.lo)}, ${number(m.hi)}, ${fmt(m.curve || 'linear')})`)
      .join(', ');
    lines.push(`control(i, ${fmt(c.name)}, ${fmt(c.tip || '')}, ${number(c.value ?? 0.5)}, [${moves}])`);
  }
  if (Array.isArray(spec.range) && spec.range.length === 2) {
    lines.push(`keys_for(i, ${number(spec.range[0])}, ${number(spec.range[1])})`);
  }
  if (spec.gain != null) lines.push(`i.gain = ${number(spec.gain)}`);
  lines.push('design.instrument instrument=i');
  return lines.join('\n') + '\n';
}

/**
 * Read the fitted model catalogue and calibration history bundled with ModelKit.
 * Node lists instrument and part directories. Browsers return model IDs as
 * strings and an empty parts list. A missing registry yields an empty catalogue.
 * @throws {SyntaxError} If the registry contains invalid JSON.
 */
export async function loadModelRegistry() {
  const registry = await optionalAsset(MODEL_REGISTRY_URL, readJson, { models: [], runs: [], latest: null });
  let instruments = [];
  let parts = [];
  if (isNode) {
    const fs = await import(NODE_FS);
    async function listDirs(url) {
      try {
        const entries = await fs.readdir(url, { withFileTypes: true });
        return entries.filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
      } catch (error) {
        if (error.code === 'ENOENT') return [];
        throw error;
      }
    }
    [instruments, parts] = await Promise.all([listDirs(INSTRUMENTS_URL), listDirs(PARTS_URL)]);
  } else if (Array.isArray(registry?.models)) {
    instruments = registry.models.map(m => m?.id ?? m?.name).filter(id => id != null).map(String).sort();
  }
  return { registry, instruments, parts };
}
