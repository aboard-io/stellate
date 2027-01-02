/** JSON song data after the host has attached its live snapshots. */
type SavedSongValue = string | number | boolean | null | SavedSongValue[] | { [key:string]:SavedSongValue };
// The core's shared modules (ui/os/core: defs.js S88D, lib.js S88L, state.js S88State, transport.js S88Transport,
// instrument.js S88Inst, png.js S88PNG; ui/os/music/theory.js S88Chords), for TypeScript's checker. Not loaded by the page.

// ======================================================================= defs.js: window.S88D, the screen's tables

/** an algorithm: which operators modulate each (mods[i] the ones into i) and which are heard */
interface AlgoDef { name: string; mods: number[][]; out: number[]; ring?: boolean | number[] }
/** a tuning as a song keeps it (track.tuning, song.tuning): a Scala scale in cents, laid on the keys */
interface Tuning {
  name: string; scale: number[];
  /** 1: it sits on the song's key (else on root) */
  keyed?: number; root?: number;
  /** a .kbm's key map (-1 unmapped), its size, its formal octave's degree, its reference key and frequency */
  first?: number; last?: number;
  map?: number[]; size?: number; octave?: number; ref?: number; hz?: number;
  /** a region's own way with it (genre-intel.js): whose, how much of it, and the step it moved, by how many cents, to go back */
  profile?: string; profileAmount?: number; profileIndex?: number; profileOffset?: number;
}
/** a built-in tuning: t null for equal temperament */
interface TuningPreset { name: string; tip: string; group: string; t: Tuning | null; also?: string[]; id?: string }
/** a mangle's parameter: [key, label, kind, a, b, default]: 'n' a number a..b, 'o' one of the list a ('DIVS' and
 *  'CHORDS' name the model's lists), 't' text */
type MangleParam =
  | [string, string, 'n', number, number, number]
  | [string, string, 'o', 'DIVS' | 'CHORDS' | string[], number, number]
  | [string, string, 't', number, number, string];
/** a mangle's kind as the screen shows it (D.MANGLE_DEFS) */
interface MangleUiDef {
  type: string; kind: 'gen' | 'rew'; modes: number[]; tip: string; p: MangleParam[];
  /** a drum track's default text (the engine's table) */
  textDrums?: string;
}
/** an instrument of the sample library: its samples (idx) by group */
interface SampleGroup {
  group: string; cat: string; zones: number; lo: number; hi: number;
  /** its first sample, and the one nearest middle C (the preview's) */
  first: number; best: number; user: boolean; idx: number[];
}
/** a wave cube as the pickers list them */
interface TableSetView { name: string; cat?: string; rom: boolean; frames: Float32Array[]; dims?: number[]; cube?: boolean; user?: { name: string; frames: string[]; dims?: number[] } }
/** a sound driver's table and the whole driver (patch.drv, ui/os/app/driver.js) */
interface DriverTable { ops: number; rows: { t: number; c: number; m: number; v: number; f: number; r: number }[] }
interface Driver {
  rate: number; sync: number; speed: number; vib: { depth: number; speed: number; delay: number }; porta: number; hr: number;
  chord: number; digi: number; arp: DriverTable; wave: DriverTable; pulse: DriverTable; filter: DriverTable;
}
/** a driver start (D.DRV_PRESETS): a part of a driver over the default */
interface DriverPreset { name: string; tip: string; drv: Partial<Driver> }

interface S88DefsApi {
  OPTYPES: string[]; OPTYPE_TIP: Record<string, string>;
  /** an OSC's waves as a picker shows them, by the number each is in the song */
  WAVE_VALS: number[]; WAVES: string[];
  waveIndex(v: number): number;
  waveName(w: number): string;
  WAVE_TIP: Record<number, string>;
  PD_SHAPES: string[]; PLUCK_EXC: string[]; DRUMS: string[]; RATIOS: number[];
  ALGOS: AlgoDef[]; ALGO_TIP: string[];
  TMODES: string[];
  /** a track mode's icon name, by mode */
  MODE_ICON: Record<number, string>;
  MODE_NAME(m: number): string;
  GLIDE_MODES: string[]; DAC_RATES: string[]; DAC_LAWS: string[]; DAC_MODES: string[]; DAC_TIP: Record<string, string>;
  TUNINGS: TuningPreset[];
  /** which built-in a tuning is: -1 an imported one, 0 none */
  tuningNamed(name: string): Tuning | null | undefined;
  tuningIndex(t: { name?: string } | null | undefined): number;
  /** the converter a track is heard through */
  trackDac(s: Song | null | undefined, tr: Track | null | undefined): string;
  HARMONY: string[]; VOICE_TYPES: string[]; FILTERS: string[]; FX_TYPES: string[];
  /** the filter library (section 50): [name, group, slots, shape label, tip]; its types as grouped options; a type's SHAPE label ('' for none) */
  FILTER_LIB: [string, string, number, string, string][]; filterOpts(): { label: string; group: string; tip: string }[]; filterShape(f: number): string;
  /** (filter-curves.js) */
  ENV_KINDS: string[]; envKind(env: any, op?: any): string; envKinds(op?: any): string[]; envOwn(op: any): boolean; envShown(env: any, op?: any): any; envTouch(op: any, env: any, change: any): any; envAs(env: any, kind: string, op?: any): any; envPoints(env: any): [number, number, number][]; envGate(env: any): number;
  envBend(x: number, bend: number): number; envMs(env: any, bpm: number): any; envInBeats(env: any, on: boolean, bpm: number): any; envPlayed(song: any): any;
  FILTER_FAMILIES: [string, string[]][]; filterFamily(type: number): string | null; filterStart(type: number): { cut: number; shape: number; res: number };
  filterGain(type: number, cut?: number, res?: number, shape?: number): (hz: number) => number;
  /** each effect's four parameters' labels */
  FX_PARAMS: Record<string, string[]>;
  ECHO_SYNC: string[]; SYNCED_FX: string[];
  INSERT_DEFS: InsertType[]; INSERTS: string[];
  insertDef(name: string): InsertType;
  /** an insert's settings: its type's, and a USER design's knobs 5 to 16 (spec 72) */
  /** what an effect declares of itself, or null where it has no SPL file */
  effectSheet(x: { type?: string; prog?: number } | null | undefined, s: Song): EffectSheet | null;
  insertParams(x: { type?: string; prog?: number } | null | undefined, s: Song): InsertType["params"];
  INSERT_PARAMS: Record<string, string[]>;
  /** an effect's sync kind: 'ECHO' or 'RATE' */
  FX_SYNC: Record<string, string>;
  RATE_SYNC: string[];
  /** a table from model.js as names, whatever its entries are */
  names(list: unknown[] | null | undefined): string[];
  /** help in sentence case */
  sentence(s: string | null | undefined): string;
  INSERT_TIP_0: Record<string, string>; INSERT_TIP: Record<string, string>;
  /** a wave's picture: its value at phase p (0..1), by the song's number, at SHAPE (0..1) */
  waveFn(w: number, shape?: number, partials?: number[]): (p: number) => number;
  /** pictures of sound (docs/HIG.md 9), each a function to plot */
  FILTER_LAB_SOLVER: number[];
  filterFamily(type: number): string | null;
  filterStart(type: number): { cut: number; shape: number; res: number };
  filterGain(type: number, cut?: number, res?: number, shape?: number): (hz: number) => number;
  filterCurve(type: number, cut?: number, res?: number, shape?: number): (x: number) => number; filterArt(type: number, cut?: number, res?: number, shape?: number): (p: number) => number;
  filterIconPoints(type: number, n?: number): number[][];
  filterIconSvg(type: number, w?: number, h?: number): string;
  envFn(e: { a?: number, d?: number, s?: number, r?: number }): (p: number) => number; soundArt(patch: any, cycles?: number): (p: number) => number; lfoArt(shape: number, L?: Partial<Lfo> | null): (p: number) => number; lfoPoints(L: Partial<Lfo>): number[][] | null; eqArt(e: any): (p: number) => number; settingArt(key: string, v: number): ((p: number, t: number) => number) | null;
  LFO_DIVS: string[]; SYNCS: string[];
  TRACK_PARAMS: string[];
  /** a track's host parameter's number */
  param(t: number, k: string): number;
  STUTTER_LENS: string[]; CONDS: string[]; DIVS: string[]; FOLDS: string[]; FOLD_TIP: string[];
  MANGLE_DEFS: MangleUiDef[];
  mangleDef(type: string): MangleUiDef | undefined;
  manglesFor(mode: number): MangleUiDef[];
  mangleParams(s: Song, m: Mangle): MangleParam[];
  /** an 'o' parameter's list */
  optsOf(a: 'DIVS' | 'CHORDS' | string[]): string[];
  newMangle(type: string, drums?: boolean): { type: string; on: number; p: Record<string, any> };
  sampleGroups(): SampleGroup[];
  sampleCats(): string[];
  /** the instrument a SAMPLE operator plays (its op, or its op.sample) */
  groupOf(op: { sample?: string | number } | string | number | null | undefined): SampleGroup | null;
  sampleLabel(op: { sample?: string | number } | null | undefined): string;
  /** what a SAMPLE operator stores: the group's name (a user sample: its index) */
  sampleValue(g: SampleGroup): string | number;
  keyRange(g: SampleGroup): string;
  /** a new operator's fields for the kinds M.op does not fill */
  opDefaults: { table: string; morph: Morph | null; damp: number; snap: number; choir: number; voiceType: number; cons: number; breath: number };
  newMorph(): Morph;
  initOp(): Operator;
  /** the algorithm as a patch with MANGLE chains plays it: layers lifted out, a VOICE always heard */
  algoPlayed(A: AlgoDef, layers: { op: number }[] | null | undefined, pt?: Patch | null): AlgoDef;
  initPatch(): Patch;
  frameToB64(f: ArrayLike<number>): string;
  b64ToFrame(b: string): Float32Array;
  /** the ROM's wave cubes */
  romTables(): { name: string; cat?: string; dims?: number[]; frames: Float32Array[] }[];
  /** the ROM's sets made from model.js's tables, before tables.json arrives */
  _rom?: { name: string; frames: Float32Array[] }[];
  /** the ROM's sets and the song's drawn ones */
  tableSets(song: { tables?: { name: string; frames: string[]; dims?: number[] }[] }): TableSetView[];
  // set by ui/os/app/driver.js
  DRV_RATES: string[];
  newDriver(): Driver;
  DRV_PRESETS: DriverPreset[];
}
declare var S88D: S88DefsApi;

// ======================================================================= lib.js: window.S88L, files, presets, the engine's calls

/** a song saved here: its name, when, its PNG as base64 */
interface SongEntry { name: string; modified: number; png: string }
/** a preset of the user's: its JSON as saved */
interface UserPreset { name: string; json: string | object }
/** a preset (presets/*.json, L.builtin): one of these fields by kind */
interface PresetRec {
  name: string; cat?: string; group?: string; tags?: string[]; about?: string;
  patch?: Init; kit?: Init[] | null; slot?: Record<string, any>; insert?: Record<string, any>;
  modes?: number[]; mangles?: Mangle[]; mode?: number; pattern?: { name: string; len: number; notes: Note[] };
  feel?: string;
  [k: string]: unknown;
}
/** a demo song (songs/index.json) */
interface SongIndexEntry { name: string; file: string; bpm?: number; kind?: string; needs?: string; [k: string]: unknown }
/** the host's downloads capability (a claude.ai artifact's) */
interface DownloadsCap { save(o: { filename: string; data: Blob }): unknown }
/** how a file went out: saved (where), cancelled, or not */
interface ExportResult { ok: boolean; where?: string; cancelled?: boolean; error?: string; via: 'claude' | 'plugin' | 'browser' }
/** the local versions of the engine's file calls (localStorage, a download, a file picker) */
interface LocalStandIns {
  listSongs(): SongEntry[];
  saveSong(name: string, b64: string): boolean;
  loadSong(name: string): string | null;
  deleteSong(name: string): boolean;
  exportFile(name: string, b64: string, mime?: string): string;
  importFile(exts: string[]): Promise<{ name: string; base64: string } | null>;
  listPresets(kind: string): UserPreset[];
  savePreset(kind: string, name: string, json: string): boolean;
  deletePreset(kind: string, name: string): boolean;
  ramp(): null; stutter(): null; bake(): null;
}

interface S88LibApi {
  /** a preset of a loaded kind by name, in any case */ presetNamed(kind: string, name: string): PresetRec | undefined;
  /** an SPL script filed in a subfolder: its id (kind/name) to its path (kind/folder/name) */ splPaths: Record<string, string>;
  splUrl?(path: string): string;
  /** every api call, for the tests */
  calls: unknown[][]; logCall(call: unknown[]): void;
  local: LocalStandIns;
  /** an engine call (the engine's answer, any: its JSON as the caller reads it), else the local version's, else null */
  api(cmd: string, ...args: any[]): Promise<any>;
  download(name: string, bytes: Uint8Array | Blob, mime?: string): boolean;
  /** the host's downloads capability, asked for inside the click; null with no such host */
  downloadsCapability(): Promise<DownloadsCap | null> | null;
  exportFile(name: string, bytes: Uint8Array, mime: string, cap?: Promise<DownloadsCap | null> | null): Promise<ExportResult>;
  /** a JSON file, fetched once (null when it is missing) */
  fetchJSON(url: string): Promise<unknown>;
  fetchText(url: string): Promise<string | null>;
  fetchBytes(url: string): Promise<Uint8Array | null>;
  /** each preset kind's file */
  KINDS: Record<string, string>;
  /** kind -> its presets, once loaded */
  presets: Record<string, PresetRec[]>;
  /** kind -> the user's presets */
  user: Record<string, UserPreset[]>;
  loadPresets(kind: string): PresetRec[];
  presetsReady(kind: string): Promise<unknown>;
  refreshUser(kind: string): Promise<void>;
  saveUser(kind: string, name: string, obj: unknown): Promise<void>;
  songIndex: SongIndexEntry[] | null;
  loadSongIndex(): SongIndexEntry[];
  songIndexReady(): Promise<SongIndexEntry[]>;
  /** (not used yet) */
  genres: unknown[] | null;
  /** the presets always there */
  builtin: Record<string, PresetRec[]>;
  initPatch(): Patch;
  patchFrom(rec: PresetRec | null | undefined): Patch;
  /** the takes and cubes a song points at, by id */
  mediaOf(song: RawSong | null | undefined): number[];
  /** the same pointed at new ids (old -> new) */
  remapMedia<S extends RawSong>(song: S, map: Record<number, number>): S;
  /** the user's own samples, with their indexes */
  userSamples(): [Sample, number][];
  saveSongCopy(): Promise<string>;
  /** the entry under Songs, Yours that the song with this id is saved in */
  entryOf(id: string): { name: string; of: string } | null;
  setEntry(id: string, name: string, of: string): void;
  /** the song saved in its own entry, or with `as` in a new one; the entry's name */
  songChanged(): boolean;
  saveSong(o?: { as?: boolean }): Promise<string>;
  songWithMedia(json:string): Promise<{song:RawSong; media:TakeFile[]}>;
  hasMappedSamples(part:unknown,previous?:unknown):boolean;
  linkSong(song: Song): Song & { recordings?: { index: number; name: string; rate: number; pcm: string }[] };
  songFromLink(song: RawSong): Promise<RawSong>;
  songPNG(name?: string): Promise<Uint8Array>;
  clearExtStateMemory?(): void;
  /** a song with its own films put in, and with them taken out (ui/os/video/footage.js) */
  filmsIn?(song: any): Promise<any>;
  filmsOut?(song: any): Promise<any>;
  /** the song in PNG bytes, its own samples imported first; null when it carries none */
  songFromPNG(bytes: Uint8Array): Promise<RawSong | null>;
  /** a pattern's mangles baked here, when the engine cannot; null for no such pattern */
  localBake(song: Song | null | undefined, t: number, pi: number): Note[] | null;
  /** the band composer (M.band, any to the screen: ui/stellate.js), or a stub */
  band(): any;
  // set by ui/os/app/sample.js
  preview(i: number, note: number): boolean;
  /** a sound made on the screen, played as the preview is (THE BLOCKS' HEAR) */
  streamTest(next:(size:number)=>Float32Array[]|null,rate:number):boolean;
  playBuffer(chs: Float32Array[], rate: number): boolean;
  previewCtx?: BaseAudioContext;
}
declare var S88L: S88LibApi;

// ======================================================================= state.js: window.S88State, the screen's state

