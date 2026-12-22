// The toolkit's modules (ui/os/toolkit: kit.js S88K, gfx.js S88G and icons.js, text.js S88Text), for TypeScript's
// checker. Not loaded by the page.

// ======================================================================= shared shapes
/** a rectangle in logical pixels */
interface Rect { x: number; y: number; w: number; h: number }
/** a colour: a palette name (G.C's keys: 'ink', 'select', 't3') or '#rrggbb' */
type Colour = string;
/** the faces (G.FONTS); a name made at run time is taken too */
type FontName = 'ui' | 'big' | 'small' | 'label' | 'title' | 'head' | 'logo' | (string & {});
/** the display's look (G.look) */
type Look = 'pixel' | 'smooth';
/** the video modes (spec 13.6) */
type VideoMode = 'hires' | 'lores';
/** the pointers a region can ask for (icons.js G.POINTERS and the icon pack's) */
type CursorName = 'arrow' | 'finger' | 'beam' | 'ns' | 'ew' | 'hand' | 'grab' | 'grabbing' | 'cross' | 'pencil' | 'rotate' | 'bullseye' | 'no' | (string & {});
/** a label's alignment in its box */
type Align = 'left' | 'center' | 'right';
/** the modifier keys and button of a pointer event (a DOM event, or the platform's) */
interface PointerInfo { shiftKey?: boolean; altKey?: boolean; metaKey?: boolean; ctrlKey?: boolean; button?: number; pointerType?: string }
/** a key event (a DOM KeyboardEvent, or LO-RES's keyboard's) */
interface KeyInfo { key: string; shiftKey?: boolean; altKey?: boolean; metaKey?: boolean; ctrlKey?: boolean; preventDefault?(): void }
/** a picture G can draw */
type PictureSource = HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | ImageBitmap | OffscreenCanvas;

// ======================================================================= S88Text (text.js): the editor's model
/** what a field takes (T.clean) and how long it may be */
interface TextRules { multi?: boolean; upper?: boolean; filter?: RegExp | null; max?: number }
/** a step of a field's undo */
interface TextSnap { value: string; caret: number; anchor: number }
/** an editor: the value, the caret and the anchor (the selection is between them), the undo of the typing */
interface TextEd {
  value: string; caret: number; anchor: number;
  o: TextRules; multi: boolean;
  undo: TextSnap[]; redo: TextSnap[];
  /** what the last change was ('type', 'del', 'paste', 'move', ''): typing groups by it */
  kind: string;
  /** the column up and down keep, in pixels from the line's left */
  goal: number | null;
}
/** a line as laid out: s its first character, e past its last (a space it wrapped at included), end the last caret place on it */
interface TextLine { indent?: number; s: number; e: number; end: number }
/** a character's advance in pixels */
type CharWidth = (ch: string) => number;
/** what T.del deletes from the caret */
type TextUnit = 'char' | 'word' | 'line';
interface S88TextApi {
  /** the VDP-88's character ROM has the character */
  drawable(ch: string): boolean;
  /** text as a field takes it */
  clean(s: string | number | null | undefined, o?: TextRules): string;
  /** the index past the character at i (a surrogate pair is one) */
  next(v: string, i: number): number;
  prev(v: string, i: number): number;
  isWord(ch: string | undefined): boolean;
  wordLeft(v: string, i: number): number;
  wordRight(v: string, i: number): number;
  /** what a double-click takes: [from, to] */
  wordAt(v: string, i: number): [number, number];
  /** the paragraph at i: [from, to] */
  paraAt(v: string, i: number): [number, number];
  make(value: string, o?: TextRules): TextEd;
  max(ed: TextEd): number;
  range(ed: TextEd): [number, number];
  hasSel(ed: TextEd): boolean;
  selected(ed: TextEd): string;
  /** the selection replaced by text; false when nothing changed */
  insert(ed: TextEd, text: string, kind?: string): boolean;
  replaceRange(ed: TextEd, from: number, to: number, text: string, select?: boolean): boolean;
  erase(ed: TextEd, from: number, to: number, kind?: string): boolean;
  /** delete (back) or forward delete; lines: the layout, for a unit of 'line' */
  del(ed: TextEd, back: boolean, unit?: TextUnit, lines?: TextLine[]): boolean;
  goTo(ed: TextEd, i: number, extend?: boolean, keepGoal?: boolean): void;
  select(ed: TextEd, a: number, b: number): void;
  selectAll(ed: TextEd): void;
  undo(ed: TextEd): boolean;
  redo(ed: TextEd): boolean;
  layout(v: string, width: number, cw: CharWidth, multi: boolean, code?: boolean): TextLine[];
  lineOf(lines: TextLine[], i: number): number;
  xOf(v: string, L: TextLine, i: number, cw: CharWidth): number;
  hitLine(v: string, L: TextLine, x: number, cw: CharWidth): number;
  /** up or down n lines, keeping the column */
  vertical(ed: TextEd, n: number, lines: TextLine[], cw: CharWidth, extend?: boolean): void;
}
declare var S88Text: S88TextApi;

