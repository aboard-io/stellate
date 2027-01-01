import type { Asked, Context, Example, HelpSource, Hint, Json } from '../../ui/lib/command-graph/index.js';

/** Callback invoked when a command runs through the adapted registry. */
export type CommandHeardListener = (event: Asked) => void;
/** Named arguments passed to a legacy S88C command. */
export type S88CommandArgs = Readonly<Record<string, Json | undefined>>;
/** Static or computed label string on a legacy command spec. */
export type S88CommandLabel = string | ((...args: never[]) => string);

/** Metadata for one command parameter from S88C.info(). */
export interface S88ArgDescriptor {
  readonly name: string;
  readonly type?: string;
  readonly optional?: boolean;
  readonly min?: number;
  readonly max?: number;
  readonly tip?: string;
  readonly choices?: readonly unknown[];
}

/** One raw command entry returned by S88C.all(). */
export interface S88RawCommand {
  readonly id: string;
  readonly label?: S88CommandLabel;
  readonly tip?: S88CommandLabel;
  readonly words?: readonly string[];
  readonly examples?: readonly Example[];
  /** What goes well after it. Commands are named in full. */
  readonly next?: (ctx: unknown, args: unknown) => readonly Hint[] | null | undefined;
  readonly keys?: readonly string[];
  readonly needs?: (ctx: unknown) => unknown;
}

/** Detailed command info returned by S88C.info(). */
export interface S88CommandInfo {
  readonly family?: string;
  readonly label?: string;
  readonly tip?: string;
  readonly args?: readonly S88ArgDescriptor[];
  readonly example?: S88CommandArgs;
  readonly needs?: readonly unknown[];
}

/** The live command registry needed for help. Pass this explicitly from the host. */
export interface S88Registry {
  all(): Iterable<S88RawCommand>;
  info?(id: string, args?: S88CommandArgs, opts?: { readonly now?: boolean }): S88CommandInfo;
  can?(id: string, args?: S88CommandArgs): boolean;
  whyNot?(id: string, args?: S88CommandArgs): string | null | undefined;
  needsOf?(id: string): readonly unknown[];
  ctx?(): unknown;
  watchers?: Array<(id: string, args?: S88CommandArgs) => void>;
}

/** Options for createS88CommandAdapter. */
export interface S88CommandAdapterOptions {
  readonly onHeard?: (fn: CommandHeardListener) => () => void;
}

/** HelpSource backed by a live S88C registry. Call close() to release listeners. */
export interface S88CommandAdapter extends HelpSource {
  refresh(): void;
  context(part?: string): Context;
  heard(fn: CommandHeardListener): () => void;
  close(): void;
}

/** Connect help to S88C. Call refresh() after registration changes and close() to release listeners. */
export declare function createS88CommandAdapter(
  S88C: S88Registry,
  opts?: S88CommandAdapterOptions
): S88CommandAdapter;
