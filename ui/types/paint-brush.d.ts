// PAINT's brush you pick up and the colour picker (docs/STELLATE88.md 43.18): ui/os/app/paint-brush.js's
// members of window.S88App.paint, beside ui/types/paint.d.ts.

/** the brush changes: each a new brush from the one given (never written to) */
interface PaintBrushOps {
  flipX(br: RasterBrush): RasterBrush;
  flipY(br: RasterBrush): RasterBrush;
  /** a quarter turn clockwise */
  turn(br: RasterBrush): RasterBrush;
  double(br: RasterBrush): RasterBrush;
  /** each two by two one pixel: its first that is not the key */
  halve(br: RasterBrush): RasterBrush;
  /** every pixel but the key in colour c */
  colour(br: RasterBrush, c: number): RasterBrush;
  /** grown a pixel each side, the key pixels beside the shape in colour c */
  outline(br: RasterBrush, c: number): RasterBrush;
}
interface PaintApi {
  /** a brush's side at most */
  BRUSH_MAX: number;
  /** where the pointer holds a brush: the middle, then the corners clockwise from the top left */
  HOLDS: string[];
  /** the brush with its handle at a place of PAINT.HOLDS */
  holdAt(br: RasterBrush, at: number): RasterBrush;
  /** the place the brush picked up is held by */
  hold(): number;
  brushOps: PaintBrushOps;
}
