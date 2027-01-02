// What ui/bridge.js adds to the model (window.S88): the engine's calls and the live state its status keeps, for
// TypeScript's checker (tsconfig.json). Not loaded by the page. Merged into S88Model (ui/types/model.d.ts); the engine's
// answers are its JSON (src/stellate88/Commands.cpp), `any` where the screen reads them as it likes.

/** the one native function: a command and its arguments, answered by the engine (or the platform) */
type EngineCall = (cmd: string, ...args: any[]) => Promise<any>;

/** an op the engine or the bridge writes into the song (the screen's kernel applies it, os/doc/ops.js) */
interface EngineOp { op: string; path: (string | number)[]; value?: unknown; at?: number; n?: number; items?: unknown[] }

/** the transport: playing, posSteps, bar and bpm read only; mode, rec, metro and quant sent when set */
interface Transport { readonly playing: boolean; readonly posSteps: number; readonly bar: number; readonly bpm: number; mode: string; rec: boolean; metro: boolean; quant: number }

/** the speech chip now: its formants, the phoneme, the word, the tract */
interface SpeechNow { f1: number; f2: number; k: string; t: number; word: string; area: number[]; velum: number; voice: number }

/** the engine's status, about 30 times a second (Studio::status) */
/** what the engine has no memory for, and plays without (src/stellate88/Reckon.h) */
interface EngineLeft { kind: string; what: string; where: string; say: string; }
interface EngineStatus {
  grown?: number; // (MB: the engine took more memory for the song)
  left?: EngineLeft[];
  performance?: ({bow:number; air:number; pressure:number; phrase:number; contacts:[number,number,number,number,number][]}|null)[];
  mix?: {
    pdc?: { total: number; tracks?: number[]; groups?: number[]; buses?: number[]; master?: number };
    role?: string[];
    loopPictures?: [track:number,slot:number,peak:number,...rings:(number|number[])[]][];
    insertNow?: [track: number, slot: number, mix: number, ...params: number[]][];
    userLevels?: [track: number, slot: number, program: number, input: number, output: number][];
    [k: string]: Record<number, unknown> | undefined;
  };
  /** VIDEO's destinations moved by the routes and lanes: 4 channels x FADER ZOOM X Y ROT X ROT Y ROT Z SPEED (absent when nothing moves them) */
  /** blocks whose mix went NaN or infinite and were zeroed (Process.cpp) */
  healed?: number;
  tracks?: number; meters: number[]; masterLR?: [number, number]; mts?: string; activity: number[][]; heldNotes?: number[][]; pool: number[];
  transport: Partial<Record<'playing' | 'mode' | 'rec' | 'metro' | 'quant' | 'posSteps' | 'bar' | 'bpm', any>>; fill: boolean;
  speechNow: Partial<SpeechNow> & { f1: number }; glfo?: number; playStep: number[]; playPass?: number[]; playBefore?: number[]; cur: number[]; queued: number[];
  tablePos?: (number[] | null)[]; eq?: (number[] | null)[]; playPos?: unknown[]; drvRow?: unknown[]; chipTick?: unknown[]; scenePending: number; chordProg?: number; chordIndex?: number; stutter?: number;
  resample?: number; tape?: number[]; tapeSecs?: number; params?: number[]; songVersion: number; samplesVersion: number; restored?: number;
  cube?: Partial<CubeJob>; audioRec?: AudioRec; slots?: number; slotsMax?: number; stolen?: number[];
  /** the TRANSITION (REMIX in the code): startIn, sixteenths until it starts (armed); left, until it ends */
  remix?: { state: 'IDLE' | 'ARMED' | 'RUNNING' | 'ENDING'; mode: string | null; target: number; progress: number; transition?: boolean; preview?: boolean; startIn?: number; left?: number };
  [k: string]: any;
}

/** the AUDIO track's recorder (section 44): state 0 off, 1 counting in, 2 recording */
interface AudioRec { state: number; track: number; in: number; frames: number; input: number; armed: boolean; media: number }
/** a loop of THE LOOPER (section 60), as the status says it: its state (EMPTY ARMED REC PLAY DUB STOP), the state it
 * goes to at the bar line, its frames and sixteenths, where it plays (0..1), level and FADE (%), its peak, its track
 * (-1 the master), REVERSE, UNDO and REDO there to take, its buffers made */
