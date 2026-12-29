// Stellate 88 CommandKit — Layer 0 (MIT)
// Unified command-graph runtime (ftrain/command-graph), JSON-path Ops/DocumentStore (ui/lib/ops),
// and explicit adapter for legacy S88C registries.
import { KitTypeError } from '../shared/errors.mjs';
import { assertNonEmptyString, assertObject } from '../shared/validate.mjs';

export {
  FaultError,
  acts,
  asItems,
  clashes,
  compare,
  createEngine,
  createHand,
  createHelp,
  explore,
  follow,
  fuzz,
  keyName,
  keyOf,
  pairs,
  planted,
  ratchet,
  rehearse,
  replay,
  sheet,
  smells,
  stroll,
  tour,
  vouch,
} from '../../ui/lib/command-graph/index.js';

export {
  Ops,
  createDocumentStore,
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
} from '../../ui/lib/ops/index.mjs';

export { createS88CommandAdapter } from './adapter.mjs';

/**
 * Supply empty state and commands for a named command-graph part. Keep host settings and effects.
 * Returns a fresh part specification copy without mutating the input.
 * @template {object} [S=Record<string, never>]
 * @param {import('../../ui/lib/command-graph/index.js').Part<S> & { readonly checks?: Readonly<Record<string, (state: S) => string | boolean | void>> }} spec
 * @returns {import('../../ui/lib/command-graph/index.js').Part<S> & { state: S; commands: NonNullable<import('../../ui/lib/command-graph/index.js').Part<S>['commands']>; readonly checks?: Readonly<Record<string, (state: S) => string | boolean | void>> }}
 */
export function definePart(spec) {
  assertObject(spec, 'spec', 'Part specification');
  assertNonEmptyString(spec.name, 'spec.name', 'Part name');
  if (spec.state !== undefined) assertObject(spec.state, 'spec.state', 'Part state');
  if (spec.commands !== undefined) assertObject(spec.commands, 'spec.commands', 'Part commands');
  /** @type {NonNullable<import('../../ui/lib/command-graph/index.js').Part<S>['commands']>} */
  const commands = spec.commands ?? {};
  if (spec.state !== undefined) {
    return { ...spec, state: spec.state, commands };
  }
  /** @param {unknown} value @returns {value is S} */
  const isPartState = value => typeof value === 'object' && value !== null && !Array.isArray(value);
  /** @type {unknown} */
  const blank = {};
  if (!isPartState(blank)) {
    throw new KitTypeError('INVALID_TYPE', 'spec.state', 'Part state must be an object.');
  }
  return { ...spec, state: blank, commands };
}
