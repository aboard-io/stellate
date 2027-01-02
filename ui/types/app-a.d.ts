// app-a's members of the app (S88App), for TypeScript's checker. Not loaded by the page.
// The members its files define: app/notes.js, app/video.js, app/mix.js, app/table.js, app/desk.js, app/blocks.js, app/chords.js, app/common.js, app/arrange.js, app/song.js.

// ======================================================================= common.js: what every page shares

/** a command known to run (C.get of one that has a run) */
type RunnableCommand = CommandSpec & { run(ctx: CommandCtx, args: CommandArgs): CommandResult };

/** a place a script can name (A.add): its key, name, icon and tip */
interface ScreenPage { key: string; name: string; icon: string; tip: string }
/** where a preset goes (A.presetPicker, A.presetOps) */
type PresetFor = 'kit' | 'pad' | 'patch' | 'insert' | 'fx' | 'mangles' | 'grooves' | 'library' | 'voice' | 'op';
/** where you are, for the presets: what for (omitted: the track's sound), the track, a slot, a pad, an operator's MANGLE
 *  tab; all: the mangle sets this track cannot run too, marked */
interface PresetContext { for?: PresetFor; t?: number; slot?: number; pad?: number; op?: number; all?: boolean }
/** a preset as the picker reads it: a factory file's (with the shapes of its own: an effect's slot as fx, a chain's
 *  modes as tracks, a groove's drums and bass) or the user's, and where it came from */
interface PickRec {
  name: string; cat?: string; src?: string;
  /** a factory file's sound, kit, insert or effect: fields over its constructor's defaults (M.patch, M.insert ...) */
  patch?: Init; kit?: NonNullable<Init>[] | null; slot?: NonNullable<Init>; fx?: NonNullable<Init>; insert?: NonNullable<Init>;
  modes?: (number | string)[]; tracks?: unknown; mode?: number; mangles?: Mangle[];
  pattern?: { name: string; len: number; notes: Note[] }; drums?: { name: string; len: number; notes: Note[] }; bass?: { name: string; len: number; notes: Note[] };
  feel?: string; bpm?: unknown; swing?: unknown; fits?: boolean; kind?: string;
  /** a voice's: its values, the VOICE it was made from, a line about it */
  voice?: VoiceValues; type?: number; about?: string;
  /** an OPERATOR SOUND's: one operator's settings */
  op?: Operator;
  [k: string]: unknown;
}
/** a preset the picker offers */
interface PresetItem { name: string; cat: string; src: string | undefined; rec: PickRec; fits: boolean; kind: string | undefined }
/** what fits where you are (A.presetPicker): the presets' kind, what for, its title, the track */
interface PresetPick { kind: string | undefined; for: PresetFor; title: string; t: number; items: PresetItem[]; /** the item of that name, in any case */ named(name: string | undefined): PresetItem | undefined }
/** a chord of the one-line chord track (A.chords): its place, its symbol, bars, its pitch classes */
interface ChordBar { i: number; text: string; bar: number; len: number; notes: number[] }
/** something a ramp can set by itself when there is no engine (A.ramp) */
interface RampLocal { set(v: number): unknown }

// ======================================================================= song.js: the inits
/** a send effect's slot (song.fx[k]) */
/** every part's INIT (A.INIT) */
interface InitParts {
  song(): SongData;
  track(i: number): Track;
  pattern(name?: string, len?: number): Pattern;
  patch(): Patch;
  kit(): Patch[];
  op(): Operator;
  insert(): { type: string; p: number[]; rows?: string[]; mix: number; on?: number; mode?: number };
}

// ======================================================================= arrange.js
interface PatternAction { cmd:string; args:CommandArgs; label:string; icon:string; tip:string }
interface PatternPlaceItem { label:string; hint:string; cmd:string; args:CommandArgs; icon:string }
interface PatternPlace { k:number; name:string; first:number; last:number }
/** ARRANGE's parts the drawing reads (A.arrangeParts) */
interface ArrangeParts {
  eachHit(p:Pattern,drums:boolean,from:number,to:number,draw:(start:number,end:number,pitch:number,n:number)=>void):void;
  stepsPerBar(div?:number):number;
  /** the views: name, icon, tip */
  VIEWS: [string, string, string][];
  rnd(r: () => number, n: number): number;
  soundName(s: Song, t: number, v: number): string;
}

// ======================================================================= chords.js
/** a row of the chord library (A.chordLib): a caption, or a sequence (the song's genres' with their chords) */
interface ChordLibHead { head: string; tip: string }
interface ChordLibSeq { name: string; text: string; bars: number; chords?: BandSeqChord[]; genre?: string; head?: undefined; tip?: undefined }
type ChordLibRow = ChordLibHead | ChordLibSeq;
/** a tuning picker's choice */
interface TuningOpt { label: string; tip: string }

