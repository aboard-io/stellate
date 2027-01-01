// Renderer-agnostic drawing API implemented by WebGL, Canvas, SVG, and text backends.
import type { Thing } from './data.js';
import type { Sheet } from './sheet.js';
import type { Paint, TextSize, Weight } from './theme.js';

/** Size tier for progressive detail rendering, from smallest to largest. */
export type Level = 'name' | 'glance' | 'face' | 'page' | 'open';
/** Pure deterministic draw callback (no clocks, randomness, or I/O). */
export type Draw = (pen: Pen, thing: Thing) => void;

/** Text styling options. Defaults to `text`, `leaf`, and `ink`. */
export interface TextLook {
  size?: TextSize;
  weight?: Weight;
  ink?: Paint;
  /** Maximum width in px; overflowing text truncates with an ellipsis between characters. */
  most?: number;
  /** Alignment within `most`, or anchor relative to `x` when `most` is omitted. */
  align?: 'start' | 'center' | 'centre' | 'end';
}
/** Coordinates are CSS px at text scale 1 from the top-left corner. Drawing is clipped to `[0, w] × [0, h]`. */
export interface Pen {
  readonly w: number;
  readonly h: number;
  rect(x: number, y: number, w: number, h: number,
    o?: { fill?: Paint; edge?: Paint; width?: number; corner?: number }): void;
  /** Polyline coordinates `[x0, y0, x1, y1, ...]`. */
  line(points: readonly number[], o?: { ink?: Paint; width?: number }): void;
  /** Single line of text clipped at `most`. `y` is the top edge. Returns rendered width. */
  text(words: string, x: number, y: number, o?: TextLook): number;
  /** Wrapped text limited to `rows` lines. Returns rendered height. */
  wrap(words: string, x: number, y: number, w: number, rows: number, o?: TextLook): number;
  /** Draw a registered kind or built-in icon. */
  sign(name: string, x: number, y: number, size: number, ink?: Paint): void;
  /** Draw an image centered inside the box. Optional `until` shows a low-res placeholder while loading. */
  image(src: string, x: number, y: number, w: number, h: number, say: string, until?: string): void;
  sheet(sheet: Sheet, x: number, y: number, w: number, h: number): void;
  /** Measure text width at text scale 1. */
  measure(words: string, o?: TextLook): number;
  /** Render the default kind drawing this callback overrides (counts toward the draw budget). */
  base(): void;
}
