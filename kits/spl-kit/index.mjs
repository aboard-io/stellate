// Stellate 88 SPLKit — Layer 1 (MIT)
// Universal coordinator bridging SPL onto any CommandKit engine, compiling declarative
// SPL studio trees (use "sdk") into Zoom Atlas definitions, and loading SPL specs.
// Zero static node:* imports; works natively in both browsers and Node.
import { readJson, isNode, optionalAsset } from '../shared/assets.mjs';
import { KitError, KitTypeError } from '../shared/errors.mjs';
import { assertDenseArray, assertNonEmptyString, assertRecord } from '../shared/validate.mjs';

/**
 * @typedef {import('../command-kit/index.js').Engine} Engine
 * @typedef {import('../command-kit/index.js').Json} Json
 * @typedef {import('../command-kit/index.js').Ran} Ran
 * @typedef {import('../command-kit/index.js').Registry} Registry
 * @typedef {import('../command-kit/index.js').Slices} Slices
 * @typedef {import('./index.d.ts').SplHostOptions<Slices, unknown>} AnySplHostOptions
 * @typedef {import('./index.d.ts').StudioNode} StudioNode
 * @typedef {import('./index.d.ts').StudioSpec} StudioSpec
 * @typedef {import('./index.d.ts').CompileStudioOptions} CompileStudioOptions
 * @typedef {import('./index.d.ts').CompiledAtlasStudio} CompiledAtlasStudio
 * @typedef {import('./index.d.ts').SplSpecCatalog} SplSpecCatalog
 * @typedef {import('./index.d.ts').SplVerifyResult} SplVerifyResult
 */

const NODE_PATH = 'node:path';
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
 * Create a host-agnostic SPL runtime host bound to any CommandKit (command-graph) engine.
 * Works for experimental apps with tiny state slices as well as the full DAW.
 * @template [State=Slices]
 * @template [Library=unknown]
 * @param {import('./index.d.ts').SplHostOptions<State, Library>} opts
 * @returns {import('./index.d.ts').SplHost<State, Library>}
 */
