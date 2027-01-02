// The model's shapes (ui/model.js: window.S88), for TypeScript's checker (tsconfig.json). Not loaded by the page.
// model.js assigns each of these; ui/bridge.js adds the engine's to the same object (not here yet: S88 is still `any` to
// the rest of the screen). A sound (patch, operator, LFO, route) lists the fields model.js makes; the screen's schema
// (ui/os/doc/schema.js) is the authority on ranges.

/** an object of fields over a constructor's defaults (M.op({ type: 'OSC' }), M.patch(t.patch)) */
type Init = Record<string, any> | null | undefined;

/** an envelope: attack ms, decay ms, sustain %, release ms */
/** an envelope: A D S R, or with pts an MSEG (section 64): [ms, level, curve] each, sus/ls/le point numbers, loop, inv */
interface Env { a: number; d: number; s: number; r: number; pts?: number[][]; sus?: number; ls?: number; le?: number; loop?: string; inv?: number; beats?: number; over?: number; ring?: number }
/** an operator (M.op); its type's fields as the engine reads them */
/** a voice's values (the engine's VoiceTypeInfo; an operator's own "voice", or a factory voice of M.VOICES) */
interface VoiceValues {
  name?: string; len: number; lo: number; hi: number; keep: number; breath: number; jitter: number; shimmer: number;
  vibDepth: number; vibRate: number; wobble: number; gain: number; sharp: number; nasal: number; round: number;
  bounce: number; swoop: number; apart: number; cackle: number; speed: number; tail: number; fewest: number;
  buzz: number; unvoiced: number;
  press: number; growl: number; whistle: number; flip: number; snap: number; scat: number; cubeReg: number;
}
interface Operator {
  type: string; wave: number; pos: number; ratio: number; fine: number; fixed: number; hz: number; level: number; fb: number;
  unison: number; detune: number; chorus?: number; pan: number; pw: number; bend: number; sample: string | number; rrMode: number; slice: number;
  start: number; rev: number; keytrack: number; vel: number; cons: number; breath: number; env: Env; table: string;
  posY: number; posZ: number; morph: Morph; damp: number; snap: number; choir: number; members?: ChoirMember[] | null; voiceType: number; singer?: number;
  /** (52) a TABLE playing its set's voice design per voice, 1; the print, 0 */
  live?: number;
  /** its voice's own values (missing: its voiceType's from the factory) */
  voice?: VoiceValues | null;
  sub: number; dens: number; pmod: number; partials: number[]; mangles?: Mangle[]; sync?: number; ring?: number;
  /** (docs/CUBE.md part two) a cube operator: the path driving its point (1..4, 0 none), its read rule (0 MIX, 1 STEP), its circles, its origin */
  drive?: number; rule?: number; wrapX?: number; wrapY?: number; wrapZ?: number; originX?: number; originY?: number; originZ?: number;
  /** ADD RESYNTH's analysis kept (spec 57.8); none: analysed as it plays */
  rs?: Resynth | null;
  /** FM6 and FM4 (spec 70): the voice as its single-voice file's numbers */
  fm?: number[];
  fmWave?: number[];
  fmDb?: number;
  /** the operator's own way out: 0 with its track, n bus n */
  out?: number;
  [k: string]: any;
}
/** ADD RESYNTH's analysis: a frame every hop ms, each partial's level 0..100 of g (a), its ratio to the sample's pitch (r), the noise n 0..100 */
interface Resynth { hop: number; g: number; n: number; r: number[]; a: number[][] }
/** a TABLE operator's morph: from a frame, through stages (M.morph) */
/** a point on a cube (0..127 each way) */
interface MorphPoint { x: number; y: number; z: number }
interface Morph { on: number; from: number | MorphPoint; stages: { to?: number; time: number; sync: number; x?: number; y?: number; z?: number }[]; loop: number; [k: string]: any }
/** a place on a path (docs/CUBE.md part two; M.place): 0..127 each way, the ms to reach it (or sync, a division), its leg eased */
interface PathPlace { x: number; y: number; z: number; time?: number; sync?: number; smooth?: number }
/** a sound's path (M.path): places, a loop point and a release point (-1 none) */
interface SoundPath { places: PathPlace[]; loop?: number; rel?: number; lib?: string; scale?: number; free?: number }
/** a path of the song's PATHS library (M.libPath, song.paths): named, coloured, with its own clock */
interface LibPath { name: string; col: number; places: PathPlace[]; loop: number; rel: number; bars: number; ratio: number; free: number }
/** a path's walk as it runs (M.pathStart, M.pathStep: Path.h's PathRt) */
interface PathWalk { seg: number; from: number; t: number; f: number; a: number[]; at: number[]; rel: boolean; hold: boolean }
/** an LFO (M.lfo); steps: DRAWN's table */
interface Lfo {
  shape: number; rate: number; div: number; delay: number; retrig: number; uni: number; depth: number; glide: number; phase?: number; steps: number[];
  /** DRAWN's points, in place of its steps: [place in the turn 0..1000, level, bend of the line into it] */
  pts?: number[][]; skew?: number; wait?: number; once?: number; share?: number;
  sync?: number; [k: string]: any;
}
/** a modulation route (M.route); dst a destination's id (M.DESTS) */
interface Route { src: number; dst: string; amt: number; via: number; [k: string]: any }
/** A named instrument owns its settings. It has no operator graph. */
type OperatorPatch = PatchSettings & { instrument?: never; ops: Operator[]; algo: number };
type Patch = PatchSettings & (
  | { instrument: { family: string; id: string; controls: Record<string, number> }; ops?: never; algo?: never }
  | OperatorPatch
);
interface SampleRegion { sample:number; right?:number; [field:string]:string|number|undefined }
interface SamplerMap {notes?:string; regions: SampleRegion[]; control?:Record<string,string|number>; curves?:Record<string,number>[]}
interface PatchSettings {
  sampler?: SamplerMap;
  tuningCents?: number;
  modelVelocity?: number;
  material?: number[];
  materialMode?: number;
  materialOrigin?: number[];
  materialMix?: number[];
  materialCorners?: number[][];
  name: string; filter: number; cut: number; res: number; drive: number; grit: number; keytrack: number; fenv: number;
  menv: Env; glide: number; glideMode: number; accent: number; panMode: number; width: number; bits: number; rate: number; law: number;
  crush: number; age: number; level: number; gain: number; note: number; choke: number; slop: number; player?: number; handling?: number; board?: number; sympathy?: number; hammerNoise?: number; fshape: number;
  filter2?: number; cut2?: number; res2?: number; fenv2?: number; fshape2?: number; push?: number;
  speech: { rate: number; size: number; vib: number; glide: number };
  lfo: Lfo[]; mod: Route[]; drv?: any;
  /** its paths (docs/CUBE.md part two): sources PATH n X Y Z */
  paths?: SoundPath[];
  [k: string]: any;
}

