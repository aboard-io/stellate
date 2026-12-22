// app-b's members of the app (S88App) and the screen (S88V), for TypeScript's checker. Not loaded by the page.
// The members its files define: app/words.js, app/mod.js, app/driver.js, app/sound.js, app/vid.js, app/perform.js, app/shell.js, app/voice.js, app/files.js, app/band.js, app/audio.js, app/sample.js, app/genres.js, app/cube.js, app/budget.js, app/gm.js.
interface EffectTarget {where: InsWhere & {slot:number}; item: Insert; label:string}
interface S88AppApi {
  W: WordsApi; // (words.js)
  wordsParts: {
    W: WordsApi; clamp(v: number, a: number, b: number): number; localNote(n: Note): WordInfo; own(c: CommandCtx, i: number): string;
    sharedOf(c: CommandCtx, g: number[]): number; LH: number; allChosen(ed: KitEdit): boolean; SRC_SHORT: Record<string, string>;
  }; // (words.js)
  /** the destination a control bound to this command moves, or null */
  destFor(cmd: string, a?: CommandArgs): ModDest | null; // (mod.js)
  /** a destination as a person reads it */
  destLabel(id: string, t?: number | null, short?: boolean): string; // (mod.js)
  modLo: {
    GROUPS(): ModGroup[]; groupOf(m: Route): number; groupDests(g: number): string[]; assigned(m: Route | null | undefined): boolean;
    dstId(m: Partial<Route>): string; SRC_SHORT: string[]; GSHORT: Record<string, string>; NL(): number; NR(): number;
    stepsOf(L: Partial<Lfo>): number[]; divOf(L: Partial<Lfo>): number; unitOf(m: Partial<Route> | null | undefined): RouteUnit;
  }; // (mod.js)
  routeAmountText(m: Route): string; // (mod.js)
  /** the routes of the track's sound that move a destination: [route, its slot] */
  routesTo(dest: ModDest): [Route, number][]; // (mod.js)
  /** how far the routes to a destination move a value from v, within min..max; null when none does (mod.js) */
  modReach(dest: ModDest, v: number, min: number, max: number): [number, number] | null;
  destShown(id: string, t?: number): boolean; // (mod.js, spec 73)
  driverParts: {
    clamp(v: number, a: number, b: number): number; TABS: DriverTab[]; TNAME: string[]; TTIP: string[]; TCOL: string[]; RATES: string[]; OPN: string[];
    table(): DriverTable; DRIVES: Record<number, string[]>; drivable(pt: Partial<Patch>, tab: number, k: number): boolean; patchOf(c: CommandCtx): Partial<Patch>;
    selOf(c: CommandCtx, k: number): number; waveNames(c: CommandCtx): string[]; waveVals(c: CommandCtx): number[]; SHORTW: Record<string, string>;
    FLAGS: [string, number, string][]; fmtV(k: number, r: DriverRow): string; hex(n: number): string;
    sim(drv: Driver | null | undefined, pt: Partial<Patch> | null | undefined, n: number): DriverSim; spanOf(S: DriverSim, k: number): number;
    cursorOf(S: DriverSim, k: number, tick: number | null | undefined, span: number): number;
    segsOf(S: DriverSim, k: number, span: number): { row: number; t0: number; t1: number }[]; PD_FN: ((p: number) => number)[];
    firstOp(pt: Partial<Patch>, mask: number): Partial<Operator>; filterName(pt: Partial<Patch>): string; liveOf(c0: { drum: boolean }): number[] | null; tickMs(d: Driver): string;
  }; // (driver.js)
  chipParts: Record<string, any>; // (chip.js, section 63)
  pathParts: Record<string, any>; // (path.js, docs/CUBE.md part two)
  /** an operator's MANGLE tab: any operator that sounds, on a pitched track */
  opChainOk(c: CommandCtx, k: number): boolean; // (sound.js)
  opTabOf(c: CommandCtx, k: number): 'MANGLE' | 'SOUND'; // (sound.js)
  popToggle(id: string): void; // (sound.js)
  /** a SAMPLE operator's ROOT as it plays: its own, or the sample's */
  sampleRoot(op: Operator | null | undefined): number; // (sound.js)
  sliceIndex(op: Operator): number; // (sound.js)
  sliceOpts(op: Operator | null | undefined): string[]; // (sound.js)
  soundLo: { OPF: Record<string, SoundField>; ENVF: Record<string, SoundField>; PF: Record<string, SoundField>; OPN: string[] }; // (sound.js)
  /** operator k of the sound in front */
  soundOp(c: CommandCtx, k: number): Operator; // (sound.js)
  /** (57.9) the operator sound an operator was last loaded from ('' none), and its shape: the radar's ghost (sound.js) */
  opFromSet(k: number, name: string): void; opRef(k: number): { name: string, op: Partial<Operator> };
  opUnison(op: Partial<Operator> | null | undefined): boolean; // (sound.js: UNISON, SPRD and CHORUS, spec 57.2)
  soundParts: {
    OPN: string[]; clamp(v: number, a: number, b: number): number; rnd(r: () => number, n: number): number; PP(c: CommandCtx): Path;
    opOf(c: CommandCtx, k: number): Operator; chainOk(c: CommandCtx, k: number): boolean; tabOf(c: CommandCtx, k: number): 'MANGLE' | 'SOUND';
    OPF: Record<string, SoundField>; ENVF: Record<string, SoundField>; f(T: Record<string, SoundField>, key: string): SoundField;
    opBind<X extends object = {}>(k: number, key: string, extra?: X): SoundBind & X;
    envBind<X extends object = {}>(where: string, k: number, key: string, extra?: X): SoundBind & { lw: number } & X;
    pBind<X extends object = {}>(key: string, extra?: X): SoundBind & X;
    MORPH_MODES: string[]; AXES: string[]; morphMode(op: Partial<Operator> | null | undefined): number;
    tableSetOf(op: Partial<Operator>): TableSetView | null; morphEnvOf(op: Partial<Operator>): { env: Env; depth: number; axis: number };
    axisDrivers(pt: Patch, k: number): string[]; ENV_HANDLES: string[][];
  }; // (sound.js)
  /** the sound in front's path: the track's patch, or on a drum track the selected pad's */
  soundPath(c: CommandCtx): Path; // (sound.js)
  /** an OSC's waves for a menu, by family */
  waveItems(k: number, op: Operator): MenuItem[]; // (sound.js)
  vidParts: {
    barField(k:number):{min:number;max:number;pixelsPerStep:number;get:()=>number;set:(v:number)=>void};
    vid: VidApi; rnd(r: () => number, n: number): number; CH: number[]; NV: number; chGen(c: CommandCtx, r: () => number): CommandArgs; nth(a: CommandArgs): string;
    flip(id: string, key: string, label: string, icon: string, tip: string): CommandSpec;
    choice(id: string, key: string, label: string, list: string[], tip: string): CommandSpec;
    cueGen(f: (c: CommandCtx, r: () => number) => CommandArgs): (c: CommandCtx, r: () => number) => CommandArgs | null;
    cueChoice(id: string, key: keyof VidCue, label: string, list: string[], tip: string, map?: boolean): CommandSpec;
    NUMS: VidNumSpec[]; SLOTS: number[];
    clipText(id: string, key: keyof VidClip, label: string, tip: string): CommandSpec; libText(id: string, key: keyof LibClip, label: string, tip: string): CommandSpec;
    slotName(s: Song, k: number): string; selects(ds: CommandSpec[]): CommandSpec[];
    bind<X extends object = {}>(id: string, args: CommandArgs, extra?: X): CommandBinding & X; CHCOL: string[];
  }; // (vid.js)
  /** track.eq's defaults, 0..127 each */
  EQ_DEF: Required<Omit<EqSettings, 'cut'>>; // (perform.js)
  PERF: PerfDef[]; // (perform.js)
  PERF_BH: number; // (perform.js)
  PERF_COLS: number; // (perform.js)
  PERF_HEAD: number; // (perform.js)
  /** which bars a PERFORM row shows: [name, the controls' k, tip] */
  PERF_SETS: [string, string[], string][]; // (perform.js)
  PERF_W: number; // (perform.js)
  /** SMOOTH as a length in steps */
  SMOOTH_STEPS: Record<string, number>; // (perform.js)
  perfCtl(t: number, k: string): PerfCtl | null; // (perform.js)
  perfCtlMaster(k: string): PerfCtl | null; // (perform.js)
  /** the controls a PERFORM row shows now */
  perfKeys(): string[]; // (perform.js)
  /** the recorded lanes of a track's current pattern a perform control writes */
  perfLanes(t: number): number[]; // (perform.js)
  perfRowH(ti: number, base: number): number; // (perform.js)
  perfSlides(): boolean; // (perform.js)
  perfValue(t: number, k: string): number; // (perform.js)
  performParts: {
    rnd(r: () => number, n: number): number; PERF: PerfDef[]; MASTER: { k: string; name: string; col: string }[];
    REMIX: [string, string, string, string][]; SLICES: string[]; LENS: string[]; LEN_BARS: number[]; RX(): RemixUi; remixStop(): void; rxRunning(): boolean; rxState(): { f: number; text: string; armed: boolean; tip: string };
    smoothNow(): string; ctl(t: number, k: string): PerfCtl | null; ctlMaster(k: string): PerfCtl | null; valueOf(c: PerfCtl): number;
    setOps(c: PerfCtl, v: number): Op[]; PLAYS: string[]; heard(mo: MotionUi, to: number, sm: string, play: string): [number, number][];
    recordLane(t: number, dst: string, mo: { pts: [number, number][]; step0: number }, q: { min: number; max: number }, play: string): Op[];
    okTrack(c: CommandCtx, a: CommandArgs): boolean; curPat(c: CommandCtx, t: number): Pattern | null;
  }; // (perform.js)
  /** where a row's controls of height bh sit */
  rowFoot(y: number, rowH: number, bh: number): number; // (perform.js)
  FOLLOWS: string[]; // (shell.js)
  FOLLOW_SHORT: string[]; // (shell.js)
  FOLLOW_TIP: string[]; // (shell.js)
  addTrackItems(): MenuItem[]; // (shell.js)
  /** what went wrong drawing, for the tests */
  errors: string[]; // (shell.js)
  /** the song out as a floppy PNG: its bytes, null when it failed */
  exportSong(): Promise<Uint8Array | null>; // (shell.js)
  followItems(t: number): MenuItem[]; // (shell.js)
  /** a pad of a DRUMS track muted (padMute) or soloed (padSolo) live */
  padBit(tr: Track | null | undefined, key: 'padMute' | 'padSolo', k: number): boolean; // (shell.js)
  /** a pad silent now (muted, or another soloed) */
  padMix(tr: Track, k: number): {mute:boolean,solo:boolean,off:boolean,status:string,icon:string|null};
  padOff(tr: Track | undefined, k: number): boolean; // (shell.js)
  perf: ScreenPerf; // (shell.js)
  shellParts: {
    ROW1: number; ROW2: number; chart(): TransportState; sceneName(i: number): string; QW: string;
    Z: ZoomState; zTwo(): { mx: number; my: number; d: number }; zBusy(e: PointerEvent): boolean; second(e: PointerEvent): boolean;
    Bt: BootLog; GUARD_MS: number;
  }; // (shell.js)
  songMenu(): MenuItem[]; // (shell.js)
  /** the pitched tracks that do not follow the chords */
  unfollowing(s: Song): number[]; // (shell.js)
  zoom: ZoomState; // (shell.js)
  /** the neutral tract's areas, glottis to lips (44 points, cm2) */
  TRACT_REST: number[]; // (voice.js)
  /** the vowels' places in the square, 0..127 a side */
  VOWEL_SQUARE: { k: string; x: number; y: number }[]; // (voice.js)
  /** the tract's centre line, glottis to lips, and its normals */
  tractLine(): { x: number; y: number; nx: number; ny: number }[]; // (voice.js)
  /** the tract the engine sings now (at rest: TRACT_REST) */
  tractQ(area: number[]): [number, number];
  squareNow(): { x: number; y: number } | null;
  wordAt(line: string, track: number): number;
  SUNG_CUBE: { axes: string[]; notes: number[]; vowels: string[]; efforts: string[] };
  cubeVowel(q1: number, q2: number): number;
  cubeRegister(m: number): number;
  cubeNow(): { x: number; y: number; z: number; note: number | null; live: boolean };
  tractNow(): number[]; // (voice.js)
  voiceParts: {
    sp(key: string, extra?: Partial<NonNullable<CommandSpec['value']>>): { path(c: CommandCtx): Path } & Partial<NonNullable<CommandSpec['value']>>;
    ENG_SHORT: string[]; GLOTTIS: string[];
    isPath(m: { stages?: { x?: number; y?: number }[] } | null | undefined): m is VoicePath;
    SQ: { aim: boolean }; VELUM_AT: number;
  }; // (voice.js)
  /** the operator shown the width of all four in SOUND, -1 none */
  voiceWideOp(pt: Patch): number; // (voice.js)
  /** a path's edits for K.cube (path.js) */
  cubePathEdit(n: number): CubePathEdit;
  /** the song's PATHS library (os/app/path.js), the path chosen in it (-1 none), and a path's maths */
  pathLib(): LibPath[];
  pathSel(): number;
  pathMath: any;
  /** a path's tools (SLOWER, FASTER, SMOOTH, SIMPLER, EVEN), their command and how long a round is said; null: no such path */
  pathTools(at: { i?: number; n?: number }): { cmd: string; args: CommandArgs; hows: string[]; said: string; places: number; items: { cmd: string; args: CommandArgs }[] } | null;
  voiceOpK(c: CommandCtx): number; // (voice.js: the VOICE operator the pages edit)
  voiceK(): number;
  voiceOf(o: Partial<Operator> | null | undefined): VoiceValues; // (voice.js: its own voice, or its type's)
  VOICE_FIELDS: string[]; // (voice.js: THE VOICE's values, in order)
  hasVoice(c: CommandCtx): boolean; // (voice.js: the sound has a VOICE operator)
  voiceItems(): MenuItem[]; // (voice.js: the VOICES menu)
  /** a song saved since the disk box last asked */
  filesDirty: boolean; // (files.js)
  filesParts: FilesParts; // (files.js)
  filesRefresh(): void; // (files.js)
  bandParts: BandParts; // (band.js)
  /** a song made: COMPOSE steps aside for ARRANGE */
  toArrange(): void; // (band.js)
  AUDIO_CLIPF: Record<string, AudioClipField>; // (audio.js)
  AUDIO_FX: string[]; // (audio.js)
  AUDIO_WINDOWS: string[]; // (audio.js)
  AUDIO_TOOLS: AudioTool[]; // (audio.js)
  /** the takes no song in the history points at, let go */
  audioGc(): void; // (audio.js)
  audioParts: {
    rateOf(cl: { media: number } | null | undefined): number; TOOLS: AudioTool[]; FX_SRC: string[]; st(): UiState['audio']; takeOf(id: number): Take | undefined;
    fmtStep(v: number): string; fmtSecs(f: number, rate: number): string; CLIPF: Record<string, AudioClipField>;
    peaksOf(id: number, from: number, to: number, cols: number): number[] | null;
  }; // (audio.js)
  audioPeaksOf(id: number, from: number, to: number, cols: number): number[] | null; // (audio.js)
  /** a clip's length on the song, in sixteenths */
  clipSteps(cl: AudioClip, bpm: number): number; // (audio.js)
  fmtTakeLen(f: number, rate: number): string; // (audio.js)
  CHOP_BY: ChopBy[]; // (sample.js)
  sampleParts: {
    peakOf(i: number, cols: number): SamplePeaks | null; listNow(): SampleGroup[]; zoneFor(g: SampleGroup, note: number): number;
    audition(g: SampleGroup): void; CHOP_BY: ChopBy[];
  }; // (sample.js)
  /** the zone the waveform shows (and CHOP chops), -1 none */
  sampleZoneShown(): number; // (sample.js)
  useSample(g: SampleGroup | null | undefined): boolean; // (sample.js)
  /** a sample's loop as this song plays it: a library sample's moved one (song.sampleLoops, 62.5), else its own; -1 none */
  sampleLoopOf(s: { name?: string; user?: boolean; loop?: number | null; loopEnd?: number | null } | null | undefined): { loop: number; loopEnd: number }; // (sample.js)
  band: BandList; // (genres.js)
  bandBuild(name: string): Promise<void>; // (genres.js)
  bandMake(name: string, seed: number, lesson?: boolean): Promise<SongData>; // (genres.js)
  genreParts: { GS: GenreList; genres(): GenreRow[]; genreRec(name: string): GenreRow | null; famCol(f: string): string }; // (genres.js)
  /** a cube being made (RESAMPLE TO CUBE) */
  cubeBusy: boolean; // (cube.js)
  cubeName(song: CubeSong, base: string | null | undefined): string; // (cube.js)
  cubeOps(s: Song, id: number, name: string, src: number | null): Op[]; // (cube.js)
  isResynth(o: Operator | null | undefined): boolean; // (sound.js, 57.8: ADD on RESYNTH)
  rsPeak(rs: Resynth, h: number): number;
  cubePatch(name: string): Patch; // (cube.js)
  budget(): BudgetNow; // (budget.js)
  budgetAsk(): void; // (budget.js)
  limitsAsBefore(): void; // (limits.js)
  mpe: { lower: number; upper: number; bend: number; masterBend: number }; // (mpe.js)
  mpeSet(o: Partial<{ lower: number; upper: number; bend: number; masterBend: number }>): void; // (mpe.js)
  budgetParts: { MB(b: number): string }; // (budget.js)
  budgetRaw(): Partial<EngineBudget>; // (budget.js)
  patchCost(p: Partial<Patch> | null | undefined): number; // (budget.js)
  stealFlash(t: number): boolean; // (budget.js)
}
interface S88ScreenApi {
}

