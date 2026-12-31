// The public names of Zoom Atlas. What is not here is not public. docs/LIBRARY.md says why it is as it is.
import type { Atlas, AtlasOptions } from './atlas.js';
import type { CommandAtlas, CommandAtlasOptions, CommandRows, CommandSource, Mappable } from './command-map.js';
import type { EditableSource, Item, RowMap, Source, TreeMap } from './data.js';
import type { Plugin, PluginName, Written } from './plugin.js';
import type { Shell } from './shell.js';
import type { Theme } from './theme.js';

/** Open the public commands of an engine or map in a live Atlas. Zooming alone never runs a command. */
export function createCommandAtlas(el: string | HTMLElement, source: Mappable, options?: CommandAtlasOptions): CommandAtlas;
/** Project the same commands into grouped rows for headless layout or a custom renderer. Call close() to detach. */
export function fromCommands(source: Mappable, options?: CommandRows): CommandSource;
/** Mount a zoomable atlas in the specified element or selector. */
export function createAtlas(el: string | HTMLElement, o: AtlasOptions): Atlas;
/** Each of these three checks what it is given, freezes it and gives it back */
export function definePlugin<S extends object = object, const N extends PluginName = PluginName, const C extends Record<string, unknown> = Record<string, unknown>,
  const E extends Record<string, unknown> = Record<string, unknown>>(plugin: Written<S, N, C, E>): Plugin<S, N>;
/** Validate and freeze a visual theme for an atlas. */
export function defineTheme(theme: Theme): Theme;
/** Validate and freeze the controls and layout for an atlas. */
export function defineShell(shell: Shell): Shell;
/** (these can be asked for all that a source may be asked for but contents and links) */
type Full<T> = EditableSource<T> & Required<Pick<Source, 'get' | 'locate' | 'search' | 'watch'>>;
/** Map a list of records into an atlas data source. */
export function fromRows<T>(rows: readonly T[], how?: RowMap<T>): Full<readonly T[]>;
/** Create an atlas source from a root item and its descendants. */
export function fromTree(root: Item): Full<Item>;
export function fromTree<T>(root: T, how: TreeMap<T>): Full<T>;
/** Create a source that loads child items on demand. */
export function fromPages(children: Source['children'], more?: Partial<Source>): Source;
/** Connect to a remote atlas source with optional authentication and a custom fetch function. */
export function fromServer(url: string, o?: { token?: string; fetch?: typeof fetch }): Source;
/** what is used when nothing is said */
export const defaults: readonly Plugin[];

export { AtlasError } from './fault.js';
export type * from './atlas.js';
export type * from './body.js';
export type * from './command.js';
export type * from './command-map.js';
export type * from './data.js';
export type * from './fault.js';
export type * from './pen.js';
export type * from './plugin.js';
export type * from './shell.js';
export type * from './sheet.js';
export type * from './theme.js';