/** a modulation destination (M.DESTS; src/stellate88/Dests.cpp) */
interface Dest {
  id: string; group: string; scope: 'voice' | 'track'; min: number; max: number; curve: 'lin' | 'log';
  /** the old number an older song's route used, 0 for a new one */
  code: number; int: number;
  /** what has to be there to hear it: an operator type, 'CUBE', 'LFO1', 'INSERT' ... ('' always) */
  need: string;
}
/** a group of destinations as the MOD page and the pickers show them */
interface ModGroup { id: string; name: string; dsts: string[] }
/** a route's amount as a person reads it (M.routeUnit) */
interface RouteUnit { unit: string; show(a: number): number; unshow(v: number): number; min: number; max: number; step: number; fmt(v: number): string }

/** a parameter of an insert, a pack program or a mangle; with a list, the value is an index into it */
interface ParamDef { id: string; label: string; min: number; max: number; def: number; list?: string[]; outside?: boolean; help?: string }
/** an effects-pack program (M.PACK, M.DOOMED): its help, parameters, and a MIX or a KEY when it has one */
interface PackProgram { kind?: string; help: string; params: ParamDef[]; mix?: number; key?: boolean }
/** an insert's kind (M.INSERT_TYPES) */
interface InsertType {
  /** true: the engine passes the sound as it is, so no menu offers it */ idle?: boolean;
  /** the shelf it stands on: space, echo, drive... */ kind?: string;
  name: string; params: ParamDef[]; help?: string; steps?: boolean; modes?: string[]; keyed?: boolean; key?: boolean; send?: boolean; mix?: number;
}
/** an insert as a track keeps it (M.insert) */
interface LabJoin {
  from: number; to: number; kind: string; level: number; split: number;
  levels?: number[]; splits?: number[]; rate?: number; levelDepth?: number; splitDepth?: number;
}
interface LabGrid { inserts: Insert[]; joins: LabJoin[] }
interface GridEditArgs extends Partial<LabJoin> { cell?: number; slot?: number; insert?: Insert; follow?: (was: string, is: string) => void }
interface Insert { type: string; p: number[]; rows?: string[]; mix: number; mode: number; on: number; [k: string]: any }
/** a step of one of Beatlab's lanes */
interface BeatStep { much: number; likely: number; tied: boolean; glides: boolean }
/** a mangle's kind (M.MANGLES; src/stellate88/Mangles.cpp) */
interface MangleDef {
  name: string; kind: 'gen' | 'rew'; modes: number[]; text: { def: string; drums: string; help: string } | null; params: ParamDef[]; help: string;
}
/** a strip of the desk: a kit pad's (M.PAD_STRIP_DEFAULTS) */
interface PadStrip { height?: number; spaceLfo?: SpaceLfo | null; level?: number; pan?: number; depth?: number | null; sends?: number[]; sendPre?: number[]; inserts?: Insert[]; joins?: LabJoin[]; eq?: EqSettings | null }
/** a strip's EQ, 0..127 each (M.EQ_DEFAULTS) */
interface EqSettings { on?: number; low?: number; lowF?: number; mid?: number; midF?: number; midQ?: number; high?: number; highF?: number; cut?: number; mid2?: number; mid2F?: number; mid2Q?: number; top?: number }
/** a host parameter (M.PARAMS): where in the song it lives, from the song, a track or a group */
interface HostParam {
  id: string; name: string; min: number; max: number; def: number; at: Path; track?: number; bus?: number; list?: string[]; perform?: boolean;
}
/** a track's or a bus's parameter before it is numbered (M.TRACK_PARAMS, M.BUS_PARAMS) */
interface StripParam { id: string; name: string; min: number; max: number; def: number; at: Path }
/** what the DSP-88 can run (M.dspLoad): cycles, inserts bypassed, which of each track's inserts fit */
interface DspLoad { load: number; cap: number; bypassed: number; fits: boolean[][] }

