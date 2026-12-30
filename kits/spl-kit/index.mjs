// Stellate 88 SPLKit — Layer 1 (MIT)
// Universal coordinator bridging SPL onto any CommandKit engine, compiling declarative
// SPL studio trees (use "sdk") into Zoom Atlas definitions, and loading SPL specs.
// Zero static node:* imports; works natively in both browsers and Node.
import { readJson, isNode, optionalAsset } from '../shared/assets.mjs';
import { KitError, KitTypeError } from '../shared/errors.mjs';
import { assertDenseArray, assertNonEmptyString, assertObject, isRecord, ownProp, readFields, readOptionalFields } from '../shared/validate.mjs';

/**
 * @typedef {import('../command-kit/index.js').Engine} Engine
 * @typedef {import('../command-kit/index.js').Json} Json
 * @typedef {import('../command-kit/index.js').Ran} Ran
 * @typedef {import('../command-kit/index.js').Registry} Registry
 * @typedef {import('../command-kit/index.js').Slices} Slices
 * @typedef {import('./index.d.ts').StudioNode} StudioNode
 * @typedef {import('./index.d.ts').StudioSpec} StudioSpec
 * @typedef {import('./index.d.ts').CompileStudioOptions} CompileStudioOptions
 * @typedef {import('./index.d.ts').CompiledAtlasStudio} CompiledAtlasStudio
 * @typedef {import('./index.d.ts').SplDomainSpec} SplDomainSpec
 * @typedef {import('./index.d.ts').SplSpecCatalog} SplSpecCatalog
 * @typedef {import('./index.d.ts').SplDiagnostic} SplDiagnostic
 * @typedef {import('./index.d.ts').SplVerifyResult} SplVerifyResult
 */

const SPL_SPEC_URL = new URL('./spec.json', import.meta.url);
const SPL_VERIFY_URL = new URL('../../tools/spl_verify.mjs', import.meta.url);

/**
 * Normalize dotted SPL command IDs ("track.level") against colon command-graph IDs ("track:level").
 * @param {Registry | undefined} registry
 * @param {string} id
 * @returns {string | null}
 */
function resolveCmdId(registry, id) {
  if (!registry?.commands) return null;
  if (registry.commands.has(id)) return id;
  const colon = id.replace(/\./g, ':');
  if (registry.commands.has(colon)) return colon;
  const dot = id.replace(/:/g, '.');
  if (registry.commands.has(dot)) return dot;
  return null;
}

/**
 * Create a host-agnostic SPL runtime host bound to a CommandKit engine using its slices as state.
 * @template {Slices} [State=Slices]
 * @template [Library=unknown]
 * @overload
 * @param {Omit<import('./index.d.ts').SplHostOptions<State, Library>, 'readState'> & ((<T>() => T extends State ? 1 : 2) extends (<T>() => T extends Slices ? 1 : 2) ? { readonly readState?: undefined } : { readonly readState: () => State })} opts
 * @returns {import('./index.d.ts').SplHost<State, Library>}
 */
/**
 * Create a host-agnostic SPL runtime host with an explicit state reader.
 * @template State
 * @template [Library=unknown]
 * @overload
 * @param {import('./index.d.ts').SplHostOptions<State, Library> & { readonly readState: () => State }} opts
 * @returns {import('./index.d.ts').SplHost<State, Library>}
 */
/**
 * Create a host-agnostic SPL runtime host bound to any CommandKit (command-graph) engine.
 * Works for experimental apps with tiny state slices as well as the full DAW.
 * @param {import('./index.d.ts').SplHostOptions<unknown, unknown>} opts
 * @returns {import('./index.d.ts').SplHost<unknown, unknown>}
 */
