import type { Asked, HelpSource } from '../../ui/lib/command-graph/index.js';

type Listener = (event: Asked) => void;
type Args = Record<string, unknown>;
type Label = string | ((...args: never[]) => string);

/** The live command registry needed for help. Pass this explicitly from the host. */
export interface S88Registry {
  all(): Iterable<{
    id: string;
    label?: Label;
    tip?: Label;
    words?: readonly string[];
    keys?: readonly string[];
    needs?: (...args: never[]) => unknown;
  }>;
  info?(id: string, args?: Args, opts?: { now?: boolean }): {
    family?: string;
    label?: string;
    tip?: string;
    args?: readonly { name: string; type?: string; optional?: boolean; min?: number; max?: number; tip?: string; choices?: readonly unknown[] }[];
    example?: Args;
    needs?: readonly unknown[];
  };
  can?(id: string, args?: Args): boolean;
  whyNot?(id: string, args?: Args): string | null | undefined;
  needsOf?(id: string): readonly unknown[];
  ctx?(): unknown;
  watchers?: Array<(id: string, args?: Args) => void>;
}

/** Connect help to S88C. Call refresh() after registration changes and close() to release listeners. */
export declare function createS88CommandAdapter(
  S88C: S88Registry,
  opts?: { onHeard?: (fn: Listener) => () => void }
): HelpSource & {
  refresh(): void;
  context(): unknown;
  heard(fn: Listener): () => void;
  close(): void;
};