/** a sample of the library (samples.json, with its audio) */
interface Sample {
  right?: Float32Array | undefined;
  name: string; group: string; vel: number; rr: number; cat: string; /** null: not read yet (M.sampleData) */ data: Float32Array | null; rate: number; root: number;
  loop: any; slices: number[] | null; user?: boolean; offset?: number; len?: number; [k: string]: any;
}
/** a bank's list, how much data it has, some of that, and all of it: its WAV, and where the data in that is */
interface BankFile { json: string; bytes: number; read(at: number, n: number): Promise<ArrayBuffer>; whole(): Promise<{ json: string; blob: Blob; at: number; bytes: number }> }
/** how a build cut the banks (tools/targets/banks.mjs) */
interface BankParts { stamp: string; part: number; samples: { size: number; at: number; bytes: number }; tables: { size: number; at: number; bytes: number }; pictures: number }
/** a sample as samples.json lists it: where its audio is in samples.wav */
interface SampleMeta { name: string; group: string; vel: number; rr: number; cat: string; rate: number; root: number; loop: any; offset: number; len: number; [k: string]: any }
/** a wave cube: frames of 256 points on a lattice of dims [nx, ny, nz] */
interface TableSet { name: string; cat: string; dims: number[]; frames: Float32Array[]; card?: string | null; axes?: string[] | null; [k: string]: unknown }
/** a set as tables.json lists it: where its frames are in tables.wav (offset in 256s), how many, of how many points */
interface TableMeta { name: string; cat?: string; card?: string | null; pts?: number; offset: number; frames: number; dims?: unknown; axes?: unknown }

/** a chord as written: a degree ('ii', 'bVII') or a root ('D'), a quality, an inversion, a bass, a transposition */
interface ChordLike { deg?: string; root?: string; q?: string; inv?: number; bass?: string; tr?: number; beats?: number; voicing?: number[]; addBass?: number; pedal?: ChordPedal }
/** a chord as pitch classes (M.chordPcs): tones are semitones above the root */
interface ChordPcs { root: number; bass: number; tones: number[]; lift: number; q: string }
/** a chord the suggestions offer */
interface SuggestedChord { deg: string; q: string; inv: number; beats: number }
/** a named chord sequence (M.PROG_LIBRARY) */
interface ProgEntry { name: string; chords: (ChordLike & { deg: string; beats: number })[]; stellate?: boolean }

/** a phoneme of the speech chip: formants, voicing, noise, length (ms), kind (V vowel, S semivowel, N nasal, F fricative, P pause) */
interface Phoneme { k: string; f1: number | null; f2: number | null; f3: number | null; av: number; an: number; fn: number; dur: number; kind: string }
/** what drawing an LFO's shape reads of it */
type LfoShape = Partial<Lfo> & { shape: number; rate: number };
/** an LFO's running state, as lfoValue keeps it per voice */
interface LfoState { lfoPh: number[]; lfoHold: number[]; lfoT: number }

/** a line of the start-up log */
interface BootLine {
  id: string; t: number; label?: string; state?: 'busy' | 'ok' | 'fail'; ms?: number | null; need: number; detail?: string;
  why?: string; fix?: string; icon?: string; group?: string; [k: string]: unknown;
}
/** the start-up log (window.S88Boot) */
interface BootLog {
  clock(): number; t0: number; lines: BootLine[]; version: number; /** parts that load behind the machine and do not hold its start (the browser's ROMs) */ behind?: string[];
  line(id: string): BootLine | undefined;
  begin(id: string, label: string, o?: Record<string, unknown>): BootLine;
  done(id: string, detail?: string | null, o?: Record<string, unknown>): BootLine;
  fail(id: string, why?: unknown, fix?: string, o?: Record<string, unknown>): BootLine;
  note(id: string, label: string, detail?: string | null, o?: Record<string, unknown>): BootLine;
  set(id: string, o: Record<string, unknown>): BootLine | undefined;
  failed(): BootLine[];
}

/** a song's tempo curve: seconds at a step, the step at a second, the tempo at a step, the song's length */
interface TempoMap { secs: number; at(step: number): number; step(secs: number): number; bpm(step: number): number }

