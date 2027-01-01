// zoom-atlas/earth: geographic map and timeline component packaged as a command-graph part (docs/ZUI-EARTH.md).
import type { Json, Motion, Part } from './graph.js';

/** Viewport center on a normalized 1×1 Mercator world scaled to `2^z` pixels wide. */
export interface Eye { x: number; y: number; z: number }
export interface Win { w: number; h: number }
/** Plain JSON coordinate pair used as a domain place for `createHand`. */
export type XY = { x: number; y: number };
export interface Box { x: number; y: number; w: number; h: number }
export interface Spot extends XY { worth: number }
/** Marker positioned in screen pixels. */
export interface Round extends XY { r: number; worth: number }
export interface Gathered { least: number; step: number; up: Int32Array[]; from: Float64Array }
/** Clustered marker: `of` is its anchor spot index; `best` is the highest-weight item located at `at`. */
export interface Mark { of: number; n: number; best: number; at: number }

export function onMap(lon: number, lat: number): [number, number];
export function onEarth(x: number, y: number): [number, number];
export function least(win: Win): number;
export function hold(e: Eye, win: Win): Eye;
export function along(e: Eye, dx: number, dy: number, win: Win): Eye;
export function closer(e: Eye, by: number, p: XY | null, win: Win): Eye;
/** Compute a viewport framing all given points. */
export function about(l: XY[], win: Win, most?: number): Eye;
export function seenAt(e: Eye, win: Win, x: number, y: number): XY;
export function under(e: Eye, win: Win, p: XY): XY;
/** Precompute zoom-level marker clusters based solely on zoom scale. Higher-weight markers anchor each cluster. */
export function gather(l: ArrayLike<Spot> & Iterable<Spot, unknown, unknown>, o?: { apart?: number; least?: number; most?: number; step?: number }): Gathered;
export function together(g: Gathered, z: number): Int32Array;
export function tally(up: Int32Array, things: { at: ArrayLike<number>; worth: ArrayLike<number> }, a: number, b: number, keep?: ((i: number) => boolean) | null, more?: Iterable<number, unknown, unknown>): Mark[];
/** Marker radius in pixels for a cluster of `n` items. */
export function round(n: number): number;
/** Assign non-overlapping label sides: `1` (right), `-1` (left), or `0` (hidden). */
export function named(l: Round[], size: Win & { gap?: number }): Array<1 | -1 | 0>;

/** Compute which markers have room for an expanded detail card without overlapping other markers, labels, or cards:
 * `1` (right), `-1` (left), `2` (below), or `0` (collapsed). `high` returns the card height for marker `i`. */
export function opening(l: Round[], names: Array<1 | -1 | 0>, high: (i: number) => number, o: { w: number; name: Win & { gap?: number }; under?: boolean }): Array<1 | -1 | 2 | 0>;

export interface EarthState { eye: Eye | null; softly: boolean; held: boolean; at: number; long: number; plays: boolean; open: string | null }
/** Host viewport and time-range context provided to `earthPart`. Time can be any monotonically increasing number. */
export interface EarthLook {
  win: Win; begin: number; end: number;
  /** Minimum and maximum visible time spans. */ short: number; long: number;
  /** Current timeline position. */ at: number;
  has(id: string): boolean; spot(id: string): XY | null; spots(): XY[];
}
/** Configuration for `earthPart`. Defaults to reading `world.earth`. */
export interface EarthPartOptions<N extends string = 'earth', W = { readonly earth: EarthLook }> { name?: N; look(world: W): EarthLook; state?: Partial<EarthState>; /** Shortcut overrides per command. Pass `null` to unbind. */ keys?: Record<string, string | readonly string[] | null> }
export function earthPart<W = { readonly earth: EarthLook }>(o: EarthPartOptions<'earth', W>): Part<EarthState, 'earth'>;
export function earthPart<const N extends string, W = { readonly earth: EarthLook }>(o: EarthPartOptions<N, W> & { name: N }): Part<EarthState, N>;
/** Invoke an earth command by its short name. */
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
/** Adapter recording live pointer motions (compatible with `command-graph`'s `createHand`). */
export interface EarthPointer { lasts(kind: string, m: () => Motion, more: () => Partial<Motion> & { travel?: number }, rest?: number): void; end(kind?: string): void; drop(kind: string): void; saw<T>(m: Motion, f: () => T): T }
/** Options for `mountEarth`. `M` extends `Seen` with host fields consumed by `words` and `whole`. */
export interface EarthOptions<M extends Seen = Seen> {
  state(): Readonly<EarthState>; run: EarthRun; ended(): void;
  marks(z: number, at: number, long: number): M[]; words(m: M): { over: string; title: string };
  pointer?: EarthPointer; name?: string; rests?(): void; went?(at: number, long: number): void;
  /** Label bounding size. */ size?: Win;
  /** Populate an expanded detail card in `el`. Return `false` while data is still loading. Called each frame, so no-op when unchanged. */
  whole?(m: M, el: HTMLElement): boolean;
}
export interface EarthView<M extends Seen = Seen> {
  wake(): void; ground: EarthGround; readonly at: number; readonly eye: Eye | null; win(): Win; until(v: number): void; /** Currently labeled markers in view. */ named(): M[]; /** Markers displaying (or eligible to display) expanded detail cards. */ opens(): M[]; jump(): void; close(): void;
}
export function mountEarth<M extends Seen>(el: HTMLElement, o: EarthOptions<M>): EarthView<M>;
export interface SliderOptions {
  state(): Readonly<EarthState>; run: EarthRun; range(): { begin: number; end: number }; bars(n: number, begin: number, end: number): ArrayLike<number>;
  ticks(wide: number): Array<{ v: number; name: string }>; say(at: number, long: number): string; label: string; pointer?: EarthPointer; name?: string;
}
export interface SliderView { draw(at: number, long: number): void; ground: { box(): Box; place(q: XY): { at: number }; point(q: { at: number }): XY; down(q: XY): void; move(q: XY): void; up(q: XY): void; scroll(x: number, y: number): void }; close(): void }
export function mountSlider(el: HTMLElement, o: SliderOptions): SliderView;
