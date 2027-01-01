// Declarative Shell layout definitions governing how Views and layers are arranged.
import type { Json, Thing } from './data.js';
import type { Is } from './plugin.js';

/** Grid track size in scaled px, flexible remainder (`'*'`), or standard toolbar height (`'auto'`). */
export type Track = number | '*' | 'auto';
/** Declarative layout of regions, overlay layers, and item routes surrounding the Atlas. */
export interface Shell {
  name: string;
  about?: string;
  /** CSS-grid-like area names defining rows and columns. */
  area: readonly string[];
  columns: readonly Track[];
  rows: readonly Track[];
  /** Persistent regions always mounted in the shell. */
  regions: Record<string, Region>;
  /** Overlay layers activated when a route targets them. */
  layers?: Record<string, Layer>;
  /** Routing rules deciding where opened items appear (first match wins). */
  routes: readonly Route[];
  /** Responsive fallbacks applied when viewport space shrinks (restored automatically when space returns). */
  narrow?: readonly Narrow[];
}
export interface Region {
  /** Pinned item ID (`''` means root). */
  shows?: string;
  /** Track the selected item or its nearest ancestor of the given kind. */
  follows?: { kind: string };
  /** Automatic tab source for this region. */
  tabs?: 'children' | 'siblings' | readonly string[];
  /** Show this region only while an item is open inside it. */
  opened?: boolean;
  /** View renderer name (`'map'`, `'list'`, `'bar'`, or a qualified plugin View). Defaults to the item's own body. */
  view?: string;
  head?: boolean;
  /** Allow users to resize this region by dragging. */
  drag?: boolean;
  folds?: boolean;
  key?: string;
}
export interface Layer {
  /** Region name(s) or `'window'` covered by this layer. */
  over: string | readonly string[];
  size: 'all' | 'half' | 'body';
  /** Entrance animation origin (`'place'` zooms from the item's bounds; `'end'` slides from the edge). */
  from?: 'place' | 'end';
  side?: 'end' | 'bottom';
  shade?: boolean;
  outside?: 'close';
  /** Maximum simultaneously mounted items in this layer. */
  holds?: number;
  tabs?: 'siblings';
}
export interface Route { id?: string; kind?: string; is?: Is; to: string }
/** Responsive collapse or shell-switch rule triggered by viewport width/height (in px at text scale 1). */
export interface Narrow {
  under?: number;
  lower?: number;
  fold?: readonly string[];
  shell?: string;
}
/** Current shell layout state (persisted independently per shell name). */
export interface ShellNow {
  /** Active shell name after applying `narrow` rules. `name` is the user-requested shell. */
  readonly effective: string;
  readonly name: string;
  readonly folded: readonly string[];
  readonly sizes: Readonly<Record<string, number>>;
  readonly tabs: Readonly<Record<string, string>>;
}

/** Addressable navigation location synced to the URL hash. */
export interface Place {
  /** Focused item ID, or frontmost open item ID. */
  readonly id: string;
  readonly open: boolean;
  /** Additional open background item IDs. */
  readonly with: readonly string[];
}
export interface OpenPlace {
  readonly id: string;
  /** ID of the open View that launched this one, if any. */
  readonly by: string | null;
  /** Focus restoration target when this View closes. */
  readonly returnTo: { readonly place: string | null; readonly control: string | null };
}
/** Blocking modal prompt. Pressing Escape selects `safe`. */
export interface Question { readonly text: string; readonly answers: readonly string[]; readonly safe: string }
/** Shell-independent Atlas state snapshot. */
export interface State {
  readonly chosen: string | null;
  /** Frontmost open View with focus. */
  readonly front: string | null;
  readonly open: readonly OpenPlace[];
  readonly asked: Question | null;
  readonly settings: Readonly<Record<string, Json>>;
  /** Map presentation state (scope, lens, focus mode), shared across shells and undoable. */
  readonly look: Readonly<Record<string, Json>>;
  /** Private plugin state slices keyed by plugin name. */
  readonly plugins: Readonly<Record<string, Json>>;
}
/** Visible item with computed viewport coordinates in CSS px. */
export interface Placed {
  readonly thing: Thing;
  readonly x: number; readonly y: number; readonly w: number; readonly h: number;
  readonly depth: number;
}
