import { validateAppManifest } from '../studio-kit/index.mjs';
import { definePart, createEngine } from '../command-kit/index.mjs';
import { pack, unpack } from '../publish-kit/index.mjs';
import { assertObject, deepFreeze } from '../shared/validate.mjs';
import { KitTypeError, KitError } from '../shared/errors.mjs';

/** No implicit storage or permission requests. All resources belong to the returned session. */
/** @type {typeof import('./index.d.ts').createApp} */
export const createApp = function (options) {
  assertObject(options, 'options', 'App options');
  const { manifest, initial, storage, accept, onError } = options;
  /** @param {unknown} fn */
  function callback(fn) {
    if (typeof fn !== 'function') throw new KitTypeError('INVALID_TYPE', 'callback', 'Expected a callback.');
  }
  if (accept !== undefined) callback(accept);
  if (onError !== undefined) callback(onError);
  if (storage !== undefined) {
    callback(storage?.getItem);
    callback(storage?.setItem);
  }
  const check = validateAppManifest(manifest);
  if (!check.ok) throw new KitTypeError('INVALID_FORMAT', 'manifest', check.errors.join(' '));
  const id = manifest.id,
    key = 'stellate.app.' + id;
  // The application owns the document schema. Without an accept callback
  // it trusts JSON documents with its own app id and version.
  /** @param {object} value @returns {value is typeof initial} */
  const accepted = value => !accept || accept(value);
  /** @param {object} state */
  const validate = (state) => {
    const copy = unpack(id, pack(id, state));
    if (!accepted(copy))
      throw new KitTypeError('INVALID_FORMAT', 'state', 'Invalid ' + id + ' project.');
    return copy;
  };
  let value = validate(initial);
  /** @param {unknown} cause */
  const report = (cause) =>
    onError?.(new KitError('IO_ERROR', 'storage', 'Project storage unavailable.', { cause }));
  if (storage) {
    try {
      const raw = storage.getItem(key);
      if (raw != null) value = validate(unpack(id, raw));
    } catch (cause) {
      report(cause);
    }
  }
  const project = definePart({
    name: 'project',
    state: { value: pack(id, value) },
    commands: {
      change: {
        doc: 'Replace the app project',
        input: { type: 'object', properties: { value: { type: 'string' } }, required: ['value'] },
        does: ({ state }, args) => {
          if (!args || typeof args !== 'object' || !('value' in args) || typeof args.value !== 'string')
            throw new KitTypeError('INVALID_TYPE', 'value', 'Expected a packed project.');
          return { set: { value: args.value }, back: [['change', { value: state.value }]] };
        },
      },
    },
  });
  const engine = createEngine({ parts: [project] });
  let closed = false;
  /** @type {Set<()=>void>} */
  const cleanup = new Set();
  /** @type {Set<(state:typeof initial)=>void>} */
  const listeners = new Set();
  const live = () => {
    if (closed) throw new KitError('DISPOSED', 'app', 'Session closed.');
  };
  function snapshot() {
    const state = unpack(id, engine.slices.project.value);
    if (!accepted(state)) throw new KitTypeError('INVALID_FORMAT', 'state', 'Invalid history.');
    return state;
  }
  /** @param {string} command @param {{value?:string}} [args] @param {string} [gesture] */
  function run(command, args = {}, gesture) {
    live();
    const before = engine.slices.project.value;
    if (command === 'project:change' && args.value === before) return false;
    const result = engine.run(command, args, gesture ? {group:gesture} : {});
    if (!result.ok && command === 'project:change')
      throw new KitTypeError('INVALID_FORMAT', 'state', result.why);
    if (engine.slices.project.value === before) return false;
    const state = snapshot();
    try {
      storage?.setItem(key, pack(id, state));
    } catch (cause) {
      report(cause);
    }
    for (const fn of listeners) fn(structuredClone(state));
    return true;
  }
  return {
    manifest: deepFreeze(structuredClone(manifest)),
    get state() {
      live();
      return snapshot();
    },
    edit(next, gesture) {
      live();
      return run('project:change', { value: pack(id, validate(next)) }, gesture);
    },
    undo: () => run('undo'),
    redo: () => run('redo'),
    save() {
      live();
      return pack(id, snapshot());
    },
    load(text) {
      live();
      return run('project:change', { value: pack(id, validate(unpack(id, text))) });
    },
    subscribe(fn) {
      live();
      callback(fn);
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    async acquire(request, release) {
      live();
      callback(request);
      callback(release);
      let resource;
      try {
        resource = await request();
      } catch (cause) {
        throw new KitError('IO_ERROR', 'resource', 'Resource unavailable.', { cause });
      }
      if (closed) {
        release(resource);
        live();
      }
      cleanup.add(() => release(resource));
      return resource;
    },
    onClose(fn) {
      live();
      callback(fn);
      cleanup.add(fn);
      return () => cleanup.delete(fn);
    },
    dispose() {
      if (closed) return;
      closed = true;
      listeners.clear();
      const errors = [];
      for (const close of [...cleanup].reverse())
        try {
          close();
        } catch (e) {
          errors.push(e);
        }
      cleanup.clear();
      engine.close();
      if (errors.length) throw new AggregateError(errors, 'Some app resources could not close.');
    },
  };
};

export {mountShell} from './shell.mjs';