// ======================================================================= S88G (gfx.js, icons.js, iconpack.js): graphics
/** a face: its CSS font, its pixel size and its cap height */
interface FontSpec { css: string; size: number; cap: number }
/** a string G.text drew while G.texts was an array (the text lint) */
interface TextRecord { x: number; y: number; w: number; h: number; s: string; clip: Rect | null; at: number; layer?: number }
/** a canvas to put RGBA bytes into (G.rgbaCanvas) */
interface RgbaCanvas { canvas: HTMLCanvasElement; put(bytes: ArrayLike<number>): void }
/** an icon's bitmaps: one, or one a size (12, 16, 24, 32) */
type IconEntry = string[] | Record<number, string[]>;
/** a pointer's bitmap and its hotspot */
interface PointerBitmap { h: [number, number]; p: string[] }
/** the chunky icon pack (iconpack.js): base64 bitmaps, one byte a pixel into pal */
interface IconPack {
  pal: string[];
  icons: Record<string, Record<number, string>>;
  /** where the accent colour goes, by icon and size */
  accent: Record<string, Record<number, string>>;
  pointers: Record<string, { w: number; h: number; hot: [number, number]; d: string }>;
}
/** one shape of a drawn icon: [path data, fill, stroke, stroke width, opacity, even-odd]; fill and stroke 0 none, 1 ink, 2 accent, 3+ palette c[i-3] */
type SvgOp = [string, number, number, number, number, number];
/** the drawn icons (iconsvg.js, made from tools/icons/svg by tools/make_icon_svgs.mjs), on a v x v grid */
interface SvgIcons {
  v: number;
  icons: Record<string, { a?: string; c?: string[]; p: SvgOp[] }>;
  pointers: Record<string, { h: [number, number]; a: string; c?: string[]; p: SvgOp[] }>;
}
/** an FM algorithm as G.algoArt draws it: each operator's modulators, the carriers, the ring (true: every modulated carrier) */
interface AlgoShape { mods: number[][]; out: number[]; ring?: boolean | number[] }
interface AlgoArtOpts { ink?: Colour; hi?: Colour; kinds?: string[] | null; letters?: boolean }
interface S88GfxApi {
  /** the mode's grid, in logical pixels */
  W: number; H: number;
  /** dots a logical pixel: 1 in HI-RES, 2 (or 1) in LO-RES */
  D: number;
  /** each mode's [width, height, dots a logical pixel] */
  MODES: Record<VideoMode, [number, number, number]>;
  mode: VideoMode;
  /** false when it was the mode already */
  setMode(m: VideoMode): boolean;
  setLores(w: number, d: number, h?: number): void;
  /** one dot, in logical pixels */
  dot(): number;
  /** the palette's colours by name, as '#rrggbb' */
  C: Record<string, string>;
  PALETTE: string[];
  /** the eight track colours' names */
  TRACK: string[];
  /** a track's colour; shade 'd' or 'l' */
  tc(t: number, shade?: string): string;
  /** the icon materials by letter: [highlight, face, shade] */
  MAT: Record<string, [string, string, string]>;
  /** device pixels a logical pixel */
  S: number;
  /** the screen's canvas, as the page finds it */
  setup(canvas: HTMLElement): void;
  /** the canvas's context, once G.setup has run */
  g?: CanvasRenderingContext2D;
  resize(): void;
  begin(scrollY?:number): void;
  /** a logical coordinate on whole device pixels */
  snap(v: number): number;
  /** one device pixel, in logical units */
  px(): number;
  /** a colour name as CSS (a '#' colour, or none, as it is) */
  col(c: Colour): string;
  col(c: Colour | null | undefined): string | null | undefined;
  fill(x: number, y: number, w: number, h: number, c: Colour): void;
  frame(x: number, y: number, w: number, h: number, c: Colour, t?: number): void;
  bevel(x: number, y: number, w: number, h: number, up?: boolean, face?: Colour | null, hi?: Colour, lo?: Colour): void;
  well(x: number, y: number, w: number, h: number, face?: Colour): void;
  line(x0: number, y0: number, x1: number, y1: number, c: Colour, wd?: number): void;
  poly(pts: number[][], c: Colour | null, wd?: number, close?: boolean, fillc?: Colour | null): void;
  dots(pts: number[][], c: Colour, on?: number, off?: number, wd?: number): void;
  fillPoly(pts: number[][], c: Colour): void;
  plot(x: number, y: number, c: Colour): void;
  disc(x: number, y: number, r: number, c: Colour): void;
  /** a ring, or an arc from a0 to a1 */
  ring(x: number, y: number, r: number, c: Colour, wd?: number, a0?: number, a1?: number): void;
  /** a knob turned to T (0 to 1), R its cap's radius; bi: lit from the middle */
  knob(x: number, y: number, r: number, t: number, o?: { cap?: Colour, color?: Colour, track?: Colour, bi?: boolean }): void;
  /** a slider up and down at T (0 to 1), its middle at X, H long from Y */
  slider(x: number, y: number, h: number, t: number, o?: { cap?: Colour, color?: Colour, track?: Colour }): void;
  clip(x: number, y: number, w: number, h: number): void;
  unclip(): void;
  hex(c: Colour | string): string;
  scoreOps(ox: number, oy: number, ops: any[], palette?: Record<string, string>): void;
  /** the text lint's record: while an array, every string drawn */
  texts: TextRecord[] | null;
  /** the clips open while recording */
  clips: Rect[];
  alpha(a: number): void;
  /** a checkerboard of two colours (b null: a and clear) */
  dither(x: number, y: number, w: number, h: number, a: Colour, b: Colour | null): void;
  patCache: Record<string, CanvasPattern | null>;
  FONTS: Record<FontName, FontSpec>;
  /** the faces for each density */
  FONTS_BY_D: Record<number, Record<FontName, FontSpec>>;
  /** SMOOTH's faces (the system's sans) for each density */
  SMOOTH_BY_D: Record<number, Record<FontName, FontSpec>>;
  setFonts(): void;
  /** the looks: PIXEL (the pixel fonts, lines on the dot grid) and SMOOTH (the system's sans, lines antialiased) */
  LOOKS: Look[];
  look: Look;
  /** the look kept (s88.look), PIXEL when none */
  storedLook(): Look;
  /** switch the look (and keep it, unless keep is false); true when it changed */
  setLook(l: Look | string, keep?: boolean): boolean;
  /** an exact measurer the tests put here (from the font files) */
  measure: ((s: string, f: FontSpec) => number) | null;
  /** a string's width */
  tw(s: string | number, f?: FontName): number;
  /** SMOOTH: the sans's own width, before it is condensed to PIXEL's */
  twSans(s: string | number, f?: FontName): number;
  resetMeasure(): void;
  /** s with its left edge at x, its cap-height box centred on cy */
  text(x: number, cy: number, s: string | number, c?: Colour, f?: FontName): void;
  ctext(x: number, cy: number, w: number, s: string | number, c?: Colour, f?: FontName): void;
  rtext(x: number, cy: number, s: string | number, c?: Colour, f?: FontName): void;
  /** s cut with an ellipsis to w */
  fit(s: string | number, w: number, f?: FontName): string;
  /** s in lines no wider than w */
  wrap(s: string | number, w: number, f?: FontName): string[];
  pixCache: Record<string, HTMLCanvasElement | null>;
  /** what a resize drops with the other caches */
  iconCache: Record<string, unknown>;
  /** an n x m bitmap of sc-pixel cells, cell(i, j) a colour or null, built once (by key) at device resolution */
  pixmap(key: string, n: number, m: number, sc: number, cell: (i: number, j: number) => Colour | null, x: number, y: number): void;
  /** null where there is no canvas to make */
  rgbaCanvas(w: number, h: number): RgbaCanvas | null;
  still(src: any, w: number, h: number, o?: { smooth?: boolean; card?: { title: string; text: string } | null }): HTMLCanvasElement | null;
  copyTop(from: HTMLCanvasElement, to: HTMLCanvasElement, h: number): void;
  /** a picture as w x h RGBA bytes, cut to fill it */
  rgbaOf(src: PictureSource | null | undefined, w: number, h: number): Uint8ClampedArray | null;
  imageSoft(img: CanvasImageSource, x: number, y: number, w: number, h: number): void;
  /** a small smoothed copy (into: a canvas to reuse) */
  shrink(src: CanvasImageSource | null | undefined, w: number, h: number, into?: HTMLCanvasElement | null): HTMLCanvasElement | null;
  imagePart(img: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, x: number, y: number, w: number, h: number): void;
  imageCrop(img: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, x: number, y: number, w: number, h: number): void;
  image(img: CanvasImageSource, x: number, y: number, w: number, h: number): void;
  // icons.js
  ICONS: Record<string, IconEntry>;
  POINTERS: Record<string, PointerBitmap>;
  /** the icon pack (iconpack.js), when it is loaded */
  PACK?: IconPack;
  /** the drawn icons (iconsvg.js), when it is loaded: what SMOOTH draws */
  SVG?: SvgIcons;
  /** rounded fill under SMOOTH/MODERN, square pixel fill under PIXEL */
  rfill(x: number, y: number, w: number, h: number, r: number, c: Colour): void;
  /** rounded frame under SMOOTH/MODERN, square pixel frame under PIXEL */
  rframe(x: number, y: number, w: number, h: number, r: number, c: Colour, t?: number): void;
  /** a drawn picture's ops in a box s wide at (x, y), antialiased; false where there is no Path2D */
  vec(ops: SvgOp[], x: number, y: number, s: number, v: number, ink: Colour, acc: Colour, pal?: Colour[]): boolean;
  /** SVG-to-pixel rasterizer for PIXEL mode: hard-threshold 2x supersampled 12-bit quantized pixel bitmap */
  vecPixel(key: string, ops: SvgOp[], x: number, y: number, s: number, v: number, ink: Colour, acc: Colour, pal?: Colour[]): boolean;
  /** selective antialiased signal trace inside dark wells */
  trace(pts: number[][], c: Colour | null, wd?: number): void;
  /** false: the icon pack is not drawn (the old icons are) */
  packOn?: boolean;
  /** true (default): render SVG icons as crisp pixel art in PIXEL mode */
  svgPixelOn?: boolean;
  /** an effect's icon name */
  fxIcon(name: string): string;
  mangleIcon(type: string): string;
  /** an icon in a size x size box (12, 16, 24, 32), never scaled */
  icon(name: string, x: number, y: number, ink?: Colour, acc?: Colour | null, size?: number, solid?: boolean): void;
  hasIcon(n: string): boolean;
  iconSizes(n: string): number[];
  iconSource(name: string, n: number): string[];
  setIcon(name: string, n: number, pixels: string[] | null): void;
  iconColour(c: string, ink: Colour, acc: Colour | null, solid?: boolean): Colour | null;
  /** the pointer with its hotspot at (x, y) */
  pointer(name: string, x: number, y: number, dragging?: boolean): void;
  /** the oscillator waves, a phase 0..1 to -1..1 */
  WAVE_FN: Record<string, (p: number) => number>;
  waveArt(fn: (p: number) => number, x: number, y: number, w: number, h: number, c: Colour, wd?: number, cycles?: number): void;
  algoArt(A: AlgoShape, x: number, y: number, w: number, h: number, o?: AlgoArtOpts): void;
}
declare var S88G: S88GfxApi;
/** the native machine's blitter (its VDP-88): rasterises these itself, coordinates in dots */
interface S88BlitterApi {
  lines(pts: number[], c: Colour, wd: number, close: boolean, on: number, off: number): void;
  fillPoly(pts: number[], c: Colour): void;
  disc(x: number, y: number, r: number, c: Colour): void;
  ring(x: number, y: number, r: number, c: Colour, wd: number, a0: number, a1: number): void;
}
declare var S88Blitter: S88BlitterApi | undefined;

