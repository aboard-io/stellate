// Types several files of the command layer share: a menu's item, a cube on the path, the video chip and its module.
// Not loaded by the page.
/** a colour: a palette name ('ink', 'select', 't3') or '#rrggbb' */
type Colour = string;
/** a canvas to put RGBA bytes into */
interface RgbaCanvas { canvas: HTMLCanvasElement; put(bytes: ArrayLike<number>): void }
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
  /** the heading it is listed under */
  group?: string; firstGroup?: boolean;
}
/** a place of a path, 0..127 on each axis; time in ms to reach it from the one before (or sync, a note length) */
interface CubePlace { x: number; y: number; z: number; time?: number; sync?: number; smooth?: number }
/** a path as a cube shows it: its places, its loop and release points, where the engine has it */
interface CubePath { places: CubePlace[]; loop?: number; rel?: number; col?: Colour; live?: number[] | null; song?: boolean; axis?: 'x' | 'y' | 'z'; name?: string }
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
type VseStats = { layers?: number[]; cost: number; next: number; budget: number; drawn: number; frame: number; vram: number };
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
/** the module's colour cycling (43.18; a module built before has none) */
interface VseModule {
  _vse_clip_cycle_clear?: (slot: number) => void; _vse_clip_cycle_add(slot: number, lo: number, hi: number, rate: number, beat: number, rev: number, on: number): void;
  _vse_clip_cycles(slot: number): number;
  /** MOTION and SOLID (43.33): a module built before has none */
  _vse_scene_buf?: (n: number) => number; _vse_scene?: (slot: number, n: number) => number; _vse_scene_time?: (slot: number, t: number) => void;
  _vse_scene_draw?: (slot: number, t: number) => number; _vse_scene_stat(k: number): number; _vse_scene_px(slot: number): number;
}
/** emscripten's module for the chip (src/vse88/VseApi.cpp's exports) */
interface VseModule {
  HEAPU8: Uint8Array; HEAPU16: Uint16Array;
  _vse_buf(): number; _vse_ibuf?: () => number; _vse_prog?: (ch: number, slot: number, n: number) => number; HEAP32?: Int32Array; _vse_size?: (wide: number) => void; _vse_w(): number; _vse_h(): number; _vse_init(fps: number): void;
  _vse_set(ch: number, p: number, v: number): void; _vse_master(p: number, v: number): void; _vse_text(ch: number, n: number): void;
  _vse_title(n1: number, n2: number, sung: number, frac: number, dots: number): void; _vse_crawl(n: number, speed: number, bg: number, fg: number): void;
  _vse_cart?: (on: number) => void;
  _vse_disk?: (on: number) => void;
  _vse_clip_alloc(slot: number, frames: number): number; _vse_clip_pal(slot: number): number; _vse_clip_frame(slot: number, f: number): number;
  _vse_pitch_clear(): void; _vse_pitch_add(start: number, len: number, note: number): void;
  _vse_note_on(ch: number, n: number, v: number): void; _vse_note_off(ch: number, n: number): void; _vse_all_off(): void;
  _vse_tick(): number;
  _vse_sample(): number;
  _vse_layer_cost(layer:number): number;
  _vse_cost(): number; _vse_next_cost(): number; _vse_budget(): number; _vse_frames_drawn(): number; _vse_frame_no(): number; _vse_vram(): number;
  _vse_opacity(ch: number): number; _vse_note(ch: number): number; _vse_checksum(): number; _vse_rgba(): number;
  _vse_wipe_count(): number; _vse_wipe_families(): number; _vse_wipe_family(i: number): number; _vse_wipe_name(i: number): number;
  _vse_wipe_family_name(f: number): number; _vse_wipe_icon(i: number, w: number, h: number): number;
  _vse_type?(font: number, size: number, n: number): number; _vse_type_w(): number;
}
/** a word over the notes (W.labels): i the note it sits on, e the note it edits, its text, the top of its onset */
interface WordLabel { i: number; e: number; txt: string; top: boolean; g: number[] }
/** the page's buffer (ui/sound-buffer.js) */
interface SoundBuffer { readonly hint: AudioContextLatencyCategory | number; readonly choice: string; readonly told: { gaps: number; lost: number; choice: string; size: number }; choose(choice: string, playing?: boolean): void; ready(hand: boolean): number; look(q: { wall: number; behind: number; dry?: number; heard: boolean; rest: boolean }): void }
interface S88WebApi {
  /** whether the status that is read was made after the engine's last answer */
  statusOrder?: { answered(): void; fresh(): boolean; runs(): boolean };
  readonly guestCount?: number;
  compare?(reset: () => void): {
    mine: GainNode; reference: GainNode; output: GainNode; release(): void
  } | null;
  /** Borrowed interleaved stereo, transferred to the worklet as soon as this returns. */
  onSungPart?(job: { media: number; sung: object }, from: number, data: Float32Array): void;
  /** a take's part k (65536 frames at most, stereo) or null; a piece of one put in: its id (44.12) */
  takePart?(take: number, k: number): Promise<Float32Array | null>; takePut?(take: number, meta: object, x: Float32Array): Promise<number>;
  previewSong?(json: string, position: (steps: number) => void, ended: () => void): () => void;
  /** an engine of its own beside the project's, the wave cubes in it, unconnected (web-backend.js) */
  engine?(o?: { signal?: AbortSignal, status?: (s: any) => void, failed?: (why: string) => void }): Promise<{ node: AudioWorkletNode, context: AudioContext, call: (cmd: string, ...args: unknown[]) => Promise<any>, samples: () => Promise<void>, card: (name: string) => Promise<void>, singerMan: () => Promise<void>, dispose: () => void }>;
  masterScope?():Float32Array|null;
  masterSpectrum?():Uint8Array|null;
  masterScopeData?():{mono:Float32Array;l:Float32Array;r:Float32Array;bins:Uint8Array;sampleRate:number}|null;
  loadStudioBanks?():Promise<void>;
  call: EngineCall;
  addEventListener(name: string, fn: (json: string) => void): void;
  removeEventListener(name: string, fn: (json: string) => void): void;
  /** the sound started (after a gesture) */
  start(): boolean;
  wakeFrom(w: Window): void;
  /** the engine's node made again, the ROMs and the song put back (after a failure; web-backend.js) */
  revive?(): Promise<void>;
  /** what plays the song: the engine's node, to look at */
  output?(): AudioWorkletNode | null;
  /** how much sound is kept ready, and the gaps counted (ui/sound-buffer.js) */
  soundBuffer?(): SoundBuffer | null;
  latency?(): number; ahead?(): number;
  /** the audio context, null before it is made (the native machine's is a stand-in: only its state and its rate) */
  context(): AudioContext | null;
  ready(): Promise<void>;
  /** THE SINGER's card, or the man's, fetched and put in: true when it is in */ loadSinger?(who?: 'woman' | 'man'): Promise<boolean>;
  /** the song the page begins with, until it has the one that was kept */ firstSong?(): Promise<string>;
  /** the ROMs in the engine: they stream in behind the start */ banks?(): Promise<void>;
  midi(status: number, d1: number, d2: number): void;
  enableMidi(): Promise<boolean>;
  /** MIDI out and clock in (section 60): the devices, the setup, the clock in's state */
  midiPorts?: () => { inputs: { id: string, name: string }[], outputs: { id: string, name: string }[] };
  midiSetup?: (c: object) => unknown;
  tapWatch?: (placeKind: number, index: number, slot: number, kind: number, hz: number) => Promise<{ id: number; error?: string }>;
  tapStop?: (id: number) => Promise<boolean> | void;
  onTapBytes?: (fn: (bytes: Uint8Array, len: number) => void) => void;
  tapMode?: () => 'sab' | 'transfer';
  midiClock?: () => { lock: boolean, bpm: number, playing: boolean } | null;
  midiSysex?: (b: ArrayLike<number>, port: number) => number;
  /** the memory budget as the screen last read it (os/app/budget.js puts it in) */
  budgetRaw: (() => Partial<EngineBudget> | null) | null;
  /** the native machine's */
  native?: boolean;
  clipboard?: { write(s: string): Promise<unknown> | void; read(): Promise<unknown> };
  keyFocus?: (on: boolean) => unknown;
  /** the native machine's start-up log, and its version (a count of changes) */
}
/** the plugin's web view (JUCE): its backend, the native function's events */
interface JuceBackend {
  addEventListener(name: string, fn: (e: any) => void): void; // (each event its own payload)
  emitEvent(name: string, payload: unknown): void;
}
interface JuceGlobal { backend: JuceBackend }
/** the native machine's own calls: the clock the start-up log reads */
interface S88Natives { clock?: () => number }
/** claude.ai's page API, where the page runs inside an artifact */
interface ClaudeHost { use?(name: 'downloads'): DownloadsCap | Promise<DownloadsCap> }
declare function importScripts(...urls: string[]): void;
/** emscripten's module for the engine (as ui/types/worklet.d.ts has it): the calls compute.js makes */
interface S88EngineModule {
  HEAPF32: Float32Array;
  _s88_sung_build(id: number, request: number): number;
  _s88_take_part(id: number, k: number): number;
  _s88_take_part_frames(id: number, k: number): number;
  _s88_take_put(id: number, meta: number, x: number, frames: number): number;
  HEAPU8: Uint8Array;
  lengthBytesUTF8(s: string): number; stringToUTF8(s: string, p: number, n: number): void; UTF8ToString(p: number): string;
  _malloc(n: number): number; _free(p: number): void;
  _s88_init(rate: number, block: number): void;
  _s88_heap_ask?: (bytes: number) => number; // (src/stellate88/Heap.h)
  _s88_call(cmd: number, args: number): number;
  _s88_load_library(json: number, p: number, n: number): number | boolean;
  _s88_load_card(name: number, json: number, p: number, n: number): number;
  _s88_load_tables(json: number, p: number, n: number): number | boolean;
}
/** a file read at once, a piece of it (wasm/post.js) */
type PieceReader = (file: string, at: number, bytes: number) => Uint8Array | null;
interface EnginePieces {
  open(files: { lib?: object; tables?: object; cards?: object[] }): PieceReader;
  run<T>(read: PieceReader, give: () => T): T;
}
declare var S88Engine: { (o: { wasmBinary: ArrayBuffer; print(): void; printErr(): void }): Promise<S88EngineModule>; of(program: WebAssembly.Module | ArrayBuffer, o: { print(): void; printErr(): void }): Promise<S88EngineModule>; pieces(m: S88EngineModule): EnginePieces };
