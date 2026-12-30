import { declarations } from './registry.mjs';
/**
 * @typedef {import('./index.d.ts').InstrumentFamily} InstrumentFamily
 * @typedef {import('./index.d.ts').MainControlRole} MainControlRole
 * @typedef {import('./index.d.ts').MainControlUnit} MainControlUnit
 * @typedef {import('./index.d.ts').MainControlBinding} MainControlBinding
 * @typedef {import('./index.d.ts').MainControlLayoutIssue} MainControlLayoutIssue
 * @typedef {import('./index.d.ts').MainControlLayoutReport} MainControlLayoutReport
 * @typedef {import('./index.d.ts').PatchControlValues} PatchControlValues
 * @typedef {import('./index.d.ts').InstrumentControl} InstrumentControl
 * @typedef {import('./index.d.ts').InstrumentSpec} InstrumentSpec
 * @typedef {import('./index.d.ts').InstrumentInterpreter} InstrumentInterpreter
 */

/**
 * Attach typed KitError fields (code, path) to a native TypeError/RangeError/SyntaxError
 * without importing external modules so tools/instrument-lab.mjs can bundle this file standalone.
 * @template {Error} E
 * @param {E} err
 * @param {string} code
 * @param {string} path
 * @returns {E}
 */
function tagError(err, code, path) {
  Object.defineProperty(err, 'code', { value: code, enumerable: true });
  Object.defineProperty(err, 'path', { value: path, enumerable: true });
  return err;
}

/** @param {string} code @param {string} path @param {string} msg */
const badType = (code, path, msg) => tagError(new TypeError(msg), code, path);
/** @param {string} code @param {string} path @param {string} msg */
const badRange = (code, path, msg) => tagError(new RangeError(msg), code, path);
/** @param {string} code @param {string} path @param {string} msg */
const badSyntax = (code, path, msg) => tagError(new SyntaxError(msg), code, path);

/** The instrument family selects the renderer. A saved setting keeps its family and instrument ID (frozen). */
export const INSTRUMENT_FAMILIES = Object.freeze(/** @type {const} */ (['model', 'rack', 'analog', 'cubic', 'fm', 'sampler', 'voice', 'drums']));

/** The six synthesizer, modular, sampler and drum families declared with eight standardized main controls (frozen). */
export const SIX_INSTRUMENT_FAMILIES = Object.freeze(/** @type {const} */ (['rack', 'analog', 'cubic', 'fm', 'sampler', 'drums']));

/** Standardized positions for the eight main controls shared across the eight instrument families (frozen). */
export const MAIN_CONTROL_SLOTS = Object.freeze(/** @type {const} */ ([
  Object.freeze(/** @type {const} */ ({ index: 0, group: 0, role: 'tone', name: 'Tone' })),
  Object.freeze(/** @type {const} */ ({ index: 1, group: 0, role: 'edge', name: 'Edge' })),
  Object.freeze(/** @type {const} */ ({ index: 2, group: 1, role: 'voice_a', name: 'Source A' })),
  Object.freeze(/** @type {const} */ ({ index: 3, group: 1, role: 'voice_b', name: 'Source B' })),
  Object.freeze(/** @type {const} */ ({ index: 4, group: 2, role: 'attack', name: 'Front' })),
  Object.freeze(/** @type {const} */ ({ index: 5, group: 2, role: 'decay', name: 'Tail' })),
  Object.freeze(/** @type {const} */ ({ index: 6, group: 3, role: 'level', name: 'Level' })),
  Object.freeze(/** @type {const} */ ({ index: 7, group: 3, role: 'tune', name: 'Tune' })),
]));

const stateFields = ['family', 'id', 'controls'];
const specFields = [...stateFields, 'title', 'groups', 'preview', 'source'];
const controlFields = ['key', 'min', 'max', 'def', 'icon', 'hue', 'label', 'low', 'high'];
const bindingFields = ['index', 'role', 'key', 'target', 'unit', 'min', 'max', 'def'];
const VALID_UNITS = new Set(['Hz', '%', 'ms', 'dB', 'cents']);
/** @typedef {import('./index.d.ts').InstrumentEntry} InstrumentEntry */
const catalog = declarations;

/** Compile physical destinations separately from the original model editor. @param {string} id @returns {InstrumentEntry} */
function entryFor(id) {
  const spec = catalog.specs[id];
  if (!spec) throw badType('UNKNOWN_VALUE','id','Unknown instrument');
  const family = catalog.families[id];
  const seed = catalog.seeds[id];
  if (family && seed) return { ...family, spec, panel:spec, seed };
  const targets = catalog.main[id];
  if (!targets) throw badType('UNKNOWN_VALUE','id','Missing panel');
  const controls = targets.map((target,i) => {
    const control = target.startsWith('model.') ? spec.controls.find(c => c.key === target.slice(6)) : catalog.specs['analog']?.controls[i];
    if (!control) throw badType('UNKNOWN_VALUE','target',target);
    return control;
  });
  /** @type {MainControlBinding[]} */
  const bindings = targets.map((target,index) => {
    const c = controls[index], slot = MAIN_CONTROL_SLOTS[index];
    if (!c || !slot) throw badType('INVALID_TYPE','bindings','Missing control');
    const {key,min,max,def} = c;
    return {index,role:slot.role,key,target,min,max,def,
      unit:(index === 6 ? 'dB' : index === 7 ? 'cents' : '%')};
  });
  return {id,family:spec.family,path:'ui/spl/instruments/'+id+'.spl',preview:spec.preview ?? 60,spec,panel:{...spec,controls},bindings};
}
/** @type {Readonly<Record<string,InstrumentEntry>>} */
export const instrumentRegistry = Object.freeze(Object.fromEntries(Object.keys(catalog.specs).map(id => [id,entryFor(id)])));
const VALID_TARGETS = new Set(Object.values(instrumentRegistry).flatMap(e => e.bindings.map(b=>b.target)));
/**
 * @param {unknown} value
 * @returns {value is MainControlUnit}
 */