/** a rectangle dragged out: x0, y0, x1, y1 */
type DragBox = [number, number, number, number];
/** transition settings */
interface RemixUi { mode: string | null; len: number; hold: number; target: number; mix: number; seed: number; t0: number; seen?: number; bars: number; slice: number; amount: number; edit: number }
/** the screen's state (S88State.U): what shows and where, the selection, the tools */
interface UiState {
  /** the notes chosen in a recording (ui/os/app/sung.js): of which clip, and their numbers */
  sung?: { key: string; sel: number[] } | null;
  page: string; track: number; pad: number; op: number; oct: number;
  // NOTES: tool 0 DRAW, 1 SELECT, 2 SUB; sel indexes into the notes; band, lline, sband: boxes and lines dragged out
  roll: {
    editCell?: { t: number; k: number; p: number; existing?: boolean; /** the part of the song it is in, by id */ scene?: string | undefined;
      pendingCopy?:Op; copies?:WeakMap<Op,{source:number; target:number; from:number; to:number}> };
    fold: number; chord: number; view: number; tool: number; snap: number; sel: number[]; selKey: string;
    /** the pattern a surface has in front, whatever the track plays (C.front); null: the one it plays */
    pat: { t: number; p: number } | null;
    rhythm?: boolean;
    /** the notes copied */
    clip: { notes: Note[]; span: number; drum: boolean } | null;
    band: DragBox | null; lane: number; under: string; ltool: number; lline: DragBox | null;
    zoom: Record<'notes' | 'drum', { x: number; y: number }> & { sung?: { x: number; y: number } }; xs: number; lz: number; sub: number; sband: DragBox | null;
    /** a SUB's box being moved or resized */
    sedit: { want: SubRect; r: SubRect | null; k: number; drop: number } | null;
    /** the last tap on a note (a double tap) */
    tap: { i: number; t: number; x: number; y: number; gone: number } | null;
  };
  /** a control surface: what it has, where it is, what the hands hold (ui/os/core/control-surface.js) */
  controls: { knobs: number; pads: number; steps: number; path: string; page: number; shows: string; row: number; bar: number; mode: string;
    held: number[]; down: { k: number; n: number }[]; grip: number; said: string; spoke: number };
  arrange: { at: number; stopBar?: number | null };
  table: {
    set: number; frame: number; tool: number; harm: number[]; view: number; aim: boolean;
    page: number; fresh: boolean; layer: number; zNow: number;
  };
  sample: { loops: { start: number, end: number, score: number }[]; loopsOf: number; loopAt: number; cat: string | null; sel: string | number | null; q: string; last: number; chopBy: number };
  /** AUDIO: the clip, the frames selected, the effect, GAIN, the recorder's in and out bars and count; drag: frames being swept */
  audio: { view?: { t:number; k:number; start:number; span:number }; clip: number; sel: [number, number] | null; fx: number; gain: number; in: number; out: number; count: number; drag?: [number, number] | null; /** the splice's angle, ms (THE TAPE STUDIO) */ angle?: number; /** STRETCH: how many times longer, and its window (0 SHORT .. 2 LONG) */ by?: number; window?: number };
  mix: {
    insertTrack: number; slot: number; busy: number;
    /** MIX's view: 0 the strips, 1 THE STAGE (every track a point) */
    view: number;
    /** SMART MIX's report, open */
    smart: { report: any[]; master: any; notes: any; stub: boolean; n: number } | null;
    /** the desk's (desk.js): the strip selected, A/B's two mixes */
    sel: { t?: number; pad?: number; g?: number } | null; ab: { cur: number; other: DeskMix } | null;
  };
  remix: RemixUi;
  band: {
    genre: string | null; seed: number; amount: number; sort: string; desc: number; q: string;
    members: number[]; length: string; lyric: string;
  };
  slider: {
    crossings: Record<string, number>; comparing: boolean;
    genre: string; blendGenre: string; blendAmount: number; position: number; seed: number;
    held: Record<string, number>; account: GenreSliderAccountRow[]; summary: string;
  };
  files: { tab: number; kind: string; cat: string; q: string; feel: string; sel: number; songs: SongEntry[] | null; loading: boolean };
  design: { hear: number; hearNote: number; test?: MicroProg; foldCode?: boolean; /** the drawing of an effect's path beside its script */ path?: boolean; tool: number; prog: number; sel: string; wire: { from: string; out: number } | null; view: number;
    /** the rack view's next move, asked by design.rackZoom, design.rackFit and design.rackFind and made where it is drawn */
    rackDo?: { z?: number; fit?: boolean; find?: string } | null;
    /** the rack given the page's whole width (design.rackWide): the list of designs and the column beside it put away */
    rackWide?: number;
    /** a list of the rack's modules: the one open to its knobs and jacks */
    rackOpen?: string;
    /** the SPL view's: the text as typed (null: the design's own) */
    text: string | null;
    /** GENRE DESIGN's: the genre being designed, changed since saved, the search, the genre it was opened from */
    gpull?: { base:string; last:string; amounts:Record<string,number> } | null;
    g: BandGenre | null; gdirty: number; gq: string; gsel: string;
    /** its view (PARTS THEMES SONG ABOUT), the theme and variation open on THEMES (0 the theme), the grid's zoom, the seed HEAR IT uses, SONG's scroll */
    gview: number; gt: number; gv: number; gz: number; gseed: number; gsec: number; grow: number;
    /** DENSITY's sweep: the bar it is swept from, and the drums it last made (drums made otherwise start a new sweep); the set list FEEL edits (a library path's name) */
    gdref?: { key: string, n: number, drums: Record<string, string> } | null; gset?: string;
    /** GENRE DESIGN's parts (section 49): the section picked (-1 none); the progression, theme and drum bar showing; the draft's own undo and redo */
    gsi?: number; gprog?: number; gtune?: number; gbeat?: number; gbase?: string; gundo?: GenreUndo[]; gredo?: GenreUndo[] };
  /** SPL (53): the script, its last run's output, any error, the commands it ran */
  spl: { src: string; out: string[]; err: string; ran: number; name: string };
  console: { open: number; log: { k: 'in' | 'out' | 'err' | 'say', s: string }[]; hist: string[]; at: { kind: 'section' | 'scene' | 'track' | 'pattern', i: number }[]; more: string[]; draft: string; hi: number; focus: number; n: number; cur: { at: number, unit: string, sel: number[] | null, style: string } | null; links: { label: string, line: string }[] | null; clip: { steps: number, notes: { s: number, n: number, l: number }[] } | null; tab: { stem: string | null, i: number, at: string } | null };
  more: Record<string, number>;
  /** each cube's view and turn, by its id; kept between visits */
  cubeView: Record<string, { v?: string, yaw?: number, pitch?: number }>;
  /** the selected place of each cube's path, by the cube's id */
  cubeSel: Record<string, number>;
  /** the cube laid over the page large (cube.focus, EXPAND), by its id; null: none */
  cubeFocus: string | null; cubeGallery?: number; cubeRec: Record<string, number>; pathAxis: number; pathEdit: number;
  room: { won: number; goes: number; part: number; cheer: number; hand: number; id: string; title: string; genre: string; tab: string; ab: number; ran: string[]; step: number; phase: string; lesson: number; t0: number; touches: number; keys: number; tries: number; done: boolean[]; busy: number; said: string; focus: string[]; prev: string | null; track: number; prog: number; finished: number; take: number; moves: number; sel: number; rolls: number; progs: Record<number, number>; praise: string; pre: number; paused: number; coach?: string };
  course: { open: number; shown: string; mark: number; target: { at: number; pitch: number; pending: boolean } | null; marks: { at: number, voice: string, rule: string, text: string, unit: number }[]; mends: (CPMend | null)[]; lines: string[]; ok: number; checked: number };
  /** KEY ZONES (59): the zone end the next key sets (LEARN; seen: the engine's last key when it was armed), Web MIDI on */
  midi: { tab: number; out: string[]; offset: number[]; clock: number[]; src: number; clockIn: string; clockInName?: string; web?: number; byChannel?: number };
  looper: { bar: number; loss?:boolean; deck?:number; lfo?:number };
  zones: { learn: { z: number; end: 'lo' | 'hi'; seen: number } | null; midi: number };
  /** notes held: on the screen's keyboard (by key id) and from the computer's keys */
  keys: { held: Record<string, number>; typed: Record<string, number> };
  /** TAPE's frames swept, pixels */
  tapeSel: [number, number] | null;
  chords: { p: number; sel: number; view: number; fifth?: number; walk?: { p: number, at: number[] } | null };
  /** DRIVER: the table in focus, each table's row, the note AUDITION holds */
  drv: { tab: number; row: number[]; held: { t: number; n: number } | null };
  chip: { mac: number; wave: number }; // CHIP (section 63)
  /** SOUND (57.9): the operator sound each operator was last loaded from, by sound and operator (its radar's ghost) */
  opFrom: Record<string, string>;
  /** SOUND: a TABLE operator's card shows its TONE (0) or its MORPH (1) */
  tableFace: number[];
  /** the transport's statechart state (transport.js), set at start */
  transport: TransportState | null;
  // set by the pages when first used
  /** SOUND: each operator's card, 'SOUND' or 'MANGLE' */
  opTab?: Record<number, string>;
  /** VOICE: the operator shown wide, and on which track; the throat shown */
  voiceWide?: number; voiceWideT?: number; voiceThroat: number; voiceValues?: number;
  /** FM6 and FM4 (spec 70): the operator edited wide, on which track; MIDI in listened to */
  fmWide?: number; fmWideT?: number; fmListen?: boolean; fmView?: number; fmBank?: FmBank | null;
  /** PAINT (ui/os/app/paint.js) */
  paint?: PaintUi;
  /** HELP: the chapter, the command looked up, the page it came from */
}

interface S88StateApi {
  /** the state held as it is: call what comes back to put it back */ keep(): () => void;
  /** a default for every field */
  SHAPE: UiState;
  U: UiState;
  /** back to the shape's values, in place */
  reset(): void;
  /** the fields drifted from the shape's kinds */
  check(): string[];
}
declare var S88State: S88StateApi;

// ======================================================================= transport.js: window.S88Transport, the statechart

type TransportStateName = 'STOPPED' | 'PLAYING' | 'LOOPING SCENE' | 'RECORDING';
/** the chart: its state, REC armed, the host's sync, what the space bar last did */
interface TransportState { state: TransportStateName; armed: boolean; sync: boolean; last: 'PLAY' | 'LOOP' }
type TransportSimpleEvent = 'PLAY' | 'LOOP' | 'STOP' | 'TOGGLE' | 'REC' | 'HOST_PLAY' | 'HOST_STOP';
/** an event: a name, or a scene launched (i; k its section, -1 or none not in the song), a section clicked (k, its
 *  scene i), a bar located, a pattern launched (t, p) */
type TransportEvent =
  | { type: TransportSimpleEvent }
  | { type: 'LAUNCH_SCENE'; i: number; k?: number }
  | { type: 'SECTION'; k: number; i: number; audition?: boolean }
  | { type: 'LOCATE'; bar: number; preview?: SplTransition['steps'] }
  | { type: 'LAUNCH_PATTERN'; t: number; p: number };
/** what the screen does for the chart: engine calls and song ops */
type TransportEffect =
  | ['rec', boolean] | ['mode', 'SONG' | 'PATTERN'] | ['songFromLoop'] | ['play'] | ['stop'] | ['allOff'] | ['loopHere'] | ['fromAt'] | ['stopAt'] | ['home']
  | ['sceneNow'] | ['sceneNow', number] | ['locate', number] | ['song', number] | ['curScene', number] | ['scene', number]
  | ['at', number] | ['songBar', number, SplTransition['steps']?] | ['cur', number, number] | ['queue', number, number];
interface S88TransportApi {
  STATES: TransportStateName[];
  EVENTS: (TransportSimpleEvent | 'LAUNCH_SCENE' | 'SECTION' | 'LOCATE' | 'LAUNCH_PATTERN')[];
  initial(o?: { armed?: boolean; sync?: boolean; last?: 'PLAY' | 'LOOP' }): TransportState;
  playing(st: TransportState): boolean;
  looping(st: TransportState): boolean;
  /** pure: the new state and the effects for the screen to carry out */
  next(st: TransportState, ev: TransportEvent | TransportSimpleEvent): { state: TransportState; effects: TransportEffect[] };
  /** what the engine's status says, as a state */
  fromEngine(st: TransportState, T: { playing?: boolean; mode?: string; rec?: boolean }): TransportState;
  /** the state's word on the transport's display */
  LABEL: Record<TransportStateName, string>;
}
declare var S88Transport: S88TransportApi;

// ======================================================================= instrument.js: window.S88Inst, instruments from files

/** a dropped file */
interface InstFile { name: string; bytes?: Uint8Array | undefined; path?: string | undefined; size?: number | undefined; read?(): Promise<Uint8Array> }
/** a lazy or materialized SFZ file entry */
interface SfzFile { name: string; path: string; size: number; bytes?: Uint8Array | undefined; read(): Promise<Uint8Array> }
/** input file accepted by S88SFZ.files */
interface SfzInputFile { name: string; size: number; webkitRelativePath?: string; relativePath?: string; arrayBuffer(): Promise<ArrayBuffer> }
/** decoded or probed metadata for an SFZ audio asset */
interface InstAssetMeta { rate?: number; frames?: number; count?: number; root?: number; peak?: number | null; loop: number[] | null; data?: Float32Array; channels?: Float32Array[] | null }
/** cached audio asset shared across regions */
interface InstAsset { wav?: Uint8Array | undefined; meta?: InstAssetMeta | null | undefined; peak?: number | null | undefined; path?: string | undefined; bad?: boolean | undefined; name?: string | undefined; size?: number | undefined; bytes?: Uint8Array | undefined; read?(): Promise<Uint8Array> }
/** an SFZ region before sample index resolution */
interface SfzRawRegion { sample?: string; [field: string]: string | number | undefined }
/** one resolved SFZ region paired with its source file */
interface SfzPart { region: SfzRawRegion; file?: SfzFile }
/** layer filter predicate with metadata flags */
interface SfzKeep { (part: SfzPart): boolean; take?: boolean; velocity?: boolean; label?: string; warning?: string }
/** one selectable layer choice from S88SFZ.layers */
interface SfzLayerChoice { label: string; keep: SfzKeep }
/** an evaluated layer option populated by S88SFZ.prepare */
interface SfzLayerOption extends SfzLayerChoice { ok: boolean; summary: string }
/** parsed SFZ document */
interface SfzParsed {
  failure?: string; notes: string; control: Record<string, string | number>; curves: Record<string, number>[];
  effects: SfzRawRegion[]; midi: SfzRawRegion[]; samples: SfzRawRegion[];
  parts: SfzPart[]; seen: Set<string>; includes: Set<string>; count: number; warnings: string[]; lazy?: boolean;
}
/** lookup function returned by S88SFZ.index */
interface SfzFileLookup { (path: string): SfzFile | undefined; flat?: boolean }
/** bank sample entry accepted by S88SFZ.write */
interface SfzBankEntry { right?: Float32Array | undefined; name?: string; rate: number; data?: Float32Array | null; user?: boolean }
/** offline engine handle accepted by S88SFZ.capture */
interface SfzCaptureEngine { call(cmd: string, ...args: unknown[]): unknown; process(n: number): Float32Array[]; free?(): void }
/** a WAV read here: mono, its loop [start, end) when it has one */
interface WavRead { channels?: Float32Array[] | null; peak?: number; frames?: number; count?: number; root?: number; rate: number; data: Float32Array; loop: number[] | null }
/** a part of an instrument: a sample, its keys lo..hi around root, its layer vel (1..), round robin, tune (cents above
 *  its root), loop (frames at 32 kHz), peak (its level over the loudest's; null unknown); dyn the dynamic it was read as */
interface InstPart {
  region?: Record<string, number | string | undefined>; asset?: InstAsset;
  name?: string; wav?: Uint8Array | undefined; root: number; lo: number; hi: number; vel: number; dyn: number; rr?: number; tune?: number;
  loop?: number[] | null; peak?: number | null;
}
interface InstPlan { source?: string; failure?: string; lazy?: boolean; total?: number; notes?: string; name: string; parts: InstPart[]; warnings?: string[]; control?: SamplerMap['control']; curves?: SamplerMap['curves'] }
interface Navigator { readonly deviceMemory?: number }
declare var S88SFZ: {
  layers(parts: SfzPart[]): SfzLayerChoice[];
  selected(parts: SfzPart[], keep: SfzKeep): SfzPart[];
  collecting(busy: boolean): void;
  collect(): Promise<void>;
  status(op: string): string;
  path(base: string, name: string): string;
  wave(left: Float32Array, right: Float32Array | null, rate: number, region: SampleRegion | SfzRawRegion): Uint8Array;
  sourceLimit(): number;
  maxRegions: number; tooLarge(bytes: number): string; note(s: string): number;
  parse(text: string, lookup: SfzFileLookup, entry?: string, pending?: Set<SfzFile>): SfzParsed;
  index(files: InstFile[]): SfzFileLookup;
  files(input: SfzInputFile[], lazy?: boolean): Promise<SfzFile[]>;
  prepare(files: SfzFile[], entry: SfzFile, keep?: SfzKeep | null, options?: SfzLayerOption[]): Promise<InstPlan | null>;
  operator(op: Operator): SamplerMap;
  write(name: string, map: SamplerMap, bank?: Record<number, SfzBankEntry | undefined>): Promise<Uint8Array>;
  capture(track: Track, keys: number[], velocities: number[], engine?: SfzCaptureEngine): Promise<Uint8Array>;
};
/** what loading made: zones, layers, parts imported (got < of for an explicit layer selection), the first sample's index */
interface InstLoaded { sampler: SamplerMap; warnings: string[]; name: string; zones: number; layers: number; got: number; first: number; of: number }
interface S88InstApi {
  /** a note (MIDI) in a file name, null for none */
  noteIn(name: string | null | undefined): number | null;
  /** a dynamic (1 soft .. 8 loud, or a layer's number) in a file name, null for none */
  velIn(name: string | null | undefined): number | null;
  readWav(bytes: Uint8Array | null | undefined, compact?: boolean): WavRead | null;
  fromNamed(files: InstFile[]): InstPlan | null;
  fromSFZ(text: string, files: InstFile[], name?: string, entry?: string, parsed?: Partial<SfzParsed> & { parts: SfzPart[]; warnings?: string[] }): InstPlan | null;
  fromSF2(bytes: Uint8Array, name?: string): InstPlan | null;
  /** which of these, for dropped files */
  plan(files: InstFile[]): InstPlan | null;
  load(plan: InstPlan, managed?: boolean): Promise<InstLoaded>;
}
declare var S88Inst: S88InstApi;