/** what the table pickers read of a song with cubes (cube.js: D.tableSets) */
interface CubeSong { tables?: { name: string; frames: string[] }[]; cubes?: { name: string; media: number }[] }
/** the ISD-88's budget now (A.budget): slots in use and the pool, the memory used and there */
interface BudgetNow { slots: number; pool: number; expanded: boolean; rom: number; romUsed: number; ram: number; ramUsed: number; disk: number; diskUsed: number }

/** the composer (M.band), or the stub without it (L.band) */
type BandOrStub = Partial<BandApi> & Pick<BandApi, 'genres' | 'genre' | 'build' | 'parseTheme' | 'themeText'> & { stub?: boolean };
/** a genre as COMPOSE lists it: the composer's row over ui/genres.json's (genres.js) */
interface GenreRow {
  study?: boolean; hands?: boolean; related?: string; references?: string[]; title?: string; author?: string; instrument?: string; listen?: string; returnCue?: string;
  score?: string; tags?: string[]; meter?: string; practice?: string; tuning?: Tuning;
  tradition?: string; subj?: string; scale?: string; melody?: string;
  code?: string;
  name: string; family: string; place?: string; year?: number | number[]; bpm?: number; mode?: string; swing?: number; key?: number;
  parent?: unknown; plan?: string; tag?: string; sounds?: string[]; band?: Record<string, unknown>;
}
/** a column of COMPOSE's list: its header, the field it shows, its share of the width */
type GenreCol = [string, 'name' | 'year' | 'place' | 'family' | 'bpm' | 'mode', number];
/** COMPOSE's list (genres.js GS): the last made, the families, by name, ui/genres.json's */
interface GenreList {
  G0: { src: GenreRow[]; n: number; list: GenreRow[]; f: GenreRow[] | null } | null;
  famList: string[]; famIdx: Record<string, number>; byName: Map<string, GenreRow>; fileGenres: GenreRow[] | null;
}
/** COMPOSE's logic (band.js) */
interface BandParts {
  bandApi(): BandOrStub;
  rnd(r: () => number, n: number): number;
  clamp(v: number, a: number, b: number): number;
  ROLES: string[]; FAM_COL: string[]; AMOUNTS: number[]; recCache: Map<string, GenreRow>;
  bandOf(rec: GenreRow | null | undefined): string[];
  aboutOf(rec: GenreRow | null | undefined): string;
  select(name: string): void;
  amount(): number;
  LENGTHS: string[];
  bandMembers(): number[];
  bandLength(): string;
  buildOpts(): { members: number[]; whole: boolean; bars: number | undefined; lyric: string | undefined };
  lastStep(): string | null;
  COLS: GenreCol[];
  yearOf(g: GenreRow): number | null;
  yearText(g: GenreRow): string;
  era(y: number | null): string;
  shownOf(list: GenreRow[]): GenreRow[];
  names(a: string[]): string;
  line(head: string, parts: string[]): string;
  tell(s: string): void;
  smartMixBuilt<S extends SongData>(song: S, genre: string): Promise<S>;
  serial<T>(f: () => T | PromiseLike<T>): Promise<T>;
  mixIn(name: string): Promise<void>;
  undo(): void;
  pickArgs(c: CommandCtx, r: () => number): { name: string } | null;
}
/** what COMPOSE's page reads (A.band, genres.js) */
interface BandLineup {
  players: { name: string; sound: string; role: number }[];
  notice: string;
  ready?: Promise<void>;
}
interface BandList {
  compare(before: SongData, after: SongData): BandSeedDifference | null;
  lineup(rec: GenreRow): BandLineup;
  genres(): GenreRow[]; shownOf(list: GenreRow[]): GenreRow[]; COLS: GenreCol[]; famCol(f: string): string;
  genreRec(name: string): GenreRow | null; select(name: string): void; ROLES: string[]; AMOUNTS: number[]; amount(): number;
  aboutOf(rec: GenreRow | null | undefined): string; bandOf(rec: GenreRow | null | undefined): string[]; lastStep(): string | null;
  LENGTHS: string[]; bandMembers(): number[]; bandLength(): string; yearText(g: GenreRow): string;
}
/** a waveform's peaks (sample.js): low and high per column, len the sample's length when made */
type SamplePeaks = Float32Array & { len?: number };
/** a way CHOP cuts (A.CHOP_BY): at the transients, a slice every n sixteenths, or into equal parts */
interface ChopBy { id: string; tip: string; n?: number; parts?: number }
/** a FILES tab (files.js TABS) */
interface FilesTab { label: string; icon: string; tip: string }
/** a disk in the disk box: the empty song, one saved (its PNG), or a demo (its file and tempo) */
interface DiskItem { kind: 'new' | 'saved' | 'demo'; name: string; sub: string; png?: string; file?: string; bpm?: number; needs?: string }
/** a demo's facts for its disk: its tempo, its genre and the genre's family */
interface DiskFacts { bpm?: number; genre?: string; family?: string }
/** an INIT of a part of the song: its name, icon, tip, and what it does (ops, or the song replaced) */
type FilesInit = [string, string, string, () => Op[] | void];
/** what FILES' page reads (files.js) */
interface FilesParts {
  TABS: (FilesTab | null)[]; tabOf(): number; KINDS: [string, string, string][]; images: Map<string, HTMLImageElement>;
  rnd(r: () => number, n: number): number; factsOf(it: DiskItem): DiskFacts;
  allOf(kind: string): (PresetRec & { src?: string })[]; catOf(p: PresetRec): string; shownPresets(): (PresetRec & { src?: string })[];
  diskItems(): DiskItem[]; songsListed(): SongIndexEntry[]; INITS(): FilesInit[]; shelves(items: DiskItem[], cols: number): { name: string; items: DiskItem[] }[];
  loadArgs(kind: string, p: { name: string }): { for: string; name: string; pad?: number }; load(kind: string, p: { name: string }): void;
}
/** a clip of an AUDIO track (track.clips): its take (media), where (at, sixteenths), its trim (from, len frames; 0 the
 *  whole take), loops, fades (frames), gain (dB), lock (1: its bars kept at any tempo, at its bpm) */
