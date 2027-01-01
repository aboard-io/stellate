// Public API declarations for Zoom Atlas. See docs/LIBRARY.md for guides and examples.
import type { Atlas, AtlasOptions } from './atlas.js';
import type { CommandAtlas, CommandAtlasOptions, CommandRows, CommandSource, Mappable } from './command-map.js';
import type { EditableSource, Item, RowMap, Source, TreeMap } from './data.js';
import type { Plugin, PluginName, Written } from './plugin.js';
import type { Shell } from './shell.js';
import type { Theme } from './theme.js';

/** Mount a live Atlas displaying the public commands of a `command-graph` engine or Map. Inspecting a command never executes it. */
export function createCommandAtlas(el: string | HTMLElement, source: Mappable, options?: CommandAtlasOptions): CommandAtlas;
/** Project a command engine or Map into grouped rows for headless layout or custom Views. Call `close()` to detach. */
export function fromCommands(source: Mappable, options?: CommandRows): CommandSource;
/** Mount a zoomable Atlas inside the given element or CSS selector. */
export function createAtlas(el: string | HTMLElement, o: AtlasOptions): Atlas;
/** Validate, freeze, and return a plugin definition. */
export function definePlugin<S extends object = object, const N extends PluginName = PluginName, const C extends Record<string, unknown> = Record<string, unknown>,
  const E extends Record<string, unknown> = Record<string, unknown>>(plugin: Written<S, N, C, E>): Plugin<S, N>;
/** Validate, freeze, and return a visual theme definition. */
export function defineTheme(theme: Theme): Theme;
/** Validate, freeze, and return a shell layout definition. */
export function defineShell(shell: Shell): Shell;
/** In-memory source supporting `get`, `locate`, `search`, and `watch` (all capabilities except `content` and `links`). */
type Full<T> = EditableSource<T> & Required<Pick<Source, 'get' | 'locate' | 'search' | 'watch'>>;
/** Create an editable Atlas data source from a flat list of records. */
export function fromRows<T>(rows: readonly T[], how?: RowMap<T>): Full<readonly T[]>;
/** Create an editable Atlas data source from a root node and its descendants. */
export function fromTree(root: Item): Full<Item>;
export function fromTree<T>(root: T, how: TreeMap<T>): Full<T>;
/** Create a source that loads child pages lazily on demand. */
export function fromPages(children: Source['children'], more?: Partial<Source>): Source;
/** Connect to a remote Atlas chunk server with optional bearer token and custom fetch implementation. */
export function fromServer(url: string, o?: { token?: string; fetch?: typeof fetch }): Source;
/** Default plugins loaded when `AtlasOptions.defaults` is omitted. */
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