interface LoopState { armBar?:boolean; firstMedia?:number; latestMedia?:number; passCount?:number; passPhase?:number; passFull?:boolean; generation?:number; lfoPhase?:number; lfoValue?:number; copyPeak?:number; inputPeak?:number; state: string; pend: string | null; frames: number; steps: number; pos: number; level: number; fade: number; peak: number; track: number; rev: boolean; undo: boolean; redo: boolean; ready: boolean; layers?: number; at?: number; media?: number }
/** THE LOOPER: the loop the footswitch works, its MIDI CC (-1 none), LEARN waiting, the four loops */
interface LooperState { outgoing?: boolean; inputMissing?: boolean; sel: number; cc: number; learn: boolean; loops: LoopState[]; monitor?: boolean; io?: number; trim?: number; late?: number }
/** RESAMPLE TO CUBE's job (section 46) */
interface CubeJob { state: number; done: number; id: number }
/** a take in the engine's media store */
interface Take { id: number; kind: string; name: string; frames: number; bytes: number; rate: number; bpm?: number; used?: boolean; loaded?: boolean; pts?: number; dims?: number[]; pack?: number; mono?: number; away?: boolean | number }
/** a take as a song file carries it (M.audioOut, M.audioIn) */
interface TakeFile { mono?: number; pack?: number; bits?: number; id: number; kind: string; name: string; pcm: string | string[]; rate?: number; bpm?: number; pts?: number | undefined; dims?: number[] | undefined }

/** the captured tape (RESAMPLE's GRAB): its envelope's 256 peaks */
interface Tape { buf: Float32Array | null; pos: number; len: number; envelope: Float32Array; secs: number }

/** the ISD-88's budget and the machine's memory (the 'budget' call, Studio::budgetJson: sections 22 and 45) */
interface EngineBudget {
  pool: number; slots: number; costs: Record<string, number>;
  rom: number; romUsed: number; ram: number; ramUsed: number; kinds: Record<string, number>;
  items: { kind: string; name: string; bytes: number; store: string }[];
  cards: { name: string; bytes: number; sets: number; samples: number; used: boolean | number }[];
  unloaded: { id: number; name: string; bytes: number }[];
}
/** the browser's worklet's own timing, added to the cpu call's answer (ui/worklet.js): its whole process() */
interface WorkletTiming { ms: number; peak: number; late: number; blocks: number; slow?: { cmd: string; ms: number } | null }
/** the last second's work, ms, by part (the 'cpu' call, src/stellate88/Prof.h: section 22.10) */
interface EngineCpu {
  ready: boolean | number; /** the parts were timed (asked for again after a second or two, they are) */ parts: boolean; seconds: number; blockMs: number; blocks: number; late: number; total: number; peak: number;
  voices: number[]; inserts: number[]; strips: number; groups: number; sends: number; master: number;
  slots: number; slotsPeak: number; pool: number; sampleRate: number; engine: string;
  // the browser's (the worklet adds them)
  worklet?: WorkletTiming; clock?: string; heap?: number; block?: number;
}

/** the platform's files (the plugin's, or the browser's store) */
interface EngineFiles {
  listSongs(): Promise<any>; saveSong(name: string, png?: string): Promise<any>; loadSong(name: string): Promise<any>; deleteSong(name: string): Promise<any>;
  listPresets(kind: string): Promise<any>; savePreset(kind: string, name: string, json: string | object): Promise<any>; deletePreset(kind: string, name: string): Promise<any>;
  exportFile(name: string, base64: string, mime?: string): Promise<any>; importFile(exts?: string[]): Promise<any>;
}

