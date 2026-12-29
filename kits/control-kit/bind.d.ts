import type { Engine, Json, Part, Ran, Schema, Slices } from '../command-kit/index.js';

/** Native control inferred from an input property, or an explicit override. */
export type ControlKind = 'knob' | 'choice' | 'toggle' | 'text' | 'action';

/** Named arguments passed to the bound command. */
export type CommandArgs = Readonly<Record<string, Json | undefined>>;

/** Minimal DOM or test-double element contract accepted by bindControl. */
export interface ControlElement {
  type?: string;
  value?: string | number;
  checked?: boolean;
  disabled?: boolean;
  selectedIndex?: number;
  textContent?: string | null;
  setAttribute?(name: string, value: string): void;
  getAttribute?(name: string): string | null;
  addEventListener?(event: string, listener: (ev: unknown) => void): void;
  removeEventListener?(event: string, listener: (ev: unknown) => void): void;
  appendChild?(child: ControlElement): unknown;
}

/** The current control value, allowed range and reason for any refusal. */
export interface ControlMeta {
  readonly kind: ControlKind;
  readonly label: string;
  readonly min?: number;
  readonly max?: number;
  readonly choices: readonly Json[] | null;
  readonly value: unknown;
  readonly enabled: boolean;
  readonly reason: string;
}

/** Options for bindControl. */
export interface BindControlOptions<Element extends ControlElement = HTMLElement, P extends readonly Part[] = readonly Part[]> {
  readonly arg?: string;
  readonly args?: CommandArgs;
  readonly kind?: ControlKind;
  readonly label?: string;
  readonly el?: Element;
  readonly createElement?: (tag: string) => Element;
  readonly get?: (slices: Slices<P>) => unknown;
  readonly checkCan?: (graph: Engine<P>, commandId: string, args: CommandArgs) => true | string;
  readonly onModulate?: (commandId: string, args: CommandArgs) => unknown;
  readonly onHelp?: (commandId: string, args: CommandArgs) => unknown;
}

/** A live command binding. Call destroy() before discarding its element. */
export interface BoundControl<Element extends ControlElement = HTMLElement> extends Omit<ControlMeta, 'enabled' | 'reason' | 'value'> {
  readonly el: Element;
  readonly meta: ControlMeta;
  set(value?: unknown): Ran;
  update(): ControlMeta;
  readonly onModulate: (() => unknown) | null;
  readonly onHelp: (() => unknown) | null;
  destroy(): void;
}

/** Prefer choices for enums, toggles for booleans and knobs for numbers. */
export declare function inferControlKind(entry: { readonly command?: { readonly input?: Schema } }, valueKey?: string): ControlKind;
/** Bind a command by ID to an existing element or create a native control from its schema. */
export declare function bindControl<Element extends ControlElement = HTMLElement, P extends readonly Part[] = readonly Part[]>(
  graph: Engine<P>,
  commandId: string,
  opts?: BindControlOptions<Element, P>
): BoundControl<Element>;