export function createSplHost(opts) {
  const safeOpts = assertRecord(opts, 'opts', 'SPL host options');
  const graph = /** @type {Pick<Engine, 'registry' | 'run' | 'slices'> & Partial<Pick<Engine, 'can'>> | undefined} */ (safeOpts['graph']);
  if (!graph || typeof graph.registry?.commands?.has !== 'function' || typeof graph.run !== 'function') {
    throw new KitTypeError('INVALID_TYPE', 'opts.graph', 'createSplHost requires a CommandKit engine { graph }.');
  }
  const readState = safeOpts['readState'];
  if (readState !== undefined && typeof readState !== 'function') {
    throw new KitTypeError('INVALID_TYPE', 'opts.readState', 'opts.readState must be a function.');
  }
  const rawLibs = safeOpts['libraries'];
  /** @type {Readonly<Record<string, Library>>} */
  const libraries = rawLibs === undefined
    ? Object.create(null)
    : /** @type {Readonly<Record<string, Library>>} */ ({ ...assertRecord(rawLibs, 'opts.libraries', 'SPL libraries') });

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
  /** @param {string} name @returns {Library | null} */
  const lib = name => {
    if (typeof name !== 'string' || !name) return null;
    return Object.hasOwn(libraries, name) ? /** @type {Library} */ (libraries[name]) : null;
  };
  const stateReader = /** @type {(() => State) | undefined} */ (readState);
  return {
    has,
    check,
    whyNot,
    exec,
    lib,
    get state() {
      return stateReader ? stateReader() : /** @type {State} */ (/** @type {unknown} */ (graph.slices));
    },
    get song() {
      return stateReader ? stateReader() : /** @type {State} */ (/** @type {unknown} */ (graph.slices));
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
  const safeSpec = assertRecord(studioSpec, 'studioSpec', 'Studio specification');
  const safeOpts = opts === undefined ? {} : assertRecord(opts, 'opts', 'Compile options');
  const renderKind = safeOpts['renderKind'];
  if (renderKind !== undefined && typeof renderKind !== 'function') {
    throw new KitTypeError('INVALID_TYPE', 'opts.renderKind', 'opts.renderKind must be a function.');
  }
  const rootId = typeof safeSpec['id'] === 'string' && safeSpec['id'] ? safeSpec['id'] : 'spl-studio';
  const title = typeof safeSpec['title'] === 'string' && safeSpec['title'] ? safeSpec['title'] : 'SPL Studio';
  const tree = safeSpec['tree'] !== undefined ? safeSpec['tree'] : studioSpec;
  /** @type {Set<string>} */
  const leafKinds = new Set();
  /** @type {CompiledAtlasStudio['data']['children']} */
  const children = [];
  let seq = 0;

  /** @type {Set<object>} */
  const ancestors = new Set();
  /**
   * @param {unknown} node
   * @param {string} groupTitle
   * @param {string} path
   */
  const visit = (node, groupTitle, path) => {
    if (!node || typeof node !== 'object' || Array.isArray(node)) return;
    if (ancestors.has(node)) {
      throw new KitTypeError('CYCLE', path, 'Studio tree contains a cycle.');
    }
    ancestors.add(node);
    visitNode(/** @type {StudioNode} */ (node), groupTitle, path);
    ancestors.delete(node);
  };
  /**
   * @param {StudioNode} node
   * @param {string} groupTitle
   * @param {string} path
   */
  const visitNode = (node, groupTitle, path) => {
    const kind = typeof node.kind === 'string' && node.kind ? node.kind : 'text';
    if (kind === 'split_h' || kind === 'split_v') {
      const items = node.items !== undefined ? assertDenseArray(node.items, `${path}.items`, 'Split items') : [];
      for (let i = 0; i < items.length; i++) visit(items[i], groupTitle, `${path}.items[${i}]`);
      return;
    }
    if (kind === 'panel') {
      visit(node.body, node.title || groupTitle || title, `${path}.body`);
      return;
    }
    if (kind === 'tabs') {
      const tabs = node.items !== undefined ? assertDenseArray(node.items, `${path}.items`, 'Tab items') : [];
      for (let i = 0; i < tabs.length; i++) {
        const tab = /** @type {StudioNode | undefined} */ (tabs[i]);
        if (tab && typeof tab === 'object') {
          visit(tab.body, tab.label || groupTitle || title, `${path}.items[${i}].body`);
        }
      }
      return;
    }
    leafKinds.add(kind);
    const id = `${rootId}:${kind}:${++seq}`;
    children.push({
      id,
      name: String(node.title || groupTitle || kind),
      kind: `sdk.${kind}`,
      data: { sdkNode: { ...node }, graphBound: Boolean(safeOpts['graph']) },
    });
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
  const renderFn = /** @type {((leafKind: string) => unknown) | undefined} */ (renderKind);
  for (const lk of leafKinds) {
    kinds[`sdk.${lk}`] = {
      name: lk,
      say: item => `${item.name} (${lk})`,
      ...(renderFn ? { open: renderFn(lk) } : {}),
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

/**
 * Load kits/spl-kit/spec.json universally (fetch() in browser, lazy node:fs in Node).
 * @returns {Promise<SplSpecCatalog | null>}
 */
export async function loadSplSpec() {
  const data = await optionalAsset(SPL_SPEC_URL, readJson, null);
  return /** @type {SplSpecCatalog | null} */ (data);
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
  const safeOpts = opts === undefined ? {} : assertRecord(opts, 'opts', 'Verify options');
  if (safeOpts['audition'] !== undefined && typeof safeOpts['audition'] !== 'string') {
    throw new KitTypeError('INVALID_TYPE', 'opts.audition', 'opts.audition must be a string.');
  }
  const [pathLib, verifier] = await Promise.all([
    /** @type {Promise<{ resolve(p: string): string }>} */ (import(NODE_PATH)),
    /** @type {Promise<{ verifySplFile(p: string, o?: { readonly audition?: string }): Promise<SplVerifyResult> }>} */ (import(SPL_VERIFY_URL.href)),
  ]);
  return verifier.verifySplFile(pathLib.resolve(target), /** @type {{ readonly audition?: string }} */ (safeOpts));
}
