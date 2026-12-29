// Stellate 88 — Audio Visuals TypeScript Contract (MIT)
/** SVG markup for the effect plot, the current overlay data and the plot’s horizontal and vertical bounds in pixels. */
export interface EffectPictureResult {
  html: string;
  now: any;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** Send a test signal through a processor and measure the output. Use a separate engine for measurement so a live performance can continue undisturbed. */
export declare const FxMeasure: {
  measure(engine: { call(cmd: string, ...args: any[]): any; process(n: number): [Float32Array, Float32Array] }, job: any): any;
  kindOf(unit: any): string;
  round(v: number): number;
  KINDS: any;
  ECHO_BEATS: any;
  RATE_BEATS: any;
};

/** Render measurements as effect plots. Use `draw` to generate markup for a fixed size or `view` to create a browser element. */
export declare const FxPictures: {
  view(opts: any): HTMLElement;
  draw(data: any, width: number, height: number, opts?: { color?: string }): EffectPictureResult;
  ready(): Promise<void>;
  kindOf(unit: any): string;
  snapped: any;
};

/** Draw hand-lettered controls, paths, panels and diagrams as SVG. Reuse a seed to keep the same strokes across redraws. */
export declare const Sketch: {
  esc(s: any): string;
  f1(v: number): string;
  seededRng(seed: number): () => number;
  freehandLineD(x1: number, y1: number, x2: number, y2: number, seed?: number): string;
  crookedBoxPaths(corners: Array<[number, number]>, seed?: number, cls?: string, ghostCls?: string, fillCls?: string): string;
  sketchCircleD(cx: number, cy: number, r: number, seed?: number): string;
  handWrite(str: string, x: number, y: number, opts?: any): string;
  woodCheek(x: number, y: number, w: number, h: number, seed?: number): string;
  whiteoutSvg(x: number, y: number, w: number, h: number, text: string, opts?: any): string;
  crossoutSvg(x: number, y: number, wrong: string, right: string, opts?: any): string;
  tapeSvg(x: number, y: number, w?: number, h?: number, angle?: number, seed?: number): string;
  arrowSvg(x1: number, y1: number, cx: number, cy: number, x2: number, y2: number, color?: string, seed?: number): string;
  compilePage(spec: Record<string, any>, state?: Record<string, any>): string;
};

/** Draw data from `FxMeasure.measure` at a width and height in pixels. The result includes markup and coordinates for overlays. */
export declare function drawEffectPicture(data: any, width: number, height: number, opts?: { color?: string }): EffectPictureResult;
/** Choose the plot for a processor from its type and settings. An unrecognized processor falls back to the hits display. */
export declare function effectKindOf(unit: any): string;
/** Render a complete sketch page as an SVG string. Supply the current control state to redraw the same layout with new values. */
export declare function compileSketchPage(spec: Record<string, any>, state?: Record<string, any>): string;
/** Draw a label at the supplied coordinates as SVG paths, so the lettering stays consistent without an installed font. */
export declare function handWrite(text: string, x: number, y: number, opts?: any): string;