function isMainControlUnit(value) {
  return typeof value === 'string' && VALID_UNITS.has(value);
}

/**
 * @param {unknown} value
 * @returns {value is MainControlRole}
 */
function isMainControlRole(value) {
  return value === 'tone' || value === 'edge' || value === 'voice_a' || value === 'voice_b'
    || value === 'attack' || value === 'decay' || value === 'level' || value === 'tune';
}

/**
 * @param {unknown} value
 * @returns {value is InstrumentFamily}
 */
function isInstrumentFamily(value) {
  return value === 'model' || value === 'rack' || value === 'analog' || value === 'cubic'
    || value === 'fm' || value === 'sampler' || value === 'voice' || value === 'drums';
}

/**
 * @param {unknown} value
 * @param {string} name
 * @param {string} path
 * @param {readonly string[]} [allowed]
 * @returns {ReadonlyMap<string, unknown>}
 */
function readMap(value, name, path, allowed) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw badType('INVALID_TYPE', path, name + ' must be a map.');
  }
  if (Object.hasOwn(value, '__proto__')) {
    throw badType('UNKNOWN_FIELD', path ? path + '.__proto__' : '__proto__', name + ' must not define __proto__.');
  }
  const fields = new Map(Object.entries(value));
  if (allowed) {
    for (const key of fields.keys()) {
      if (!allowed.includes(key)) {
        throw badType('UNKNOWN_FIELD', path ? `${path}.${key}` : key, name + ' has an unknown field: ' + key + '.');
      }
    }
  }
  return fields;
}

/**
 * @param {unknown} value
 * @param {string} field
 * @param {string} path
 * @returns {string}
 */
function messageId(value, field, path) {
  if (typeof value !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(value)) {
    throw badType('INVALID_FORMAT', path, field + ' must be a message ID.');
  }
  return value;
}

/**
 * @param {ReadonlyMap<string, unknown>} spec
 * @param {readonly unknown[]} controls
 * @returns {{ title?: string; preview?: number; groups?: { label: string; about: string }[] }}
 */
function checkPresentation(spec, controls) {
  /** @type {{ title?: string; preview?: number; groups?: { label: string; about: string }[] }} */
  const out = {};
  const rawTitle = spec.get('title');
  if (rawTitle !== undefined) out.title = messageId(rawTitle, 'title', 'spec.title');
  const rawPreview = spec.get('preview');
  if (rawPreview !== undefined) out.preview = checkValue({ key: 'preview', min: 0, max: 127 }, rawPreview, 'spec.preview');
  const groups = spec.get('groups');
  if (groups === undefined) return out;
  if (!Array.isArray(groups) || groups.length !== 4 || controls.length !== 8) {
    throw badRange('OUT_OF_RANGE', 'spec.groups', 'Use four groups with two controls each.');
  }
  /** @type {{ label: string; about: string }[]} */
  const parsedGroups = [];
  for (let i = 0; i < groups.length; i++) {
    if (!Object.hasOwn(groups, i)) throw badType('INVALID_TYPE', `spec.groups[${i}]`, 'Group list must not be sparse.');
    const group = readMap(groups[i], 'Group', `spec.groups[${i}]`, ['label', 'about']);
    const label = messageId(group.get('label'), 'group label', `spec.groups[${i}].label`);
    const about = messageId(group.get('about'), 'group description', `spec.groups[${i}].about`);
    parsedGroups.push({ label, about });
  }
  out.groups = parsedGroups;
  return out;
}

/**
 * @param {unknown} value
 * @param {string} path
 * @returns {{ family: InstrumentFamily; id: string }}
 */
function identity(value, path) {
  const rec = readMap(value, 'Instrument', path);
  const family = rec.get('family');
  const id = rec.get('id');
  if (!isInstrumentFamily(family)) {
    throw badType('UNKNOWN_VALUE', `${path}.family`, 'Expected a known instrument family.');
  }
  if (typeof id !== 'string' || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id)) {
    throw badType('INVALID_FORMAT', `${path}.id`, 'Use a lowercase instrument ID such as concert-grand.');
  }
  return { family, id };
}

/**
 * @param {unknown} key
 * @param {string} path
 * @returns {string}
 */
function checkKey(key, path) {
  if (typeof key !== 'string' || !/^[a-z][a-z0-9_]*$/.test(key) || key === 'constructor') {
    throw badType('INVALID_FORMAT', path, 'Expected a lowercase instrument control key.');
  }
  return key;
}

/**
 * @param {{ key: string; min?: number; max?: number }} bounds
 * @param {unknown} value
 * @param {string} path
 * @returns {number}
 */
function checkValue({ key, min, max }, value, path) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) {
    throw badType('INVALID_TYPE', path, key + ' must be an integer.');
  }
  if ((min !== undefined && value < min) || (max !== undefined && value > max)) {
    throw badRange('OUT_OF_RANGE', path, key + ' must be between ' + min + ' and ' + max + '.');
  }
  return Object.is(value, -0) ? 0 : value;
}

/**
 * Validate and materialize a parsed InstrumentSpec plus its built default control values.
 * @param {unknown} spec
 * @param {unknown} overrides
 * @returns {{ spec: InstrumentSpec; state: { family: InstrumentFamily; id: string; controls: Record<string, number> }; hasSource: boolean }}
 */
