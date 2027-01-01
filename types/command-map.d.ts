// Declarations for mounting a command-graph Map and its Views inside Zoom Atlas.
import type { CommandMap, CommandMapOptions, CommandMapSource, MapItem, MapViewPlan, selectCommands } from './graph.js';
import type { Atlas, AtlasOptions } from './atlas.js';
import type { Body, BodyHost, Open } from './body.js';
import type { Json, Source, Thing } from './data.js';
import type { Kind } from './plugin.js';

export type Mappable = (CommandMap & { readonly viewPlan?: readonly MapViewPlan[] }) | CommandMapSource;
/** An addressable View over a subset of the Map. Its `key` remains stable across edits and localization. */
export interface CommandView {
  key: string;
  label: string;
  tip?: string;
  group?: string;
  /** Placement keys or a filter predicate. Omit to include the entire Map. */
  select?: Parameters<typeof selectCommands>[1];
  /** Optional small, pure projection of extra state exposed to the preview and View as `thing.data.state`. */
  observe?(items: readonly MapItem[]): Json;
  /** Custom map preview renderer, live editor mount, or both. */
  draw?: Kind['draw'];
  sign?: string;
  width?: number;
  height?: number;
  scroll?: Open['scroll'];
  /** For Views with internal zoom, implement `Body.atEdge('zoom')` to hand off gestures at the boundary. */
  zoom?: Open['zoom'];
  /** Set `false` to zoom past this View without automatically entering it. */
  near?: boolean;
  mount?(box: HTMLElement, map: CommandMap, host: BodyHost, was: { kept: Json | undefined; thing: Thing }): Body | void;
}
export interface CommandRows extends CommandMapOptions {
  /** Custom View renderers attached by role name. Unmatched roles use the default generated form. */
  renderers?: Readonly<Record<string, Omit<CommandView, 'key' | 'label' | 'tip' | 'select'>>>;
  /** Explicit Views overriding a compiled `viewPlan`. If both are omitted, each command gets its own place. */
  views?: readonly CommandView[];
  /** Override the item kind for single-command entries when `views` is omitted. */
  kind?(item: MapItem): string | undefined;
}
export interface CommandViews {
  readonly commandMap: CommandMap;
  /** Resolved Views shared by both the live Atlas and headless source. */
  readonly commandViews: readonly CommandView[] | undefined;
  /** Return the live scoped `CommandMap` passed to a View's renderer. Works headlessly in Node. */
  commandView(key: string): CommandMap | undefined;
}
export type CommandSource = Source & Required<Pick<Source, 'get' | 'locate' | 'search' | 'watch'>> & CommandViews & {
  /** Detach subscriptions from the source engine (the engine remains owned by the caller). */
  close(): void;
};
export type CommandAtlasOptions = Omit<AtlasOptions, 'data'> & CommandRows;
export interface CommandAtlas extends Atlas, CommandViews {}
