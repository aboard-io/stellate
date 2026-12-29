// Stellate 88 — Ops & Document Store Library Entry (MIT)
import '../../os/doc/ops.js';
export { createDocumentStore } from './store.mjs';

// The page script installs a global. Verify it before publishing any bindings.
/**
 * @param {unknown} api
 * @returns {api is import('./index.js').OpsNamespace}
 */
function hasOperations(api) {
  if (!api || typeof api !== 'object') return false;
  return [
    'apply', 'applyAll', 'invert', 'invertAll', 'diff', 'equal', 'clone',
    'get', 'set', 'splice', 'insert', 'remove', 'move', 'describe',
  ].every(name => typeof Reflect.get(api, name) === 'function');
}

/** @type {unknown} */
const installed = globalThis.S88Ops;
if (!hasOperations(installed)) throw new TypeError('Incomplete S88Ops installation');
const Ops = installed;

export const {
  apply,
  applyAll,
  invert,
  invertAll,
  diff,
  equal,
  clone,
  get,
  set,
  splice,
  insert,
  remove,
  move,
  describe,
} = Ops;

export { Ops };