function validateSpecAndBuild(spec, overrides) {
  const specRec = readMap(spec, 'Specification', 'spec', specFields);
  const ident = identity(spec, 'spec');
  const hasSource = specRec.has('source');
  const rawSource = specRec.get('source');
  if (rawSource !== undefined && typeof rawSource !== 'string') {
    throw badType('INVALID_TYPE', 'spec.source', 'Expected SPL source text.');
  }
  /** @type {Record<string, number>} */
  const builtControls = {};
  /** @type {InstrumentControl[]} */
  const parsedControls = [];
  const rawControls = specRec.get('controls');
  if (!Array.isArray(rawControls)) throw badType('INVALID_TYPE', 'spec.controls', 'Declare controls as an ordered list.');
  for (let i = 0; i < rawControls.length; i++) {
    if (!Object.hasOwn(rawControls, i)) throw badType('INVALID_TYPE', `spec.controls[${i}]`, 'Controls list must not be sparse.');
  }
  const pres = checkPresentation(specRec, rawControls);
  const ovRec = overrides === undefined ? new Map() : readMap(overrides, 'Overrides', 'overrides');
  for (let i = 0; i < rawControls.length; i++) {
    const cPath = `spec.controls[${i}]`;
    const control = readMap(rawControls[i], 'Control', cPath, controlFields);
    const key = checkKey(control.get('key'), `${cPath}.key`);
    const icon = control.get('icon') !== undefined ? messageId(control.get('icon'), key + '.icon', `${cPath}.icon`) : undefined;
    const hue = control.get('hue') !== undefined ? messageId(control.get('hue'), key + '.hue', `${cPath}.hue`) : undefined;
    const label = control.get('label') !== undefined ? messageId(control.get('label'), key + '.label', `${cPath}.label`) : undefined;
    const low = control.get('low') !== undefined ? messageId(control.get('low'), key + '.low', `${cPath}.low`) : undefined;
    const high = control.get('high') !== undefined ? messageId(control.get('high'), key + '.high', `${cPath}.high`) : undefined;
    if (Object.hasOwn(builtControls, key)) throw badType('DUPLICATE_VALUE', `${cPath}.key`, 'Duplicate control: ' + key + '.');
    const min = control.get('min');
    const max = control.get('max');
    const def = control.get('def');
    if (typeof min !== 'number' || typeof max !== 'number' || !Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min > max) {
      throw badRange('OUT_OF_RANGE', cPath, key + ' needs ordered integer limits.');
    }
    const cleanDef = checkValue({ key, min, max }, def, `${cPath}.def`);
    const rawVal = ovRec.has(key) ? ovRec.get(key) : cleanDef;
    builtControls[key] = checkValue({ key, min, max }, rawVal, `overrides.${key}`);
    parsedControls.push({
      key,
      min,
      max,
      def: cleanDef,
      ...(icon !== undefined ? { icon } : {}),
      ...(hue !== undefined ? { hue } : {}),
      ...(label !== undefined ? { label } : {}),
      ...(low !== undefined ? { low } : {}),
      ...(high !== undefined ? { high } : {}),
    });
  }
  for (const key of ovRec.keys()) {
    if (!Object.hasOwn(builtControls, key)) throw badType('UNKNOWN_FIELD', `overrides.${key}`, 'Unknown control: ' + key + '.');
  }
  /** @type {InstrumentSpec} */
  const parsedSpec = {
    family: ident.family,
    id: ident.id,
    controls: parsedControls,
    ...(pres.title !== undefined ? { title: pres.title } : {}),
    ...(pres.preview !== undefined ? { preview: pres.preview } : {}),
    ...(pres.groups !== undefined ? { groups: pres.groups } : {}),
    ...(typeof rawSource === 'string' ? { source: rawSource } : {}),
  };
  return {
    spec: parsedSpec,
    state: { family: ident.family, id: ident.id, controls: builtControls },
    hasSource,
  };
}

/**
 * Runtime proof that a validated state matches a concrete Spec's family, id, and control keys.
 * @template {InstrumentSpec} Spec
 * @param {Spec} spec
 * @param {{ family: InstrumentFamily; id: string; controls: Record<string, number> }} candidate
 * @returns {candidate is import('./index.d.ts').InstrumentState<Spec>}
 */
function isStateForSpec(spec, candidate) {
  if (candidate.family !== spec.family || candidate.id !== spec.id) return false;
  for (const control of spec.controls) {
    if (!Object.hasOwn(candidate.controls, control.key)) return false;
  }
  return true;
}

/**
 * Build a fresh control map in declaration order. Values are integer positions
 * with inclusive limits. Unknown keys, fractions and out-of-range edits fail.
 * The specification and edits stay untouched.
 * @template {InstrumentSpec} Spec
 * @param {Spec} spec
 * @param {Partial<import('./index.d.ts').InstrumentState<Spec>['controls']>} [overrides={}]
 * @returns {import('./index.d.ts').InstrumentState<Spec>}
 */
export function createInstrument(spec, overrides = {}) {
  const { state } = validateSpecAndBuild(spec, overrides);
  if (!isStateForSpec(spec, state)) {
    throw badType('INVALID_TYPE', 'spec', 'Built instrument state did not match specification.');
  }
  return state;
}

/**
 * Evaluate an SPL declaration in a sandboxed session without song commands or loaders.
 * @param {string} source
 * @param {InstrumentInterpreter} spl
 * @returns {Promise<ReadonlyMap<string, unknown>>}
 */
async function evaluate(source, spl) {
  if (typeof source !== 'string') throw badType('INVALID_TYPE', 'source', 'Expected SPL source text.');
  if (!spl || typeof spl !== 'object' || typeof spl.session !== 'function') {
    throw badType('INVALID_TYPE', 'spl', 'Expected an InstrumentInterpreter with .session().');
  }
  // The console can hand tests to a separate app host. Declarations stay local.
  const test = spl.parse?.(source).tests?.[0];
  if (test) throw badSyntax('SYNTAX_ERROR', 'source', 'SPL line ' + String(test.line) + ': Instrument declarations cannot run tests.');
  const session = spl.session({
    song: () => ({}),
    has: () => false,
    check: () => [],
    whyNot: () => 'Instrument declarations cannot run commands',
    exec() { throw new Error('Instrument declarations cannot run commands'); },
  });
  if (typeof session?.run !== 'function' || typeof session.sess !== 'function') {
    throw badType('INVALID_TYPE', 'spl.session', 'Expected a session with run() and sess().');
  }
  let result;
  try {
    result = await session.run(source);
  } catch (cause) {
    throw tagError(new Error('SPL execution failed.', { cause }), 'IO_ERROR', 'spl.session.run');
  }
  if (typeof result?.ok !== 'boolean') {
    throw badType('INVALID_TYPE', 'spl.session.run', 'Expected a boolean success flag.');
  }
  if (!result.ok) throw badSyntax('SYNTAX_ERROR', 'source', 'SPL line ' + String(result.line ?? 0) + ': ' + String(result.error ?? 'parse error'));
  const vars = session.sess()?.vars;
  if (typeof vars?.has !== 'function' || typeof vars.get !== 'function') {
    throw badType('INVALID_TYPE', 'spl.session.vars', 'Expected a map of declarations.');
  }
  return vars;
}

