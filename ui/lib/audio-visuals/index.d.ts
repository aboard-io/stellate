// Stellate 88 — Audio Visuals TypeScript Contract (GPL-3.0-or-later)
export interface EffectPictureResult {
  html: string;
  now: any;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

export declare const FxMeasure: {
  measure(engine: { call(cmd: string, ...args: any[]): any; process(n: number): [Float32Array, Float32Array] }, job: any): any;
  kindOf(unit: any): string;
  round(v: number): number;
  KINDS: any;
  ECHO_BEATS: any;
  RATE_BEATS: any;
};

export declare const FxPictures: {
  view(opts: any): HTMLElement;
  draw(data: any, width: number, height: number, opts?: { color?: string }): EffectPictureResult;
  ready(): Promise<void>;
  kindOf(unit: any): string;
  snapped: any;
};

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

export declare function drawEffectPicture(data: any, width: number, height: number, opts?: { color?: string }): EffectPictureResult;
export declare function effectKindOf(unit: any): string;
export declare function compileSketchPage(spec: Record<string, any>, state?: Record<string, any>): string;
export declare function handWrite(text: string, x: number, y: number, opts?: any): string;