// ======================================================================= S88K (kit.js): the toolkit
/** a destination a route or a lane can move (M.DESTS): its id, and its track */
interface RouteDest { id: string; t?: number }
/** an action a LO-RES long press offers on a value (beside TYPE and RESET) */
interface CardAct { id: string; label: string; cmd: string; args?: CommandArgs; tip?: string; act?: () => void }
/** what a region is given (K.region): its id, its tooltip, its command and what it does with the pointer */
interface RegionOpts {
  /** a cube's region that takes a dropped path (K.paths): which operator's */
  lay?: { k: number } | null;
  paintView?:PaintView;
  videoRuler?:{first:number;unit:number};
  trimEdge?:{ch:number;start:number;unit:number};
  id: string;
  /** Visible bounds including the slider's external label and value. */
  controlRect?: Rect;
  tip?: string;
  cursor?: CursorName;
  /** the pointer while it is dragged */
  cursorDrag?: CursorName;
  /** what kind of control ('button', 'field', 'pick', 'slider', 'text', 'tab' ...): the lints' and LO-RES's */
  kind?: string;
  /** the command it runs (the registry lint), or the commands */
  cmd?: string;
  cmds?: string[];
  args?: CommandArgs;
  /** the commands it leads to (LO-RES's walk) */
  leads?: string[] | null;
  dest?: RouteDest | null;
  disabled?: boolean;
  down?: ((x: number, y: number, e?: PointerInfo) => void) | null;
  move?: ((x: number, y: number, dx: number, dy: number, e?: PointerInfo) => void) | null;
  up?: ((x: number, y: number, d?: KitDrag) => void) | null;
  click?: ((x: number, y: number, d?: KitDrag) => void) | null;
  dbl?: ((x?: number, y?: number) => void) | null;
  /** a wheel notch: d +1 up, -1 down */
  wheel?: ((d: number, shift?: boolean) => void) | null;
  /** sideways, in pixels */
  hwheel?: ((px: number, e?: PointerInfo) => void) | null;
  /** a menu item's: what a release on it chooses */
  choose?: () => void;
  menuItem?: number;
  /** a pop-up: a press, a drag to an item, a release chooses it */
  opensMenu?: boolean;
  nopts?: number;
  /** it has a right-click menu of its own (not MODULATE / AUTOMATE) */
  ownMenu?: boolean;
  /** a value control's value, its range and its format (LO-RES's card: TYPE, RESET) */
  get?: (() => number) | null;
  set?: ((v: number) => void) | null;
  min?: number; max?: number; def?: number; step?: number;
  fmt?: ((v: number) => string) | null;
  /** LO-RES's long press: actions of its own */
  extra?: CardAct[] | null;
  /** the drag axis, 'x' or 'y' ('x': along a list that scrolls up and down) */
  axis?: 'x' | 'y' | (string & {});
  /** a press here does not close the field being typed in */
  keepEdit?: boolean;
  /** its tooltip shows while a field is typed in (the console's list); noDoc: no command docs under it */
  tipInEdit?: boolean; noDoc?: boolean;
  /** it takes the keys once pressed (K.focus, K.keyFor): the id they go to */
  focus?: string;
  /** the overlap lint: a background meant to be covered */
  under?: boolean;
  /** the overlap lint: a handle drawn over what is under it */
  float?: boolean;
  /** a click-away: hides what was drawn under it */
  modal?: boolean;
  /** a scroll bar's part: the bar's id */
  sbar?: string;
  /** a text field's: its options (Tab finds the next), lines, the place under a point, open */
  textOpts?: TextOpts | null;
  multi?: boolean;
  hitAt?: (mx: number, my: number) => number;
  editing?: boolean;
  /** LO-RES's piano roll: the points of its notes */
  spots?: () => number[][];
  /** a scroll host's: the list it scrolls takes a drag that starts on a control in it */
  clipTo?: (o: Region) => void;
  /** LO-RES: clipped by a list or an extension of a full-size target */
  small?: boolean;
}
/** a region as registered: where it is and its layer (0 the screen, 1 a menu, 2 a dialog) */
interface Region extends RegionOpts {
  x: number; y: number; w: number; h: number; layer: number;
  /** a control in a list that scrolls: the list's region */
  pass?: Region;
}
/** a press being dragged (K.drag); a control keeps what it needs of its own on it */
interface KitDrag {
  h: Region;
  x0: number; y0: number; lx: number; ly: number; acc: number; t0: number;
  moved: boolean;
  /** handed to the list it is in */
  passed?: boolean;
  /** a LO-RES long press showed what it does */
  long?: boolean;
  /** a field's drag past its dead zone */
  live?: boolean;
  /** when it last repeated (an arrow held) */
  rep?: number;
  /** a control's own, kept while it is dragged (the field's v0, ay, sh; the bar's last, fx, fv, lock; the thumb's grab; a
   * page's own: a table's last point, a video's start values): each its own shape */
  [k: string]: any;
}
/** the pointer: where it is, the modifiers, and when it last moved */
interface KitMouse { x: number; y: number; shift: boolean; alt: boolean; meta: boolean; inside: boolean; still: number }
/** a choice in a menu (a string is its label) */
interface MenuItem {
  thumbnail?: () => RgbaCanvas | null;
  label?: string; icon?: string | null; tip?: string; col?: Colour; acc?: Colour | null;
  /** a key's name or a note, at the right */
  hint?: string;
  swatch?: Colour;
  /** a picture of its wave beside its name: p (0..1) to a level (-1..1) */
  art?: ((p: number) => number) | null;
  /** a rule (and a caption) */
  sep?: boolean;
  on?: boolean;
  disabled?: boolean;
  cmd?: string; args?: CommandArgs;
  act?: () => void;
  leads?: string[] | null;
  short?: string;
  /** a pop-up's option: the heading it is listed under (K.groupRows) */
  group?: string; firstGroup?: boolean;
}
type MenuOpt = string | MenuItem;
/** the menu open (K.menu) */
interface KitMenu {
  onDoubleClickOutside?: (x:number,y:number)=>void;
  action?: { icon: string; tip: string; act(): void };
  id: string; x: number; y: number; w: number;
  opts: MenuOpt[];
  /** the item that is the value now (-1: none) */
  cur: number;
  set: (i: number) => void;
  cols?: number | null; scroll: number; cmd?: string | null;
  browser?: { draw():void; key(key:string):boolean };
  columns?: number[][]; visible?: number; focus?: number;
  /** where it was drawn */
  box?: Rect;
  /** LO-RES's list's scroll and its title */
  sc?: { y: number; v: number; t?: number; max?: number };
  title?: string;
}
interface DialogButton { label: string; icon?: string; act: () => void; col?: Colour; primary?: boolean; tip?: string }
interface DialogInput { value?: string; max?: number; upper?: boolean; lines?: number; tip?: string }
/** a dialog (K.ask) */
interface KitDialog {
  /** none: no title bar */
  title?: string; text?: string; icon?: string; w?: number;
  buttons: DialogButton[];
  input?: DialogInput;
  /** the input's text */
  value?: string;
  /** Return */
  enter?: () => void;
  /** a part of its own under the input, extraH high, drawn from what is typed */
  extraH?: number;
  extraDraw?: (x: number, y: number, w: number, h: number, typed: string | undefined) => void;
}
/** a text field's options (K.textField, K.textArea, K.startEdit) */
interface TextOpts extends TextRules {
  // get and set: the field needs them (C.bind gives them)
  get?: () => unknown;
  set?: (v: string) => void;
  tip?: string; font?: FontName; placeholder?: string; ink?: Colour; face?: Colour;
  /** an empty value is kept (else it is not set) */
  allowEmpty?: boolean;
  /** shortened to show, not a lint */
  elide?: boolean;
  cmd?: string;
  /** an area's line pitch */
  lineH?: number;
  /** the field this box shows (LO-RES's keyboard) */
  editOf?: string;
  title?: string;
  /** keys it takes first; true when it took it */
  onKey?: (e: KeyInfo, ed: KitEdit) => boolean;
  /** a text area as code: line numbers, colours by kind, the caret's line, brackets, marked lines */
  code?: { hint?: (src:string,caret:number)=>string; inspect?: (v: string) => { ok: boolean; line?: number; error?: string }; kinds?: (v: string) => Uint8Array; inks?: Colour[]; marks?: Record<number, Colour> };
}
/** the field being typed in (K.edit): the editor, its field's id, and the pointer's selection */
interface KitEdit extends TextEd {
  o: Bound<TextOpts, 'get' | 'set'>;
  id: string;
  /** the value it opened with */
  orig: string;
  /** the last key or press (the caret blinks from it) */
  t: number;
  opened?: number;
  clicks?: { n: number; t: number; x: number; y: number };
  /** what a drag selects by: 1 characters, 2 words, 3 lines */
  gran?: number;
  /** where the drag's selection began */
  from?: [number, number];
  /** the layout's width, advances and the lines that show */
  layW?: number; cw?: CharWidth; vis?: number;
}
/** a list's scroll (its first row) */
interface ListScroll { v: number }
/** a text box's scroll, and the caret and value it was last kept in view for */
interface TextScroll { x: number; y: number; t?: number; c?: number; a?: number; v?: string }
/** what a value control binds: its command, its tooltip, a ghost */
interface CmdBound { cmd?: string; cmds?: string[]; args?: CommandArgs; tip?: string; label?: string | null; kind?: string; disabled?: boolean }
interface ButtonOpts extends CmdBound {
  /** Secondary line on a tall text button. */
  detail?: string;
  align?: 'left' | 'center';
  icon?: string | null; on?: boolean | number; col?: Colour; colHi?: Colour; ink?: Colour; inkOff?: Colour;
  click?: (() => void) | null;
  /** pressed and let go (a key held) */
  hold?: ((on: boolean) => void) | null;
  down?: ((x: number, y: number, e?: PointerInfo) => void) | null;
  dbl?: ((x?: number, y?: number) => void) | null;
  wheel?: ((d: number, shift?: boolean) => void) | null;
  font?: FontName; acc?: Colour | null; iconSize?: number; solidOn?: boolean;
  /** no bevel */
  flat?: boolean;
  face?: Colour | null;
  /** the button that does the thing (white on green) */
  primary?: boolean;
  keepEdit?: boolean; leads?: string[] | null; short?: string;
  /** a segment's width (K.seg) */
  w?: number | string;
}
/** a segment of K.seg (a string is its label) */
interface SegOpt { label?: string; icon?: string | null; tip?: string; acc?: Colour | null; cmd?: string; args?: CommandArgs; w?: number | string }
interface SegOpts {
  /** segments that are commands */
  items?: ButtonOpts[];
  /** segments of a value */
  opts?: (string | SegOpt)[];
  get?: () => number; set?: (i: number) => void;
  tip?: string; col?: Colour; ink?: Colour; inkOff?: Colour; font?: FontName; iconSize?: number; icon?: string | null;
  def?: number; cmd?: string; args?: CommandArgs;
  idOf?: (i: number) => string; gap?: number;
  /** K.cols' specs */
  widths?: (number | string)[];
}
/** a tab (K.tabs) */
interface TabItem { id?: string; cmd?: string; args?: CommandArgs; label?: string; icon?: string | null; on?: boolean; w?: number; tip?: string; click?: () => void }
interface TabsOpts { style?: 'page' | 'view'; col?: Colour; onCol?: Colour; ink?: Colour; run?: number; font?: FontName }
interface FieldOpts extends CmdBound {
  pixelsPerStep?: number;
  lw?: number; lc?: Colour; dim?: boolean;
  // get, set, min and max: the field needs them (C.bind gives them)
  get?: () => number; set?: (v: number) => void;
  min?: number; max?: number; step?: number; def?: number;
  fmt?: ((v: number) => string) | null;
  /** typed text to a value (else a number, K.parseNum); the editor then opens on the value as fmt says it */
  parse?: (t: string) => number;
  col?: Colour;
  /** no arrows */
  bare?: boolean;
  dest?: RouteDest | null;
}
interface PickOpts extends CmdBound {
  lw?: number; lc?: Colour;
  // opts, get and set: the pop-up needs them (C.bind gives get and set)
  opts?: MenuOpt[];
  get?: () => number; set?: (i: number) => void;
  def?: number; menuW?: number; cols?: number; ink?: Colour;
  /** shown when the value is none of the options */
  none?: string;
  /** a short name for a narrow pop-up */
  short?: (v: number) => string;
  dest?: RouteDest | null;
}
interface MenuButtonOpts extends ButtonOpts {
  items: MenuItem[] | (() => MenuItem[]);
  menuW?: number; cols?: number;
}
/** a value bar's (K.bar) */
/** a spoke of K.radar: a bound number, its id and name, the value its ghost has, the reach of what moves it */
interface RadarSpoke extends BarOpts { id: string; label?: string; ghost?: number | null; mod?: [number, number] | null }
interface PointHands {
  put(v: number, final: boolean, smooth?: string): void; q(v: number): number;
  down(mx: number, my: number, e?: PointerInfo): void; move(mx: number, my: number): void; up(mx: number, my: number, d?: KitDrag): void;
  wheel(dd: number): void; dbl: (() => void) | null;
}
interface BarOpts extends CmdBound {
  // get, set, min and max: the bar needs them (C.bind gives them)
  get?: () => number;
  /** every move (final false), the release (final true), the wheel and a reset ('JUMP' from the wheel) */
  set?: (v: number, final?: boolean, smooth?: string) => void;
  min?: number; max?: number; def?: number; step?: number;
  /** rests in the middle (fills from its default) */
  mid?: boolean;
  col?: Colour;
  fmt?: ((v: number) => string) | null;
  /** false: no name and value inside */
  text?: boolean;
  /** where a move is going */
  target?: number | null;
  /** a lane moves it */
  lane?: boolean;
  dest?: RouteDest | null;
  menu?: ((x: number, y: number) => void) | null;
  /** LO-RES, a finger */
  touch?: boolean;
  /** the region, when it is not the bar's rect */
  hit?: [number, number, number, number];
  extra?: CardAct[] | null;
}
interface SliderOpts extends BarOpts {
  lw?: number; vw?: number;
  /** the name and value in the bar */
  inside?: boolean;
  /** the value after the bar typed: a click opens it */
  typed?: boolean;
}
/** K.stepGrid's: the grid, what each cell holds ('' 'x' 'X' '-'), the gesture */
interface StepGridOpts {
  cols: number; rows: number; steps?: number; starts?: number[]; col?: Colour;
  cell(c: number, r: number): string; ghost?(c: number, r: number): boolean;
  down?(c: number, r: number, key: string): void; drag?(c: number, r: number, key: string): void; up?(): void;
  lane?: boolean; cmd?: string; cmds?: string[]; tip?(c: number, r: number): string; tipAll?: string;
}
interface ListOpts {
  /** rows that are no control (a picture spanning several rows, HELP's): no region of their own */
  bare?: (i: number) => boolean;
  n: number; rowH?: number; sel?: number; /** a page of text: no stripes, no hover */ plain?: boolean;
  draw: (i: number, x: number, y: number, w: number, h: number, hover: boolean, selected: boolean) => void;
  click?: (i: number) => void; dbl?: (i: number) => void; tip?: (i: number) => string;
  down?: (i: number, mx: number, my: number) => void;
  scroll?: ListScroll;
  cmd?: string; cmds?: string[]; face?: Colour; bgTip?: string; bgClick?: (() => void) | null;
}
interface ScrollbarOpts {
  pos: number;
  /** how much shows, of total */
  view: number; total: number;
  set: (v: number) => void;
  step?: number; page?: number; notch?: number;
  /** whole steps (default true) */
  ints?: boolean;
  /** the rect it scrolls */
  area?: Rect;
  axis?: 'x' | 'y' | (string & {});
  cmd?: string; args?: CommandArgs; tip?: string;
}
/** an options bag with the members a widget needs made required (C.bind's controls have them, untyped) */
type Bound<T, K extends keyof T> = T & { [P in K]-?: NonNullable<T[P]> };
/** a scroll bar's moves, for the regions of what it scrolls */
interface ScrollbarHandle { by(n: number): void; to(v: number): void; wheel(d: number): void; hwheel(px: number): void }
/** a scroll bar drawn this frame (the scroll lint) */
interface BarRecord { id: string; axis: 'x' | 'y'; x: number; y: number; w: number; h: number; area: Rect; pos: number; view: number; total: number }
interface MeterOpts { up?: boolean; segs?: number; dim?: boolean | number; bg?: Colour; unlit?: Colour; pad?: number }
interface PanelOpts { face?: Colour; col?: Colour; /** what the panel's things belong to: its bars, lit buttons and shapes take this colour */ own?: Colour | null; icon?: string; ink?: Colour; acc?: Colour | null; right?: number }
/** a cell of K.form: a command's name, or the command with its own options, a caption, a shape, a fold */
type FormCell = string | { cmd?: string; args?: CommandArgs; w?: string | number; h?: number; id?: string; label?: string | null; as?: 'bar' | 'field' | 'pick' | 'seg'; head?: string; gap?: number; text?: string; col?: Colour;
  radar?: FormCell[]; xy?: FormCell[]; title?: string; more?: string; rows?: (FormCell | FormCell[])[]; tip?: string; [k: string]: unknown };