interface S88Model {
  /** the plan of the sticky notes on the tracks (ui/os/app/wakes.js) */ stickyPlan?(song: any): any;
  // set by bridge.js: the engine behind the model, inside an app or in a browser (web-backend.js)
  plugin: boolean;
  backend: 'app' | 'web';
  call: EngineCall;
  clipboard: { write(s: string): Promise<unknown> | void; set?(s: string): Promise<unknown> | void; read(): Promise<unknown> } | null;
  keyFocus: ((on: boolean) => unknown) | null;

  // the song to the engine
  tappedBpm?: number;
  /** the lanes as the engine was last sent them (ui/song-automation.js forEngine), in the order of status().transport.autos */
  lanesPlayed?: { id: string; [k: string]: unknown }[];
  modelEdits?(ops: Op[], undo?: boolean): void;
  playedKey?(t:number, key:number, velocity:number, zones?:boolean): void;
  playFrozen?(song:Song): Song;
  songForEngine(source?: Song): string;
  /** the song to save: without what is only looked at or tried (ui/os/doc/store.js) */
  ownSong?(): Song;
  /** is something heard that is not the song's own? */
  heardOnly?(): boolean;
  /** asked before the engine is called: true while a command is only tried, and then nothing goes to it */
  onlyTried?(what: string): boolean;
  previewing?: (owner?: string) => boolean;
  stopPreview?: () => void;
  previewPattern?: (song: Song) => Song;
  monitorSong?: () => Song | null;
  replaceAtBar: boolean;
  openPerformance(): void;
  /** What the page has not told the app yet, told now: the app is about to close */
  tellHost(): void;
  replaceSoon(): void;
  /** the whole song sent again, as to an engine that has nothing (after a revive) */
  resendSong(): void;
  /** said on the screen when the browser's engine was made again after a failure */
  onRevive?: () => void;
  /** how many times the browser's engine was made again */
  revived?: number;
  flush(): void;
  commit(): void;
  updateFx(k?: unknown): void;
  applyLevels(): void;

  // set by the screen (the bridge calls them when it has them)
  onEngineSong?: (song: Song, why?: string) => void;
  /** the host has opened another song */
  onHostSong?: (song: Song) => boolean;
  /** which document the engine is asked about, and which look at it (S88Doc.standing) */
  standing?: () => { song: number; look: number };
  /** the notes that the engine has and the song has not yet, waited for */
  /** S88Ops.follow */
  follow?: S88OpsApi['follow'];
  /** S88Doc.whos */
  whos?: S88DocApi['whos'];
  recorded?: () => Promise<unknown>;
  /** may the engine have notes that the song has not yet? */
  unheard?: () => boolean;
  onSongChanged?: (song: Song) => void;
  onRecord?: () => void;
  onStatus?: (st: EngineStatus) => void;
  /** who else hears each status: a room's window adds itself, and takes itself off as it goes */
  statusTo: Set<(st: EngineStatus) => void>;
  left?: EngineLeft[];
  onLeft?: (list: EngineLeft[], now?: boolean) => void;
  grown?: number; onGrown?: (mb: number) => void;
  onSamplesChanged?: () => void;
  onTakes?: () => void;
  onTakesDrawn?: () => void;
  onEngineOps?: (ops: EngineOp[], label?: string) => void;
  applyOp?: (op: EngineOp) => void;

  // live state, from the status
  meters: Float32Array; masterMeter: number; masterLR: number[]; mts: string;
  activity: Float32Array[]; pool: Int32Array; playSteps: Int32Array; POOL: number;
  speechNow: SpeechNow; singer: number;
  singerCards: Record<number, { state: 'loading' | 'in' | 'missing'; why: string }>;
  onSingerCard?: (state: string) => void; glfo: number;
  trackState: { k: number; pass: number; before: number; queued: number }[];
  voices: unknown[];
  rec: { armed: boolean; on: boolean } | null;
  scenePending: number; stutterOn: boolean;
  tablePos: (number[] | null)[]; eqNow: (number[] | null)[]; playPos: unknown[]; drvRow: unknown[]; chipTick: unknown[];
  tape: Tape;
  status: EngineStatus | null;
  transport: Transport;
  fill: boolean; modWheel: number; monoMonitor: boolean;
  /** PDC (section 69): the delay compensation on (the engine's); how far behind the transport the sound is, sixteenths */
  pdc: boolean; lateSteps(): number; heardSteps(): number;

