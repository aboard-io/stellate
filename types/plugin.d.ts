// What can be added. The built-in things are added by the same door. Decisions 2, 14, 17 and 21 of docs/LIBRARY.md.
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

/** whose it is, a stroke, and what it is */
export type PluginName = `${string}/${string}`;
/** Kinds are global. Other names are local. For example, `done` in acme/review is `acme/review:done` outside. S: its state */
export interface Plugin<S extends object = object, N extends string = PluginName> {
  name: N;
  version: string;
  api: 1;
  about: string;
  /** plug-ins that must come before it */
  needs?: readonly string[];
  /** what it takes the place of: `zoom-atlas/files:table`. Taking a name that is not said here is a fault */
  replaces?: readonly string[];
  /** its own colors, each with what it is for. A theme may change them, in `color.own` */
  tokens?: { color?: Record<string, OwnColor> };
  words?: Record<string, string>;
  rules?: readonly Rule[];
  settings?: Record<string, Setting>;
  /** what its own state is at first: plain JSON. Only its commands change it */
  state?: S;
  kinds?: Record<string, Kind<S>>;
  layouts?: Record<string, Layout>;
  lenses?: Record<string, Lens>;
  overlays?: Record<string, Overlay<S>>;
  commands?: Record<string, Command<S, unknown>>;
  effects?: Record<string, AnyEffect>;
  /** what it would do as things stand, best first, each with why (`createHelp`) */
  hints?(ctx: Context<S>): readonly Hint[];
  views?: Record<string, View<S>>;
  shells?: Record<string, Shell>;
  /** only for what lives: timers, sockets, listeners. It gives back how to end them */
  start?(host: PluginHost<S>): void | Stop;
}
/** A plug-in as it is written. The state of its commands, and what each command and effect takes, come from `state` and `input`:
 * nothing is declared twice, and a slip is told before anything runs. C: the schemas of its commands. E: those of its effects */
export type Written<S extends object, N extends string, C, E> = Omit<Plugin<S, N>, 'commands' | 'effects'> & {
  commands?: { [K in keyof C]: Command<S, Taken<C[K]>, Taken<C[K], false>, C[K]> & { input?: Schema } };
  effects?: { [K in keyof E]: Omit<Effect<Taken<E[K]>>, 'input'> & { input?: E[K] & Schema } };
};
/** what a schema lets through. Without one, nothing. Without Filled it is what may be given: a name with a `default` may then be left out */
export type Taken<S, Filled extends boolean = true> = Schema extends S ? {} : Given<S, Filled>;
export type Setting = { doc: string; address?: boolean } & (
  | { type: 'boolean'; default: boolean }
  | { type: 'number'; default: number; least?: number; most?: number }
  | { type: 'text'; default: string }
  | { type: 'choice'; default: string; choices: readonly [string, ...string[]] }
);

/** What a plug-in may do. It is less than the atlas: it cannot end it, change its options or ask a question */
export interface PluginHost<S extends object = object> extends Pick<Atlas,
  'run' | 'can' | 'go' | 'thing' | 'data' | 'menu' | 'on' | 'place' | 'chosen'> {
  /** the plug-in's own state, as in a command */
  readonly state: Readonly<S>;
  /** one of the plug-in's settings. undefined: it has none of this name */
  setting(name: string): Setting['default'] | undefined;
  /** the color of a token now, as '#rrggbb', for a canvas of your own. The event `theme` says when to ask again */
  paint(token: Paint): string;
  /** says that pictures or marks must be made again, though no thing and no state has changed */
  changed(): void;
  fault(what: Fault | Error): void;
}

/** What a shell goes by when it does not know the kind */
export type Is = 'thing' | 'list' | 'tool' | 'editor' | 'form';
/** A kind that is named on the thing beats a match, and the last match wins. All that is said must fit */
export interface Match {
  /** names that its data must have */
  data?: readonly string[];
  /** ends of its name: '.csv' */
  ends?: readonly string[];
}
/** Describe how a plug-in identifies, labels and presents a kind of item. */
export interface Kind<S extends object = object> {
  name: string | readonly [one: string, many: string];
  color?: string;
  /** an SVG path, drawn as a line in a square of 24 */
  sign?: string;
  is?: Is;
  match?: Match;
  /** what a person hears who cannot see it: a few words, the main fact first */
  say?(thing: Thing): string;
  /** a sheet, which the library sets at every size. null: this one has none */
  read?(content: Content | null, thing: Thing): Sheet | null;
  /** or marks of your own. A level that is missing uses the one before */
  draw?: { glance?(pen: Pen, thing: Thing): void; face?(pen: Pen, thing: Thing): void; page?(pen: Pen, thing: Thing): void };
  /** its picture is all there is of it: from edge to edge and at any size, with no name written on it. The name is still said */
  bare?: boolean;
  open?: Open<S>;
}