// ======================================================================= png.js: window.S88PNG, the song as a PNG

/** a 16-colour picture: px palette indexes, pal 12-bit colours ('fb2') */
interface Raster {
  w: number; h: number; px: Uint8Array; pal?: string[];
  rect(x: number, y: number, w: number, h: number, c: number): void;
  /** letters in 5 x 7, sc times; returns the x after */
  text(x: number, y: number, s: string, c: number, sc?: number, lean?: number, keepCase?: boolean): number;
}
/** a PNG's text chunks: Title (an iTXt too when it is not ASCII), and any key */
interface PngMeta { Title?: string; [k: string]: string | number | undefined }
/** a user sample carried in a song's PNG */
interface PngSample { name: string; rate: number; root: number; pcm: Int16Array }
/** what the picture reads of a song (its arrangement drawn as rectangles) */
interface PictureSong {
  name?: string; bpm?: number; key?: number; scale?: string; tracks?: unknown[]; v?: number;
  clips?: { bar: number; len: number; t: number }[]; loop?: number[];
  band?: { genre?: string; moreLike?: { to?: string } | null } | null;
}
interface S88PNGApi {
  deflate(b: Uint8Array): Promise<Uint8Array>;
  inflate(b: Uint8Array): Promise<Uint8Array>;
  toB64(u: Uint8Array): string;
  fromB64(b: string): Uint8Array;
  URL: string;
  /** the disk's plastics: [name, body, edge, the words in a family's or genre's name that make it this] */
  SHELLS: [string, string, string, string][];
  /** a genre's family (the composer's, when it is loaded) */
  familyOf(genre: string, M: S88Model | null | undefined): string;
  /** the disk's look: shell an index into SHELLS, band a palette index */
  diskLook(f: { genre?: string; family?: string; bpm?: number | string }): { shell: number; band: number };
  picture(song: PictureSong, M: S88Model, opts?: { colour?: number; date?: string }): Raster;
  PAL: string[];
  /** the PNG: the picture, a private chunk (extra), text chunks (meta), optional extra ancillary chunks */
  encode(r: Raster, extra?: Uint8Array | null, meta?: PngMeta | null, extraChunks?: { type: string; data: Uint8Array }[] | null): Promise<Uint8Array>;
  chunks(png: Uint8Array): { type: string; data: Uint8Array }[];
  packFrames(song:Song):Promise<Song>;
  sha256Bytes(bytes: Uint8Array): string;
  MAX_EXT_STATE_BLOB: number;
  MAX_EXT_STATE_TOTAL: number;
  exportSong(song: string | RawSong, M: S88Model, samples?: PngSample[], extStates?: Record<string, Uint8Array> | null): Promise<Uint8Array>;
  meta(song: PictureSong, M: S88Model | null | undefined): PngMeta;
  /** the song's JSON, samples, and optional hosted plugin state blobs, or null when the PNG carries no song */
  importSong(png: Uint8Array): Promise<{ json: string; samples: PngSample[]; extStates?: Record<string, Uint8Array>; extStateErrors?: string[] } | null>;
  /** a WAV file from 16-bit PCM */
  sampleFits(bytes:number,largest:number,rows?:number):Promise<boolean>;
  wav(pcm: Int16Array, rate: number): Uint8Array;
}
declare var S88PNG: S88PNGApi;

// ======================================================================= fm.js: window.S88Fm, FM6 and FM4's bank files
/** an algorithm: the operators modulating each (1-based), the carriers, feedback [from, to] */
interface FmAlg { mods: number[][]; out: number[]; fb: [number, number] }
/** a voice read from a file */
interface FmVoiceFile { kind: string; name: string; fm: number[] }
/** a four-operator performance: its 110 numbers (eight instruments of twelve, four more, the name) */
interface FmPerf { name: string; data: number[] }
/** the bank page's bank (os/app/fm.js): 32 voices of a kind, the performances and dumps that came with it */
interface FmBank { kind: string; name: string; voices: number[][]; perfs: FmPerf[]; kept: number[][] }
interface S88FmApi {
  LEN: Record<string, number>;
  ORDER4: number[];
  MAX: Record<string, number[]>;
  INIT: Record<string, number[]>;
  AT: Record<string, Record<string, number>>;
  ALGS: Record<string, FmAlg[]>;
  opAt(kind: string, op: number): number;
  xAt(op: number): number;
  layout(kind: string, a: number): { x: number; y: number }[];
  voice(kind: string, fm: ArrayLike<number> | null | undefined): number[];
  name(kind: string, fm: ArrayLike<number>): string;
  setName(kind: string, fm: number[], name: string): number[];
  freq(kind: string, fm: ArrayLike<number>, op: number): string;
  ratio4(crs: number, fine: number): number;
  pack: Record<string, (v: ArrayLike<number>) => number[]>;
  unpack: Record<string, (b: ArrayLike<number>, at?: number) => number[]>;
  checksum(d: ArrayLike<number>): number;
  single6(fm: number[], ch?: number): Uint8Array;
  single4(fm: number[], ch?: number): Uint8Array;
  single(kind: string, fm: number[], ch?: number): Uint8Array;
  bank(kind: string, voices: (number[] | undefined)[], ch?: number): Uint8Array;
  split(b: ArrayLike<number>): number[][];
  parse(bytes: ArrayLike<number>): { voices: FmVoiceFile[]; errors: string[]; perfs: FmPerf[]; kept: number[][] };
  PERF: { LEN: number; INST: number; ILEN: number; NAME: number; KEYS: string[]; MAX: number[] };
  inst(d: ArrayLike<number>, i: number): Record<string, number>;
  perfName(d: ArrayLike<number>): string;
  perf4(d: number[], ch?: number): Uint8Array;
  bankFile(kind: string, voices: number[][], more?: { perfs?: FmPerf[]; kept?: number[][] }, ch?: number): Uint8Array;
  looks(b: ArrayLike<number>): boolean;
}
declare var S88Fm: S88FmApi;

// ======================================================================= theory.js: window.S88Chords, chord sequences

/** a song's key and scale, as the chords read them */
interface KeyScale { key?: number; scale?: string }
/** a named sequence: its one-line text, each chord bars long */
interface ChordLibEntry { name: string; text: string; bars: number }
interface FifthPair {
  pc:number; signature:number; notes:string[]; pitches:number[]; major:string; minor:string;
}
interface S88ChordsApi {
  readHarmony(notes: {s:number; n:number; l:number}[], song: KeyScale, length: number, grid?: { bar?: number; beat?: number; pickup?: number }): Chord[];
  fifths(s:KeyScale):{pairs:FifthPair[]; home:string; exact:boolean};
  QUALS: string[];
  qualityName(q:string):string;
  /** chord-kinds.js: a kind from its notes over the root and from its symbol, and its symbol */
  kindOf(tones: number[]): string; parseKind(text: string): string | null; suffix(q: string): string;
  family(q?: string): { tones: number[]; third: number; fifth: number; seventh: number; minor: boolean; dim: boolean; aug: boolean; sus: boolean; open: boolean; dominant: boolean; major7: boolean; rich: boolean; name: string };
  KIND_GROUPS: { id: string; kinds: string[] }[];
  intervals(q: string | undefined): number[];
  DEGREES: string[]; ROOTS: string[];
  /** the chord's root pitch class in a song */
  rootPc(ch: ChordLike, s: KeyScale): number;
  rootNames(s:KeyScale,current?:string):string[];
  noteName(n:number,s:KeyScale,spelling?:string):string;
  /** the roots there are to choose (twelve, or the keys of the song's tuning), one by its place, the place of one, and a root as it is read */
  rootChoices(s:KeyScale,current?:string):{label:string;value:number}[];
  rootAt(s:KeyScale,value:number,current?:string):string;
  rootPlace(root:string,s:KeyScale):number;
  rootShown(root:string|undefined,s?:KeyScale):string;
  /** the quality the degree has in the key */
  diatonic(deg: string, s: KeyScale): string;
  rollPitches(root:number,s:{key:number;scale:string},kind:string):number[];
  scaleTriads(s:KeyScale):{root:string,q:string}[];
  name(ch: ChordLike, s?: KeyScale): string;
  /** the notes of a chord (MIDI) near `near`, voice-led */
  spell(ch: ChordLike, s: KeyScale, near?: number): number[];
  voiceLead(chords: ChordLike[], s: KeyScale): number[][];
  nextBass(ch: ChordLike, s: KeyScale, bass: number | null): number;
  /** where a voicing's 0 is: 60 + the chord's sounding root pitch class */
  VOICE_BASE: number;
  voicingRoot(ch: ChordLike, s: KeyScale): number;
  /** each chord as it sounds: tones (its own notes), notes (all: pedal, added root, tones, low to high), mine (an explicit voicing), the added root and pedal notes */
  voiced(chords: ChordLike[], s: KeyScale): ChordVoiced[];
  /** the pedal sounding under chord i, and the chord it began on */
  pedalAt(chords: ChordLike[], i: number): { note: string; from: number; span: number } | null;
  /** notes (MIDI) as the chord keeps them: an inversion when they are its tones in close position, else a voicing */
  voicingOf(ch: ChordLike, notes: number[], s: KeyScale): { inv?: number; voicing: number[] | null };
  /** the chord moved semis semitones, written as it was (a degree stays a degree); pedal: its pedal moves too */
  transpose<T extends ChordLike>(ch: T, s: KeyScale, semis: number, pedal?: boolean): T;
  pedalRuns(chords: ChordLike[]): (string | null)[];
  withPedals<T extends ChordLike>(chords: T[], runs: (string | null)[]): T[];
  reverse<T extends ChordLike>(chords: T[]): T[];
  rotate<T extends ChordLike>(chords: T[], d: number): T[];
  retime<T extends ChordLike>(chords: T[], f: number): T[];
  /** the shortest a chord is, in beats */
  LEAST: number;
  /** a place in beats, on a quarter or a third of one */
  beat(v: number): number;
  /** the beat each chord begins at */
  starts(chords: ChordLike[]): number[];
  /** the line after chord i, the start of that chord, and the end of the next (Infinity: there is none) */
  around(chords: ChordLike[], i: number): { from: number; line: number; to: number };
  /** the line after chord i at another beat, all else where it is. A chord with no time left is gone. null: it can not go there */
  moveLine<T extends ChordLike>(chords: T[], i: number, at: number): T[] | null;
  /** chord i as two of the same that meet at a beat. null: there is no room for two */
  splitAt<T extends ChordLike>(chords: T[], i: number, at: number): T[] | null;
  /** without chord i. fill: the one before it goes on in its time */
  takeOut<T extends ChordLike>(chords: T[], i: number, fill?: boolean): T[];
  /** a neo-Riemannian flip (P, L, R) of one chord, its beats and pedal kept */
  flip(ch: ChordLike, s: KeyScale, mv: string): Chord;
  /** the old one-line text ('i VI III VII', 'Dm7 Bb C'), every chord `bars` bars */
  fromText(text: string | null | undefined, bars: number, s?: KeyScale): Chord[];
  /** chord-line.js: a typed line of chords, or what is wrong and where; and the line of some chords */
  read(text: string, s: KeyScale, o?: { bar?: number }): { chords: Chord[]; bars: number; parts?: { name: string; from: number; to: number }[]; error?: string; word?: string; at?: number };
  write(chords: Chord[], s: KeyScale, o?: { bar?: number }): string;
  symbol(c: Chord, s: KeyScale): string;
  keep(next: Chord[], was: Chord[], s: KeyScale): Chord[];
  one(word: string, s: KeyScale): Chord | null;
  toText(chords: ChordLike[]): string;
  /** what usually comes next */
  suggest(ch: ChordLike | null | undefined, s: KeyScale, genre?: unknown): SuggestedChord[];
  LIBRARY: ChordLibEntry[];
  // ---- the harmony cube (docs/CUBE.md part two, step 3): the lattice [3, 4, 2], places from home, the moves, the frame
  LATTICE: number[];
  OFF_LATTICE: string[];
  MOVES: string[];
  latticeOf(rel: number): [number, number];
  numeral(ch: ChordLike, s: KeyScale): string;
  latticePc(x: number, y: number): number;
  latticeQuality(z: number, add?: string): string;
  /** a chord's place, written from home, with what else it carries */
  place(ch: ChordLike, s: KeyScale): HarmonyPlace;
  /** the chord at a place */
  chordAt(e: HarmonyPlace, s: KeyScale): Chord;
  pathOf(chords: ChordLike[], s: KeyScale): HarmonyPlace[];
  chordsOf(path: HarmonyPlace[], s: KeyScale): Chord[];
  move(e: HarmonyPlace, mv: string): HarmonyPlace;
  walk(ch: ChordLike, s: KeyScale, mv: string): Chord;
  placePoint(at: number[]): number[];
  pointPlace(pt: number[]): number[];
  frameShift(from: number, to: number): number;
  modulateNote(n: number, a: KeyScale, b: KeyScale): number;
  modulateChord<T extends ChordLike>(ch: T, a: KeyScale, b: KeyScale): T;
  frameMove(s: KeyScale, mv: string): { key: number; scale: string };
}
/** a place of the harmony cube: [major thirds 0..2, minor thirds 0..3, quality 0 major 1 minor] from home, a colour
 * (add: '7', 'MAJ7', '6', '9', 'ADD9', '11', '13'), an off-lattice quality kept (q), and what the chord carries */
interface ChordVoiced { tones: number[]; notes: number[]; mine: boolean; bass: number | null; pedal: number | null; pedalFrom: number }
interface HarmonyPlace { at: number[]; beats: number; add?: string; q?: string; root?: string; inv?: number; bass?: string; tr?: number }
declare var S88Chords: S88ChordsApi;

// ======================================================================= phrase.js: window.S88Phrase, a phrase as a line
type PNote = { s: number, n: number, l: number };
interface S88PhraseRead { ok: boolean; notes: PNote[]; steps: number; error?: string; at?: number; bar?: number; warn: string[] }
interface S88PhraseApi {
  readonly BAR: number;
  /** one bar of a phrase as places, the notes they give, a formula or < > at a step, and strokes spread evenly */
  parseBar(src: string, o: any): any[]; play(items: any[], t0: number, bar: number, c: number): PNote[]; valueAt: (...a: any[]) => any; spread: (...a: any[]) => any;
  read(text: string, o?: { oct?: number, key?: number, scale?: string | number[], bars?: number, bar?: number, mode?: 'interval', unit?: number }): S88PhraseRead;
  write(notes: PNote[], o?: { key?: number, from?: number, steps?: number, bar?: number, mode?: 'interval', unit?: number, scale?: string | number[], oct?: number | null }): string;
  readonly SCALES: Record<string, number[]>;
  readTracker(text: string): S88PhraseRead;
  writeTracker(notes: PNote[], o?: { key?: number, from?: number, steps?: number }): string;
  rows(notes: PNote[], o?: { key?: number, from?: number, steps?: number }): string[];
  tname(n: number): string;
  transpose(ns: PNote[], by: number): PNote[];
  diatonic(ns: PNote[], by: number, key: number, scale: string | number[]): PNote[];
  invert(ns: PNote[], key: number, scale: string | number[]): PNote[];
  retro(ns: PNote[], from: number, steps: number): PNote[];
  harmonize(ns: PNote[], by: number, key: number, scale: string | number[]): PNote[];
  stepBy(n: number, by: number, key: number, scale: string | number[]): number;
  scaleOf(key: number | string | number[], scale?: string | number[]): number[];
  name(n: number, key?: number, scale?: string | number[]): string;
  /** a name with its octave as a number, c4 60; null: no such name */ pitch(text: any): number | null;
  /** a fugue from a figure: a voice each, the length in steps, what it did in words */
  fugue(subject: PNote[], o?: { voices?: number, key?: number, scale?: string | number[], upto?: number }): { voices: PNote[][], len: number, plan: string[], stage: number, ends: number[] }; FUGUE_STAGES: string[];
  /** notes at random inside bounds that move over the phrase (a tendency mask) */
  cloud(o: { steps: number, bar?: number, grid?: number, seed?: number, hits: number[], pitch: number[][], vel: number[][], hold: number[][], weight?: string[], key?: number, scale?: string | number[] | null }): (PNote & { v: number })[];
  /** one thing of each note filled in from a first value to a last */
  ramp<T extends PNote>(ns: T[], what: 'vel' | 'hold' | 'pitch', vals: number[], o?: { curve?: number, key?: number, scale?: string | number[] | null }): T[];
  /** each note sets off later ones by a rule, so many and no more */
  cascade<T extends PNote & { v: number }>(ns: T[], o: { count: number, end: number, step?: number[], up?: number[], every?: number[], fade?: number, on?: Set<number> | null, key?: number, scale?: string | number[] | null }): { notes: T[], added: number, past: number, full: boolean };
  CASCADE_MAX: number;
}
declare var S88Phrase: S88PhraseApi;
/** a song in one line (ui/os/music/one-line.js), and its arithmetic (formula.js) */
declare var S88OneLine: any;
declare var S88Formula: any;

