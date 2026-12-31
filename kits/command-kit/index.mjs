// Stellate 88 CommandKit — Layer 0 (MIT)
// Unified command-graph runtime (ftrain/command-graph), JSON-path Ops/DocumentStore (ui/lib/ops),
// and explicit adapter for legacy S88C registries.
import { assertNonEmptyString, assertObject } from '../shared/validate.mjs';

export {
  FaultError,
  acts,
  agree,
  asItems,
  clashes,
  compare,
  compileMap,
  createCommandMap,
  createEngine,
  createHand,
  createHelp,
  createPreview,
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
  selectCommands,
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

/**
 * Create a stateless part with an empty state object and commands map.
 * @template {string} [N=string]
 * @overload
 * @param {Omit<import('../../ui/lib/command-graph/index.js').Part<Record<string, never>, N>, 'state'> & { readonly state?: undefined; readonly checks?: import('./index.d.ts').PartChecks<Record<string, never>> }} spec
 * @returns {import('./index.d.ts').DefinedPart<Record<string, never>, N>}
 */
/**
 * Create a stateful part with verified initial state and commands map.
 * @template {object} S
 * @template {string} [N=string]
 * @overload
 * @param {import('../../ui/lib/command-graph/index.js').Part<S, N> & { readonly state: S; readonly checks?: import('./index.d.ts').PartChecks<S> }} spec
 * @returns {import('./index.d.ts').DefinedPart<S, N>}
 */
/**
 * Supply empty state and commands for a named command-graph part. Keep host settings and effects.
 * Returns a fresh part specification copy without mutating the input.
 * @template {object} [S=Record<string, never>]
 * @template {string} [N=string]
 * @param {(Omit<import('../../ui/lib/command-graph/index.js').Part<Record<string, never>, N>, 'state'> & { readonly state?: undefined; readonly checks?: import('./index.d.ts').PartChecks<Record<string, never>> }) | (import('../../ui/lib/command-graph/index.js').Part<S, N> & { readonly state: S; readonly checks?: import('./index.d.ts').PartChecks<S> })} spec
 * @returns {import('./index.d.ts').DefinedPart<S, N> | import('./index.d.ts').DefinedPart<Record<string, never>, N>}
 */
export function definePart(spec) {
  assertObject(spec, 'spec', 'Part specification');
  assertNonEmptyString(spec.name, 'spec.name', 'Part name');
  if (spec.commands !== undefined) assertObject(spec.commands, 'spec.commands', 'Part commands');
  /**
   * @param {(Omit<import('../../ui/lib/command-graph/index.js').Part<Record<string, never>, N>, 'state'> & { readonly state?: undefined; readonly checks?: import('./index.d.ts').PartChecks<Record<string, never>> }) | (import('../../ui/lib/command-graph/index.js').Part<S, N> & { readonly state: S; readonly checks?: import('./index.d.ts').PartChecks<S> })} s
   * @returns {s is import('../../ui/lib/command-graph/index.js').Part<S, N> & { readonly state: S; readonly checks?: import('./index.d.ts').PartChecks<S> }}
   */
  const hasState = s => s.state !== undefined;
  if (hasState(spec)) {
    assertObject(spec.state, 'spec.state', 'Part state');
    /** @type {NonNullable<import('../../ui/lib/command-graph/index.js').Part<S, N>['commands']>} */
    const commands = spec.commands ?? {};
    return { ...spec, state: spec.state, commands };
  }
  /** @type {Record<string, never>} */
  const empty = {};
  /** @type {NonNullable<import('../../ui/lib/command-graph/index.js').Part<Record<string, never>, N>['commands']>} */
  const commands = spec.commands ?? {};
  return { ...spec, state: empty, commands };
}
