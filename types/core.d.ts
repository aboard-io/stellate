// zoom-atlas/core: headless sources, themes, layouts, and SVG rendering (no browser required).
import type { Asked, Data, Item, Source, SourceChange } from './data.js';
import type { Pen } from './pen.js';
import type { Layout } from './plugin.js';
import type { Mode, Rule, Theme } from './theme.js';

export { AtlasError, definePlugin, defineShell, defineTheme, fromCommands, fromPages, fromRows, fromServer, fromTree } from './index.js';
export { check } from './check.js';

/** Built-in themes. */
export const themes: Readonly<Record<'paper' | 'white' | 'black' | 'newspaper' | 'circuit' | 'storybook', Theme>>;
/** Built-in layouts. */
export const layouts: Readonly<Record<'treemap' | 'rows' | 'plan' | 'columns' | 'time', Layout>>;

/** Brand symbol preventing hand-crafted objects from impersonating library-created tokens. */
declare const made: unique symbol;

/** Resolved theme for a specific color mode, including computed hex colors and any contrast repairs. */
export interface Dressed {
  readonly name: string;
  readonly mode: Mode;
  readonly dark: boolean;
  /** Map of token name to resolved `#rrggbb` color string. */
  readonly names: Readonly<Record<string, string>>;
  readonly faults: readonly import('./fault.js').Fault[];
  readonly [made]: 'look';
}
export function look(theme: Theme | string, mode?: Mode,
  o?: { density?: 'roomy' | 'normal' | 'dense'; rules?: readonly { from: string; at: number; rule: Rule }[] }): Dressed;
/** Serialize a resolved theme into a CSS custom-property rule for SSR or pre-script styling. */
export function css(look: Dressed, selector: string): string;

/** Opaque drawing primitive produced by `pen()`. */
export interface Drawn { readonly [made]: 'mark' }
export interface Drawing { readonly marks: readonly Drawn[]; readonly w: number; readonly h: number;
  readonly words: readonly string[]; readonly faults: readonly string[] }
/** Execute a kind's draw callback headlessly for testing or SVG export. `measure` returns text width at size 1. */
export function pen<T>(draw: (pen: Pen, thing: T) => void, thing: T, w: number, h: number,
  o: { measure(text: string, weight: number): number; paint?(name: string, word?: boolean): string; sign?(name: string): string | undefined;
    budget?: number }): Drawing;
/** Render drawing primitives to standalone SVG markup. */
export function svg(marks: readonly Drawn[], w: number, h: number, o?: { ground?: string; say?: string; id?: string }): string;

/** Wrap a `Source` in a shared paged cache and subscription reader. */
export function read(source: Source, o?: { keep?: number; name?: string }): Data & {
  thing(id: string): import('./data.js').Thing | null;
  watch(tell: (change: SourceChange | { type: 'loaded' }) => void): import('./data.js').Stop;
  close(): void };
/** Compute Atlas spatial layout chunks headlessly for testing or inspection. Internal chunk shape may change. */
export function laid(source: Source, o?: { layouts?: Record<string, Layout>; aspect?: number; name?: string }): {
  readonly root: string; chunk(id: string, signal?: AbortSignal): Promise<unknown>; close(): void };
export type { Asked, Item };

export type { CommandRows, CommandSource, CommandView, CommandViews, Mappable } from './command-map.js';
