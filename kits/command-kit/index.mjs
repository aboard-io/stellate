// Stellate 88 CommandKit — Layer 0 (MIT)
// Unified command-graph runtime (ftrain/command-graph), JSON-path Ops/DocumentStore (ui/lib/ops),
// and explicit adapter for legacy S88C registries.
export {
  FaultError,
  acts,
  agree,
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
  part,
  planted,
  ratchet,
  rehearse,
  replay,
  residue,
  sheet,
  smells,
  stroll,
  tour,
  verdict,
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

/** Supply empty state and commands for a named command-graph part. Keep host settings and effects. */
export function definePart(spec) {
  if (!spec || typeof spec.name !== 'string' || !spec.name.trim()) {
    throw new TypeError('definePart requires a non-empty string name');
  }
  return {
    ...spec,
    state: spec.state ?? {},
    commands: spec.commands ?? {},
  };
}
