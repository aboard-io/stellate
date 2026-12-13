// PAINT's palette, colour cycling and the TV's graphics (docs/STELLATE88.md 43.18): ui/os/app/paint-palette.js (the
// maths, the panels' state and the commands) and ui/os/hires/pages/v-paint-palette.js (the panels' drawing, the guides
// over the canvas, the preview's clock), beside ui/types/paint.d.ts.

/** the pure maths (os/app/paint-palette.js; module.exports in node): colours are 12-bit, 0xRGB */
interface PaintPalMaths {
  /** a colour's red, green and blue, 0..15 each */
  guns(c: number): number[];
  rgb12(r: number, g: number, b: number): number;
  /** a colour with one gun (0 red, 1 green, 2 blue) set */
  withGun(c: number, k: number, v: number): number;
  /** SPREAD: a new palette, the entries a..b (either way round) a ramp between their ends' colours */
  spread(pal: number[], a: number, b: number): number[];
  /** SWAP's pixels: indexes a and b exchanged */
  swapPx(px: Uint8Array, a: number, b: number): Uint8Array;
  /** the GREYS palette */
  greys(): number[];
  /** legal colours: the limits of Y + C and Y - C */
  HI: number; LO: number;
  /** a colour's luma Y and chroma C (R, G, B 0..1) */
  yc(c: number): [number, number];
  legal(c: number): boolean;
  /** the indexes of a palette's illegal colours */
  illegal(pal: number[]): number[];
  /** MAKE SAFE: a colour pulled toward its grey until legal (a legal one as it is) */
  safe(c: number): number;
  safePal(pal: number[]): number[];
  /** colour cycling, the chip's rule: a new palette, the ranges turned by the seconds or the beats */
  cyclePal(pal: number[], cycles: Partial<VidCycle>[] | null | undefined, seconds: number, beats: number): number[];
  cycleAt(pal: number[], cycles: Partial<VidCycle>[] | null | undefined, t: number, fps: number, tempo: number): number[];
  cycleBy(pal: number[], cycles: Partial<VidCycle>[] | null | undefined, stepsOf: (rate: number, beat: boolean) => number): number[];
  /** twitter: the step in luma (white 15,000) and the run that make a row flicker */
  TW_STEP: number; TW_RUN: number;
  /** each entry's luma, 299 R + 587 G + 114 B */
  lumas(pal: number[]): Int32Array;
  /** the runs of a frame that twitter: [y, x0, x1] each */
  twitter(px: ArrayLike<number>, w: number, h: number, pal: number[], step?: number, run?: number): number[][];
}
/** CYCLE's screen state (U.paint.opt.CYCLE): the preview on, the cycle shown */
interface PaintCycleUi { preview: number; sel: number; ramp?: number }
/** TV's screen state (U.paint.opt.TV): the twitter guide on */
interface PaintTvUi { twitter: number }
interface PaintApi {
  palMaths: PaintPalMaths;
  cyclePal: PaintPalMaths['cyclePal']; cycleAt: PaintPalMaths['cycleAt']; spread: PaintPalMaths['spread']; legal: PaintPalMaths['legal']; illegal: PaintPalMaths['illegal'];
  safe: PaintPalMaths['safe']; safePal: PaintPalMaths['safePal']; twitter: PaintPalMaths['twitter'];
  rampCycle(a: number, b: number): VidCycle;
  cycleUi(): PaintCycleUi;
  tvUi(): PaintTvUi;
  /** the safe areas' choices (U.paint.guides) and the ready-made palettes */
  GUIDES: string[]; READY: string[];
  readyPal(i: number): number[];
  /** the slot's picture's palette and cycles (an empty slot's: a new picture's) */
  palOf(s: Song): number[];
  cyclesOf(s: Song): VidCycle[];
  /** cycles a picture has at most; a cycle's settings, and each one's [label, tip, choices or null] */
  CYCLES: number; CYCLE_KEYS: string[];
  cycleKey(k: string): [string, string, string[] | null] | null;
  /** the ops of a palette, of the cycles, of SWAP (an empty slot made a picture first, but by SWAP) */
  palOps(s: Song, pal: number[], slot?: number): Op[];
  cycleOps(s: Song, list: Partial<VidCycle>[]): Op[];
  swapOps(s: Song, a: number, b: number): Op[];
}
interface S88ScreenApi {
  /** the rows that twitter in the frame shown (the TWITTER guide's, kept while the frame and the palette are) */
  paintTwitter?(): number[][];
}
