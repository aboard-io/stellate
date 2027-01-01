// Stellate 88 CommandKit — Adapter bridging an explicit S88C instance into command-graph HelpSource.
// Never reads window.S88 or globalThis.S88C; callers pass the S88C instance explicitly.
import { KitError, KitTypeError } from '../shared/errors.mjs';
import { assertAcyclic, assertDenseArray, isRecord, ownProp, readFields, readOptionalFields } from '../shared/validate.mjs';

/**
 * @typedef {import('../../ui/lib/command-graph/index.js').Asked} Asked
 * @typedef {import('../../ui/lib/command-graph/index.js').Json} Json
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
 * @param {unknown} value
 * @param {string} path
 * @returns {Json}
 */
function jsonValue(value, path) {
  assertAcyclic(value, path);

  /** @param {unknown} v @param {string} at @returns {Json} */
  function read(v, at) {
    if (v === null || typeof v === 'boolean' || typeof v === 'string') return v;
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (Array.isArray(v)) {
      return assertDenseArray(v, at, 'Arguments').map((item, i) => read(item, at + '[' + i + ']'));
    }
    if (isRecord(v) && [null, Object.prototype].includes(Object.getPrototypeOf(v))) {
      const fields = readFields(v, at, 'Arguments');
      return Object.fromEntries([...fields.entries()].map(([k, item]) =>
        [k, read(item, at + '.' + k)]));
    }
    throw new KitTypeError('INVALID_TYPE', at, 'Expected a JSON value.');
  }
  return read(value, path);
}

/** @param {unknown} item @param {string} path @returns {Call} */
function readCall(item, path) {
  if (typeof item === 'string' && item.trim()) return [item, {}];
  if (Array.isArray(item) && typeof item[0] === 'string' && item[0].trim()) {
    if (item.length === 1) return [item[0]];
    if (item.length === 2) return [item[0], jsonValue(item[1], path + '[1]')];
  }
  throw new KitTypeError('INVALID_TYPE', path, 'Expected a command name or [name, args].');
}

/**
 * @param {S88ArgDescriptor} arg
 * @returns {Schema}
 */
function describeArgument(arg) {
  /** @type {Schema} */
  const property = { description: arg.tip || '' };
  const mapped = arg.type ? schemaTypes.get(arg.type) : undefined;
  if (mapped) property.type = mapped;
  if (arg.min != null) property.minimum = arg.min;
  if (arg.max != null) property.maximum = arg.max;
  if (arg.choices?.length) {
    const path = 'args.' + arg.name + '.choices';
    property.enum = assertDenseArray(arg.choices, path, 'Choices').map((choice, i) => {
      const value = typeof choice === 'object' && choice !== null && !Array.isArray(choice) && Object.hasOwn(choice, 'value')
        ? ownProp(choice, 'value')
        : choice;
      return jsonValue(value, path + '[' + i + ']');
    });
  }
  return property;
}

/**
 * @param {S88Registry} registry
 * @param {S88RawCommand} raw
 * @param {S88CommandInfo} info
 * @returns {(() => Call[]) | undefined}
 */