interface AudioClip {
  media: number; at?: number; from?: number; len?: number; loops?: number; fadeIn?: number; fadeOut?: number; gain?: number; lock?: number; bpm?: number;
  mute?: number; rev?: number; pitch?: number; curve?: number; mode?: string; marks?: number[][]; hits?: number[]; passes?: number[]; name?: string; comp?: string;
}
/** a clip's field as AUDIO shows it: [label, min, max, default, step, tip] */
type AudioClipField = [string, number, number, number, number, string];
/** a tool of the take editor (A.AUDIO_TOOLS): the engine's name for it; sel: it needs a selection */
interface AudioTool { op: string; icon: string; sel?: boolean; tip: string | (() => string) }
/** a path through the vowel square (a VOICE operator's morph): from a point, through points 0..127 a side */
interface VoicePath { on: number; from: { x: number; y: number; z: number }; stages: { x?: number; y?: number; z?: number; time: number; sync: number }[]; loop: number }
/** a song as the engine's adoptFollow gives it back (shell.js): each track's follow and notes ([s, n, ...] or a note), the sequences' home chords */
interface AdoptedSong {
  tracks?: ({ follow?: string; patterns?: { notes?: (Note | number[] | null)[] }[] } | null)[];
  progs?: ({ home?: Chord | null } | null)[];
}
/** the screen's drawing, timed (A.perf, shell/main.js): this second's frames and ms, and the last second's */
interface ScreenPerf {
  t0: number; frames: number; draw: number; vid: number; peak: number;
  last: { fps: number; draw: number; vid: number; peak: number; busy: number } | null;
}
/** two fingers zooming the screen (A.zoom, shell/main.js): the scale and offset, the fingers down, the gesture */
interface ZoomState {
  s: number; x: number; y: number; t: Map<number, { x: number; y: number }>;
  g: { s0: number; d0: number; L0: number; T0: number; w: number; h: number; ux: number; uy: number } | null;
  lock: boolean;
  /** (set by shell/main.js) back to fitting the window; the song's history before the first finger */
  reset?: () => void; h0?: number;
}
/** a PERFORM control (A.PERF): k its perform id (M.paramIndex's key), the lane it writes (M.LANES' id), a short name;
 *  mid: zero (or flat) in the middle; eq: track.eq's field (its range and default set from EQ_DEF) */
