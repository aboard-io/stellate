// Stellate 88 CommandKit — Adapter bridging an explicit S88C instance into command-graph HelpSource.
// Never reads window.S88 or globalThis.S88C; callers pass the S88C instance explicitly.
import { KitTypeError } from '../shared/errors.mjs';
import { assertRecord } from '../shared/validate.mjs';

/**
 * @typedef {import('../../ui/lib/command-graph/index.js').Asked} Asked
 * @typedef {import('../../ui/lib/command-graph/index.js').Call} Call
 * @typedef {import('../../ui/lib/command-graph/index.js').Entry} Entry
 * @typedef {import('../../ui/lib/command-graph/index.js').Schema} Schema
 * @typedef {import('./adapter.d.ts').S88Registry} S88Registry
 * @typedef {import('./adapter.d.ts').S88CommandAdapter} S88CommandAdapter
 * @typedef {import('./adapter.d.ts').S88CommandAdapterOptions} S88CommandAdapterOptions
 * @typedef {import('./adapter.d.ts').S88RawCommand} S88RawCommand
 * @typedef {import('./adapter.d.ts').S88CommandInfo} S88CommandInfo
 * @typedef {import('./adapter.d.ts').S88ArgDescriptor} S88ArgDescriptor
 */

/** @type {ReadonlyMap<string, 'integer' | 'number' | 'boolean' | 'string' | 'array' | 'object'>} */
const schemaTypes = new Map([
  ['int', 'integer'], ['num', 'number'], ['bool', 'boolean'],
  ['str', 'string'], ['list', 'array'], ['obj', 'object'],
]);

/**
 * @param {S88ArgDescriptor} arg
 * @returns {Schema}
 */
function describeArgument(arg) {
  /** @type {Record<string, unknown>} */
  const property = { description: arg.tip || '' };
  const mapped = arg.type ? schemaTypes.get(arg.type) : undefined;
  if (mapped) property['type'] = mapped;
  if (arg.min != null) property['minimum'] = arg.min;
  if (arg.max != null) property['maximum'] = arg.max;
  if (Array.isArray(arg.choices) && arg.choices.length) {
    property['enum'] = arg.choices.map(choice => {
      if (choice && typeof choice === 'object' && 'value' in choice) {
        return /** @type {{ value: unknown }} */ (choice).value;
      }
      return choice;
    });
  }
  return /** @type {Schema} */ (property);
}

/**
 * @param {S88Registry} registry
 * @param {S88RawCommand} raw
 * @param {S88CommandInfo} info
 * @returns {(() => Call[]) | undefined}
 */
function prerequisites(registry, raw, info) {
  const list = registry.needsOf?.(raw.id) ?? info.needs;
  if (Array.isArray(list) && list.length) {
    return () => list.map(item => /** @type {Call} */ (/** @type {unknown} */ (Array.isArray(item) ? item : [String(item), {}])));
  }
  if (typeof raw.needs !== 'function') return undefined;
  const needsFn = /** @type {(ctx: unknown) => unknown} */ (/** @type {unknown} */ (raw.needs));
  return () => {
    const step = needsFn(registry.ctx?.() ?? {});
    if (!Array.isArray(step) || !step.length) return [];
    const list = Array.isArray(step[0]) ? step : [step];
    return list.map(item => /** @type {Call} */ (/** @type {unknown} */ (item)));
  };
}

/**
 * Translate S88C metadata without running a command or evaluating its UI label.
 * @param {S88Registry} S88C
 * @param {S88RawCommand} raw
 * @returns {Entry}
 */
