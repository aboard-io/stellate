import type { Engine, Json, Ran, Schema, Slices } from '../command-kit/index.js';

/** Native control inferred from an input property, or an explicit override. */
export type ControlKind = 'knob' | 'choice' | 'toggle' | 'text' | 'action';

/** The current control value, allowed range and reason for any refusal. */
interface ControlMeta {
  kind: ControlKind;
  label: string;
  min?: number;
  max?: number;
  choices: Json[] | null;
  value: unknown;
  enabled: boolean;
  reason: string;
}

/** A live command binding. Call destroy() before discarding its element. */
export interface BoundControl<Element = HTMLElement> extends Omit<ControlMeta, 'enabled' | 'reason' | 'value'> {
  el: Element;
  readonly meta: ControlMeta;
  set(value?: unknown): Ran;
  update(): ControlMeta;
  onModulate: (() => unknown) | null;
  onHelp: (() => unknown) | null;
  destroy(): void;
}

/** Named arguments passed to the bound command. */
type Args = Record<string, unknown>;

/** Prefer choices for enums, toggles for booleans and knobs for numbers. */
export declare function inferControlKind(entry: { command?: { input?: Schema } }, valueKey?: string): ControlKind;
/** Bind a command by ID to an existing element or create a native control from its schema. */
export declare function bindControl<Element extends object = HTMLElement>(
  graph: Engine,
  commandId: string,
  opts?: {
    arg?: string;
    args?: Args;
    kind?: ControlKind;
    label?: string;
    el?: Element;
    createElement?: (tag: string) => Element;
    get?: (slices: Slices) => unknown;
    checkCan?: (graph: Engine, commandId: string, args: Args) => true | string;
    onModulate?: (commandId: string, args: Args) => unknown;
    onHelp?: (commandId: string, args: Args) => unknown;
  }
): BoundControl<Element>;