  // THE GM CARD (section 58): the cards the engine holds ({in, samples, programs, drums}), the last failure, putting one
  // in or out, whether it is in; a card's data as the browser fetched it (ui/web-backend.js)
  cards: Record<string, any>; cardError: string; card(name: string, on: boolean | number): Promise<any>; cardIn(name?: string): boolean; CARD_BITS: Record<string, string>;
  onCardsChanged?: (name: string, result: unknown) => void;
  cardBytes: Record<string, { json: string; blob: Blob; samples: { len: number; offset: number; [k: string]: unknown }[] }>;

  // the AUDIO track
  audioRec: AudioRec; takes: Take[];
  refreshTakes(): Promise<void>;
  sungFind(opts: { media: number; from?: number; len?: number }): Promise<any>;
  sungState(): Promise<{ ready: boolean; making: number[] }>;
  onSungProgress?: (event: { media: number; progress: number }) => void;
  audioPeaks(id: number, from: number, to: number, cols: number): Promise<any>;
  audioImport(b64: string, name?: string): Promise<any>;
  audioEdit(id: number, op: string, from: number, to: number, opts?: object): Promise<any>;
  audioRecord(t: number, inBar: number, outBar?: number | null, count?: number | null): Promise<unknown>;
  audioRecStop(): Promise<unknown>;
  audioInput(on: boolean, device?: string): Promise<unknown>;
  mic: {
    busy(): boolean;
    inputBusy?(): boolean;
    acquire(owner: object, media: Pick<MediaDevices, 'getUserMedia'>, speech?: boolean): Promise<MediaStream | null>;
    release(owner: object): void;
    check(ops?: Op[]): void;
    listening(t: number): boolean;
    listen(t: number, visible: () => boolean, enable?: () => void, device?: string): Promise<boolean | null>;
    leave(): void;
    manual(on: boolean): Promise<boolean>;
    start(kind: 'take' | 'loop' | 'monitor', start: () => Promise<unknown>, t?: number): Promise<boolean | 'cancelled' | 'denied'>;
  };
  audioGc(ids?: number[]): Promise<unknown>;
  // THE LOOPER (section 60)
  looper: LooperState;
  loopSnapshot(): Promise<SongLoop[]>;
  loop(k: number, act: string): Promise<unknown>;
  loopSet(k: number, key: string, v: number): Promise<unknown>;
  loopSelect(k: number): Promise<unknown>;
  loopCc(cc: number): Promise<unknown>;
  loopLearn(on: boolean): Promise<unknown>;
  loopKeep(k: number, t: number, bar: number): Promise<number>;
  loopIo(o: { io?: number, trim?: number, monitor?: number }): Promise<unknown>;
  onLoops: (() => void) | null;
  /** THE TAPE TABLE as the engine's status says it, and the commands' ear on it */
  tapeTable: any;
  onTapeTable: (() => void) | null;
  /** the worn tape kept as a take, and told to a copy of the song about to be saved */
  tableSnapshot(song: Song): Promise<void>;
  cubeJob: CubeJob;
  audioCube(t: number, name?: string): Promise<number>;
  audioCubeCancel(): Promise<unknown>;
  audioCubeTake(id: number, from: number, to: number, name?: string): Promise<number>;
  audioCubePicture(id: number): Promise<unknown>;
  /** ADD RESYNTH (57.8): the sample's analysis, to keep in the operator (null: no such sample) */
  resynthOf(group: string): Promise<Resynth | null>;
  audioOut(ids: number[]): Promise<TakeFile[]>;
  mediaPuts(m: TakeFile): [Record<string, unknown>, string][];
  audioIn(list: TakeFile[] | null | undefined): Promise<Record<number, number>>;