/** ui/model.js: window.S88 */
interface S88PluginHostEvent {
  type?: string;
  slotId?: string;
  paramId?: number;
  name?: string;
  value?: number;
  state?: string;
  progress?: number;
  track?: number;
  slot?: number;
}
interface S88PluginDescriptor extends ExtPlugin {
  blacklisted?: boolean;
}
interface S88CaptureStateError {
  slotId: string;
  name?: string;
  stateRef?: string;
  missingBlob?: boolean;
  error: string;
}
interface S88CaptureStatesResult {
  refs?: Record<string, string>;
  plugins?: Record<string, string>;
  errors?: S88CaptureStateError[];
}
interface S88PluginHostResult {
  ok?: boolean;
  cancelled?: boolean;
  error?: string;
  failedPlugin?: string;
  failedSlot?: string;
  state?: string;
  stateRef?: string;
  track?: number;
  slot?: number;
  name?: string;
  files?: string[];
  frames?: number;
  frozenMediaId?: number;
  frozenHash?: string;
}
interface S88PluginHostApi {
  canExportAudio: boolean;
  supportsParamTouch?: boolean;
  onEvent(fn: (ev: S88PluginHostEvent) => void): () => boolean;
  scanPlugins(dirs?: string[]): Promise<unknown>;
  listPlugins(): Promise<S88PluginDescriptor[]>;
  loadPlugin(spec: unknown): Promise<S88PluginHostResult>;
  getParams(slotId: string): Promise<unknown[]>;
  openEditor(slotId: string): Promise<S88PluginHostResult>;
  closeEditor(slotId: string): Promise<S88PluginHostResult>;
  reloadPlugin(slotId: string): Promise<S88PluginHostResult>;
  freezeSlot(track: number, slot: number, isInstrument?: boolean): Promise<S88PluginHostResult>;
  freezeTrack(track: number): Promise<S88PluginHostResult>;
  exportAudio(opts?: unknown): Promise<S88PluginHostResult>;
  cancelExport?(): Promise<boolean>;
  captureStates?(): Promise<S88CaptureStatesResult>;
  loadStateBlob?(ref: string): Promise<string>;
  saveStateBlob?(b64: string): Promise<string>;
  markStateUntrusted?(refs: string[]): Promise<S88PluginHostResult>;
  approveStates?(refs: string[], allow: boolean): Promise<S88PluginHostResult>;
  /** the states from opened files that wait for a yes, and those refused: they stay so when the app is opened again */
  heldStates(): Promise<{ untrusted?: string[]; declined?: string[] }>;
}
interface S88PluginFreezeItem {
  slot?: number | undefined;
  isInstrument?: number | boolean | undefined;
  pluginId?: string | undefined;
  format?: string | undefined;
  uniqueId?: number | undefined;
  bypass?: number | boolean | undefined;
  stateRef?: string | undefined;
  state?: string | undefined;
  preferFreeze?: number | boolean | undefined;
  frozenMediaId?: number | undefined;
  frozenHash?: string | undefined;
  params?: Record<string, number> | undefined;
  macros?: number[] | undefined;
  macroMap?: unknown[] | undefined;
}
interface S88Model {
  lastSaveWarnings?: S88CaptureStateError[];
  lastOpenWarnings?: string[];
  pendingStateApproval?: Set<string>;
  declinedStateRefs?: Set<string>;
  approveOpenedStates?(allow: boolean, refs?: string[]): Promise<string[]>;
  capturePluginStates?(): Promise<boolean>;
  newPluginUid(): string;
  /** where a hosted plug-in is in the song now, by its uid (os/core/lib.js) */
  findPlugin(uid: string | undefined): { t: number; p: ExtPlugin; isInst: boolean; slot: number } | null;
  /** the states the host has saved, told to the song with no step of undo */
  stampPluginStates(cap: S88CaptureStatesResult): boolean;
  /** a change of the song, before it is made: the plug-ins that leave with it are asked for their state */
  pluginsLeave?(before: Song, after: Song): void;
  /** a song that is put back, with its plug-ins as they last were */
  pluginsBack?(now: Song, song: Song): Song;
  pluginFreezeHash?(song: Song | null | undefined, t: number, item: S88PluginFreezeItem | null | undefined): string;
  isFreezeStale?(song: Song | null | undefined, t: number, item: S88PluginFreezeItem | null | undefined): boolean;
  sampleHost?: Pick<S88WebApi, 'native' | 'memoryMiB' | 'offline'>;
  /** the cast, which the page reads before its composer (ui/stellate.js) is used */
  castRead?: any;
  performGenre?: S88AppApi['genreRun'];
  vinylRead?: MicroProg | null;
  hosts?: typeof S88Hosts;
  SUNG: number;
  sungIsNew(): boolean;
  SINGERS: { name: string, low: number, high: number, voiceType: number, breath: number, singRing: number }[];
  singerRest(singer?: number): Record<string, number>;
  singerFile(id: number): string;
  castSinger(patch: any, as: number, singer: number): any;
  singsLow(o: { voiceType?: number }): boolean;
  /** the operator THE SINGER sings, of a patch's */
  singerOf(patch: Patch | null | undefined): (Operator & { singer: number }) | null;
  /** who sings a track */
  /** the parts one of a choir may have, from the highest */ CHOIR_PARTS: number[];
  /** who sings in an operator, one for each: the part, and whose voice */
  choirOf(o: Partial<Operator> | null | undefined): Required<{ sings: number, voice: number }>[];
  singerOn(tr: Track | null | undefined): string;
  trackSingers(tr: Track | null | undefined): number[];
  /** is a part his, by its voice type and its notes? */
  isHis(voiceType: number | undefined, notes: number[]): boolean;
  clamp(v: number, a: number, b: number): number;
  bytesText(n: number): string;
  MEMORY: Record<'rom' | 'ram' | 'vram', { at: number; size: number }> & { readonly sampleRom: number; readonly sampleRam: number };

  // the ISD-88's operators
  OPTYPES: string[]; WAVES: string[]; WAVE_FAMILIES: { name: string; waves: number[] }[]; OSC_WAVES: number[];
  W: Record<'NOISE' | 'METAL' | 'LIB0' | 'LIB1' | 'ORGAN' | 'SUPERSAW' | 'ADDITIVE' | 'NOISE0' | 'NOISE1' | 'VELVET' | 'CRACKLE' | 'DIGITAL' | 'LOOP' | 'SH', number>;
  isNoiseWave(w: number): boolean;
  WAVE_SHAPES: Record<number, number>;
  PD_SHAPES: string[]; PLUCK_EXCITE: string[]; DRUM_MODELS: string[]; WAVE_NAMES: Record<string, string[]>;
  HARMONY: string[]; VOICE_TYPES: string[]; VOICES: VoiceValues[]; VOICE_LEN: number[]; GLIDE_MODES: string[];
  DAC_RATES: string[]; DAC_LAWS: string[]; DAC_MODES: string[]; MORPH_LOOPS: string[];
  MAX_TABLE_FRAMES: number; MAX_CARD_FRAMES: number; RATIOS: number[];
  ALGOS: { name: string; mods: number[][]; out: number[]; ring?: number[] }[]; ALGO_LAYER: number;
  LFO_RATE_LOW: number; LFO_SHAPES: string[]; LFO_SHAPE_TIPS: string[]; SYNCS: string[]; LFO_DIVS: string[];
  /** (docs/CUBE.md, the LFO cube) the closed-form shapes, in their order as the places of LFO SHAPES; a shape's place (-1: a generator); a place's X */
  LFO_PLACE_SHAPES: number[]; lfoPlace(shape: number): number; lfoPlacePos(i: number): number;
  lfoDivOfSync(sync: number): number;
  FILTERS: string[]; VOWELS: string[]; VOWEL_NAMES: string[]; VOWEL_PH: Record<string, string>; VOWEL_TEXT: Record<string, string>;
  vowelNorm(v: unknown): string | null; vowelAt(song: Song | SongData | RawSong | null | undefined, t: number, k?: number): string; vowelNotes(notes: Note[], vowel: string): Note[]; vowelPlayed(song: Song, checkOnly?: boolean): Song;
  TMODES: string[]; hosting: boolean; host: S88PluginHostApi; io: Record<string, (...a: any[]) => Promise<any>>; MAX_TRACKS: number; LEGACY_TRACKS: number; MAX_BUSES: number; FREE_KINDS: string[]; FREE_TIME_BASES: string[]; AUTO_MODES: string[]; FADE_CURVES: string[]; SMPTE_RATES: number[];
  /** the filter library (section 50): [name, group, slots, shape label, tip] for each type */
  FILTER_LIB: [string, string, number, string, string][];

