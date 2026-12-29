// Stellate 88 CommandKit — Adapter bridging an explicit S88C instance into command-graph HelpSource.
// Never reads window.S88 or globalThis.S88C; callers pass the S88C instance explicitly.

const schemaTypes = new Map([
  ['int', 'integer'], ['num', 'number'], ['bool', 'boolean'],
  ['str', 'string'], ['list', 'array'], ['obj', 'object'],
]);

function describeArgument(arg) {
  const property = { description: arg.tip || '' };
  if (schemaTypes.has(arg.type)) property.type = schemaTypes.get(arg.type);
  if (arg.min != null) property.minimum = arg.min;
  if (arg.max != null) property.maximum = arg.max;
  if (Array.isArray(arg.choices) && arg.choices.length) {
    property.enum = arg.choices.map(choice =>
      choice && typeof choice === 'object' && 'value' in choice ? choice.value : choice);
  }
  return property;
}

function prerequisites(registry, raw, info) {
  const list = registry.needsOf?.(raw.id) ?? info.needs;
  if (Array.isArray(list) && list.length) {
    return () => list.map(item => Array.isArray(item) ? item : [String(item), {}]);
  }
  if (typeof raw.needs !== 'function') return undefined;
  return () => {
    const step = raw.needs(registry.ctx?.() ?? {});
    if (!step?.length) return [];
    return Array.isArray(step[0]) ? step : [step];
  };
}

/** Translate S88C metadata without running a command or evaluating its UI label. */
function toEntry(S88C, raw) {
  const info = S88C.info?.(raw.id, undefined, { now: false }) ?? {};
  const args = Array.isArray(info.args) ? info.args : [];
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
      type: 'object',
      properties,
      ...(required.length ? { required } : {}),
    },
    ...(raw.keys ? { keys: raw.keys } : {}),
    ...(needs ? { needs } : {}),
  };

  return {
    id: raw.id,
    owner: family,
    name: String(raw.id).split('.').slice(1).join('.') || raw.id,
    command,
    ...(raw.keys ? { keys: raw.keys } : {}),
  };
}

/**
 * Project a live S88C registry into a command-graph HelpSource. A failed
 * refresh leaves the last complete registry available. Call close() on exit.
 */
export function createS88CommandAdapter(S88C, opts = {}) {
  if (!S88C || typeof S88C.all !== 'function') {
    throw new TypeError('createS88CommandAdapter requires an S88C instance with .all()');
  }
  const commands = new Map();
  function refresh() {
    const entries = [];
    for (const raw of S88C.all()) {
      if (raw?.id) entries.push(toEntry(S88C, raw));
    }
    commands.clear();
    for (const entry of entries) commands.set(entry.id, entry);
  }
  refresh();

  const listeners = new Set();
  // S88C calls watchers with (id, args). An external command-graph source
  // supplies an Asked record. S88C signals dispatch, before any state change.
  function watcher(event, args) {
    const asked = typeof event === 'string'
      ? { command: event, args, ok: true, changed: false }
      : event;
    for (const fn of listeners) fn(asked);
  }
  const watchers = Array.isArray(S88C.watchers) ? S88C.watchers : null;
  if (!opts.onHeard) watchers?.push(watcher);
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
      if (opts.onHeard) {
        const unsubscribe = opts.onHeard(fn);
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
      const i = watchers?.indexOf(watcher) ?? -1;
      if (i >= 0) watchers.splice(i, 1);
    },
  };
}
