// command-graph: commands as data, for any program. README.md says how.
export type Json = null | boolean | number | string | readonly Json[] | { readonly [key: string]: Json | undefined };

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

/** A command and what it is given. In its own part `add` is enough; from outside it is `cart:add` */
export type Call = readonly [command: string, args?: Json];

/** What a command may look at. It is frozen, and nothing in it changes while it is read. A program can add to it (`sees`) */
export interface Context<S = any> {
  /** the part's own state. No other part sees it */
  readonly state: Readonly<S>;
  /** ms since 1970, when the command was run. It is in the log, so that a run plays again the same */
  readonly now: number;
  /** one of the part's settings */
  setting(name: string): any;
  /** What is outside, as `world` gives it. What a command comes to that looked is in the log */
  readonly world: any;
}

/** Something that can be done. `can` and `does` answer at once, change nothing, and ask no clock and no network */
export interface Command<S = any, A = any, C = Context<S>> {
  /** what it does, as a tip and an agent say it */
  doc: string;
  /** its name on a button and in a list, one or two words: `Export`. Without it, `doc` is shown */
  label?: string;
  /** For what is on or off: whether it is on. Its button is then pressed, and its row has a mark. It answers like `can` */
  pressed?(ctx: C): boolean;
  /** what it takes. Without it, nothing */
  input?: Schema;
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
  examples?: readonly Example<A>[];
  /** what to do first, when `can` says no, so that it can be done */
  needs?(ctx: C, args: A): readonly Call[];
  /** what goes well after it, best first */
  next?(ctx: C, args: A): readonly Hint[];
  /** the commands that this one does a row of at once: whoever repeats one of them hears of this */
  spares?: readonly string[];
  /** it only goes about, and makes nothing: a view, a selection */
  goes?: boolean;
}
export interface Example<A = any> { say: string; args: A }
/** Something to do now. ask: inputs that a person must still give, so that it cannot be done at a press */
export interface Hint { command: string; args?: any; why: string; ask?: readonly string[]; label?: string }
/** What was asked for from outside, whether it was done or not. changed: whether it left another state. back: it was an undo */
export interface Asked { command: string; args?: any; ok: boolean; why?: string; said?: string; changed: boolean; back?: boolean }

