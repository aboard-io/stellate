// hires-b's members of the app (S88App) and the screen (S88V), for TypeScript's checker. Not loaded by the page.
// The members its files define: hires/pages/v-driver.js, hires/pages/v-mod.js, hires/pages/v-arrange.js, hires/pages/v-voice.js, hires/pages/v-chords.js, hires/pages/v-band.js, hires/pages/v-sample.js, hires/pages/v-files.js, hires/pages/v-audio.js, hires/pages/v-desk.js, hires/words.js, hires/vid.js, hires/channel.js.
interface S88AppApi {
}
interface S88ScreenApi {
  /** DRIVER's drawing, for SOUND and LO-RES (v-driver.js) */
  drv: DriverDraw;
  chip: Record<string, any>; // CHIP's drawing, for LO-RES (v-chip.js)
  // MOD (v-mod.js)
  /** a route's amount slider in its unit: get, set, range, step and format over the song's amount */
  amtBind(m: Route, k: number): AmtBinding;
  /** the menu a right-click opens on a destination: MODULATE, AUTOMATE, and what the control adds of its own */
  destMenu(dest: RouteDest, x: number, y: number, extra: MenuItem[]): void;
  /** an LFO's picture: two cycles */
  lfoPic(L: LfoShape, x: number, y: number, w: number, h: number, col: Colour, id?: string, tip?: string): void;
  /** DRAWN's steps, drawn; a drag across them draws */
  lfoStepsBox(id: string, L: Lfo, k: number, x: number, y: number, w: number, h: number, col: Colour): void;
  // the VOICE operator (v-voice.js)
  /** the throat as it sings (o.label false: no phoneme under it) */
  tractView(id: string, x: number, y: number, w: number, h: number, o?: { label?: boolean }): void;
  SUNG_CUBE: S88AppApi['SUNG_CUBE'];
  cubeNow: S88AppApi['cubeNow'];
  squareNow: S88AppApi['squareNow'];
  wordAt: S88AppApi['wordAt'];
  cubeView: { (id: string, x: number, y: number, w: number, h: number, o?: { touch?: number }): void; at?: { x: number, y: number, z: number } | null }; // (v-voice.js: THE CUBE, 47.3)
  /** a tutorial's step in the status bar's place (v-help.js): true when it drew */
  startStudy(key: string): void;
  studyStrip():void;
  /** the one rect left lit this frame: the rest of the window dimmed, the chrome too */
  spot: Rect | null;
  /** the rooms drawn in their own file (v-room-surfaces.js), by surface */
  roomViews: Record<string, (spec: any, x: number, y: number, w: number, h: number) => void>;
  /** a room's top (step, progress, the sentence: returns where it ends) and its buttons for now (returns their top), for the room views */
  roomTop(spec: any, x: number, y: number, w: number): number;
  roomButtons(spec: any, x: number, y: number, w: number, h: number, mine: { id: string, cmd: string, label: string, icon?: string, args?: any }[]): number;
  roomMeter(id: string, sc: RoomScore, x: number, y: number, w: number, dark: boolean): number;
  /** both decks close, around now (v-dj.js) */
  djClose(x: number, y: number, w: number, h: number): void;
  rollHint(x:number,y:number,w:number,h:number,mx:number,my:number,pitches:number[]):void;
  studyTarget(x:number,y:number,w:number,h:number,first:boolean):void;
  tutorialPointer(x:number,y:number,size:number):void;
  tutorialGrid?:{x:number;step:number;row?:(pitch:number)=>number;height?:number};
  stepPointer?:{x:number;y:number;dy:number};
  loopRulerRect?:Rect;
  arrangeFocus?:{rect:Rect; bottom:number; right:number};
  tutorialFocus(y:number,w:number,top:number):void;
  tutorialStrip?(y: number, w: number): boolean;
  /** a VOICE operator's card, expanded: the choir, the singer, the vowel square */
  voicePanel(op: Operator, k: number, x: number, y: number, w: number, h: number): void;
  /** the vowel square in (x, y, s) (o.legs false: no leg times on the path) */
  vowelSquare(id: string, x: number, y: number, s: number, o?: { legs?: boolean }): void;
  // CHORDS (v-chords.js)
  /** the chord picked, as a strip to edit: its height (0: none picked) */
  fifths(r:Rect,compact?:boolean):void;
  chordEditor(x: number, y: number, w: number): number;
  /** CHORDS's VOICES view (v-chords-voices.js): sequence p's chords on a piano roll, their notes dragged, the bass lane */
  chordLetters: (ch: Chord, s: Song) => string;
  chordVoices: ((r: Rect, p: number) => void) & { last?: { xs: number[]; lo: number; hi: number; ry: number; rh: number; row: number } };
  /** a chord as a block on a lane (ARRANGE's chord lane, GENRE DESIGN's): its name where it fits in the view gx..gx+gw */
  chordBlock(x0: number, y: number, ww: number, h: number, nm: string, sel: boolean, first: boolean, alt: boolean, gx: number, gw: number): void;
  /** a section on a timeline (ARRANGE's scene lane, GENRE DESIGN's form): its block, ghost or chosen, and its grip */
  sectionBlock(xx: number, sy: number, ww: number, sh: number, col: string, ghost: boolean, sel: boolean): void;
  /** ARRANGE's chord lane: each section's chords as blocks along the timeline */
  chordLane(x: number, y: number, h: number, gx: number, gw: number, labW: number, bx: (bar: number) => number, bw: number, b0: number, visBars: number,
    hwheel: (px: number, e?: PointerInfo) => void, vwheel: (d: number, shift?: boolean) => void): void;
  // SAMPLE (v-sample.js)
  /** where sample si is playing now: a line for each voice, the loop shaded */
  samplePlayhead(si: number, s: Sample | null | undefined, x: number, y: number, w: number, h: number): void;
  /** the zone the waveform shows (-1 none) */
  sampleShown: number;
  /** FILES' lists, for LO-RES's FILES (v-files.js) */
  files: Pick<FilesParts, 'KINDS' | 'allOf' | 'catOf' | 'shownPresets' | 'diskItems' | 'INITS' | 'loadArgs'> & { refresh(): void };
  /** a take's waveform from frame to frame (v-audio.js) */
  audioWave(x: number, y: number, w: number, h: number, id: number, from: number, to: number, col: Colour): void;
  // the MXA-88 desk (v-desk.js)
  /** a GROUP's strip */
  groupStripDraw(g: number, x: number, y: number, w: number, h: number): void;
  /** a keyed insert's KEY row: what it listens to, and the key's high-pass */
  keyRow(A: CommandArgs, it: Insert, x: number, y: number, w: number): void;
  /** the master's rows: its EQ, MONO, A/B and the phase meter */
  stereoMeter(x:number,y:number,w:number):void;
  masterDesk(x: number, y: number, w: number): void;
  /** a drum pad's strip */
  padStripDraw(t: number, p: number, x: number, y: number, w: number, h: number, source?:Insert): void;
  /** a send bar with its PRE switch */
  sendRow(id: string, x: number, y: number, w: number, h: number, bind: SliderOpts, preCmd: string, preArgs: CommandArgs, col: Colour): void;
}