export function createSplHost(opts) {
  assertObject(opts, 'opts', 'SPL host options');
  const graph = opts.graph;
  if (!graph || typeof graph !== 'object' || typeof graph.registry?.commands?.has !== 'function' || typeof graph.run !== 'function') {
    throw new KitTypeError('INVALID_TYPE', 'opts.graph', 'createSplHost requires a CommandKit engine { graph }.');
  }
  const readState = opts.readState;
  if (readState !== undefined && typeof readState !== 'function') {
    throw new KitTypeError('INVALID_TYPE', 'opts.readState', 'opts.readState must be a function.');
  }
  /** @type {Map<string, unknown>} */
  const libraries = new Map();
  if (opts.libraries !== undefined) {
    assertObject(opts.libraries, 'opts.libraries', 'SPL libraries');
    for (const [k, v] of Object.entries(opts.libraries)) {
      libraries.set(k, v);
    }
  }

  /** @param {string} id */
  const has = id => typeof id === 'string' && resolveCmdId(graph.registry, id) !== null;
  /** @param {string} id @param {Json} [args] */
  const check = (id, args = {}) => {
    if (typeof id !== 'string') return false;
    const resolved = resolveCmdId(graph.registry, id);
    if (!resolved) return false;
    return graph.can ? graph.can(resolved, args) === true : true;
  };
  /** @param {string} id @param {Json} [args] */
  const whyNot = (id, args = {}) => {
    if (typeof id !== 'string') return 'Command id must be a string';
    const resolved = resolveCmdId(graph.registry, id);
    if (!resolved) return `Unknown command "${id}"`;
    const r = graph.can ? graph.can(resolved, args) : true;
    return r === true ? '' : String(r);
  };
  /** @param {string} id @param {Json} [args] @returns {Ran} */
  const exec = (id, args = {}) => {
    if (typeof id !== 'string') {
      return { ok: false, why: 'Command id must be a string' };
    }
    const resolved = resolveCmdId(graph.registry, id);
    if (!resolved) return { ok: false, why: `Unknown command "${id}"` };
    return graph.run(resolved, args);
  };
  /** @param {string} name @returns {unknown} */
  const lib = name => {
    if (typeof name !== 'string' || !name) return null;
    return libraries.has(name) ? (libraries.get(name) ?? null) : null;
  };
  /** @returns {unknown} */
  const getState = () => {
    if (readState) return readState();
    const slices = graph.slices;
    if (!slices || typeof slices !== 'object') {
      throw new KitTypeError('INVALID_TYPE', 'graph.slices', 'CommandKit engine slices must be an object.');
    }
    return slices;
  };
  return {
    has,
    check,
    whyNot,
    exec,
    lib,
    get state() {
      return getState();
    },
    get song() {
      return getState();
    },
  };
}

/**
 * Compile a declarative SPL studio tree (`split_h`, `split_v`, `panel`, `tabs`, leaf components)
 * into a Zoom Atlas shell spec, plugin kinds list, and tree data source.
 * Returns a fresh compiled structure without mutating inputs.
 * @param {StudioSpec} studioSpec
 * @param {CompileStudioOptions} [opts={}]
 * @returns {CompiledAtlasStudio}
 */
