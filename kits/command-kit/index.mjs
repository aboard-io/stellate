// Stellate 88 CommandKit — Layer 0 (MIT)
// Unified command-graph runtime (ftrain/command-graph), JSON-path Ops/DocumentStore (ui/lib/ops),
// and explicit adapter for legacy S88C registries.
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

/** Helper to define a typed, immutable command-graph Part with sensible defaults. */
export function definePart(spec) {
  if (!spec || typeof spec.name !== 'string' || !spec.name.trim()) {
    throw new TypeError('definePart requires a non-empty string name');
  }
  return {
    name: spec.name,
    state: spec.state ?? {},
    commands: spec.commands ?? {},
    ...(spec.hints ? { hints: spec.hints } : {}),
    ...(spec.checks ? { checks: spec.checks } : {}),
  };
}
