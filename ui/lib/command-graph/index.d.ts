// command-graph: commands as data, for any program. README.md says how.
export type Json = null | boolean | number | string | readonly Json[] | JsonObject;
/** Read-only JSON properties indexed by name. Missing keys return undefined. */
export type JsonObject = { readonly [key: string]: Json | undefined };

/** JSON Schema, as much of it as is read here. One thing is stricter: a name that `properties` does not have is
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

/** What a schema lets through, as a type. Without Filled it is what may be given: a name with a `default` may then be left out */
export type Given<S, Filled extends boolean = true> =
  S extends { readonly enum: readonly (infer V)[] } ? V
  : S extends { readonly type: 'string' } ? string
  : S extends { readonly type: 'number' | 'integer' } ? number
  : S extends { readonly type: 'boolean' } ? boolean
  : S extends { readonly type: 'null' } ? null
  : S extends { readonly type: 'array' } ? readonly (S extends { readonly items: infer I } ? Given<I, Filled> : Json)[]
  : S extends { readonly properties: infer P } ? Flat<{ readonly [K in Sure<S, P, Filled>]: Given<P[K], Filled> } & { readonly [K in Exclude<keyof P, Sure<S, P, Filled>>]?: Given<P[K], Filled> }>
  : S extends { readonly type: 'object' } ? JsonObject : Json;
/** Keys guaranteed by the schema, including defaulted properties when filling defaults. */
type Sure<S, P, Filled> = { [K in keyof P]: K extends (S extends { readonly required: readonly (infer R)[] } ? R : never) ? K : Filled extends true ? P[K] extends { readonly default: Json } ? K : never : never }[keyof P];
/** Expand a mapped object into its individual properties for display. */
type Flat<T> = { [K in keyof T]: T[K] };

/** A command and what it is given. In its own part `add` is enough; from outside it is `cart:add` */
export type Call = readonly [command: string, args?: Json];

/** What a command may look at. It is frozen, and nothing in it changes while it is read. A program can add to it (`sees`) */
export interface Context<S = unknown, W = unknown> {
  /** the part's own state. No other part sees it */
  readonly state: Readonly<S>;
  /** ms since 1970, when the command was run. It is in the log, so that a run plays again the same */
  readonly now: number;
  /** one of the part's settings */
  setting(name: string): unknown;
  /** What is outside, as `world` gives it. What a command comes to that looked is in the log */
  readonly world: W;
}

/** Something that can be done. `can` and `does` answer at once, change nothing, and ask no clock and no network */
/** S: the state of its part. A: what it takes. C: what it looks at. E: what is given, before the defaults are filled in */
export interface Command<S = unknown, A = unknown, C = Context<S>, E = A, I = Schema> {
  /** what it does, as a tip and an agent say it */
  doc: string;
  /** its name on a button and in a list, one or two words: `Export`. Without it, `doc` is shown */
  label?: string;
  /** For what is on or off: whether it is on. Its button is then pressed, and its row has a mark. It answers like `can` */
  pressed?(ctx: C): boolean;
  /** what it takes. Without it, nothing */
  input?: I;
  /** the keys it asks for: `R`, `Mod+Z`. A person's own come first */
  keys?: string | readonly string[];
  /** where a thumb finds it. `inner`: only another command or an effect runs it, and it is in no list */
  touch?: 'bar' | 'more' | 'tap' | 'view' | 'inner';
  /** the command whose place it takes, by its whole name: `cart:add`. Whoever runs that one runs this */
  replaces?: string;
  /** true, or why not, in words. Without it, always */
  can?(ctx: C, args: A): true | string;
  does(ctx: C, args: A): Done<S>;
  // ---- help (`createHelp`). All of it may be left out
  /** what else people call it, for `find` */
  words?: readonly string[];
  /** inputs that show it, each with what it is for. They are checked against `input` */
  examples?: readonly Example<E>[];
  /** what to do first, when `can` says no, so that it can be done */
  needs?(ctx: C, args: A): readonly Call[];
  /** what goes well after it, best first */
  next?(ctx: C, args: A): readonly Hint[];
  /** the commands that this one does a row of at once: whoever repeats one of them hears of this */
  spares?: readonly string[];
  /** it only goes about, and makes nothing: a view, a selection */
  goes?: boolean;
}
export interface Example<A = unknown> { say: string; args: A }
/** Something to do now. ask: inputs that a person must still give, so that it cannot be done at a press */
export interface Hint { command: string; args?: Json; why: string; ask?: readonly string[]; label?: string }
/** What was asked for from outside, whether it was done or not. changed: whether it left another state. back: it was an undo */
export interface Asked { command: string; args?: Json; ok: boolean; why?: string; said?: string; changed: boolean; back?: boolean }

