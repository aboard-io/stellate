/** V.header's options */
interface HeaderOpts { col?: Colour | null; back?: string; viewCol?: Colour; views?: { id?: string, cmd?: string, args?: any, label?: string, icon?: string | null, on?: boolean, w?: number, [k: string]: any }[]; actions?: ({ id?: string, cmd?: string, args?: any, label?: string, icon?: string | null, w?: number, menu?: any, more?: string, [k: string]: any } | null | false | undefined)[] }
// shell's members of the app (S88App) and the screen (S88V), for TypeScript's checker. Not loaded by the page.
// The members its files define: hires/screen.js, hires/boot.js, shell/main.js, shell/drop.js, host/browser.js, ui/web-backend.js, video/vse.js, ui/compute.js.
interface S88AppApi {
}
interface S88ScreenApi {
  /** THE CONSOLE's little roll (main.js): A.consolePreview drawn in a box */
  consoleRoll?(x: number, y: number, w: number, h: number, pv: ReturnType<S88AppApi["consolePreview"]>): void;
  /** where THE CONSOLE's strip starts while it is open, the screen's foot while not (main.js) */
  consoleTop?(): number;
  /** open a page by its key (an old name is redirected: V.ALIAS) */
  go(key: string): void;
  /** a header strip at the top of a page; the rect under it */
  /** the header of every page (docs/HIG.md 5): the views as tabs, the actions from the right (at most five, the rest under MORE). hx, hw: the strip's free span */
  header(r: Rect, title: string, icon?: string | null, o?: Colour | null | HeaderOpts): Rect & { hx: number, hw: number };
  /** the header's colour this frame (the page tab joins it) */
  headerCol: Colour | null;
  say(s: string): void;
  about(): void;
  /** the start-up screen (ui/os/hires/boot.js) */
  boot: S88BootScreenApi;
  /** why the engine did not start, in words */
  bootError?: string;
  /** a frame drawn now (the tests) */
  draw(): void;
  importSong(): Promise<OpenFilesResult | undefined>;
  padMenu(id: string, x: number, y: number, t: number): void;
  /** the screen started: the engine, the library, the song */
  ready: Promise<boolean>;
  /** the song saved under a name (its own by default); its PNG, or null */
  saveSong(name?: string): Promise<Uint8Array | null>;
  /** the tab lit: the page's, or its parent's */
  tabOn: string;
  textFocus(): void;
  trackTools(x: number, y: number, h: number, ink?: Colour): void;
  // drop.js: files dropped on the machine
  dragEnd(): void;
  dragOver(n?: number): void;
  drawDrop(): void;
  /** files held over the window: when last seen, how many */
  drop: { t: number; n: number } | null;
  dropShowing(): boolean;
  openFiles(files: (InstFile | null | undefined)[] | null | undefined): Promise<OpenFilesResult>;
  /** LO-RES (ui/os/lores/lo-frame.js): what the rest of the screen reads of it */
  lo?: S88LoRes;
}

/** VID's FULL SCREEN, drawn instead of the screen while it is on (ui/os/hires/pages/v-vid.js; main.js asks first) */
interface VidApi { drawFull(): boolean }

/** what opening dropped files did */
interface OpenFilesResult { ok: boolean; kind: 'song' | 'instrument' | 'sample' | 'model' | 'voices' | 'none'; text: string }

// (LO-RES's own namespace, V.lo: S88LoRes in ui/types/lores.d.ts)

// ======================================================================= the start-up screen (ui/os/hires/boot.js): window.S88BootScreen
type BootMode = 'full' | 'short' | 'off';
interface BootScreenState {
  open: boolean; s0: number | null; mode: BootMode; skip: boolean; ready: boolean; readyAt: number;
  crash: string | null; choice: 'again' | 'go' | null; asked: boolean; last: number;
  /** the press that opens the machine (FULL) */
  go?: boolean;
  /** its own frames running */
  loop?: boolean;
}
/** an extension: a check that finds what this machine has, after the part it stands on */
interface BootExt { id: string; after: string; label: string; icon: string; test(): string | number | boolean | null | undefined }
/** a region the memory test counts */
interface BootRegion { name: string; at: number | null; size: number }
interface S88BootScreenApi {
  MIN_MS: Record<BootMode, number>;
  MEMTEST_MS: number;
  STUCK_MS: number;
  MODES: BootMode[];
  NAMES: Record<BootMode, string>;
  mode(): BootMode;
  setMode(m: BootMode): void;
  MAKER: string;
  NOTICES: string[];
  smallPrint(d?: Date): string;
  state: BootScreenState;
  showing(): boolean;
  lines(): BootLine[];
  EXT: BootExt[];
  extensions(final?: boolean): void;
  settled(err?: unknown): void;
  replay(mode?: BootMode): void;
  input(e?: { metaKey?: boolean; ctrlKey?: boolean } | null): boolean;
  cyclePhase(t: number): number;
  logoWidth(c: number): number;
  logo(x: number, y: number, c: number): { w: number; h: number; word: number };
  regions(): BootRegion[];
  dawBooted?: boolean;
  launchDawSplash?(force?: boolean): boolean;
  draw(): boolean;
  /** drawing its own frames (until main.js's loop takes over) */
  ownLoop: boolean;
}