/** a clip: frames of indexes into a palette, run-length coded, base64; its card's fields */
interface VidClip {
  name: string; n: number; pal: number[]; data: string;
  note?: string; url?: string; title?: string; year?: string; cat?: string; licence?: string;
  /** PAINT's: a string a frame, in place of data; colour cycling's ranges */
  fd?: string[]; cycle?: VidCycle[]; beats?: number;
}
/** a range of a clip's palette turned round as it plays */
interface VidCycle { lo: number; hi: number; rate: number; beat: number; rev: number; on: number }
/** a film of the clip library (ui/clips/index.json), with the notes kept on this machine */
interface LibClip {
  id: string; name: string; file: string; frames?: number; fps?: number; title?: string; year?: number | string; licence?: string;
  item?: string; source?: string; note?: string; cat?: string; url?: string;
}
interface EffectDraft {
  design?:MicroProg; wave?:Float32Array[];
  bandMeter?:[number[],number[]]; bandPreview?:BandPreview; heardBand?:number;
  spectrum?:{hz:number; binHz:number; limit:number; levels:Float32Array};
  bpm:number; samplesPerBeat:number; scopeSamples:number; scopeMs?:number;
  src:string; base:Song; read:S88EffectRead; values:number[]; source:boolean; scroll:number;
  dry:Float32Array; note?:number; hold?:number; velocity?:number; side?:Float32Array|null; wet?:Float32Array[]; error?:string; hit:boolean; peak?:number;
}
interface VoicePrint {
  program:MicroProg; frames:Float32Array[];
}
interface VoiceDraft extends VoicePrint {
  scroll?:number;
  src:string; base:Song; source:boolean; result:SplResult;
}

// ======================================================================= desk.js: the MXA-88 desk
/** what an insert command addresses: a track's slots ({t, slot}), a GROUP's ({g, slot}) or a pad's one ({t, pad, slot 0}) */
interface InsWhere { t?: number; g?: number | null; pad?: number | null; loss?: number | null; slot?: number }
/** a pad's strip, every value filled in */
interface FullPadStrip { height?: number; spaceLfo?: SpaceLfo | null; level: number; pan: number; sends: number[]; sendPre: number[]; inserts: Insert[]; eq: EqSettings | null; depth?: number | null }
/** a KEY's choice: a track (-1 itself), a pad of it (-1 the whole track), its name */
interface KeyChoice { key: number; keyPad: number; label: string }
/** an EQ band: its key in the EQ, its short name, its name */
type EqBand = [string, string, string];
/** a strip's EQ, every band there */
type FullEq = ReturnType<S88Model['EQ_DEFAULTS']>;
/** a strip of a mix kept by A/B */
interface DeskMixTrack {
  level: number | undefined; pan: number | undefined; depth?: number | null; sends: number[]; sendPre: number[]; out: number; auxOut: number[]; phase: number; mute: number; solo: number;
  eq: EqSettings | null; inserts: Insert[]; joins?: LabJoin[]; strips: (PadStrip | null)[];
}
/** a mix, as A/B keeps it: every strip, the buses, the master section and level */
interface DeskMix { tracks: DeskMixTrack[]; buses: Bus[]; mix: Record<string, unknown>; stage?: any; master: number | undefined }
/** a command with a get of its own (C.get of one) */
type GettableCommand = CommandSpec & { get(ctx: CommandCtx, args: CommandArgs): unknown };
/** a get/run command bound for a bar (A.bindRun) */
type RunBinding = Pick<CommandBinding, 'cmd' | 'args' | 'tip' | 'get' | 'set' | 'dest'>;
/** the desk's parts the drawing reads (A.deskLo) */
interface DeskParts {
  EQ_DEF(): FullEq;
  busInputs(s:Song,g:number):{label:string;hint:string;icon:string;tip:string;cmd:string;args:{t:number;value:number}}[];
  EQ_ORDER: EqBand[];
  eqFmt(b: string): (v: number) => string;
  bindRun: S88AppApi['bindRun'];
}

// ======================================================================= mix.js: MIX
/** the master section as a song keeps it (song.mix), every value there */
type MixSettings = ReturnType<S88Model['MIX_DEFAULTS']> & ReturnType<S88Model['BUS_DEFAULTS']> & { eq?: EqSettings; [k: string]: unknown };
/** a switch of the master section */
type MixSwitch = 'monoBass' | 'comp' | 'bus' | 'limiter' | 'dither';
/** a change SMART MIX made to a strip (its EQ, an insert), with why */
interface SmartChange { what: string; text: string; why: string }
/** a track's row of SMART MIX's report */
interface SmartRow {
  t: number; role: string; before: number; after: number; lufs: number | null; dr: number | null; why?: string;
  eq?: SmartChange[]; ins?: SmartChange[];
}
/** a track's part of the engine's SMART MIX report (src/stellate88/SmartMix.h) */
interface EngineSmartTrack {
  t: number; role: string; levelBefore?: number; levelAfter?: number; loudness?: number; loudnessAfter?: number; dr?: number; why?: string;
  eq?: { what: string; to?: string | number; why: string; kept?: boolean }[];
  inserts?: { type: string; what: string; why: string }[];
}
/** the engine's SMART MIX report: each track's, the master's line, the EQ's notes */
interface EngineSmartReport { tracks?: EngineSmartTrack[]; master?: unknown; eq?: unknown }
/** the report as the panel shows it */
interface SmartReportView { rows: SmartRow[]; master: unknown; notes: unknown }
/** what SMART MIX did: its ops, its report; stub: the stand-in's (levels only) */
interface SmartMixResult { ops: Op[]; report: SmartRow[] | EngineSmartReport; stub?: boolean }
/** a route that went with its insert: which of the insert's settings it moved (part) */
type GoneRoute = Route & { part?: string; pad?: number };
/** what addressed an insert that left its track: lanes by the pattern they were in, routes by the drum, controllers by their number */
type InsertRefs = { lanes: { pattern: number; part: string; lane: Lane }[]; routes: GoneRoute[]; knobs: { cc: string; part: string }[] };
/** an insert's setting bound for a control (mixLo.ib) */
type InsertBinding = Pick<CommandBinding, 'cmd' | 'args' | 'set' | 'tip' | 'dest'> & { get: () => number };
/** MIX's parts the drawing reads (A.mixLo) */
interface MixParts {
  /** an insert's colour, and its short name */
  COL: Record<string, string>; SHORT: Record<string, string>;
  tg(c: CommandCtx, r: () => number): number;
  S: S88SchemaApi;
  ROLES(): string[];
  ROLE_SHORT: Record<string, string>;
  mixOf(s: Song): MixSettings;
  fxMove(s:Song,from:number,to:number):number[];
  fxRoute(s:Song,k:number):{to:number;label:string;feed:number;skip:boolean};
  /** the engine's MXA-88 status (M.status.mix) for a track or the master: its JSON, as the page reads it */
  mixStat(k: string, t?: number | null): any;
  dbf(v: number): string;
  ib<X extends object = {}>(id: string, args: CommandArgs, get: () => number, extra?: X): InsertBinding & X;
  full(c: CommandCtx, t: number): boolean;
  /** PDC (section 69): samples as ms ("2.7 MS"); a track's latency, a GROUP's, the output's whole (samples) */
  latMs(n: number): string; latOf(t: number): number; latGroup(g: number): number; latTotal(): number;
}