interface FormOpts { args?: CommandArgs; lw?: number; h?: number; gap?: number; headCol?: Colour; tags?: Record<string, boolean>; grid?: boolean }
/** a panel drawn this frame and where its regions start */
interface PanelBox extends Rect { title: string; at: number; layer: number; stop?: false }
/** where a page's panels end */
interface PanelStop { stop: true; at: number }
type PanelRecord = PanelBox | PanelStop;
/** text that did not fit its box */
interface LintEntry { id: string; text: string; need: number; have: number }
/** a flow of controls in a row: take(w) gives the next x */
interface KitFlow { x: number; y: number; gap: number; take(w: number): number }
/** the system's clipboard */
interface ClipSys { write?(s: string): void | Promise<unknown>; read?(): string | Promise<unknown> }
/** the editing commands */
type EditCmd = 'selectAll' | 'cut' | 'copy' | 'paste' | 'undo' | 'redo' | 'left' | 'right';
interface StudioSurface {
  sketch(b:object,opts:{steps:number,points:number[],put:(values:number[])=>void,position:number|null,math:object,scope:string,name:string,parent:string,reset:()=>void,resize:(value:number)=>void}):void;
  envelope(id:string,where:string,e:Env):void;
  lessonRhythm(id:string,name:string,change:Note,pat:Pattern,length:number,tick:number|null):void;
  lessonFooter(feedback:string,complete:boolean,last:boolean,advance:()=>void):void;
  lessonProgress(title:string,step:number,count:number,complete:boolean,feedback:string):void;
  reveal(id:string):void;
  loopRows(rows:{id:string,label:string,parent?:string,track:number,len:number,unit:number,step:number|null,summary?:string,tail?:number,click:()=>void}[]):void;
  sectionLength(number:number,bars:number,presets:number[]|undefined,set:(bars:number)=>void):boolean;
  stepChoices(id:string,steps:number,set:(steps:number)=>void):void;
  loopLength(o:{id:string,name:string,unit:string,steps:number,linked:boolean,link:string,parent:string,set:(value:number)=>void,initial?:number}):void;
  drumPads(pads:{pad:number,label:string,length:number,off:boolean,status:string,icon:string|null}[],pad:number,notes:Note[],pos:number|null,press:(pad:number)=>void):void;
  steps(o:{len:number,at?:number,go?:(step:number)=>void,onlyHits?:boolean,noteAt:(i:number)=>Note|undefined,padLabel:string,selected:number,pos:number|null,press:(i:number)=>void}):void;
  section(id:string,label:string,click:()=>void,active:boolean,parts:{track:number,notes:Note[],len:number,partLength:number,padSteps?:number[],tick?:number|null}[],pos:Int32Array|null,transition?:{label:string;from:number;span:number}|null,disabled?:boolean,detail?:string,compact?:boolean):void;
  root:HTMLElement;
  draw(header:()=>void,content:()=>void):void;
  mount():void;
  ask(prompt:string,action?:string):Promise<boolean>;
  row(items:object[],height?:number):void;
  grid(items:object[],columns:number,height?:number):void;
  text(label:string,col?:string):void;
  btn(id:string,label:string,click:()=>void,on?:boolean,disabled?:boolean,extra?:object):object;
  bar(id:string,label:string,cmd:string,args?:object,extra?:object):object;
  pickers(items:{id:string,label:string,values:string[],chosen:number,set:(value:number)=>void,n:number,options?:object}[]):void;
  picker(id:string,label:string,values:string[],chosen:number,set:(value:number)=>void,n?:number):void;
  chordKeyboard(tones:ReturnType<S88Model['chordKeys']>,press:(pc:number)=>void,playing?:ReturnType<S88Model['chordKeys']>):void;
  keyboard(track:number,base:number,selected:number|undefined,press:(n:number)=>void,playing?:ReturnType<S88Model['chordKeys']>,hold?:(n:number)=>()=>void):void;
  mangleIcon(type:string):string;
  togglePicker(id:string):void;
  picked(id:string):boolean;
  closePicker():void;
}
interface S88KitApi {
  envelopeGraph(x:number,y:number,w:number,h:number,e:Partial<Env>):void;
  edgeStep(left:number,right:number,margin?:number):-1|0|1;
  laneCursor(x:number,y:number,stepWidth:number,h:number,step:number|null):void;
  loopRuler(id:string,x:number,y:number,w:number,ruler:LoopRuler):void;
  tapeReels(x:number,cy:number,display:number,radius:number,l:LoopState,speed:number):void;
  loopCount(x:number,cy:number,w:number,cycle:NonNullable<ReturnType<S88AppApi['loopCycle']>>):void;
  lossWave(left:number,mid:number,span:number,amp:number,route:LossRoute|undefined,l:LoopState):void;
  laneCurve(math:Pick<NotesParts,'heldVals'|'shapedAt'>,l:Lane,x:number,y:number,stepWidth:number,height:number):void;
  studioStyles():Promise<unknown>;
  studio(slug:string,title:string,invalidate:()=>void,endGesture:()=>void,stepLengths?:number[]):StudioSurface;
  chordKeyboard(x:number,y:number,w:number,h:number,tones:ReturnType<S88Model['chordKeys']>,press:(pc:number)=>void,
    playing:ReturnType<S88Model['chordKeys']>,mirror?:(id:string,x:number,y:number,w:number,h:number,tip:string,click:()=>void,on:boolean)=>void):void;
  keyboard(x:number,y:number,w:number,h:number,options:{
    base:number,nWhite:number,track:number,octaves?:boolean,blackFraction?:number,down:(n:number)=>boolean,
    guide:(n:number,cx:number,black:boolean)=>void,
    keyHit:(id:string,x:number,y:number,w:number,h:number,n:number,vy?:number,vh?:number,key?:string)=>void,
    zones?:(n:number)=>{t:number}[],offScale:(n:number)=>boolean,
    mark?:(n:number,x:number,w:number)=>void,
    dot?:(n:number,x:number,w:number,top:number,ink:Colour)=>void
  }):void;
  clamp(v: number, a: number, b: number): number;
  /** the standard control height */
  H: number;
  /** the standard row pitch */
  ROW: number;
  /** the playhead's colour */
  PLAYHEAD: Colour;
  /** a track's stripe's width */
  STRIPE: number;
  /** MUTE and SOLO's width in a row of tracks */
  MS_ROW: number;
  PRIMARY: { face: Colour; ink: Colour };
  selFrame(x: number, y: number, w: number, h: number): void;
  // the state, in the one store (S88State.U.ui)
  menu: KitMenu | null;
  dialog: KitDialog | null;
  edit: KitEdit | null;
  drag: KitDrag | null;
  hover: Region | null;
  /** the tooltip stays hidden until the pointer moves */
  tipHide: boolean;
  /** each list's scroll by id (a text box keeps its TextScroll under id + ':text') */
  scrolls: Record<string, ListScroll>;
  /** this frame's regions */
  hits: Region[];
  mouse: KitMouse;
  toast: { text: string; t: number };
  /** text that did not fit, by id */
  lint: Map<string, LintEntry>;
  /** regions a person can use without a tooltip */
  tipless: Set<string>;
  /** regions a person can click that name no command */
  cmdless: Set<string>;
  /** this frame's transient panel: a press outside it closes it */
  transient: (Rect & { close: () => void }) | null;
  /** LO-RES's: true when it took the press */
  tapHook: ((h: Region | null, x: number, y: number, e: PointerInfo) => boolean) | null;
  /** after any gesture (the kernel looks for edits made in place) */
  onEdit: () => void;
  now(): number;
  say(s: string): void;
  overlayBegin(l: number): void;
  /** the layer being drawn on: 0 the screen, 1 and 2 the overlays */
  layerNow(): number;
  /** a region that scrolls what is drawn in it */
  scrollHost: Region | null;
  region(x: number, y: number, w: number, h: number, o: RegionOpts): Region;
  overlaps: Set<string>;
  overlapCheck(): Set<string>;
  /** a destination's right-click and its routes (the screen's, v-mod.js) */
  destHook: { routes(dest: RouteDest): string[]; menu(dest: RouteDest, x: number, y: number): void } | null;
  /** a tooltip with what moves the control said after it */
  movedBy(t: string, r: string[] | null | undefined): string;
  textCheck(texts: TextRecord[], hits?: Region[] | null): string[];
  bounds: Set<string>;
  boundsCheck(): Set<string>;
  /** the pointer is over the rect */
  over(x: number, y: number, w: number, h: number): boolean;
  isHover(id: string): boolean | null;
  isDrag(id: string): boolean | null;
  /** the topmost region under a point, on the top layer open */
  find(x: number, y: number): Region | null;
  byId(id: string): Region | undefined;
  pointerDown(x: number, y: number, e?: PointerInfo): void;
  pointerMove(x: number, y: number, e?: PointerInfo): void;
  /** a press let go of without its click */
  pointerCancel(): void;
  pointerUp(x: number, y: number): void;
  /** true when something took it */
  wheel(x: number, y: number, dx: number, dy: number, e?: PointerInfo): boolean;
  cursor(): CursorName;
  /** s in the box: one that does not fit is a lint, and cut */
  label(id: string, x: number, cy: number, w: number, s: string | number, c?: Colour, f?: FontName, align?: Align): void;
  /** s in the box, shortened on purpose */
  elide(id: string, x: number, cy: number, w: number, s: string | number, c?: Colour, f?: FontName, align?: Align): void;
  /** columns: specs are widths or 'Nfr'; [x, w] each */
  cols(x: number, w: number, specs: (number | string)[], gap?: number): [number, number][];
  /** a grid's cell(c, r, cs, rs) */
  grid(x: number, y: number, w: number, h: number, cols: number, rows: number, gap?: number): (c: number, r: number, cs?: number, rs?: number) => Rect;
  flow(x: number, y: number, gap?: number): KitFlow;
  /** this frame's panels */
  panels: PanelRecord[];
  /** a panel; returns its inside */
  panel(x: number, y: number, w: number, h: number, title: string | null | undefined, o?: PanelOpts): Rect;
  /** the owner colour the controls drawn now take (a panel's own; K.owner sets it where there is no panel) */
  own: Colour | null; owner(col: Colour | null | undefined): void;
  /** the cube (toolkit/cube.js, docs/HIG.md 1): a place in three axes, its paths, seen five ways */
  cube: CubeKit;
  /** a cube's strip (what is there, the view's button, WANDER, RETRACE, REC): one a page, over all its views of one cube */
  cubeBar(id: string, x: number, y: number, w: number, o: CubeDesc): void;
  /** the song's PATHS library as a list (ui/os/toolkit/paths.js): each path a ribbon to drag onto a cube */
  paths(id: string, x: number, y: number, w: number, h: number, o?: PathsOpts): void;
  /** the person asks for less motion: every moving picture stands still */
  still: boolean;
  /** what takes the keys: the id of what was pressed last (a region's focus), and each one's keys, set as it draws */
  focus: string | null;
  keyFor: Record<string, { fn: (e: KeyInfo) => boolean, hits: Region[] }>;
  /** Escape closes the cube laid over the page (cube.js) */
  cubeKey?: (e: KeyInfo) => boolean;
  /** an effect's measured picture with its handles on it (toolkit/picture.js, docs/PICTURES.md) */
  picture: PictureKit;
  /** the smart controls (toolkit/form.js, docs/HIG.md) */
  control(id: string, x: number, y: number, w: number, h: number, cmd: string, args?: CommandArgs, o?: any): unknown;
  cellId(c: any, n?: number): string;
  /** a moving picture, in small: fn(place 0..1, seconds) -> -1..1 */
  tiny(x: number, y: number, w: number, h: number, fn: (p: number, t: number) => number, col?: Colour): void;
  form(id: string, r: Rect, rows: (FormCell | FormCell[])[], o?: FormOpts): number; formHeight(rows: (FormCell | FormCell[])[], o?: FormOpts): number;
  /** a chip dragged onto a control that can be moved (HIG 10) */
  source(id: string, x: number, y: number, w: number, h: number, o: { label: string, art?: (p: number) => number, pic?: (x: number, y: number, w: number, h: number) => void, picW?: number, on?: boolean, col?: Colour, tip?: string, cmds?: string[], drop?: (dest: any) => void, click?: () => void, lays?: boolean }): void; dropDest: any;
  more(id: string, x: number, y: number, w: number, o?: { label?: string, less?: string, tip?: string, face?: Colour }): boolean; isMore(id: string): boolean;
  /** a named control's name width: the widest among those at the same left edge (docs/HIG.md 2, tabular) */
  labelW(x: number, w: number, label: string, lw?: number): number;
  /** a drag on a knob: where it is now, 0 to 1, from T where the drag began (Shift: a tenth as fast); null, not moved yet */
  turned(t: number, my: number): number | null;
  xy(id: string, x: number, y: number, w: number, h: number, a: any, b: any, o?: { title?: string, col?: Colour, ids?: [string, string], curve?: (x: number) => number, draw?: (x: number, y: number, w: number, h: number) => void }): void;
  /** one instrument's settings as one shape, a spoke each (form.js, docs/HIG.md 9): each corner the setting's bound control */
  radar(id: string, x: number, y: number, w: number, h: number, spokes: RadarSpoke[], o?: { col?: Colour, tip?: string, still?: boolean }): void;
  /** the radar draws its shape in this box (else its spokes as bars, two a row) */
  radarFits(spokes: RadarSpoke[], w: number, h: number): boolean;
  /** the height the radar's spokes take as bars */
  radarRowsH(n: number): number;
  /** the hands of a value the pointer puts where it points (a bar, a radar's spoke) */
  pointHands(o: BarOpts, at: (mx: number, my: number) => number, pos: (mx: number, my: number) => number, len: number): PointHands;
  section(x: number, y: number, w: number, title: string, c?: Colour): void;
  bevel3(x: number, y: number, w: number, h: number, pressed: boolean | null | undefined, face: Colour, hi?: Colour, lo?: Colour): void;
  sunken(x: number, y: number, w: number, h: number, face: Colour): void;
  /** a ghost's look */
  GHOST: { ink: Colour; face: Colour; line: Colour; bar: Colour };
  ghostBox(x: number, y: number, w: number, h: number, face?: Colour): void;
  ghostRegion(id: string, x: number, y: number, w: number, h: number, o: CmdBound, kind?: string): Region;
  /** it cannot be used now */
  ghosted(o: CmdBound): boolean;
  button(id: string, x: number, y: number, w: number, h: number, o: ButtonOpts): Region;
  /** o.get and o.set: it needs them (C.bind gives them) */
  toggle(id: string, x: number, y: number, w: number, h: number, o: ButtonOpts & { get?: () => unknown; set?: (v: number) => void }): Region;
  seg(id: string, x: number, y: number, w: number, h: number, o: SegOpts): void;
  /** returns the x after the last */
  tabs(id: string, x: number, y: number, w: number, h: number, items: TabItem[], o?: TabsOpts): number;
  /** a field's dead zone, in pixels */
  FIELD_DEAD: number;
  /** an arrow held: [the wait, the repeat], in ms */
  REPEAT: [number, number];
  /** what a person typed as a number (a time, a pan) */
  parseNum(t: string | number, fmt?: ((v: number) => string) | null): number;
  field(id: string, x: number, y: number, w: number, h: number, o: FieldOpts): Region;
  pick(id: string, x: number, y: number, w: number, h: number, o: PickOpts): Region;
  menuButton(id: string, x: number, y: number, w: number, h: number, o: MenuButtonOpts): Region;
  openMenu(id: string, x: number, y: number, w: number, opts: MenuOpt[], cur: number, set: (i: number) => void, cols?: number | null, cmd?: string | null): void;
  groupRows(opts: MenuOpt[]): { rows: MenuItem[]; map: number[] } | null;
  drawMenu(touchTop?: number): void;
  /** the badges' colours: [face, ink] by letter */
  BADGE: Record<string, [Colour, Colour]>;
  BADGE_W: number;
  badge(x: number, y: number, h: number, letter: string, framed?: boolean): void;
  /** the M badge, when a route moves it */
  destMark(dest: RouteDest | null | undefined, x: number, y: number): void;
  bar(id: string, x: number, y: number, w: number, h: number, o: BarOpts): Region;
  /** a setter that sets only a change */
  onChange(o: { get: () => number; set: (v: number) => void }): (v: number) => void;
  slider(id: string, x: number, y: number, w: number, h: number, o: SliderOpts): Region;
  /** a track's MUTE and SOLO; o.btn: the button to draw them with */
  muteSolo(ids: string[], t: number | InsWhere, x: number, y: number, w: number, h: number, o?: { btn?: (id: string, x: number, y: number, w: number, h: number, o: ButtonOpts) => unknown; gap?: number; iconSize?: number }): void;
  METER_GAIN: number;
  /** an engine level as a meter's, 0..1 */
  meterLevel(raw: number | null | undefined): number;
  meterCol(f: number): Colour;
  /** returns the level shown */
  meter(x: number, y: number, w: number, h: number, raw: number | null | undefined, o?: MeterOpts): number;
  meterLR(x: number, y: number, w: number, h: number, lr: number[] | null | undefined, o?: MeterOpts): void;
  textField(id: string, x: number, y: number, w: number, h: number, o: TextOpts): Region;
  textArea(id: string, x: number, y: number, w: number, h: number, o: TextOpts): Region;
  textBox(id: string, x: number, y: number, w: number, h: number, o: TextOpts, multi: boolean): Region;
  textDown(eid: string, o: TextOpts, multi: boolean, hitAt: (mx: number, my: number) => number, mx: number, my: number, e?: PointerInfo): void;
  textDrag(eid: string, hitAt: (mx: number, my: number) => number, mx: number, my: number): void;
  startEdit(id: string, o: TextOpts): void;
  commitEdit(): void;
  cancelEdit(): void;
  /** Tab: the next field (back: the previous) */
  tabField(back: boolean): boolean;
  clip: { text: string; sys: ClipSys | null; write(s: string): void; read(cb: (s: string) => void): void };
  selectedText(): string;
  /** text from an input method */
  typeText(s: string): boolean;
  paste(s: string): boolean;
  pasteText(s: string): boolean;
  editCmd(name: EditCmd, ed?: KitEdit | null): boolean;
  /** a key that types a character */
  printable(k: unknown): boolean;
  /** a key in the open field */
  editKey(ed: KitEdit, e: KeyInfo): boolean;
  /** a key while typing; true when used */
  key(e: KeyInfo): boolean;
  /** rows that crossed their list's bevel (the toolkit's own test) */
  rowLint: Map<string, { id: string; rect: number[]; well: number[] }>;
  list(id: string, x: number, y: number, w: number, h: number, o: ListOpts): ListScroll;
  /** a step grid: cols steps by rows lanes, what is in each cell, painted by a press and a drag (GENRE DESIGN's themes and drum bars) */
  stepGrid(id: string, x: number, y: number, w: number, h: number, o: StepGridOpts): Rect & { cw: number, ch: number };
  /** a scroll bar's thickness */
  SB(): number;
  bars: BarRecord[];
  /** drawing a scroll bar */
  inBar: number;
  /** what scrolls with no bar: a region id's pattern -> why */
  SCROLL_EXEMPT: Record<string, string>;
  scrollbar(id: string, x: number, y: number, w: number, h: number, o: ScrollbarOpts): ScrollbarHandle;
  ask(o: KitDialog): void;
  confirm(title: string, text: string, label: string, act: () => void): void;
  prompt(title: string, text: string, value: string, act: (v: string) => void, o?: { max?: number; upper?: boolean; ok?: string }): void;
  drawDialog(): void;
  drawTip(): void;
  /** a command's docs, for the tooltip of a control that runs it (the app's: S88App.cmdDoc) */
  docOf: ((cmd: string) => string) | null;
  /** the docs a region's tooltip carries under its tip */
  docLines(h: Region): string[];
  drawCursor(): void;
  // 8-Component Unified Library
  CANONICAL: string[];
  shellHook: ((r: Rect, title: string, icon: string | null | undefined, o?: any) => Rect & { hx: number; hw: number }) | null;
  Shell(r: Rect, title: string, icon: string | null | undefined, o?: any): Rect & { hx: number; hw: number };
  Panel(x: number, y: number, w: number, h: number, title: string | null | undefined, o?: PanelOpts & { actions?: ButtonOpts[] }): Rect;
  Action(id: string, x: number, y: number, w: number, h: number, o?: ButtonOpts & { form?: 'icon' | 'noun' | 'primary' }): Region;
  Segment(id: string, x: number, y: number, w: number, h: number, o: SegOpts): void;
  Value(id: string, x: number, y: number, w: number, h: number, o: SliderOpts): Region;
  Select(id: string, x: number, y: number, w: number, h: number, o: PickOpts | MenuButtonOpts): Region;
  Canvas(id: string, x: number, y: number, w: number, h: number, o?: { bg?: Colour; draw?: (inner: Rect) => void; expand?: ButtonOpts; strip?: (r: Rect) => void }): Rect;
  List(id: string, x: number, y: number, w: number, h: number, o: ListOpts): ListScroll;
  // the formats (S88C.fmt)
  pct(v: number): string;
  ms(v: number): string;
  pan(v: number): string;
  db(v: number): string;
  signed(v: number): string;
}
declare var S88K: S88KitApi;

