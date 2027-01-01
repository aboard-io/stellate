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
/** Read only generator-verified literal SPL. No script evaluation at panel open.
 * @param {string} source @returns {InstrumentEntry['spec']} */
function literalSpec(source) {
  const literal = source.slice(source.indexOf('let instrument_spec = ')+22,source.indexOf('\n}')+2);
  return {...JSON.parse(literal.replace(/#.*$/gm,'').replace(/(\w+):/g,'"$1":')),source};
}

// Section.cpp counts desks in sixteens of the stored 0..127 setting.
function playerCount(/** @type {number} */ raw, /** @type {number} */ max) {
  return Math.min(max,1+Math.floor(raw/16));
}

// Tonewheel.cpp switches the scanner out, then between vibrato and chorus.
// The fitted editor still has the continuous vibrato depth.
function scannerMode(/** @type {number} */ raw) {
  return raw<=1?0:raw<=50?1:2;
}

/** Compile physical destinations separately from the original model editor. @param {string} id @returns {InstrumentEntry} */
function entryFor(id) {
  const source = catalog.sources[id];
  const spec = source && literalSpec(source);
  if (!spec) throw badType('UNKNOWN_VALUE','id','Unknown instrument');
  const family = catalog.families[id];
  const seed = catalog.seeds[id];
  if (family && seed) return { ...family, spec, panel:spec, seed };
  const targets = catalog.main[id];
  if (!targets) throw badType('UNKNOWN_VALUE','id','Missing panel');
  const controls = targets.map((target,i) => {
    if (target==='patch.modelVelocity') {
      const velocity=instrumentRegistry['melodic-tom']?.spec.controls.find(c=>c.key==='velocity');
      const def=catalog.velocity[id];
      if (!velocity || def===undefined) throw badType('UNKNOWN_VALUE','target',target);
      return {...velocity,def};
    }
    if (target==='patch.crush') return {key:'crush',min:0,max:100,def:0,icon:'drive',hue:'tone',
      label:'family-lab-crush',low:'family-lab-drive-low',high:'family-lab-drive-high'};
    if (target==='patch.slop') return {key:'drift',min:0,max:100,def:0,icon:'apart',hue:'pitch',
      label:'family-lab-face-drift',low:'family-lab-drift-low',high:'family-lab-drift-high'};
    const control = target.startsWith('model.') ? spec.controls.find(c => c.key === target.slice(6)) :
      target==='patch.drive'?instrumentRegistry['voice']?.spec.controls[2]:
      target==='patch.age'?instrumentRegistry['voice']?.spec.controls[3]:
      target==='patch.cut'?instrumentRegistry['analog']?.spec.controls[0]:
      instrumentRegistry['analog']?.spec.controls[i];
    if (!control) throw badType('UNKNOWN_VALUE','target',target);
    // The first downsampling step (Synth.cpp) swamps the sleigh's bright attack.
    if (target==='patch.age' && id==='sleigh-bells') return {...control,max:25};
    if (target==='model.scanner')
      return {...control,key:'scan',min:0,max:2,def:scannerMode(control.def)};
    const max=catalog.players[id];
    if (target==='model.speed' && max) {
      return {...control,key:'players',min:1,max,def:playerCount(control.def,max),
        label:'fitted-lab-players',low:'fitted-lab-players-low',high:'family-lab-players-'+max};
    }
    return control;
  });
  /** @type {MainControlBinding[]} */
  const bindings = targets.map((target,index) => {
    const c = controls[index], slot = MAIN_CONTROL_SLOTS[index];
    if (!c || !slot) throw badType('INVALID_TYPE','bindings','Missing control');
    const {key,min,max,def} = c;
    return {index,role:slot.role,key,target,min,max,def,
      unit:(target==='patch.cut'?'Hz':index === 6 ? 'dB' : index === 7 ? 'cents' : '%')};
  });
  const groups=['main-tone','main-source','main-time','pair-output'].map(key=>({
    label:'family-lab-'+key,about:'family-lab-'+key+'-about'
  }));
  const extra=spec.controls.filter(c=>!controls.includes(c));
  const {source:_source,...presentation}=spec;
  return {id,extra,family:spec.family,path:'ui/spl/instruments/'+id+'.spl',preview:spec.preview ?? 60,spec,panel:{...presentation,controls,groups},bindings};
}
/** @type {Readonly<Record<string,InstrumentEntry>>} */
export const instrumentRegistry = Object.freeze(Object.defineProperties({},Object.fromEntries(
  Object.keys(catalog.sources).map(id => {
    /** @type {InstrumentEntry | undefined} */
    let cached;
    return [id,{enumerable:true,get:()=>cached ??= entryFor(id)}];
  }))));
const VALID_TARGETS = new Set([...Object.values(catalog.main).flat(),...Object.values(catalog.families).flatMap(e=>e.bindings.map(b=>b.target)),
  'op.effort','op.singRing','op.posY','op.breath','op.fm.79','patch.cut2','patch.crush','patch.res2','op.env.r']);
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
  let native;
  try { native = JSON.parse(encoded); }
  catch { throw badSyntax('SYNTAX_ERROR','native','The saved instrument data is not valid JSON.'); }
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
  if (typeof target !== 'string' || !(VALID_TARGETS.has(target)||/^patch\.ops\.[1-3]\.(env\.[ad]|fine)$/.test(target))) {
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
        if (typeof target !== 'string' || !(VALID_TARGETS.has(target)||/^patch\.ops\.[1-3]\.(env\.[ad]|fine)$/.test(target))) {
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
  const clean = destinations.has(binding)?binding:parseBinding(binding, 'binding');
  const v = checkValue({ key: clean.key, min: clean.min, max: clean.max }, value, 'value');
  if (clean.target==='model.scanner') return ['Off','Vibrato','Chorus'][v] ?? String(v);
  if (clean.target==='model.speed' && clean.key==='players') return String(v);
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
  const family=operatorFamily(op);
  return family && Object.hasOwn(catalog.seeds,family) ? family : null;
}

/** @param {{type?:string,table?:string,live?:number}|undefined} op */
function operatorFamily(op) {
  switch (op?.type) {
    case 'OSC': case 'PD': return 'analog';
    case 'TABLE': return op.live ? 'rack' :
      ['BASICS','COMBINED','PD'].includes(op.table || '') ? 'analog' : 'cubic';
    case 'FM': case 'FM6': return 'fm';
    case 'GUITAR': case 'PHYS': case 'HAND': case 'WIND': case 'BRASS': case 'PLUCK':
    case 'STRUCK': case 'BUILT': case 'WILD': case 'NET': case 'ADD': case 'CHAOS':
    case 'SHAPER': return 'analog';
    case 'SPLICE': return 'sampler';
    case 'VECTOR': return 'cubic';
    case 'FORMANT': return 'voice';
    case 'FM4': return 'fm4';
    case 'SAMPLE': case 'SPECTRA': return 'sampler';
    case 'VOICE': return 'voice';
    case 'DRUM': return 'drums';
    default: return op?.type && op.type!=='OFF' ? op.type : null;
  }
}

// The family keys are stable in saved SPL. The visible label and destination follow
// the actual source, including a sampled or modelled drum on the selected pad.
/** @param {PatchControlValues} p @param {MainControlBinding} b @returns {MainControlBinding} */
function resolve(p,b) {
  const o=p.ops?.[0], kind=o?.type, i=b.index;
  if (!kind || p.instrument) return b;
  const common=['patch.cut','patch.res','patch.drive','patch.age','op.env.a','op.env.d','patch.level','op.fine'];
  let target;
  if (kind==='TABLE' && o.live) return rackBinding(p,b);
  const drumPanel=instrumentRegistry['drums']?.bindings[i]===b;
  if (drumPanel && kind!=='DRUM') {
    target=kind==='SAMPLE' && i===2?'op.start':common[i];
  } else if (kind==='VOICE' && o.engine===6)
    target=['patch.cut','patch.res','op.effort','op.singRing','patch.drive','op.breath','patch.level','op.singFine'][i];
  else if (kind==='FM6') {
    if(o.fm?.[121]===0) target=['op.pos','op.fb','op.fm.79','op.fm.139','op.env.a','op.posY'][i];
  } else if (kind==='DRUM') {
    if(i===4 && (o.wave??0)>0) target='op.env.a';
    if(i===0 && (p.algo===2 || (o.wave??0)>=39)) target='patch.res';
  } else if (kind==='SAMPLE') {
    if(i===5 && o.env?.s===0) target='op.env.d';
  } else if(kind==='VOICE') {
    return b;
  } else if(kind==='TABLE' && !['PD','BASICS','COMBINED'].includes(o.table||'')) {
    if(i===3 && (!o.table?.includes('CUBE') || o.table==='VOICE OOH CUBE')) target='patch.age';
  } else if(kind==='OSC' || kind==='TABLE' && o.table!=='PD') {
    if(p.chip || o.level===0 || kind==='OSC' && (o.wave??0)>=6) target=common[i];
    if(i===0 && p.drv?.filter?.rows?.length) target='patch.cut2';
  } else target=common[i];
  if (i===7 && kind==='WILD' && o.wave===6 && (o.pos??0)>64) target='op.posY';
  if (kind==='TABLE' && o.table==='NOISE BANDS' && (o.env?.a??0)>=1500 && p.filter===1 && i===1 && b.target==='patch.res') target='patch.crush';
  // A silent sync master and a modulator do not own the carrier's contour.
  if ((o.level===0 || kind==='FM' && p.algo===11 && p.ops?.[1]?.type==='OFF') &&
      (b.target.startsWith('op.env.') || b.target==='op.fine' || target?.startsWith('op.env.') || target==='op.fine')) {
    const k=p.ops?.findIndex((v,j)=>j>0 && v.type!=='OFF' && v.level!==0)??-1;
    if(k>0) {
      const t=target??b.target;
      return {...b,target:t.replace('op.','patch.ops.'+k+'.'),unit:i===7?'cents':'ms'};
    }
  }
  if (!target || target===b.target) return b;
  if (['op.effort','op.singRing','op.breath','op.start'].includes(target) && b.max>100)
    return routed({...b,target,unit:'%'},{path:['ops',0,target.slice(3)],label:'',lo:0,hi:100});
  if (target==='patch.crush') return routed({...b,target,unit:'%'},{path:['crush'],label:'',lo:0,hi:100});
  if (target==='op.posY' && i===7) return routed({...b,target,unit:'%'},{path:['ops',0,'posY'],label:'',lo:0,hi:127});
  return {...b,target,unit:i===7?'cents':i===6?'dB':target.startsWith('patch.cut')?'Hz':target.startsWith('op.env.')?'ms':'%'};
}

/**
 * The measured order is a list of node and parameter names. A node can be
 * on a live move or inside another module. Look it up again in this graph.
 * @typedef {{path:(string|number)[],label:string,lo:number,hi:number,key?:string,reason?:string}} Destination
 * @type {WeakMap<MainControlBinding,Destination>}
 */
const destinations=new WeakMap();
/** @param {MainControlBinding} b @param {Destination} dest */
function routed(b,dest) {
  const dial={...b};
  destinations.set(dial,dest);
  return dial;
}

/** @param {PatchControlValues} p @param {MainControlBinding} b @returns {MainControlBinding} */
function rackBinding(p,b) {
  const name=p.ops?.[0]?.table??'', graph=p.graph;
  if (!graph && name==='SILVERFISH') return b;
  const index=b.index;
  const orders=catalog.racks?.byTable;
  // Installing another instance can add a number to a shortened table name.
  const key=name.trim();
  const copy=key.match(/^(.{1,20}) [0-9]+$/)?.[1];
  const order=orders?.[key] ?? (copy && orders ? Object.entries(orders).find(([k])=>k.slice(0,20)===copy)?.[1]:undefined);
  const nodeIndex=order?.[index];
  const target=nodeIndex!=null ? catalog.racks?.params[nodeIndex] : undefined;
  if(nodeIndex===-3) return {...b,target:'patch.cut2',unit:'Hz'};
  if (order?.length===0 || nodeIndex===-2)
    return routed(b,{path:[],lo:0,hi:100,label:b.key,reason:order?.length===0?'Needs track audio':'Fixed pitch'});
  if (target && graph) {
    const [node,param,label,lo,hi]=target;
    const move=graph.moves?.find(q=>q.node===node && q.param===param);
    const title=label.replaceAll('_',' ');
    if (move) return routed({...b,target:'rack.'+move.slot},{
      path:['rack',move.slot],label:title,lo:0,hi:100
    });
    /** @type {(string|number)[]} */
    const path=['graph'];
    const parts=node.split('>');
    let g=graph;
    for (const [i,part] of parts.entries()) {
      const k=g.nodes.findIndex(n=>n.id===part || n.id===part+'.model');
      const n=g.nodes[k];
      if (!n) break;
      path.push('nodes',k);
      if (i===parts.length-1 && n.p && Object.hasOwn(n.p,param)) {
        const field=[...path,'p',param];
        return routed({...b,target:'graph.'+node+'.'+param,unit:'%'},{
          path:field,label:title,lo,hi,key:node+'.'+param
        });
      }
      if (!n.inner) break;
      g=n.inner;
      path.push('inner');
    }
  }
  if (!order && graph?.moves) {
    // For a user rack, take distinct live controls by their module names.
    const roles=[/cutoff|tone|brightness|timbre|colour|damp/,/reson|edge|bite|feedback|emphasis/,
      /wave|shape|width|blend|mix|osc/,/drive|mod|detune|depth|noise/,/attack|strike|snap|rise/,
      /decay|release|tail|length|fall/,/volume|level|gain/,/tune|pitch|fine/];
    const used=new Set();
    for (const [i,re] of roles.entries()) {
      const move=graph.moves.find(m=>!used.has(m.slot) && re.test((m.node+' '+m.param).toLowerCase()));
      if (!move) continue;
      used.add(move.slot);
      if (i===index) return routed({...b,target:'rack.'+move.slot,unit:'%'},{
        path:['rack',move.slot],label:move.node.split('.').pop()?.replace(/^i_/,'') || move.param,lo:0,hi:100
      });
    }
  }
  // Handmade racks without a named control still have the live operator's
  // own filter, saturation, converter, amplitude contour and output.
  const targetPath=['patch.cut','patch.res','patch.drive','patch.crush','op.env.a','op.env.d','patch.level','op.fine'][index];
  if(!targetPath)return b;
  return {...b,target:targetPath,unit:index===0?'Hz':index===6?'dB':index===7?'cents':index===4||index===5?'ms':'%'};
}

/** @type {Record<string,string>} */
const labels={'patch.cut':'cutoff','patch.res':'resonance','patch.drive':'drive','patch.age':'age',
  'op.env.a':'attack','op.env.d':'decay','op.start':'start','op.effort':'effort','op.singRing':'ring',
  'op.breath':'breath','patch.cut2':'cutoff','patch.crush':'crush','op.fine':'tune','op.fm.79':'metal'};

/** One gesture, including any prerequisites, in native units.
 * @param {PatchControlValues} p @param {MainControlBinding} b @param {number} value */
export function controlEdits(p,b,value) {
  const edit=controlEdit(b,value), out=[edit], o=p.ops?.[0];
  if ((b.target==='patch.cut'||b.target==='patch.res') && !p.filter) out.unshift({path:['filter'],value:1});
  if (b.target==='patch.cut2' && !p.filter2) out.unshift({path:['filter2'],value:1});
  if (b.target==='op.detune' && (o?.unison??1)<2) out.unshift({path:['ops',0,'unison'],value:2});
  if (b.unit==='ms') {
    if (o?.type && (o.live || ['DRUM','NET','HAND','BUILT','GUITAR','STRUCK','FM6','WIND','BRASS'].includes(o.type))
        && !o.env?.over && !(o.type==='DRUM' && b.target==='op.env.d'))
      out.unshift({path:['ops',0,'env','over'],value:1});
    if (b.target.endsWith('.env.d') && (p.ops?.[Number(edit.path[1])]?.env?.s??0)>75)
      out.unshift({path:['ops',Number(edit.path[1]),'env','s'],value:30});
  }
  return out;
}

/** @param {MainControlBinding} b @returns {(string|number)[]} */
function pathOf(b) {
  const d=destinations.get(b);
  if (d) return d.path.slice();
  const [root,...rest] = b.target.split('.');
  const path = rest.map(k => /^\d+$/.test(k) ? Number(k) : k);
  if (root === 'model') return ['instrument','controls',...path];
  if (root === 'op') return ['ops',0,...path];
  if (root === 'rack') return ['rack',...path];
  return path;
}

/** @param {MainControlBinding} binding @param {number} value */
export function controlEdit(binding,value) {
  const d=destinations.get(binding);
  if (d) {
    checkValue(binding,value,'value');
    if(d.reason)throw badType('INVALID_TYPE','binding',d.reason);
    return {path:d.path.slice(),value:d.lo+(value-binding.min)*(d.hi-d.lo)/(binding.max-binding.min)};
  }
  const b = parseBinding(binding,'binding');
  checkValue(b,value,'value');
  if (b.target==='model.scanner') return {path:pathOf(b),value:value===0?0:value===1?30:100};
  if (b.target==='model.speed' && b.key==='players') return {path:pathOf(b),value:(value-1)*16};
  return {path:pathOf(b),value:b.unit === 'ms' ? envControlToMs(value,b.target) :
    b.target === 'op.fm.105' ? 99-value : value};
}

/** @param {PatchControlValues} patch @param {MainControlBinding} b */
function readControl(patch,b) {
  if(destinations.get(b)?.reason)return b.def;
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
  const d=destinations.get(b);
  if (b.target==='model.scanner') return scannerMode(v);
  if (b.target==='model.speed' && b.key==='players') return playerCount(v,b.max);
  const n = d ? b.min+(v-d.lo)*(b.max-b.min)/(d.hi-d.lo) : b.unit === 'ms' ? msToEnvControl(v,b.target) : b.target === 'op.fm.105' ? 99-v : v;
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
  for (const original of bindings) {
    const b = native ? resolve(pad,entry.bindings[original.index]??original) : original;
    const value = controls[b.key];
    if (value === undefined || (native && value === readControl(pad,b))) continue;
    for(const edit of native ? controlEdits(pad,b,value) : [controlEdit(b,value)]) {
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
  const pad = patch.kit?.[0] ?? patch;
  const values = Object.fromEntries(bindings.map(b => [b.key,readControl(pad,resolve(pad,entry.bindings[b.index]??b))]));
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
        ['ops','algo','opLinks','trackIn'].some(k=>k in patch))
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
  catch (error) { return error instanceof Error ? error.message : String(error); }
}

/** Read a panel without copying the native graph on each paint.
 * @param {PatchControlValues} patch
 */
export function instrumentPanel(patch) {
  const id = instrumentId(patch);
  const entry = id && instrumentRegistry[id];
  if (!entry) return [];
  const pad=patch.kit?.[0] ?? patch;
  return entry.bindings.map((original,i) => {
    const binding=resolve(pad,original);
    const d=destinations.get(binding);
    const label=binding===original?undefined:binding.target==='op.posY'?'speed':labels[binding.target];
    return {binding,...(d?.key?{graphKey:d.key}:{}),...(d?.label?{name:d.label}:{}),...(d?.reason?{reason:d.reason}:{}), label:label ? 'family-lab-'+label : catalog.panelLabels[id]?.[i] ?? entry.panel.controls[i]?.label ?? binding.key,
      path:pathOf(binding),value:readControl(pad,binding)};
  });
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