export function compileSplStudioToAtlas(studioSpec, opts = {}) {
  assertObject(studioSpec, 'studioSpec', 'Studio specification');
  if (opts !== undefined) assertObject(opts, 'opts', 'Compile options');
  const renderKind = opts.renderKind;
  if (renderKind !== undefined && typeof renderKind !== 'function') {
    throw new KitTypeError('INVALID_TYPE', 'opts.renderKind', 'opts.renderKind must be a function.');
  }
  const rootId = typeof studioSpec.id === 'string' && studioSpec.id ? studioSpec.id : 'spl-studio';
  const title = typeof studioSpec.title === 'string' && studioSpec.title ? studioSpec.title : 'SPL Studio';
  const tree = studioSpec.tree !== undefined ? studioSpec.tree : studioSpec;
  /** @type {Set<string>} */
  const leafKinds = new Set();
  /** @type {CompiledAtlasStudio['data']['children']} */
  const children = [];
  let seq = 0;

  /** @type {Set<object>} */
  const ancestors = new Set();
  /**
   * @param {StudioNode | undefined} node
   * @param {string} groupTitle
   * @param {string} path
   */
  const visit = (node, groupTitle, path) => {
    if (!node || typeof node !== 'object' || Array.isArray(node)) return;
    if (ancestors.has(node)) {
      throw new KitTypeError('CYCLE', path, 'Studio tree contains a cycle.');
    }
    ancestors.add(node);
    const kind = typeof node.kind === 'string' && node.kind ? node.kind : 'text';
    if (kind === 'split_h' || kind === 'split_v') {
      if (node.items !== undefined) {
        assertDenseArray(node.items, `${path}.items`, 'Split items');
        for (let i = 0; i < node.items.length; i++) visit(node.items[i], groupTitle, `${path}.items[${i}]`);
      }
      ancestors.delete(node);
      return;
    }
    if (kind === 'panel') {
      visit(node.body, node.title || groupTitle || title, `${path}.body`);
      ancestors.delete(node);
      return;
    }
    if (kind === 'tabs') {
      if (node.items !== undefined) {
        assertDenseArray(node.items, `${path}.items`, 'Tab items');
        for (let i = 0; i < node.items.length; i++) {
          const tab = node.items[i];
          if (tab && typeof tab === 'object') {
            visit(tab.body, tab.label || groupTitle || title, `${path}.items[${i}].body`);
          }
        }
      }
      ancestors.delete(node);
      return;
    }
    leafKinds.add(kind);
    const id = `${rootId}:${kind}:${++seq}`;
    children.push({
      id,
      name: String(node.title || groupTitle || kind),
      kind: `sdk.${kind}`,
      data: { sdkNode: { ...node }, graphBound: Boolean(opts.graph) },
    });
    ancestors.delete(node);
  };
  visit(tree, title, 'studioSpec');

  const shell = {
    name: `${rootId}-shell`,
    area: ['bar', 'main'],
    columns: ['*'],
    rows: ['auto', '*'],
    regions: { bar: { view: 'bar' }, main: { view: 'map' } },
    layers: { window: { over: 'main', size: 'all', from: 'place' } },
    routes: [{ to: 'window' }],
    narrow: [{ under: 640, shell: 'phone' }],
  };

  /** @type {CompiledAtlasStudio['plugin']['kinds']} */
  const kinds = {};
  for (const lk of leafKinds) {
    kinds[`sdk.${lk}`] = {
      name: lk,
      say: item => `${item.name} (${lk})`,
      ...(renderKind ? { open: renderKind(lk) } : {}),
    };
  }

  return {
    shell,
    plugin: {
      name: `stellate/${rootId}`,
      api: 1,
      version: '1',
      about: `Compiled from declarative SPL studio "${title}"`,
      kinds,
    },
    data: { id: rootId, name: title, kind: 'folder', children },
    leafKinds: [...leafKinds],
  };
}

/** @param {unknown} value @returns {string[] | undefined} */
function optStrings(value) {
  return Array.isArray(value) ? value.map(String) : undefined;
}

/**
 * Validate and materialize `kits/spl-kit/spec.json` at runtime.
 * @param {unknown} raw
 * @returns {SplSpecCatalog}
 */