// ======================================================================= K.cube (toolkit/cube.js)
/** a cube's view: the wire cube, three flat faces, the lattice laid flat, a path in time, a wrapped plane tiled */
type CubeViewName = 'wire' | 'slices' | 'frames' | 'ribbon' | 'torus';
/** what is at a place of a cube: a wave (one cycle, -1..1), a name (a chord), a colour */
interface CubeRead { wave?: ((p: number) => number) | null; label?: string; col?: Colour; /** a shorter true name (3/8 for 3 IN 8), where the label does not fit */ short?: string;
  /** an effect's picture there (measured when asked: laid over the page, drawn large beside the cube) */ picture?: () => PictureDesc }
/** a place of a path, 0..127 on each axis; time in ms to reach it from the one before (or sync, a note length) */
interface CubePlace { x: number; y: number; z: number; time?: number; sync?: number; smooth?: number }
/** a path drawn through a cube. live: where it is now ([x, y, z, from, to, f], the engine's pathPos), its own moving point
 * in its colour; song: no engine walks it, so the kit walks it by the song's time (K.cube.songAt) while the song plays.
 * axis: a path along one axis (an envelope): its places are values on that axis (the other two where the point is),
 * drawn on the line through the point, spread across it by their times. name: said on the strip while it is edited */
interface CubePath { places: CubePlace[]; loop?: number; rel?: number; col?: Colour; live?: number[] | null; song?: boolean; axis?: 'x' | 'y' | 'z'; name?: string }
/** one of several points on a cube (o.points: every track on one stage): three bound values, its name and colour, where the engine has it */
interface CubePoint { id: string; name?: string; col?: Colour; point: any[]; live?: number[] | null }
/** how a path is changed: each through its command (the region names it), a drag's many one undo step (merge) */
interface CubePathEdit {
  cmds: string[];
  /** a place put in at index at (none, or fixed: none is ever added) */
  add?(at: number, p: number[], merge?: string): void;
  move(i: number, p: number[], merge?: string): void;
  /** place i taken off (none, or fixed: none is ever taken off) */
  del?(i: number): void;
  /** as many places as there are, always (an envelope's stages): no place added or taken off, no leg handles; a click on
   * empty space edits nothing */
  fixed?: boolean;
  /** the loop and release points (none: no flags drawn) */
  point?(key: 'loop' | 'rel', i: number, merge?: string): void;
  /** a place's time (none: the ribbon's times are not dragged) */
  time?(i: number, ms: number, merge?: string): void;
  smooth?(i: number, on: boolean): void;
  /** the path as its tools know it (A.pathTools): a sound's own by its slot n, the library's by its place i. None: no tools */
  tools?: { n?: number; i?: number };
  /** told when a place is selected (a page that keeps its own selection: CHORDS' chord) */
  select?(i: number): void;
  /** the place's time in ms, its note length read at the tempo */
  ms?(p: CubePlace): number;
  /** places fixed (lattice 'marks'): place i moved to be place to (RIBBON, dragged along), one undo step */
  order?(i: number, to: number, merge?: string): void;
}
/** a cube, described (K.cube): what it holds and how it moves, never how it is drawn */
interface CubeDesc {
  dims: number[];
  wrap?: boolean[];
  axes?: string[];
  origin?: number[] | null;
  /** the point: three bound values (C.bind's), each dragged through its command; null: it is not set by hand */
  point?: any[] | null;
  /** several points instead of one, each dragged by its handle in one undo step; one chosen (its arrow keys, its strip):
   * chosen the page's (else the kit keeps it), choose(j) told when a press chooses another */
  points?: CubePoint[] | null;
  chosen?: number;
  choose?(j: number): void;
  /** 'marks': the marks are the only places a path stands on (scenes, the song its path): fixed, a click on one adds it
   * after the selected place, a place dragged goes from mark to mark, and along the RIBBON to play earlier or later */
  lattice?: 'marks' | null;
  /** false: a set one layer deep is still drawn as a box in WIRE (else a sheet with its frames standing on it) */
  flat?: boolean;
  /** where the engine has it now, 0..127 */
  live?: number[] | null;
  read?: ((x: number, y: number, z: number) => CubeRead | null) | null;
  /** named places; one with drop is a tag dragged to another place (FRAMES), drop.to(the place) when let go */
  marks?: { name: string, at: number[], drop?: { cmd: string, args?: CommandArgs, tip?: string, to(p: number[]): void } }[];
  /** the moves from the selected place (FRAMES): an arrow to where each lands, a button there that runs it */
  moves?: { label: string, to: number[], cmd: string, args?: CommandArgs, tip?: string }[];
  /** a dropped path (K.paths) is laid on this operator's cube */
  lay?: { k: number } | null;
  /** the picture alone: no strip (its words, its buttons) over it */
  bare?: boolean;
  /** in FRAMES, a name under each depth's block (MAJOR, MINOR) */
  depthNames?: string[];
  /** the views it offers (all it can, else) */
  views?: CubeViewName[];
  /** a glyph's click (under 40 px: the cube at its smallest) */
  click?: { cmd: string, args?: CommandArgs, tip?: string } | null;
  paths?: CubePath[];
  /** the path a click in space edits (an index of paths): while one is, the point is the path's */
  edit?: number | null;
  pathEdit?: CubePathEdit | null;
  col?: Colour;
  view?: CubeViewName;
  title?: string;
  /** the strip says only this (a view's name, where another cube beside it says what is at the point) */
  name?: string;
  /** the path tools every cube gets: a slow walk of its own; a path recorded (RETRACE: where it has been; REC or Cmd and a
   * drag of the point: the gesture), the command given places: [{x, y, z, time | t}] */
  wander?: { cmd: string, args?: CommandArgs } | null;
  record?: { cmd: string, args?: CommandArgs } | null;
  /** REC on the strip for a cube with no point to drag (the song's FORM, taken as it is played): the page's own take,
   * on while it records */
  take?: { cmd: string, args?: CommandArgs, on: boolean, tip?: string } | null;
  /** a press held still on the point plays it: the command, run with on: true, then on: false when let go */
  audition?: { cmd: string, args?: CommandArgs } | null;
  /** false: no strip of its own (the page draws one, K.cubeBar, for all its views of the cube) */
  bar?: boolean;
  /** the key REC is armed under (cube.rec): a page's bar and its cubes share one */
  recKey?: string;
  /** K.cubeBar: the cube (or cubes) whose point, trail and hover it speaks for; viewButton: false, no view's button */
  of?: string | string[];
  viewButton?: boolean;
  /** laid over the page large (EXPAND, K.cube.overlay): the page's own rows down the right (it returns their height),
   * and the PATHS panel's options there (false: none) */
  extra?: (x: number, y: number, w: number) => number;
  library?: PathsOpts | false;
  /** false: no EXPAND at its corner (a page that is the cube large already: the CUBE page's four views) */
  expand?: false;
  /** a drag with Shift moves a tenth of the speed; the arrow keys step the bound value by its step (the overlay's) */
  fine?: boolean;
  /** drawn by the overlay: its main view (the page's cube of: its strip, its view kept apart) or a view beside it */
  fx?: { part: 'main' | 'sub', of: string };
  /** KEEP on the strip: what the cube shows (a sequence, a motion) kept as a library path */
  keep?: { cmd: string, args?: CommandArgs, label?: string, tip?: string } | null;
  /** each axis said in the field's units on the strip (else through the point's bound value: its min, max and fmt) */
  fmt?: (((v: number) => string) | null | undefined)[];
  /** by touch (LO-RES): the least a handle is, in px; a region only a wheel moves is no target */
  touch?: number;
  /** what is read stands still (a response, not a wave that runs); the cube still turns and coasts */
  still?: boolean;
}
/** a cube's own state between frames; drawn: where the point was drawn last, on the view's main space (x, y) */
interface CubeState { at: number[]; trail: { at: number[], t: number }[]; key: string; view: CubeViewName; phase: number; sel: number; hover: number[] | null; drawn?: number[] | null;
  /** the place under the pointer last frame; a press on the point (held: playing); a drag being recorded; a turn's last move and its coast; the fields read */
  seen?: number[] | null; press?: { t0: number, on: boolean } | null; rec?: { t0: number, g: { x: number, y: number, z: number, t: number }[] } | null;
  spin?: { v: number[], t: number }; coast?: { v: number[], t: number, t0: number, done: number } | null;
  /** editing a path: a click's place (WIRE's empty space, a mark), waiting out a double-click (which squares the cube on, or takes a place off) */
  pend?: { p: number[], t: number, mg: string, at: number, view: CubeViewName } | null;
  /** of several points, the chosen; drawn as a flat set's sheet (WIRE), and how many of its frames stood on it */
  psel?: number; flat?: boolean; ridges?: number; fan?: string | null; fanAt?: number[]; fanOff?: number[];
  /** where it was drawn (its box), the step of the ladder, and what the frame drew (docs/HIG.md 13, "Pixel rules") */
  box?: Rect; step?: CubeStep; m?: CubeMetrics }