/**
 * @template {InstrumentSpec} Spec
 * @param {Spec} spec
 * @param {unknown} state
 * @returns {import('./index.d.ts').InstrumentState<Spec>}
 */
function matchState(spec, state) {
  const stRec = readMap(state, 'State', 'state', stateFields);
  identity(spec, 'spec');
  if (stRec.get('family') !== spec.family || stRec.get('id') !== spec.id) {
    throw badType('INVALID_TYPE', 'state', 'Expected ' + spec.family + ' instrument ' + spec.id + '.');
  }
  const controls = readMap(stRec.get('controls'), 'Saved controls', 'state.controls');
  const { state: restored } = validateSpecAndBuild(spec, Object.fromEntries(controls));
  for (const key of Object.keys(restored.controls)) {
    if (!controls.has(key)) throw badType('MISSING_FIELD', `state.controls.${key}`, 'Missing control: ' + key + '.');
  }
  if (!isStateForSpec(spec, restored)) {
    throw badType('INVALID_TYPE', 'state', 'Restored instrument state did not match specification.');
  }
  return restored;
}

/**
 * @param {ReadonlyMap<string, unknown>} vars
 * @returns {{ spec: InstrumentSpec; defaults: import('./index.d.ts').InstrumentState<InstrumentSpec> }}
 */
function declaredDefaults(vars) {
  const { spec, state: defaults, hasSource } = validateSpecAndBuild(vars.get('instrument_spec'), undefined);
  if (hasSource) throw badType('UNKNOWN_FIELD', 'instrument_spec.source', 'SPL declarations cannot override source.');
  if (vars.has('instrument_state')) {
    const saved = matchState(spec, vars.get('instrument_state'));
    for (const key of Object.keys(defaults.controls)) {
      if (saved.controls[key] !== defaults.controls[key]) {
        throw badRange('OUT_OF_RANGE', `instrument_state.controls.${key}`, 'Initial state disagrees with default: ' + key + '.');
      }
    }
  }
  return { spec, defaults };
}

/**
 * Evaluate a trusted SPL file and read its instrument_spec declaration, retaining the original source.
 * Returns a fresh copied spec.
 * @param {string} source
 * @param {InstrumentInterpreter} spl
 * @returns {Promise<InstrumentSpec & { readonly source: string }>}
 */
export async function readInstrumentSpec(source, spl) {
  const vars = await evaluate(source, spl);
  const { spec } = declaredDefaults(vars);
  return {
    ...spec,
    controls: Array.from(spec.controls, control => ({ ...control })),
    ...(spec.groups ? { groups: Array.from(spec.groups, group => ({ ...group })) } : {}),
    source,
  };
}

/**
 * Restore a complete setting from trusted SPL. The receiving instrument supplies the ranges.
 * Returns a fresh state copy.
 * @template {InstrumentSpec} Spec
 * @param {string} source
 * @param {Spec} spec
 * @param {InstrumentInterpreter} spl
 * @returns {Promise<import('./index.d.ts').InstrumentState<Spec>>}
 */
export async function readInstrumentState(source, spec, spl) {
  const vars = await evaluate(source, spl);
  const state = vars.has('instrument_spec') ? declaredDefaults(vars).defaults : vars.get('instrument_state');
  const restored = matchState(spec, state);
  if (!vars.has('instrument_native')) return restored;
  const encoded = vars.get('instrument_native');
  if (typeof encoded !== 'string') throw badType('INVALID_TYPE','native','Expected a native snapshot.');
  const native = JSON.parse(encoded);
  if (!native || instrumentId(native) !== restored.id) throw badType('INVALID_TYPE','native','Wrong native instrument.');
  return {...restored,native};
}

/**
 * Save the setting as runnable SPL. Pass the specification to check the bounds
 * and include the edited defaults in a standalone instrument declaration.
 * Without it, the receiving instrument checks the limits when it loads the file.
 * @template {InstrumentSpec} Spec
 * @param {import('./index.d.ts').InstrumentState<Spec>} state
 * @param {Spec} [spec]
 * @returns {string}
 */
export function instrumentToSpl(state, spec) {
  if (state.native) {
    const {native,...setting} = state;
    if (instrumentId(native) !== setting.id || instrumentRegistry[setting.id]?.family !== setting.family)
      throw badType('INVALID_TYPE','native','Wrong native instrument.');
    return instrumentToSpl(setting,spec) + 'let instrument_native = ' + JSON.stringify(JSON.stringify(native)) + '\n';
  }
  const stRec = readMap(state, 'State', 'state', stateFields);
  const { family, id } = identity(state, 'state');
  const controlsMap = readMap(stRec.get('controls'), 'Controls', 'state.controls');
  if (spec !== undefined) {
    const { controls } = matchState(spec, state);
    const matchedMap = new Map(Object.entries(controls));
    const rows = spec.controls.map(c => JSON.stringify({ ...c, def: matchedMap.get(c.key) }));
    /** @type {string[]} */
    const presentation = [];
    if (spec.title !== undefined) presentation.push('  title: ' + JSON.stringify(spec.title) + ',');
    if (spec.preview !== undefined) presentation.push('  preview: ' + JSON.stringify(spec.preview) + ',');
    if (spec.groups !== undefined) presentation.push('  groups: ' + JSON.stringify(spec.groups) + ',');
    return [
      'let instrument_spec = {',
      '  family: "' + family + '", id: "' + id + '",',
      ...presentation,
      '  controls: [', '    ' + rows.join(',\n    '), '  ]', '}',
      'let instrument_state = {family: instrument_spec.family, id: instrument_spec.id, controls: {}}',
      'for c in instrument_spec.controls', '  instrument_state.controls[c.key] = c.def', 'end', '',
    ].join('\n');
  }
  const rows = [...controlsMap.entries()].map(([key, value]) => {
    checkKey(key, `state.controls.${key}`);
    const clean = checkValue({ key }, value, `state.controls.${key}`);
    return '    ' + key + ': ' + clean;
  });
  return [
    'let instrument_state = {',
    '  family: "' + family + '", id: "' + id + '",',
    '  controls: {', rows.join(',\n'), '  }', '}', '',
  ].join('\n');
}