// ======================================================================= accompany.js: window.S88Accompany, what goes under a tune
interface AccChord { root: number; tones: number[]; name: string; bass?: number }
interface S88AccompanyApi {
  STYLES: string[]; chord(word: string): AccChord | null; chords(text: string): { bars: AccChord[][]; error?: string }; inKey(key: number, scale: string): AccChord[];
  harmonise(tune: any[], o: { from: number; bars: number; bar: number; beat: number; key: number; scale: string }): AccChord[][];
  under(bars: AccChord[][], o: { from: number; bar: number; beat: number; style?: string; low?: number; tune?: any[]; key: number; scale: string }): any[];
  quicken(notes: any[], o: { each: number; key: number; scale: string; only?: (n: any) => boolean }): any[];
}
declare var S88Accompany: S88AccompanyApi;

// ======================================================================= counterpoint.js: window.S88Counterpoint, two lines by the old rules
type CPNote = { s: number, n: number, l: number };
interface CPMark { at: number; voice: 'cp' | 'cf' | 'both'; rule: string; text: string; unit: number }
interface CPVert { at: number; iv: number; num: number; name: string; kind: string; held: boolean; motion?: string }
interface S88CounterpointApi {
  SPECIES: string[];
  RULES: Record<string, string>;
  /** the rule sets a course may name instead of a species */
  RULESETS: Record<string, { species: number, rules: string[], about: string }>;
  /** what the old teaching books would mark in a line (cp) against a cantus (cf) */
  check(o: { cf: CPNote[], cp: CPNote[], species?: number | string, key?: number, scale?: string }): { ok: boolean, marks: CPMark[], verts: CPVert[], above: boolean, species: number };
  /** the sounds two lines make, at each place either strikes */
  staffStep(n:number): number;
  verticals(cf: CPNote[], cp: CPNote[], staff?:boolean): (CPVert & { motion: string })[];
  name(iv: number): string;
  num(iv: number): number;
  kind(iv: number): string;
  motion(a1: number, b1: number, a2: number, b2: number): string;
  /** for each mark, the smallest change of one note of the line that clears it without making another, or null */
  mends(o: { cf: CPNote[], cp: CPNote[], species?: number | string, key?: number, scale?: string }): (CPMend | null)[];
  /** a cantus held to the old books' rules for one: { ok, faults } */
  cantus(cf: CPNote[], key?: number, scale?: string): { ok: boolean, faults: string[] };
  /** lookahead ghost-path feasibility and backtrack finder for tutoring */
  paths(o: { cf: CPNote[], cp: CPNote[], species?: number | string, key?: number, scale?: string, slots?: number[], rows?: number[], grain?: number }): CPPathsResult;
  /** a note's name with its octave: C5, F#4 */
  noteName(n: number): string;
}
interface CPPathGhost { s: number; n: number; iv: number; status: 'viable' | 'trap'; thread: { s: number; n: number }[] }
interface CPBacktrack { at: number; unit: number; alt: number; thread: { s: number; n: number }[]; text: string }
interface CPPathsResult { at: number; unit: number; ghosts: CPPathGhost[]; deadEnd: boolean; backtrack: CPBacktrack | null; best: CPPathGhost | null }
interface CPMend { mark: number; i: number; s: number; from: number; to: number; text: string }
declare var S88Counterpoint: S88CounterpointApi;

// ======================================================================= harmony.js, bassline.js, drums.js: the other courses' checkers
/** a mark as the course runner shows it (n: the note or pad it is about) */
interface CourseMark { at: number; voice: 'cp' | 'cf' | 'both'; rule: string; text: string; unit: number; n?: number }
interface CourseVerdict { ok: boolean; marks: CourseMark[]; verts: { at: number, num: string, kind: string }[] }
/** COURSES' reader: the song's two tracks of a phase (cantus, line) checked by a set of rules */
type CourseReader = (ctx: { rules: string, cantus: number, line: number, song: any }) => CourseVerdict;
interface HChordRead { at?: number; notes?: (number | null)[]; root: number; q: string; inv: number; deg: number; name: string; figure: string; third: boolean; fifth: boolean; seventh: number }
interface S88HarmonyApi {
  VOICES: string[]; RANGE: number[][]; RULES: Record<string, string>; RULESETS: Record<string, { rules: string[], about: string }>;
  /** four voices (bass to soprano) read as chords and marked by the old harmony books' rules */
  check(o: { voices: CPNote[][], key?: number, scale?: string, rules?: string, track?: number[] }): CourseVerdict & { chords: HChordRead[], cadence: string };
  identify(notes: number[], key?: number, scale?: string): HChordRead | null;
  split(notes: CPNote[], k: number): CPNote[][];
  fromTracks(tracks: CPNote[][]): { voices: CPNote[][], track: number[] };
  chords(voices: CPNote[][], key?: number, scale?: string): HChordRead[];
  cadenceOf(a: Pick<HChordRead, 'root' | 'q'>, b: Pick<HChordRead, 'root' | 'q'>, key?: number): string;
  course: CourseReader;
}
declare var S88Harmony: S88HarmonyApi;
type BChordSpan = { s: number, l: number, root: number, tones: number[], name: string };
interface S88BassApi {
  RANGE: number[]; RULES: Record<string, string>; RULESETS: Record<string, { rules: string[], grid: number, min: number, max: number, about: string }>;
  /** a bass line against the chords, by the rules of a phase */
  check(o: { chords: BChordSpan[], bass: (CPNote & { v?: number, a?: number, g?: number })[], key?: number, scale?: string, rules?: string, mono?: boolean, len?: number }): CourseVerdict;
  fromNotes(notes: CPNote[], end?: number, key?: number): BChordSpan[];
  fromSequence(chords: any[], song: { key?: number, scale?: string }, end: number): BChordSpan[];
  course: CourseReader;
}
declare var S88Bass: S88BassApi;
interface S88DrumsApi {
  PADS: string[]; RULES: Record<string, string>; RULESETS: Record<string, { rules: string[], swing?: number[], about: string }>; CLAVES: number[][];
  /** a drum pattern (n: the pad) by the rules of a family of groove */
  check(o: { hits: readonly { s: number, n: number, v?: number, a?: number, o?: number, r?: number }[], len?: number, swing?: number, swingDiv?: number, rules?: string }): CourseVerdict & { swing: number };
  course: CourseReader;
}
declare var S88Drums: S88DrumsApi;
// ======================================================================= rhythm.js: window.S88Rhythm, the rhythm cube
/** a rhythm cube over n steps: corner A at SYNCOPATION 0, B at 127 (METRIC, SYNC, 'EUCLID k [turn]', or a bar's steps) */
interface RhythmCube { n: number; a?: string | number[] | null; b?: string | number[] | null }
interface BeatGrid { parts?: { voices:number; kit?: { pad:number; at:number }[] }[]; id:string; period:number; hits:number[]; weights:number[]; name?:string; n?:number; turn?:number }
interface S88RhythmApi {
  grids: Record<string,string[]>;
  regular(each:number, bar:number): BeatGrid | null;
  cycle(id:string, bar:number, k?:number, n?:number, turn?:number): BeatGrid | null;
  nearBeat(g:BeatGrid, at:number, direction?:number): {at:number;weight:number};
  beats(g:BeatGrid, from:number, to:number, limit?:number): {at:number;weight:number}[];
  metric(n: number): number[];
  syncopated(n: number): number[];
  euclid(n: number, k: number, rot?: number): number[];
  fromHits(hits: number[], n: number): number[];
  corner(spec: string | number[] | null | undefined, n: number): number[] | null;
  mix(a: number[], b: number[], f: number): number[];
  turn(rank: number[], t: number): number[];
  density(x: number, n: number): number;
  turnOf(z: number, n: number): number;
  rankAt(cube: RhythmCube, at: number[]): number[];
  /** the steps a place plays */
  read(cube: RhythmCube, at: number[]): number[];
  /** the place nearest a bar, and how many of its steps it misses */
  nearest(hits: number[], cube: RhythmCube): { at: number[]; miss: number };
  FEELS: string[];
  feel(a: string, b: string, f: number, n: number): { off: number[]; db: number[] };
  feelNote(feel: { off: number[]; db: number[] }, step: number, accent?: boolean | number): { o: number; v: number };
}
declare var S88Rhythm: S88RhythmApi;

// ======================================================================= changes.js, chord-help.js: the chord lessons, and what a chord does
/** a partial of a low note: so many times as fast, cents over it, the nearest key, and how far it lies from that key */
interface ChangesPartial { k: number; cents: number; note: number; off: number }
interface S88ChangesApi {
  note(name: string): { letter: number; pc: number };
  read(word: string): { word: string; degree: number; root: number; kind: string; small: boolean } | null;
  show(word: string): string; tones(word: string, key: string): { pc: number; over: number; name: string }[]; name(word: string, key: string): string;
  wordOf(notes: number[], key: string): string; names(notes: number[], key: string): string[];
  voices(word: string, key: string, prev?: number[], middle?: number): number[]; shape(tones: { pc: number; over: number }[], prev?: number[]): number[]; low(pc: number, prev?: number): number;
  text(notes: number[], len: number, v?: string): string; MANNERS: string[];
  play(places: { word: string; notes?: number[]; len: number }[], o: { key: string; manner?: string; hits?: number[]; shape?: boolean }): { chords: string; bass: string; voiced: number[][] };
  partial(k: number, low?: number): ChangesPartial; tuning(): { name: string; scale: number[]; keyed: number };
}
declare var S88Changes: S88ChangesApi;
/** tuning-line.js: a tuning typed as a line, and the pitch of a key */
interface S88TuningRead { t: Tuning | null; ref?: { n: number; hz: number } | null; name: string; only?: boolean; map?: boolean; error?: undefined; word?: undefined; at?: undefined }
interface S88TuningLineApi {
  read(text: unknown, o?: { key?: number; now?: any }): S88TuningRead | { error: string; word: string; at: number; t?: undefined; ref?: undefined; name?: undefined; only?: undefined };
  write(t: Tuning): string;
  facts(t: Tuning): { n: number; turn: number; even: boolean; step: number; least: number; most: number; whole: boolean; keys: number; octave: number; ratios: boolean; repeat: [number, number] | null };
  named(name: string): Tuning | null; likely(name: string): string[]; ratioOf(c: number, off?: number): [number, number] | null;
  keyPitch(t: Tuning, key: number, n: number): number | null; keyNear(t: Tuning, key: number, note: number): number; moved(song: SongData, track?: Track | null): number;
  shift(s: SongData, tr?: Track | null): number; pitchOf(s: SongData, tr: Track | null | undefined, n: number, unrestricted?: boolean): number | null; placeOf(s: SongData, tr: Track | null | undefined, n: number): number | null;
  reference(s: SongData, tr?: Track | null): { n: number; hz: number; own: boolean };
  noteOf(hz: number): number; hzOf(n: number): number; noteName(n: number): string; equal(n: number, turn: number): number[];
  library(): { name: string; t: Tuning | null; tip?: string; also?: string[] }[];
}
declare var S88TuningLine: S88TuningLineApi;
/** octave.js: how the notes of an octave that is not twelve keys lie on them */
interface S88OctaveOf {
  per: number; key: number; steps: number[]; songKey: number; scale: string; period: number; fifth: number; sharp: number; seven: boolean; at: number[];
  pitch(k: number): number; near(pitch: number): number; over(from: number, halfSteps: number, has?: Set<number>): number; lifted(halfSteps: number): number;
  spelt(name: string): number | null; half(k: number): number; laid(notes: number[]): number[]; put(c: any, p?: any): any;
  parts(k: number): { pc: number; sign: string; mark: string; d: number }; number(k: number): number; name(k: number, oct?: boolean): string; written(k: number): string; plain(k: number): boolean; in(k: number): boolean;
  halves(from: number, k: number, has?: Set<number>): number; stamp(root: number, kind: string): number[]; moved(n: number, to: S88OctaveOf): number; fromTwelve(n: number): number; toTwelve(k: number): number; within(k: number): number; shown(root: string): string;
  roots(names: string[]): { label: string; value: number }[]; rootAt(value: number, names: string[]): string; rootPlace(root: string): number;
}
declare var S88Octave: { chord(c: any, song: any, track?: any): any; of(song: any, track?: any): S88OctaveOf | null; bring(c: any, from: S88OctaveOf | null, to: S88OctaveOf | null): any };
interface S88ChordHelpApi {
  /** what the chord in a bar does, what often comes next (as the song would hold it), and where the shelf lets you hear it */
  say(song: SongData, where: number | { p: number; i: number; turns?: boolean }): { does: string; a: Record<string, unknown>; next: ChordOffer[]; thing: string } | null;
  find(song: SongData, bar: number): { p: number; i: number } | null;
}
declare var S88ChordHelp: S88ChordHelpApi;

// ======================================================================= chord-why.js: why a chord follows another, which to offer, and its inversions
/** what the notes do from one chord to the next. `by` is in semitones; shared, added and left are names, whatever the octave */
interface ChordFacts { stay: string[]; moves: { from: string; to: string; by: number }[]; come: string[]; gone: string[]; bass: { from: string; to: string; by: number }; shared: string[]; added: string[]; left: string[] }
type ChordEffect = 'home' | 'away' | 'tension' | 'surprise' | 'colour';
/** head and says are messages, a their words; next, a chord that often follows, as the song would hold it */
interface ChordReason { id: string; kind: string; head: string; says: string; a: Record<string, unknown>; facts: ChordFacts | null; next: Chord | null }
interface TurnReason { id: string; head: string; says: string; brief: string; a: Record<string, unknown>; /** what the bass travels into the chord and out of it */ u: number | null; v: number | null; low: number }
interface ChordTurn { inv: number; on: boolean; turn: string; name: string; chord: Chord; why: TurnReason; low: number; cost: number; best: boolean }
interface ChordOffer { chord: Chord; name: string; why: ChordReason; score: number; /** how often it comes here in the genres, 0 to 1 */ likely: number; turn: ChordTurn | null }
// chord-names.js supplies name and members before the editor needs chord-why.js.
interface S88ChordWhyApi {
  /** the chords as H.voiced lays them, in half steps whatever the tuning's keys */ voiced(list: ChordLike[], key: KeyScale): number[][];
  at(list: ChordLike[], key: KeyScale, i: number, o?: { turns?: boolean }): ChordReason | null;
  offers(list: ChordLike[], key: KeyScale, i: number, o?: { turns?: boolean; set?: boolean; most?: number }): ChordOffer[];
  inversions(list: ChordLike[], key: KeyScale, i: number, o?: { turns?: boolean }): ChordTurn[];
  smooth(list: ChordLike[], key: KeyScale): Chord[];
  under(list: ChordLike[], key: KeyScale, i: number): { how: string; note: string } | null;
  /** a chord so many semitones over home, as the key writes it */ chord(key: KeyScale, over: number, q: string, as?: string): Chord;
  name(ch: ChordLike, key: KeyScale): string;
  members(ch: ChordLike, key: KeyScale): { pc: number; name: string; interval: number }[];
  pairs(a: number[], b: number[]): { stay: number[]; moves: [number, number][]; gone: number[]; come: number[] };
  facts(list: ChordLike[], key: KeyScale, a: number, b: number): ChordFacts;
  KINDS: string[];
}
declare var S88ChordWhy: S88ChordWhyApi;

// ======================================================================= world.js: window.S88World, the theory shelf
/** a rhythm, a scale or a tuning of ui/spl/theory (docs/THEORY-PLAN.md has every field) */
interface WorldPart { playsInto?: number; name: string; sound: string; text: string; tune?: number }
interface WorldThing {
  id: string; name: string; native?: string; said?: string; kind: string; place: string; region: string; who: string; use: string; varies?: string; sure: string; source: string[];
  pulses?: number; groups?: number[]; step?: number; triple?: boolean; ends?: boolean; tempo?: number; hands?: string[]; counts?: string[]; strokes?: string; hits?: Record<string, string[]>; lines?: Record<string, string>; late?: Record<string, number[]>; kit?: { name: string; from: string; level: number; by?: number }[];
  steps?: number[]; /** the piano key of each step, from the first, where it is not the nearest */ keys?: number[]; period?: number; names?: string[]; up?: number[]; down?: number[]; king?: number; second?: number; rests?: number[]; parts?: string[] | WorldPart[]; /** an example: its tempo, and what happens where */ bpm?: number; marks?: { at: number; len: number; says: string }[]; phrases?: (number[] | { d: number | number[]; l: number }[])[]; time?: string; ratios?: string[];
}
interface WorldHit { s: number; n: number; v: number; o: number; word?: string }
type WorldWords = (id: string, text: string) => string;
interface S88WorldApi {
  compact(r: TheoryShelfRecord): WorldThing;
  follow(subjects: { lessons: { id: string }[] }[], progress: Record<string, { at?: number; finished?: boolean }>): { id: string; action: string } | null;
  matches(x: WorldThing, text: string): boolean;
  regionWords(region: string, say: WorldWords): string;
  recordWords(x: WorldThing, say: WorldWords): WorldThing;
  lessonWords<T extends { lesson?: Record<string, unknown>[] }>(id: string, room: T, say: WorldWords): T;
  valid(x: any): boolean;
  inSong(song: Song, id?: string): WorldThing | null;
  records(song: Song, kind?: string): WorldThing[];
  put(list: WorldThing[]): void;
  get(id?: string): WorldThing | null;
  all(kind?: string): WorldThing[];
  find(kind: string, text: string): WorldThing[];
  sort(x: Partial<WorldThing>): 'rhythm' | 'scale' | 'tuning' | 'example';
  EXAMPLES: string[];
  subject(x: Partial<WorldThing>): string;
  voice(text?: string): { notes: { s: number; n: number; l: number; v: number }[]; len: number; bad: string };
  score(x: WorldThing): {
    parts: ({ name: string; sound: string; tune: number } & ReturnType<S88WorldApi['voice']>)[];
    len: number; marks: { at: number; len: number; says: string }[];
  };
  pulsesOf(text?: string): string[][]; steps(r: WorldThing): number; rows(r: WorldThing): string[]; hits(r: WorldThing): WorldHit[]; lengths(r: WorldThing): number[] | null; line(r: WorldThing, row: string): number[];
  marks(r: WorldThing): { step: number; pulse: number; len: number; sign: string }[]; meter(r: WorldThing): any; fit(r: WorldThing, m?: { step?: number, turned?: number } | null): WorldThing; bpm(r: WorldThing): number;
  keys(x: Partial<WorldThing>): number[]; fits(x: Partial<WorldThing>): boolean; tuning(x: Partial<WorldThing>): Tuning | null; nearest(x: WorldThing, scales: Record<string, number[]>): string; degree(x: WorldThing, d: number): number; degreeOf(x: WorldThing, semis: number): number;
  say(x: WorldThing, semis: number): { degree: number; in: boolean; up: boolean; down: boolean; rest: boolean; king: boolean; name: string; off: number };
  phrase(x: WorldThing, root?: number): { s: number; n: number; l: number; v: number }[];
  now(song: Song): { rhythm: WorldThing | null; scale: WorldThing | null; tuning: WorldThing | null };
  why(song: Song): { id: string; a: Record<string, unknown>; thing?: string }[];
  trackOf(song: Song): number; trackName(r: WorldThing): string;
}
declare var S88World: S88WorldApi;

