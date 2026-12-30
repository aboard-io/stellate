// The public names of Zoom Atlas. What is not here is not public. docs/LIBRARY.md says why it is as it is.
import type { Atlas, AtlasOptions } from './atlas.js';
import type { EditableSource, Item, RowMap, Source, TreeMap } from './data.js';
import type { Plugin, PluginName, Written } from './plugin.js';
import type { Shell } from './shell.js';
import type { Theme } from './theme.js';

export function createAtlas(el: string | HTMLElement, o: AtlasOptions): Atlas;
/** Each of these three checks what it is given, freezes it and gives it back */
export function definePlugin<S extends object = object, const N extends PluginName = PluginName, const C extends Record<string, unknown> = Record<string, unknown>,
  const E extends Record<string, unknown> = Record<string, unknown>>(plugin: Written<S, N, C, E>): Plugin<S, N>;
export function defineTheme(theme: Theme): Theme;
export function defineShell(shell: Shell): Shell;
/** (these can be asked for all that a source may be asked for but contents and links) */
type Full<T> = EditableSource<T> & Required<Pick<Source, 'get' | 'locate' | 'search' | 'watch'>>;
export function fromRows<T>(rows: readonly T[], how?: RowMap<T>): Full<readonly T[]>;
export function fromTree(root: Item): Full<Item>;
export function fromTree<T>(root: T, how: TreeMap<T>): Full<T>;
export function fromPages(children: Source['children'], more?: Partial<Source>): Source;
export function fromServer(url: string, o?: { token?: string; fetch?: typeof fetch }): Source;
/** what is used when nothing is said */
export const defaults: readonly Plugin[];

export { AtlasError } from './fault.js';
export type * from './atlas.js';
export type * from './body.js';
export type * from './command.js';
export type * from './data.js';
export type * from './fault.js';
export type * from './pen.js';
export type * from './plugin.js';
export type * from './shell.js';
export type * from './sheet.js';
export type * from './theme.js';
