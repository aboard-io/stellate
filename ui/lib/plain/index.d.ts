// Stellate 88 — Plain & Semantic Controls TypeScript Contract (MIT)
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
  id?: string;
  label: string;
  about?: string;
  value?: number;
  min?: number;
  max?: number;
  step?: number;
  def?: number;
  color?: string;
  mid?: boolean;
  size?: 'small' | 'big' | '';
  format?: (value: number) => string;
  set: (value: number, dragId?: string) => void;
  done?: () => void;
}

export interface SemanticControlOptions extends ValueControlOptions {
  key?: string;
  kind?: string;
  hue?: 'level' | 'tone' | 'pitch' | 'time' | 'space' | 'grit' | 'move' | 'voice' | 'plain';
}

export interface MenuItem {
  label?: string;
  note?: string;
  head?: string;
  on?: boolean;
  bad?: boolean;
  off?: boolean;
  go?: () => void;
}

export declare const HUES: Record<'level' | 'tone' | 'pitch' | 'time' | 'space' | 'grit' | 'move' | 'voice' | 'plain', string>;
export declare const ICONS: Record<string, string | { lines: string; tint?: string; solid?: string }>;
export declare const CONTROL_ICONS: Record<string, string>;

export declare function h(tag: string, props?: Record<string, any> | null, ...kids: any[]): HTMLElement;
export declare function icon(name: string, size?: number, strokeWidth?: number): HTMLElement;
export declare function valued(el: HTMLElement, opts: ValueControlOptions & { at?: Function; jump?: boolean }, show: (norm: number, text: string, live: boolean) => void): HTMLElement;
export declare function knob(opts: ValueControlOptions): HTMLElement;
export declare function slider(opts: ValueControlOptions): HTMLElement;
export declare function fader(opts: ValueControlOptions): HTMLElement;
export declare function choice<T>(label: string, items: Array<[T, string]>, current: T, pick: (value: T) => void): HTMLElement;
export declare function menu(anchor: HTMLElement, items: Array<MenuItem | '-' | Node | null | false>, opts?: { label?: string }): HTMLElement;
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
export declare function control(opts: SemanticControlOptions): HTMLElement;
export declare function modules(title: string | null, kids: Array<HTMLElement | null | false>, map?: Record<string, string>): HTMLElement | null;
export declare function bar(opts: SemanticControlOptions): HTMLElement;
export declare function pad(opts: any): HTMLElement;
export declare function cube(opts: any): HTMLElement;
export declare function tag(key: string, label: string): { hue: string; icon?: string; shape?: string };
export declare function look(key: string, label?: string): any;
export declare function follow(el: HTMLElement, fn: () => void): void;

export declare const Plain: any;
export declare const Controls: any;
export declare const Icons: {
  ready(): Promise<void>;
  has(name: string): boolean;
  svg(name: string, size?: number, label?: string): string;
  draw(el: HTMLElement, name: string, size?: number, label?: string): void;
  effect(name: string, own?: string): { name: string; icon: string; family: string; colour: string; word: string; picture: string };
  names(): string[];
};