// ======================================================================= the VSE-88's interface (ui/os/video/vse.js), as vid.js drives it
/** the chip's calls (a backend's: the WebAssembly module's, or a port's) */
interface VseChip {
  /** the chip anew at 30 or 25 frames a second, WIDE or not: the picture's size */
  start(fps: number, wide: number): { w: number; h: number };
  set(ch: number, param: number, v: number): void;
  master(param: number, v: number): void;
  text(ch: number, s: string): void;
  title(l1: string, l2: string, sung: number, frac: number, dots: number): void;
  crawl(s: string | null, speed: number, bg: number, fg: number): void;
  cart(on: number | boolean): void;
  disk(on: number | boolean): void;
  /** a clip memory slot ({pal: 256 12-bit colours, frames, its colour cycling}, or null to empty it): the frames that fitted */
  clip(slot: number, c: { pal: ArrayLike<number>; frames: ArrayLike<number>[]; cycle?: VidCycle[] } | null): number;
  /** a slot's colour cycling alone (43.18): its ranges, in order (a backend without it: the whole clip again) */
  cycle?(slot: number, ranges: VidCycle[] | undefined): void;
  /** a channel's pixel microcode (43.20): slot 0 USER source, 1 USER effect, 2 USER wipe; null none. false: refused */
  prog?(ch: number, slot: number, ints: number[] | null): boolean;
  /** MOTION and SOLID (43.33): a scene list into a clip slot (null: none). false: refused */
  scene?(slot: number, ints: ArrayLike<number> | null): boolean;
  /** the slot's scene's time, in 256ths of a sixteenth */
  sceneTime?(slot: number, t: number): void;
  /** the slot's scene drawn now at t (the tests): its frame (320 x 200) and what it cost */
  sceneDraw?(slot: number, t: number): { px: Uint8Array; cost: number; pixels: number; tris: number } | null;
  pitch(bars: { start: number; len: number; note: number }[]): void;
  noteOn(ch: number, n: number, v: number): void;
  noteOff(ch: number, n: number): void;
  allOff(): void;
  /** a frame period: true if it drew a new picture */
  tick(sample?:boolean): boolean;
  stats(): VseStats;
  opacity(ch: number): number;
  note(ch: number): number;
  checksum(): number;
  /** the picture, w x h x 4 (copy false: a view, good until the next call) */
  rgba(copy: boolean): Uint8Array;
  wipeCount(): number;
  wipeFamilies(): number;
  wipeFamily(i: number): number;
  wipeName(i: number): string;
  familyName(f: number): string;
  wipeIcon(i: number, w: number, h: number): Uint8Array;
  /** one line of the type ROM's letters (PAINT's TEXT, 43.18): a coverage mask, w x h, left 8 px in, its baseline at size * 5 / 4 + 4; width: what the line takes. A backend without it: none */
  type?(font: number, size: number, s: string): { w: number; h: number; mask: Uint8Array; width: number } | null;
}
/** the last frame's cost, the next's, the budget a frame, the frames drawn, the frame number, the video RAM in use */
type VseStats = { layers?:number[]; cost: number; next: number; budget: number; drawn: number; frame: number; vram: number };
/** the module's factory (VSE88): its options to the module */
type VseFactory = (o: { wasmBinary?: ArrayBuffer | Uint8Array; print(): void; printErr(): void }) => Promise<unknown> | unknown;
/** window.S88Vse: the calls, to whichever backend is in, and the loading */
interface S88VseApi extends VseChip {
  independent(): Promise<VseChip>;
  /** a channel's parameters by number (src/vse88/VseApi.cpp's VseParam) */
  P: Record<'GEN' | 'SEED' | 'SPEED' | 'FADER' | 'BLEND' | 'MUTE' | 'SOLO' | 'ENV_ON' | 'A' | 'D' | 'S' | 'R' | 'X' | 'Y' | 'ZOOM' | 'LEVEL' | 'WIPE' | 'WIPE_POS' | 'CLIP' | 'LOOP_A' | 'LOOP_B' | 'PINGPONG' | 'WIPE_SOFT' | 'WIPE_BORDER' | 'WIPE_BCOL' | 'WIPE_REV' | 'FONT' | 'LOOK' | 'K0' | 'ROT_X' | 'ROT_Y' | 'ROT_Z' | 'EYE' | 'CLIP_BEATS' | 'SONG_STEP' | 'CLIP_AGE' | 'CLIP_RATE' | 'CLIP_OFFSET' | 'CLIP_REPEAT' | 'CLIP_REVERSE' | 'CLIP_HOLD' | 'MIRROR' | 'HUE_STEP' | 'JOIN' | 'STRIDE' | 'ALTERNATE' | 'FLIP' | 'CLOCK_TEMPO', number>;
  /** the master's (VseMaster) */
  MS: Record<'TRAILS' | 'ECHO' | 'ECHO_MIX' | 'STROBE' | 'SCAN' | 'PULSE' | 'TEMPO' | 'AA' | 'PREVIEW_FRAME', number>;
  state: 'OFF' | 'LOADING' | 'ON' | 'NONE';
  /** the reason when NONE */
  why: string;
  SCRIPT_MS: number;
  factory: VseFactory | null;
  wasmBinary: ArrayBuffer | Uint8Array | null;
  useFactory(f: VseFactory | null): void;
  use(b: VseChip | null): void;
  ready(): boolean;
  backend(): VseChip | null;
  load(): Promise<void> | null;
  /** the backend's type, or null where it has none */
  type(font: number, size: number, s: string): { w: number; h: number; mask: Uint8Array; width: number } | null;
  /** the backend's scenes (43.33), or nothing where it has none */
  scene(slot: number, ints: ArrayLike<number> | null): boolean;
  sceneTime(slot: number, t: number): void;
  sceneDraw(slot: number, t: number): { px: Uint8Array; cost: number; pixels: number; tris: number } | null;
}
declare var S88Vse: S88VseApi;
/** the module's colour cycling (43.18), beside its calls in ui/types/shell.d.ts (a module built before has none) */
interface VseModule {
  _vse_clip_cycle_clear?: (slot: number) => void; _vse_clip_cycle_add(slot: number, lo: number, hi: number, rate: number, beat: number, rev: number, on: number): void;
  _vse_clip_cycles(slot: number): number;
  /** MOTION and SOLID (43.33): a module built before has none */
  _vse_scene_buf?: (n: number) => number; _vse_scene?: (slot: number, n: number) => number; _vse_scene_time?: (slot: number, t: number) => void;
  _vse_scene_draw?: (slot: number, t: number) => number; _vse_scene_stat(k: number): number; _vse_scene_px(slot: number): number;
}