function parseSplSpec(raw) {
  const f = readFields(raw, 'spec', 'SPL spec catalog');
  /** @type {Record<string, SplDomainSpec>} */
  const domains = {};
  for (const [k, v] of readOptionalFields(f.get('domains'), 'spec.domains', 'SPL domains').entries()) {
    const df = readFields(v, `spec.domains.${k}`, `SPL domain ${k}`);
    const limitsRaw = df.get('limits');
    /** @type {Record<string, number> | undefined} */
    let limits;
    if (isRecord(limitsRaw)) {
      limits = {};
      for (const [lk, lv] of readFields(limitsRaw, `spec.domains.${k}.limits`, 'Domain limits').entries()) {
        if (typeof lv === 'number') limits[lk] = lv;
      }
    }
    const partsRaw = df.get('parts');
    /** @type {Record<string, readonly string[]> | undefined} */
    let parts;
    if (isRecord(partsRaw)) {
      parts = {};
      for (const [pk, pv] of readFields(partsRaw, `spec.domains.${k}.parts`, 'Domain parts').entries()) {
        if (Array.isArray(pv)) parts[pk] = pv.map(String);
      }
    }
    const lib = df.get('library');
    const applyCmd = df.get('applyCommand');
    const builtins = optStrings(df.get('builtins'));
    const scales = optStrings(df.get('scales'));
    const chipOps = optStrings(df.get('chipOps'));
    const disallowed = optStrings(df.get('disallowed'));
    const joinHelpers = optStrings(df.get('joinHelpers'));
    const controlHelpers = optStrings(df.get('controlHelpers'));
    const requiredMeta = optStrings(df.get('requiredMeta'));
    const requiredFields = optStrings(df.get('requiredFields'));
    const surfaces = optStrings(df.get('surfaces'));
    const helpers = optStrings(df.get('helpers'));
    domains[k] = {
      description: typeof df.get('description') === 'string' ? String(df.get('description')) : '',
      ...(typeof lib === 'string' ? { library: lib } : {}),
      ...(typeof applyCmd === 'string' ? { applyCommand: applyCmd } : {}),
      ...(limits !== undefined ? { limits } : {}),
      ...(builtins !== undefined ? { builtins } : {}),
      ...(scales !== undefined ? { scales } : {}),
      ...(chipOps !== undefined ? { chipOps } : {}),
      ...(disallowed !== undefined ? { disallowed } : {}),
      ...(parts !== undefined ? { parts } : {}),
      ...(joinHelpers !== undefined ? { joinHelpers } : {}),
      ...(controlHelpers !== undefined ? { controlHelpers } : {}),
      ...(requiredMeta !== undefined ? { requiredMeta } : {}),
      ...(requiredFields !== undefined ? { requiredFields } : {}),
      ...(surfaces !== undefined ? { surfaces } : {}),
      ...(helpers !== undefined ? { helpers } : {}),
    };
  }
  /** @type {Record<string, readonly string[]>} */
  const commands = {};
  for (const [k, v] of readOptionalFields(f.get('commands'), 'spec.commands', 'SPL commands').entries()) {
    commands[k] = Array.isArray(v) ? v.map(String) : [];
  }
  /** @type {Record<string, { readonly uses: readonly string[]; readonly exports: readonly string[] }>} */
  const libraries = {};
  for (const [k, v] of readOptionalFields(f.get('libraries'), 'spec.libraries', 'SPL libraries').entries()) {
    const lf = readFields(v, `spec.libraries.${k}`, `SPL library ${k}`);
    libraries[k] = {
      uses: optStrings(lf.get('uses')) ?? [],
      exports: optStrings(lf.get('exports')) ?? [],
    };
  }
  return {
    schemaVersion: typeof f.get('schemaVersion') === 'number' ? Number(f.get('schemaVersion')) : 1,
    language: typeof f.get('language') === 'string' ? String(f.get('language')) : 'SPL',
    keywords: optStrings(f.get('keywords')) ?? [],
    builtinFunctions: optStrings(f.get('builtinFunctions')) ?? [],
    domains,
    commands,
    libraries,
  };
}

/**
 * Load kits/spl-kit/spec.json universally (fetch() in browser, lazy node:fs in Node).
 * @returns {Promise<SplSpecCatalog | null>}
 */
export async function loadSplSpec() {
  const data = await optionalAsset(SPL_SPEC_URL, readJson, null);
  return data === null ? null : parseSplSpec(data);
}

/**
 * Validate a result returned by `tools/spl_verify.mjs`.
 * @param {unknown} raw
 * @returns {SplVerifyResult}
 */