/**
 * @param {unknown} value
 * @returns {boolean}
 */
function isValidMessageId(value) {
  return typeof value === 'string' && /^[a-zA-Z][a-zA-Z0-9_-]*$/.test(value);
}

/**
 * @param {unknown} value
 * @returns {boolean}
 */
function isValidControlKey(value) {
  return typeof value === 'string' && /^[a-z][a-z0-9_]*$/.test(value) && value !== 'constructor';
}

/**
 * @param {number} value
 * @param {string} target
 * @returns {number}
 */
function envControlToMs(value, target) {
  const floor = target === 'op.env.d' || target === 'op.env.r' ? 1 : 0;
  return floor + Math.round(0.5 * value * value);
}

/**
 * @param {number} ms
 * @param {string} target
 * @returns {number}
 */
function msToEnvControl(ms, target) {
  const floor = target === 'op.env.d' || target === 'op.env.r' ? 1 : 0;
  return Math.round(Math.sqrt(Math.max(0, ms - floor) * 2));
}

/**
 * @param {unknown} raw
 * @param {string} path
 * @returns {MainControlBinding}
 */
function parseBinding(raw, path) {
  const rec = readMap(raw, 'Binding', path, bindingFields);
  const index = checkValue({ key: 'index', min: 0, max: 7 }, rec.get('index'), `${path}.index`);
  const role = rec.get('role');
  if (!isMainControlRole(role)) {
    throw badType('UNKNOWN_VALUE', `${path}.role`, 'Expected a canonical main control role.');
  }
  const key = checkKey(rec.get('key'), `${path}.key`);
  const target = rec.get('target');
  if (typeof target !== 'string' || !VALID_TARGETS.has(target)) {
    throw badType('UNKNOWN_VALUE', `${path}.target`, 'Expected a supported song patch or rack target.');
  }
  const unit = rec.get('unit');
  if (!isMainControlUnit(unit)) {
    throw badType('UNKNOWN_VALUE', `${path}.unit`, 'Expected a valid control unit (Hz, %, ms, dB, or cents).');
  }
  const min = rec.get('min');
  const max = rec.get('max');
  if (typeof min !== 'number' || typeof max !== 'number' || !Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min > max) {
    throw badRange('OUT_OF_RANGE', path, key + ' binding needs ordered integer limits.');
  }
  const def = checkValue({ key, min, max }, rec.get('def'), `${path}.def`);
  return { index, role, key, target, unit, min, max, def };
}

/**
 * Validate an ordered eight-slot binding list for projection and extraction.
 * @param {unknown} bindings
 * @returns {MainControlBinding[]}
 */
function parseBindings(bindings) {
  if (!Array.isArray(bindings)) {
    throw badType('INVALID_TYPE', 'bindings', 'Bindings must be a list of eight control bindings.');
  }
  if (bindings.length !== MAIN_CONTROL_SLOTS.length) {
    throw badRange('OUT_OF_RANGE', 'bindings', 'Expected exactly eight main control bindings.');
  }
  /** @type {MainControlBinding[]} */
  const parsed = [];
  const seenKeys = new Set();
  const seenTargets = new Set();
  for (let i = 0; i < MAIN_CONTROL_SLOTS.length; i++) {
    const slot = MAIN_CONTROL_SLOTS[i];
    if (!slot) continue;
    const bPath = `bindings[${i}]`;
    if (!Object.hasOwn(bindings, i)) {
      throw badType('INVALID_TYPE', bPath, 'Bindings list must not be sparse.');
    }
    const binding = parseBinding(bindings[i], bPath);
    if (binding.index !== slot.index) {
      throw badRange('OUT_OF_RANGE', `${bPath}.index`, `Expected slot index ${slot.index}.`);
    }
    if (binding.role !== slot.role) {
      throw badType('UNKNOWN_VALUE', `${bPath}.role`, `Expected slot role ${slot.role}.`);
    }
    if (seenKeys.has(binding.key)) {
      throw badType('DUPLICATE_VALUE', `${bPath}.key`, 'Duplicate binding key: ' + binding.key + '.');
    }
    if (seenTargets.has(binding.target)) {
      throw badType('DUPLICATE_VALUE', `${bPath}.target`, 'Duplicate binding target: ' + binding.target + '.');
    }
    seenKeys.add(binding.key);
    seenTargets.add(binding.target);
    parsed.push(binding);
  }
  return parsed;
}

/**
 * Check that a spec declares four pairs of controls (eight main controls) with valid presentation fields and optional slot bindings.
 * @param {InstrumentSpec} spec
 * @param {readonly MainControlBinding[]} [bindings]
 * @returns {MainControlLayoutReport}
 */
