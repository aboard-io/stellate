// Where places stand. A shell is data. Decisions 1, 7, 18 and 20 of docs/LIBRARY.md.
import type { Json, Thing } from './data.js';
import type { Is } from './plugin.js';

/** Scaled px, a share of the remainder, or a standard toolbar size */
export type Track = number | '*' | 'auto';
/** Layout and controls surrounding the atlas view. */
export interface Shell {
  name: string;
  about?: string;
  /** the names of the regions, as in a CSS grid */
  area: readonly string[];
  columns: readonly Track[];
  rows: readonly Track[];
  /** always there */
  regions: Record<string, Region>;
  /** there when a route sends something to them */
  layers?: Record<string, Layer>;
  /** where an opened place goes. The first that fits */
  routes: readonly Route[];
  /** what gives way when there is no room, in this order. When there is room again, all of it comes back */
  narrow?: readonly Narrow[];
}
export interface Region {
  /** the id of a place. '' is everything */
  shows?: string;
  /** it shows the chosen thing, or the nearest of this kind that the chosen one is in */
  follows?: { kind: string };
  /** the parts of what it shows, a list, or the parts beside the one that is open in it */
  tabs?: 'children' | 'siblings' | readonly string[];
  /** it is there only while something is open in it. Its row or column is a number */
  opened?: boolean;
  /** 'map', 'list', 'bar', or a plug-in's by its whole name. Without it, the place's own body */
  view?: string;
  head?: boolean;
  /** a person can change its size */
  drag?: boolean;
  folds?: boolean;
  key?: string;
}
export interface Layer {
  /** 'window', a region, or several that it covers together */
  over: string | readonly string[];
  size: 'all' | 'half' | 'body';
  /** where it comes from: the thing's own place, or an end */
  from?: 'place' | 'end';
  side?: 'end' | 'bottom';
  shade?: boolean;
  outside?: 'close';
  /** how many at once. The oldest rests */
  holds?: number;
  /** the parts beside the one that is open in it */
  tabs?: 'siblings';
}
export interface Route { id?: string; kind?: string; is?: Is; to: string }
/** `under` is px at type 1. It also comes when the bodies cannot have their `least` */
/** What gives way. One of `under` and `lower` is enough */
export interface Narrow {
  /** in a window narrower than this, in px at type 1 */
  under?: number;
  /** in a window lower than this, such as a phone on its side */
  lower?: number;
  fold?: readonly string[];
  shell?: string;
}
/** What a person has done to a shell. Each shell keeps its own */
export interface ShellNow {
  /** The visible shell after narrow rules. name is the requested shell. */
  readonly effective: string;
  readonly name: string;
  readonly folded: readonly string[];
  readonly sizes: Readonly<Record<string, number>>;
  readonly tabs: Readonly<Record<string, string>>;
}

/** What the address says */
export interface Place {
  /** what the eye is on, or what is open in front */
  readonly id: string;
  readonly open: boolean;
  /** the others that are open */
  readonly with: readonly string[];
}
export interface OpenPlace {
  readonly id: string;
  /** the open place that opened it */
  readonly by: string | null;
  /** where the focus goes when it closes */
  readonly returnTo: { readonly place: string | null; readonly control: string | null };
}
/** A question that must be answered before anything else */
export interface Question { readonly text: string; readonly answers: readonly string[]; readonly safe: string }
/** What is so, whichever shell shows it */
export interface State {
  readonly chosen: string | null;
  /** the open place with the focus */
  readonly front: string | null;
  readonly open: readonly OpenPlace[];
  readonly asked: Question | null;
  readonly settings: Readonly<Record<string, Json>>;
  /** what a map shows and how: a scope, a layer, one thing alone. It is the same in every shell, and can be taken back */
  readonly look: Readonly<Record<string, Json>>;
  /** each plug-in's own, by its name */
  readonly plugins: Readonly<Record<string, Json>>;
}
/** A thing as it is on the map now, in px of the window */
export interface Placed {
  readonly thing: Thing;
  readonly x: number; readonly y: number; readonly w: number; readonly h: number;
  readonly depth: number;
}
