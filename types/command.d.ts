// Atlas command and effect types extending command-graph (`ui/lib/command-graph/index.d.ts`).
import type * as graph from '../ui/lib/command-graph/index.js';
import type { Data, Thing } from './data.js';
import type { Setting } from './plugin.js';
import type { OpenPlace, Place } from './shell.js';
export type { Answered, Call, Done, Failed, History, Later, LogLine, Schema } from '../ui/lib/command-graph/index.js';

/** Frozen read-only context passed to Atlas plugin commands, overlays, and views. */
export interface Context<S extends object = object> {
  /** This plugin's own state slice. Isolated from other plugins. */
  readonly state: Readonly<S>;
  readonly place: Place;
  readonly chosen: string | null;
  readonly front: string | null;
  readonly open: readonly OpenPlace[];
  /** Epoch timestamp in milliseconds recorded in the log for deterministic replay. */
  readonly now: number;
  /** Read a plugin setting, or `undefined` if not declared. */
  setting(name: string): Setting['default'] | undefined;
  /** Return a loaded item by ID, or `null`. */
  thing(id: string): Thing | null;
  /** Iterate over all currently loaded items (intended for overlays and links). */
  things(): Iterable<Thing>;
  /** Read-only snapshot of the visible map state, or `null` when headless. Observations are recorded in the log. */
  readonly world: unknown;
}

/** Command definition with Atlas `Context`. `S` is plugin state; `A` is normalized input. */
export type Command<S extends object = object, A = unknown, E = A, I = graph.Schema> = graph.Command<S, A, Context<S>, E, I>;
/** Async effect definition receiving the Atlas `Data` reader in `q.data`. */
export type Effect<I = unknown, O = unknown> = graph.Effect<I, O, Data>;
/** Command with erased state/argument types (used to avoid `any` in JSDoc). */
export type AnyCommand = Command<object, unknown>;
/** Effect with erased input/output types. */
export type AnyEffect = Effect<unknown, unknown>;