function prerequisites(registry, raw, info) {
  const list = registry.needsOf?.(raw.id) ?? info.needs;
  const path = raw.id + '.needs';
  /** @param {unknown} items */
  const calls = items => assertDenseArray(items, path, 'Prerequisites')
    .map((item, i) => readCall(item, path + '[' + i + ']'));
  if (list != null && (!Array.isArray(list) || list.length)) return () => calls(list);
  const needs = raw.needs;
  if (typeof needs !== 'function') return undefined;
  return () => {
    const step = needs(registry.ctx?.() ?? {});
    if (step == null) return [];
    if (Array.isArray(step) && (!step.length || Array.isArray(step[0]))) return calls(step);
    return [readCall(step, path)];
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
  const needs = prerequisites(S88C, raw, info), { next } = raw;

  const command = {
    doc,
    label,
    words: [family, String(raw.id).replace(/\./g, ' '), ...(Array.isArray(raw.words) ? raw.words : [])],
    examples: raw.examples ? [...raw.examples] : info.example ? [{ say: label, args: info.example }] : [],
    input: {
      type: /** @type {const} */ ('object'),
      properties,
      ...(required.length ? { required } : {}),
    },
    ...(raw.keys ? { keys: [...raw.keys] } : {}),
    ...(needs ? { needs } : {}),
    ...(next ? { next: (/** @type {unknown} */ _c, /** @type {unknown} */ args) => next(S88C.ctx?.() ?? {}, args ?? {}) ?? [] } : {}),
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
  const safeOpts = readOptionalFields(opts, 'opts', 'Adapter options');
  const onHeard = safeOpts.get('onHeard');
  if (onHeard !== undefined && typeof onHeard !== 'function') {
    throw new KitTypeError('INVALID_TYPE', 'opts.onHeard', 'opts.onHeard must be a function.');
  }

  /** @type {Map<string, Entry>} */
  const commands = new Map();
  let closed = false;
  function ensureOpen() {
    if (closed) throw new KitError('DISPOSED', 'adapter', 'Command adapter has been closed.');
  }
  function refresh() {
    ensureOpen();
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
  /** @param {unknown} raw @returns {import('./adapter.d.ts').S88CommandArgs} */
  function asArgsRecord(raw) {
    if (!isRecord(raw)) return {};
    const fields = readFields(raw, 'args', 'Command arguments');
    /** @type {Record<string, Json | undefined>} */
    const out = {};
    for (const [k, v] of fields.entries()) {
      out[k] = v === undefined ? undefined : jsonValue(v, 'args.' + k);
    }
    return out;
  }

  /**
   * S88C calls watchers with (id, args). An external command-graph source
   * supplies an Asked record. S88C signals dispatch, before any state change.
   * @param {string | Asked} event
   * @param {import('./adapter.d.ts').S88CommandArgs} [args]
   */
  function watcher(event, args) {
    /** @type {Asked} */
    const asked = typeof event === 'string'
      ? { command: event, ...(args !== undefined ? { args } : {}), ok: true, changed: false }
      : event;
    for (const fn of listeners) fn(asked);
  }
  const watchers = Array.isArray(S88C.watchers) ? S88C.watchers : null;
  if (!onHeard) watchers?.push(watcher);
  /** @type {Set<() => void>} */
  const external = new Set();

  return {
    registry: { commands },
    refresh,
    can(id, args = {}) {
      ensureOpen();
      if (!commands.has(id)) return `No command "${id}"`;
      const recordArgs = asArgsRecord(args);
      if (typeof S88C.can === 'function' && S88C.can(id, recordArgs)) return true;
      if (typeof S88C.whyNot === 'function') {
        const why = S88C.whyNot(id, recordArgs);
        if (why) return String(why);
      }
      return `Cannot run "${id}" right now`;
    },
    context() {
      ensureOpen();
      const raw = typeof S88C.ctx === 'function' ? S88C.ctx() : {};
      const state = raw ?? {};
      return {
        state,
        now: Date.now(),
        setting: () => undefined,
        world: state,
      };
    },
    heard(fn) {
      ensureOpen();
      if (typeof fn !== 'function') {
        throw new KitTypeError('INVALID_TYPE', 'fn', 'Listener must be a function.');
      }
      if (typeof onHeard === 'function') {
        const unsubscribe = onHeard(fn);
        if (typeof unsubscribe !== 'function') {
          throw new KitTypeError('INVALID_TYPE', 'opts.onHeard',
            'Listener registration must return an unsubscribe function.');
        }
        const stop = () => { if (external.delete(stop)) unsubscribe(); };
        external.add(stop);
        return stop;
      }
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
    close() {
      if (closed) return;
      closed = true;
      listeners.clear();
      for (const stop of external) stop();
      const i = watchers?.indexOf(watcher) ?? -1;
      if (i >= 0 && watchers) watchers.splice(i, 1);
    },
  };
}