/** the size ladder's step a cube drew at (docs/HIG.md 13): glyph, the point on one face, two pads, the full view */
type CubeStep = 'glyph' | 'face' | 'two' | 'full';
/** what a cube's frame drew, in px (0: none drawn): read back by the tests of the pixel rules */
interface CubeMetrics { step: CubeStep; point: number; near: number; far: number; pathSel: number; path: number; read: number; place: number; grab: number; ticks: number; corners: number; lattice: number; names: number; fanned?: number }
interface CubeKit {
  (id: string, x: number, y: number, w: number, h: number, o: CubeDesc): void;
  VIEWS: CubeViewName[];
  /** the pixel rules (docs/HIG.md 13) and the size ladder's thresholds, by the shorter side */
  PIX: Record<string, number>;
  LADDER: { glyph: number, face: number, two: number };
  /** lay the cube over the page (again, or none: close); drawn by the screen after the page, over R */
  focus(id: string | null): void;
  overlay(R: Rect, opt?: { touch?: number, row?: number, btn?: any, num?: (id: string, x: number, y: number, w: number, h: number, o: any) => void }): boolean;
  /** a picture's EXPAND: cube id's corner control at the top right of the box x, y, w; its side */
  corner(id: string, x: number, y: number, w: number, col: Colour): number;
  /** each view's name, as its button says it */
  NAMES: Record<string, string>;
  /** the views a cube can show (TORUS only with an axis wrapped) */
  viewsOf(o: CubeDesc): CubeViewName[];
  /** the tools of the path a cube shows (A.pathTools), or null */
  toolsOf(o: CubeDesc): ReturnType<S88App['pathTools']>;
  /** the view it shows at a size (remembered per cube, else SLICES when small, else its own) */
  viewOf(id: string, o: CubeDesc, w: number, h: number): CubeViewName;
  state(id: string): CubeState | undefined;
  /** a lighter tint of a colour (a path's) */
  light(c: Colour): Colour;
  /** lattice place k of n along an axis, 0..127 (a wrapped axis: one turn is 128) */
  lattice(k: number, n: number, wrap?: boolean): number;
  /** where a cube's point has been (its trail), as places to walk again: at most sixteen, the time between each */
  retrace(id: string): CubePlace[];
  /** a bound value (C.bind's) as the cube's own 0..127 */
  norm(b: any): number;
  /** where a path is at the song's time while it plays (null when stopped), walked as the engine walks one: for a path no engine walks */
  songAt(key: string, path: CubePath, o?: { ms?: number, from?: number, bpm?: number }): number[] | null;
  /** a place along an axis said in the field's own units (o.fmt, else the point's bound value) */
  said(o: CubeDesc, a: number, v: number, pb?: any[] | null): string;
}

