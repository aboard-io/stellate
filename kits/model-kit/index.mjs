// Stellate 88 ModelKit — Layer 1 (MIT)
// Dedicated physical modeling SDK for BUILT instruments (exciters, resonators, radiators),
// spec validation, SPL code generation, and loading docs/MODEL_REGISTRY.json, instruments/, parts/.
// Zero static node:* imports; works natively in both browsers and Node.
const IS_NODE = typeof process !== 'undefined' && !!process.versions?.node;
const NODE_FS = 'node:fs';
const MODEL_REGISTRY_URL = new URL('../../docs/MODEL_REGISTRY.json', import.meta.url);
const INSTRUMENTS_URL = new URL('../../instruments/', import.meta.url);
const PARTS_URL = new URL('../../parts/', import.meta.url);

async function readJson(url) {
  if (IS_NODE) {
    const fs = await import(NODE_FS);
    return JSON.parse(fs.readFileSync(url, 'utf8'));
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to load ${url}: ${res.status}`);
  return res.json();
}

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
  'player', 'plectrum', 'rattle', 'reed', 'slap', 'tangent', 'wind',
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

/** Validate a BUILT model spec against engine limits and part/curve rules. */
export function validateModelSpec(spec) {
  const errors = [];
  if (!spec || typeof spec !== 'object') {
    return { ok: false, errors: ['Model spec must be an object'] };
  }
  if (!spec.instrument || typeof spec.instrument !== 'string') {
    errors.push('Model spec requires a non-empty instrument name');
  }
  const parts = Array.isArray(spec.parts) ? spec.parts : [];
  if (!parts.length) errors.push('Model spec requires at least one part');
  if (parts.length > BUILT_LIMITS.maxParts) {
    errors.push(`Too many parts (${parts.length} > max ${BUILT_LIMITS.maxParts})`);
  }
  const ids = new Set();
  for (const p of parts) {
    if (!p?.id) errors.push('Part is missing id');
    else if (ids.has(p.id)) errors.push(`Duplicate part id: ${p.id}`);
    else ids.add(p.id);
    if (!ALL_KINDS.has(p?.kind)) errors.push(`Unknown part kind: ${p?.kind}`);
  }
  const controls = Array.isArray(spec.controls) ? spec.controls : [];
  if (controls.length > BUILT_LIMITS.maxControls) {
    errors.push(`Too many controls (${controls.length} > max ${BUILT_LIMITS.maxControls})`);
  }
  for (const c of controls) {
    if (!c?.name || c.name.length > BUILT_LIMITS.maxControlName) {
      errors.push(`Control name "${c?.name}" must be 1..${BUILT_LIMITS.maxControlName} chars`);
    }
    if ((c?.tip || '').length > BUILT_LIMITS.maxTipLen) {
      errors.push(`Control "${c?.name}" tip exceeds ${BUILT_LIMITS.maxTipLen} chars`);
    }
    for (const m of c?.moves || []) {
      if (!ids.has(m.part)) errors.push(`Control "${c?.name}" targets unknown part: ${m.part}`);
      if (m.curve === 'exp' && (!(m.lo > 0) || !(m.hi > 0))) {
        errors.push(`Control "${c?.name}" exp curve requires lo > 0 and hi > 0 (got ${m.lo}, ${m.hi})`);
      }
    }
  }
  const playExciters = Array.isArray(spec.play?.exciters) ? spec.play.exciters : [];
  if (!playExciters.length) {
    errors.push('play.exciters must name at least one exciter part');
  }
  for (const ex of playExciters) {
    const p = parts.find(q => q.id === ex);
    if (!p) errors.push(`play.exciters references missing part: ${ex}`);
    else if (!EXCITER_SET.has(p.kind)) errors.push(`play.exciters part "${ex}" has non-exciter kind: ${p.kind}`);
  }
  return { ok: errors.length === 0, errors };
}

/** Serialize a validated BUILT model spec to executable `use "instrument"` SPL code. */
export function modelSpecToSpl(spec) {
  const fmt = v => JSON.stringify(v);
  const lines = [
    `# @title ${spec.instrument}`,
    'use "instrument"',
    `let i = instrument(${fmt(spec.instrument)})`,
  ];
  for (const p of spec.parts || []) {
    lines.push(`part(i, ${fmt(p.id)}, ${fmt(p.kind)}, ${fmt(p.set || {})}, ${fmt(p.fit || [])})`);
  }
  for (const j of spec.joins || []) {
    if (j.excite && j.on) lines.push(`excite(i, ${fmt(j.excite)}, ${fmt(j.on)})`);
    else if (j.bridge && Array.isArray(j.strings)) lines.push(`bridge(i, ${fmt(j.bridge)}, ${fmt(j.strings)})`);
    else if (Array.isArray(j.tie)) lines.push(`tie(i, ${fmt(j.tie[0])}, ${fmt(j.tie[1])}, ${Number(j.area || 0.001)})`);
  }
  for (const r of spec.radiate || []) {
    lines.push(`radiate(i, ${fmt(r.from)}, ${fmt(r.to)})`);
  }
  const pl = spec.play || {};
  lines.push(`play(i, ${fmt(pl.exciters || [])}, ${fmt(pl.dampers || [])}, ${pl.soft ?? 0.3}, ${pl.loud ?? 1}, ${pl.release ?? 0})`);
  for (const c of spec.controls || []) {
    const moves = (c.moves || [])
      .map(m => `move(${fmt(m.part)}, ${fmt(m.param)}, ${m.lo}, ${m.hi}, ${fmt(m.curve || 'linear')})`)
      .join(', ');
    lines.push(`control(i, ${fmt(c.name)}, ${fmt(c.tip || '')}, ${c.value ?? 0.5}, [${moves}])`);
  }
  if (Array.isArray(spec.range) && spec.range.length === 2) {
    lines.push(`keys_for(i, ${spec.range[0]}, ${spec.range[1]})`);
  }
  if (spec.gain != null) lines.push(`i.gain = ${spec.gain}`);
  lines.push('design.instrument inst=i');
  return lines.join('\n') + '\n';
}

/** Load docs/MODEL_REGISTRY.json universally, plus directory listings of instruments/ and parts/ in Node. */
export async function loadModelRegistry() {
  let registry = { models: [], runs: [], latest: null };
  try {
    registry = await readJson(MODEL_REGISTRY_URL);
  } catch {
    registry = { models: [], runs: [], latest: null };
  }
  let instruments = [];
  let parts = [];
  if (IS_NODE) {
    const fs = await import(NODE_FS);
    const listDirs = u =>
      fs.existsSync(u)
        ? fs.readdirSync(u, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).sort()
        : [];
    instruments = listDirs(INSTRUMENTS_URL);
    parts = listDirs(PARTS_URL);
  } else if (Array.isArray(registry?.models)) {
    instruments = registry.models.map(m => m?.id || m?.name).filter(Boolean).sort();
  }
  return { registry, instruments, parts };
}