/** What a command gives back. It is checked, and does all of it or nothing */
export interface Done<S = any> {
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
export interface Answered<I = any, O = any> { input: I; answer: O }

export interface Failed<I = any> { input: I; why: string }

/** Something that waits: a request, a file. It cannot change anything: its answer goes to a command */
export interface Effect<I = any, O = any, D = any> {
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
export interface Part<S = any> {
  name: string;
  /** what it is at first: plain JSON */
  state?: S;
  commands?: Record<string, Command<S, any, any>>;
  effects?: Record<string, Effect>;
  /** its settings, for `ctx.setting(name)` */
  settings?: Record<string, any>;
  /** Its keys are for when what it shows has the focus, and are in nobody's way */
  local?: boolean;
  /** Its state is where one is, not what one has made, so undo leaves it: a camera, a selection */
  passing?: boolean;
  /** what it would do next as things stand, whatever was done last */
  hints?(ctx: Context<S>): readonly Hint[];
}
/** The state of each part by its name */
export type Slices = Readonly<Record<string, any>>;
export type Ran = { ok: true; said?: string } | { ok: false; why: string };
export interface EngineOptions {
  parts: readonly Part[];
  now?(): number;
  /** given to effects */
  data?: any;
  /** What is outside, for commands to look at as `ctx.world`. What a command came to that looked is kept in the log, so a replay needs no world */
  world?(state: Slices): any;
  /** each command is also done twice, and taken back, and what differs is a fault */
  check?: boolean;
  fault?(f: Fault): void;
  /** the most lines of the log. 2,000 when nothing is said */
  log?: number;
}
export interface Entry { id: string; owner: string; name: string; command: Command<any, any, any>; keys: readonly string[] }
export interface Engine {
  /** All of it is done, or nothing. `undo` and `redo` are commands too. group: what is undone in one step, such as a drag */
  run(command: string, args?: Json, o?: { group?: string }): Ran;
  /** true, or why not. Nothing is changed */
  can(command: string, args?: Json): true | string;
  /** What is told of the world outside: it runs also what `touch: 'inner'` keeps from people. `outside` in a proof says what may be told */
  inner(command: string, args?: Json): Ran;
  /** whether it is on, by its own `pressed`. null, when it is not a thing that is on or off */
  pressed(command: string): boolean | null;
  readonly slices: Slices;
  /** every command by its whole name, and what each key runs. For `clashes`, menus, and tools of an agent */
  readonly registry: { readonly commands: ReadonlyMap<string, Entry>; readonly keys: ReadonlyMap<string, string> };
  readonly log: readonly LogLine[];
  readonly history: { readonly canUndo: boolean; readonly canRedo: boolean; undo(): void; redo(): void };
  /** after each change. Gives how to stop it */
  on(f: (e: { command?: string; effect?: string; args?: any; said: string; was: Slices; now: Slices }) => void): () => void;
  /** All that is asked for from outside, refused or done. Gives how to stop it */
  heard(f: (q: Asked) => void): () => void;
  readonly parts: readonly Part[];
  /** what a part is told now */
  context(part: string): any;
  /** where a command leads, on the side. null: it cannot be done */
  aside(command: string, args?: any): HelpSource | null;
  close(): void;
}
export function createEngine(o: EngineOptions): Engine;
/** The log again, from the start, with nobody asked. It throws at a line that cannot be done */
export function replay(o: EngineOptions, log: readonly LogLine[]): Engine;

export interface WalkOptions {
  /** the rest of what the engine needs, such as `world` */
  engine?: Partial<Omit<EngineOptions, 'parts' | 'check' | 'fault'>>;
  /** What to try for an input, by its name: texts, and numbers. Without it, a text is 'a' and 'b', and a number of a long range its
   * least and its most, and `whole` is then false */
  words?: Record<string, readonly (string | number)[]>;
  /** the same for a name that `words` does not have */
  word?(name: string): readonly (string | number)[] | undefined;
  /** what a server may answer, by the whole name of the effect. null, when nothing is said. That it fails is always tried */
  answers?: Record<string, readonly Json[]>;
  /** what may be told of the world in this state, as inner commands. They must not be refused */
  outside?(state: Slices): readonly (readonly [command: string, args?: any])[];
  /** the commands to try, by their whole names. All of them, when nothing is said */
  only?(command: string): boolean;
  /** what must be so in every state: true, or what is wrong, in words. waits: the effects that have not answered yet */
  always?(state: Slices, waits: readonly unknown[]): boolean | string | void;
  /** the part of the state that tells two apart. What is left out here must make no difference to the commands that are tried */
  see?(state: Slices): unknown;
  /** at most so many states. 5,000 when nothing is said */
  most?: number;
}
/** A command with its input, the answer to an effect, or what was told of the world */
export interface Step { command?: string; args?: any; effect?: string; wait?: number; answer?: Json; why?: string; outside?: string }
/** What is wrong, and the way there */
export interface Broken { why: string; way: readonly Step[] }
export interface Graph {
  states: readonly { id: number; state: Slices; waits: number; by: Step | null }[];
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
export function explore(parts: readonly Part[], o?: WalkOptions): Graph;
export interface Fuzzed { tried: number; refused: number; broken: Broken | null }
/** Far, by chance, where there are too many states to try all. The same seed goes the same way. Of the way to what is broken, only
 * the steps that are needed are left */
export function fuzz(parts: readonly Part[], o?: WalkOptions & { seed?: number; steps?: number }): Fuzzed;
/** The graph as items for a map: each state says in `data.to` where it leads (`zoom-atlas/flow` draws that) */
export function asItems(graph: Graph): { id: string; kind: string; name: string; note: string; data: { state: Slices; to: string[] } }[];

/** Something to do in a walk over the real thing */
export interface Act<R = any, A = any> {
  name: string;
  /** how often, beside the others. 1 when nothing is said */
  often?: number;
  /** what it takes this time, as JSON, by chance: `rnd` gives numbers from 0 to 1 */
  make?(rnd: () => number, real: R): A | Promise<A>;
  /** true, or it is passed over */
  can?(real: R, args: A): boolean | Promise<boolean>;
  do(real: R, args: A): unknown;
}
export interface StrollOptions<R = any> {
  /** the real thing, new each time */
  start(): R | Promise<R>;
  acts: readonly Act<R>[];
  /** What must be so after each step: '' or nothing, or what is wrong. `note` is one object for all of a walk, for what a rule must remember */
  rules: Record<string, (real: R, step: { act: string; args: any }, note: any) => string | void | null | Promise<string | void | null>>;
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
  broken: { rule: string; why: string; way: { act: string; args: any }[]; again: boolean } | null;
}
/** A walk by chance over a page or a program that takes its time. The same seed takes the same steps */
export function stroll<R>(o: StrollOptions<R>): Promise<Strolled>;
/** The commands of an engine, as acts for `stroll` */
export function acts(engine: Engine, o?: { words?(name: string): readonly string[]; only?(command: string): boolean }): Act[];

/** Keys that mean two things at once. meets: whether one press can reach both. known: pairs that are meant so, `a ~ b` with the
 * names in order, each with why. stale: known pairs that do not meet any more */
export function clashes<C extends { id: string; keys?: string | readonly string[] }>(commands: Iterable<C>,
  o?: { meets?(a: C, b: C): boolean; known?: Record<string, string> }): { twice: { key: string; pair: string }[]; stale: string[] };
/** A key pressed, as it is written in `keys`: `Mod+Shift+Z`, `ArrowLeft`, `R`. Mod is Ctrl, and Command on a Mac */
export function keyOf(e: Pick<KeyboardEvent, 'key'> & Partial<Pick<KeyboardEvent, 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey' | 'getModifierState'>>): string;
/** The same for a person: `Command Shift Z` */
export function keyName(key: string, mac?: boolean): string;

/** What help reads. An engine is one; a program with a registry of its own can give the same */
export interface HelpSource {
  readonly registry: { readonly commands: ReadonlyMap<string, Omit<Entry, 'keys'> & { keys?: readonly string[] }> };
  can(command: string, args?: any): true | string;
  context(part: string): any;
  heard?(f: (q: Asked) => void): () => void;
  readonly parts?: readonly Pick<Part, 'name' | 'hints'>[];
  readonly slices?: any;
  aside?(command: string, args?: any): HelpSource | null;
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
  about(command: string, args?: any): About | null;
  /** what to do first so that this can be done: [] when it can be now */
  way(command: string, args?: any): Call[] | null;
  /** what to do now, each with why. Only what can be done */
  next(o?: { most?: number }): Hint[];
  /** where the work went, of a session, or of any other list of what was asked */
  friction(asked?: readonly Asked[]): Friction;
  readonly asked: readonly Asked[];
  hush(hint: Hint): void;
  clear(): void;
  close(): void;
}
export function createHelp(source: HelpSource, o?: { /** what to offer when nothing was done yet */ start?(ctx: any): readonly Hint[] }): Help;
// ---- the hand (`createHand`): what a pointer does, as commands
export interface HandKeys { shift?: boolean; alt?: boolean; /** Cmd on a Mac, Ctrl elsewhere */ own?: boolean; touch?: boolean }
/** a thing that can be pointed at. All in the pixels of its own window; a place is plain JSON in its own terms, such as `{ bar, pitch }` */
export interface HandSurface {
  /** where its window is on the page */
  box(): { x: number; y: number; w: number; h: number };
  /** where a place is. It may be outside the window; null when there is none. Left out, it is one place, such as a button */
  point?(place: any): { x: number; y: number } | null;
  place?(p: { x: number; y: number }): any;
  down?(e: any): void; move?(e: any): void; up?(e: any): void; over?(e: any): void; twice?(e: any): void; menu?(e: any): void;
  scroll?(x: number, y: number): void;
  pinch?(by: number, p: { x: number; y: number }): void;
}
export interface Motion { hand: 'over' | 'press' | 'twice' | 'drag' | 'rest' | 'scroll' | 'pinch'; on: string; at?: any; to?: any; /** the places that a drag goes by */ via?: readonly any[]; by?: any; keys?: HandKeys }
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
  put(name: string, s: HandSurface): () => void;
  readonly things: string[];
  over(on: string, at?: any, keys?: HandKeys): HandLine;
  press(on: string, at?: any, keys?: HandKeys): HandLine;
  twice(on: string, at?: any, keys?: HandKeys): HandLine;
  /** a finger that rests, or the right button: for a menu */
  rest(on: string, at?: any, keys?: HandKeys): HandLine;
  drag(on: string, from: any, to: any, keys?: HandKeys, via?: readonly any[]): HandLine;
  scroll(on: string, by: { x?: number; y?: number }): HandLine;
  pinch(on: string, by: number, at?: any): HandLine;
  /** scrolls until a place is in sight. null: it is already */
  reach(on: string, place: any, edge?: number): HandLine | null;
  /** what a real pointer did, in the same words. f is what the page does of it */
  saw<T>(m: Motion & { travel?: number }, f: () => T): T;
  /** the same for a motion that lasts, as a drag does: what is asked for until it ends came of it. Null: the hand is busy */
  begin(m: Motion): { end(more?: Partial<Motion> & { travel?: number }): HandLine | null; drop(): void } | null;
  readonly log: HandLine[];
  clear(): void;
  play(log: readonly Motion[]): HandLine[];
  friction(log?: readonly HandLine[]): HandFriction;
  close(): void;
}
export function createHand(o?: { heard?(f: (q: Asked) => void): unknown; /** does a command only go about? */ goes?(command: string): boolean; /** the most lines kept */ log?: number }): Hand;
/** Is the help right? In every state that the commands bring about: each hint says why and can be done somewhere where it is given, what a command needs does make it
 * possible, and each example can be done in some state */
export function vouch(parts: readonly Part[], o?: WalkOptions): { whole: boolean; wrong: string[] };

/** A control as a few states: `{ rest: { down: 'held' }, held: { up: 'rest' } }` says that `down` takes it from rest to held */
export interface Machine { start: string; states: Record<string, Record<string, string>> }
export interface TourStep { from: string; by: string; to: string }
/** ways: each from the start, together over every step. never: the states that nothing leads to */
export interface Tour { ways: TourStep[][]; never: string[] }
/** The fewest gestures that go over every step between the states of a control */
export function tour(machine: Machine): Tour;
/** Conditions so chosen that every two of them meet: far fewer than all of them with all */
export function pairs<T extends Record<string, readonly any[]>>(of: T, can?: (c: { [K in keyof T]: T[K][number] }) => boolean): { [K in keyof T]: T[K][number] }[];
export interface Walk<R = any> {
  machine: Machine;
  /** the thing itself, new for each way */ start(): R | Promise<R>;
  /** what each step is */ does: Record<string, (real: R, step: TourStep) => any>;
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
  world(): any;
  close?(): void | Promise<void>;
};
export interface Task<W = any> {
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
  wishes?: readonly Wish[];
  error?: string;
}
export interface TakeRow extends Pair {
  held: boolean; done: boolean;
  steps: number; refused: number; silent?: number;
  motions?: number; travel?: number; scrolls?: number; between?: number; about?: number; idle?: number;
  /** Refused motions */
  missed?: number;
}
export type Measure = Exclude<keyof TakeRow, keyof Pair | 'held' | 'done'>;
export interface Rehearsal { takes: Take[]; table: TakeRow[] }
/** Each task once with each player, in order */
export function rehearse<S extends Stage>(o: RehearsalOptions<S>): Promise<Rehearsal>;
interface Change extends Pair { measure: Measure; before: number; after: number }
export interface Comparison {
  shorter: Change[]; longer: Change[];
  lost: Pair[]; gained: Pair[];
  /** A previously successful task and player no longer succeed, whatever the effort saved */
  worse: boolean;
}
export function compare(before: Rehearsal, after: Rehearsal): Comparison;

/** Lines containing the words undefined, NaN or null, or the text [object Object]. */
export function smells(text: string): string[];
/** A count may fall or stay the same. Keep the lower count for next time. */
export function ratchet(name: string, now: number, kept: number): { ok: boolean; say: string; kept: number };
/** Replace one literal string. Throws if it occurs other than once or the replacement changes nothing. */
export function planted(source: string, from: string, to: string): string;