// ======================================================================= table.js: TABLE
/** a set's shape: [nx, ny, nz], frames = nx·ny·nz */
type TableDims = number[];
/** a point in a set, in lattice units: [x, y, z] */
type TablePoint = number[];
/** a leg of the automorph (a frame, to; or a point on a cube, x y z 0..127), or where it starts */
type MorphStage = Morph['stages'][number];
type MorphFrom = number | { x: number; y: number; z: number };
/** a TABLE operator's automorph as the page edits it (Morph, its from a frame or a point) */
type MorphEdit = Omit<Morph, 'from'> & { from: MorphFrom; mode?: string; env?: unknown; depth?: unknown; axis?: unknown };
/** a brush, a view of the set: their icons and tips */
interface TableTool { icon: string; tip: string }
interface TableView { label: string; icon: string; tip: string }
/** a frame's spectrum, harmonics 1 to 32: the centroid, the odd ones' share, the top's above the eighth, how many */
interface TableSpectrum { cen: number; odd: number; high: number; count: number }
/** the morph's path: its points (lattice units) and each leg's time */
interface MorphPath { pts: TablePoint[]; ms: number[] }
/** TABLE's parts the drawing reads (A.tableParts) */
interface TableParts {
  clamp(v: number, a: number, b: number): number;
  TOOLS: TableTool[]; SHAPES: Record<string, (i: number) => number>; VIEWS: TableView[]; LOOPS: string[];
  T: UiState['table'];
  sets(): TableSetView[];
  curOp(): Operator;
  isTableOp(op: Operator | null | undefined): boolean;
  dimsOf(set: TableSetView): TableDims;
  isCube(d: TableDims): boolean;
  axesOf(set: TableSetView): (string | null)[];
  axisName(set: TableSetView, a: number): string;
  fIndex(d: TableDims, i: number, j: number, k: number): number;
  fCoord(d: TableDims, f: number): TablePoint;
  corners(d: TableDims, X: number, Y: number, Z: number): Map<number, number>;
  waveAt(set: TableSetView, d: TableDims, X: number, Y: number, Z: number): Float32Array;
  basePos(op: Operator, d: TableDims): TablePoint;
  stagePoint(st: Partial<MorphStage>, d: TableDims): TablePoint;
  fromXYZ(m: MorphEdit, d: TableDims): number[];
  pathOf(op: Operator, d: TableDims): MorphPath | null;
  isAuto(m: MorphEdit | null | undefined): boolean;
  curSet(): TableSetView;
  playsSet(): boolean;
  morphOf(): MorphEdit | null;
  paint(buf: Float32Array, i0: number, v0: number, i1: number, v1: number): void;
  build(hs: number[]): Float32Array;
}

// ======================================================================= notes.js: NOTES
/** a lane's shape between its steps: its value at x (0..1) through a step held at cur, k the intensity 0..100 */
type LaneShapedAt = (shape: string, k0: number, prev: number, cur: number, next: number, next2: number, x: number) => number;
/** a mangle chain's place: the pattern's, or (op) an operator's */
interface MangleAt { op?: number }
/** a grid's rows, as a SUB's box reads them: the row's note from the top, where notes rise downward */
interface NoteRows { y0: number; rh: number; n: number; note(r: number): number | null | undefined; down: boolean }
/** a grid as a SUB's drag reads it: step 0's x, a step's width, its rows (null: the STEPS) */
interface NoteGeo { gx: number; sw: number; rows: NoteRows | null }
/** a drag on the roll, as the page keeps it: where a SUB's grab began, the band's corner, the moves so far */
interface NoteDrag { x0: number; y0: number; t0: number; mode?: string; bx?: number; by?: number; ds?: number; dn?: number; [k: string]: unknown }
/** what a SUB's drag wants: the box, and where it can go (null: nowhere) */
interface SubWant { want: SubRect; r: SubRect | null }
/** what the engine (or the sketch) makes of a pattern's mangles */
interface GhostState { key: string; notes: Note[] | null; pending: boolean }
/** NOTES's parts the drawing reads (A.notesParts) */
interface NotesParts {
  writtenNote(n: Note): Note;
  BLACK: number[];
  audition(n: number, v?: number): void;
  rnd(r: () => number, n: number): number;
  selKey(c: CommandCtx): string;
  sel(c?: CommandCtx): number[];
  SHAPES: string[];
  shapedAt: LaneShapedAt;
  heldVals(vals: number[], loop?:boolean): (number | null)[];
  mangleDsts(c: CommandCtx): string[];
  dstLabel(c: CommandCtx, dst: string | null | undefined): string;
  laneName(c: CommandCtx, j: number): string;
  onOp(a: MangleAt | null | undefined): boolean;
  ML(c: CommandCtx, a: MangleAt): Path;
  opOk(c: CommandCtx, a: MangleAt): boolean;
  mlist(c: CommandCtx, a: MangleAt): Mangle[];
  mmax(a: MangleAt): number;
  mmode(c: CommandCtx, a: MangleAt): number;
  at0(a: MangleAt): MangleAt;
  ghostNotes(t: number, p: number): Note[] | null;
  subsOf(c: CommandCtx): Sub[];
  subK(c: CommandCtx): number;
  LETTER(v: number): string;
  subName(k: number): string;
  SUB_TIP: string;
  playingVar(c: CommandCtx, k: number): number | null;
  topOf(c: CommandCtx): number;
  GRIP: RegExp;
  subWant(c: CommandCtx, k: number, part: string, d: NoteDrag, mx: number, my: number, geo: NoteGeo): SubWant;
  subGesture(c: CommandCtx, s0: number, s1: number, n0: number, n1: number, moved: boolean): unknown;
  grooveItems(): MenuItem[];
  boxStart(d: NoteDrag, mx: number, my: number): void;
  boxMove(d: NoteDrag, mx: number, my: number): void;
  selDrag(d: NoteDrag, ds: number, dn: number): void;
  rollProgression():Prog|undefined;
  chordRows(chords?:Chord[]):Set<number>;
  drawHint(pitches:number[]):string;
  drawPitches(root:number,mono:boolean):number[];
  rowsOf(p: { notes: Note[] },fold?:number,high?:number): number[] | null;
}

