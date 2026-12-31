// PAINT's TEXT: words in the type ROM's faces, outlined and shadowed (docs/STELLATE88.md 43.18): its types, beside
// ui/types/paint.d.ts. The model and commands: ui/os/app/paint-text.js.

/** TEXT's settings: the words, the face (its place in vid.FONTS), the cap height, the outline's width and the shadow's
 * reach, in pixels */
interface PaintTextValues { words: string; face: number; size: number; outline: number; shadow: number }
/** window.S88App.paint.text */
interface PaintTextApi {
  /** letters at most */
  MAX: number;
  SIZES: { min: number; max: number; def: number };
  OUTLINE_MAX: number; SHADOW_MAX: number;
  /** the faces there are (the cartridge's while it is in) */
  faces(): string[];
  font(face: number): number;
  /** the words MAX letters */
  clean(s: unknown): string;
  get(): PaintTextValues;
  put(v: Partial<PaintTextValues>): void;
  /** the face cut to its letters, 1 where the coverage is at least half; null with no words or no chip */
  mask(v: PaintTextValues): { w: number; h: number; px: Uint8Array } | null;
  /** the words as a brush: the face in fg, outline and shadow in bg, its key neither */
  brush(fg: number, bg: number, v?: PaintTextValues): RasterBrush | null;
  /** how far the words run past the picture's right edge, in px (0: they fit) */
  over(v?: PaintTextValues): number;
  /** why there is nothing to set, in words ('' when there is) */
  why(v?: PaintTextValues): string;
}
interface PaintApi {
  font(name:string,size:number):string;
  letter(ctx:CanvasRenderingContext2D,name:string,text:string,x:number,y:number,size:number):void;
  text: PaintTextApi;
  /** the hook the screen fills from the chip: one line in a face at a cap height, as a coverage mask */
  typeset(font: number, size: number, s: string): { w: number; h: number; mask: Uint8Array; width: number } | null;
  /** whether typeset can now (the chip loaded) */
  canType(): boolean;
}