/** ui/os/core/ending.js: window.S88Ending, how long what was made in a lesson is heard before the next step */
interface EndingAt { pos?: number | null; loop?: number; bar?: number; bpm?: number; read?: number; heard?: boolean }
interface EndingWait { left: number; all: number; part: number; go: boolean; spent: number; held: boolean; now: number; key: string }
declare var S88Ending: { long(o: EndingAt): number; next(w: EndingWait | null, o: EndingAt & { now: number; playing?: boolean; held?: boolean; edits?: string | number | undefined }): EndingWait; read(s: string): number };
/** ui/os/core/lab-takes.js: window.S88LabTakes, takes shared between labs in this window */
interface S88LabTake { name: string; data: Float32Array; loop: boolean }
interface S88LabTakesApi { list: S88LabTake[]; keep(title: string, data: Float32Array, loop?: boolean): S88LabTake; named(name: string): S88LabTake | null }
declare var S88LabTakes: S88LabTakesApi;
/** any scale, by name or by its notes (ui/os/music/scales.js) */
interface S88ScaleRead { steps: number[]; name: string; period?: number; key?: number; id?: string; error?: undefined; word?: undefined }
interface S88KnownScale { name: string; group: string; steps: number[]; id?: string }
declare var S88Scale: {
  read(text: string, song?: SongData | null): S88ScaleRead | { error: string; word: string; steps?: undefined; name?: undefined; key?: undefined; id?: undefined; period?: undefined };
  name(scale: string, song?: SongData | null): string; called(steps: number[]): string; kept(steps: number[]): string;
  groups(): { id: string; list: S88KnownScale[] }[]; all(): S88KnownScale[];
};

// ======================================================================= line.js: window.S88Line, a melody in the notes of a scale
/** a note of a line: which of the scale's (from 1), how long in sixteenths, whether it sounds, the note it slides from, its ornament */
interface LineNote { d: number; len: number; on: boolean; rest?: boolean; from?: number; ms?: number; grace?: string; side?: number; v?: number; short?: number; of?: string; in?: WorldThing }
interface LineHow { ms: number; slide?: number; rate?: number; off?: number; root?: number; v?: number; s?: number; under?: WorldThing }
interface S88LineApi {
  GRACES: Record<string, string>; read(text?: string): { line: LineNote[]; bad: string }; word(n: LineNote): string; size(line: LineNote[]): number;
  cents(x: WorldThing, d: number): number; near(x: WorldThing, cents: number, lo: number, hi: number): number; bend(x: WorldThing, n: LineNote, o: LineHow): number[] | null; notes(x: WorldThing, line: LineNote[], o: LineHow): any[];
  fits(l: number[], shape: string): number[]; leaps(l: number[]): number; shapes(x: WorldThing): { n: number; rest: boolean }[][];
  example(about: any, parts: { name: string; sound: string; notes: any[] }[], len: number, bpm: number, x: WorldThing): any;
}
declare var S88Line: S88LineApi;

// ======================================================================= chance.js: window.S88Chance, music from a rule or a die
/** a machine: its state is plain data, and everything it decides by chance comes from the state's seed */
interface ChanceMachine {
  start(x?: any): any; knobs(v: any): Record<string, { lo?: number; hi?: number; round?: boolean; of?: number[]; flip?: boolean }>; acts: Record<string, (v: any, at?: number, to?: number) => any>; set?(v: any, name: string): void; press?(name: string, at: number): number[] | null;
  score(v: any): any; facts(v: any): Record<string, any>; [own: string]: any;
}
interface S88ChanceApi {
  machines: Record<string, ChanceMachine>; dice(seed: number): () => number; next(seed: number): number; spread(n: number, k: number): number[]; lcm(a: number, b: number): number; gaps(at: number[], n: number): number[]; keyOf(scale: number[], d: number, base: number): number; FIVE: number[]; MAJOR: number[];
  text(notes: { s: number; n: number; l: number; v: number }[], len: number): string; set(kind: string, v: any, name: string, value: number): boolean; thing(kind: string, v: any, name: string): any;
}
declare var S88Chance: S88ChanceApi;

// ======================================================================= micro.js: window.S88Micro, the DSP-88's microcode (section 49)
/** a node of DESIGN's graph */
interface MicroNode { slider?: [string,number,number]; id: string; type: string; x?: number; y?: number; p?: Record<string, number>; /** a FORMULA's (EXPR) formula */ f?: string; /** (49.6) a CONV's impulse: a sample's name */ ir?: string; /** a BLOCK's: the design inside it */ block?: { name: string; graph: MicroGraph } }
/** (THE RACKS) a module's node: the module's name, and its sockets and settings shown on the faceplate, each by its name there */
interface RackJackT { name: string; dir: 'in' | 'out'; node: string; port: number; kind: string; wired: boolean }
interface RackModuleT { name: string; face?: string; row?: number; nodes: string[]; jacks: RackJackT[]; knobs: { name: string; node: string; param: string; value: number; min: number; max: number; def: number }[] }
interface MicroNode { mod?: string; dial?: Record<string, any>; face?: string; row?: number; jin?: Record<string, string>; jout?: Record<string, string>; knobs?: Record<string, string> }
/** a cable: from a node's output to another's input (a port's name or its place) */
interface MicroWire { from: string; out: string | number; to: string; in: string | number }
/** a rack's matrix switches (os/core/rack-matrix.js): a slider's line (1 to 10) by its key "a|out|node|port", the sides a jack
 * has one on where it is not only below, the lines linked to the cabinet under */
interface RackMatrix { set: Record<string, number>; sides?: Record<string, 'a' | 'b' | 'ab'>; links?: string[] }
/** a rack's Eurorack case (os/core/rack-case.js): its rows of HP, its depth, its supply, where each module stands, modules of its own */
interface RackCase {
  rows: number; hp: number; depth: number; plus: number; minus: number; five: number;
  mods: Record<string, { row?: number; x?: number; depth?: number; plus?: number; minus?: number; five?: number; group?: string; plate?: string }>; own?: Record<string, string>;
}
/** a rack's eight patches (os/core/rack-cube.js): each corner's knobs by "node.param", its cords where they differ, where the point stands, the path that carries it */
interface RackCube { corners: Record<string, number>[]; cords?: MicroWire[][]; at?: number[]; path?: { corners: number[]; beats: number } }
/** a knob of a rack its instrument moves: slot 0 to 11 */
interface RackMove { slot: number; node: string; param: string; lo: number; hi: number; curve?: number | boolean }
interface MicroGraph { controls?: Record<number, FaceControl>; name?: string; knobs?: string[]; defaults?: number[]; /** (THE RACKS, 49.12) the colourways its SPL declared, and the one worn */ looks?: Record<string, string>[]; look?: string; nodes: MicroNode[]; wires: MicroWire[]; matrix?: RackMatrix; case?: RackCase; cube?: RackCube; /** its instrument's own knobs, RACK 1 to 12 */ moves?: RackMove[] }
/** a program as the engine reads it (src/stellate88/MicroProg.h), and what DESIGN keeps with it */
interface MicroProg { mc: number; /** what a `drawing` of its SPL holds, a table each */ tables?: ({ frames: number; data: number[] } | number[])[]; automation?: number | 'step'; name: string; about?: string; knobs?: string[]; lines: number[]; init: number[]; code: (string | number)[][]; graph?: MicroGraph; cost?: number; error?: string; tool?: string; /** the SPL block it was written as, comments too (kept until it is edited) */ spl?: string;
  /** what of it is a time, written in samples at 48 kHz: an instruction's number (its place), or a starting value's (-1 - K); 1 a step a sample, 2 one squared, 3 a count of samples, 4 a one-pole's coefficient (with log2 of what it keeps) */ timed?: [number, number, number?][];
  natives?: string[]; /** (spec 69) the delay it declares: ms, or lo..hi ms along knob k (0: P1) */ late?: number | { k?: number, lo?: number, hi?: number, samples?: number }; /** (49.6) its spectra's sizes, its impulses [name, secs] */ frames?: number[]; irs?: [string, number][]; defaults?: number[]; ported?: string; /** (a voice design, 52) the print's gain, for LIVE */ gain?: number; wide?: number;
  /** Legacy GEN controls are still checked by SPL panelControl. */
  kind?: string; px?: number[][];
  /** (49) a mangle design's program: its steps (its kind REW or GEN) */
  nm?: number[][];
  /** (49, VOICE DESIGN) a voice design's DSP-88 program, run over a cycle to print its wave (code stays empty) */
  wave?: { mc: number; name: string; lines: number[]; init: number[]; code: (string | number)[][]; wide?: number; timed?: [number, number, number?][] };
  /** live tap registers (src/stellate88/MicroProg.h): gain reduction and trigger hit variables */
  live?: { gainK?: number; gainB?: number; hitK?: number; hitB?: number } }
/** a node type: its sockets, its params [name, default, min, max], its group, a line about it */
interface MicroNodeType { group: string; ins: [string, 'a' | 'c' | 's' | 'v' | 'j'][]; outs: [string, 'a' | 'c' | 's' | 'v' | 'j'][]; params: [string, number, number, number][]; about: string }
/** (spec 74) a filter's sections: each a pole pair at w0, Q and a zero at wz (0: none), and a real pole when odd */
interface MicroFilterDesign { secs: { w0: number; Q: number; wz: number }[]; real: number; gain: number }
interface BandPreview {
  length:number;
  lanes:{hz:number; left:Float32Array; right:Float32Array}[];
}
interface S88MicroApi {
  patch(args:object,trace?:{list:string;index:number}):MicroGraph;
  halfBand:readonly number[];
  knobRange(n:MicroNode):{k:number;lo:number;hi:number;exp:boolean};
  VERSION: number; CHUNK: number; NBUF: number; NK: number; NK1: number; NK3: number; nkOf(version: number): number; KIN: number; KP5: number; NKNOB: number; isInput(k: number): boolean; kName(k: number): string | undefined; linePrice(secs: number): number; blockAccess(ins: number[]): { rd: number[]; wr: number[] }; MAXLIVE: number; REGION_STEP: number; LINE_FREE: number; NBQ: number; NLINE: number; LINE_SECS: number; NTAB: number; TAB_POINTS: number; MAXCODE: number; CAPACITY: number;
  OPS: [string, string, string, string, number, number, number, number?, number?, number?][]; INPUTS: string[]; NODES: Record<string, MicroNodeType>; NNAT: number;
  NATIVES: [string, number][]; PORTED?: Record<string, MicroProg>; NATIVE_FACES?: Record<string, { name: string; knobs: string[]; defaults: number[]; about: string; spl: string }>; OWN?: Record<string, MicroProg>; OWN_KINDS?: Record<string, string>; NVEC: number; NLANE: number; nativeCost(name: string): number;
  verify(p: Partial<MicroProg>, capacity?: number): { ok: boolean; cost: number; error: string; latency?: number };
  /** (spec 69) a program's declared delay, read as the engine reads it, and counted in samples at a rate */
  lateOf(p: Partial<MicroProg> | null | undefined): { k: number; lo: number; hi: number; bad: boolean; samples: number }; lateSamples(p: Partial<MicroProg> | null | undefined, knobs: number[] | null, sr: number): number; LATE_MS: number;
  instructionRows(p: Partial<MicroProg>): { address: string; op: string; args: string[]; nested: boolean; sources: number[] }[];
  listing(p: Partial<MicroProg>): string[];
  AUX_OUTS: number; auxPairs(g: MicroGraph): { n: number; L: { from: string; out: string | number; amt: number }[]; R: { from: string; out: string | number; amt: number }[] }[]; auxWide(g: MicroGraph): boolean;
  compile(g: MicroGraph, name?: string, share?: boolean, voice?: boolean, looks?: { node: string; port?: string | number; in?: number }[]): { ok: boolean; error: string; prog: MicroProg | null; cost: number; places?: ({ after: number; op: number; reg: number; block: boolean } | null)[] };
  /** a program loaded at a rate, run as the engine's mc::Machine runs it (p: its four knobs, 0..100) */
  /** a program with its times read anew at a rate, as a machine there runs it */
  atRate<P extends Partial<MicroProg>>(p: P, hertz: number): P;
  machine(p: Partial<MicroProg>, sr: number, opt?: { /** the samples a second, which a program's times are read at (sr: a voice's samples a cycle); 48000 if not said */ hz?: number; bandMeter?: [number[],number[]]; bandPreview?: BandPreview; scale?: number; key?: number; voice?: number; gate?: number; vel?: number; side?: ArrayLike<number> | null; note?: number; running?: boolean; floor?: number; impulse?: (name: string) => ({ data: ArrayLike<number>; rate: number } | null | undefined) }): { ok: boolean; latency: number; run(inL: ArrayLike<number>, inR: ArrayLike<number>, p: number[], bpm?: number, pos16?: number, inc16?: number): { L: Float32Array; R: Float32Array }; /** (THE RACKS) the voice's key from here on: gate, velocity */ note(g: number, v: number): void; /** (49.4) the KEY for the next run, the track's note and whether the song plays */ setSide(s: ArrayLike<number> | null): void; setTrack(note: number, running: boolean): void };
  /** (VOICE DESIGN) the machine's own waves as voice designs */
  VOICES: Record<string, { about: string; graph: MicroGraph }>;
  VOICE_PTS: number; VOICE_FRAMES: number;
  /** a voice design's frames: 256 points each, -1..1 (16 along SHAPE when it reads KNOB 1, else one) */
  voiceFrames(p: Partial<MicroProg>, shape: boolean, knobs?: number[], raw?: boolean, side?: string, rack?: boolean): Float32Array[];
  /** (52, LIVE) the gain a print scales the design by */
  voiceGain(p: Partial<MicroProg>, shape: boolean, knobs?: number[], rack?: boolean): number;
  /** THE BLOCKS: a sound block's own small patch round the test sound (none for NATIVE), and its sound */
  /** a graph with its BLOCKs opened into the nodes inside them, or what is wrong */
  flatten(graph: MicroGraph): MicroGraph | string;
  /** a FORMULA node's text read (roadmap 5): its tree, or what is wrong */
  formula(src: string, lang?: { name: (n: string) => boolean, fns: Record<string, number[]>, hint?: string }): { e?: MicroFormulaExpr, error?: string };
  FORMULA_FNS: Record<string, [string, string[], string[]]>;
  demo(type: string): MicroGraph | null;
  /** four plucked notes, what a block is heard on */ testSound(sr: number): Float32Array;
  demoSound(type: string, sr: number): { L: Float32Array; R: Float32Array } | null;
  DEMO_SECS: number;
  readsSide(p: MicroProg | null | undefined): boolean;
  readsShape(g: MicroGraph | null | undefined): boolean;
  /** (spec 74) the filter designs and the rates of an UP */
  butterOf(order: number): MicroFilterDesign; ellipticOf(order: number, ripple: number, stop: number): MicroFilterDesign; RATES: string[]; ratePrice(code: number): number;
}
declare var S88Micro: S88MicroApi;
type MicroFormulaExpr =
  | { k: 'num', v: number }
  | { k: 'var', n: string }
  | { k: 'neg', a: MicroFormulaExpr }
  | { k: 'bin', op: string, a: MicroFormulaExpr, b: MicroFormulaExpr }
  | { k: 'fn', f: string, args: MicroFormulaExpr[] };
