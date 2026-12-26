// The pen: marks that WebGL, a canvas, SVG and text all draw.
import type { Thing } from './data.js';
import type { Sheet } from './sheet.js';
import type { Paint, TextSize, Weight } from './theme.js';

/** How much room a picture has, from the least */
export type Level = 'name' | 'glance' | 'face' | 'page' | 'open';
/** The same marks for the same thing, always: no clock, no chance, nothing asked for */
export type Draw = (pen: Pen, thing: Thing) => void;

/** How words are set. Without anything: `text`, `leaf` and `ink` */
export interface TextLook {
  size?: TextSize;
  weight?: Weight;
  ink?: Paint;
  /** px. What is longer is cut between whole characters, with an ellipsis */
  most?: number;
  /** where the words are in `most`, from x. Without `most`, whether x is their start, their middle or their end */
  align?: 'start' | 'center' | 'centre' | 'end';
}
/** All numbers are px at type 1, from the top left. What is outside `w` and `h` is cut off */
export interface Pen {
  readonly w: number;
  readonly h: number;
  rect(x: number, y: number, w: number, h: number,
    o?: { fill?: Paint; edge?: Paint; width?: number; corner?: number }): void;
  /** through x, y, x, y… */
  line(points: readonly number[], o?: { ink?: Paint; width?: number }): void;
  /** one line of words, cut at `most`. y is its top. Gives its width */
  text(words: string, x: number, y: number, o?: TextLook): number;
  /** words in lines, at most `rows` of them. Gives the height */
  wrap(words: string, x: number, y: number, w: number, rows: number, o?: TextLook): number;
  /** a sign that a kind or the library has */
  sign(name: string, x: number, y: number, size: number, ink?: Paint): void;
  /** a picture by its address, whole, in the middle of the box. until: one that is shown there while this one is still loading, such
   * as the same picture smaller */
  image(src: string, x: number, y: number, w: number, h: number, say: string, until?: string): void;
  sheet(sheet: Sheet, x: number, y: number, w: number, h: number): void;
  /** how wide words are */
  measure(words: string, o?: TextLook): number;
  /** the picture of the kind that this one replaces. It counts in this one's budget, and is cut to the same box */
  base(): void;
}
