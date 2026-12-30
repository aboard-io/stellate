// zoom-atlas/earth: a map of the earth and a line of time beside it, whose commands are a part of any command graph (docs/ZUI-EARTH.md).
import type { Json, Motion, Part } from './graph.js';

/** The middle of the window on a square of 1 by 1 that is all of the earth, 2^z pixels wide */
export interface Eye { x: number; y: number; z: number }
export interface Win { w: number; h: number }
/** (no interface, so that it is JSON: a hand's places are) */
export type XY = { x: number; y: number };
export interface Box { x: number; y: number; w: number; h: number }
export interface Spot extends XY { worth: number }
/** a mark in pixels */
export interface Round extends XY { r: number; worth: number }
export interface Gathered { least: number; step: number; up: Int32Array[]; from: Float64Array }
/** `of`: the spot it stands at. `best`: the weightiest thing in it, which is at the spot `at` */
export interface Mark { of: number; n: number; best: number; at: number }

export function onMap(lon: number, lat: number): [number, number];
export function onEarth(x: number, y: number): [number, number];
export function least(win: Win): number;
export function hold(e: Eye, win: Win): Eye;
export function along(e: Eye, dx: number, dy: number, win: Win): Eye;
export function closer(e: Eye, by: number, p: XY | null, win: Win): Eye;
/** all of these in the window */
export function about(l: XY[], win: Win, most?: number): Eye;
export function seenAt(e: Eye, win: Win, x: number, y: number): XY;
export function under(e: Eye, win: Win, p: XY): XY;
/** Which places stand together, from how close: by nothing but that. The weightiest stands for what is about it */
export function gather(l: ArrayLike<Spot> & Iterable<Spot, unknown, unknown>, o?: { apart?: number; least?: number; most?: number; step?: number }): Gathered;
export function together(g: Gathered, z: number): Int32Array;
export function tally(up: Int32Array, things: { at: ArrayLike<number>; worth: ArrayLike<number> }, a: number, b: number, keep?: ((i: number) => boolean) | null, more?: Iterable<number, unknown, unknown>): Mark[];
/** how wide a mark of so many is, from its middle */
export function round(n: number): number;
/** which have their name beside them, at the right (1) or the left (-1) */
export function named(l: Round[], size: Win & { gap?: number }): Array<1 | -1 | 0>;

/** which have room for a card, that lies over no other mark, name or card: at its right (1) or left (-1), or under it (2). `high`: how high the card of one is */
export function opening(l: Round[], names: Array<1 | -1 | 0>, high: (i: number) => number, o: { w: number; name: Win & { gap?: number }; under?: boolean }): Array<1 | -1 | 2 | 0>;

export interface EarthState { eye: Eye | null; softly: boolean; held: boolean; at: number; long: number; plays: boolean; open: string | null }
/** What the page knows. Time is any number that grows: years, or places on a strip of them */
export interface EarthLook {
  win: Win; begin: number; end: number;
  /** the shortest and the longest stretch of time that is seen at once */ short: number; long: number;
  /** what time it is, though it goes on by itself */ at: number;
  has(id: string): boolean; spot(id: string): XY | null; spots(): XY[];
}
/** What it is made of. W: the world as the engine gives it. Without a word of it, its `earth` is what is looked at */
export interface EarthPartOptions<N extends string = 'earth', W = { readonly earth: EarthLook }> { name?: N; look(world: W): EarthLook; state?: Partial<EarthState>; /** other keys, by command. null: none */ keys?: Record<string, string | readonly string[] | null> }
export function earthPart<W = { readonly earth: EarthLook }>(o: EarthPartOptions<'earth', W>): Part<EarthState, 'earth'>;
export function earthPart<const N extends string, W = { readonly earth: EarthLook }>(o: EarthPartOptions<N, W> & { name: N }): Part<EarthState, N>;
/** Asks for a command of the part, by its short name */
export type EarthRun = (id: string, args?: Json) => unknown;
export interface Seen { id: string; x: number; y: number; n: number; worth: number; color: string }
export type EarthPlace = { mark: string } | XY;
export interface Touch extends XY { timeStamp?: number; pointerType?: string }
export interface EarthGround {
  box(): Box; place(p: XY): EarthPlace; point(q: EarthPlace): XY | null; tap(q: EarthPlace): void;
  down(e: Touch): void; move(e: Touch): void; up(e: Touch): void; lift(e: Touch): boolean; let(): void; readonly moving: boolean; scroll(x: number, y: number): void; pinch(by: number, p: XY, soft?: boolean): void;
}
export interface EarthGroundOptions { box(): Box; eye(): Eye; marks(): Array<{ id: string; x: number; y: number; r: number }>; coarse?(): boolean; run: EarthRun }
export function earthGround(o: EarthGroundOptions): EarthGround;
/** What writes down what a pointer does, such as command-graph's hand with a page round it */
export interface EarthPointer { lasts(kind: string, m: () => Motion, more: () => Partial<Motion> & { travel?: number }, rest?: number): void; end(kind?: string): void; drop(kind: string): void; saw<T>(m: Motion, f: () => T): T }
/** M: a mark, with whatever else the page has put on it for `words` and `whole` */
export interface EarthOptions<M extends Seen = Seen> {
  state(): Readonly<EarthState>; run: EarthRun; ended(): void;
  marks(z: number, at: number, long: number): M[]; words(m: M): { over: string; title: string };
  pointer?: EarthPointer; name?: string; rests?(): void; went?(at: number, long: number): void;
  /** the room for a name */ size?: Win;
  /** Close to it, all of a mark stands open beside it: this puts that into `el`, and says false while it is not known yet. It is asked at every frame, so it does nothing when nothing changed */
  whole?(m: M, el: HTMLElement): boolean;
}
export interface EarthView<M extends Seen = Seen> {
  wake(): void; ground: EarthGround; readonly at: number; readonly eye: Eye | null; win(): Win; until(v: number): void; /** those in the window that have a name */ named(): M[]; /** and that stand open, or would if they were known */ opens(): M[]; jump(): void; close(): void;
}
export function mountEarth<M extends Seen>(el: HTMLElement, o: EarthOptions<M>): EarthView<M>;
export interface SliderOptions {
  state(): Readonly<EarthState>; run: EarthRun; range(): { begin: number; end: number }; bars(n: number, begin: number, end: number): ArrayLike<number>;
  ticks(wide: number): Array<{ v: number; name: string }>; say(at: number, long: number): string; label: string; pointer?: EarthPointer; name?: string;
}
export interface SliderView { draw(at: number, long: number): void; ground: { box(): Box; place(q: XY): { at: number }; point(q: { at: number }): XY; down(q: XY): void; move(q: XY): void; up(q: XY): void; scroll(x: number, y: number): void }; close(): void }
export function mountSlider(el: HTMLElement, o: SliderOptions): SliderView;
