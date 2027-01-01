// Lifecycle and interface for open View bodies rendered in DOM elements.
import type { Json, Size, Stop, Thing } from './data.js';
import type { PluginHost } from './plugin.js';

/** Configuration describing how a kind opens into a live View body. */
export interface Open<S extends object = object> {
  /** Preferred width in CSS px at text scale 1. */
  width: number;
  height: number;
  /** Preferred minimum dimensions. Triggers shell `narrow` rules when unavailable. */
  least?: readonly [width: number, height: number];
  /** Axes scrolled internally by this body. */
  scroll: 'none' | 'x' | 'y' | 'both';
  /** Axes with internal zoom. Pinches affect the body instead of the Atlas until its edge is reached. */
  zoom?: 'none' | 'x' | 'both';
  /** Set `false` to prevent zooming or clicking on the map from auto-opening this View (commands can still open it). */
  near?: boolean;
  /** When `true`, renders as an overlay panel without zooming the underlying map. */
  panel?: boolean;
  /** Mount the View body once into `box` (the element persists until `close()`).
   * Call `preventDefault()` in `pointerdown` to claim a drag gesture. */
  mount(box: HTMLElement, thing: Thing, ctx: BodyHost<S>, was: { kept: Json | undefined }): Body | void;
}
/** Optional lifecycle hooks returned by `Open.mount()`. */
export interface Body {
  /** Optional toolbar element placed beside the View title. */
  tools?: HTMLElement;
  /** Called when the item's data or plugin state changes (including after commands run by this body). */
  update?(thing: Thing): void;
  /** Called when the container box resizes. Lay out relative to `size`, not the browser window. */
  resize?(size: Size): void;
  /** Called at the start of a pinch gesture. Return `'start'` or `'both'` to hand zoom control back to the Atlas. */
  atEdge?(axis: 'zoom'): 'start' | 'end' | 'both' | null;
  /** Called when covered or hidden: pause animation loops, while keeping audio playing if active. */
  rest?(): void;
  wake?(): void;
  /** Return serializable UI state (scroll offset, local zoom) to preserve across unmount/remount. */
  keep?(): Json;
  /** Clean up listeners, timers, and resources created in `mount()`. */
  close?(): void;
}
export interface BodyHost<S extends object = object> extends PluginHost<S> {
  /** Mark this View as having unsaved changes so it is not evicted until the returned release function is called. */
  hold(why: string): Stop;
}