export type Quad = readonly [x: number, y: number, w: number, h: number];
/** Numbers in, numbers out, and the same answer each time */
export interface Layout {
  name: string;
  fits(things: readonly Thing[]): boolean;
  /** never more than 200 things. Each gets a box, in the same order. `of` is the thing they are in */
  place(things: readonly Thing[], box: Size, of: Thing | null): readonly Quad[];
  /** 'keep': where a box is means something, as in a table or on a scale. Each stays where it was put, to the last px, and is never
   * gathered with others however small it is. The layout has the whole box, and leaves the room for names itself (`heads`) */
  small?: 'gather' | 'keep';
  /** for the layout of everything, where it keeps: how many windows high all of it is, 1 or more. It is then as wide as the
   * window from the start, and one goes down it as down a page. Without this all of it is in the window at once */
  tall?(things: readonly Thing[]): number;
  /** the names of rows and columns, for a layout that keeps. They stay in sight at the edge of the window while what they
   * are of is in sight. `of` is the thing they are in */
  heads?(things: readonly Thing[], box: Size, of: Thing | null): readonly Head[];
}
export interface Head {
  name: string;
  at: Quad;
  /** the edge that it is held at */
  side: 'top' | 'left';
  /** where in its box the name is: at its start, unless this says its end */
  align?: 'start' | 'end';
  /** the thing that a press goes to. Without it, the one that the layout is of */
  id?: string;
  /** a press opens that thing, and does not only go to it */
  opens?: boolean;
  /** a press makes this much of the box fill the width of the window, from x and so wide, and the next press shows all again */
  fills?: readonly [x: number, w: number];
  /** whether its row or column is the one that is at work: its name then stands on a tint of its color. Asked at each frame */
  on?: () => boolean;
  /** a color beside the name, such as that of its row */
  color?: string;
}
/** Colors things by a number. It is asked once a thing, never once a frame */
export interface Lens {
  name: string;
  /** 0 to 1, or null for what has none */
  value(thing: Thing): number | null;
  ramp: readonly [Paint, Paint, ...Paint[]];
  ends: readonly [least: string, most: string];
  say(thing: Thing): string;
}
/** Marks on things. It says what; the map finds room, counts what is in closed things and keeps off names */
export interface Overlay<S extends object = object> {
  marks(ctx: Context<S>): readonly Mark[];
  /** what a closed thing says of the marks in it */
  roll?(count: number): string;
  /** what feeds what: lines from the right side of one thing to the left side of another. They are asked for again when the
   * things or the state change, and `level` at each frame that is drawn */
  joins?(ctx: Context<S>): readonly Join[];
  /** drawn over the map at each frame, in px of the window at type 1. `true` asks for the next frame too. Keep it small */
  live?(pen: Pen, at: LiveAt): boolean | void;
  /** the same, and also over the names of rows and columns that are held at the edge of the window: a ruler along the top */
  ruler?(pen: Pen, at: LiveAt): boolean | void;
  /** controls that can be used in things where they are, without opening them. `box` is empty at first, lies over the map and is
   * the plug-in's own; what it puts there it places at each frame, by the same px. A finger on one of them is its own, and with a
   * second finger the map is zoomed. It is hidden while something opens. `true` asks for the next frame too */
  controls?(box: HTMLElement, at: LiveAt): boolean | void;
}
export interface Join {
  from: string;
  to: string;
  color: string;
  /** how much goes that way, 0 to 1: how thick the line is */
  much?: number;
  /** it is there, and steps back behind the others */
  faint?: boolean;
  /** it goes whichever way the other thing is, with a point at its end, and round what stands between, or behind it */
  any?: boolean;
  /** along the gap beside what it comes from, under whatever stands between, and in at the foot of where it goes */
  under?: boolean;
  /** what goes through it now, 0 to 1 */
  level?(): number;
}
export interface LiveAt {
  /** where a thing is now, or null when it is not seen */
  of(id: string): { x: number; y: number; w: number; h: number } | null;
  w: number;
  h: number;
}
export interface Mark {
  /** the id of a thing */
  on: string;
  say: string;
  text?: string;
  sign?: string;
  ink?: Paint;
}
/** Another way to look at the same things, for a region of a shell */
export interface View<S extends object = object> {
  name: string;
  mount(box: HTMLElement, host: PluginHost<S>): { show(place: Place): void; resize?(size: Size): void; close(): void };
}