  // the budget (section 22)
  OP_COST: Record<string, number>; MAX_OP_MANGLES: number;
  KINDS: Record<string, { tip: string; cost: number; models: string[]; uni: number; fields: [string, string, string, number][] }>; filterUses(type: number, id: string): boolean; insertUses(x: any, id: string): boolean; kindFields(op: Partial<Operator> | null | undefined): [string, string, string, number][]; // (spec 55)
  kindUnison(op: Partial<Operator> | null | undefined): boolean; unisonOf(o: Partial<Operator> | null | undefined): number; // (spec 57.1, 57.2)
  /** what a patch plays, to be read and not written: its layers, or the one model behind an instrument */
  layers(patch: { ops?: Partial<Operator>[]; instrument?: { id?: string } } | null | undefined): any[];
  opLayers(p: Patch | null | undefined, mode: number): { op: number }[];
  BUDGET: { pool: number; effects: number; rom: number; ram: number };
  MAX_SOUNDS: number;
  opCost(o: { type: string; wave?: number; drive?: number; table?: string; morph?: any; inst?: any } | null | undefined): number;
  BUILT_KEYS: string[];
  BUILT_SLOTS: number[];
  builtSlots(o: Partial<Operator> | null | undefined): number;
  GEN: Record<string, string[]>;
  needsBanks(p: { ops?: { type: string; table?: string }[] } | null | undefined): boolean;
  SING_BREATH: number;
  GEN_Y: Record<string, string>;
  GEN_Z: Record<string, string>;
  NOISE_COLOURS: string[];
  GEN_SETS: { name: string; cat: string; gen: string; dims: number[]; axes: string[]; frames: Float32Array[]; [k: string]: unknown }[];
  genPos(name: string, i: number): number;
  genFrame(name: string, pos: number): number;
  genWidth(y: number): number;
  genWave(name: string, x: number, y: number, p: number, z?: number): number;
  cubeOps<P extends Partial<Patch> | null | undefined>(p: P): P;
  songCube?(name: string): TableSetView | undefined;
  cubeAt(name: string | TableSetView, pos: number, posY: number, p?: number, posZ?: number): number;
  cubePos: ((number[] | null)[] | null)[];
  pathPos: ((number[] | null)[] | null)[];
  lfoPos: ((number[] | null)[] | null)[];
  lfoNow?: (number[][] | null)[];
  filtPos: (number[] | null)[];
  postNow?: (object | null)[] | null;
  onLibrary?: (() => void) | null;
  pluginAddress(t:number, p: Pick<ExtPlugin,'slot'|'isInstrument'|'uid'>): string;
  soundIssue(track:unknown, supplied?: ReadonlySet<number>):string;
  operatorFamily(op?:{type?:string;table?:string;live?:number}):string|null;
  INSTRUMENTS: Record<string, {
    family: string; type: string; wave: number; second?: string; slots?: number;
    defaults: number[];
    limits: Record<string, [number, number]>; bindings: Record<string, string>;
  }>;
  instrumentCost(def?: S88Model['INSTRUMENTS'][string]): number;
  patchCost(p: Partial<Patch> | null | undefined): number;
  /** CHIP (section 63): the engine's chip arithmetic (Chip.cpp) */
  chip: { VOL: number[]; DUTY: number[]; step(m: any, s: { pos: number }, held: boolean): number; release(m: any, s: { pos: number }): void; run(m: any, n: number, relAt: number): number[];
    quantHz(hz: number, clock: number, voice: number, env?: boolean): number; noiseHz(hz: number, clock: number): number; levelIndex(lin: number): number; buzzStep(shape: number, e: number): number; consoleMix(p: number, t: number, n: number): number };
  /** the voice's own parts' slots: its filter, drive and the DAC's grit (section 22.10) */
  voiceCost(p: Partial<Patch> | null | undefined): number;
  PANMODES: string[]; RRMODES: string[]; DIVS: string[]; CONDS: string[];

  // modulation (section 15)
  MOD_SRCS: string[]; MOD_DSTS: string[]; NUM_LFOS: number; MAX_ROUTES: number;
  /** the singer's destinations: id, group, min, max, int, need */
  SING_DESTS: [string, string, number, number, number, string][];
  DESTS: Dest[]; DEST_OF_NUMBER: string[];
  destOf(id: string): Dest | null;
  destId(dst: string | number | null | undefined): string;
  DEST_GROUPS: string[]; LANE_ONLY: string[]; DEST_GROUP_NAMES: Record<string, string>;
  destsIn(group: string): Dest[]; furtherDests(tr: Pick<Track, "inserts"> | undefined): string[];
  MOD_GROUPS: ModGroup[];
  modGroupOf(dst: string | number): number;
  destShort(id: string): string;
  ARTICULATIONS: { id: string; label: string; family: string; field?: string }[];
  LANES: { id: string; perform?: string }[]; LANE_PLAY: string[];
  laneIndex(lane: { vals: number[]; play?: string }, local: number, pass: number, len: number): number;
  laneValue(lane: { vals: number[]; play?: string }, local: number, pass: number, len: number): number;