interface PerfDef {
  k: string; name: string; short: string; lane: string; tip: string; min?: number; max?: number; def?: number; mid?: number;
  eq?: 'low' | 'mid' | 'midF' | 'high';
}
/** a control of a track (A.perfCtl) or the master's (A.perfCtlMaster): where it lives, its range, its host parameter
 *  (or -1) and its key in the gestures' state */
interface PerfCtl {
  P: PerfDef | { k: string; lane: null }; t: number | null; i: number; key: number | string; path: Path; min: number; max: number; def: number | undefined;
}
/** a field of SOUND (sound.js OPF, ENVF, PF): [label, min, max, default, format (null: the number), tip] */
type SoundField = [string, number, number, number, ((v: number) => string) | null, string];
/** a SOUND field's binding (opBind, envBind, pBind): the command's, with the field's label, range, default and format */
type SoundBind = Omit<CommandBinding, 'label' | 'min' | 'max' | 'def' | 'fmt'> & { label: string; min: number; max: number; def: number; fmt: ((v: number) => string) | null };
/** what a control moves (A.destFor): a destination (M.DESTS' id) on a track */
interface ModDest { id: string; t: number }
/** a table of the sound driver (patch.drv) */
type DriverTab = 'arp' | 'wave' | 'pulse' | 'filter';
/** a row of a driver's table: ticks, c (0 a row, 1 LOOP to v, 2 END), mode, value, wave flags, resonance (-1 keep) */
type DriverRow = DriverTable['rows'][number];
/** the driver run on the screen (driver.js sim), tick by tick: each table's row, where it entered rows, looped and ended */
interface DriverSim {
  ticks: { row: number[]; arp: number; wave: number; flags: number; pw: number; cut: number; res: number }[];
  enter: { tick: number; row: number }[][]; loops: { tick: number; from: number; to: number }[][]; end: number[]; cut0: number;
}
/** a VID number's command: its range, and how its number reads, for the page's fields (vid.js) */
type VidNumSpec = CommandSpec & { fmt?: (v: number) => string };
/** what a note sings, as the engine says (W.notes): its text, kind (0 sings, 1 carries the vowel on, 2 a breath), sounds,
 *  where they came from, the word and its sounds, onset (ms), stress, how early its consonants come, the phones; from:
 *  the note of the track it borrows from */
