import type { CommandMap, CommandMapOptions, CommandMapSource, MapItem, MapViewPlan, selectCommands } from './graph.js';
import type { Atlas, AtlasOptions } from './atlas.js';
import type { Body, BodyHost, Open } from './body.js';
import type { Json, Source, Thing } from './data.js';
import type { Kind } from './plugin.js';

export type Mappable = (CommandMap & { readonly viewPlan?: readonly MapViewPlan[] }) | CommandMapSource;
/** One addressable way to work on the app. The key survives edits and translation. */
export interface CommandView {
  key: string;
  label: string;
  tip?: string;
  group?: string;
  /** Placement keys or a predicate. Omit for the entire map. */
  select?: Parameters<typeof selectCommands>[1];
  /** Extra observable data, e.g. notes in the selected measure. Keep this small and side-effect free. */
  observe?(items: readonly MapItem[]): Json;
  /** Replace the preview, the live editor, or both. */
  draw?: Kind['draw'];
  sign?: string;
  width?: number;
  height?: number;
  scroll?: Open['scroll'];
  /** For an editor with local zoom, implement Body.atEdge('zoom'). */
  zoom?: Open['zoom'];
  /** Set false to allow zooming past this view without entering. */
  near?: boolean;
  mount?(box: HTMLElement, map: CommandMap, host: BodyHost, was: { kept: Json | undefined; thing: Thing }): Body | void;
}
export interface CommandRows extends CommandMapOptions {
  /** Attach presentation by role. Missing roles get the standard editor. */
  renderers?: Readonly<Record<string, Omit<CommandView, 'key' | 'label' | 'tip' | 'select'>>>;
  /** Explicit views replace the compiled plan. Without either each command gets a place. */
  views?: readonly CommandView[];
  /** Override a single-command kind when views are omitted. */
  kind?(item: MapItem): string | undefined;
}
export interface CommandViews {
  readonly commandMap: CommandMap;
  /** The resolved views used by both the page and the headless source. */
  readonly commandViews: readonly CommandView[] | undefined;
  /** The same live subset handed to the view's renderer. Available without a page. */
  commandView(key: string): CommandMap | undefined;
}
export type CommandSource = Source & Required<Pick<Source, 'get' | 'locate' | 'search' | 'watch'>> & CommandViews & {
  /** Stop following the engine. The engine belongs to the caller. */
  close(): void;
};
export type CommandAtlasOptions = Omit<AtlasOptions, 'data'> & CommandRows;
export interface CommandAtlas extends Atlas, CommandViews {}