/** K.paths: where a path dropped goes (o.drop(i, dest) for a control; a cube oscillator's region: its PATH), the paths
 * of the sound beside the library's, and the panel's colour */
interface PathsOpts { edit?: boolean; drop?: (i: number, dest: any) => void; col?: Colour; tools?: boolean; sound?: boolean; dropSound?: (n: number, dest: any) => void }

// ======================================================================= K.picture (toolkit/picture.js)
/** a handle on a picture: its role, its knob's place (0..1, where the point stands), set(v, merge) (a drag's values
 * share its merge key: one undo step), its name and its value said in units (text), the command it names (cmd, args),
 * dir -1 when right or up is less, def what a double-click puts back */
interface PictureHandleDesc { role: PictureRole; value: number; set(v: number, merge?: string): void; label?: string; text?: string; unit?: string; cmd?: string; args?: CommandArgs; dir?: number; def?: number; /** a frequency setting's: its value 0..1 in Hz (a response stands it on the curve's frequency) */ hz?: (v: number) => number }
/** a picture, described: its kind, what the probe measured, its handles, its colour, the window in beats (taps; a cycle's own from its period when not given),
 * the glyph's click and the command it names, a tip */
interface PictureDesc { kind: PictureKind; data?: PictureData | null; handles?: PictureHandleDesc[]; col?: Colour; beats?: number; click?: () => void; cmd?: string; tip?: string;
  /** the cube whose EXPAND corner it carries (an effect's face) */ expand?: string; /** by touch: a handle's least grab (LO.MIN) */ touch?: number }
