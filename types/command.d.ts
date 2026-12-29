// What can be done. Decisions 6, 14 and 15 of docs/LIBRARY.md. What is not about an atlas is in ui/lib/command-graph/index.d.ts
import type * as graph from '../ui/lib/command-graph/index.js';
import type { Data, Thing } from './data.js';
import type { Setting } from './plugin.js';
import type { OpenPlace, Place } from './shell.js';
export type { Answered, Call, Done, Failed, History, Later, LogLine, Schema } from '../ui/lib/command-graph/index.js';

/** What a command, a mark or a view may look at. It is frozen, and nothing in it changes while it is read */
export interface Context<S extends object = object> {
  /** the plug-in's own state. No other plug-in sees it */
  readonly state: Readonly<S>;
  readonly place: Place;
  readonly chosen: string | null;
  readonly front: string | null;
  readonly open: readonly OpenPlace[];
  /** ms since 1970, when the command was run. It is in the log, so that a run plays again the same */
  readonly now: number;
  /** one of the plug-in's settings. undefined: it has none of this name */
  setting(name: string): Setting['default'] | undefined;
  /** a thing that is loaded */
  thing(id: string): Thing | null;
  /** all that are loaded. For marks and lines: a command that goes by it depends on what was looked at before */
  things(): Iterable<Thing>;
  /** The map as it is seen now, or null when none is. Look, and ask nothing else of it: it may change with any version. What a command
   * comes to that looked is in the log */
  readonly world: unknown;
}

/** Something that can be done, which may look at all of the above. S: the state of its plug-in. A: what it takes */
export type Command<S extends object = object, A = unknown, E = A, I = graph.Schema> = graph.Command<S, A, Context<S>, E, I>;
/** Something that waits. It has the atlas's data */
export type Effect<I = unknown, O = unknown> = graph.Effect<I, O, Data>;
/** (in a JSDoc comment a type parameter that is left out, and would be `unknown`, is `any`: so what knows nothing of A, I and O has a name here) */
export type AnyCommand = Command<object, unknown>;
export type AnyEffect = Effect<unknown, unknown>;
