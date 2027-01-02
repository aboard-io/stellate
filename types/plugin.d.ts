// Plugin API for extending Zoom Atlas with kinds, layouts, lenses, overlays, commands, views, and shells.
import type { Atlas } from './atlas.js';
import type { Open } from './body.js';
import type { AnyEffect, Command, Context, Effect, Schema } from './command.js';
import type { Content, Size, Stop, Thing } from './data.js';
import type { Fault } from './fault.js';
import type { Given, Hint } from './graph.js';
import type { Pen } from './pen.js';
import type { Place, Shell } from './shell.js';
import type { Sheet } from './sheet.js';
import type { OwnColor, Paint, Rule } from './theme.js';

/** Namespaced plugin identifier in `owner/name` format. */
export type PluginName = `${string}/${string}`;
/** Kinds live in the global namespace; commands, settings, colors, views, lenses, shells, and layouts
 * are namespaced under `owner/name:<localName>`. `S` is the plugin's private JSON state slice. */
export interface Plugin<S extends object = object, N extends string = PluginName> {
  name: N;
  version: string;
  api: 1;
  about: string;
  /** Plugin names that must be registered before this plugin. */
  needs?: readonly string[];
  /** Existing qualified names this plugin explicitly overrides (e.g. `'zoom-atlas/files:table'`). */
  replaces?: readonly string[];
  /** Custom color tokens exposed to themes under `color.own`. */
  tokens?: { color?: Record<string, OwnColor> };
  words?: Record<string, string>;
  rules?: readonly Rule[];
  settings?: Record<string, Setting>;
  /** Initial plugin state as plain JSON. Modified only through commands. */
  state?: S;
  kinds?: Record<string, Kind<S>>;
  layouts?: Record<string, Layout>;
  lenses?: Record<string, Lens>;
  overlays?: Record<string, Overlay<S>>;
  commands?: Record<string, Command<S, unknown>>;
  effects?: Record<string, AnyEffect>;
  /** Context-sensitive next-step hints consumed by `createHelp`. */
  hints?(ctx: Context<S>): readonly Hint[];
  views?: Record<string, View<S>>;
  shells?: Record<string, Shell>;
  /** Setup hook for timers, listeners, or sockets. Return a cleanup function. */
  start?(host: PluginHost<S>): void | Stop;
}
/** Plugin authoring type that infers command and effect argument types from `state` and `input` schemas. */
export type Written<S extends object, N extends string, C, E> = Omit<Plugin<S, N>, 'commands' | 'effects'> & {
  commands?: { [K in keyof C]: Command<S, Taken<C[K]>, Taken<C[K], false>, C[K]> & { input?: Schema } };
  effects?: { [K in keyof E]: Omit<Effect<Taken<E[K]>>, 'input'> & { input?: E[K] & Schema } };
};
/** Infer input types from a JSON Schema, applying defaults unless `Filled` is `false`. */
export type Taken<S, Filled extends boolean = true> = Schema extends S ? {} : Given<S, Filled>;
export type Setting = { doc: string; address?: boolean } & (
  | { type: 'boolean'; default: boolean }
  | { type: 'number'; default: number; least?: number; most?: number }
  | { type: 'text'; default: string }
  | { type: 'choice'; default: string; choices: readonly [string, ...string[]] }
);

/** Scoped subset of the Atlas API exposed to plugins (excludes `destroy`, `update`, and `ask`). */
export interface PluginHost<S extends object = object> extends Pick<Atlas,
  'run' | 'can' | 'go' | 'thing' | 'data' | 'menu' | 'on' | 'place' | 'chosen'> {
  /** This plugin's current read-only state slice. */
  readonly state: Readonly<S>;
  /** Read a plugin setting, or `undefined` if not declared. */
  setting(name: string): Setting['default'] | undefined;
  /** Resolve a theme token to its current `#rrggbb` color string. Re-query after the `theme` event. */
  paint(token: Paint): string;
  /** Trigger redraw of previews and overlays when external data changed without a command. */
  changed(): void;
  fault(what: Fault | Error): void;
}

/** Semantic category used by shells when routing unknown kinds. */
export type Is = 'thing' | 'list' | 'tool' | 'editor' | 'form';
/** Automatic kind-matching rules. Explicit `item.kind` always wins; otherwise the last matching rule wins. */
export interface Match {
  /** Required property names on `item.data`. */
  data?: readonly string[];
  /** Filename suffixes such as `'.csv'`. */
  ends?: readonly string[];
}
/** Definition of how an item kind is labeled, spoken, previewed, and opened. */
export interface Kind<S extends object = object> {
  name: string | readonly [one: string, many: string];
  color?: string;
  /** SVG path string defined on a 24 × 24 viewBox. */
  sign?: string;
  is?: Is;
  match?: Match;
  /** Concise accessible summary (put the primary fact first). */
  say?(thing: Thing): string;
  /** Return a structured `Sheet` rendered across all sizes and themes, or `null`. */
  read?(content: Content | null, thing: Thing): Sheet | null;
  /** Custom progressive-detail drawing callbacks. Missing tiers fall back to the next smaller tier. */
  draw?: { glance?(pen: Pen, thing: Thing): void; face?(pen: Pen, thing: Thing): void; page?(pen: Pen, thing: Thing): void };
  /** When `true`, renders the drawing edge-to-edge without an overlaid title label (still announced to screen readers). */
  bare?: boolean;
  open?: Open<S>;
}

