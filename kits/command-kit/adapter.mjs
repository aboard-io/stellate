// Stellate 88 CommandKit — Adapter bridging an explicit S88C instance into command-graph HelpSource.
// Never reads window.S88 or globalThis.S88C; callers pass the S88C instance explicitly.

/**
 * Convert an S88C command metadata record into a command-graph registry entry.
 * @param {any} S88C
 * @param {any} raw
 */
function toEntry(S88C, raw) {
  const info = typeof S88C.info === 'function' ? (S88C.info(raw.id, undefined, { now: false }) || {}) : {};
  const argsList = Array.isArray(info.args) ? info.args : [];
  /** @type {Record<string, any>} */
  const properties = {};
  /** @type {string[]} */
  const required = [];
  for (const a of argsList) {
    /** @type {any} */
    const prop = { description: a.tip || '' };
    if (a.type === 'int') prop.type = 'integer';
    else if (a.type === 'num') prop.type = 'number';
    else if (a.type === 'bool') prop.type = 'boolean';
    else if (a.type === 'str') prop.type = 'string';
    else if (a.type === 'list') prop.type = 'array';
    else if (a.type === 'obj') prop.type = 'object';
    if (a.min != null) prop.minimum = a.min;
    if (a.max != null) prop.maximum = a.max;
    if (Array.isArray(a.choices) && a.choices.length) {
      prop.enum = a.choices.map((/** @type {any} */ c) => (c && typeof c === 'object' && 'value' in c ? c.value : c));
    }
    properties[a.name] = prop;
    if (!a.optional) required.push(a.name);
  }
  const family = info.family || String(raw.id).split('.')[0] || 'app';
  const label = typeof raw.label === 'function' ? info.label || raw.id : (raw.label || info.label || raw.id);
  const doc = typeof raw.tip === 'function' ? (info.tip || label) : (raw.tip || info.tip || label);
  const needsList = typeof S88C.needsOf === 'function' ? S88C.needsOf(raw.id) : (info.needs || []);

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
    ...(Array.isArray(needsList) && needsList.length
      ? { needs: () => needsList.map((/** @type {any} */ n) => (Array.isArray(n) ? n : [String(n), {}])) }
      : typeof raw.needs === 'function'
        ? {
            needs: () => {
              const ctx = typeof S88C.ctx === 'function' ? S88C.ctx() : {};
              const step = raw.needs(ctx);
              if (!step) return [];
              return Array.isArray(step[0]) ? step : [step];
            },
          }
        : {}),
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
 * Adapt a live S88C registry into a command-graph HelpSource usable by createHelp() and sheet().
 * @param {any} S88C
 * @param {{ onHeard?: (fn: (ev: any) => void) => () => void }} [opts]
 */
export function createS88CommandAdapter(S88C, opts = {}) {
  if (!S88C || typeof S88C.all !== 'function') {
    throw new TypeError('createS88CommandAdapter requires an S88C instance with .all()');
  }
  /** @type {Map<string, any>} */
  const commands = new Map();
  const refresh = () => {
    commands.clear();
    for (const raw of S88C.all()) {
      if (!raw || !raw.id) continue;
      commands.set(raw.id, toEntry(S88C, raw));
    }
  };
  refresh();

  /** @type {Set<(ev: any) => void>} */
  const listeners = new Set();
  const watcher = (/** @type {any} */ ev) => {
    for (const fn of listeners) fn(ev);
  };
  const attachedToWatchers = Array.isArray(S88C.watchers);
  if (attachedToWatchers) S88C.watchers.push(watcher);

  return {
    registry: { commands },
    refresh,
    can(/** @type {string} */ id, args = {}) {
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
    heard(/** @type {(ev: any) => void} */ fn) {
      if (opts.onHeard) return opts.onHeard(fn);
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
    close() {
      listeners.clear();
      if (attachedToWatchers) {
        const i = S88C.watchers.indexOf(watcher);
        if (i >= 0) S88C.watchers.splice(i, 1);
      }
    },
  };
}