/** What a command gives back. It is checked, and does all of it or nothing */
export interface Done<S = unknown> {
  /** the parts of the part's own state that change */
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
  /** its name in the part */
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
export interface Answered<I = Json, O = Json> { input: I; answer: O }

export interface Failed<I = Json> { input: I; why: string }

/** Something that waits: a request, a file. It cannot change anything: its answer goes to a command */
export interface Effect<I = unknown, O = unknown, D = unknown> {
  doc: string;
  input?: Schema;
  does(input: I, q: { signal: AbortSignal; data: D }): Promise<O>;
}

/** The history of what was changed. A program that has its own lends it, and then none is kept here */
export interface History {
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  undo(): void;
  redo(): void;
}

/** A diagnostic log entry. Refused commands are omitted.
 * inner: it was not run from outside. id: which of the effects that were begun, counted from 1. Its line stands where the
 * answer came, and not where it was begun; one that was cancelled has none. did: what it came to, where it went by the world outside */
export type LogLine =
  | { at: number; command: string; args?: Json; group?: string; inner?: true; did?: Json }
  | { at: number; effect: string; id: number; input?: Json; key?: string; answer?: Json; why?: string; did?: Json };

/** Every fault says what, where, and how to put it right */
export interface Fault {
  /** a short name that never changes, such as `key.twice`, `command.throws` */
  code: string;
  /** the place in what was written: `cart commands.add` */
  at: string;
  found: string;
  wanted: string;
  /** what to write in its place */
  repair: string;
  /** what was thrown, when something was */
  cause?: unknown;
  /** what it happened to, by the program's own id */
  thing?: string;
}

/** What is thrown when an engine cannot be made of what it was given. It has all of the faults */
export class FaultError extends Error {
  constructor(faults: readonly Fault[]);
  readonly faults: readonly Fault[];
}

/** Some commands with the state that they change, and that nothing else does. From outside its command `add` is `cart:add` */
export interface Part<S = unknown, N extends string = string> {
  name: N;
  /** what it is at first: plain JSON */
  state?: S;
  commands?: Record<string, Command<S>>;
  effects?: Record<string, Effect>;
  /** its settings, for `ctx.setting(name)` */
  settings?: Record<string, Setting>;
  /** Its keys are for when what it shows has the focus, and are in nobody's way */
  local?: boolean;
  /** Its state is where one is, not what one has made, so undo leaves it: a camera, a selection */
  passing?: boolean;
  /** what it would do next as things stand, whatever was done last */
  hints?(ctx: Context<S>): readonly Hint[];
}
/** A part as it is written. The state of its commands and what each one takes come from `state` and `input`: nothing is declared twice, and a
 * slip is told before anything runs. It gives back what it was given */
export function part<S, const N extends string, const I extends Record<string, unknown>>(p: Omit<Part<S, N>, 'commands'> & {
  commands?: { [K in keyof I]: Command<S, Taken<I[K]>, Context<S>, Taken<I[K], false>, I[K]> & { input?: Schema } };
}): Part<S, N>;
/** Infer command inputs from a specific schema, with defaults filled unless disabled. */
type Taken<S, Filled extends boolean = true> = Schema extends S ? {} : Given<S, Filled>;

/** What a person can set: true or false, a number, text, or one of some */
export type Setting = { doc: string; address?: boolean } & (
  | { type: 'boolean'; default: boolean }
  | { type: 'number'; default: number; least?: number; most?: number }
  | { type: 'text'; default: string }
  | { type: 'choice'; default: string; choices: readonly string[] });

/** The state of each part by its name. Of parts that are known when it is written, each has its own type */
export type Slices<P extends readonly Part[] = readonly Part[]> = { readonly [Q in P[number] as Q['name']]: Q extends Part<infer S> ? Readonly<S> : never };
export type Ran = { ok: true; said?: string } | { ok: false; why: string };
export interface EngineOptions<P extends readonly Part[] = readonly Part[]> {
  parts: P;
  now?(): number;
  /** given to effects */
  data?: unknown;
  /** What is outside, for commands to look at as `ctx.world`. What a command came to that looked is kept in the log, so a replay needs no world */
  world?(state: Slices<P>): unknown;
  /** Once per changed command, after its nested calls. Return full names. Undo uses their back calls. In a proof it is asked again
   * about what it did itself: a further change that it wants then is a fault */
  derive?(before: Slices<P>, after: Slices<P>): readonly Call[];
  /** each command is also done twice, and taken back, and what differs is a fault */
  check?: boolean;
  fault?(f: Fault): void;
  /** the most lines of the log. 2,000 when nothing is said */
  log?: number;
}
// (in a JSDoc comment a type parameter that is left out, and would be `unknown`, is `any`: so what knows nothing of S, A and C has a name here)
/** A registered command whose argument and result types are unknown to the caller. */
export type AnyCommand = Command<unknown, unknown, Context<unknown, unknown>, unknown, Schema>;
/** An effect whose input and output types are resolved by the command. */
export type AnyEffect = Effect<unknown, unknown, unknown>;
/** A named part whose state type is unknown to the caller. */
export type AnyPart = Part<unknown, string>;
/** Execution context shared by commands with different state and input types. */
export type AnyContext = Context<unknown, unknown>;
/** An example supplied by a command with an unknown argument type. */
export type AnyExample = Example<unknown>;
/** Completion record for a command with an unknown result type. */
export type AnyDone = Done<unknown>;
export interface Entry { id: string; owner: string; name: string; command: Command; keys: readonly string[] }
export interface Engine<P extends readonly Part[] = readonly Part[]> {
  /** All of it is done, or nothing. `undo` and `redo` are commands too. group: what is undone in one step, such as a drag */
  run(command: string, args?: Json, o?: { group?: string }): Ran;
  /** true, or why not. Nothing is changed */
  can(command: string, args?: Json): true | string;
  /** What is told of the world outside: it runs also what `touch: 'inner'` keeps from people. `outside` in a proof says what may be told */
  inner(command: string, args?: Json): Ran;
  /** whether it is on, by its own `pressed`. null, when it is not a thing that is on or off */
  pressed(command: string): boolean | null;
  readonly slices: Slices<P>;
  /** every command by its whole name, and what each key runs. For `clashes`, menus, and tools of an agent */
  readonly registry: { readonly commands: ReadonlyMap<string, Entry>; readonly keys: ReadonlyMap<string, string> };
  readonly log: readonly LogLine[];
  /** what was found wrong with the parts themselves, the last 500 */
  readonly faults: readonly Fault[];
  readonly history: { readonly canUndo: boolean; readonly canRedo: boolean; undo(): void; redo(): void };
  /** after each change. Gives how to stop it */
  on(f: (e: Change<P>) => void): () => void;
  /** All that is asked for from outside, refused or done. Gives how to stop it */
  heard(f: (q: Asked) => void): () => void;
  readonly parts: readonly Part[];
  /** what a part is told now */
  context(part: string): Context;
  /** where a command leads, on the side. null: it cannot be done */
  aside(command: string, args?: Json): HelpSource | null;
  close(): void;
}
/** What came of a command, or of the answer to an effect */
export interface Change<P extends readonly Part[] = readonly Part[]> { command?: string; effect?: string; args?: Json; said: string; was: Slices<P>; now: Slices<P> }
export function createEngine<const P extends readonly Part[]>(o: EngineOptions<P>): Engine<P>;
/** The log again, from the start, with nobody asked. It throws at a line that cannot be done */
export function replay<const P extends readonly Part[]>(o: EngineOptions<P>, log: readonly LogLine[]): Engine<P>;

export interface WalkOptions<P extends readonly Part[] = readonly Part[]> {
  /** the rest of what the engine needs, such as `world` */
  engine?: Partial<Omit<EngineOptions<P>, 'parts' | 'check' | 'fault'>>;
  /** What to try for an input, by its name: texts, and numbers. Without it, a text is 'a' and 'b', and a number of a long range its
   * least and its most, and `whole` is then false */
  words?: Record<string, readonly (string | number)[]>;
  /** the same for a name that `words` does not have */
  word?(name: string): readonly (string | number)[] | undefined;
  /** what a server may answer, by the whole name of the effect. null, when nothing is said. That it fails is always tried */
  answers?: Record<string, readonly Json[]>;
  /** what may be told of the world in this state, as inner commands. They must not be refused */
  outside?(state: Slices<P>): readonly Call[];
  /** the commands to try, by their whole names. All of them, when nothing is said */
  only?(command: string): boolean;
  /** what must be so in every state: true, or what is wrong, in words. waits: the effects that have not answered yet */
  always?(state: Slices<P>, waits: readonly Waits[]): boolean | string | void;
  /** the part of the state that tells two apart. What is left out here must make no difference to the commands that are tried */
  see?(state: Slices<P>): unknown;
  /** at most so many states. 5,000 when nothing is said */
  most?: number;
}
/** An effect that has not answered yet, by its whole name, and the commands that it is to be told to */
export interface Waits { readonly owner: string; readonly effect: string; readonly input: Json; readonly key?: string | undefined; readonly done?: string | undefined; readonly failed?: string | undefined }
/** A command with its input, the answer to an effect, or what was told of the world */
export interface Step { command?: string; args?: Json; effect?: string; wait?: number; answer?: Json; why?: string; outside?: string }
/** What is wrong, and the way there */
export interface Broken { why: string; way: readonly Step[] }
export interface Graph<P extends readonly Part[] = readonly Part[]> {
  states: readonly { id: number; state: Slices<P>; waits: number; by: Step | null }[];
  steps: readonly (Step & { from: number; to: number })[];
  /** how many were refused, each with a reason */
  refused: number;
  /** Every state was reached, by every input or by those that `words` names. Without it, nothing is proven of the others */
  whole: boolean;
  /** Inputs of which only some were tried, such as `cart:add n`: name in `words` those that matter, or give the schema a shorter range */
  some: readonly string[];
  /** by the shortest way */
  broken: Broken | null;
  /** commands that could not be done in any state */
  never: readonly string[];
  /** states that nothing leads out of */
  stuck: readonly number[];
}
/** Every state that the commands can bring about, once. A choice, and an integer in a range of up to 24, is
 * tried in full. Each command is also done twice, and taken back, and must give the same */
export function explore<const P extends readonly Part[]>(parts: P, o?: WalkOptions<P>): Graph<P>;
export interface Fuzzed { tried: number; refused: number; broken: Broken | null }
/** Far, by chance, where there are too many states to try all. The same seed goes the same way. Of the way to what is broken, only
 * the steps that are needed are left */
export function fuzz<const P extends readonly Part[]>(parts: P, o?: WalkOptions<P> & { seed?: number; steps?: number }): Fuzzed;
/** The graph as items for a map: each state says in `data.to` where it leads (`zoom-atlas/flow` draws that) */
export function asItems(graph: Graph): { id: string; kind: string; name: string; note: string; data: { state: Slices; to: string[] } }[];

/** Something to do in a walk over the real thing */
export interface Act<R = unknown, A = unknown> {
  name: string;
  /** how often, beside the others. 1 when nothing is said */
  often?: number;
  /** what it takes this time, as JSON, by chance: `rnd` gives numbers from 0 to 1 */
  make?(rnd: () => number, real: R): A | Promise<A>;
  /** true, or it is passed over */
  can?(real: R, args: A): boolean | Promise<boolean>;
  do(real: R, args: A): unknown;
}
export interface StrollOptions<R = unknown> {
  /** the real thing, new each time */
  start(): R | Promise<R>;
  acts: readonly Act<R>[];
  /** What must be so after each step: '' or nothing, or what is wrong. `note` is one object for all of a walk, for what a rule must remember */
  rules: Record<string, (real: R, step: { act: string; args: unknown }, note: Record<string, unknown>) => string | void | null | Promise<string | void | null>>;
  /** until it has come to rest after a step */
  settle?(real: R): unknown;
  /** what is known to be wrong and is left for now: the walk goes on */
  known?(broken: { rule: string; why: string }): boolean;
  seed?: number;
  /** 100 when nothing is said */
  steps?: number;
  /** how often to begin again, at most, to find the shortest way to what is broken. 60 when nothing is said */
  shrink?: number;
}
export interface Strolled {
  tried: number; refused: number;
  /** how often each act was done, and those that never were */
  ran: Record<string, number>; never: string[];
  /** again: the same steps from the start broke it again, and `way` has only those that are needed */
  broken: { rule: string; why: string; way: { act: string; args: unknown }[]; again: boolean } | null;
}
/** A walk by chance over a page or a program that takes its time. The same seed takes the same steps */
export function stroll<R>(o: StrollOptions<R>): Promise<Strolled>;
/** The commands of an engine, as acts for `stroll` */
export function acts(engine: Pick<Engine, 'registry' | 'can' | 'run'>, o?: { words?(name: string): readonly string[]; only?(command: string): boolean }): Act[];

/** Keys that mean two things at once. meets: whether one press can reach both. known: pairs that are meant so, `a ~ b` with the
 * names in order, each with why. stale: known pairs that do not meet any more */
export function clashes<C extends { id: string; keys?: string | readonly string[] }>(commands: Iterable<C, unknown, unknown>,
  o?: { meets?(a: C, b: C): boolean; known?: Record<string, string> }): { twice: { key: string; pair: string }[]; stale: string[] };
/** A key pressed, as it is written in `keys`: `Mod+Shift+Z`, `ArrowLeft`, `R`. Mod is Ctrl, and Command on a Mac */
export function keyOf(e: Pick<KeyboardEvent, 'key'> & Partial<Pick<KeyboardEvent, 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey' | 'getModifierState'>>): string;
/** The same for a person: `Command Shift Z` */
export function keyName(key: string, mac?: boolean): string;

/** What help reads. An engine is one; a program with a registry of its own can give the same */
export interface HelpSource {
  readonly registry: { readonly commands: ReadonlyMap<string, Omit<Entry, 'keys'> & { keys?: readonly string[] }> };
  can(command: string, args?: Json): true | string;
  context(part: string): Context;
  heard?(f: (q: Asked) => void): () => void;
  readonly parts?: readonly Pick<Part, 'name' | 'hints'>[];
  /** all of the state: two that are alike are the same place on the way */
  readonly slices?: unknown;
  aside?(command: string, args?: Json): HelpSource | null;
}
export interface Found { id: string; label: string; doc: string; example?: Example }
export interface About {
  id: string; label: string; doc: string; keys: readonly string[];
  takes: { name: string; needed: boolean; says: string; takes: string; otherwise?: Json }[];
  examples: readonly Example[];
  can: boolean;
  /** when it cannot be done now: why, and what to do first (null: no way was found) */
  why?: string; way?: Call[] | null;
}
export interface Friction {
  /** all that was asked; of these what made something, only went somewhere, was refused, did nothing, was taken back */
  asked: number; made: number; went: number; refused: number; nothing: number; back: number;
  /** how many texts and numbers had to be given */
  given: number;
  /** each refusal with how often */
  why: Record<string, number>;
  /** the same command in a row, and what does it at once */
  again: { command: string; times: number; instead: string[] }[];
}
export interface Help {
  /** commands by what a person calls it, best first. Slips of the pen are forgiven */
  find(text: string, o?: { most?: number }): Found[];
  about(command: string, args?: Json): About | null;
  /** what to do first so that this can be done: [] when it can be now */
  way(command: string, args?: Json): Call[] | null;
  /** what to do now, each with why. Only what can be done */
  next(o?: { most?: number; /** only to know what it would say: it does not count as read */ peek?: boolean }): Hint[];
  /** where the work went, of a session, or of any other list of what was asked */
  friction(asked?: readonly Asked[]): Friction;
  readonly asked: readonly Asked[];
  hush(hint: Hint): void;
  clear(): void;
  close(): void;
}
export function createHelp(source: HelpSource, o?: { /** what to offer when nothing was done yet */ start?(ctx: Context): readonly Hint[] }): Help;
// ---- the hand (`createHand`): what a pointer does, as commands
export interface HandKeys { shift?: boolean; alt?: boolean; /** Cmd on a Mac, Ctrl elsewhere */ own?: boolean; touch?: boolean }
/** a thing that can be pointed at. All in the pixels of its own window; a place is plain JSON in its own terms, such as `{ bar, pitch }` */
export interface HandSurface<P = Json> {
  /** where its window is on the page */
  box(): { x: number; y: number; w: number; h: number };
  /** where a place is. It may be outside the window; null when there is none. Left out, it is one place, such as a button */
  point?(place: P): { x: number; y: number } | null;
  place?(p: { x: number; y: number }): P;
  down?(e: HandEvent): void; move?(e: HandEvent): void; up?(e: HandEvent): void; over?(e: HandEvent): void; twice?(e: HandEvent): void; menu?(e: HandEvent): void;
  scroll?(x: number, y: number): void;
  pinch?(by: number, p: { x: number; y: number }): void;
}
/** what a surface is told, as a PointerEvent says it. x, y: in the window of the thing */
export interface HandEvent {
  readonly x: number; readonly y: number; readonly clientX: number; readonly clientY: number;
  readonly pointerId: number; readonly pointerType: 'mouse' | 'touch'; readonly isPrimary: boolean; readonly button: number;
  readonly shiftKey: boolean; readonly altKey: boolean; readonly metaKey: boolean; readonly ctrlKey: boolean;
  preventDefault(): void; stopPropagation(): void;
}
/** at, to: places. via: those that a drag, or the pointer, goes by. by: how far a scroll goes, in pixels, or how much larger a pinch makes it */
export interface Motion { hand: 'over' | 'press' | 'twice' | 'drag' | 'rest' | 'scroll' | 'pinch'; on: string; at?: Json; to?: Json; via?: readonly Json[]; by?: number | { x?: number; y?: number }; keys?: HandKeys }
/** a motion that was made. did: the commands that came of it. travel: how far the pointer went, in pixels */
export interface HandLine extends Motion { ok: boolean; travel: number; did: string[]; why?: string }
export interface HandFriction {
  /** motions that changed something, that only went about, of which nothing came, and that could not be done */
  motions: number; made: number; about: number; idle: number; refused: number;
  /** how often the hand left one thing for another */
  between: number; scrolls: number; travel: number;
  /** what the going about was, the most first */
  goings: [string, number][];
}
export interface Hand {
  put<P extends Json>(name: string, s: HandSurface<P>): () => void;
  readonly things: string[];
  over(on: string, at?: Json, keys?: HandKeys): HandLine;
  press(on: string, at?: Json, keys?: HandKeys): HandLine;
  twice(on: string, at?: Json, keys?: HandKeys): HandLine;
  /** a finger that rests, or the right button: for a menu */
  rest(on: string, at?: Json, keys?: HandKeys): HandLine;
  drag(on: string, from: Json, to: Json, keys?: HandKeys, via?: readonly Json[]): HandLine;
  scroll(on: string, by: { x?: number; y?: number }): HandLine;
  pinch(on: string, by: number, at?: Json): HandLine;
  /** scrolls until a place is in sight. null: it is already */
  reach(on: string, place?: Json, edge?: number): HandLine | null;
  /** what a real pointer did, in the same words. f is what the page does of it */
  saw<T>(m: Motion & { travel?: number }, f: () => T): T;
  /** the same for a motion that lasts, as a drag does: what is asked for until it ends came of it. Null: the hand is busy */
  begin(m: Motion): { end(more?: Partial<Motion> & { travel?: number }): HandLine | null; drop(): void } | null;
  /** what f asks for is not the hand's, nor what comes late of it: a key, a script, an agent */
  apart<T>(f: () => T): T;
  readonly log: HandLine[];
  clear(): void;
  play(log: readonly Motion[]): HandLine[];
  friction(log?: readonly HandLine[]): HandFriction;
  close(): void;
}
export function createHand(o?: { heard?(f: (q: Asked) => void): unknown; /** does a command only go about? */ goes?(command: string): boolean; /** the most lines kept */ log?: number }): Hand;
/** Is the help right? In every state that the commands bring about: each hint says why and can be done somewhere where it is given, what a command needs does make it
 * possible, and each example can be done in some state */
export function vouch<const P extends readonly Part[]>(parts: P, o?: WalkOptions<P>): { whole: boolean; wrong: string[] };

/** A control as a few states: `{ rest: { down: 'held' }, held: { up: 'rest' } }` says that `down` takes it from rest to held */
export interface Machine { start: string; states: Record<string, Record<string, string>> }
export interface TourStep { from: string; by: string; to: string }
/** ways: each from the start, together over every step. never: the states that nothing leads to */
export interface Tour { ways: TourStep[][]; never: string[] }
/** The fewest gestures that go over every step between the states of a control */
export function tour(machine: Machine): Tour;
/** Conditions so chosen that every two of them meet: far fewer than all of them with all */
export function pairs<const T extends Record<string, readonly unknown[]>>(of: T, can?: (c: { [K in keyof T]: T[K][number] }) => boolean): { [K in keyof T]: T[K][number] }[];
export interface Walk<R = unknown> {
  machine: Machine;
  /** the thing itself, new for each way */ start(): R | Promise<R>;
  /** what each step is */ does: Record<string, (real: R, step: TourStep) => unknown>;
  /** what is wrong after it, or nothing */ look(real: R, step: TourStep): string | null | undefined | Promise<string | null | undefined>;
}
export interface Walked { ways: number; steps: number; never: string[]; broken: { way: string[]; state: string; why: string }[] }
/** Walk a real control over its tour */
export function follow<R>(o: Walk<R>): Promise<Walked>;

// ---- a rehearsal: the same work on a fresh stage for each player
type Registry = HelpSource['registry'];
export type CommandList = Registry | { readonly registry: Registry };
/** The public commands, their arguments (? means optional) and examples, as text */
export function sheet(graph: CommandList): string;

/** An engine as graph, or a program with a registry and heard of its own */
export type Stage = ({ graph: Pick<Engine, 'heard'> & { registry: Registry } } |
  { registry: Registry; heard: Engine['heard'] }) & {
  hand?: Hand;
  help?: Pick<Help, 'next'>;
  /** calls f each time that what was begun is over: something has loaded, a motion has ended. The hints are read again then. It gives back how to stop */
  settled?(f: () => void): () => void;
  world(): unknown;
  close?(): void | Promise<void>;
};
export interface Task<W = unknown> {
  name: string;
  ask: string;
  /** true, or what is missing */
  done(world: W): true | string;
  /** kept out of comparisons of effort */
  held?: boolean;
}
export interface Wish { step: number; wish: string }
type Wishes = { wishes: readonly Wish[] };
export interface Player<S extends Stage = Stage> {
  name: string;
  play(task: Pick<Task, 'name' | 'ask'>, stage: S): void | Wishes | Promise<void | Wishes>;
}
export interface RehearsalOptions<S extends Stage> {
  stage(): S | Promise<S>;
  tasks: readonly Task<ReturnType<S['world']>>[];
  players: readonly Player<S>[];
}
interface Pair { task: string; player: string }
export interface Take extends Pair {
  held: boolean;
  done: boolean;
  missing?: string;
  /** Requests in order with what help offered after each. Step numbers start at 1 */
  steps: (Asked & { next?: Hint[] })[];
  /** The motions, including those that ran no command */
  log?: HandLine[];
  friction?: HandFriction;
  refused: { command: string; why: string; answered: boolean }[];
  /** Step numbers where help offered nothing */
  silent: number[];
  /** Step numbers that help had not offered just before. The first step has nothing before it */
  unsaid: number[];
  wishes?: readonly Wish[];
  error?: string;
}
export interface TakeRow extends Pair {
  held: boolean; done: boolean;
  steps: number; refused: number; silent?: number; unsaid?: number;
  motions?: number; travel?: number; scrolls?: number; between?: number; about?: number; idle?: number;
  /** Refused motions */
  missed?: number;
}
export type Measure = Exclude<keyof TakeRow, keyof Pair | 'held' | 'done'>;
export interface Rehearsal { takes: Take[]; table: TakeRow[] }
/** Each task once with each player, in order */
export function rehearse<S extends Stage>(o: RehearsalOptions<S>): Promise<Rehearsal>;
/** A task and player whose measured effort changed between runs. */
interface Moved extends Pair { measure: Measure; before: number; after: number }
export interface Comparison {
  shorter: Moved[]; longer: Moved[];
  lost: Pair[]; gained: Pair[];
  /** A previously successful task and player no longer succeed, whatever the effort saved */
  worse: boolean;
}
export function compare(before: Pick<Rehearsal, 'table'>, after: Pick<Rehearsal, 'table'>): Comparison;

/** Lines containing the words undefined, NaN or null, or the text [object Object]. */
export function smells(text: string): string[];
/** A count may fall or stay the same. Keep the lower count for next time. */
export function ratchet(name: string, now: number, kept: number): { ok: boolean; say: string; kept: number };
/** Paths at which two documents differ. Ask it after a command and its opposite: an empty list means nothing stayed behind. */
export function residue(before: Json | undefined, after: Json | undefined): string[];
/** Replace one literal string. Throws if it occurs other than once or the replacement changes nothing. */
export function planted(source: string, from: string, to: string): string;

/** A predicate on items with an optional command for testing each item. */
export interface Relation<T> {
  says(thing: T): boolean;
  /** No call for this thing leaves the pair in unasked. */
  ask?(thing: T): Call | null | undefined;
}
/** The truth value asserted for a named relation on one item. */
export interface Claim<T> { thing: T; relation: string; says: boolean }
/** Try each claim once. can is true for an unexpected yes, the reason for an unexpected no. */
export function agree<T>(things: readonly T[], relations: Record<string, Relation<T>>,
  can: (command: string, args?: Json) => true | string | null | undefined): {
    differ: (Claim<T> & { call: Call; can: true | string })[];
    unasked: Claim<T>[];
  };
/** Positions chosen in A B, then B A. null means neither. */
export function verdict(ab: 1 | 2 | null, ba: 1 | 2 | null): 'A' | 'B' | 'no difference';

// ---- A portable view of public commands
/** One argument that a view can show as a control. */
export interface MapField {
  name: string; label: string; kind: 'choice' | 'number' | 'text' | 'boolean' | 'json';
  value?: Json; choices?: readonly { value: Json; label: string }[];
  min?: number; max?: number; step?: number; required?: boolean;
}
/** A command at a place in the map, with the arguments that are fixed there. */
export interface MapPlacement {
  key: string; command: string; bind?: JsonObject; group?: string; label?: string; tip?: string;
  meta?: Json; fields?: readonly MapField[];
}
/** A placement as it stands now: whether it can run, why not, and the fields it takes. */
export interface MapItem extends MapPlacement {
  group: string; bind: JsonObject; label: string; tip: string; fields: readonly MapField[];
  enabled: boolean; why: string; pressed?: boolean;
}
/** Where the commands stand. Without placements every public command has one. */
export interface CommandMapOptions {
  placements?: readonly MapPlacement[] | (() => readonly MapPlacement[]);
}
/** What a map reads: a registry, what can run now, and how to run it. An engine is one. */
export interface CommandMapSource {
  readonly history?: History;
  registry: { commands: Pick<ReadonlyMap<string, {
    id: string; owner: string; command: Pick<Command, 'doc' | 'label' | 'input' | 'touch'>;
  }>, 'get' | 'values'> };
  can(command: string, args?: Json): true | string;
  run(command: string, args?: Json, options?: { group?: string }): Ran | Promise<Ran>;
  /** Recompute fields whose choices or bounds depend on the binding. Placements can override them. */
  fields?(command: string, bind: JsonObject): readonly MapField[] | undefined;
  pressed?(command: string, bind: JsonObject): boolean | null;
  on?(fn: () => void): () => void;
  heard?(fn: (q: Asked) => void): () => void;
}
/** A live projection of the commands: read it, run an item by its key, hear when it changes. */
export interface CommandMap {
  readonly history?: History;
  read(): MapItem[];
  run(key: string, values?: JsonObject, options?: { group?: string }): Ran | Promise<Ran>;
  subscribe(fn: () => void): () => void;
}
/** Make a map of a source's public commands, or of the placements given. */
export function createCommandMap(source: CommandMapSource, options?: CommandMapOptions): CommandMap;
/** A live view in map order. Selection controls presentation. The host enforces permissions. */
export function selectCommands(map: CommandMap, select: readonly string[] | ((item: MapItem) => boolean)): CommandMap;

// ---- Host compiler hooks. Plans contain data only. Renderers attach outside the map.
/** One view of a map: its name and the groups it shows. */
export interface MapViewPlan {
  readonly key: string;
  readonly label: string;
  readonly tip?: string;
  /** Omit to expose the whole projection. An empty list selects nothing. */
  readonly groups?: readonly string[];
  /** Optional host-defined renderer name, independent of the view's identity. */
  readonly role?: string;
}
/** What a host gives the compiler: where commands stand now, and its views. */
export interface MapCompiler {
  /** Pure projection of current source evidence. Never run a command here. */
  project(): readonly MapPlacement[];
  /** Stable for this mount. By default, one view for each initial public group. */
  views?: readonly MapViewPlan[];
}
/** A map with the plan of its views. */
export interface CompiledMap extends CommandMap { readonly viewPlan: readonly MapViewPlan[] }
/** Project a source into a map and plan its views. Nothing runs while it compiles. */
export function compileMap(source: CommandMapSource | ((options: CommandMapOptions) => CommandMap), spec: MapCompiler): CompiledMap;
/** Requests to build something, of which only the newest is published. */
export interface Preview<Input> {
  request(input: Input): Promise<void>;
  cancel(): void;
  /** Completion of all requests made so far, including skipped ones. */
  settled(): Promise<void>;
}
/** Build in the background and publish the newest result. A request made meanwhile replaces the one before it. */
export function createPreview<Input, Output>(hooks: {
  build(input: Input): Output | Promise<Output>;
  publish(output: Output, input: Input): void;
  failed(error: unknown, input: Input): void;
}): Preview<Input>;