export type Quad = readonly [x: number, y: number, w: number, h: number];
/** What a layout gave the last time for the same parent, and for what. */
export interface Laid {
  readonly things: readonly Thing[];
  readonly box: Size;
  readonly quads: readonly Quad[];
}
/** Pure deterministic spatial layout algorithm. */
export interface Layout {
  name: string;
  fits(things: readonly Thing[]): boolean;
  /**
   * Compute bounding boxes `[x, y, w, h]` for up to 200 items in input order. `of` is the parent item.
   * `was` is this layout's previous result for that parent, or `null`: read it to keep things where people last saw them.
   */
  place(things: readonly Thing[], box: Size, of: Thing | null, was?: Laid | null): readonly Quad[];
  /** `'keep'` preserves exact coordinates without grouping small items (for tables, timelines, or plans). */
  small?: 'gather' | 'keep';
  /** For root `'keep'` layouts, height expressed in multiples of viewport height (>= 1). */
  tall?(things: readonly Thing[]): number;
  /** Sticky row/column headers for `'keep'` layouts. */
  heads?(things: readonly Thing[], box: Size, of: Thing | null): readonly Head[];
}
export interface Head {
  name: string;
  at: Quad;
  /** Viewport edge this header sticks to. */
  side: 'top' | 'left';
  align?: 'start' | 'end';
  /** Target item ID when clicked (defaults to the container item). */
  id?: string;
  /** Open the target item on click instead of only focusing it. */
  opens?: boolean;
  /** Toggle horizontal zoom to the range `[x, w]` on click. */
  fills?: readonly [x: number, w: number];
  /** Highlight predicate polled per frame (e.g. active track or row). */
  on?: () => boolean;
  /** Optional swatch color displayed beside the header label. */
  color?: string;
}
/** Data-driven color mapping evaluated once per item (never per frame). */
export interface Lens {
  name: string;
  /** Normalized value in `[0, 1]`, or `null` when unavailable. */
  value(thing: Thing): number | null;
  ramp: readonly [Paint, Paint, ...Paint[]];
  ends: readonly [least: string, most: string];
  say(thing: Thing): string;
}
/** Visual overlay layer positioned cleanly without obscuring item labels. */
export interface Overlay<S extends object = object> {
  marks(ctx: Context<S>): readonly Mark[];
  /** Summary label for marks rolled up onto a collapsed parent container. */
  roll?(count: number): string;
  /** Directed edges connecting visible items. `level()` is polled per frame during animation. */
  joins?(ctx: Context<S>): readonly Join[];
  /** Per-frame overlay drawing in CSS px at text scale 1. Return `true` to request another frame. */
  live?(pen: Pen, at: LiveAt): boolean | void;
  /** Same as `live()`, layered above sticky row/column headers (e.g. a timeline ruler). */
  ruler?(pen: Pen, at: LiveAt): boolean | void;
  /** Interactive HTML controls overlaid directly on items while nothing is open. Return `true` to keep animating. */
  controls?(box: HTMLElement, at: LiveAt): boolean | void;
}
export interface Join {
  from: string;
  to: string;
  color: string;
  /** Relative stroke weight in `[0, 1]`. */
  much?: number;
  /** Render dimly behind primary links. */
  faint?: boolean;
  /** Bidirectional/general routing with an arrowhead, avoiding obstacles. */
  any?: boolean;
  /** Route beneath intervening items and enter the target from below. */
  under?: boolean;
  /** Live flow intensity in `[0, 1]`. */
  level?(): number;
}
export interface LiveAt {
  /** Current screen bounds for an item, or `null` if off-screen. */
  of(id: string): { x: number; y: number; w: number; h: number } | null;
  w: number;
  h: number;
}
export interface Mark {
  /** Target item ID. */
  on: string;
  say: string;
  text?: string;
  sign?: string;
  ink?: Paint;
}
/** Custom View rendered inside a shell region (separate from map-placed `CommandView`). */
export interface View<S extends object = object> {
  name: string;
  mount(box: HTMLElement, host: PluginHost<S>): { show(place: Place): void; resize?(size: Size): void; close(): void };
}