interface S88AppApi {
  /** notes that keep their rhythm and take a line's pitches (ui/os/app/notes.js) */
  shaped<R>(notes: Note[], line: [number, number][], put: (step: number, n: number) => R, only?: number[]): [number, R][];
  /** a set played by hand: what plays and what comes at the next bar (ui/os/app/live.js) */
  live: { recording(): number | null; over(): void; now(): Record<string, unknown> | null; list(): number[]; tick(bar?: number): boolean; clear(): void; sounds(bar?: number): number[]; state(t: number, i: number): string; own(i: number, t: number): number };
  /** a written piece, for the page that shows it (ui/os/app/score.js) */
  score: { about(s: Song, a: CommandArgs, other?: string): Record<string, unknown>; line(notes: Note[], x: Record<string, unknown>): string; write(s: Song, a: CommandArgs): Op[];
    /** the chord and style under each bar, or null */ base(s: Song, heardAt?: number): { styles: string[]; bars: { name: string; style: string }[]; near(b: number): { name: string; all: boolean }[] } | null };
  /** the page's automation, all of it at once: is any of it shown, and show it or put it away (ui/daw-tracks.js) */
  lanesSeen?: { any(): boolean; all(on: boolean): void };
  /** the kits that are open on the page, by track (ui/daw-tracks.js) */
  kitsSeen?: { open(t: number): boolean; set(t: number, on: boolean): void };
  /** the clip that was copied (S88Cells.kept) */
  clipKept?: any;
  recordings: { on(tr: Track | undefined): boolean; why(s: Song, q: number[], copy?: boolean): string; kept(s: Song, q: number[]): any; put(s: Song, list: number[][], more?: { t: number; clip: any; at: number }[]): { ops?: Op[]; why?: string } };
  /** what a room tries on a pattern before it is kept, and the notes by departure (os/app/audition.js) */
  audition: any;
  /** the note editor: how many pixels a step and a row are when nothing is set, and the least a step can be */
  rollFit: { x: number; y: number; least: number };
  /** the command that puts a value at a place in the song, and a change made by it (os/app/shell.js) */
  /** what clip.set takes: each setting's range, or how it is kept */
  sung: any; // (sung.js)
  CLIP_SETTINGS: Record<string, [number, number] | 'text' | 'word' | 'list'>;
  /** a page's loop of bars, for transport.loopBars: null ends it */
  barLoop: { on(): boolean; range(): { from: number, to: number }; set(loop: { from: number, to: number } | null, on?: boolean, forget?: boolean): void; part(): { from: number, to: number }; told(): void };
  /** notes recorded into a part that goes round (os/app/record-notes.js). round: the part, or -1 */
  /** whether the track whose input is asked for is still in front: a page puts it in before audio.input */ inputSeen?: (() => boolean) | null;
  /** the plug-ins that are being frozen, by where the host has them */ freezing: Set<string>;
  practice: { input: string; inputs: S88Device[]; heard(status: number, key: number, velocity: number, ms: number): void; lost(): void; changed(): void };
  notesTake: { on(): boolean; beginning(): boolean; counting(): { t: number; left: number; beat: number } | null; round(): number; begin(k: number, t: number, bars: number): Promise<boolean>; stopCount(): void; refusal(s: Song, k: number, t: number): string; told(): void };
  feel: { now(): { curves: FeelCurves }; on(): boolean };
  /** the song as a file, where a page makes its own: a floppy, the score that is open, or the project with its recordings */
  songFile?(kind: 'disk' | 'project' | 'score'): Promise<{ name: string; bytes: Uint8Array; mime: string } | null>;
  /** the page that can render a song, for song.export (ui/export-page.js) */
  noteFile: { names: RegExp; read(b: Uint8Array, name?: string): Promise<ScoreDoc>; can(a: CommandArgs): boolean; save(a: CommandArgs): { files: string[] } | Promise<{ files: string[] }> };
  exporter?: { plan(o: Record<string, unknown>): { error?: string }; run(o: Record<string, unknown>): Promise<unknown>; stop(): void; busy(): boolean }; lfoMoved(ops: Op[]): Op[]; envHeard(ops: Op[]): Op[]; sweepHeard(ops: Op[]): Op[]; editBy(ops: Op[], label: string, merge?: string | null, more?: { history?: boolean; played?: boolean; at?: FrontPlace }): boolean;
  // (notes.js)
  selectAfterEdit(c: CommandCtx, ops: Op[], after: number[], target?:number): Op[];
  copyCellNotes(c:CommandCtx,k:number,t:number,edit?:{field:'notes'|'subs';value:Note[]|Sub[];selection:number[]}):Op[];
  laneDstLabel(dst: string | null | undefined, c?: CommandCtx): string;
  laneDsts(c?: CommandCtx): string[];
  laneShapedAt: LaneShapedAt;
  laneShapeChoices: {label:string; icon:string; hint:string; tip:string}[];
  mangleChain(c?: CommandCtx | null, at?: MangleAt | null): Mangle[];
  mangleSetItems(at?: MangleAt): MenuItem[];
  noteDefs(list: CommandSpec[]): void;
  notesParts: NotesParts;
  /** the chord that an arpeggio at this step would play from pitch N up, and the name of the song's chord there */
  noteChordAt(s: number, n: number, c?: CommandCtx, heardAt?: number): { notes: number[]; name: string };
  /** what the commands that make something of notes take (ui/os/app/note-make.js) */
  noteMaking: { REACH: string[]; SHAPES: string[]; WAYS: string[] };
  variation(k:number|undefined,t:number):PatternPlaceItem|null;
  cellLoops(s:Song,k:number,t:number):Pick<MenuItem,'cmd'|'args'|'icon'|'label'|'hint'|'tip'>[];
  loopSpan(section:Section,div:number|undefined,length:number,play?:string):{len:number;steps:number;tail:number;summary:string};
  sectionCycle(s:Song,k:number,tracks?:number[]):{period:number;bars:number;aligned:boolean;label:string;tip:string}|null;
  sceneGuide(s:Song,k:number):{line:string,compact?:string,tip:string,action:MenuItem|null}|null;
  /** THE FORM (arrange.js): each scene a place (DENSITY, ENERGY, BRIGHTNESS, 0..127), the sections a path through them */
  formOf(s:Song):{at:number[][];places:{x:number;y:number;z:number;time:number}[];barMs:number;fmt:((v:number)=>string)[];parts:number};
  patternPlaces(s:Song,t:number,p:number):PatternPlace[];
  patternFocus(places:PatternPlace[],t:number,p:number):{origin?:PatternPlace;back?:PatternAction;reach?:string;copy?:PatternAction};
  placeItems(places:PatternPlace[],t:number,copy:boolean):PatternPlaceItem[];
  readNotes(notes:Note[],s:Song):string[];
  notesSel(c?: CommandCtx): number[];
  pasteStatus(c?:CommandCtx):string;
  subPosition(c: CommandCtx, k: number): {index:number;repeat:number;count:number} | null;
  drawings: DrawingStore;
  paint: PaintApi;
  /** SMART MIX's stand-in, for an engine without it: each track's level by its role */
  smartMixStub(song: Song): SmartMixResult;
  /** the genre SMART MIX mixes the song for, as the band's profile says */
  smartProfile(song: Song | null | undefined): BandSmartProfile | undefined;
  smartReport(rep: SmartRow[] | EngineSmartReport | null | undefined): SmartReportView;
  tableDims(set: TableSetView): TableDims;
  /** the path of the operator TABLE works on (the track's patch, or a drum kit's pad's) */
  tableOpPath(): Path;
  /** a track's first TABLE operator, or -1 */
  tableOpOf(t: number): number;
  tableParts: TableParts;
  // (desk.js)
  EQ_BANDS: EqBand[];
  /** a value command's binding for a get/run command, as the bars take it */
  bindRun<X extends object = {}>(id: string, args: CommandArgs, extra?: X): RunBinding & X;
  /** the strip MIX's insert panel edits: the track selected, or a bus or a pad picked on its strip */
  deskSel(): InsWhere;
  buses(): Bus[];
  /** whether what one bus plays or sends comes to another by any way */
  busReaches(s: Song, from: number, to: number): boolean;
  busName(s: Song, k: number): string;
  /** the first bus with an effect of a kind on it ('space', 'echo'), or -1 */
  busHolding(s: Song | null | undefined, kind: string): number;
  /** a bus holding one effect: a kind of effect, or a saved one */
  busWith(s: Song, o: { type?: string; preset?: Partial<PickRec>; name?: string }): Bus;
  /** ops that send a track to an effect: to the bus with it, or on a bus of its own */
  sentTo(s: Song, t: number, o: { type?: string; preset?: Partial<PickRec>; name?: string }, level: number): Op[];
  /** ops for the buses in a new order, or fewer: what names one follows */
  busesWent(s: Song, next: Bus[], map: (g: number) => number): Op[];
  trackListen(s: Song, tr: Track): {silent:boolean; label:string; reason:string};
  /** an insert the KEY is for: a COMPRESSOR or NOISE GATE's (keyed), or a VOCODER's */
  /** whether an SPL program can listen to one drum of a kit */
  programHearsPads: boolean;
  hasKey(it: { type: string } | null | undefined): boolean;
  insList(s: Song, a: InsWhere): Insert[];
  /** the first empty place in a list of inserts: an OFF, else past the last */
  insertFree(list: (Insert | null | undefined)[] | null | undefined): number;
  /** old gear as inserts, by id */
  AGING: { id: string; units: { type: string; mix: number; gain?: number; p: number[] }[] }[];
  /** ops that set some of the master's settings */
  mixOps(s: Song, some: Record<string, unknown>): Op[];
  /** how SMART MIX is to mix a song: its genre's */
  smartOpts(song: Song): any;
  reference?: { target: number | null };
  measureMix?(source: Song, signal: AbortSignal, progress?: (fraction: number) => void): Promise<any>;
  plainBus(name: string, g: number): boolean;
  insOps(s: Song, a: InsWhere, fn: (list: Insert[]) => Insert[]): Op[];
  versionOps(s: Song, a: InsWhere & { whole?: unknown }, version: any): Op[];
  compared: { at: { bar: number; secs: number } | null; says: string; watch(f: (says: string) => void): () => void };
  referenceMath?: any;
  give(name: string, bytes: Uint8Array, mime: string): boolean;
  /** words copied, and said so only when they were */
  /** what a command needs first that a drum cannot have: a track with notes, and some chosen */
  tuneNeeds(c: CommandCtx): [string, object] | null;
  /** a song made over, without what addressed effects that did not come along */
  freeRefs(s: Song): Song;
  copyText(text: string, done: string): Promise<false | { copied: number }>;
  effectIcon(program?: MicroProg | null): string;
  userInsert(song: Song, prog: number, defaults?: number[]): Insert;
  insModes(type: string | undefined): { label: string; group?: string; tip?: string }[];
  insOwner(c: CommandCtx, a: InsWhere): boolean;
  keyLabel(s:Song,it:Insert|undefined):string;
  keyOptions(s:Song,a:InsWhere):{label:string;icon:string;group?:string;hint?:string}[];
  activeKey(s:Song,it:Insert|undefined):boolean;
  keyCaption(s:Song,it:Insert):string;
  keySource():Insert|undefined;
  keyChoices(s: Song, a: InsWhere): KeyChoice[];
  keyIndex(s: Song, a: InsWhere, it: Insert | null | undefined): number;
  keyText(s: Song, it: Insert | null | undefined): string;
  keyed(it: { type: string } | null | undefined): boolean;
  padStrip(tr: Track | null | undefined, p: number): FullPadStrip;
  /** a key's remap when tracks are removed, moved or copied */
  removeDesignOps(song: Song, index: number): Op[];
  remapInserts(s: Song, change: (x: Insert) => Insert): Op[];
  remapKeys(s: Song, map: (t: number) => number): Op[];
  // (chords.js)
  /** the chord library: the song's genres' sequences first (captions between), then the general */
  chordVoicing(s:Song,ch:ChordLike,tones:ReturnType<S88Model['chordKeys']>):string[];
  chordFit(s:Song,ch:ChordLike):{notes:string;outside:string[];scale:string;detail:string;tones:ReturnType<S88Model['chordKeys']>};
  chordQualities(s:Song,ch:ChordLike):{label:string;group:string;hint:string;tip:string;name:string;firstGroup:boolean;outside:boolean}[];
  chordPalette(s:Song):{inKey:boolean;label:string;hint:string;tip:string;chord:Chord}[];
  chordAddItems(s:Song,p:number,i:number):({head:string}|{label:string;hint:string;tip:string;cmd:string;args:{p:number;i:number;chord:Chord}})[];
  chordLib(s: Song): ChordLibRow[];
  /** who follows the chords, said when one changes */
  followers(s: Song): string;
  importTuning(where: string): Promise<null>;
  /** the pitches people tune to: [note, hertz, why] */
  PITCHES: [number, number, string][]; keyMapText(s: SongData, tr?: Track | null): string; saidRef(r: { n: number; hz: number }): string;
  scalaText(t: Tuning | null | undefined): string;
  /** the sequence a scene plays */
  copyProg(s: Song, p: number): Prog;
  playingChord(p: number): number;
  /** notes heard for a moment on the chosen (or first) track that sounds: a chord edited, a note on VOICES pressed */
  hearNotes(notes: number[], s: Song): void; hearOn(t: number, notes: number[], ms: number, vel: number): void;
  /** LOOP: sequence p round and round on a keys sound of its own (the song, transport and undo untouched) */
  chordLoop: { start(p: number): boolean; stop(): boolean; on(): boolean; p(): number; at(): number };
  /** the scenes (names) that play sequence p */
  progScenes(s: Song, p: number): string[];
  progTargets(s: Song, p: number): { k: number; name: string; sections: number; on: boolean }[];
  /** WHO FOLLOWS: the pitched tracks, those that do not follow, how many do */
  followCount(s: Song): { pitched: number[]; off: number[]; following: number };
  /** every scale the song can be in (song.mode value i), the one it is in on */
  scaleList(s: KeyScale): { i: number; name: string; steps: number[]; notes: string; on: boolean; mode: boolean; tip: string }[];
  /** sequence p as an SPL program (use "songs": progression) */
  progScript(s: Song, p: number): string;
  /** SETS: the factory's groups (A.chordLib's), then the composer's own (kept across songs), each sequence's chords in s's key */
  chordSets(s: Song): { name: string; factory: boolean; tip: string; seqs: { name: string; text: string; lib: number; chords: Chord[] }[] }[];
  /** the rhythm cube's place nearest the row's hits (os/app/notes.js): DENSITY, SYNCOPATION, TURN 0..127, the steps missed, the row's steps and the row */
  rhythmPlace(c: CommandCtx, a: CommandArgs): { at: number[]; miss: number; n: number; row: number };
  rhythmRow(c: CommandCtx): { row: number; hits: number[]; n: number };
  progOfScene(s: Song, sc: Scene | null | undefined): Prog;
  /** which tuning choice is on: 0 none, a built-in's, or after them an imported one */
  tuningAt(t: Tuning | null | undefined): number;
  // theory.js: the theory shelf in the song
  scaleOps(c: CommandCtx, text: string): Op[]; untuned(s: Song): { t: number, why: string }[]; worldReady(): Promise<WorldThing[]>; worldKit(r: WorldThing): Patch[]; worldPattern(r: WorldThing): Pattern; worldNow(): ReturnType<S88WorldApi['now']>; worldSound(x: WorldThing): string; worldSings(name: string): boolean; worldSoft(name: string, more?: Record<string, unknown>): Patch | null; worldSong(x: WorldThing): Promise<Song>; worldExampleOps(s: Song, x: WorldThing): { ops: Op[]; t: number } | null;
  worldRhythmOps(s: Song, r: WorldThing, keepTempo?: boolean, made?: Note[]): { ops: Op[]; t: number } | null; worldScaleOps(s: Song, x: WorldThing, tuningOnly?: boolean): Op[];
  tuningOpts(t: Tuning | null | undefined, first?: TuningOpt | null): TuningOpt[];
  // (common.js)
  /** the pages' old names (and hash routes) */
  /** why a page is closed ('' open), by key */
  PAGE_NEEDS: Record<string, () => string>;
  U: UiState;
  add(p: ScreenPage): ScreenPage;
  addTrack(o?: NonNullable<Init>, how?: { label?: string; apart?: boolean }): void;
  canRedo(): boolean;
  canUndo(): boolean;
  chart(): TransportState;
  chordNotes(sym: string): number[];
  chords(): ChordBar[];
  commit(): void;
  dispatch(ops: Op[], label?: string): boolean;
  drum(): boolean;
  dupTrack(i: number): boolean;
  edited(): void;
  followEngine(): void;
  keyName(): string;
  maxTracks(): number;
  seatError(s: Song, mode?: number): string;
  mono(): boolean;
  moveTrack(from: number, to: number): boolean;
  noteName(n: number): string;
  page(key: string): ScreenPage | undefined;
  pageCmds(): void;
  pageWhy(key: string): string;
  pages: ScreenPage[];
  patternIndex(t:number): number;
  pattern(): Pattern;
  playStep(t: number): number | null;
  laneStep(t:number,lane?:Lane):number|null;
  playing(): boolean;
  tempoCell(): number | null;
  playingScene(): number;
  presetOps(cx: PresetContext, rec: PickRec): Op[];
  sayOnEdit(ops: Op[], message: string | (() => void)): Op[];
  /** lists of notes, each a new pattern of its track, that part K of the song plays (os/app/notes.js) */
  partNotes(s: Song, k: number, parts: any[], t: number, chords?: any[]): Op[];
  /** what a thing of the library does to the song (os/app/library-use.js) */
  libraryUse: { turn(): () => boolean; cancel(): void; can(e: any): boolean; put(e: any, t: number, k: number, current: () => boolean): Promise<{ ops: Op[]; said: string; hear?: number } | null>; made(e: any, as: any, t: number, add?: boolean): Op[] | boolean; part(t: number, i: any, p: number, whole?: ((item: any) => Promise<(s: any) => Op[]>) | null): Promise<(s: any) => Op[]>; whole: Record<string, (i: any) => any>; insert(i: any): Promise<any>; fx(i: any): Promise<any>; adds(s: any, t: number, list: any[]): Op[]; circuit(m: any, t: number, p?: any[]): (s: any) => Op[]; chainOf(i: any): Promise<any>; mine(id: string): boolean; forget(id: string): Promise<boolean> };
  /** the instrument last loaded from files, or what there is to choose from: its lines, the paths of the instruments in the folder, the one it was, and the layers it can be loaded in */
  instrument?: { lines: string[]; instruments: string[]; entry: string; layers: { label: string; summary: string; ok: boolean }[] };
  /** a sound file kept as a recording of the song: its number. It throws what is wrong with the file, in words */
  keepSound(f: File): Promise<number>;
  /** THE LIBRARY: the factory's drum patterns and its genres' themes, the themes in the song's key and scale */
  patternLibrary(): PickRec[];
  /** a pattern played once on a track's sound at the song's tempo (preset.hear), the one before stopped */
  hearPattern(t: number, p: { len: number; notes: { s: number; o?: number; n: number; l?: number; v?: number }[] }): void;
  hearStop(): void;
  // AUDITION (shell.js): the loop on the shown track, and everything heard stopped
  AUD_KINDS: string[];
  aud: { on: boolean; kind: number; where: string; gen: number; timers: ReturnType<typeof setTimeout>[]; held: [number, number, number][] };
  audPhrase(t: number, kind?: number): { len: number; notes: { s: number; n: number; v: number; l: number }[] };
  auditionLoop(on: boolean): void;
  /** what else is heard from a page of its own; watch: each frame */ auditions: { stop(): boolean; on(): boolean; watch(): void }[];
  auditionStop(hush?: boolean): boolean;
  auditioning(): boolean;
  auditionWatch(): void;
  presetPicker(cx?: PresetContext): PresetPick;
  /** what makes operator K one of this kind: its kind changed, or a plain sound of it where the sound is of another family */
  ofKind(c: CommandCtx, k: number, type: string): [string, CommandArgs];
  /** the factory patches' operators of a kind, as OPERATOR SOUNDS */
  opPresets(ty: string): PickRec[];
  /** the VID channel shown */
  vidSel(): number;
  ramp(param: number | string, value: number, smooth?: string | null, local?: RampLocal | null): void;
  removeTrack(i: number): boolean;
  replaceSong(json: string | RawSong, label?: string, opening?: boolean): boolean;
  resetHistory(): void;
  sectionAtBar(bar: number): number;
  sectionOfScene(i: number): number;
  /** why the song would not take these changes, '' when it would */
  songRefuses(c: CommandCtx, ops: Op[]): string;
  /** false when the song was refused: the one that was here stays, and songNo is why */
  setSong(json: string | RawSong, name?: string | null, o?: { opening?: boolean; label?: string; quiet?: boolean; beforeLoad?: (() => void) | undefined }): boolean;
  songNo: string;
  song(): Song;
  transport(ev: TransportEvent | TransportSimpleEvent): TransportState;
  arrangeParts: ArrangeParts;
  // (song.js)
  INIT: InitParts;
  /** a send slot set: the slot, and the chain's order with the reverbs last unless it was set by hand */
  /** the ops that make a track's inserts fn(list) */
  insertOps(t: number, fn: (list: Insert[]) => Insert[], s?: Song): Op[];
  /** the track of the one who sings the words, alone (-1: nobody) */
  leadVoice(s: Song): number;
  /** what makes room in the band for that voice; roles: each track's part in the mix */
  voiceRoomOps(s: Song, roles?: string[]): Op[];
  /** the kick of a song: the first drum track that has one, and which of its drums it is (os/app/mix.js) */
  kickOf(s: Song, but?: number): { key: number, keyPad: number } | null;
  /** the mix as it is now is A, unless two are being compared already (os/app/desk.js) */
  mixBegins(): void;
  redo(): string | null;
  undo(): string | null;
}

