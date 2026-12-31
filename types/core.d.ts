// zoom-atlas/core: what needs no page. Sources, themes and layouts, and marks as SVG.
import type { Asked, Data, Item, Source, SourceChange } from './data.js';
import type { Pen } from './pen.js';
import type { Layout } from './plugin.js';
import type { Mode, Rule, Theme } from './theme.js';

export { AtlasError, definePlugin, defineShell, defineTheme, fromCommands, fromPages, fromRows, fromServer, fromTree } from './index.js';
export { check } from './check.js';

/** the themes that come with it */
export const themes: Readonly<Record<'paper' | 'white' | 'black' | 'newspaper' | 'circuit' | 'storybook', Theme>>;
/** the layouts that come with it */
export const layouts: Readonly<Record<'treemap' | 'rows' | 'plan' | 'columns' | 'time', Layout>>;

/** on what only the library makes, so that nothing made by hand is taken for it */
declare const made: unique symbol;

/** A theme made ready for one mode: every color by its name, and what was put right in it */
export interface Dressed {
  readonly name: string;
  readonly mode: Mode;
  readonly dark: boolean;
  /** '#rrggbb', by the names of the colors */
  readonly names: Readonly<Record<string, string>>;
  readonly faults: readonly import('./fault.js').Fault[];
  readonly [made]: 'look';
}
export function look(theme: Theme | string, mode?: Mode,
  o?: { density?: 'roomy' | 'normal' | 'dense'; rules?: readonly { from: string; at: number; rule: Rule }[] }): Dressed;
/** it as one rule of CSS, for a page that is made before any script has run */
export function css(look: Dressed, selector: string): string;

/** One mark that has been drawn. What is in it is not public */
export interface Drawn { readonly [made]: 'mark' }
export interface Drawing { readonly marks: readonly Drawn[]; readonly w: number; readonly h: number;
  readonly words: readonly string[]; readonly faults: readonly string[] }
/** draws a picture of a thing, for a test or a file. measure: how wide words are at size 1 */
export function pen<T>(draw: (pen: Pen, thing: T) => void, thing: T, w: number, h: number,
  o: { measure(text: string, weight: number): number; paint?(name: string, word?: boolean): string; sign?(name: string): string | undefined;
    budget?: number }): Drawing;
/** marks as SVG */
export function svg(marks: readonly Drawn[], w: number, h: number, o?: { ground?: string; say?: string; id?: string }): string;

/** Reads a source, a page at a time, for as many as look. It holds what they look at, and lets the rest go */
export function read(source: Source, o?: { keep?: number; name?: string }): Data & {
  thing(id: string): import('./data.js').Thing | null;
  watch(tell: (change: SourceChange | { type: 'loaded' }) => void): import('./data.js').Stop;
  close(): void };
/** Lays a source out, as the map does. A chunk is not public, and may change */
export function laid(source: Source, o?: { layouts?: Record<string, Layout>; aspect?: number; name?: string }): {
  readonly root: string; chunk(id: string, signal?: AbortSignal): Promise<unknown>; close(): void };
export type { Asked, Item };

export type { CommandRows, CommandSource, CommandView, CommandViews, Mappable } from './command-map.js';