  // the DSP-88
  FX_TYPES: string[]; FX_PARAMS: Record<string, string[]>;
  PACK: Record<string, PackProgram>; PACK_FX: string[]; FX_PARAM_DEFS: Record<string, ParamDef[]>; /** each effect's SETTING cube: three 'id rule [scale low high unit]' */ FX_CUBE: Record<string, string[]>; /** each built-in insert's picture, where its port measures: 'kind id role [id role ...]' */ FX_PICTURE: Record<string, string>; /** an insert measured by another's port, which plays as it does */ FX_PICTURE_BY: Record<string, string>;
  REVERB_FX: string[];
  isReverbFx(type: string | undefined): boolean;
  dspText(d: { load: number; cap: number }): string; MSEG_MAX: number; FX_COST: Record<string, number>; INS_COST: Record<string, number>;
  /** an insert's price in cycles: INS_COST, or a USER insert's program's (0 for none or one that does not compile) */
  insertCost(song: { micro?: MicroProg[] } | null | undefined, x: { type?: string; prog?: number; mode?: number; p?: number[] } | null | undefined): number;
  rowsOf(x: any): string[];
  readRow(text: string, lane: number): BeatStep[]; writeRow(steps: BeatStep[]): string;
  dspLoad(song: { mix?: { inserts?: any[] }; buses?: any[]; micro?: MicroProg[]; tracks?: { inserts?: ({ on?: number; type?: string; prog?: number } | null)[] }[] }): DspLoad;
  FX_SYNC: Record<string, string>; ECHO_SYNC: string[]; heldTime(type: string, name: string, bpm: number, p?: number[]): string; RATE_SYNC: string[];
  LIB_INSERTS: Record<string, Omit<InsertType, 'name'>>;
  INSERT_CAPACITY: number;
  labBank?: Record<string, {name:string; folder:string; about:string; labClock?:number[]; values:Record<number,number>}[]>;
  LABS: Record<string, { stride: number; count: number; kind: string; key: string; mix: number; cost: number; orders: number; mixes: number[]; presets: Array<{ name: string; folder: string; about: string }>; sources: number; matrix: number; fields: [string, string, number, number][]; geometry?: any }>;
  pitchDelay(p?: number[]): number;
  labTerms(type: string): string;
  labIndex(type: string, query: string): number;
  labPart(type: string, index: number): number[];
  labCost(type: string, p?: number[]): number;
  labMessage(kind: string, id: string): string;
  INSERT_TYPES: InsertType[]; offeredInserts: (track?: boolean) => InsertType[]; DOOMED: Record<string, PackProgram>;
  PAD_STRIP_DEFAULTS(): { level: number; pan: number; sends: number[]; sendPre: number[]; inserts: Insert[]; eq: null };
  padStripPass(s: PadStrip | null | undefined): boolean;
  eqFlat(e: EqSettings | null | undefined): boolean;
  newBus(k: number, o?: any): Bus & { name: string; color: string; level: number; pan: number; sends: number[]; sendPre: number[]; mute: number; solo: number; inserts: Insert[] };
  gridOf(strip: { inserts?: Insert[]; joins?: LabJoin[] } | null | undefined, list?: Insert[]): LabGrid;
  gridOrder(grid: LabGrid): number[];
  gridError(grid: LabGrid): string;
  gridEdit(grid: LabGrid, action: 'put' | 'move' | 'join', a: GridEditArgs): string;
  insert(o?: Init): Insert;

  // mangles (section 4)
  mangleLabel(label: string): string;
  MANGLES: MangleDef[]; DEVELOP_WORDS: string[];
  mangle(type: string, o?: { p?: Record<string, any> } | null, drums?: boolean): { type: string; on: number; p: Record<string, any> } | null;
  SMOOTH: string[]; STUTTER_LENS: string[];
  TX_OPS: string[];
  /** when each knob a global LFO drives was last set by the LFO: the host's echo of it is not the player's hand */
  _globalLfoGuardUntil?: Map<string, number>;
  TRANSITIONS: {op?:string; name:string; icon:string; pad:string; colour:string; tip:string}[];
  REMIX_MODES: string[]; REMIX_LENGTHS: string[]; REMIX_BARS: number[]; REMIX_QUANTS: string[]; REMIX_SLICES: string[]; REMIX_CURVES: string[]; REMIX_EDITS: string[];
  REMIX_DEFAULTS(): { mode: string; length: string; quant: string; mix: number; target: number; seed: number; slice: string; curve: string };
  ROLES: string[];
  MIX_DEFAULTS(): { consoleDrive: number; consoleOn: number; gain: number; monoBass: number; monoHz: number; width: number; comp: number; glue: number; tape: number; limiter: number; ceiling: number; bits: number; dither: number };
  BUS_DEFAULTS(): { bus: number; busThr: number; busRatio: number; busAtk: number; busRel: number; busMake: number; busMix: number; busHp: number };

