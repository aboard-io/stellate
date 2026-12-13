// PAINT, the VSE-88's paint program (docs/STELLATE88.md 43.18): the raster (ui/os/app/raster.js), the DVE's maths
// (ui/os/app/dve.js), the program's model and commands (ui/os/app/paint.js) and its view (ui/os/hires/pages/v-paint.js).

/** a bitmap of palette indexes, a row after another */
interface RasterBitmap { w: number; h: number; px: Uint8Array }
/** a brush: a bitmap with a handle (the pixel under the pointer) and a key (the index it leaves out; -1 none) */
interface RasterBrush extends RasterBitmap { ox: number; oy: number; key: number }
/** R.stamp's draw modes */
type RasterMode = 'COLOUR' | 'MATTE' | 'REPLACE' | string;
/** window.S88Raster */
interface S88RasterApi {
  make(w: number, h: number, c?: number): RasterBitmap;
  copy<T extends RasterBitmap>(b: T): RasterBitmap;
  inside(b: RasterBitmap, x: number, y: number): boolean;
  get(b: RasterBitmap, x: number, y: number): number;
  plot(b: RasterBitmap, x: number, y: number, c: number): void;
  hline(b: RasterBitmap, x0: number, x1: number, y: number, c: number): void;
  walk(x0: number, y0: number, x1: number, y1: number, f: (x: number, y: number) => void): void;
  line(b: RasterBitmap, x0: number, y0: number, x1: number, y1: number, c: number): void;
  box(b: RasterBitmap, x0: number, y0: number, x1: number, y1: number, c: number, fill?: boolean | number): void;
  spans(cx: number, cy: number, rx: number, ry: number, f: (y: number, xa: number, xb: number) => void): void;
  ellipse(b: RasterBitmap, cx: number, cy: number, rx: number, ry: number, c: number, fill?: boolean | number): void;
  flood(b: RasterBitmap, x: number, y: number, c: number): number;
  round(n: number): RasterBrush;
  square(n: number): RasterBrush;
  grab(b: RasterBitmap, x0: number, y0: number, x1: number, y1: number, key?: number): RasterBrush;
  stamp(b: RasterBitmap, br: RasterBrush, x: number, y: number, mode?: RasterMode, fg?: number): void;
  brushLine(b: RasterBitmap, br: RasterBrush, x0: number, y0: number, x1: number, y1: number, mode?: RasterMode, fg?: number): void;
  [k: string]: any;
}
declare var S88Raster: S88RasterApi;

/** a pose: the handle at (x, y) on the picture, z behind its plane, turned ax, ay, az (1024ths of a turn) */
interface DvePose { x: number; y: number; z?: number; ax?: number; ay?: number; az?: number }
/** the view and the drawing: the eye's distance, the perspective centre, the draw mode, the colour; a run of the palette a step */
interface DveOpts { eye?: number; cx?: number; cy?: number; mode?: RasterMode; fg?: number; ramp?: [number, number] }
/** a move (MOVE's requester): from (x, y), over n steps, by dx, dy, dz, turning ax, ay, az degrees; ease 0..3; cyclic;
 * trails (64: all); still (every step into one frame); from: the first frame */
interface DveMove { x: number; y: number; dx?: number; dy?: number; dz?: number; ax?: number; ay?: number; az?: number; n: number; ease?: number; cyc?: number; trails?: number; still?: number; from?: number }
/** window.S88Dve */
interface S88DveApi {
  Q: number; TURN: number; EYE: number; SIN: number[]; EASES: string[];
  sin(a: number): number; cos(a: number): number; deg(d: number): number;
  axes(ax: number, ay: number, az: number): { c1: number[]; c2: number[]; n: number[] };
  project(b: RasterBitmap, pose: DvePose, s: number, t: number, o?: DveOpts): number[] | null;
  stamp(b: RasterBitmap, br: RasterBrush, pose: DvePose, o?: DveOpts): number;
  ease(k: number, n: number, ease?: number, cyc?: number): number;
  poseAt(m: DveMove, k: number): Required<DvePose>;
  move(frames: RasterBitmap[], br: RasterBrush, m: DveMove, o?: DveOpts): number[];
  [k: string]: any;
}
declare var S88Dve: S88DveApi;

