// Stellate 88 — Plain & Semantic Controls TypeScript Contract (MIT)

/** Semantic audio parameter role hue. */
export type ControlHue = 'level' | 'tone' | 'pitch' | 'time' | 'space' | 'grit' | 'move' | 'voice' | 'plain';

/**
 * @handbook plain-value-gestures
 * A Plain control calls `set(value, dragId)` as its value changes. Forward the same
 * `dragId` for all edits in one gesture so a single Undo restores the starting value.
 * Cancellation sends the original value back through the same callback.
 *
 * Pass `label` for the accessible name. Use `format` to include the unit in
 * `aria-valuetext` while `aria-valuenow` holds the numeric value. A control with
 * a default (`def`) can reset on a double-click.
 * @endhandbook
 */
export interface ValueControlOptions {
  readonly id?: string;
  readonly label: string;
  readonly about?: string;
  readonly value?: number;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly def?: number;
  /** Show a level behind the value. Set the CSS property --m from 0 to 1. */
  readonly meter?: boolean;
  readonly color?: string;
  readonly mid?: boolean;
  readonly size?: 'small' | 'big' | '';
  readonly format?: (value: number) => string;
  readonly set: (value: number, dragId?: string) => void;
  readonly done?: () => void;
}

export interface SemanticControlOptions extends ValueControlOptions {
  readonly k?: string;
  readonly icon?: string;
  readonly up?: boolean;
  readonly key?: string;
  readonly kind?: string;
  readonly hue?: ControlHue;
}

export interface PadControlOptions {
  readonly label: string;
  readonly x?: number;
  readonly y?: number;
  readonly xLabel?: string;
  readonly yLabel?: string;
  readonly color?: string;
  readonly set: (x: number, y: number, dragId?: string) => void;
  readonly done?: () => void;
}

export interface CubeControlOptions {
  readonly label: string;
  readonly x?: number;
  readonly y?: number;
  readonly z?: number;
  readonly color?: string;
  readonly set: (x: number, y: number, z: number, dragId?: string) => void;
  readonly done?: () => void;
}

export interface ControlLook {
  readonly hue: ControlHue;
  readonly icon?: string;
  readonly shape?: string;
  readonly size?: 'small' | 'big' | '';
}

export interface MenuItem {
  readonly label?: string;
  readonly note?: string;
  readonly head?: string;
  readonly on?: boolean;
  readonly bad?: boolean;
  readonly off?: boolean;
  readonly go?: () => void;
}

export type DomChild = Node | string | number | boolean | null | undefined;
export type DomProps = Readonly<Record<string, string | number | boolean | ((event: Event) => void) | null | undefined>>;

export declare const HUES: Readonly<Record<ControlHue, string>>;
export declare const ICONS: Readonly<Record<string, string | { readonly lines: string; readonly tint?: string; readonly solid?: string }>>;
export declare const CONTROL_ICONS: Readonly<Record<string, string>>;

export declare function h(tag: string, props?: DomProps | null, ...kids: readonly DomChild[]): HTMLElement;
export declare function icon(name: string, size?: number, strokeWidth?: number): HTMLElement;
export declare function valued(
  el: HTMLElement,
  opts: ValueControlOptions & { readonly at?: (e: PointerEvent, rect: DOMRect) => number; readonly jump?: boolean },
  show: (norm: number, text: string, live: boolean) => void
): HTMLElement;
export declare function knob(opts: ValueControlOptions): HTMLElement;
export declare function slider(opts: ValueControlOptions): HTMLElement;
export declare function fader(opts: ValueControlOptions): HTMLElement;
export declare function choice<T>(label: string, items: readonly (readonly [T, string])[], current: T, pick: (value: T) => void): HTMLElement;
export declare function menu(anchor: HTMLElement, items: readonly (MenuItem | '-' | Node | null | false)[], opts?: { readonly label?: string }): HTMLElement;
export declare function closeMenu(): void;
export declare function defs(): HTMLElement;

/**
 * @handbook plain-control-style
 * `S88Controls.control(o)` uses the key and label to choose a shape, size, color
 * and icon. The first matching rule in `LOOKS` wins. Override the result with
 * `o.shape`, `o.size`, `o.hue` or `o.icon` when a setting needs different treatment.
 *
 * Use green for level, orange for tone, blue for pitch, violet for time, teal for
 * space, red for grit, amber for modulation and pink for voice. Keep a visible
 * name and value so the meaning survives without color.
 * @endhandbook
 */
export interface InfoSlider extends HTMLElement {
  /** Display a change from another control without firing set. */
  sees(value: number): void;
  typed(): void;
}
export declare function control(opts: SemanticControlOptions): InfoSlider;
export declare function modules(title: string | null, kids: readonly (HTMLElement | null | false)[], map?: Readonly<Record<string, string>>): HTMLElement | null;
export declare function bar(opts: SemanticControlOptions): HTMLElement;
export declare function pad(opts: PadControlOptions): HTMLElement;
export declare function cube(opts: CubeControlOptions): HTMLElement;
export declare function tag(key: string, label: string): { readonly hue: ControlHue; readonly icon?: string; readonly shape?: string };
export declare function look(key: string, label?: string): ControlLook;
export declare function follow(el: HTMLElement, fn: () => void): void;

export interface ActionOptions {
  readonly variant?: 'standard'|'primary'|'quiet'|'toggle'|'danger';
  readonly command?: string;
  readonly symbol?: string;
  readonly compact?: boolean;
}
export declare function action(label:string, props?:DomProps, options?:ActionOptions):HTMLButtonElement;
export declare function sign(name:string):HTMLElement|null;
export interface PlainNamespace {
  readonly action: typeof action;
  readonly sign: typeof sign;
  readonly h: typeof h;
  readonly icon: typeof icon;
  readonly ICONS: typeof ICONS;
  readonly valued: typeof valued;
  readonly knob: typeof knob;
  readonly slider: typeof slider;
  readonly fader: typeof fader;
  readonly choice: typeof choice;
  readonly menu: typeof menu;
  readonly closeMenu: typeof closeMenu;
  readonly defs: typeof defs;
}

export interface ControlsNamespace {
  readonly modules: typeof modules;
  readonly tag: typeof tag;
  readonly control: typeof control;
  readonly bar: typeof bar;
  readonly pad: typeof pad;
  readonly cube: typeof cube;
  readonly follow: typeof follow;
  readonly look: typeof look;
  readonly HUES: typeof HUES;
  readonly ICONS: typeof CONTROL_ICONS;
}

export declare const Plain: PlainNamespace;
export declare const Controls: ControlsNamespace;
export declare const Icons: {
  ready(): Promise<void>;
  has(name: string): boolean;
  svg(name: string, size?: number, label?: string): string;
  draw(el: HTMLElement, name: string, size?: number, label?: string): void;
  effect(name: string, own?: string): { readonly name: string; readonly icon: string; readonly family: string; readonly colour: string; readonly word: string; readonly picture: string };
  names(): string[];
};