  // the host's parameters
  TRACK_PARAMS: StripParam[]; PARAMS: HostParam[];
  EQ_DEFAULTS(): Required<Omit<EqSettings, 'cut' | 'mid2' | 'mid2F' | 'mid2Q' | 'top'>>; EQ_MORE(): Record<string, number>;
  eqTopHz(v: number): number; shapeStart(mode: number): number | null;
  EQ_PARAMS: { id: string; name: string; key: string; def: number }[];
  eqDb(v: number): number; eqCutHz(v: number): number; eqLowHz(v: number): number; eqMidHz(v: number): number; eqQ(v: number): number; eqHighHz(v: number): number;
  eqCurve(eq: EqSettings | Record<string, number | undefined> | null | undefined, sr?: number): (hz: number) => number; eqPoints(eq: EqSettings | Record<string, number | undefined> | null | undefined, sr?: number): number[][];
  BUS_PARAMS: StripParam[]; NUM_PARAMS: number;
  paramIndex(a: string | number | null | undefined, key?: string): number;
  paramGet(song: any, i: number): unknown;
  paramSet(song: any, i: number, v: number): void;

  // scales and chords
  SCALES: Record<string, number[]>; SCALE_NAMES: string[]; scaleChoices(scale?: string): string[]; scaleSteps(name: string): number[] | null; NOTE_NAMES: string[];
  /** where the tuning's octave is not twelve keys, how it lies on them; null: it is twelve (os/music/octave.js) */
  octave(s?: { key?: number; scale?: string; tuning?: Tuning | null } | null, tr?: { tuning?: Tuning | null } | null): S88OctaveOf | null;
  octaveOf?(s: { key?: number; scale?: string; tuning?: Tuning | null } | null | undefined, tr?: { tuning?: Tuning | null } | null): S88OctaveOf | null;
  /** keys to the octave: twelve, mostly */
  perOctave(s?: { key?: number; scale?: string; tuning?: Tuning | null } | null, tr?: { tuning?: Tuning | null } | null): number;
  chordKeyed(c: ChordLike | null | undefined, key?: number, scale?: string, song?: { key?: number; scale?: string; tuning?: Tuning | null } | null): ChordPcs | null;
  noteName(n: number, tr?: { tuning?: Tuning | null } | null): string;
  inScale(note: number, st: { key: number; scale: string; tuning?: Tuning | null }, tr?: { tuning?: Tuning | null } | null): boolean;
  snapToScale(note: number, st: { key: number; scale: string; tuning?: Tuning | null }, tr?: { tuning?: Tuning | null } | null): number;
  CHORDS: string[];
  chordOf(root: number, st: { key: number; scale: string; tuning?: Tuning | null }, kind: string, tr?: { tuning?: Tuning | null } | null): number[];

  // sounds
  env(a: number, d: number, s: number, r: number): Env;
  morph(o?: Init): Morph;
  /** THE PATH (docs/CUBE.md part two): a place, a path, and the walk (Path.h's) */
  place(o?: Init): PathPlace;
  path(o?: Init): SoundPath;
  /** the song's PATHS library: a path of it, its most, the colours a path may take */
  libPath(o?: Init): LibPath;
  LIB_PATHS: number;
  PATH_COLS: Colour[];
  pathStart(path: SoundPath | null | undefined): PathWalk;
  pathStep(r: PathWalk, path: SoundPath | null | undefined, released: boolean, ms: number, bpm?: number): PathWalk;
  NUM_PATHS: number; PATH_MAX: number;
  /** path n (0..3), axis a (0 X): its source in MOD_SRCS */
  PATH_SRC(n: number, a: number): number;
  OP_TYPE_DEFAULTS: Record<string, Record<string, number | number[]>>;
  opTypeDefaults(type: string): Record<string, number | number[]>;
  SING_DEFAULTS: Record<string, number>;
  SINGER_DEFAULTS: Record<string, number>;
  op(o?: Init): Operator;
  normalizeTrack(tr: Track): Track;
  patch(o?: Init): Patch;
  routeUnit(dst: string | number): RouteUnit;
  lfo(o?: Init): Lfo;
  route(o?: Init): Route;
  DEFAULTS: { patch: Patch; op: Operator; lfo: Lfo; track: { level: number; pan: number; sends: number[]; groove: number; human: number; shuffle: number; div: number } };

  // samples and wave cubes
  samples: Sample[];
  bankIndex(file: 'samples.json'|'tables.json', base?: string): Promise<string>;
  /** samples.wav or tables.wav, as the browser keeps it */
  bank(name: 'samples' | 'tables', base?: string): Promise<BankFile>;
  tablePicture(pcm: Int16Array, n: number, P: number): Int16Array;
  /** a sample whose frames are read when they are asked for */
  recording(meta: { len: number; [k: string]: unknown }, read: () => Promise<Float32Array>): Sample;
  /** its floats, read if they have to be */
  sampleData(s: Sample): Promise<Float32Array | null>;
  loadLibrary(base?: string): Promise<void>;
  /** the samples' list alone */ loadSamples(base?: string): Promise<void>;
  /** the sets of waves have come */ onTables?: (() => void) | null;
  libraryLoaded?: boolean;
  sampleIndex(name: string): number;
  sampleOf(op: { sample?: string | number }): number;
  /** the slices (the bridge's asks the engine: a promise) */
  chop(si: number, how: string | number, bpm?: number, n?: number): number[] | Promise<number[]>;
  tables: Float32Array[];
  TABLE_ROM: TableSet[];
  loadTables(base?: string): Promise<void>;
  decodeFrame(b: string): Float32Array;
  tableDims(dims: unknown, frames: number): number[];
  tableFrameAt(set: { dims: number[] }, x: number, y: number, z: number): number;

