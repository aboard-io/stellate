// Stellate 88 CommandKit — Layer 0 (MIT)
// Unified command-graph runtime (ftrain/command-graph), JSON-path Ops/DocumentStore (ui/lib/ops),
// and explicit adapter for legacy S88C registries.
import { assertNonEmptyString, assertRecord } from '../shared/validate.mjs';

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
  const rec = assertRecord(spec, 'spec', 'Part specification');
  assertNonEmptyString(rec['name'], 'spec.name', 'Part name');
  if (rec['state'] !== undefined) assertRecord(rec['state'], 'spec.state', 'Part state');
  if (rec['commands'] !== undefined) assertRecord(rec['commands'], 'spec.commands', 'Part commands');
  return {
    ...spec,
    state: /** @type {S} */ (spec.state ?? {}),
    commands: /** @type {NonNullable<import('../../ui/lib/command-graph/index.js').Part<S>['commands']>} */ (spec.commands ?? {}),
  };
}