  // samples
  toBase64(buf: ArrayBuffer | ArrayLike<number>): string;
  fromBase64(b64: string): ArrayBuffer;
  putStereo(frames: number, rate: number, name: string, wrap: boolean, read: (at: number, n: number) => Int16Array | Promise<Int16Array>, signal?: AbortSignal, quiet?: boolean): Promise<number>;
  getSample(i: number): Promise<any>;
  lastBounce?: number;
  slicesToKit(t: number, si: number): Promise<any>;
  importSample(buf: ArrayBuffer, name: string, quiet?: boolean): Promise<number>;
  sampleZone(i: number, o: object, quiet?: boolean): Promise<any>;
  refreshSamples(): Promise<void>;

  // transport and notes
  started(): boolean; start(): boolean; wakeFrom(w: Window): void;
  sampleRate(): number; stepSamples(): number;
  play(): Promise<unknown>; stop(): Promise<unknown>;
  noteOn(t: number, note: number, vel?: number): Promise<unknown>; noteOff(t: number, note: number): Promise<unknown>;
  pitchBend(t: number, semis?: number, note?: number): Promise<unknown>;
  liveNoteOn(t: number, note: number, vel?: number): Promise<unknown>; liveNoteOff(t: number, note: number): Promise<unknown>;
  keyIn(t: number, key: number, vel?: number, captured?: boolean): Promise<unknown>;
  allOff(): Promise<unknown>; allOffSoft(): Promise<unknown>;
  say(t: number): Promise<unknown>;
  select(t: number): Promise<unknown>;
  settings(o?: object | null): Promise<unknown>;
  enableMidi(): Promise<unknown>;
  disableMidi(): void;
  keysPlay(t: number, byChannel?: boolean): void;
  /** what is down in an instrument of several parts, let go */ keysUp?(): void;
  midiPorts(): { inputs: { id: string, name: string }[], outputs: { id: string, name: string }[] };
  midiSetup(c: { out?: string[], offset?: number[], clock?: number[], src?: number, clockIn?: string }): unknown;
  midiClock(): { lock: boolean, bpm: number, playing: boolean } | null;
  /** system-exclusive out (spec 70): to port 1..4's device, or every output; how many it went to */
  midiSysex(b: ArrayLike<number>, port?: number): number;
  /** set by the screen: each system-exclusive message in */
  onMidiSysex: ((b: Uint8Array) => void) | null;
  queuePattern(t: number, p: number): Promise<unknown>;

  // scenes and perform
  launchScene(i: string | number): Promise<unknown> | undefined;
  locate(x: number | { bar: number; at?: number; preview?: SplTransition['steps'] }): Promise<unknown>;
  loopScene(on: boolean): Promise<unknown>;
  motion(param: number | string, points: unknown[], play?: string): Promise<unknown>;
  motionStop(param?: number | string | null): Promise<unknown>;
  render(t: number, p: number, bars?: number): Promise<unknown>;
  smartMix(opts?: object): Promise<unknown>;
  spell(chord: unknown, prev?: number[] | null, low?: number | null): Promise<unknown>;
  ramp(param: number | string, value: number, smooth?: string | null): Promise<unknown>;
  remix(mode?: string | null, opts?: object): Promise<unknown>;
  remixStop(now?: boolean): Promise<unknown>;
  stutter(on: boolean, len?: number | null, mix?: number | null): Promise<unknown>;
  recordLane(t: number, p: number, dst: number, vals: number[], play?: string): Promise<EngineOp | null>;

  // capture
  startResample(track?: number, bars?: number): Promise<unknown>;
  finishResample(): Promise<unknown>;
  grabTape(secsBack: number, secsLen: number): Promise<number>;
  tapeEnvelope(cols: number): Float32Array;

  // the library and files; start
  files: EngineFiles;
  pluginSettings?: Record<string, unknown>;
  ready: Promise<S88Model>;
  /** Engine taps (docs/PLUGIN-STANDARD.md): watch a track/slot, group/slot, fx send, or master. */
  watch(
    place: { t: number; slot?: number } | { group: number; slot?: number } | { fx: number } | { master: true },
    kind: 'gain' | 'level' | 'spectrum' | 'hits' | 'pitch' | 'drone' | 'voices' | 'wave' | 'rack' | 'units',
    fn: (data: any) => void,
    opts?: { hz?: number },
  ): () => void;
}