export function validateMainControlLayout(spec, bindings) {
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) {
    throw badType('INVALID_TYPE', 'spec', 'Specification must be a map.');
  }
  if (bindings !== undefined && !Array.isArray(bindings)) {
    throw badType('INVALID_TYPE', 'bindings', 'Bindings must be a list.');
  }
  /** @type {MainControlLayoutIssue[]} */
  const issues = [];
  const rec = new Map(Object.entries(spec));
  const family = rec.get('family');
  const id = rec.get('id');
  if (!isInstrumentFamily(family)) {
    issues.push({ path: 'spec.family', code: 'UNKNOWN_VALUE', message: 'Expected a known instrument family.' });
  }
  if (typeof id !== 'string' || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id)) {
    issues.push({ path: 'spec.id', code: 'INVALID_FORMAT', message: 'Use a lowercase instrument ID.' });
  }
  const entry = typeof id === 'string' && Object.hasOwn(instrumentRegistry,id) ? instrumentRegistry[id] : undefined;
  if (entry && (entry.family !== family || !Array.isArray(spec.controls) ||
      ![entry.panel, ...(!bindings ? [entry.spec] : [])].some(layout => layout.controls.every((c,i) => c.key === spec.controls[i]?.key)))) {
    issues.push({path:'spec.controls',code:'INVALID_SLOT',message:'The controls do not match the registered instrument.'});
  }
  const title = rec.get('title');
  if (!isValidMessageId(title)) {
    issues.push({ path: 'spec.title', code: title === undefined ? 'MISSING_FIELD' : 'INVALID_FORMAT', message: 'Title must be a Fluent message ID.' });
  }
  const preview = rec.get('preview');
  if (typeof preview !== 'number' || !Number.isSafeInteger(preview) || preview < 0 || preview > 127) {
    issues.push({ path: 'spec.preview', code: preview === undefined ? 'MISSING_FIELD' : 'OUT_OF_RANGE', message: 'Preview MIDI note must be an integer from 0 to 127.' });
  }

  const groups = rec.get('groups');
  if (!Array.isArray(groups) || groups.length !== 4) {
    issues.push({ path: 'spec.groups', code: 'OUT_OF_RANGE', message: 'Declare exactly four control groups.' });
  } else {
    for (let i = 0; i < 4; i++) {
      const gPath = `spec.groups[${i}]`;
      if (!Object.hasOwn(groups, i) || !groups[i] || typeof groups[i] !== 'object' || Array.isArray(groups[i])) {
        issues.push({ path: gPath, code: 'INVALID_TYPE', message: 'Group must be a map with label and about message IDs.' });
        continue;
      }
      const gRec = new Map(Object.entries(groups[i]));
      if (!isValidMessageId(gRec.get('label'))) {
        issues.push({ path: `${gPath}.label`, code: 'INVALID_FORMAT', message: 'Group label must be a Fluent message ID.' });
      }
      if (!isValidMessageId(gRec.get('about'))) {
        issues.push({ path: `${gPath}.about`, code: 'INVALID_FORMAT', message: 'Group description must be a Fluent message ID.' });
      }
    }
  }

  const rawControls = rec.get('controls');
  /** @type {(ReadonlyMap<string, unknown> | null)[]} */
  const controlMaps = [];
  if (!Array.isArray(rawControls) || rawControls.length !== MAIN_CONTROL_SLOTS.length) {
    issues.push({ path: 'spec.controls', code: 'OUT_OF_RANGE', message: 'Declare exactly eight main controls.' });
  } else {
    const seenKeys = new Set();
    for (let i = 0; i < MAIN_CONTROL_SLOTS.length; i++) {
      const cPath = `spec.controls[${i}]`;
      if (!Object.hasOwn(rawControls, i) || !rawControls[i] || typeof rawControls[i] !== 'object' || Array.isArray(rawControls[i])) {
        issues.push({ path: cPath, code: 'INVALID_TYPE', message: 'Control must be a map.' });
        controlMaps.push(null);
        continue;
      }
      const cRec = new Map(Object.entries(rawControls[i]));
      controlMaps.push(cRec);
      const key = cRec.get('key');
      if (!isValidControlKey(key)) {
        issues.push({ path: `${cPath}.key`, code: 'INVALID_FORMAT', message: 'Control key must be lowercase ASCII.' });
      } else if (seenKeys.has(key)) {
        issues.push({ path: `${cPath}.key`, code: 'DUPLICATE_VALUE', message: 'Duplicate control key: ' + String(key) + '.' });
      } else {
        seenKeys.add(key);
      }
      const min = cRec.get('min');
      const max = cRec.get('max');
      const def = cRec.get('def');
      if (typeof min !== 'number' || typeof max !== 'number' || !Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min > max) {
        issues.push({ path: cPath, code: 'OUT_OF_RANGE', message: 'Control needs ordered integer limits.' });
      } else if (typeof def !== 'number' || !Number.isSafeInteger(def) || def < min || def > max) {
        issues.push({ path: `${cPath}.def`, code: 'OUT_OF_RANGE', message: 'Default must be an integer within [min, max].' });
      }
      for (const field of ['icon', 'hue', 'label', 'low', 'high']) {
        const val = cRec.get(field);
        if (!isValidMessageId(val)) {
          issues.push({
            path: `${cPath}.${field}`,
            code: val === undefined ? 'MISSING_FIELD' : 'INVALID_FORMAT',
            message: `${field} must be a non-empty message ID.`,
          });
        }
      }
    }

    if (id === family || bindings) {
      const levelCtrl = controlMaps[6];
      if (!levelCtrl || levelCtrl.get('key') !== 'level' || typeof levelCtrl.get('min') !== 'number' || Number(levelCtrl.get('min')) < 0) {
        issues.push({ path: 'spec.controls[6]', code: 'INVALID_SLOT', message: 'Slot 6 of a standardized family must be level (min >= 0).' });
      }
      const tuneCtrl = controlMaps[7];
      if (!tuneCtrl || !['tune','tuning'].includes(String(tuneCtrl.get('key'))) || (id === family && (tuneCtrl.get('min') !== -50 || tuneCtrl.get('max') !== 50 || tuneCtrl.get('def') !== 0))) {
        issues.push({ path: 'spec.controls[7]', code: 'INVALID_SLOT', message: 'Slot 7 of a standardized family must be tune (-50..50, default 0).' });
      }
    }
  }

  if (bindings !== undefined) {
    if (bindings.length !== MAIN_CONTROL_SLOTS.length) {
      issues.push({ path: 'bindings', code: 'OUT_OF_RANGE', message: 'Provide exactly eight slot bindings.' });
    } else {
      const seenTargets = new Set();
      for (let i = 0; i < MAIN_CONTROL_SLOTS.length; i++) {
        const slot = MAIN_CONTROL_SLOTS[i];
        if (!slot) continue;
        const bPath = `bindings[${i}]`;
        if (!Object.hasOwn(bindings, i) || !bindings[i] || typeof bindings[i] !== 'object' || Array.isArray(bindings[i])) {
          issues.push({ path: bPath, code: 'INVALID_TYPE', message: 'Binding must be a map.' });
          continue;
        }
        const bRec = new Map(Object.entries(bindings[i]));
        if (bRec.get('index') !== slot.index) {
          issues.push({ path: `${bPath}.index`, code: 'INVALID_SLOT', message: `Expected slot index ${slot.index}.` });
        }
        if (bRec.get('role') !== slot.role) {
          issues.push({ path: `${bPath}.role`, code: 'INVALID_SLOT', message: `Expected slot role ${slot.role}.` });
        }
        if (!isMainControlUnit(bRec.get('unit'))) {
          issues.push({ path: `${bPath}.unit`, code: 'UNKNOWN_VALUE', message: 'Expected unit Hz, %, ms, dB, or cents.' });
        }
        const target = bRec.get('target');
        if (typeof target !== 'string' || !VALID_TARGETS.has(target)) {
          issues.push({ path: `${bPath}.target`, code: 'UNKNOWN_VALUE', message: 'Expected a supported song patch or rack target.' });
        } else if (seenTargets.has(target)) {
          issues.push({ path: `${bPath}.target`, code: 'DUPLICATE_VALUE', message: 'Duplicate binding target: ' + target + '.' });
        } else {
          seenTargets.add(target);
        }
        const expected = entry?.bindings[i];
        if (!expected || expected.target !== target || expected.unit !== bRec.get('unit')) {
          issues.push({path:bPath+'.target',code:'MISMATCH',message:'Wrong destination or unit for this instrument.'});
        }
        const cRec = controlMaps[i];
        if (cRec) {
          for (const field of ['key', 'min', 'max', 'def']) {
            if (bRec.get(field) !== cRec.get(field)) {
              issues.push({ path: `${bPath}.${field}`, code: 'MISMATCH', message: `Binding ${field} disagrees with spec.controls[${i}].${field}.` });
            }
          }
        }
      }
    }
  }

  return { ok: issues.length === 0, issues };
}

