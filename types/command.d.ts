// What can be done. Decisions 6, 14 and 15 of docs/LIBRARY.md.
import type { Asked, Data, Json, Thing } from './data.js';
import type { OpenPlace, Place } from './shell.js';

/** JSON Schema, as much of it as the library reads. One thing is stricter: a name that `properties` does not have is
 * refused, unless `additionalProperties` is true, so that a slip is found. What is left out gets its `default` */
export interface Schema {
  type?: 'object' | 'array' | 'string' | 'number' | 'integer' | 'boolean' | 'null';
  description?: string;
  enum?: readonly Json[];
  default?: Json;
  properties?: Record<string, Schema>;
  required?: readonly string[];
  additionalProperties?: boolean;
  items?: Schema;
  minItems?: number;
  maxItems?: number;
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
}

/** A command and what it is given. In its own plug-in `done` is enough; from outside it is `acme/review:done` */
export type Call = readonly [command: string, args?: Json];

/** What a command, a mark or a view may look at. It is frozen, and nothing in it changes while it is read */
export interface Context<S = any> {
  /** the plug-in's own state. No other plug-in sees it */
  readonly state: Readonly<S>;
  readonly place: Place;
  readonly chosen: string | null;
  readonly front: string | null;
  readonly open: readonly OpenPlace[];
  /** ms since 1970, when the command was run. It is in the log, so that a run plays again the same */
  readonly now: number;
  /** one of the plug-in's settings */
  setting(name: string): any;
  /** a thing that is loaded */
  thing(id: string): Thing | null;
}

/** Something that can be done. `can` and `does` answer at once, change nothing, and ask no clock and no network */
export interface Command<S = any, A = any> {
  /** what it does, as a tip and an agent say it */
  doc: string;
  /** its name on a button and in a list, one or two words: `Export`. Without it, `doc` is shown */
  label?: string;
  /** For what is on or off: whether it is on. Its button is then pressed, and its row has a mark. It answers like `can` */
  pressed?(ctx: Context<S>): boolean;
  /** what it takes. Without it, nothing */
  input?: Schema;
  /** the keys it asks for: `R`, `Mod+Z`. A person's own come first */
  keys?: string | readonly string[];
  /** where a thumb finds it. `inner`: only another command or an effect runs it, and it is in no list */
  touch?: 'bar' | 'more' | 'tap' | 'view' | 'inner';
  /** the command whose place it takes, by its whole name: `choose`, `acme/review:done`. Whoever runs that one runs this */
  replaces?: string;
  /** true, or why not, in words. Without it, always */
  can?(ctx: Context<S>, args: A): true | string;
  does(ctx: Context<S>, args: A): Done<S>;
}

/** What a command gives back. The library checks it, and does all of it or nothing */
export interface Done<S = any> {
  /** the parts of the plug-in's own state that change */
  set?: Partial<S>;
  /** other commands, in the same step. If one cannot be done, none of it is */
  run?: readonly Call[];
  /** what a person is told */
  say?: string;
  /** what waits: effects to begin once it is done */
  later?: readonly Later[];
  /** how to take it back. A command that changes data must say. Without it, it is not in the history */
  back?: readonly Call[];
}

/** An effect to begin */
export interface Later {
  /** its name in the plug-in */
  effect: string;
  input?: Json;
  /** a newer one with the same key cancels this one, and a late answer is dropped */
  key?: string;
  /** the command that takes the answer, as `{ input, answer }` */
  done?: string;
  /** the command that is told of a failure, as `{ input, why }` */
  failed?: string;
}
/** What a command named in `done` is given, and one named in `failed` */
export interface Answered<I = any, O = any> { input: I; answer: O }
export interface Failed<I = any> { input: I; why: string }

/** Something that waits: a request, a file. It cannot change anything: its answer goes to a command */
export interface Effect<I = any, O = any> {
  doc: string;
  input?: Schema;
  does(input: I, q: Asked & { data: Data }): Promise<O>;
}

/** The history of what was changed. A program that has its own lends it, and the library then keeps none */
export interface History {
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  undo(): void;
  redo(): void;
}
/** A diagnostic log entry. Refused commands are omitted.
 * inner: the library ran it itself. id: which of the effects that were begun, counted from 1. Its line stands where the
 * answer came, and not where it was begun; one that was cancelled has none */
export type LogLine =
  | { at: number; command: string; args?: Json; group?: string; inner?: true }
  | { at: number; effect: string; id: number; input?: Json; key?: string; answer?: Json; why?: string };