function toEntry(S88C, raw) {
  const info = S88C.info?.(raw.id, undefined, { now: false }) ?? {};
  const args = Array.isArray(info.args) ? info.args : [];
  /** @type {Record<string, Schema>} */
  const properties = Object.fromEntries(args.map(arg => [arg.name, describeArgument(arg)]));
  const required = args.filter(arg => !arg.optional).map(arg => arg.name);
  const family = info.family || String(raw.id).split('.')[0] || 'app';
  const label = typeof raw.label === 'function' ? info.label || raw.id : (raw.label || info.label || raw.id);
  const doc = typeof raw.tip === 'function' ? (info.tip || label) : (raw.tip || info.tip || label);
  const needs = prerequisites(S88C, raw, info);

  const command = {
    doc,
    label,
    words: [family, String(raw.id).replace(/\./g, ' '), ...(Array.isArray(raw.words) ? raw.words : [])],
    examples: info.example ? [{ say: label, args: info.example }] : [],
    input: {
      type: /** @type {const} */ ('object'),
      properties,
      ...(required.length ? { required } : {}),
    },
    ...(raw.keys ? { keys: [...raw.keys] } : {}),
    ...(needs ? { needs } : {}),
    does: () => ({}),
  };

  return {
    id: raw.id,
    owner: family,
    name: String(raw.id).split('.').slice(1).join('.') || raw.id,
    command,
    keys: raw.keys ? [...raw.keys] : [],
  };
}

/**
 * Project a live S88C registry into a command-graph HelpSource. A failed
 * refresh leaves the last complete registry available. Call close() on exit.
 * @param {S88Registry} S88C
 * @param {S88CommandAdapterOptions} [opts={}]
 * @returns {S88CommandAdapter}
 */
export function createS88CommandAdapter(S88C, opts = {}) {
  if (!S88C || typeof S88C !== 'object' || typeof S88C.all !== 'function') {
    throw new KitTypeError('INVALID_TYPE', 'S88C', 'createS88CommandAdapter requires an S88C instance with .all().');
  }
  const safeOpts = opts === undefined ? {} : assertRecord(opts, 'opts', 'Adapter options');
  const onHeard = safeOpts['onHeard'];
  if (onHeard !== undefined && typeof onHeard !== 'function') {
    throw new KitTypeError('INVALID_TYPE', 'opts.onHeard', 'opts.onHeard must be a function.');
  }

  /** @type {Map<string, Entry>} */
  const commands = new Map();
  function refresh() {
    /** @type {Entry[]} */
    const entries = [];
    for (const raw of S88C.all()) {
      if (raw?.id) entries.push(toEntry(S88C, raw));
    }
    commands.clear();
    for (const entry of entries) commands.set(entry.id, entry);
  }
  refresh();

  /** @type {Set<(event: Asked) => void>} */
  const listeners = new Set();
  /**
   * S88C calls watchers with (id, args). An external command-graph source
   * supplies an Asked record. S88C signals dispatch, before any state change.
   * @param {string | Asked} event
   * @param {Readonly<Record<string, unknown>>} [args]
   */
  function watcher(event, args) {
    /** @type {Asked} */
    const asked = typeof event === 'string'
      ? { command: event, args, ok: true, changed: false }
      : event;
    for (const fn of listeners) fn(asked);
  }
  const watchers = Array.isArray(S88C.watchers) ? S88C.watchers : null;
  if (!onHeard) watchers?.push(/** @type {(id: string, args?: Readonly<Record<string, unknown>>) => void} */ (watcher));
  /** @type {Set<() => void>} */
  const external = new Set();

  return {
    registry: { commands },
    refresh,
    can(id, args = {}) {
      if (!commands.has(id)) return `No command "${id}"`;
      if (typeof S88C.can === 'function' && S88C.can(id, args)) return true;
      if (typeof S88C.whyNot === 'function') {
        const why = S88C.whyNot(id, args);
        if (why) return String(why);
      }
      return `Cannot run "${id}" right now`;
    },
    context() {
      return typeof S88C.ctx === 'function' ? S88C.ctx() : {};
    },
    heard(fn) {
      if (typeof fn !== 'function') {
        throw new KitTypeError('INVALID_TYPE', 'fn', 'Listener must be a function.');
      }
      if (typeof onHeard === 'function') {
        const unsubscribe = /** @type {() => void} */ (onHeard(fn));
        const stop = () => { if (external.delete(stop)) unsubscribe(); };
        external.add(stop);
        return stop;
      }
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
    close() {
      listeners.clear();
      for (const stop of external) stop();
      const i = watchers?.indexOf(/** @type {(id: string, args?: Readonly<Record<string, unknown>>) => void} */ (watcher)) ?? -1;
      if (i >= 0 && watchers) watchers.splice(i, 1);
    },
  };
}