// ======================================================================= the words (hires/words.js)
/** the roll's grid, as W.rollWords draws the words on it: the step's x and width, the rows, the grid's edges */
interface WordsRollGrid { gx: number; sw: number; y0: number; rh: number; rows: number; rowOf(n: number): number; len: number; x0: number; x1: number }
/** a word drawn on the roll (W.labels): i the note it sits on, e the note it edits, its text, the top of its onset */
interface WordLabel { i: number; e: number; txt: string; top: boolean; g: number[] }

// ======================================================================= MOD (v-mod.js)
/** a route's amount as a slider shows it, in its unit (V.amtBind) */
interface AmtBinding { get(): number; set(v: number): void; min: number; max: number; def: number; step: number; fmt(v: number): string }

// ======================================================================= DRIVER (v-driver.js)
/** what a table's picture is told: its id, the row the note plays (-1 none, -2 past the END), the note's ticks (-1
 *  none), the row picked; small: no row numbers; cell: WAVE's narrowest cell */
interface DriverPicOpts { id: string; play: number; tick: number; sel: number; small?: boolean; cell?: number }
/** DRIVER's drawing, for SOUND and LO-RES (V.drv) */
interface DriverDraw {
  sim: S88AppApi['driverParts']['sim'];
  picture(drv: Driver, pt: Patch, k: number, x: number, y: number, w: number, h: number, o: DriverPicOpts): void;
  targets(c0: CommandCtx | { drum: boolean }, pt: Patch, k: number, x: number, y: number, w: number, h: number, idp: string, lo?: boolean): void;
  waveFn(kind: string, v: number, pw?: number | null): (p: number) => number;
  liveOf: S88AppApi['driverParts']['liveOf'];
  TNAME: string[]; TCOL: string[];
  DRIVES: S88AppApi['driverParts']['DRIVES'];
  drivable: S88AppApi['driverParts']['drivable'];
  /** the tables that reach operator k: ARP (the note) and, by their targets, WAVE and PULSE */
  drivenBy(pt: Patch | null | undefined, k: number): string[];
}
