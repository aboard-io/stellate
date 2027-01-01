// Keep the source signatures in ftrain/command-graph. These labels describe
// its engine, help and testing tools from a kit consumer's point of view.
export * from '../../ui/lib/command-graph/index.js';
export {
  /** Register parts and create an isolated command engine. Call close() when the session ends. */
  createEngine,
  /** Index command names and examples, explain refusals and suggest actions available now. */
  createHelp,
  /** Record and replay pointer gestures on named surfaces and track which commands they trigger. */
  createHand,
  /** Compare two rehearsals by task and player. Check worse for previously successful tasks that now fail. */
  compare,
} from '../../ui/lib/command-graph/index.js';

export type {
  /** A JSON value that can travel in a command, effect result or replay log. */
  Json,
  /** Registered command with its owning part, fully qualified ID and shortcuts. */
  Entry,
  /** Parts, clock, effect data and optional consistency checks for one engine instance. */
  EngineOptions,
  /** Run commands, inspect state by part, subscribe to changes and manage undo history. */
  Engine,
  /** Result of one command. Test ok before reading either said or the refusal reason why. */
  Ran,
  /** Input and explanation sent to the failure handler of an asynchronous effect. */
  Failed,
  /** A sample command invocation paired with text describing what it does. */
  Example,
  /** A registry or a host that exposes one. Pass either form to sheet(). */
  CommandList,
  /** Search commands, plan prerequisite steps and ask what the user can do next. */
  Help,
  /** A command search result and, when available, a matching invocation example. */
  Found,
  /** Commands, arguments and shortcuts for one action, including its current availability. */
  About,
  /** Session totals for refusals, undo, repeated actions and the amount of input required. */
  Friction,
  /** Select commands and representative inputs and limit how many states a walk may visit. */
  WalkOptions,
  /** States and transitions discovered by explore(). Check whole before treating coverage as exhaustive. */
  Graph,
  /** Number of random steps tried and refused, with a path to the first failure if one occurred. */
  Fuzzed,
  /** A fresh application instance, available actions and rules to check after each random action. */
  StrollOptions,
  /** Action coverage and a reduced reproduction path when a rule failed during a stroll. */
  Strolled,
  /** A transition from one named state to another via a named action. */
  TourStep,
  /** State machine, setup and action handlers for running a tour against a real application. */
  Walk,
  /** Tour coverage, unreachable states and the paths where actual and expected state diverged. */
  Walked,
  /** Record or replay gestures on registered surfaces and inspect pointer travel in pixels. */
  Hand,
  /** Modifier keys and touch state. The own flag represents Command on macOS and Control elsewhere. */
  HandKeys,
  /** One pointer or touch gesture, including its surface, target and optional path. */
  Motion,
  /** Gesture counts, scrolls, total pointer travel in pixels and commands used for navigation. */
  HandFriction,
  /** A plain-language goal and a predicate that checks whether the application reached it. */
  Task,
  /** One actor in a rehearsal. Its play method attempts the task on the supplied stage. */
  Player,
  /** A requested improvement attached to the step where the player needed it. */
  Wish,
  /** Stage factory and the tasks and players to run together. */
  RehearsalOptions,
  /** A single attempt, with a trace of commands, help suggestions, refusals and optional gestures. */
  Take,
  /** Numeric effort and completion summary for one task and player. */
  TakeRow,
  /** A numeric column of a rehearsal summary, such as step count or pointer travel. */
  Measure,
  /** Detailed task attempts and a compact table for comparing runs. */
  Rehearsal,
  /** One metric before and after a change, for the same task and player. */
  Change,
  /** Changes in effort and successful completion across two rehearsals. */
  Comparison,
} from '../../ui/lib/command-graph/index.js';
export * from '../../ui/lib/ops/index.js';
export { createS88CommandAdapter } from './adapter.js';
export type { S88Registry, S88CommandAdapter, S88CommandAdapterOptions } from './adapter.js';
import type { HelpSource, Part, Player, Take } from '../../ui/lib/command-graph/index.js';

/** A lookup table of commands indexed by their fully qualified names. */
export type Registry = HelpSource['registry'];
/** Suggestions returned by a player after attempting a task. */
export type Wishes = Exclude<Awaited<ReturnType<Player['play']>>, void>;
/** A task and player identified by name for comparison across rehearsals. */
export type Pair = Pick<Take, 'task' | 'player'>;

/** Invariant check callbacks attached to a part definition. */
export type PartChecks<S extends object> = Readonly<Record<string, (state: S) => string | boolean | void>>;

/** A part definition with state and commands guaranteed present. */
export type DefinedPart<S extends object, N extends string = string> = Part<S, N> & {
  state: S;
  commands: NonNullable<Part<S, N>['commands']>;
  readonly checks?: PartChecks<S>;
};

/** Create a stateless part with an empty state object and commands map. A blank or missing name throws KitTypeError. */
export declare function definePart<const N extends string = string>(
  spec: Omit<Part<Record<string, never>, N>, 'state'> & {
    readonly state?: undefined;
    readonly checks?: PartChecks<Record<string, never>>;
  }
): DefinedPart<Record<string, never>, N>;
/** Create a stateful part with verified initial state and commands map. A blank or missing name throws KitTypeError. */
export declare function definePart<S extends object, const N extends string = string>(
  spec: Part<S, N> & {
    readonly state: S;
    readonly checks?: PartChecks<S>;
  }
): DefinedPart<S, N>;