/** PAINT's screen state (U.paint) */
interface PaintUi { focus?: boolean; onion?: boolean; stencil?: number[]; slot: number; frame: number; tool: string; fg: number; bg: number; brush: number; mode: number; opt: Record<string, Record<string, any>>; zoom: number; zx: number; zy: number; guides: number; key: number; panel: string }
/** what a tool is given */
interface PaintTrail { x?: number; y?: number; travel: number; stamps: number }
interface PaintCtx { trail?: PaintTrail; sequence?: RasterBrush[]; fg: number; bg: number; brush: RasterBrush; mode: RasterMode; R: S88RasterApi; DV: S88DveApi; pal: number[]; opt: Record<string, any>; W: number; H: number; frame: number }
/** a tool: free (a piece at a time as the pointer moves), shape (again from the frame as it was) or click (on the press) */
interface PaintTool {
  key: string; name: string; icon: string; tip: string; order?: number; kind: 'free' | 'shape' | 'click'; cursor?: string;
  /** draws: the frame's pixels (a copy), the points, what it is given */
  apply?(bm: RasterBitmap, pts: number[][], o: PaintCtx): void;
  /** draws nothing: its own command, run on release with { pts }; and the band shown while it is dragged */
  cmd?: string; band?: 'box' | 'line';
  /** while the pointer rests, the view counts puffs on the last point (its third number), PUFF_MS apart, and draws them */
  hold?: boolean;
  /** its own settings (the TOOL panel): a number up to max, or a choice by place in list */
  opts?: PaintOpt[];
}
/** a tool's setting */
interface PaintOpt { key: string; label: string; tip: string; def: number; max: number; min?: number; list?: string[] }
/** a panel of the right side (its drawing: V.paintPanels[key]) */
interface PaintPanelSpec { key: string; name: string; tip: string; order?: number }
/** the canvas on the screen */
interface PaintView { x: number; y: number; w: number; h: number; scale: number; zx: number; zy: number; zoom: number; vw: number; vh: number }
/** a drawing over the canvas (the safe areas, a grid): shown while on() */
interface PaintOverlay { key: string; on(): boolean; draw(v: PaintView): void }
/** window.S88App.paint */
interface PaintApi {
  W: number; H: number; FRAME_BYTES: number;
  ui(): PaintUi;
  beatLabels: string[];
  defPal(): number[];
  clip(s: Song, slot: number): VidClip | null;
  frameOf(s: Song, slot: number, k: number): Uint8Array | null;
  frames(s: Song, slot: number): number;
  addresses(s: Song): number[];
  room(s: Song, n?: number): boolean;
  putOps(s: Song, slot: number, k: number, px: Uint8Array): Op[];
  putManyOps(s: Song, slot: number, px: Record<number, Uint8Array>): Op[];
  BRUSHES: [string, number, number][];
  builtin(i: number): RasterBrush;
  custom: RasterBrush | null;
  brushFrames: RasterBrush[];
  setCustom(br: RasterBrush | null, frames?: RasterBrush[]): void;
  brush(): RasterBrush;
  MODES: string[];
  modeName(): string;
  tools: PaintTool[];
  tool(t: PaintTool): PaintTool;
  toolOf(key: string): PaintTool | null;
  optsOf(key: string): Record<string, number>;
  palShown(c: Pick<VidClip, 'pal' | 'cycle'>): number[];
  ctx(s: Song, a?: CommandArgs): PaintCtx;
  protect(base: Uint8Array | null, pixels: Uint8Array): void;
  strokeOn(s: Song, a: CommandArgs): Uint8Array | null;
  panels: PaintPanelSpec[];
  panel(p: PaintPanelSpec): PaintPanelSpec;
  [k: string]: any;
}
/** the screen's part of PAINT (v-paint.js) */
interface S88ScreenApi {
  paintCanvas?(x: number, y: number, w: number, h: number): void;
  paintPanel?(x: number, y: number, w: number, h: number): void;
  paintPanels: Record<string, (x: number, y: number, w: number, h: number) => void>;
  paintOverlays: PaintOverlay[];
  hex12(c: number): Colour;
  paintAt(v: PaintView, p: number[]): number[];
  /** the canvas's colours as last made, RGBA (the tests': what a stroke under way shows) */
  paintShown?(): Uint8ClampedArray;
}
/** the screen's pieces LO-RES's PAINT rows draw too (v-paint-*.js) */
interface S88ScreenApi {
  /** MOVE's PLAY: the frame shown turned on by the clock while it plays */
  paintThumb(surface:RgbaCanvas,px:Uint8Array,pal:number[]):void;
  paintFilmstrip?(x: number, y: number, w: number, h: number): void;
  paintFrames?(x: number, y: number, w: number, h: number): void;
  /** a run of the palette, entries lo to hi, as a strip of its colours */
  paintStrip?(pal: number[], lo: number, hi: number, x: number, y: number, w: number, h: number): void;
  /** the brush's pixels as a picture in the picture's colours */
  paintBrushPic?(br: RasterBrush): RgbaCanvas | null;
  /** the words as TEXT will set them, shrunk to fit the box */
  paintTextPreview?(x: number, y: number, w: number, h: number): void;
}