  // chord sequences (song version 3)
  CHORD_QUALITIES: string[]; CHORD_TONES: Record<string, number[]>; chordTones(q: string): number[] | null; CHORD_QUALITY_NAMES: Record<string, string>;
  degreeRoot(d: string, key: number, scale: string): { root: number; minor: boolean; used: number } | null;
  chordKeys(ch:ChordLike,s:KeyScale):{pc:number;name:string;interval:number}[];
  chordPcs(c: ChordLike | null | undefined, key?: number, scale?: string): ChordPcs | null;
  /** the notes of a chord ([bass, ...upper]); or (chord, song, near), voiced around near */
  spellChord(c: ChordLike | ChordPcs | null | undefined, prev?: number[] | { key?: number; scale?: string; tuning?: Tuning | null }, low?: number, key?: number, scale?: string, song?: { key?: number; scale?: string; tuning?: Tuning | null } | null): number[];
  PROG_LIBRARY: ProgEntry[];
  readonly CHORD_LIBRARY: (ProgEntry & { bars: number; text: string })[];
  CYCLE_MOVES: Record<string, number>;
  loadCycles(genres: any): void;
  suggest(prev: ChordLike[] | null | undefined, key?: number, mode?: string): SuggestedChord[];
  suggestChords(ch: ChordLike | null | undefined, s: { key?: number; scale?: string } | null | undefined, genre?: unknown): SuggestedChord[];

  // speech
  PH: Record<string, Phoneme>;
  lyricWords(s: string | null | undefined): string[];

  // songs
  note(o?: Init): Note & { l: number; v: number; p: number; c: number; r: number; o: number; g: number; a: number };
  pattern(name: string, len: number, notes: number[][], lanes?: Lane[] | null): Pattern;
  newPattern(name: string, len?: number): Pattern;
  COLORS: string[];
  MIN_PADS: number;
  MAX_PADS: number;
  /** how many pads a drum track's kit has (8 to 16) */
  padsOf(tr: { kit?: Patch[] | null; sounds?: { kit?: Patch[] | null }[] | null } | null | undefined): number;
  /** the pad (from 0) a pattern's note plays: the note mod the kit's length */
  padOf(tr: { kit?: Patch[] | null; sounds?: { kit?: Patch[] | null }[] | null } | null | undefined, note: number): number;
  /** the pad (from 0) a key plays: counted from C1 (36), or from `first` */
  padOfKey(tr: { kit?: Patch[] | null; sounds?: { kit?: Patch[] | null }[] | null } | null | undefined, key: number, first?: number): number;
  newTrack(i: number, o?: Init): Track & { patch: Patch };
  newId(): string;
  /** chance: the same where the same is done again (C.dice) */
  dice(): number;
  SONG_DEFAULTS(): {
    v: number; progs: Prog[]; sections: Section[]; perform: { smooth: string; stutter: number; stutterLen: number }; tables: SongTable[]; seed: number;
    mix: ReturnType<S88Model['MIX_DEFAULTS']>; remix: ReturnType<S88Model['REMIX_DEFAULTS']>;
  };
  initSong(n?: number): Song;
  fillInsertGrids<S extends RawSong>(song: S): S;
  /** the song in front (the bridge's load, M.newSong, M.loadSong) */
  song: Song;
  newSong(): Song;
  earlySong: string; SONG_MIN_VERSION: number; SONG_VERSION: number;
  songVersionError(v: unknown): string;
  songInputError(song: unknown, supplied?: ReadonlySet<number>): string;
  retiredWave(wave: unknown): boolean;
  refusedSong?: string;
  refuseSong(original: unknown): void;
  acceptSong(): void;
  openingText?: string;
  songJSON(): string;
  /** Installed by the document layer after the model starts. */
  readSong?: (input: unknown) => Song;
  loadSong(json: string | RawSong): boolean;

  // LFO shapes
  lfoShapeAt(shape: number, p: number, L?: Partial<Lfo> | null): number;
  TEMPO_TO: string[];
  BPM_MIN: number;
  BPM_MAX: number;
  /** a tempo brought into what a song may have; no number: 120 */
  bpmIn(bpm: any): number;
  /** the breaths of a score's players: [[step, how many sixteenths late]] */
  breathsOf(song: { play?: { amount?: number; phrases?: number[] } | null }, cells: number): number[][];
  tempoAt(song: { bpm?: number; tempo?: { bar?: number; bpm?: number; to?: string }[] | null; sections?: { bars?: number; repeat?: number }[] }, cell?: number | null): number;
  tempoMap(song: { play?: { amount?: number; phrases?: number[] } | null; bpm?: number; tempo?: { bar?: number; bpm?: number; to?: string }[]; swell?: number; sections?: { bars?: number; repeat?: number }[] }): TempoMap | null;
  LFO_POINTS_MAX: number;
  /** where a line through points stands at P of the turn, -1..1 */
  lfoPoints(pts: number[][], p: number): number;
  /** the cubes made to go slowly through: the names of the three ways, and the shape at a place in it */
  SLOW: Record<string, [string[], (x: number, y: number, z: number, p: number) => number]>;
  lfoPicture(L: Partial<Lfo> & { shape: number }, cycles: number, pts: number): number[];

  /** the band composer (ui/stellate.js; band.d.ts), once it has loaded */
  band?: BandApi;

  /** internals the sound engine shares */
  _internal: {
    W_NOISE: number; W_METAL: number; W_TABLE: number; SYNC_BEATS: number[]; LFO_DIV_BEATS: number[]; DIV_STEPS: number[]; ECHO_BEATS: number[];
    PH: Record<string, Phoneme>;
    synthSample(name: string, root: number, secs: number): Sample;
    lfoValue(L: LfoShape, rateAdd: number, v: LfoState, k: number, dt: number, bpm: number): number;
    vowelArc(x: number): number[];
    lfo(o?: Init): Lfo;
    route(o?: Init): Route;
  };
}

// the model's globals (ui/model.js)
declare var S88: S88Model;
declare var S88Boot: BootLog;