/**
 * Format one integer control value using its declared musical unit (`Hz`, `%`, `ms`, `dB`, or `cents`).
 * @param {MainControlBinding} binding
 * @param {number} value
 * @returns {string}
 */
export function formatControlValue(binding, value) {
  const clean = parseBinding(binding, 'binding');
  const v = checkValue({ key: clean.key, min: clean.min, max: clean.max }, value, 'value');
  if (clean.unit === 'Hz') {
    const span = Math.max(1, clean.max - clean.min);
    const hz = 20 * (2 ** ((9.8 * (v - clean.min)) / span));
    return hz >= 1000 ? (hz / 1000).toFixed(hz >= 10000 ? 1 : 2) + ' kHz' : Math.round(hz) + ' Hz';
  }
  if (clean.unit === 'ms') {
    const ms = envControlToMs(v, clean.target);
    return ms >= 1000 ? (ms / 1000).toFixed(2) + ' s' : Math.round(ms) + ' ms';
  }
  if (clean.unit === 'dB') {
    return v <= 0 ? '-inf dB' : (20 * Math.log10(v / 100)).toFixed(1) + ' dB';
  }
  if (clean.unit === 'cents') {
    return (v > 0 ? '+' : '') + v + ' cents';
  }
  const span = Math.max(1, clean.max - clean.min);
  return Math.round(((v - clean.min) * 100) / span) + '%';
}

/** @param {PatchControlValues} patch @returns {string|null} */
export function instrumentId(patch) {
  if (patch.instrument) {
    const {id,family} = patch.instrument;
    return Object.hasOwn(instrumentRegistry,id) && instrumentRegistry[id]?.family === family && !instrumentRegistry[id]?.seed ? id : null;
  }
  const op = patch.ops?.[0];
  if (patch.kit) return 'drums';
  if (patch.sampler) return 'sampler';
  switch (op?.type) {
    case 'OSC': case 'PD': return 'analog';
    case 'TABLE': return op.live && patch.rack ? 'rack' :
      ['BASICS','COMBINED','PD'].includes(op.table || '') ? 'analog' : 'cubic';
    case 'FM6': return 'fm';
    case 'SAMPLE': case 'SPECTRA': return 'sampler';
    case 'VOICE': return 'voice';
    case 'DRUM': return 'drums';
    default: return null;
  }
}

/** @param {MainControlBinding} b @returns {(string|number)[]} */
function pathOf(b) {
  const [root,...rest] = b.target.split('.');
  const path = rest.map(k => /^\d+$/.test(k) ? Number(k) : k);
  if (root === 'model') return ['instrument','controls',...path];
  if (root === 'op') return ['ops',0,...path];
  if (root === 'rack') return ['rack',...path];
  return path;
}

/** @param {MainControlBinding} binding @param {number} value */
export function controlEdit(binding,value) {
  const b = parseBinding(binding,'binding');
  checkValue(b,value,'value');
  return {path:pathOf(b),value:b.unit === 'ms' ? envControlToMs(value,b.target) :
    b.target === 'op.fm.105' ? 99-value : value};
}

/** @param {PatchControlValues} patch @param {MainControlBinding} b */
function readControl(patch,b) {
  const path = pathOf(b);
  /** @type {unknown} */
  let v = patch;
  for (const key of path) {
    if (v === undefined) return b.def;
    if (!v || typeof v !== 'object') throw badType('INVALID_TYPE','patch.'+path.join('.'),'Invalid native path.');
    v = Reflect.get(v,key);
  }
  if (v === undefined) return b.def;
  if (typeof v !== 'number' || !Number.isFinite(v)) throw badType('INVALID_TYPE','patch.'+path.join('.'),'Expected a finite number.');
  const n = b.unit === 'ms' ? msToEnvControl(v,b.target) : b.target === 'op.fm.105' ? 99-v : v;
  return Math.max(b.min,Math.min(b.max,Math.round(n))) || 0;
}