interface WordInfo {
  w: string; kind: number; ph: string; src: string; unknown: boolean; word: string; wph: string; onset: number; stress: number; lead: number;
  ev: (string | number)[][]; from?: number;
}
/** a syllable typed (W.split): its text, its sounds, the word it is of */
interface WordSyl { w: string; ph?: string; word?: string }
/** a word's sounds (W.pron): as sung here, where from, the dictionary's others, its rules */
interface WordPron { word: string; ph: string; src: string; alts: string[]; rules: string }
/** WORDS, the lyrics over the notes (A.W: os/app/words.js; the drawing's part os/hires/words.js) */
interface WordsApi {
  LANGS: string[]; LANG_NAMES: string[]; SRC: Record<string, string>; EDIT: string;
  ver(): number; lang(tr: Track | null | undefined): string; sings(tr: Track | null | undefined): boolean;
  text(n: Partial<Note> | null | undefined): string; kindOf(n: Partial<Note>): number;
  notes(t: number, p: number): WordInfo[];
  split(text: string, lang: string): WordSyl[]; splitNow(text: string, lang: string): Promise<WordSyl[]>;
  pron(word: string, lang: string): WordPron;
  onsets(pat: Pattern, only?: number[] | null): number[][]; lineText(pat: Pattern, groups: number[][]): string;
  write(c: CommandCtx, idxs: number[], syl: (Partial<WordSyl> | null | undefined)[]): Op[]; retype(c: CommandCtx, i: number, value: unknown): Op[];
  target(c: CommandCtx, i: number): number; labels(c: CommandCtx): WordLabel[]; shows(tr: Track | null | undefined): boolean;
  put(i: number, v: unknown): void; menuItems(c: CommandCtx): MenuItem[]; pronItems(c: CommandCtx, word: string, x: Partial<WordInfo>): MenuItem[];
  label(c: CommandCtx, i: number): string; summary(tr: Track): string;
  // (os/hires/words.js)
  openLyric(c0?: CommandCtx | null): void; rollWords(c: CommandCtx, g: WordsRollGrid): void; editing(): boolean;
  startEdit(i: number, sess?: number): boolean; bar(x: number, y: number, w: number): number;
}
interface S88AppApi {
  // (design.js: DESIGN, section 49)
  /** why a NET patch cannot be put on an operator, or '' */
  netIssue(d: any): string;
  /** the design tools, in the order the page shows them; ready is false for those still to come */
  DESIGN_TOOLS: { name: string; icon: string; ready: boolean; about: string }[];
  /** the factory patches NEW starts from */
  DESIGN_FACTORY: { name:string; about:string; knobs:string[]; nodes:unknown[][]; wires:unknown[][]; defaults?:number[] }[];
  studioPatches: Record<string,S88AppApi['STUDIOS'][number]['tools'][number]>;
  STUDIOS: { id:string; name: string; short: string; about: string; tools: { name: string; tip: string; about: string; knobs: string[]; defaults: number[]; nodes: [string, string, number, number, Record<string, number>][]; wires: [string, string | number, string, string | number][] }[]; keys: { name: string; tip: string; about: string; ops: (group: string) => [string, CommandArgs][] }[]; pieces: { name: string; file: string; about: string }[] }[]; studioGraph(f: S88AppApi['STUDIOS'][number]['tools'][number]): MicroGraph; // (THE STUDIOS, os/app/studios.js)
  tapeDuration(where:InsWhere):number|null;
  tapeLengths():number[];
  tapeTimes:Record<string,number>;
  studioOn(a: CommandArgs): boolean; // (a studio tool on the track: its button lit)
  DESIGN_MACHINE: { name: string; about: string; ported: boolean }[];
  /** the node kinds ADD A NODE offers (S88Micro.NODES but IN and OUT) */
  /** the node kinds ADD A NODE offers the tool open */
  designNodeTypes(): string[];
  /** your blocks (roadmap 4): sound designs saved as one */
  designBlocks(): { name: string; about?: string; graph: MicroGraph; defaults?: number[] }[];
  /** (SPL, 53) the script run: one undo step, its output and its failing line kept in U.spl */
  panelItems(): MenuItem[];
  hasPanel(): boolean;
  panelControl(key:string,scene?:boolean): ScriptWidget | undefined;
  panelButtons:Record<string,string>;
  checkControls(widgets:ScriptWidget[],picture:boolean,origins?:WeakMap<object,number>):number;
  refreshPicture(draft:PictureDraft):Promise<void>;
  showTouchPanel():void;
  panelScope(view:ScriptPanel):ButtonOpts[];
  panelPlaces():PatternPlaceItem[];
  panelTarget(view:ScriptPanel):number;
  panelAction(view:ScriptPanel,i:number):ButtonOpts;
  panelRoll(view:ScriptPanel):ReturnType<S88AppApi['consolePreview']>;
  scriptPanel(): ScriptPanel | null;
  closePanel(): void;
  runPanel(src: string): Promise<SplResult>;
  transitionScript(p: ReturnType<S88SplApi['parse']>): boolean;
  readTransition(src: string): SplTransition | null;
  listenTransition(draft: boolean): Promise<void>;
  effectPlan(src:string):S88EffectRead|null;
  effectDraft():EffectDraft|null;
  scriptAudition(src:string):EffectDraft|null;
  testSound:{voice:VoicePrint|null;plot?:Partial<EffectDraft>;draft:EffectDraft|null;loop:boolean;sweep:boolean;sweepHz:number;dry:boolean;key:number|null;stop:()=>void};
  designPreview(p:MicroProg,src:string):EffectDraft|null;
  voiceScript(src:string):boolean;
  voiceDraft():VoiceDraft|null;
  voiceCycle(d:VoicePrint):Float32Array;
  buildVoice(src:string):Promise<{program?:MicroProg;result:SplResult}>;
  installEffect(c:CommandCtx,p:MicroProg):boolean;
  voiceTargetError(c:CommandCtx,index?:number):string;
  keepVoice(p:MicroProg,frames?:Float32Array[]):boolean;
  splBuilt(): MicroProg | null;
  studioFields:Record<string,string>;
  studioHints:Record<string,string>;
  studioControls:Record<string,{fn:string;lengthFn?:string;take?:{fn:string;allowed:string[]};key:string;allowed:(number|string)[];max:number}>;
  studioPresets(field:'kit'|'voice'):PresetRec[];
  studioPad(parsed:ReturnType<S88SplApi['parse']>,n:number):Init|undefined;
  studioControlsOf(tool:S88AppApi['STUDIOS'][number]['tools'][number]):FaceControl[];
  designPatchIssue(parsed:ReturnType<S88SplApi['parse']>,hints?:Map<number,string>):{line:number;error:string}|null;
  studioToolIssue(parsed:ReturnType<S88SplApi['parse']>):{line:number;error:string}|null;
  studioIssue(parsed:ReturnType<S88SplApi['parse']>,spec?:Record<string,any>,iconSizes?:(name:string)=>number[]):{line:number;error:string}|null;
  readStudio(src:string,iconSizes?:(name:string)=>number[]):Promise<{title:string; [name:string]:any}>;
  splRun(src: string): Promise<SplResult>;
  genreHooks: Record<string, string[]>;
  splCommands(): string[];
  splRemainingArgs(head: string, id: string): string[];
  splCommonPrefix(hits: string[]): string;
  splChange(src: string, a: number, b: number, key: 'Enter' | 'Tab', shift: boolean, mode: SplEditorMode): { from: number; to: number; text: string; select?: boolean; list?: string[] };
  splInspect(src: string, mode?: SplEditorMode): ReturnType<S88SplApi['parse']>;
  /** the machine's own scripts by kind (ui/spl/**), a name as its path, one opened into SCRIPT, the OPEN menu's items */
  roomTimes(k:number): {size:number;name:string;hz:string;delay:string}[];
  lossTiming(k:number): {turn:number; seconds:number; fps:number; frames:number};
  lossMachine(k:number): {panel:string; title:string; button:string; colour:string; hint:string; detail:string; listenFor:string};
  lossOption(k:number,item:S88AppApi['lossPanels'][string][number],connect?:boolean):{
    min:number;max:number;step:number;def:number;get:()=>number;set:(i:number)=>void;fmt:(i:number)=>string;
  };
  lossControls(k:number): typeof window.S88App.lossPanels[string];
  lossPanels: Record<string, {key:keyof LossRoute; widget?:'bar'|'strip'; tip:string; machines?:ReturnType<typeof window.S88App.lossMachine>[]; label:string; initial:number; values:number[]; options:string[]}[]>;
  splPictureSources:{file:string;cost:number}[];
  splBackdrops:{seed?:number;preset?:number;file:string;name:string;gen:string;speed:number;knobs:number[]}[];
  clipTools: {name:string; args:CommandArgs; controls?:{key:keyof VidMangle;label:string;min:number;max:number;initial:number|null;options?:string[]}[]}[];
  editorStudios: {id:string;title:string;icon:string;about:string;play?:string;tools?:{name:string;units?:Record<string,string>;knob:string;values:number[];labels:string[];hint:string}[];tabs?:{id:string;label:string;hint:string}[]}[];
  splStudios: string[];
  splFiles: Record<string, string[]>;
  wipePath(id:number):string;
  splWipes: Record<number,string>;
  splLibraries: Record<string, { fields:Record<string,string[]>; funcs: Record<string,string[]>; uses: string[] }>;
  splIconHint(src:string, caret:number): {word:string;hits:string[];match:string;hint:string;icon:string}|null;
  splCallHint(src:string, caret:number, mode?:SplEditorMode): string;
  splComplete(src: string, caret: number, mode?: SplEditorMode): { insert: string; replace?:number; list: string[] };
  pictureLoops():string[];
  loopStill(name:string,libraries:Map<string,string>):Promise<null|((at:number)=>{px:Uint8Array;pal:number[]})>;
  panelTools: {name: string; label: string; tip: string; pitched: boolean}[];
  SPL_SHIPPED: { kind: string, name: string, about: string, files: string[] }[];
  tutorials: HelpTutorial[];
  studies: [string, string, string][];
  scriptAddress():string;
  openScriptAddress(path:string,wanted:()=>boolean):Promise<void>;
  splFind(name: string): string;
  splOpenHint(path: string, src: string): string;
  factoryPanelOpen(): boolean;
  splOpen(name: string, stillWanted?: ()=>boolean): Promise<{ ok: boolean, path: string, src: string }>;
  pixelPlan(src:string):PixelPlan|null;
  pixelLink(ch:number,key:string):{name:string;label:string}|null;
  backdropClip():{ch:number;bar:number}|null;
  backdropEdit():{path:string;index:number;scene:VidGenerator;links:{ch:number;bar:number}[]}|null;
  pixelEdit():{ch:number;copy:boolean}|null;
  hasSavedVideo():boolean;
  pixelDraft():PixelDraft|null;
  pictureScript(src:string):boolean;
  pictureDraft():PictureDraft|null;
  sceneDraft():PictureDraft|null;
  closeSceneDraft():void;
  splTopics():ScriptTopic[];
  splArgs(id:string):[string,string][];
  splTemplate(id:string,include?:string[]):string;
  splIcon(src:string): string | null;
  splMetadata: Record<string, SplMetadata>;
  splPicks: { path: string; title: string; cue: string }[];
  splOpenItems(browse: (kind?: string) => void, kind?: string): MenuItem[];
  splHost: SplHost;
  consoleLine(text: string): Promise<{ ok: boolean, error?: string }>;
  consoleNames(): { words: string[], aliases: Record<string, string>, commands: string[], names: string[], funcs: string[] };
  consolePrompt(): string;
  consoleSig(id: string): string;
  consoleComplete(text: string): { text: string, list: string[] };
  consoleHint(text: string): { sig: string, tip: string, error: string };
  /** Tab at the console's line: the line it leaves (completed, or the next of what the word could be); it turns the filter on */
  consoleTab(text: string): string;
  /** the filter Tab turned on: what the last word could be, the one Tab is on (-1: none); null while it is off */
  consoleFilter(text: string): { word: string, head: string, list: string[], cur: number } | null;
  consoleTabOff(): void;
  /** a command's docs for a tooltip: its tip and keys, its arguments, the manual's words on it */
  cmdDoc(id: string): string;
  macroNames(): string[];
  macroRecording(): string;
  macroSource(name:string): string | undefined;
  consoleReset(): void;
  consoleParts: { WORDS: Record<string, (w: string[], line: string) => any>, COMPLETE: Record<string, (w: string[]) => string[]>, out(s: string): void, err(s: string): void, trackHere(): number, runSpl(src: string, label: string): Promise<{ ok: boolean, out: string[], error?: string, line?: number }>, before: ((line: string) => boolean | Promise<boolean>)[], names(): string[], after: ((line: string) => void)[], reset: (() => void)[], links?: (ls: [string, string][]) => void };
  /** the lesson under way at the console (os/app/console-lesson.js), or null */
  studyVisible():boolean;
  studyGuide():{targets:number[];pattern?:number;pad?:number;text:string;keys:Set<number>;actions:(StudyAction & {label:string;hint:string})[];progress:number;at:number;total:number;title:string;busy:boolean;wrong:boolean;track?:number}|null;
  lesson(): { name: string, hasContext: boolean, inContext: boolean, chip?: string, title: string, at: number, steps: number, step: string, words?: string[] } | null;
  /** the lesson under way left, as its STOP leaves it (a course opened: one at a time) */
  lessonStop(): void;
  /** (COURSES, os/app/course.js) the courses shipped, the one under way as its card shows it, the roll's overlay, the card in words */
  courses(): string[];
  courseMap(): { title: string, focus: string, passed: boolean[] }[];
  course(): { map: boolean, name: string, title: string, at: number, phases: number, phase: string, card: string[], cues: string[], task: string, check: number | string, example: boolean, passed: boolean, next: boolean, exampleOk: boolean, voices: number[], cantus: number, cantusOf: number, restore: boolean, mend: boolean, resume: number, done: string } | null;
  /** what is done of a course, kept between visits: passed, skipped, the phase to RESUME at (-1: none), finished, anything kept */
  keepCourseDraft(): void;
  courseProgress(name: string): { passed: number, skipped: number, at: number, finished: boolean, kept: boolean, done: Record<string, string> };
  courseCue():number;
  courseGuide():{pad?:number;complete?:boolean[];done:number;total:number;ok:boolean;at:number;issue?:CPMark;text:string}|null;
  courseScore(): { cf: CPNote[], cp: CPNote[], at: number, keys: number[], interval?: CPVert } | null;
  /** (FUX, os/app/course.js) the room's grid: the cantus a column a bar, the places to strike, the rows, the line, the
   * intervals, the bars that hold, the first rule broken (want: 'task', yours; else what is shown); its loop; SHOW ME */
  fuxGrid(want?: 'task' | 'example'): any;
  fuxLoop(): void;
  fuxDemo(): boolean;
  fuxShowing(): boolean;
  courseOverlay(): { other: number, notes: { s: number, n: number, l: number }[], verts: ((CPVert & { motion: string }) | { at: number, num: number | string, kind: string, motion?: string })[], marks: { at: number, voice: string, rule: string, text: string, unit: number, n?: number }[], cf: number, cp: number } | null;
  courseText(): string[];
  courseParse(name: string, text: string): any;
  consolePreview(typing?: string): { removed?: Set<number>, from: number, to: number, notes: { s: number, n: number, l: number }[], ghost: { s: number, n: number, l: number }[], error: string, cursor: number, sel: number[] | null, span: number[], drum: boolean, unit: string } | null;
  /** the node kinds and listing of the tool open (S88Micro for MUSIC EFFECT, S88Pix for VIDEO EFFECT and WIPE) */
  designKit(): { NODES: Record<string, MicroNodeType>; listing(p: Partial<MicroProg>): string[] };
  /** what the tool open makes: MUSIC EFFECT, VIDEO EFFECT or WIPE */
  designTool(): string;
  designHold(on: boolean): void;
  designFlush(id?: string): any;
  /** the tool's designs, each with its place in song.micro */
  designsHere(s: Song): [number, MicroProg][];
  /** the VSE-88's own sources and the clip's effects, as patches */
  DESIGN_PIC_OWN: { name: string; kind: string; own: { graph: MicroGraph; about: string } }[];
  DESIGN_MANGLE_OWN: string[];
  /** (VOICE DESIGN) a voice design's frames as it prints them (none when it does not compile) */
  designVoiceFrames(p: MicroProg): Float32Array[];
  /** the wipe ROM's families: [name, first wipe, how many]; a ROM wipe's name */
  designWipeFamilies(): [string, number, number][];
  designWipeName(i: number): string;
  /** OPEN THE MACHINE'S for the tool open */
  designOpenOpts(): { label: string; hint: string; tip: string }[];
  /** the design the page is on, or null */
  designProg(s: Song): MicroProg | null;
  /** a graph compiled into what the song keeps: the program with its graph, knobs, price and error */
  designEntry(g: MicroGraph, name: string, about?: string, tool?: string): MicroProg;
  /** (spec 72) how many knobs a design shows: 4 to 16, past the highest KNOB it reads */
  effectEntry(g:MicroGraph,name:string,about?:string):MicroProg;
  faceValue(c:FaceControl,value:number,max:number):string;
  studioFace(program:Pick<MicroProg,'name'|'knobs'|'graph'>):EffectFace|null;
  studioToolInfo(program?:Pick<MicroProg,'name'|'graph'>|null):({id:string;icon:string} & NonNullable<S88AppApi['editorStudios'][number]['tools']>[number])|null;
  studioGuide(where:CommandArgs):{face:EffectFace|null;id:string;name:string;knob:string;k:number;hint:string;
    choices:{label:string;tip:string;on:boolean;disabled:boolean;args:CommandArgs;click:()=>void}[]}|null;
  studioSlot(a:CommandArgs):number;
  designKnobs(g: MicroGraph): number;
  /** the design's program, listed a step a line */
  designCost(p:MicroProg):number;
  /** design.instrument's checks of a description's shape: why it cannot go on an operator, or '' */
  builtIssue(d:any):string;
  designListing(s: Song): string[];
  /** (THE RACKS) the patch read as a rack, said a cable a line, and written back as SPL */ rackOf(g: MicroGraph | null | undefined, tool?: string): { modules: RackModuleT[]; cables: { from: RackJackT; to: RackJackT; a: string; b: string; kind: string }[] }; rackSay(g: MicroGraph | null | undefined, tool?: string): string[]; rackLook(g: MicroGraph | null | undefined, style?: string): Record<string, string>; rackLookParse(spec: unknown): Record<string, string>; rackScript(p: MicroProg | null | undefined): string;
  designDraft(p: MicroProg, source: string, statements: any[]): { trace?: Pick<S88EffectRead,"prog"|"sourceLines">; controls: Record<number, FaceControl>; title?: string; warning?: string; error?: string; line?: number };
  designBuffer(p: MicroProg | null): { text:string|null; terr:string; tline:number };
  /** a design as the SPL that makes it, and made again from such a text in its place */ designText(p: MicroProg | null | undefined): string; effectTargets(): {list:EffectTarget[]; active:EffectTarget|undefined}; designFromText(src: string, only?: boolean): Promise<{ ok: boolean; error: string; line: number }>;
}
/** a factory genre as a place in GENRE DESIGN's cube: its tempo, swing, drum hits a bar of 16, steps a bar, year and tradition */
interface GenrePlace { name: string; bpm: number; swing: number; dens: number; steps: number; year: number; fam: string }
interface S88AppApi {
  // (design-genre.js: GENRE DESIGN)
  /** the genres GENRE DESIGN can open, yours first, those the search finds */
  designGenreList(): { name: string; own: boolean }[];
  /** GENRE DESIGN's FROM THE LIBRARY menu: for each chair, THE LIBRARY's patterns near the genre */
  designGenreLibItems(): MenuItem[];
  /** your genres read again and handed to the band */
  designGenreSync(): Promise<unknown>;
  /** GENRE DESIGN's HEAR: what is being auditioned (i the section looped, null the whole sketch), or null */
  designGenreHearing(): { i: number | null } | null;
  /** HEAR's audition ended: the song as it was before (false when none) */
  designGenreHearEnd(): boolean;
  /** a song read as a genre draft (NEW GENRE FROM THIS SONG) */
  designGenreOfSong(song: SongData): BandGenre;
  /** opens a genre a script made (a map) as a draft: what is wrong with it, or '' */
  designGenreMap(map: any): string;
  designGenreScript(g: BandGenre, o?: { drums?: string, themes?: string, cycles?: boolean, run?: string }): string; designGenreFile(name: string): string;
  DESIGN_GENRE: {
    LANES: string; LANE_NAMES: string[]; THEMES: string[]; MEMBERS: string[]; ROWS: string[]; KEYS: string[]; DEGREES: string[]; SECTIONS: string[];
    CHOICES: { f: string; label: string; list: string[]; names?: string[]; tip: string }[];
    NUMS: Record<string, { label: string; min: number; max: number; tip: string }>;
    stepsOf(g: Partial<BandGenre> | null | undefined): number; soundsOf(m: number): string[]; isOwn(name: string): boolean;
  };
  /** GENRE DESIGN's cube (TEMPO, SWING, DENSITY): a genre's drum hits a bar of 16 steps, the factory's genres as places, the one nearest a place */
  designGenreCube: { D16: number; density(g: Partial<BandGenre> | null | undefined): number; places(): GenrePlace[]; nearest(bpm: number, swing: number, dens: number, wd?: number, steps?: number): GenrePlace | null;
    /** the drums at a density, the genre's own bar thinned or filled by rank */
    sweep(g: BandGenre, v: number): Record<string, string>;
    /** a genre's place in the cube, 0..127 an axis */
    cubeAt(p: { bpm: number, swing: number, dens: number }): number[] };
  /** GENRE DESIGN's themes and variations, its form: the lists, and a sequence's text and name (t a theme, v 0 it, k its variation k) */
  designGenreSeq: {
    VIEWS: string[]; SEQS: string[]; VAR_KINDS: string[]; DRUM_KINDS: string[]; kindsOf(t: number): string[]; EACH: number[]; EACH_NAMES: string[]; CURVES: string[]; LIFTS: string[]; VAR_N: Record<string, [number, number, number]>; ROLES: string[]; SEC_BARS: number[]; SEC_REPS: number[]; SEC_KEEP: number[];
    varsOf(g: BandGenre, t: number): BandVar[]; seqText(g: BandGenre, t: number, v: number): string; seqName(g: BandGenre, t: number, v: number): string; secsOf(g: BandGenre): BandGenreSection[];
  };
  /** GENRE DESIGN's named parts (section 49): the default progression names, the chairs, the most of a kind; a
   * progression typed and said (I VI:MIN IV V:7*2); every genre's parts filled in; the section picked (-1 none); what
   * a section of the draft plays */
  designGenreParts: {
    PROG_NAMES: string[]; CHAIRS: string[]; PART_MAX: number; chordsOf(text: string): BandGenreChord[] | null; chordsText(chords: BandGenreChord[], bpb: number): string;
    partsOf(g: BandGenre): BandGenreParts; selSec(): number; playsOf(i: number): BandSectionParts | null;
    /** the sections FROM THE FORM would give the genre (its FORM's, its chances kept) */
    formSecs(g: BandGenre): BandGenreSection[];
  };
  /** the song HEAR IT makes at GENRE DESIGN's seed: its sections, bars, tempo, and each theme's variation (0 the theme) */
  designGenreForm(): BandFormShown | null;
  /** a genre's rules for a seed, as its code (SPL) chooses them: null with no code */
  genreRules(g: BandGenre | null, seed: number, playersOnly?: boolean): Promise<BandRules | null>;
  /** the rules of the genre being designed at its seed (worked out again when either changed); what its code said last */
  designGenreRules(): Promise<BandRules | null>;
  designGenreCodeState(): { players: BandPlayer[]; error: string; line: number; busy: boolean; out: string[] };
  /** THE GM CARD (os/app/gm.js, section 58): the card as the engine has it, or null when out */
  gmCard(): any;
  /** the GM program a sound plays (0..127, 128 the kit), -1 when none */
  gmProgramOf(p: Partial<Patch> | null | undefined): number;
  /** a program's label: '001 ACOUSTIC GRAND PIANO' */
  gmLabel(p: number): string;
  /** the card's families, with their programs */
  gmFamilies(): { name: string; programs: number[] }[];
  /** the sound a track is given for program p */
  gmPatch(p: number, from: Partial<Patch>): Patch | null;
  /** THE ARCHIVE CARD (os/app/archive.js, section 76): the card as the engine has it, or null when out */
  archiveCard(): any;
  /** the sample categories the card's samples come under */
  ARCHIVE_CATS: string[];
}
interface S88AppApi {
  /** KEY ZONES (os/app/zones.js, section 59): the song's zones (none: the input where it always went) */
  zones(s?: Song): KeyZone[];
  /** the zones a key down at vel on channel ch (0: the screen's, as channel 1) plays */
  zonesOf(key: number, vel?: number, ch?: number): KeyZone[];
  /** a zone's keys as read: 'C-1 TO G9' */
  zoneKeys(z: KeyZone): string;
  /** the ops that add a zone for track t: the whole keyboard, the keys above the top zone, or the top zone split */
  zoneAddOps(s: Song, t: number): Op[];
  /** LEARN: the key sets the zone end armed; false when none was */
  zoneLearn(key: number): boolean;
  /** each frame a surface shows the zones: a key the engine has seen since LEARN */
  zonesPoll(): void;
  /** a zone's channel choices (ALL, 1..16) and a track's (OFF, 1..16) */
  ZONE_CH: string[]; TRACK_CH: string[];
  // MIDI out and the clock (section 60)
  MIDI_TABS: string[]; MIDI_PORT: string[]; TRACK_PORT: string[];
  midiSrc(): number; midiSrcNames(): string[]; midiApply(): void;
  midiLock(): { lock: boolean; bpm: number } | null;
}
interface S88AppApi {
  /** THE LOOPER (os/app/looper.js, section 60): loop k as the engine says it */
  lossGroup():{mask:number;names:string;grid:string;tip:string}|null;
  loopCycle(loops?:LoopState[]):{period:number;left:number|null;label:string}|null;
  loopProgress(k:number):number;
  loopOf(k: number): LoopState;
  /** a loop's state in a word ('PLAY', 'REC>PLAY': waiting for the bar) */
  loopWord(l: LoopState): string;
  /** a loop's length in bars or beats ('' when empty) */
  loopLen(l: LoopState): string;
  durationName(n:number):string;
  lossFields():S88AppApi['lossPanels'][string];
  lossIssue(key:string,value:unknown):string;
  durationError(id:string):string;
  durationWords:Map<string,Record<string,number>>;
  durationSteps:number[];
}
interface S88AppApi {
  /** the old instruments (os/app/vintage.js, sections 64..68): an envelope's MSEG points ([] for A D S R) */
  msegPts(e: Env | undefined): number[][];
  /** the point picked on an envelope ({where, k}) of n points */
  msegPick(a: CommandArgs, n: number): number;
  MSEG_LOOPS: string[]; PARA_MODES: string[]; PARA_TRIGS: string[]; PLACE_RENDERS: string[];
  /** PLACE's fields: [label, min, max, default, step, tip] */
  PLACE_FIELDS: Record<string, [string, number, number, number, number, string]>;
  /** a track's place, its defaults filled */
  placeOf(tr: Track | undefined): PlaceSettings;
  /** (os/app/mix.js) the stage cube's axes, 0..127 each: X AZIMUTH (wrapped), Y DISTANCE (log metres), Z HEIGHT; and the lanes that move them */
  placeAxes: { x(az: number): number; az(x: number): number; y(m: number): number; m(y: number): number; z(el: number): number; el(z: number): number; LANES: string[] };
  /** (os/app/mix.js) track t's motion: its pattern's place lanes as a path through the stage, or null */
  placePath(s: Song, t: number): { places: CubePlace[], steps: number } | null;
  /** where a track is at a step of its pattern, as its place lanes put it (null: it does not move) */
  placeAt(s: Song, t: number, step: number): number[] | null;
  /** (os/app/mix.js) an effect's SETTING cube: its three axes (M.FX_CUBE, or an SPL effect's `cube`), null for none */
  fxAxes(s: Song, x: Insert | null | undefined, face?: EffectFace | null, where?: InsWhere & { slot?: number }): FxAxis[] | null;
  /** (os/app/mix.js) an insert's picture: its kind, the program the probe runs, its knobs from the stored settings, its handles; null: the cube is its face */
  fxPicture(s: Song, x: Insert | null | undefined, read?: S88EffectRead | null): FxPicture | null;
  /** an insert's automation (its INSERT n Pk lanes) as a path through its cube, or null */
  fxPath(s: Song, a: InsWhere & { slot?: number }, axes: FxAxis[]): { places: CubePlace[], steps: number } | null;
  /** where an insert's lanes have it at a step, or null when none moves it */
  fxAt(s: Song, a: InsWhere & { slot?: number }, axes: FxAxis[], step: number): number[] | null;
}
/** one axis of an effect's SETTING cube: its setting k, its name and read rule; at(p) a stored value's 0..127, of(v) the
 * stored value nearest an axis's 0..127, fmt(p) the value in its units; n the stored values' top */
