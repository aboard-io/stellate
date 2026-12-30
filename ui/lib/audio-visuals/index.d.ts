// Stellate 88 — Audio Visuals TypeScript Contract (MIT)

/** Processor descriptor inspected by FxMeasure and FxPictures. */
export interface EffectUnitDescriptor {
  readonly type: string;
  readonly kind?: string;
  readonly id?: string;
  readonly p: readonly number[];
  readonly bpm?: number;
  readonly mode?: number;
}

/** Measured DSP response data passed to FxPictures.draw. */
export interface EffectMeasurement {
  readonly kind: string;
  readonly points?: readonly number[];
  readonly curve?: readonly number[];
  readonly db?: readonly number[];
  readonly freqs?: readonly number[];
  readonly taps?: readonly { readonly t: number; readonly g: number; readonly pan?: number }[];
  readonly sr?: number;
}

/** Options for rendering an interactive effect plot element. */
export interface EffectPictureViewOptions {
  readonly id: string;
  song(): { bpm: number; key?: number; scale?: string };
  get(): EffectUnitDescriptor | null;
  put(index: number, value: number, merge: string, label: string): void;
  readonly color?: string;
}

/** SVG markup for the effect plot, the current overlay data and the plot’s horizontal and vertical bounds in pixels. */
export interface EffectPictureResult {
  readonly html: string;
  readonly now: EffectMeasurement | null;
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
}

/** Options for hand-lettered SVG text. */
export interface HandWriteOptions {
  readonly size?: number;
  readonly color?: string;
  readonly strokeWidth?: number;
  readonly seed?: number;
  readonly align?: 'left' | 'center' | 'right';
}

/** Declarative Sketch panel specification. */
export interface SketchPageSpec {
  readonly width?: number;
  readonly height?: number;
  readonly title?: string;
  readonly seed?: number;
  readonly controls?: readonly { readonly id?: string; readonly kind?: string; readonly label?: string; readonly x?: number; readonly y?: number }[];
}

/** Control state passed to Sketch.compilePage / compileSketchPage. */
export interface SketchPageState {
  readonly params?: Readonly<Record<string, number | string | boolean>>;
  readonly bars?: Readonly<Record<string, readonly number[]>>;
  readonly steps?: Readonly<Record<string, readonly (number | boolean)[]>>;
  readonly rockers?: Readonly<Record<string, number | boolean | string>>;
  readonly xys?: Readonly<Record<string, { readonly x: number; readonly y: number }>>;
  readonly matrices?: Readonly<Record<string, Readonly<Record<string, number | boolean>>>>;
}

/** Send a test signal through a processor and measure the output. Use a separate engine for measurement so a live performance can continue undisturbed. */
export declare const FxMeasure: {
  measure(
    engine: { call(cmd: string, ...args: readonly unknown[]): unknown; process(n: number): readonly [Float32Array, Float32Array] },
    job: EffectUnitDescriptor
  ): EffectMeasurement;
  kindOf(unit: EffectUnitDescriptor): string;
  round(unit: EffectUnitDescriptor): number;
  readonly KINDS: readonly string[];
  readonly ECHO_BEATS: readonly number[];
  readonly RATE_BEATS: readonly number[];
};

/** Render measurements as effect plots. Use `draw` to generate markup for a fixed size or `view` to create a browser element. */
export declare const FxPictures: {
  view(opts: EffectPictureViewOptions): HTMLElement;
  draw(data: EffectMeasurement, width: number, height: number, opts?: { readonly color?: string }): EffectPictureResult;
  ready(): Promise<void>;
  kindOf(unit: EffectUnitDescriptor): string;
};

/** Draw hand-lettered controls, paths, panels and diagrams as SVG. Reuse a seed to keep the same strokes across redraws. */
export declare const Sketch: {
  esc(s: string | number): string;
  f1(v: number): string;
  seededRng(seed: number): () => number;
  freehandLineD(x1: number, y1: number, x2: number, y2: number, seed?: number): string;
  crookedBoxPaths(corners: readonly (readonly [number, number])[], seed?: number, cls?: string, ghostCls?: string, fillCls?: string): string;
  sketchCircleD(cx: number, cy: number, r: number, seed?: number): string;
  handWrite(str: string, x: number, y: number, opts?: HandWriteOptions): string;
  woodCheek(x: number, y: number, w: number, h: number, seed?: number): string;
  whiteoutSvg(x: number, y: number, w: number, h: number, text: string, opts?: HandWriteOptions): string;
  crossoutSvg(x: number, y: number, wrong: string, right: string, opts?: HandWriteOptions): string;
  tapeSvg(x: number, y: number, w?: number, h?: number, angle?: number, seed?: number): string;
  arrowSvg(x1: number, y1: number, cx: number, cy: number, x2: number, y2: number, color?: string, seed?: number): string;
  compilePage(spec: SketchPageSpec, state?: SketchPageState): string;
};

/** Draw data from `FxMeasure.measure` at a width and height in pixels. The result includes markup and coordinates for overlays. */
export declare function drawEffectPicture(data: EffectMeasurement, width: number, height: number, opts?: { readonly color?: string }): EffectPictureResult;
/** Choose the plot for a processor from its type and settings. An unrecognized processor falls back to the hits display. */
export declare function effectKindOf(unit: EffectUnitDescriptor): string;
/** Render a complete sketch page as an SVG string. Supply the current control state to redraw the same layout with new values. */
export declare function compileSketchPage(spec: SketchPageSpec, state?: SketchPageState): string;
/** Draw a label at the supplied coordinates as SVG paths, so the lettering stays consistent without an installed font. */
export declare function handWrite(text: string, x: number, y: number, opts?: HandWriteOptions): string;