// ======================================================================= the browser's backend (ui/web-backend.js; the native machine's src/machine/js/host.js): window.S88Web
interface S88WebApi {
  /** a take's part k (65536 frames at most, stereo) or null; a piece of one put in: its id (44.12) */
  takePart?(take: number, k: number): Promise<Float32Array | null>; takePut?(take: number, meta: object, x: Float32Array): Promise<number>;
  previewSong?(json: string, position: (steps: number) => void, ended: () => void): () => void;
  /** an engine of its own beside the project's, the wavetables in it, unconnected (web-backend.js) */
  engine?(o?: { status?: (s: any) => void, failed?: (why: string) => void }): Promise<{ node: AudioWorkletNode, context: AudioContext, call: (cmd: string, ...args: unknown[]) => Promise<any>, dispose: () => void }>;
  masterScope?():Float32Array|null;
  output?(): AudioWorkletNode | null;
  masterSpectrum?():Uint8Array|null;
  masterScopeData?():{mono:Float32Array;l:Float32Array;r:Float32Array;bins:Uint8Array;sampleRate:number}|null;
  loadStudioBanks?():Promise<void>;
  call: EngineCall;
  addEventListener(name: string, fn: (json: string) => void): void;
  removeEventListener(name: string, fn: (json: string) => void): void;
  /** the sound started (after a gesture) */
  start(): boolean;
  /** the engine's node made again, the ROMs and the song put back (after a failure; web-backend.js) */
  revive?(): Promise<void>;
  /** the audio context, null before it is made (the native machine's is a stand-in: only its state and its rate) */
  context(): AudioContext | null;
  ready(): Promise<void>;
  /** the ROMs in the engine: they stream in behind the start */ banks?(): Promise<void>;
  midi(status: number, d1: number, d2: number): void;
  enableMidi(): Promise<boolean>;
  /** MIDI out and clock in (section 60): the devices, the setup, the clock in's state */
  midiPorts?: () => { inputs: { id: string, name: string }[], outputs: { id: string, name: string }[] };
  midiSetup?: (c: object) => unknown;
  midiClock?: () => { lock: boolean, bpm: number, playing: boolean } | null;
  midiSysex?: (b: ArrayLike<number>, port: number) => number;
  /** the memory budget as the screen last read it (os/app/budget.js puts it in) */
  budgetRaw: (() => Partial<EngineBudget> | null) | null;
  /** the native machine's */
  native?: boolean;
  clipboard?: { write(s: string): Promise<unknown> | void; read(): Promise<unknown> };
  keyFocus?: (on: boolean) => unknown;
  /** the native machine's start-up log, and its version (a count of changes) */
  machineLog?: (() => BootLine[]) & { version?: () => number };
}

/** the plugin's web view (JUCE): its backend, the native function's events */
interface JuceBackend {
  addEventListener(name: string, fn: (e: any) => void): void; // (each event its own payload)
  emitEvent(name: string, payload: unknown): void;
}
interface JuceGlobal { backend: JuceBackend }

/** CPU A's natives on the native machine (src/machine/CpuA.cpp): the clock the start-up log reads */
interface S88Natives { clock?: () => number }

/** claude.ai's page API, where the screen runs inside an artifact */
interface ClaudeHost { use?(name: 'downloads'): DownloadsCap | Promise<DownloadsCap> }

/** what main.js leaves on the window for the tests and the native host */
interface S88UiGlobal {
  U: UiState; V: S88ScreenApi; K: S88KitApi; G: S88GfxApi; D: S88DefsApi; L: S88LibApi; P: S88PNGApi; C: S88CApi; Doc: S88DocApi; draw(): void;
}

// ======================================================================= the VSE-88 (ui/os/video/vse.js): window.S88Vse, its calls (VseChip) and VseFactory
// are in ui/types/hires-b.d.ts, as vid.js drives them; here the module behind them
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
// ======================================================================= the compute worker's scope (ui/compute.js): what it uses of it
declare function importScripts(...urls: string[]): void;
/** emscripten's module for the engine (as ui/types/worklet.d.ts has it): the calls compute.js makes */
interface S88EngineModule {
  HEAPU8: Uint8Array;
  lengthBytesUTF8(s: string): number; stringToUTF8(s: string, p: number, n: number): void; UTF8ToString(p: number): string;
  _malloc(n: number): number; _free(p: number): void;
  _s88_init(rate: number, block: number): void;
  _s88_call(cmd: number, args: number): number;
  _s88_load_library(json: number, p: number, n: number): number | boolean;
  _s88_load_card(name: number, json: number, p: number, n: number): number;
  _s88_load_tables(json: number, p: number, n: number): number | boolean;
}
/** s88engine.js's factory: in the worker after importScripts, never on the page */
declare var S88Engine: (o: { wasmBinary: ArrayBuffer; print(): void; printErr(): void }) => Promise<S88EngineModule>;