/** a handle of an insert's picture: its role, its setting k, its units (ax), its place 0..1 for a stored value (at) and back (of) */
interface FxPictureHandle { role: PictureRole; k: number; ax: FxAxis; at(p: number): number; of(v: number): number }
interface FxPicture { kind: PictureKind; src: S88EffectRead | MicroProg; knobs(p: number[]): number[]; hs: FxPictureHandle[] }
interface FxAxis { k: number; label: string; rule: string; n: number; at(p: number): number; of(v: number): number; fmt(p: number): string; /** a value typed in its units, as the stored value nearest it (null: none) */ parse(t: string): number | null; /** a stored value (whole or between) in Hz, a frequency setting's; null for another */ hz: ((p: number) => number) | null }
/** where a track sits around the listener (section 67) */
interface PlaceSettings { render: string; az: number; el: number; dist: number; doppler: number; air: number }

// ======================================================================= fm.js: FM6 and FM4's voices (spec 70)
interface S88AppApi {
  fmIs(o: Partial<Operator> | null | undefined): boolean;
  fmVoice(o: Operator): number[];
  fmK(c: CommandCtx): number;
  fmParam(kind: string, i: number): { p: [string, string, (string[] | ((v: number) => string))?]; op: number };
  fmLabel(kind: string, i: number): string;
  fmFmt(kind: string, i: number): (v: number) => string;
  fmOpts(kind: string, i: number): string[] | null;
  fmAt(kind: string, op: number, key: string): number;
  fmG(kind: string, key: string): number;
  fmWideOp(): number;
  fmPatch(kind: string, fm: number[], name: string): Patch;
  fmImport(file: string, bytes: ArrayLike<number>): Promise<{ ok: boolean; n: number; text: string }>;
  fmUserBank(kind: string, name: string): { cat: string; list: number[][] };
  /** the bank page's bank of a kind (the one loaded, else made from the user presets) */
  fmBankOf(kind: string): FmBank;
  /** the bank page's bank for the FM operator in front */
  fmBankNow(c: CommandCtx): FmBank;
}
interface S88ScreenApi {
  /** HI-RES's FM editor, the card's width (v-sound.js) */
  fmPanel(op: Operator, k: number, x: number, y: number, w: number, h: number): void;
  /** an algorithm's diagram in a box (v-sound.js) */
  fmDiagram(kind: string, alg: number, x: number, y: number, w: number, h: number, sel?: number): void;
  /** the bank page in the FM editor's operators' place (v-fm.js) */
  fmBankPanel(x: number, y: number, w: number, h: number): void;
}

