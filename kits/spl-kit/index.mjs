// Stellate 88 SPLKit — Layer 1 (MIT)
// Universal coordinator bridging SPL onto any CommandKit engine, compiling declarative
// SPL studio trees (use "sdk") into Zoom Atlas definitions, and loading SPL specs.
// Zero static node:* imports; works natively in both browsers and Node.
import { readJson, isNode, optionalAsset } from '../shared/assets.mjs';

const NODE_PATH = 'node:path';
const SPL_SPEC_URL = new URL('../../docs/llm/spl-spec.json', import.meta.url);
const SPL_VERIFY_URL = new URL('../../tools/spl_verify.mjs', import.meta.url);

/** Normalize dotted SPL command IDs ("track.level") against colon command-graph IDs ("track:level"). */
function resolveCmdId(registry, id) {
  if (!registry?.commands) return null;
  if (registry.commands.has(id)) return id;
  const colon = String(id).replace(/\./g, ':');
  if (registry.commands.has(colon)) return colon;
  const dot = String(id).replace(/:/g, '.');
  if (registry.commands.has(dot)) return dot;
  return null;
}

/**
 * Create a host-agnostic SPL runtime host bound to any CommandKit (command-graph) engine.
 * Works for experimental apps with tiny state slices as well as the full DAW.
 */
export function createSplHost({ graph, readState, libraries = {} } = {}) {
  if (typeof graph?.registry?.commands?.has !== 'function' || typeof graph.run !== 'function') {
    throw new TypeError('createSplHost requires a CommandKit engine { graph }');
  }
  const has = id => resolveCmdId(graph.registry, id) !== null;
  const check = (id, args = {}) => {
    const resolved = resolveCmdId(graph.registry, id);
    if (!resolved) return false;
    return graph.can ? graph.can(resolved, args) === true : true;
  };
  const whyNot = (id, args = {}) => {
    const resolved = resolveCmdId(graph.registry, id);
    if (!resolved) return `Unknown command "${id}"`;
    const r = graph.can ? graph.can(resolved, args) : true;
    return r === true ? '' : String(r);
  };
  const exec = (id, args = {}) => {
    const resolved = resolveCmdId(graph.registry, id);
    if (!resolved) return { ok: false, why: `Unknown command "${id}"` };
    return graph.run(resolved, args);
  };
  const lib = name => {
    const key = String(name || '');
    return Object.hasOwn(libraries, key) ? libraries[key] : null;
  };
  return {
    has,
    check,
    whyNot,
    exec,
    lib,
    get state() {
      return typeof readState === 'function' ? readState() : graph.slices;
    },
    get song() {
      return typeof readState === 'function' ? readState() : graph.slices;
    },
  };
}

/**
 * Compile a declarative SPL studio tree (`split_h`, `split_v`, `panel`, `tabs`, leaf components)
 * into a Zoom Atlas shell spec, plugin kinds list, and tree data source.
 */
export function compileSplStudioToAtlas(studioSpec, opts = {}) {
  const rootId = String(studioSpec?.id || 'spl-studio');
  const title = String(studioSpec?.title || 'SPL Studio');
  const tree = studioSpec?.tree || studioSpec;
  const leafKinds = new Set();
  /** @type {import('./index.js').CompiledAtlasStudio['data']['children']} */
  const children = [];
  let seq = 0;

  // Track ancestors only. Reusing the same leaf in two panels is valid.
  const ancestors = new Set();
  const visit = (node, groupTitle) => {
    if (!node || typeof node !== 'object') return;
    if (ancestors.has(node)) throw new TypeError('Studio tree contains a cycle');
    ancestors.add(node);
    visitNode(node, groupTitle);
    ancestors.delete(node);
  };
  const visitNode = (node, groupTitle) => {
    const kind = String(node.kind || 'text');
    if (kind === 'split_h' || kind === 'split_v') {
      for (const item of node.items || []) visit(item, groupTitle);
      return;
    }
    if (kind === 'panel') {
      visit(node.body, String(node.title || groupTitle || title));
      return;
    }
    if (kind === 'tabs') {
      for (const tab of node.items || []) visit(tab.body, String(tab.label || groupTitle || title));
      return;
    }
    leafKinds.add(kind);
    const id = `${rootId}:${kind}:${++seq}`;
    children.push({
      id,
      name: String(node.title || groupTitle || kind),
      kind: `sdk.${kind}`,
      data: { sdkNode: node, graphBound: !!opts.graph },
    });
  };
  visit(tree, title);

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

  const kinds = {};
  for (const lk of leafKinds) {
    kinds[`sdk.${lk}`] = {
      name: lk,
      say: item => `${item.name} (${lk})`,
      ...(opts.renderKind ? { open: opts.renderKind(lk) } : {}),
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

/** Load docs/llm/spl-spec.json universally (fetch() in browser, lazy node:fs in Node). */
export async function loadSplSpec() {
  return optionalAsset(SPL_SPEC_URL, readJson, null);
}

/** Verify a `.spl` file using tools/spl_verify.mjs (Node only) and return parsed JSON diagnostics. */
export async function verifySplFile(filePath, opts = {}) {
  if (!isNode) {
    throw new Error('verifySplFile() requires Node (runs tools/spl_verify.mjs)');
  }
  // Reuse the verifier's library entry point. Keep the Node-only parser and
  // engine outside the browser's module graph and resolve paths from the caller.
  const [path, verifier] = await Promise.all([import(NODE_PATH), import(SPL_VERIFY_URL.href)]);
  return verifier.verifySplFile(path.resolve(filePath), opts);
}
