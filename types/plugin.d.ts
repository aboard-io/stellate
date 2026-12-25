// What can be added. The built-in things are added by the same door. Decisions 2, 14, 17 and 21 of docs/LIBRARY.md.
import type { Atlas } from './atlas.js';
import type { Open } from './body.js';
import type { Command, Context, Effect } from './command.js';
import type { Content, Size, Stop, Thing } from './data.js';
import type { Fault } from './fault.js';
import type { Draw } from './pen.js';
import type { Place, Shell } from './shell.js';
import type { Sheet } from './sheet.js';
import type { OwnColor, Paint, Rule } from './theme.js';

/** Kinds are global. Other names are local. For example, `done` in acme/review is `acme/review:done` outside */
export interface Plugin<S = any> {
  name: `${string}/${string}`;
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
  kinds?: Record<string, Kind>;
  layouts?: Record<string, Layout>;
  lenses?: Record<string, Lens>;
  overlays?: Record<string, Overlay<S>>;
  commands?: Record<string, Command<S>>;
  effects?: Record<string, Effect>;
  views?: Record<string, View<S>>;
  shells?: Record<string, Shell>;
  /** only for what lives: timers, sockets, listeners. It gives back how to end them */
  start?(host: PluginHost<S>): void | Stop;
}
export type Setting = { doc: string; address?: boolean } & (
  | { type: 'boolean'; default: boolean }
  | { type: 'number'; default: number; least?: number; most?: number }
  | { type: 'text'; default: string }
  | { type: 'choice'; default: string; choices: readonly [string, ...string[]] }
);

/** What a plug-in may do. It is less than the atlas: it cannot end it, change its options or ask a question */
export interface PluginHost<S = any> extends Pick<Atlas,
  'run' | 'can' | 'go' | 'thing' | 'data' | 'menu' | 'on' | 'place' | 'chosen'> {
  /** the plug-in's own state, as in a command */
  readonly state: Readonly<S>;
  setting(name: string): any;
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
export interface Kind {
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
  draw?: { glance?: Draw; face?: Draw; page?: Draw };
  open?: Open;
}

export type Quad = readonly [x: number, y: number, w: number, h: number];
/** Numbers in, numbers out, and the same answer each time */
export interface Layout {
  name: string;
  fits(things: readonly Thing[]): boolean;
  /** never more than 200 things. Each gets a box, in the same order */
  place(things: readonly Thing[], box: Size): readonly Quad[];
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
export interface Overlay<S = any> {
  marks(ctx: Context<S>): readonly Mark[];
  /** what a closed thing says of the marks in it */
  roll?(count: number): string;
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
export interface View<S = any> {
  name: string;
  mount(box: HTMLElement, host: PluginHost<S>): { show(place: Place): void; resize?(size: Size): void; close(): void };
}
