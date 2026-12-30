// What is in an open place: elements of the page. Decision 17 of docs/LIBRARY.md.
import type { Json, Size, Stop, Thing } from './data.js';
import type { PluginHost } from './plugin.js';

/** How a kind of thing opens */
export interface Open<S extends object = object> {
  /** the size it is best at, in px at type 1 */
  width: number;
  height: number;
  /** Preferred minimum. Triggers narrow rules when space runs out. */
  least?: readonly [width: number, height: number];
  /** what a drag or a wheel moves in it */
  scroll: 'none' | 'x' | 'y' | 'both';
  /** whether it has a scale of its own. A pinch in it then changes that, and not the map */
  zoom?: 'none' | 'x' | 'both';
  /** false: coming near it on a map, or a press there, goes to it like any folder. Only a command opens it */
  near?: boolean;
  /** A panel grows over the map without enlarging the map behind it. */
  panel?: boolean;
  /** Fills the box. It is called once, and the box stays the same element until `close`.
   * A drag that is the body's own calls `preventDefault` in `pointerdown` */
  mount(box: HTMLElement, thing: Thing, ctx: BodyHost<S>, was: { kept: Json | undefined }): Body | void;
}
/** All of it may be left out */
export interface Body {
  /** What is done with all of the thing, in the heading beside its name. It stays the same element */
  tools?: HTMLElement;
  /** The thing has other facts, or the plug-in's own state has changed: read `ctx.state` again. A command that this body ran
   * is told of here too, so there is one place that shows what is so */
  update?(thing: Thing): void;
  /** the box has another size. Go by this, never by the window */
  resize?(size: Size): void;
  /** At the start of a pinch. Return 'start' or 'both' to let the map take over. */
  atEdge?(axis: 'zoom'): 'start' | 'end' | 'both' | null;
  /** it is covered: stop every frame. Sound goes on */
  rest?(): void;
  wake?(): void;
  /** what its next `mount` should have, when it is put away */
  keep?(): Json;
  /** undo all that `mount` did */
  close?(): void;
}
export interface BodyHost<S extends object = object> extends PluginHost<S> {
  /** Says that this body has work that is not saved. It is not put away until the hold is let go */
  hold(why: string): Stop;
}