function parseVerifyResult(raw) {
  const f = readFields(raw, 'result', 'SPL verify result');
  /** @type {Record<string, string>} */
  const meta = {};
  for (const [k, v] of readOptionalFields(f.get('meta'), 'result.meta', 'Verify metadata').entries()) {
    if (v != null) meta[k] = String(v);
  }
  const rawDiags = f.get('diagnostics');
  /** @type {SplDiagnostic[]} */
  const diagnostics = Array.isArray(rawDiags)
    ? rawDiags.map((d, i) => {
        const df = readFields(d, `result.diagnostics[${i}]`, `Diagnostic ${i}`);
        const severity = df.get('severity');
        const code = df.get('code');
        const line = df.get('line');
        const col = df.get('col');
        return {
          ...(typeof severity === 'string' ? { severity } : {}),
          ...(typeof code === 'string' ? { code } : {}),
          message: typeof df.get('message') === 'string' ? String(df.get('message')) : '',
          ...(typeof line === 'number' ? { line } : {}),
          ...(typeof col === 'number' ? { col } : {}),
        };
      })
    : [];
  const compF = readOptionalFields(f.get('compile'), 'result.compile', 'Compile status');
  const compErr = compF.get('error');
  const compDetails = compF.get('details');
  const rawAudio = f.get('audio');
  /** @type {SplVerifyResult['audio']} */
  let audio = null;
  if (isRecord(rawAudio)) {
    const af = readFields(rawAudio, 'result.audio', 'Audio probe');
    const frames = af.get('frames');
    const peak = af.get('peak');
    const rms = af.get('rms');
    const hasNaN = af.get('hasNaN');
    const clipped = af.get('clipped');
    audio = {
      ...(typeof frames === 'number' ? { frames } : {}),
      ...(typeof peak === 'number' ? { peak } : {}),
      ...(typeof rms === 'number' ? { rms } : {}),
      ...(typeof hasNaN === 'boolean' ? { hasNaN } : {}),
      ...(typeof clipped === 'boolean' ? { clipped } : {}),
    };
  }
  return {
    ok: Boolean(f.get('ok')),
    file: typeof f.get('file') === 'string' ? String(f.get('file')) : '',
    kind: typeof f.get('kind') === 'string' ? String(f.get('kind')) : '',
    meta,
    diagnostics,
    compile: {
      ok: Boolean(compF.get('ok')),
      ...(typeof compErr === 'string' ? { error: compErr } : {}),
      ...(compDetails !== undefined ? { details: compDetails } : {}),
    },
    audio,
  };
}

/**
 * Verify a `.spl` file using tools/spl_verify.mjs (Node only) and return parsed JSON diagnostics.
 * @param {string} filePath
 * @param {{ readonly audition?: string }} [opts={}]
 * @returns {Promise<SplVerifyResult>}
 */
export async function verifySplFile(filePath, opts = {}) {
  if (!isNode) {
    throw new KitError('UNSUPPORTED_ENV', '', 'verifySplFile() requires Node (runs tools/spl_verify.mjs).');
  }
  const target = assertNonEmptyString(filePath, 'filePath', 'SPL file path');
  const safeOpts = readOptionalFields(opts, 'opts', 'Verify options');
  const audition = safeOpts.get('audition');
  if (audition !== undefined && typeof audition !== 'string') {
    throw new KitTypeError('INVALID_TYPE', 'opts.audition', 'opts.audition must be a string.');
  }
  const [pathLib, verifierMod] = await Promise.all([
    import('node:path'),
    import(SPL_VERIFY_URL.href),
  ]);
  const verifyFn = ownProp(verifierMod, 'verifySplFile');
  if (typeof verifyFn !== 'function') {
    throw new KitError('IO_ERROR', 'spl_verify', 'SPL verifier module does not export verifySplFile().');
  }
  const cleanOpts = audition !== undefined ? { audition } : {};
  const raw = await Reflect.apply(verifyFn, undefined, [pathLib.resolve(target), cleanOpts]);
  return parseVerifyResult(raw);
}

export {
  EFFECT_LAB_IDS,
  SDK_COMPONENTS,
  APP_TEMPLATES,
  loadSdkPalette,
  normalizeBlueprint,
  validateBlueprint,
  blueprintToSpl,
  parseSplApp,
  blueprintToAppBundle,
  buildLlmPrompt,
} from './builder.mjs';