interface ScriptTopic { label:string; icon:string; count:number; sections:Map<string,string[]> }
interface ScriptWidget {
  options?: string[];
  limit?: number;
  kind: 'caption' | 'field' | 'slider' | 'choice' | 'steps' | 'roll' | 'levels' | 'keylights' | 'before' | 'after' | 'apply' | 'stop' | 'preset' | 'loop' | 'sequence';
  label: string; key: string; low: number; high: number; value: PanelValue;
}
interface CycleReview {
  k: number; saved: Sub; proposed: Sub; use: boolean[]; different: boolean[]; token: number;
}
interface ScriptPanel {
  section?:number; only?:boolean; target?:Section;
  study:boolean;
  levels: {before:number; after:number}[];
  revising: boolean; review?: CycleReview;
  ghosts: Note[]; removed: Set<number>; added: number;
  cycle?: Sub; problem: string; title: string; selection: string; resultSelection: number[]; widgets: ScriptWidget[]; t: number; p: number; pat: Pattern; preview: Note[]; edits: Op[];
}

// STUDIOS as rooms (os/app/rooms.js) and MODULAR (os/app/modular.js)
interface RoomTile { id: string; kind: 'room' | 'loop' | 'editor' | 'page' | 'play'; page?: string; title: string; about: string; icon: string; tag: string }
interface DjDeckView { state: string; name: string; genre: string; progress: number; playing: boolean; pos: number; secs: number; beat: number; bpm: number; tempo: number; pitch: number; cue: number; eq: { hi: number, mid: number, low: number }; vol: number; peaks: Float32Array; fine: Float32Array; fineRate: number }
/** how far a lesson's check has got: a count (have OF need) or a meter (where a control stands, at, and the span it must reach, lo to hi; all 0..1) */
interface RoomScore { have: number; need: number; word: string; text: string; at: number; lo: number; hi: number; ok: boolean }
interface RoomKnob { name: string; node: string; param: string; value: number; min: number; max: number; def: number }
interface S88AppApi {
  splRooms: string[]; splPaths: Record<string, string>;
  splModules: { lib: string; fn: string; title: string; args: number[]; about: string }[];
  /** faces (os/app/faces.js): what a panel shows, declared in SPL */
  splFaces: string[]; face(id: string): any; faceScript(src: string): boolean; readFace(src: string): Promise<any>; faceRun(src: string): Promise<string>; faceReset(id: string): Promise<void>; faceSource(id: string): Promise<string>; facesReady: Promise<void>;
  readRoom(src: string, genre?: string, form?: { name: string, lead: boolean, parts?: number[] }[]): Promise<any>; roomGenre(): any; roomFit(): { ok: boolean, says: string[] } | null; roomForm(): { name: string, lead: boolean, k: number, pats: number[] }[]; roomPad(): { drum: boolean, steps: number, beat: number, rows: { label: string, n: number, root: boolean, ref: string }[], notes: Note[] } | null; roomTap(n: number, s: number): void; roomKinds: Record<string, { open: (room: any) => Promise<void>, met?: (c: any) => boolean | undefined, act?: (x: any) => Promise<boolean>, step?: () => void, begin?: () => void, close?: () => void, score?: (c: any) => RoomScore | null | undefined, loop?: () => void, playing?: () => boolean }>;
  /** pages that are studios: a tile on STUDIOS that opens the page */
  pageStudios: { id: string, page: string, title: string, about: string, icon: string }[];
  /** the DJ decks (os/app/dj.js) */
  dj: { deck(k: number): DjDeckView; xf(): number; apart(): { tempo: number, beat: number, bar: number, ms: number }; xfBeats(): number; set(k: number, o: any): void; setXf(x: number): void;
    load(k: number, genre: string, seed?: number): Promise<void>; stopAll(): void; ready(): boolean; useClock(f: (() => number) | null): void; genres(): string[]; EQ_MIN: number; EQ_MAX: number;
    /** THE BLEND's move (a path through crossfade, bass and highs), where its walk is, the mixer's place now; the walk stepped on to the page's ms */
    blend(): { path: CubePath | null, at: number[] | null, now: number[] }; blendTick(ms: number): void };
  roomDj(): { ready: boolean, progress: number[], controls: string[], ok: boolean, hint: string };
  /** the DRUM AND BASS room (os/app/dnb.js): the break's slices, the grid they go back on, the rolls, THE SWITCH */
  dnb: { slices(): { name: string, label: string, kind: string, at: number, sounds: [string, number][] }[]; sel(): number; view(): string; gridPat(): number; cell(p: number, s: number): number; kindOf(k: number): string;
    pitch(): number; plan(): string[]; snareCells(): number[]; peaks(): Float32Array; roll(): { t: number, rows: number[], name: string, q: Pattern | null } | null;
    drag(): { s: number, n: number, to: number } | null; dragTo(d: { s: number, n: number, to: number } | null): void; pattern(p: number): Pattern | null };
  /** what the DRUM AND BASS step still wants, in a line ('' when its count says it) */
  roomDnbHint(): string;
  /** THE TAPE STUDIO (os/app/tape.js): its tape, and the room as the screen draws it */
  tape: any; roomTape(): { controls: string[], ok: boolean, hint: string };
  roomMixControl(): { t: number, what: string, get: () => number, set: (v: number) => unknown, min: number, max: number, levels: number[], pans: number[], names: string[] } | null;
  roomChords(): { slots: number[], at: number, busy: boolean, nums: string[], names: string[] };
  /** the MELODY studio (os/app/melody.js): the grid's rows, the bars' chords, the tune, and what the step looks at */
  roomMelody(): any;
  melodyCells: { BAR: number, CELL: number, CPB: number };
  melodyPitchAt(s: number): number;
  /** the CUBES studio's step (os/app/room-surfaces.js): its cube (wave, harmony, rhythm, chip), the view it is about, the
   * keys' cube oscillator, the chip's ticks, and how far each check has come */
  roomCube(): { kind: string, view: string, id: string, op: Operator | null, chip: { ms: number[][], n: number, loop: number } | null, hits: number, moved: number, walk: number, swept: number, lfo: Lfo | null, bent: number } | null;
  /** the region id of the cube the CUBES step shows */
  roomCubeId(): string;
  /** the chip's cube registers edited as a path through the keys' cube: a place a tick on all three */
  roomChipEdit(): CubePathEdit;
  roomBlocks(): { blocks: string[], order: string[], at: number, missing: string }; roomEar(): { right: number, wrong: number, c: number, picked: number, was: number, ok: boolean, busy: boolean, mine: boolean, need: number, choices: { label: string, alts?: number[][], together?: boolean, pad?: number }[] } | null; roomTiles(): RoomTile[]; room(): any; roomStep(): any;
  roomRack(): MicroGraph | null; roomKnob(module: string, knob: string): RoomKnob | null; roomPattern(): Pattern | null;
  pathLegMs(q: PathPlace): number;
  roomMet(): boolean; roomScore(): RoomScore | null; roomMeter(text: string, at: number, lo: number, hi: number, ok: boolean): RoomScore; roomCount(have: number, need: number, word: string): RoomScore; roomTravel(b: { module: string, knob: string, lo?: number, hi?: number }, k: RoomKnob): { lo: number, hi: number, at: (v: number) => number, to: (t: number) => number }; roomTick(): void; roomProgress(id: string): number; roomTakes(id: string): number; roomDropTakes(id: string): void; designHeard(): { peak: number, length: number, prog: string } | null; roomRun(src: string): Promise<string>; roomDropMine(id: string): void; splEdit(src: string, name: string): void; openEditorStudio(id: string): void;
  modularRacks(): { id: string; title: string; icon: string; about: string }[];
  modularBuild(src: string): { src: string; hold: number } | null;
  modularModules(): { lib: string; fn: string; title: string; args: number[]; about: string }[];
  builtGmFamilies(): { name: string; programs: number[] }[];
  builtGmLabel(p: number): string;
  builtHybrids(): { id: string; label: string }[];
  VOICE_STYLES: any[];
  stageOwn(tr: Track): number[];
  stagePlaced(tr: Track): boolean;
  stagePath(s: Song, t: number): { places: CubePlace[]; steps: number } | null;
  stageFront: { x(az: number): number; az(x: number): number };
  stageAt(s: Song, t: number, step?: number): any[] | null;
  rhythmPath(c: CommandCtx): { places: CubePlace[]; bars: number; bar: number } | null;
  lfoPath(k: number, s?: Song): any;
  filterPath(s?: Song): any;
  formTake(s: Song, list: { i: number; bar: number | null }[]): Op[];
  formTakeNow(s?: Song): any;
  shapeItems(k: number, op: Operator): MenuItem[];
  cubeScripts(): any[];
  cubeGallery(): any[];
}
interface S88ScreenApi {
  /** the rack view (os/hires/pages/v-design.js): big for a studio, its demonstration's jacks and knobs lit */
  rackView(g: MicroGraph, x: number, y: number, w: number, h: number, o?: { big?: boolean; tool?: string; focus?: string[]; key?: string }): void;
  /** a rack view's place and zoom, by its key ("design:" and the design's number, or the room's own) */
  rackPlace(key: string): { x: number; y: number; z: number; sel: string; found: string; at: number; vx: number; vy: number; vw: number; vh: number } | null;
  kindSpokes(op: any, o?: any): any;
  chordMap: ((x: any, y?: any, w?: any, h?: any, o?: any) => any) & { last?: any };
  perfMap(x: number, y: number, w: number, h: number): void;
}