interface S88AppApi {
  transitionWindow(k:number,start?:number,draftOp?:string):{first:number;cue:number;span:number;lead:number;where:string;hear:{cmd:string;args:{bar:number};label:string;icon:string;tip:string}};
  transitionControls(k:number):{id:string;label:string;min:number;max:number;get:()=>number;set:(v:number)=>void;fmt:(v:number)=>string;tip:string}[];
  transitionChoices(k:number):{modes:TransitionChoice[];lengths:TransitionChoice[]};
  txIcon(mode: string): string;
  loopsWanted(): SongLoop[];
  sampleOp(): { base: Path; k: number; op: Operator; patch: Patch } | null;
  loopFind(data: ArrayLike<number>, start?: number, end?: number, count?: number): { start: number; end: number; score: number }[];
  VINTAGE: {
    INTERPS: { id: string; tip: string }[];
    CODECS: { id: string; tip: string }[];
    ERAS: { id: string; tip: string; interp: number; codec: number; bits: number; rate: number; law: number }[];
  };
}

interface TransitionChoice {cmd:string;args:CommandArgs;label:string;icon:string|null;on:boolean}
/** a rhythm cube choice (os/app/notes.js A.rhythmItems): a caption, or a command */
type RhythmItem = { head: string } | { label: string; hint: string; cmd: string; args: CommandArgs };
/** (os/app/stage.js) who stands where on the stage of the mix: docs/BANDSTAND.md */
interface StageStrip { t?: number; pad?: number; g?: number; v?: number }
interface SpaceLfo { shape: number; rate: number; sync: number; size: number; tilt: number; phase: number }
interface VoicePlace { x: number; height: number; depth: number; lfo?: SpaceLfo }
interface StageSettings { on: number; bus: number; size: number; walls: number; ear: number; mix: number; level?: number; aspect?: number }
interface S88AppApi { stage: { DEFAULTS: StageSettings; KEYS: string[]; PRESETS: Record<string, Partial<StageSettings>>; FRONT: number; LFO_DEF: SpaceLfo; lfoOf(q?: unknown): SpaceLfo; of(s?: Song): StageSettings; on(s?: Song): boolean; at(a: StageStrip, s?: Song): { x: number; depth: number } | null; at3d(a: StageStrip, s?: Song): { x: number; depth: number; height: number; lfo: SpaceLfo } | null;
  stands(a: StageStrip, s?: Song): boolean; strips(s?: Song): StageStrip[]; drums(s: Song, t: number): StageStrip[]; standing(s?: Song): StageStrip[]; whyNot(s: Song, a: StageStrip): string; pathOf(a: StageStrip): (string | number)[]; nameOf(s: Song, a: StageStrip): string;
  /** do they all make one movement, one after another? */ inCanon(a: StageStrip, s?: Song): boolean } }

interface DrawingSurface {width:number;height:number;buffer:Uint8Array;rgba:Uint8ClampedArray}
interface DrawingStore {
  picture(s:Song,slot:number,step:number,surface?:DrawingSurface):{px:Uint8ClampedArray;w:number;h:number;wide:number}|null;
  CW:number; CH:number; CLIP_RAM:number; CLIP_SLOTS:number; CLIP_FRAMES:number;
  FONTS:string[]; facesIn():string[];
  clips(s:Song): (VidClip|null)[];
  pictureName(s:Song,source?:string,limit?:number,kind?:string):string;
  nextPicture(s:Song):number;
  setOps(s:Song,path:Path,value:unknown):Op[];
  then(s:Song,ops:Op[],f:(s:Song)=>Op[]):Op[];
  clipOps(s:Song,slot:number,clip:VidClip|null):Op[];
  frameTo(px:Uint8Array):string;
  frameFrom(b64:string):Uint8Array;
  clipFrames(clip:VidClip|null):Uint8Array[]|null;
  clipBytes(s:Song):number;
}
