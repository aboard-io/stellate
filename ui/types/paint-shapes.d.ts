// PAINT's shape tools (ui/os/app/paint-shapes.js, docs/STELLATE88.md 43.18): the geometry the tools are made of, as
// A.paint.shapes (and module.exports in node), beside ui/types/paint.d.ts.

/** what a path is drawn with: the brush, the draw mode, the colour (a tool's PaintCtx is one) */
interface PaintInk { brush: RasterBrush; mode: RasterMode; fg: number; opt: Record<string, number> }
/** the area of one colour a press is on: its pixels' places in the frame, the box round them */
interface PaintArea { at: Int32Array; x0: number; y0: number; x1: number; y1: number }
/** A.paint.shapes: the shape tools' geometry, integers only. A path is a flat list x0, y0, x1, y1, ... of pixels */
interface PaintShapesApi {
  /** the whole square root, exact */
  isqrt(n: number): number;
  /** a 32-bit hash of four whole numbers (the airbrush's dots) */
  hash(a: number, b: number, c: number, d: number): number;
  /** the ordered dither's 4 x 4 thresholds, 0..15; bayer(x, y) a pixel's */
  BAYER: number[];
  bayer(x: number, y: number): number;
  /** the brush stamped at each pixel of a path */
  trace(bm: RasterBitmap, p: number[], o: PaintInk): void;
  linePath(x0: number, y0: number, x1: number, y1: number): number[];
  /** a path without its staircase corners */
  thin(p: number[]): number[];
  boxPath(x0: number, y0: number, x1: number, y1: number): number[];
  ovalPath(cx: number, cy: number, rx: number, ry: number): number[];
  /** the radii of an oval dragged from its middle by (dx, dy); tv: the circle round on a 4:3 television */
  ovalRadii(dx: number, dy: number, tv?: number): [number, number];
  /** CURVE: the quadratic from the first point to the last through the point farthest from the line between */
  curvePath(pts: number[][]): number[];
  /** SHAPE: the points closed and filled (even-odd), with their edges */
  polyFill(bm: RasterBitmap, pts: number[][], c: number): void;
  area(bm: RasterBitmap, x: number, y: number): PaintArea | null;
  dither(bm: RasterBitmap, x: number, y: number, fg: number, bg: number, level: number): void;
  /** GRADIENT's directions */
  DIRS: string[];
  gradient(bm: RasterBitmap, x: number, y: number, fg: number, n: number, dir: number, dither: number): void;
  sprayAt(bm: RasterBitmap, x: number, y: number, o: PaintInk, size: number, flow: number, puff?: number): void;
  /** a held spray: a puff every PUFF_MS, PUFFS at most at one place */
  PUFF_MS: number; PUFFS: number;
  spray(bm: RasterBitmap, pts: number[][], o: PaintInk): void;
  /** the tools, as PT.tool is given them */
  TOOLS: PaintTool[];
}