/** a picture's own state between frames; m: what the last frame drew (the tests read it) */
interface PictureState { /** the drawing's box, inside the frame */ area?: Rect; /** a response's frequency handle: its value's place along the drawing */ posX?: ((v: number) => number) | null; touch?: number; data?: PictureData | null; sel: number; pend: Map<string, number> | null; hs?: PictureHandleDesc[]; from?: number[] | null; at?: number[] | null; k?: number; mg?: string; kv?: Map<string, number> | null; resets?: number; box?: Rect;
  m?: { step: 'glyph' | 'face' | 'full'; read: number; guide: number; handle: number; grab: number; texts: number } }
interface PictureKit {
  (id: string, x: number, y: number, w: number, h: number, o: PictureDesc): void;
  KINDS: PictureKind[];
  PIX: { read: number; guide: number; handle: number; grab: number; reach: number; rail: number; band: number; gap: number };
  LADDER: { glyph: number; face: number };
  state(id: string): PictureState | undefined;
  /** a handle of this picture is being dragged (a page measuring again asks the probe for a draft) */
  dragging(id: string): boolean;
  /** what the probe measured for picture id: at most one measure a frame for the screen, a draft while it is dragged */
  measure(id: string, src: S88EffectRead | MicroProg, knobs: ArrayLike<number>, kind: PictureKind, o?: { bpm?: number, beats?: number, period?: number, draft?: boolean }): PictureData | null;
}