/** the DSP-88's frame instructions in the core (ui/os/core/micro-frame.js, docs 49.6): spectra, convolution, impulses */
interface MicroFft { n: number; run(re: Float64Array, im: Float64Array, inverse: boolean): void }
interface MicroConvolver { tick(x: number[], y: number[]): void; reset(): void; setDecay(perSample: number): void; length: number }
interface MicroFrameBuf {
  N: number; bins: number; re: Float64Array; im: Float64Array; st: Float64Array[];
  ring: Float64Array; ola: Float64Array; cnt: number; T: number; oPos: number; rp: number; fresh: boolean; sv: number[];
}
interface MicroFrames {
  F: MicroFrameBuf[]; ffts: (MicroFft | undefined)[]; win: (Float64Array | undefined)[];
  conv: (MicroConvolver | null)[]; imp: Float32Array[]; wr: Float64Array; wi: Float64Array; s1: Float64Array; s2: Float64Array;
}
interface S88MicroFrameApi {
  NF: number; NIR: number; IR_SECS: number; CONV_HEAD: number; SIZES: number[]; OPS: string[]; IMPULSE_NAMES: string[]; IMPULSE_SECS: number[];
  isFrameOp(name: string): boolean; impulseIndex(name: string): number; convPrice(secs: number): number;
  factoryImpulse(which: number, channel: number, sr: number, maxSecs: number): Float32Array;
  sampleImpulse(x: ArrayLike<number>, rate: number, sr: number, maxSecs: number): Float32Array;
  sincos2pi(k: number, n: number): [number, number];
  makeFft(n: number): MicroFft;
  makeConvolver(ir: Float32Array[], channels: number, sizes: number[], until: number[]): MicroConvolver;
  verifyFrames(p: Partial<MicroProg>): string;
  frameCost(p: Partial<MicroProg>, code: (string | number)[][], at: number): { cost?: number; error?: string };
  frameLatency(p: Partial<MicroProg>, code: (string | number)[][]): number;
  makeFrames(p: Partial<MicroProg>, code: (string | number)[][], sr: number, impulse?: (name: string) => ({ data: ArrayLike<number>; rate: number } | null | undefined)): MicroFrames | null;
  reset(fm: MicroFrames): void; chunk(fm: MicroFrames): void;
  run(fm: MicroFrames, at: number, op: string, di: number, ai: number, bi: number, imm: number, B: Float64Array[], K: Float64Array, m: number): void;
}
declare var S88MicroFrame: S88MicroFrameApi;
/** a song as an SPL script, both ways (ui/os/doc/song-spl.js) */
declare var S88Racks: { [more: string]: any };
/** what a rack becomes before it is compiled (os/core/rack-passes.js) */
interface S88RackPassesApi {
  SLOTS: number; SOURCES: string[];
  /** a knob put on the next of the twelve: '' or why not; and where the twelve stand for a rack's knobs */
  ride(g: any, a: any): string; stand(g: any, rack?: number[], of?: (m: any) => boolean): number[];
  wants(g: MicroGraph | null | undefined): any;
  /** the graph the compiler gets, or, whole, before its models are taken out of it */
  prepare(g: MicroGraph, whole?: boolean): MicroGraph;
  /** can this setting move while a note sounds, and how, or why not */
  movable(g: MicroGraph, node: string, param: string): { ok: boolean; how?: string; why?: string };
  /** where a value stands on a move's reach, 0 to 100, and back */
  norm(m: Pick<RackMove, 'lo' | 'hi' | 'curve'>, v: number): number; denorm(m: Pick<RackMove, 'lo' | 'hi' | 'curve'>, q: number): number;
  inPort(n: MicroNode, x: string | number): number; outPort(n: MicroNode, x: string | number): number;
}
declare var S88RackPasses: S88RackPassesApi;
/** a rack's eight corners (os/core/rack-cube.js) */
interface S88RackCubeApi {
  at(k: number): [number, number, number]; start(g: MicroGraph): void;
  /** the patch at corner k, a graph with no cube in it; an edit of it taken back */
  view(g: MicroGraph, k: number): MicroGraph; put(g: MicroGraph, seen: MicroGraph, k: number): MicroGraph;
  copy(g: MicroGraph, a: number, b: number): void;
  vary(g: MicroGraph, k: number, amount: number, reach: (n: MicroNode, param: string) => { lo: number; hi: number; log?: boolean } | null, rnd?: () => number): MicroGraph;
  flat(g: MicroGraph, k: number): MicroGraph; differs(g: MicroGraph): { knobs: number; cords: number };
  /** what design.cube says, checked */
  read(g: MicroGraph, v: unknown): boolean;
  path(corners: number[], sync: number): SoundPath;
}
declare var S88RackCube: S88RackCubeApi;
/** a rack among the engine's models (os/core/rack-net.js) */
interface S88RackNetApi {
  /** the most cables between a rack and its models, and how loud a rack with models is */
  CABLES: number; MODELS: number;
  has(g: MicroGraph | null | undefined): boolean;
  /** a model's module put on the rack; '' or why not */
  add(g: MicroGraph, a: CommandArgs): string;
  split(g: MicroGraph): { graph: MicroGraph; cables: any[]; error: string };
  /** the two parts of a rack: a note's, and its own, which always runs */
  parts(g: MicroGraph): { voice: any; own: any; error: string };
  /** a design as a patch of operators, or a cube of eight; null where it cannot be one */
  netOf(e: any, o?: { scale?: any; key?: number; effect?: boolean }): any;
  config(e: any, o?: { scale?: any; key?: number; effect?: boolean }): any;
  /** why the engine cannot hold what a design is played as, or '' */
  over(e: any): string;
  filled(net: any, micro: MicroProg[], o?: any): any;
  norm(i: NetUnitInput, v: number): number;
  sides(u: NetUnit, p: NetUnit['port'][number]): string[];
  own(n: MicroNode, k: string): number;
  slotName(mod: string): string;
  /** the unit a MODEL node is */
  unitOf(n: any): any;
}
declare var S88RackNet: S88RackNetApi;
/** a whole instrument as one module of a rack (os/core/rack-whole.js) */
declare var S88Wholes: any;
declare var S88RackLabs: any;
/** a whole track in a rack (os/core/rack-tracks.js) */
declare var S88RackTracks: any;
/** the presets of an instrument with a page of its own (os/core/rack-presets.js) */
declare var S88RackPresets: {
  voiceOf(track: Track): string;
  ready(): Promise<void>;
  of(song: Song, t: number): { of: string; title: string; id: string; name: string; mine: boolean; changed: boolean; kind: string } | null;
  list(of: string): { id: string; name: string; about: string; mine: boolean }[];
  mark(song: Song, t: number, of: string, id?: string, name?: string): Track['preset'];
  stamp(was: Song | null, song: Song): Op[] | null;
  sumOf(song: Song, t: number): string;
  titleOf(of: string): string;
  keyOf(id: string): string;
  entry(id: string): { id: string; title: string; design: string; about?: string; cabinet?: string } | undefined;
  MINE: string;
};
/** a knob of an output of a drum machine: one number of several pads at once (os/core/drum-machines.js) */
interface DrumMachineOut { key: string; module: string; label: string; pads: number[]; path: string; from: number; to: number; def: number }
/** a drum machine: each voice is [its name, its short name, its DRUM model, its knobs besides LEVEL]. A sampler's pads are recordings */
interface DrumMachineSpec { name: string; voices: [string, string, number, string][]; sampler?: boolean; outs?: DrumMachineOut[] }
interface DrumMachineFound extends DrumMachineSpec { id: string }
interface DrumMachineParam {
  key: string; name: string; module: string; label: string; pad: number; dst: string; value: number;
  unit: string; min: number; max: number; def: number; rate: string; slot: number;
}
/** a pad of a kit, with its strip of the desk */
type DrumPad = OperatorPatch & { strip?: PadStrip };
/** as much of a pad as the crate reads (os/core/crate.js) */
interface CrateOp { type: string; sample?: string | number; fine?: number }
interface CratePad { name?: string; ops?: CrateOp[]; strip?: PadStrip }
/** what the sampling drum machine does to a recording, and how much it holds (os/core/crate.js) */
interface S88CrateApi {
  CLOCK: number; HOLDS: number; MOST: number; FAST: number; PADS: number; BANK: number;
  convert(data: ArrayLike<number>, rate: number, o?: { secs?: number; whole?: boolean; slow?: boolean }): Int16Array;
  secs(s: { len?: number; rate?: number } | null | undefined): number;
  sampleOf(op: CrateOp | null | undefined, samples: readonly Sample[]): Sample | null;
  /** each recording once, with its first pad */
  held(kit: readonly CratePad[], samples: readonly Sample[]): [Sample, number][];
  used(kit: readonly CratePad[], samples: readonly Sample[]): number;
  pad(was: CratePad | undefined, what: string | number, name: string): CratePad;
}
declare var S88Crate: S88CrateApi;
interface S88DrumMachinesApi {
  defs: Record<string, DrumMachineSpec>;
  of(track: Partial<Track> | null | undefined): DrumMachineFound | null;
  params(track: Partial<Track> | null | undefined): DrumMachineParam[];
  ops(song: Song, t: number, key: string, value: number): { ops: Op[]; error: string };
  flamOf(track: Partial<Track>): number;
  /** what a pad is called: the recording on it, or its circuit */
  called(m: DrumMachineSpec, track: Partial<Track> | null | undefined, pad: number): string;
  /** what a recording's knob says, null for another's */
  said(label: string, value: number): string | number | null;
}
declare var S88DrumMachines: any;
declare var S88SynthbookLab: any;
/** an effect as a rack's module reads it (os/core/rack-fx.js): its settings, its modes, its own MIX (null: a setting of its own), its price */
interface RackFx {
  name: string; unit: string; kind: string; about: string; modes: string[] | null; mix: number | null; key: boolean; program?: any;
  settings: { id: string; port: string; name: string; def: number; list: string[] | null; by?: number; first: boolean; tell: (v: number) => string }[]; cost(mode: number, p?: number[]): number;
}
/** every effect as a module of a rack */
interface S88RackFxApi {
  front(m: any): any; labSlot(g: any, mod: string, edit?: any): any;
  KINDS: [string, string][]; HEAVY: number; MOST: number; FULL: string; CROWDED: string; isFx(unit: unknown): boolean; once(unit: unknown): boolean;
  of(name: string): RackFx | null; ofNode(n: any): RackFx | null; all(song?: any): RackFx[];
  add(g: MicroGraph, a: any): string; unit(n: any): any; slot(n: any, o?: any): any;
  heavy(g: MicroGraph): number; isHeavy(g: MicroGraph, n: any): boolean;
  crowded(song: any, prog: number, g: MicroGraph | null | undefined, to?: number): string; modeOf(n: any): number; slotsOf(cycles: number): number;
  dials(g: MicroGraph, n: any): Record<string, any> | null; face(n: any): any; defs(song?: any): any[];
}
declare var S88RackFx: S88RackFxApi;
/** the engine's units (os/core/net-units.js, made from the engine) */
interface NetUnitInput { name: string; unit: string; lo: number; hi: number; def: number; audio: boolean; log: boolean; tip: string }
interface NetUnit { name: string; tip: string; life: string; heard: boolean; slots: number; in: NetUnitInput[]; out: { name: string; tip: string }[]; port: { name: string; domain: string; role: string; tip: string }[] }
interface NetLibrarySlot { name?: string; unit: string; level?: number; set?: Record<string, number> }
interface NetLibraryCorner { slots: NetLibrarySlot[]; cables?: (string | number)[][]; joints?: (string | Record<string, number>)[][] }
interface NetLibraryPatch {
  v: number; name: string;
  slots?: NetLibrarySlot[]; cables?: (string | number)[][]; joints?: (string | Record<string, number>)[][];
  cube?: NetLibraryCorner[]; place?: number[]; paths?: (string | number)[][];
}
declare var S88NetUnits: { get(name: string): NetUnit | null; all(): NetUnit[]; library: NetLibraryPatch[] };
interface S88SongSplApi {
  reserved: string[] | null;
  write(song: Song | SongData | RawSong, o?: { about?: string }): string;
  build(data: unknown): Song;
  plain(song: Song | SongData | RawSong): Song;
  value(v: unknown, used?: number): string;
  alone(src: string): boolean;
}
declare var S88SongSpl: S88SongSplApi;
interface GmTableEntry {
  prog: number; name: string; label: string; family: string; cat: string; group: string;
  source: string; preset: string; sound?: string; light?: string; script?: string;
  trim: number; lightTrim?: number; tweak?: { mechanical?: boolean; velLvl?: number; opVel?: number; fine?: number };
  reason: string; needsHearing: boolean; refit: boolean; hearingKind?: string; playabilityFix?: boolean;
}
interface GmPatchShape extends Omit<Partial<PatchSettings>, 'lfo' | 'mod'> {
  tinkleBell?: number;
  instrument?: { family?: string; id?: string; controls?: Record<string, number> };
  ops?: Partial<Operator>[];
  algo?: number;
  lfo?: (Partial<Lfo> | null | undefined)[];
  mod?: (Partial<Route> | null | undefined)[];
}
interface GmPresetRec { name?: string | undefined; patch?: GmPatchShape | null | undefined }
interface S88GmTableApi {
  FAMILIES: string[];
  entries: GmTableEntry[];
  DRUMS: GmTableEntry;
  entry(p: number): GmTableEntry;
  nameOf(p: number): string;
  soundOf(p: number, light?: boolean): string;
  patch(p: number, opts?: { patches?: GmPresetRec[] | undefined; kits?: GmPresetRec[] | undefined; name?: string | undefined; light?: boolean | undefined }): Patch | GmPatchShape | null;
  programOf(patch: GmPatchShape | null | undefined): number;
}
declare var S88GmTable: S88GmTableApi;

interface Note {
  layer?: number;
  band?: number;
  vc?: number;
  sp?: number;
  tup?: number[];
}
interface SongScoreMeta {
  repeats?: { fromBar: number; toBar: number; times?: number; endings?: { fromBar: number; toBar: number; passes: number[] }[] }[];
  jumps?: { kind: 'segno' | 'coda' | 'dacapo' | 'dalsegno' | 'tocoda' | 'fine'; bar: number; targetBar?: number; afterRepeat?: number }[];
  clefs?: Record<string, { staff?: number; sign: string; line: number; octaveChange?: number }[]>;
  transpose?: Record<string, { diatonic: number; chromatic: number; octaveChange?: number }>;
  bars?: any[];
  rests?: any[];
  marks?: any[];
  playMap?: { playOrder: number[]; writtenBars: number; barToPlayed: number[][]; playedToBar: number[] } | null;
}
interface Song {
  score?: SongScoreMeta | null;
}

interface ScoreEvent {
  id?: string; t: number; d: number; n: number; rest?: boolean; v: number; rv?: number;
  voice?: number; staff?: number; barIndex?: number; step?: number; noteIdx?: number; patternIdx?: number; trackIdx?: number;
  spell?: { step: 'C'|'D'|'E'|'F'|'G'|'A'|'B'; alter: number; octave: number; accidental?: string; cautionary?: boolean; courtesy?: boolean };
  type?: string; dots?: number;
  tuplet?: { actual: number; normal: number; bracket?: string; number?: number };
  tie?: { start?: boolean; stop?: boolean };
  slur?: { number: number; type: string; placement?: string }[];
  grace?: { slash?: boolean };
  articulations?: string[]; ornaments?: string[];
  technical?: { fingering?: number; bow?: string; harmonic?: boolean };
  dynamics?: string[]; wedge?: { type: string; number?: number }; words?: string[];
  harmony?: { root: string; kind: string; bass?: string };
  [k: string]: any;
}
interface ScorePart {
  id: string; t?: number; trackIdx?: number; into?: string; name: string; abbr?: string;
  program: number; channel?: number; drums: boolean; staves?: number;
  clefs?: { staff: number; sign: string; line: number; octaveChange?: number }[];
  transpose?: { diatonic: number; chromatic: number; octaveChange?: number };
  events?: ScoreEvent[]; notes: ScoreEvent[];
  [k: string]: any;
}
interface ScoreDoc {
  version?: string; name: string; meta?: Record<string, string | undefined>;
  bars?: any[]; playOrder?: number[]; groups?: any[]; repeats?: any[]; jumps?: any[];
  tempos: { t: number; bpm: number }[]; meters: { t: number; num: number; den: number }[];
  keys: { t: number; fifths: number; minor: boolean; mode?: string; scale?: string; key?: number }[];
  marks: any[]; rests?: any[]; parts: ScorePart[]; end?: number; left?: string[];
  [k: string]: any;
}

interface ZipLimits {
  maxBytes?: number;
  maxTotalBytes?: number;
  maxEntries?: number;
  skipZeroCrc?: boolean;
}
interface S88ZipApi {
  parseDirectory(bytes:Uint8Array, opts?:ZipLimits):{name:string;rawSize:number}[];
  open(b: Uint8Array | ArrayBuffer, o?: ZipLimits): {
    names: string[];
    get(name: string, limit?: number): Promise<Uint8Array | undefined>;
    files: Map<string, Uint8Array>;
  };
  crc32(b: Uint8Array): number;
  isZip(b: Uint8Array | ArrayBuffer): boolean;
  read(b: Uint8Array | ArrayBuffer, o?: ZipLimits): Map<string, Uint8Array>;
  readAsync(b: Uint8Array | ArrayBuffer, o?: ZipLimits): Promise<Map<string, Uint8Array>>;
  write(entries: { name: string; data: Uint8Array | string; store?: boolean }[]): Uint8Array;
  writeAsync(entries: { name: string; data: Uint8Array | string; store?: boolean }[]): Promise<Uint8Array>;
}
declare var S88Zip: S88ZipApi;