/** @param {{id:string,family:string}} state @param {readonly MainControlBinding[]} bindings */
function registered(state,bindings) {
  const entry = Object.hasOwn(instrumentRegistry,state.id) && instrumentRegistry[state.id];
  if (!entry || entry.family !== state.family) throw badType('INVALID_TYPE','state','Wrong instrument family or ID.');
  const parsed = parseBindings(bindings);
  if (parsed.some((b,i) => bindingFields.some(k => Reflect.get(b,k) !== Reflect.get(entry.bindings[i] ?? {},k))))
    throw badType('INVALID_TYPE','bindings','Wrong bindings for '+state.id);
  return entry;
}

/** @template T @param {T} value @returns {T} */
const copy = value => JSON.parse(JSON.stringify(value));

/** @param {InstrumentEntry} entry @returns {PatchControlValues} */
function starter(entry) {
  if (!entry.seed) return { instrument:createInstrument(entry.spec) };
  const op = copy(entry.seed);
  op.env = {a:2,d:400,s:30,r:300};
  return {name:entry.id,filter:1,ops:[op],...(entry.id === 'rack' ? {rack:Array(12).fill(50)} : {})};
}

/** Project only changed dials. The native snapshot preserves unrepresented fields and sub-step values.
 * @param {import('./index.d.ts').InstrumentState} state
 * @param {readonly MainControlBinding[]} bindings
 * @returns {PatchControlValues}
 */
export function projectFamilyControls(state, bindings) {
  const entry = registered(state,bindings);
  const {native,...setting} = state;
  const {controls} = matchState(entry.panel,setting);
  const patch = native ? copy(native) : starter(entry);
  if (instrumentId(patch) !== entry.id) throw badType('INVALID_TYPE','patch','Incompatible native instrument.');
  const pad = patch.kit?.[0] ?? patch;
  for (const b of bindings) {
    const value = controls[b.key];
    if (value === undefined || (native && value === readControl(pad,b))) continue;
    const edit = controlEdit(b,value);
    /** @type {object} */
    let dst = pad;
    edit.path.forEach((key,i) => {
      if (i === edit.path.length-1) Reflect.set(dst,key,edit.value);
      else {
        if (!Reflect.has(dst,key)) Reflect.set(dst,key,typeof edit.path[i+1] === 'number' ? [] : {});
        dst = Reflect.get(dst,key);
      }
    });
  }
  return patch;
}

/** @template {InstrumentSpec} Spec
 * @param {Spec} spec @param {readonly MainControlBinding[]} bindings @param {PatchControlValues} patch
 * @returns {import('./index.d.ts').InstrumentState<Spec>}
 */
export function extractFamilyControls(spec, bindings, patch) {
  const entry = registered(spec,bindings);
  if (!validateMainControlLayout(spec,bindings).ok) throw badType('INVALID_TYPE','spec','Wrong instrument layout.');
  readMap(patch,'Patch','patch');
  const values = Object.fromEntries(bindings.map(b => [b.key,readControl(patch.kit?.[0] ?? patch,b)]));
  if (instrumentId(patch) !== entry.id) throw badType('INVALID_TYPE','patch','Incompatible native instrument.');
  const {state} = validateSpecAndBuild(spec,values);
  if (!isStateForSpec(spec,state)) throw badType('INVALID_TYPE','state','Wrong control keys.');
  if (JSON.stringify(patch) !== JSON.stringify(projectFamilyControls(state,bindings))) return {...state,native:copy(patch)};
  return state;
}

/** Reject bad settings before the song reader can fill missing keys or clamp a value.
 * Only a track can own a rack graph or receive a new kit.
 * @param {unknown} track @returns {string}
 */
export function soundIssue(track) {
  /** @param {unknown} patch @param {boolean} top */
  function check(patch,top) {
    if (!patch || typeof patch !== 'object' || !('instrument' in patch)) return;
    const setting = patch.instrument;
    const {id,family} = identity(setting,'instrument');
    const entry = Object.hasOwn(instrumentRegistry,id) && instrumentRegistry[id];
    if (!entry || entry.family !== family || (!top && entry.seed) ||
        ['ops','algo','n9Mat','n9Input'].some(k=>k in patch))
      throw badType('INVALID_TYPE','instrument','Unknown or mixed instrument: '+id);
    matchState(entry.spec,setting);
  }
  /** @param {unknown} sound @param {boolean} top */
  function inspect(sound,top) {
    if (!sound || typeof sound !== 'object') return;
    check(Reflect.get(sound,'patch'),top);
    const kit = Reflect.get(sound,'kit');
    if (Array.isArray(kit)) for (const pad of kit) check(pad,false);
    for (const key of ['sounds','layers']) {
      const list = Reflect.get(sound,key);
      if (Array.isArray(list)) for (const item of list) inspect(item,false);
    }
  }
  try { inspect(track,true); return ''; }
  catch (error) { return String(error); }
}

/** Read a panel without copying the native graph on each paint.
 * @param {PatchControlValues} patch
 */
export function instrumentPanel(patch) {
  const id = instrumentId(patch);
  const entry = id && instrumentRegistry[id];
  if (!entry) return [];
  return entry.bindings.map((binding,i) => ({
    binding, label:entry.panel.controls[i]?.label ?? binding.key,
    path:pathOf(binding), value:readControl(patch,binding)
  }));
}

/** Copy a native song sound through the panel, retaining unsupported legacy voices read-only.
 * @param {PatchControlValues} sound
 * @param {Readonly<Record<string,number>>} [edits]
 * @returns {PatchControlValues}
 */
export function projectNativeSound(sound,edits = {}) {
  const id = instrumentId(sound), entry = id && instrumentRegistry[id];
  if (!entry) {
    if (sound.instrument || Object.keys(edits).length) throw badType('INVALID_TYPE','sound','No matching instrument panel.');
    return copy(sound);
  }
  const state = extractFamilyControls(entry.panel,entry.bindings,sound);
  Object.assign(state.controls,edits);
  return projectFamilyControls(state,entry.bindings);
}
