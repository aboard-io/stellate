// What the drawing takes: the marks of the scene and of a pen, which are Op in ../../index.d.ts. Every target draws all.
import type { Op } from '../../index.js';

export type Mark = Op;

/** What the drawing needs of a look: the colors by name, and the fonts and sizes. All of it may be left out */
export interface DrawLook {
  paints?: Readonly<Record<string, string>>;
  type?: {
    text?: string;
    code?: string;
    steps?: readonly number[];
    line?: number;
    weight?: Partial<Record<'heading' | 'opens' | 'leaf' | 'note', number>>;
  };
}
/** how wide words are at size 1. Weight 0 is the font of code */
export type Measure = (text: string, weight: number) => number;
/** What draws lists: gl.js makes one for a canvas, WebGL or not */
export interface Drawer {
  readonly stats: Stats;
  measure: Measure;
  /** same: so many of the first marks are those of the last time, in a window that is the same. They are drawn once, and what
   * comes after them is drawn over a picture of them: for what moves over a map that stands still */
  draw(list: readonly Mark[], width: number, height: number, ground?: string, same?: number): void;
  /** Colors go to the table and nothing else is made again. With other fonts every letter is, and what was measured is wrong */
  look(look: DrawLook): void;
  close(): void;
}
export interface Stats {
  kind: 'webgl2' | 'canvas';
  /** of the last frame */
  calls: number; rects: number; glyphs: number;
  /** what went to the graphics processor for the last frame: marks, letters, colors */
  bytes: { marks: number; letters: number; paints: number };
  /** in bytes, of what is held there */
  memory: { letters: number; colored: number; pictures: number; marks: number; sheet: number };
  /** how often the context was lost, and how often the fonts changed what words measure */
  lost: number; fonts: number;
}
export interface DrawerOptions {
  /** there is more to draw: a picture has come, or a font */
  woke?: () => void;
  /** what was measured before is wrong now, for another font is there */
  measured?: () => void;
  /** no WebGL */
  plain?: boolean;
  look?: DrawLook;
}