interface S88ScoreApi {
  balanceEnsemble(song: Song, opts?: { ringOut?: boolean }): Song;
  staffProgram(name: string): number | undefined;
  scoreSounds(song: Song, patches: PresetRec[], title?: string): Song;
  GM: { name?: string; [k: string]: unknown }[];
  guess(name: string): number;
  linkHands(parts: ScorePart[], midi?: boolean): void;
  programOf(tr: Track): number;
  soundOf(p: number, light?: boolean): string;
  drumName(k: number): string;
  drumKeys(tr: Track): number[];
  kitFor(keys: number[], pad: (k: number) => Patch, set?: number): { kit: Patch[]; at: Map<number, number>; joined: number[][] };
  keyOf(fifths: number, minor: boolean, mode?: string): { key: number; scale: string };
  fifthsOf(key: number, scale: string): number;
  minorish(scale: string): boolean;
  findKey(parts: ScorePart[]): { key: number; scale: string };
  resolveRepeats(writtenBars: number, repeats?: SongScoreMeta['repeats'], jumps?: SongScoreMeta['jumps']): { playOrder: number[]; writtenBars: number; barToPlayed: number[][]; playedToBar: number[] };
  syncRepeats(song: Song, o?: { writtenBars?: number; repeats?: SongScoreMeta['repeats']; jumps?: SongScoreMeta['jumps']; sources?: number[]; nextScore?: SongScoreMeta }): { ok: boolean; why?: string; ops?: Op[]; playMap?: SongScoreMeta['playMap'] };
  toSong(score: ScoreDoc, o: { patches: BandPatchPreset[]; kits: BandKitPreset[]; into?: Song | null }): { song: Song; report: Record<string, unknown> };
  fromSong(song: Song, o?: { from?: number; to?: number; grown?: Record<string, unknown>; preserveRepeats?: boolean }): ScoreDoc;
  [k: string]: any;
}
declare var S88Score: S88ScoreApi;
declare var S88MidiFile: any;
declare var S88ScoreFollow: any;
interface S88MusicXmlApi {
  DIV: number;
  is(b: Uint8Array): boolean;
  open(b: Uint8Array, name?: string, opt?: { maxBytes?: number; structured?: boolean }): Promise<ScoreDoc>;
  read(text: string, name?: string, opt?: { structured?: boolean }): ScoreDoc;
  write(score: ScoreDoc, opt?: Record<string, unknown>): { text: string; left: string[] };
  writeMxlSync(score: ScoreDoc, opt?: Record<string, unknown>): Uint8Array;
  writeMxl(score: ScoreDoc, opt?: Record<string, unknown>): Promise<Uint8Array>;
  spell(n: number, fifths: number, minor: boolean): { step: 'C'|'D'|'E'|'F'|'G'|'A'|'B'; alter: number; octave: number };
  toGrid(notes: ScoreEvent[], barStarts: number[], endTicks: number, told?: Record<string, unknown>): unknown;
  /** a staff's notes in lines, each of chords one after another, the highest first */
  voices<N extends { a: number; b: number; n: number; vc?: number }>(notes: N[], told: { held: number }, starts?: number[], height?: (x: N) => number): { a: number; b: number; notes: N[] }[][];
  /** which line goes by the voice's own number */ mainLine(lines: { a: number; b: number }[][]): number;
  lengths(grid: unknown, a: number, z: number, sounding: boolean, opts: Record<string, unknown>): unknown[];
  [k: string]: any;
}
declare var S88MusicXml: S88MusicXmlApi;
type ScoreFontId = 'bravura' | 'petaluma' | 'leland' | 'sebastian' | 'leipzig';
interface ScoreFont { id: ScoreFontId; name: string; style: string }
interface ScoreRenderOptions {
  font?: ScoreFontId;
  width?: number; wrapWidth?: number; scale?: number; css?: boolean;
  fg?: string; muted?: string; accent?: string; lyrics?: boolean; dynamics?: boolean;
  barNumbers?: boolean; includeSig?: boolean; sel?: string[] | Set<string>; playBeat?: number;
  barOffset?: number; showMeter?: boolean; embeddedBarNumbers?: boolean; showInitialSigInBody?: boolean;
  chords?: boolean; fingers?: boolean; chordNames?: {s:number; name:string}[];
  systemWidth?: number; markUnit?: string; last?: boolean; showChords?: boolean;
  fromBar?: number; toBar?: number; start?: number; steps?: number; barSteps?: number; barCount?: number;
  space?: number; gap?: number; systemGap?: number; topPad?: number; botPad?: number;
}
interface EngravedScore {
  svg: string; sig: string; sigWidth: number; width: number; height: number; staves: number[];
  staffBoxes: { staffIdx: number; topY: number; botY: number; space: number; inkTop: number; inkBottom: number }[];
  bars: { barIndex: number; x0: number; x1: number; beat0: number; lenBeats: number }[];
  marks: [number, number][];
  ties: { n: number; side: 'in'|'out'; at: number; staff: number }[];
  hits: { kind: 'note'|'rest'; x: number; y: number; w: number; h: number; cx: number; cy: number;
    barIndex: number; staffIdx: number; voice: number; beat: number; dur: number; pitch?: number }[];
  geom: {
    scale: number; space: number; topPad: number; sigWidth: number; width: number; height: number;
    pitchToY(staff: number, midi: number, spelling?: ScoreEvent['spell'], bar?: number): number;
    yToPitch(staff: number, y: number, bar?: number): { midi: number; step: string; octave: number; alter: number; diatonic: number };
    beatToX(beat: number): number; xToBeat(x: number): number; stepToX(step: number): number; xToStep(x: number): number;
    barAtX(x: number): EngravedScore['bars'][number] | null;
    staffAtY(y: number): EngravedScore['staffBoxes'][number] | undefined;
  };
}
interface S88ScoreEngraveApi {
  readonly FONTS: readonly ScoreFont[];
  getFont(): ScoreFontId;
  hasFont(id: string): boolean;
  registerFont(id: string, pack: unknown): boolean;
  setFont(id: ScoreFontId): ScoreFontId;
  prepareFont(id: ScoreFontId, baseUrl?: string): Promise<void>;
  loadFont(id: ScoreFontId, baseUrl?: string): Promise<boolean>;
  ghostMark(kind: 'note' | 'rest', dur: string, x: number, y: number, sp: number, col?: string, font?: ScoreFontId): string;
  measureWindow(staves: unknown[], bars: ScoreRenderOptions): {
    height: number; gapAfter: number; tops: number[]; beamed: boolean;
  } | null;
  engrave(input: ScoreDoc | unknown[], opts?: ScoreRenderOptions): EngravedScore | null;
  engraveWindow(staves: unknown[], bars: ScoreRenderOptions): EngravedScore | null;
  renderPattern(song: Song, t: number, p: number, opts?: ScoreRenderOptions): EngravedScore | null;
  svgFile(scoreDoc: ScoreDoc, opts?: ScoreRenderOptions): string;
  spellPitch(midi: number, fifths: number, minor: boolean, spOverride?: any, octShift?: number): any;
  clefRange(cl: any): { topD: number; midD: number; botD: number };
  keySigPositions(fifths: number, cl: any): any[];
  normClef(c: any): { sign: string; line: number; octaveChange: number };
}
declare var S88ScoreEngrave: S88ScoreEngraveApi;
interface S88ScoreWindowApi {
  engrave(staves: any[], bars: any): any;
  weigh(staves: any[], bars: any): number;
  fingers(notes: any[], left?: boolean): number[];
  plain(notes: any[], all: number[], barSteps: number, left?: boolean): number[];
  halves(notes: any[]): boolean[] | null;
  loud(notes: any[], barSteps: number): string[];
  full(notes: any[], beat: number): any[];
  LETTERS: string;
  readonly made: number;
}
declare var S88ScoreWindow: S88ScoreWindowApi;
interface S88PhraseVaryApi {
  KINDS: { id: string; label: string; group: string; tip: string }[];
  list(): { id: string; label: string; group: string; tip: string }[];
  apply(notes: Note[], opts?: Record<string, unknown>): { notes: Note[]; span: number; kind: string; label: string };
  vary(notes: Note[], opts?: Record<string, unknown>): Note[];
  collisionSafe(notes: Note[]): Note[];
  packTime(t: number, base?: number): number;
}
declare var S88PhraseVary: S88PhraseVaryApi;
interface S88NotationApi {
  getSelection(): { track: number; tracks: number[]; fromBar: number; toBar: number; fromStep: number; toStep: number; notes: Note[] };
  setSelection(s: Record<string, unknown>): unknown;
  clearSelection(): void;
  varyCatalog(): { id: string; label: string; group: string; tip: string }[];
  writtenBarCount(s: SongData): number;
}
declare var S88Notation: S88NotationApi;
declare var S88NoteFiles: { is(file: File): boolean; open(g: any, file: File): Promise<void> };
/** MANGLER DESIGN's note microcode in the core (ui/os/core/micro-note.js, docs 49) */
interface S88NoteApi {
  OPS: [string, string][]; INS: string[]; KINDS: string[]; REGS: number; MAX: number; COPIES: number; NODES: Record<string, MicroNodeType>;
  verify(p: Partial<MicroProg>): { ok: boolean; error: string };
  run(p: Partial<MicroProg>, inp: number[], salt: number, key: number, scale: number[], chord: { root: number; tones: number[] }, octave?: S88OctaveOf | null): number[];
  /** every note one note becomes: [note, velocity, shift, length, copy] a copy (EMIT) */
  notes(p: Partial<MicroProg>, inp: number[], salt: number, key: number, scale: number[], chord: { root: number; tones: number[] }, octave?: S88OctaveOf | null): number[][];
  fade(a: number, b: number): number;
  listing(p: Partial<MicroProg>): string[];
  hash32(a: number, b?: number, c?: number, d?: number): number;
  compile(g: MicroGraph, name?: string): { ok: boolean; error: string; prog: { name: string; kind: string; nm: number[][] } | null };
  OWN: Record<string, { graph: MicroGraph; about: string; defaults: number[] }>;
  /** the machine's own written in SPL (55): CHORD, HARMONY, ROLL, ECHO, SPLIT */
  PORTS: Record<string, { graph: MicroGraph; about: string; defaults: number[]; spl?: string }>;
}
declare var S88Note: S88NoteApi;
/** SPL, the Stellate Programming Language (53): a host gives it the commands and the song */
interface SplHost { inspect?: SplCommandCheck; /** a script's arguments as the commands take them, or what is wrong with them */ args?(id: string, args: any): { args: any, error?: string }; suggest?(id: string): string; /** the command some words are for */ meant?(words: string[]): string; /** how to write what a command is given, where its name was left out */ unnamed?(id: string, said: string): string; song(): any; has(id: string): boolean; check(id: string, args: any): string[]; /** o: history false, for what nobody will undo */ exec(id: string, args: any, o?: { history?: boolean }): any; whyNot(id: string, args: any): string; lib?: ((name: string) => string | null | Promise<string | null>) | undefined; /** the names of the libraries there are, for one spelt nearly right */ libs?(): string[] | Promise<string[]>; here?(): Record<string, any>; /** what the script is called, in an error's list of calls */ file?: string; /** the work a run may do, in steps (MAX_STEPS, or MAX_STEPS_LIVE in a session) */ steps?: number; /** functions the host adds, any name the script makes itself going first */ natives?: Record<string, SplNative>; /** a function's first call in a run, by name (lib::name) */ touch?(name: string): void; /** an EXPECT was judged */ expected?(): void; /** undo, for EXPECT ... CHANGES */ past?: { mark(): number; back(to: number): void; forward(n: number): void } }
interface SplResult { studio?:boolean; ok: boolean; error?: string; line?: number; out: string[]; cmds: number; steps: number; /** the calls an error came through, the innermost first */ stack?: string; frames?: { fn: string, file: string, line: number }[]; /** what an EXPECT wanted and got */ expect?: { want: string, got: string, note?: string }; /** a function of the run called, as call() does */ call?(f: any, args: any[]): any }
interface SplTransition { mode:string; steps:{op:string; parts:number}[] }
interface SplMetadata { title?: string; icon?: string; about?: string; author?: string; pad?: string; gallery?: string; section?: string; factory?: string; insert?: string; revision?: string }
type SplEditorMode = 'script' | 'design' | 'genre';
type SplCommandCheck = (id: string, keys: string[]) => string | undefined;
interface SplScope { bindings:Map<string,{fn:string;literals:unknown[]}>; parameters: Record<string,string[]>; block: string; names: string[]; funcs: string[]; words: string[]; knobs: string[]; imports: string[]; local: boolean }
type StudyGoal = {kind:'pitch';count:number} | {kind:'time'} | {kind:'pad';pad:number};
interface StudyAction { source:string;cmd:string;args:CommandArgs }
/** what the interpreter hands to spl-expect.js */
interface SplJudgeTools {
  work(line: number, cost: number): void;
  checkDepth(depth: number): void;
  said(x: unknown): string;
  eq(a: unknown, b: unknown): boolean;
  order(op: string, a: number | string, b: number | string): boolean;
  lower(s: string): string;
  names(x: unknown): string[];
  number(x: unknown): number;
  has(xs: unknown, x: unknown): boolean;
  join(xs: unknown[], sep: string): string;
}
interface S88SplApi {
  /** a library's text, once a script that names it has been run */ source(name:string):string|null;
  callValue(R: any, line: number, f: any, args: any[]): any;
  literalText(v:unknown,ind?:number):string;
  lossScript(d:{title:string;about:string;panel:Record<string, unknown>[]}):string;
  transitionScript(d:{name:string;about?:string;steps:{op:string;parts:number}[]}):string;
  controlScale(s: unknown): FaceControl['scale'] | null;
  controlNumber(c:FaceControl,t:number):number;
  knobUnits(unit:string):string[];
  knobValue(c:FaceControl,text:string):{value:number;error?:undefined}|{error:string;value?:undefined};
  studyGoal(source:string):StudyGoal|null;
  studyAction(source:string):StudyAction|null;
  scope(above: string): SplScope;
  nextIndent(line: string): string;
  nearby(name: string, pool: string[]): string;
  commandCheck(argsOf: (id: string) => string[] | null, all: () => string[]): SplCommandCheck;
  /** a pitch as it is written, or a pad where pads are given */ pitchOf(w: any, pads: any[] | null, where: string): number;
  /** the notes a command is given, rows made maps */ notesOf(notes: any[], pads: any[] | null): any[];
  metadata(src: string, fail?: (reason:string)=>void): SplMetadata;
  transitionIssue(p:ReturnType<S88SplApi['parse']>,ops:string[],pads?:{name:string;op?:string}[]):{line:number;error:string}|null;
  transition(p: ReturnType<S88SplApi['parse']>): SplTransition | null;
  MAX_STEPS: number; MAX_STEPS_LIVE: number; MAX_CMDS: number; MAX_LOOP: number; MAX_LEN: number; MAX_DEPTH: number; FUNCS: string[]; KEYWORDS: string[];
  parse(src: string, inspect?: SplCommandCheck, known?: Record<string, any>): { /** its tests, read no further than their first line */ tests?: SplTest[]; continuation?:number; ok: boolean; prog?: any[]; defs?: Record<string, any>; /** its DSP modules, as written */ dsps?: Record<string, any>; uses?: string[]; /** each USE, with the name it goes by here */ imports?: { path: string, alias: string | null, line: number }[]; hasExport?: boolean; error?: string; line?: number };
  /** the IR (53.1): the parse, each node checked and typed (ty, cs, cmd, lets) */
  ir(src: string): { ok: boolean; prog?: any[]; defs?: Record<string, any>; uses?: string[]; error?: string; line?: number };
  /** an expression of the IR in the numeric subset, the part a microcode back end can take */
  numeric(e: any): boolean;
  show(x: unknown): string;
  /** a kind for each character, for the editor's colours: 0 the rest, 1 keyword, 2 number, 3 string, 4 comment, 5 command, 6 function, 7 block word */
  paint(src: string): Uint8Array;
  run(src: string | SplProgram, host: SplHost, sess?: SplSession): Promise<SplResult>;
  /** a value of its own, with missing or overly deep values replaced by null */ copy(x: unknown): unknown;
  /** who judges an EXPECT */ judge(j: SplJudge): SplJudgeTools;
  given(test: SplTest, known?: Record<string, any>): SplGiven | null;
  /** THE CONSOLE's: lines run one at a time, each keeping what the ones before it made */
  session(host: SplHost): { test(words: string): Promise<{ count: number, bad: number, out: string[] }>; run(src: string): Promise<SplResult>; names(): string[]; funcs(): string[]; sess(): SplSession };
  /** a block in a notation of its own (MANGLE NAME ... END): its reader, the lines into calls of a library's functions */
  block(word: string, reader: { nests?: boolean, vocabulary?(makes: boolean): Pick<SplScope, "names" | "funcs" | "words">, read(head: any[], lines: { line: number, text: string }[], line: number, text: string, imports?: { path: string, alias: string | null, line: number }[]): { lib: string, calls: any[][] } }): void;
  /** the names of SPL's functions of numbers */
  NUMS: string[];
}
/** what a console keeps from line to line: names, functions, libraries loaded, the random source */
interface SplSession { origins?: WeakMap<object,number>; vars: Map<string, any>; defs: Record<string, any>; loaded: Set<string>; rng: number; /** a test's: its own lines, not a console's, so a name made twice is a mistake */ strict?: boolean; /** the tests typed in it, by name */ tests?: Map<string, string> }
declare var S88Spl: S88SplApi;
/** a test as read: its name, its first line's words after that, where its own lines start (from) and what they are */
interface SplTest { name: string; line: number; head: any[]; from: number; text: string }
interface SplGiven { targets: (string | string[])[]; prog: any[] }
/** a script already read */
interface SplProgram { ok: boolean; src: string; prog?: any[]; defs?: Record<string, any>; uses?: string[]; imports?: any[]; error?: string; line?: number }
interface SplNative { params: any[]; run: (...a: any[]) => any; waits: boolean }
interface SplJudge { before(R: any, m: any): any; after(R: any, line: number, m: any, values: any[], error: any, was: any): void }
interface SplTestFile { src: string; parsed: ReturnType<S88SplApi['parse']>; tests: SplTest[]; error: { line: number, error: string } | null }
/** where a test runs: a host for its commands, functions of its own, and a fresh start for each case */
interface SplTestEnv { host: SplHost; natives: Record<string, SplNative>; now(): number; begin(): void; end?(): void; touch?(name: string): void }
/** from, to: the rows of a table to run; budget: the ms after which the rest are handed back (SplTestResult.next); every, turn: of a long table, only the rows whose number leaves turn when divided by every */
interface SplTestOptions { file?: string; seed?: number; tries?: number; from?: number; to?: number; budget?: number; every?: number; turn?: number; sess?: SplSession; onCase?(inputs: Record<string, any>): void }
interface SplTestFailure {
  line?: number; error?: string; source?: string; out?: string[]; stack?: string;
  expect?: { want: string, got: string, note?: string };
  inputs?: Record<string, any>; first?: Record<string, any>; seed?: number; at?: number;
}
interface SplTestResult { name: string; line: number; ok: boolean; cases: number; of: number; expects: number; ms: number; failures: SplTestFailure[]; next?: number }
interface S88SplTestApi {
  TRIES: number; STEPS: number; MAKERS: Record<string, SplNative>;
  read(src: string): SplTestFile;
  run(file: SplTestFile, test: SplTest, env: SplTestEnv, opts?: SplTestOptions): Promise<SplTestResult>;
  say(r: SplTestResult, file?: string): string[];
  caseName(name: string, inputs: Record<string, any>): string;
  typed(src: string, host: SplHost, sess: SplSession, r: SplResult): Promise<SplResult>;
  again(words: string, host: SplHost, sess: SplSession): Promise<{ count: number, bad: number, out: string[] }>;
  use(f: (host: SplHost) => Promise<SplTestEnv>): void;
  bare(host: SplHost): SplTestEnv;
  native(names: string, f: (line: number, ...a: any[]) => any, waits?: boolean): SplNative;
  stop(line: number, why: string): never;
  measure(L: Float32Array, R: Float32Array, rate: number): Record<string, any>;
  seedOf(words: string): number;
}
/** tests written in SPL (ui/os/core/spl-test.js) */
declare var S88SplTest: S88SplTestApi;
/** SPL laid out: one way to indent and space it (ui/os/core/spl-fmt.js) */
declare var S88SplFmt: { format(src: string): string };
/** what is wrong or left over in a script, said without running it (ui/os/core/spl-lint.js) */
interface SplLintFinding { line: number; rule: string; bad: boolean; text: string }
interface SplLintParam { name: string; rest?: boolean; spread?: boolean; default?: SplLintExpr }
interface SplLintDef { params?: SplLintParam[] | null; ps?: string[] | null; body?: SplLintStmt[]; line?: number; exported?: boolean; from?: string }
interface SplLintExpr {
  k: string; line?: number; v?: unknown; n?: string; f?: unknown; args?: SplLintExpr[]; kw?: [string, SplLintExpr][];
  ps?: string[]; params?: SplLintParam[]; body?: SplLintExpr; iter?: SplLintExpr; as?: string; e?: SplLintExpr; cond?: SplLintExpr;
  a?: SplLintExpr; path?: unknown[]; items?: SplLintExpr[]; kv?: [string, SplLintExpr][];
}
interface SplLintStmt {
  k: string; line: number; n?: string; e?: SplLintExpr; names?: string[]; rest?: string; fields?: { name: string }[];
  a?: SplLintExpr; path?: SplLintExpr; yes?: SplLintStmt[]; no?: SplLintStmt[]; v?: string; as?: string; body?: SplLintStmt[];
  f?: string; params?: SplLintParam[]; ps?: string[]; id?: string; args?: Record<string, SplLintExpr>;
  xs?: SplLintExpr[]; act?: SplLintStmt; how?: string;
}
interface SplLintImport { path: string; alias: string | null; line: number }
interface SplLintTest { name: string; line: number; head: { t: string; v: string }[]; from: number; text: string }
interface SplLintParseResult {
  ok: boolean; line: number; error: string;
  imports?: SplLintImport[]; defs?: Record<string, SplLintDef>; hasExport?: boolean;
  prog?: SplLintStmt[]; tests?: SplLintTest[];
}
interface SplLintCommandArg { name: string; word?: string; type?: string; of?: string; choices?: unknown[] }
interface SplLintCommandSpec { args?: SplLintCommandArg[]; kind?: string; asks?: unknown }
interface SplLintHost {
  parse(src: string): SplLintParseResult;
  command?(id: string): SplLintCommandSpec | null | undefined;
  commands?(): string[];
  lib?(name: string): string | null;
  gives?(name: string): Map<string, SplLintDef> | null;
  natives?: string[];
  builtins?: string[];
  near?(word: string, from: string[]): string | undefined;
}
declare var S88SplLint: { lint(src: string, host: SplLintHost): SplLintFinding[] };
/** an effect's program compiled to WebAssembly (ui/os/core/micro-wasm.js) */
interface MicroWasmInstance {
  run(inL: ArrayLike<number> | null | undefined, inR: ArrayLike<number> | null | undefined, outL: Float32Array | number[] | null | undefined, outR: Float32Array | number[] | null | undefined, n: number, knobs?: ArrayLike<number> | null, bpm?: number, pos16?: number, inc16?: number): void;
  reset(): void;
  wasmBytes: Uint8Array;
  simdUsed: boolean;
}
declare var S88MicroWasm: {
  canCompile(prog: Partial<MicroProg>): boolean;
  emit(prog: Partial<MicroProg>, o?: { srate?: number, simd?: boolean }): Uint8Array;
  compile(prog: Partial<MicroProg>, sr?: number, o?: { simd?: boolean, hz?: number }): MicroWasmInstance;
  SUPPORTED_OPS: string[];
};
/** an MP4's tables (ui/os/video/mp4.js) */
declare var S88Mp4: any;
/** films' pictures by their time (ui/os/video/footage.js) */
declare var S88Footage: any;
/** a genre as SPL (ui/genre-spl.js): a map says a genre in words, a whole map everything its parent gives it too */
type GenreMap = Record<string, any>;
interface S88GenreSplApi {
  read(g: BandGenre): GenreMap; make(m: GenreMap, c?: Record<string, any>): { genre?: BandGenre, errors?: { path: string, say: string }[] };
  resolve(m: GenreMap, of: (name: string) => GenreMap | null): GenreMap; differ(a: GenreMap, b: GenreMap): GenreMap;
  blend(a: GenreMap, b: GenreMap, amount: number): GenreMap; likeness(a: GenreMap, b: GenreMap): number;
  write(m: GenreMap, head?: string): string; put(src: string, path: string, v?: any): string; [key: string]: any;
}
declare var S88GenreSpl: S88GenreSplApi;
/** the preset library's index (ui/library.js, docs/PRESET-LIBRARY.md) */
declare var S88Alike: { [k: string]: any };
/** drawers.js: the genres, sounds, kits and operators, their names at once and the rest of one when it is asked for */
interface DrawerMap {
  genres: BandGenre;
  studies: BandStudy;
  patches: BandPatchPreset;
  kits: BandKitPreset;
}
interface Drawers {
  NAMES: string[];
  list<K extends keyof DrawerMap>(name: K): DrawerMap[K][];
  list(name: string): unknown[];
  about(name: 'genres'): { scales: string[]; [k: string]: unknown };
  about(name: string): Record<string, unknown>;
  whole<T>(entry: T): T;
  also<T, U>(entry: T, more: U): T & U;
  is(entry: unknown): boolean;
  labels(name: 'genres'): Promise<GenreRow[]>;
  labels<K extends keyof DrawerMap>(name: K): Promise<DrawerMap[K][]>;
  labels(name: string): Promise<unknown[]>;
  ready<K extends keyof DrawerMap>(name: K): Promise<DrawerMap[K][]>;
  ready(name: string): Promise<unknown[]>;
  inflate(src: Uint8Array, size: number): Uint8Array;
  open(): { packets: number; entries: number; bytes: Record<string, number> };
}
declare var S88Drawers: Drawers;
declare var S88Library: { named<T extends { name: string }>(list: T[], name: string | undefined): T | undefined; [k: string]: any };
/** a mangle written in SPL (ui/os/core/spl-mangle.js, docs 55): a block of formulas read into MANGLER DESIGN's graph, and a graph written back as its block */
interface S88MangleApi { READS: Record<string, string>; ENDS: string[]; FNS: Record<string, [string, number, number]>; read(name: string, makes: boolean, lines: { line: number, text: string }[], at: number): { name: string, about: string, makes: boolean, graph: MicroGraph }; calls(r: { name: string, about: string, makes: boolean, graph: MicroGraph }, spl?: string): any[][]; text(graph: MicroGraph, name: string, about?: string, defaults?: number[]): string[] }
declare var S88Mangle: S88MangleApi;
/** a small game written in SPL (ui/os/core/spl-game.js): its actors, tiles, rules and levels, and who meets what at a pace */
declare var S88Game: { read: Function, from: (src: string) => any, row: Function, text: Function, world: Function, meet: Function, WORDS: string[], DOES: string[] };
interface FaceControl {
  marks?: Record<number,string>;
  start?: number;
  group?: string; order?: number;
  label: string; tip: string; unit: string; scale: 'linear' | 'exp' | 'steps' | 'choice' | 'powers' | 'switch'; low: number; high: number;
}
/** an effect's picture (docs/PICTURES.md): the five kinds, and what a handle does on one */
type PictureKind = 'taps' | 'response' | 'transfer' | 'cycle' | 'field' | 'dip' | 'loudness' | 'curve' | 'harmonics' | 'filter' | 'contour' | 'notes' | 'sawmill' | 'camshaft';
type PictureRole = 'across' | 'up' | 'shade' | 'width';
/** a handle line: the knob (its name and its place in the knob list) and its role */
interface PictureHandle { knob: string; k: number; role: PictureRole }
/** what S88Effect.probe measured: the kind's own fields; ok false when the program would not load, short when its cost cut the run */
type PictureData = { kind: PictureKind; sr: number; bpm: number; ok: boolean } & PictureMeasure;
interface PictureOptions { bpm?: number; sr?: number; beats?: number; period?: number; draft?: boolean; peek?: boolean; mix?: number }
type PictureMeasure =
  | { beats: number, taps: { t: number, level: number, tone: number }[], env: number[], short: boolean }
  | { hz: number[], db: number[], short: boolean }
  | { x: number[], y: number[], scale?: 'db', short: boolean }
  | { base: number, came: number, db: number[], short: boolean }
  | { beats: number, gain: number[], left: number[], right: number[], flat: boolean, short: boolean }
  | { left: number, right: number, pan: number, width: number, short: boolean };
/** an effect's settings and all a face says of them, from its SPL (S88Effect.sheet): the one list */
interface EffectParam extends FaceControl { movable: boolean; id: string; k: number; def: number; out: boolean; group: string }
interface EffectSheet {
  name: string; about: string; family: string; main: number; out: number[]; groups: { label: string; knobs: number[] }[]; params: EffectParam[];
  picture: { kind: PictureKind; handles: PictureHandle[] } | null; beside: { kind: PictureKind; handles: PictureHandle[] } | null;
  live: string[]; listen: number | null; input: { label: string; optional: boolean } | null; presets: { name: string; values: Record<number, number>; rows?: string[] }[]; /** its lanes of steps, by name, and their text as it starts */ rows: { id: string; label: string; text: string }[];
  /** the engine's own name for it, where its sound is there and not in the file */ native: string;
}
interface EffectFace { /** the engine's own name for it, where its sound is there */ native?: string; family?: string; main?: number; listen?: number; live?: string[]; input?: { label: string; optional: boolean }; groups?: { label: string; knobs: number[] }[]; presets?: { name: string; values: Record<number, number>; rows?: string[] }[]; rows?: { id: string; label: string; text: string }[]; beside?: { kind: PictureKind; handles: PictureHandle[] }; /** its SETTING cube (`cube`): three knobs, each with its read rule */ cube?: { k: number, rule: string }[]; picture?: { kind: PictureKind; handles: PictureHandle[] }; beats?:number; startBeat?:number; stereo?:boolean; bands?:boolean; wave?:boolean; spectrumHz?:number; partialKnob?:number; scopeMs?:number; signal?:'hit'|'buzz'; title: string; meter: boolean; controls: FaceControl[] }
/** an effect's signal path (ui/os/core/spl-path.js) */
interface PathBox { id: number; line: number; name: string; op: string; kind: string; knobs: string[]; keeps: boolean; group: number }
interface PathWire { from: number; to: number; back: boolean }
interface PathGroup { id: number; line: number; kind: 'repeat' | 'fast' | 'stereo'; label: string; outer: number }
interface PathGraph { boxes: PathBox[]; wires: PathWire[]; groups: PathGroup[] }
/** where the layout puts one, in pixels */
interface PathSpot { x: number; y: number; w: number; h: number }
interface PathLayout { h: number; wires: { from: number; to: number; back: boolean; points: [number, number][] }[]; boxes: (PathBox & PathSpot)[]; groups: (PathGroup & PathSpot)[] }
interface S88PathApi { graph(read: S88EffectRead): PathGraph; layout(g: PathGraph, width: number, most?: number): PathLayout }
interface S88EffectRead { tree: { body: any[]; defs: Record<string, any>; at: number[]; fast: Record<number, number> }; owns: boolean; parts: any[]; registers:{used:number,capacity:number}; sourceLines:number[]; knobLines:number[]; knobUses:number[][]; face: EffectFace; name: string; about: string; prog: MicroProg; knobs: string[]; lines: [string, number][]; drawings: [string, number][]; states: [string, number][]; main: string[]; defs: string[] }
interface S88EffectApi { /** the effect compiler's clean-up of its code: constants, copies, what a sample need not work out again, what nothing reads */ ssaOptimize(pre: (string|number)[][], preLines: number[], body: (string|number)[][], bodyLines: number[], post: (string|number)[][], olds: Set<number>, moved: {r:number,value:unknown}[]): { before: number, after: number, folded: number, propagated: number, lifted: number, eliminated: number }; /** what finds a library an effect USEs */ setLibResolver(fn: ((name: string) => string | null) | null): void; signatures:Record<string,string[]>; panelControl(a:CommandArgs,count:number,program?:{kind?:string,px?:number[][]}|null):FaceControl|null; validControl(c: FaceControl): boolean; FNS: Record<string, [number, number]>; READS: Record<string, number>; read(name: string, lines: { line: number, text: string }[], at: number, text?: string, opts?: { lib?: (name: string) => string | null, imports?: { path: string, alias: string | null, line: number }[] }): S88EffectRead; sheet(prog: { spl?: string } | null | undefined): EffectSheet | null; DRAWN: PictureKind[]; FAMILIES: string[]; LIVE: string[]; from(src: string, alone?:boolean, opts?: { lib?: (name: string) => string | null }): S88EffectRead;
  reference(r: S88EffectRead, inL: ArrayLike<number>, inR: ArrayLike<number>, o?: { knobs?: number[], sr?: number, bpm?: number, pos?: number, note?: number, gate?: number, vel?: number, side?: ArrayLike<number> }): string;
  /** the effect's own program run offline on its picture's test signal (docs/PICTURES.md); cached by the knobs */
  probe(r: S88EffectRead | MicroProg, knobs: ArrayLike<number> | null | undefined, kind: PictureKind, o?: PictureOptions & { peek?: false }): PictureData;
  probe(r: S88EffectRead | MicroProg, knobs: ArrayLike<number> | null | undefined, kind: PictureKind, o: PictureOptions): PictureData | null;
  PICTURES: PictureKind[]; ROLES: PictureRole[] }
declare var S88Effect: S88EffectApi;
declare var S88Path: S88PathApi;
declare var S88SplBands: typeof splBandCompiler;
declare var S88Abc: any;

type LiteralNode = {k:'lit';v:LiteralValue}|{k:'neg';a:LiteralNode}|{k:'list';items:LiteralNode[]}|{k:'map';kv:[string,LiteralNode][]};
declare var S88Literal:{literalArgs(args:Record<string,LiteralNode>):LiteralMap};
interface S88AppApi { pictureLanes?:(bars:number)=>HTMLElement; }

type LiteralValue = number | string | boolean | null | LiteralValue[] | LiteralMap;
interface LiteralMap { [key:string]: LiteralValue }

interface GenreUndo { key:string; g:string; seed?:number; section?:number; dirty?:number }
