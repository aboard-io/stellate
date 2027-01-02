// app-b's members of the app (S88App), for TypeScript's checker. Not loaded by the page.
// The members its files define: app/words.js, app/mod.js, app/driver.js, app/sound.js, app/remix.js, app/shell.js, app/voice.js, app/files.js, app/band.js, app/audio.js, app/sample.js, app/genres.js, app/cube.js, app/budget.js, app/gm.js.
interface EffectTarget {where: InsWhere & {slot:number}; item: Insert; label:string}
interface ScorePiece {
  id: string; shelf: string; title: string; seconds: number;
  composer?: string; composerRaw?: string; arranger?: string; encoder?: string; licence?: string; licenceUrl?: string;
  subtitle?: string; catalogue?: string; movement?: number; instruments?: string; key?: string;
  work?: string; workVersions?: number; workBest?: number; edition?: string; meter?: string; metre?: string;
  tags?: string; genres?: string; family?: string; beginner?: boolean; set?: string; about?: string; level?: string;
  builtIn?: boolean; no?: number; versions?: ScorePiece[]; credit?: string; source?: string; note?: string;
}
/** a composer, a kind of music, or the pieces of one title (set) */
interface ScoreFolder { name: string; count: number; set?: boolean; items: (ScoreFolder | ScorePiece)[] }
interface ScoreFilter { q?: string; instrument?: string; tag?: string; level?: string; meter?: string }
interface ScoreSummary {
  counts: { available: number; works?: number };
  shelves: { name: string; count: number; works?: number }[];
}
interface S88AppApi {
  /** the lessons of each part of Learn, in the order they are taught (ui/kit/shelf.js) */
  lessonOrder?: Record<string, string[]> | null;
  /** the lessons on modelled instruments and on mixing (os/app/acoustics-room.js, production-room.js) */
  acousticsRoom: any;
  productionRoom: any;
  /** the games of ui/spl/games as their rooms read them (tools/spl_games.mjs), and Stoats (ui/os/app/stoats.js) */
  games: Record<string, string>; stoats: any;
  /** a bar of a track as a sheet, Third Copy's desk and Advance Notice's wall (ui/os/app/sheets.js, copier.js, notice.js) */
  sheets: any; copier: any; notice: any;
  W: WordsApi; // (words.js)
  /** the destination a control bound to this command moves, or null */
  freeModSlot(c: CommandCtx): number; // (mod.js)
  destFor(cmd: string, a?: CommandArgs): ModDest | null; // (mod.js)
  /** the setting at this place in the song, as a route names it (pad: the drum whose routes they are, or -1), or null */
  destAt(at: string, drum?: number, track?: number): { id: string; t: number; pad: number } | null; // (mod.js)
  lfoRuns(L: Partial<Lfo>): string; // (mod-view.js) note, once, free or shared
  /** the same for each way of a wave cube */
  cubeDests(at: string): { axis: string; id: string; t: number; pad: number }[]; // (mod.js)
  /** where a route takes a setting, and the routes to one with how far they take it */
  movedTo(id: string, base: number, x: number): number; // (mod.js)
  reachOf(p: Patch, id: string): { routes: Route[]; lo: number; hi: number }; // (mod.js)
  /** a destination as a person reads it */
  destLabel(id: string, t?: number | null, short?: boolean): string; // (mod.js)
  modLo: {
    GROUPS(): ModGroup[]; groupOf(m: Route): number; groupDests(g: number): string[]; assigned(m: Route | null | undefined): boolean;
    dstId(m: Partial<Route>): string; SRC_SHORT: string[]; GSHORT: Record<string, string>; NL(): number; NR(): number;
    stepsOf(L: Partial<Lfo>): number[]; divOf(L: Partial<Lfo>): number; unitOf(m: Partial<Route> | null | undefined): RouteUnit;
  }; // (mod-view.js)
  /** the routes of the track's sound that move a destination: [route, its slot] */
  routesTo(dest: ModDest): [Route, number][];
  destShown(id: string, t?: number): boolean; // (mod-view.js)
  /** an operator's MANGLE tab: any operator that sounds, on a pitched track */
  opChainOk(c: CommandCtx, k: number): boolean; // (sound.js)
  sliceIndex(op: Operator): number; // (sound.js)
  sliceOpts(op: Operator | null | undefined): string[]; // (sound.js)
  soundLo: { OPF: Record<string, SoundField>; ENVF: Record<string, SoundField>; PF: Record<string, SoundField>; OPN: string[] }; // (sound.js)
  /** operator k of the sound in front */
  soundOp(c: CommandCtx, k: number): Operator; // (sound.js)
  /** (57.9) the operator sound an operator was last loaded from ('' none), and its shape: the radar's ghost (sound.js) */
  opFromSet(k: number, name: string): void; // (sound.js)
  /** the sound in front's path: the track's patch, or on a drum track the selected pad's */
  soundPath(c: CommandCtx): Path; // (sound.js)
  /** the pictures a film is made of, by their words (film-stock.js). A key is c. (a clip), p. (a photo) or g. (a pattern) and its name */
  filmStock: {
    all: { key: string; light: number; words: string[] }[]; of(key: string): { key: string; light: number; words: string[] } | undefined;
    key(thing: any): string; thing(key: string): any; lightOf(scene: any, thing: any): number | null;
    find(typed: string, list: any[]): any[]; unknown(thing: any): string; KINDS: string[]; MODES: string[];
  };
  /** the film of the song (film.js): whether it follows the music, a thing one place forward or back, and a scene as the song has it */
  film: {
    linked(s: Song): boolean; order(shot: any, id: any, dir: number): boolean; shotAt(s: Song, i: number | CommandArgs): any;
    /** for the commands that cut it (film-cut.js) */
    placeOf(shot: any, id: any): number; inScene(c: CommandCtx, a: CommandArgs, fn: (list: any[], at: number) => any): Op[];
    hasThing(c: CommandCtx, a: CommandArgs): boolean; beatsOf(s: Song, a: CommandArgs): number; thing: any;
    fresh(shots: any[], letter: string): () => string; shots(s: Song, a: CommandArgs): any[];
    [cut: string]: any;
  };
  /** track.eq's defaults, 0..127 each */
  EQ_DEF: ReturnType<S88Model['EQ_DEFAULTS']>; // (remix.js)
  FOLLOWS: string[]; // (shell.js)
  FOLLOW_TIP: string[]; // (shell.js)
  /** what went wrong drawing, for the tests */
  errors: string[]; // (shell.js)
  /** the song out as a floppy PNG: its bytes, null when it failed */
  exportSong(): Promise<{ name: string } | false> | boolean; // (shell.js)
  /** a pad of a DRUMS track muted (padMute) or soloed (padSolo) live */
  padBit(tr: Track | null | undefined, key: 'padMute' | 'padSolo', k: number): boolean; // (shell.js)
  /** a pad silent now (muted, or another soloed) */
  padMix(tr: Track, k: number): {mute:boolean,solo:boolean,off:boolean,status:string,icon:string|null};
  padOff(tr: Track | undefined, k: number): boolean; // (shell.js)
  /** the pitched tracks that do not follow the chords */
  unfollowing(s: Song): number[];
  /** how a track goes with the chords: one of A.FOLLOWS */
  followOf(tr: Track): string;
  wordAt(line: string, track: number): number; // (voice.js)
  /** the operator shown the width of all four in SOUND, -1 none */
  voiceWideOp(pt: Patch): number;
  pathMath: any; // (voice.js: the VOICE operator the pages edit)
  singerOps(path: (string | number)[], id: number): Op[];
  voiceK(): number;
  voiceOf(o: Partial<Operator> | null | undefined): VoiceValues; // (voice.js: THE VOICE's values, in order)
  hasVoice(c: CommandCtx): boolean; // (voice.js: the VOICES menu)
  clearOfWords(s: Song, k: number, mode: string, length: string): { mode: string; length: string } | null; // (arrange.js: a transition that cuts no sung word)
  hasVoiceRoom(song: SongData, key: number): boolean; // (mix.js: whether something makes room for the voice on track `key`)
  /** the server's score library, if served (os/app/scores.js) */
  scores: S88ScoresApi;
  /** a song saved since the disk box last asked */
  filesDirty: boolean; // (files.js)
  filesParts: FilesParts; // (files.js)
  filesRefresh(): void; // (files.js)
  bandParts: BandParts; // (band.js)
  /** a song made: COMPOSE steps aside for ARRANGE */
  toArrange(): void; // (audio.js)
  AUDIO_TOOLS: AudioTool[]; // (audio.js)
  /** the takes no song in the history points at, let go */
  /** the recordings of a song kept, and the song that plays them: nothing is opened */
  keepRecorded(result: { song: SongData | RawSong, media?: TakeFile[] }): Promise<any>;
  openRecorded(result: { song: SongData | RawSong, media?: TakeFile[] }, current: () => boolean,
    open: (song: SongData | RawSong) => boolean): Promise<boolean>;
  audioGc(): Promise<unknown> | void; // (audio.js)
  sungMoved(notes: Note[], op: string, from: number, to: number, grown: number): Note[]; // (audio.js)
  audioParts: {
    rateOf(cl: { media: number } | null | undefined): number; TOOLS: AudioTool[]; st(): UiState['audio']; takeOf(id: number): Take | undefined;
    fmtStep(v: number): string; fmtSecs(f: number, rate: number): string; CLIPF: Record<string, AudioClipField>;
    peaksOf(id: number, from: number, to: number, cols: number): number[] | null;
  }; // (audio.js)
  /** a clip's length on the song, in sixteenths */
  clipSteps(cl: AudioClip, bpm: number): number; // (audio.js)
  CHOP_BY: ChopBy[]; // (sample.js)
  /** a sample's loop as this song plays it: a library sample's moved one (song.sampleLoops, 62.5), else its own; -1 none */
  sampleLoopOf(s: { name?: string; user?: boolean; loop?: number | null; loopEnd?: number | null } | null | undefined): { loop: number; loopEnd: number }; // (sample.js)
  band: BandList; // (genres.js)
  /** SMART MIX hearing the song that is open, behind it (band.js) */
  settling?: Promise<void>;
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
  mpe: { lower: number; upper: number; bend: number; masterBend: number }; // (mpe.js)
  knobAt(at: string, song?: Song): { name: string; value: number; ops(u: number): Op[] } | null; // (midi-knobs.js)
  rackKnobs(c: any, knobs: { node: string; name: string; value: number }[], a?: any): Op[] | false; MONO_KNOBS: Record<string, [string, (v: number) => number]>;
  layersShape(t: number, f: string, song?: Song): { own(): boolean; heard: number[]; value: number; read(u: number): number; place(v: number): number; to(u: number): number[]; ops(u: number): Op[] };
  knobsLearned(): { cc: number; at: string }[];
  midiKnob(cc: number, v: number): boolean;
  /** the knob that waits for a controller, who is told of it, and whether the last message was taken here */ teach: { at: string | null; told: ((at: string | null, cc: number) => void) | null; taken?: boolean };
  keptSong(name: string): Promise<SongData | null>; // (dj.js)
  mpeSet(o: Partial<{ lower: number; upper: number; bend: number; masterBend: number }>): void; // (budget.js)
  budgetRaw(): Partial<EngineBudget>; // (budget.js)
  patchCost(p: Partial<Patch> | null | undefined): number; // (budget.js)
}

/** what the table pickers read of a song with cubes (cube.js: D.tableSets) */
interface CubeSong { tables?: { name: string; frames: string[] }[]; cubes?: { name: string; media: number }[] }
/** the ISD-88's budget now (A.budget): slots in use and the pool, the memory used and there */
interface BudgetNow { slots: number; pool: number; rom: number; romUsed: number; ram: number; ramUsed: number }

/** the composer (M.band), or the stub without it (L.band) */
type BandOrStub = Partial<BandApi> & Pick<BandApi, 'genres' | 'genre' | 'build' | 'parseTheme' | 'themeText'> & { stub?: boolean };
/** a genre as COMPOSE lists it: the composer's row over ui/genres.json's (genres.js) */
interface GenreRow {
  study?: boolean; hands?: boolean; related?: string; references?: string[]; title?: string; author?: string; instrument?: string; listen?: string; returnCue?: string;
  tags?: string[]; meter?: string; practice?: string; tuning?: Tuning;
  tradition?: string; subj?: string; scale?: string; /** in the list, the name of the scale its melodies use; in a genre read whole, its tunes' parameters */ melody?: string | BandGenre['melody'];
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
  /** o.made: it is a new song, so its genre's room, era, microphones and stage go on it */ smartMixBuilt<S extends SongData>(song: S, genre: string, o?: { wants?: (lead: number) => boolean; made?: boolean }): Promise<S>;
  serial<T>(f: () => T | PromiseLike<T>): Promise<T>;
  mixIn(name: string): Promise<void>;
  undo(): void;
  pickArgs(c: CommandCtx, r: () => number): { name: string } | null;
}
/** one of the labs, as the console lists it */
interface LabListed { id: string; kind: 'effect' | 'room'; about: string; controls: string; room?: string; help: string }
/** where a recording goes: a track, the main mix, or the song's own room (the first VERBLAB on a bus, else the main mix) */
type RoomTarget = number | 'main' | 'room';
interface GenreIntelCommands {
  LABS: LabListed[]; EFFECT_LAB_IDS: Set<string>; summarize(s: Song): string[]; findIrKey(v: string): string;
  /** the ops that put a recording there ([]: it is there already), and the place's name */
  verblabIrOps(s: Song, ir: string, mix: number | undefined, to: RoomTarget): { ops: Op[]; where: string };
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
  genreRec(name: string): GenreRow | null; isStudy(name: string): boolean; select(name: string): void; ROLES: string[]; AMOUNTS: number[]; amount(): number;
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
  cuts?: number[]; formantKeep?: number; formant?: number; loopXfade?: number;
  slices?: number[]; gainEnv?: number[][]; curveIn?: number; curveOut?: number; grain?: number; flux?: number;
  media: number; at?: number; from?: number; len?: number; loops?: number; fadeIn?: number; fadeOut?: number; gain?: number; lock?: number; bpm?: number;
  mute?: number; rev?: number; pitch?: number; curve?: number; mode?: string; marks?: number[][]; hits?: number[]; passes?: number[]; name?: string; comp?: string;
  sung?: { v: number; notes: any[] }; // (docs/PITCH.md)
}
/** a clip's field as AUDIO shows it: [label, min, max, default, step, tip] */
type AudioClipField = [string, number, number, number, number, string];
/** a tool of the take editor (A.AUDIO_TOOLS): the engine's name for it; sel: it needs a selection */
interface AudioTool { op: string; icon: string; sel?: boolean; tip: string | (() => string) }
/** a path through the vowel square (a VOICE operator's morph): from a point, through points 0..127 a side */
interface VoicePath { on: number; from: { x: number; y: number; z: number }; stages: { x?: number; y?: number; z?: number; time: number; sync: number }[]; loop: number }
/** a song as the engine's adoptFollow gives it back (shell.js): each track's follow and notes ([s, n, ...] or a note), how many of its patterns the chords will move, the sequences' home chords */
interface AdoptedSong {
  tracks?: ({ follow?: string; moved?: number; patterns?: { notes?: (Note | number[] | null)[] }[] } | null)[];
  progs?: ({ home?: Chord | null } | null)[];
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
interface WordLine { text: string; left: string; notes: number; over: number; silent: boolean }
/** WORDS, the lyrics over the notes (A.W: os/app/words.js) */
interface WordsApi {
  LANGS: string[]; LANG_NAMES: string[]; VOWELS: string[]; VOWEL_NAMES: string[]; SRC: Record<string, string>;
  ver(): number; lang(tr: Track | null | undefined): string; vowel(tr: Track | null | undefined): string; vowelAt(s: Song, t: number, k?: number): string; sings(tr: Track | null | undefined): boolean;
  text(n: Partial<Note> | null | undefined): string; kindOf(n: Partial<Note>): number;
  notes(t: number, p: number): WordInfo[];
  split(text: string, lang: string): WordSyl[]; splitNow(text: string, lang: string): Promise<WordSyl[]>;
  pron(word: string, lang: string): WordPron;
  onsets(pat: Pattern, only?: number[] | null): number[][]; lineText(pat: Pattern, groups: number[][]): string;
  /** syllables as text; a pattern's words: over, the notes past the last word; left, the words past the last note */
  /** the section has only the tune that words.tune made last */
  tuned(c: Pick<CommandCtx, 's' | 't' | 'tr'>, k: number): boolean;
  join(toks: string[]): string; line(pat: Pattern): WordLine; sections(s: Song, t: number): (WordLine & { k: number; p: number })[];
  /** the sections that play pattern p; a lyric as verses */
  sharing(s: Song, t: number, p: number): number[]; verses(text: string): string[];
  write(c: CommandCtx, idxs: number[], syl: (Partial<WordSyl> | null | undefined)[]): Op[]; retype(c: CommandCtx, i: number, value: unknown): Op[];
  target(c: CommandCtx, i: number): number; labels(c: CommandCtx): WordLabel[]; shows(tr: Track | null | undefined): boolean;
  menuItems(c: CommandCtx): MenuItem[]; pronItems(c: CommandCtx, word: string, x: Partial<WordInfo>): MenuItem[];
  label(c: CommandCtx, i: number): string; summary(tr: Track): string;
  // (stubs, until a page that shows the words fills them in)
  openLyric(c0?: CommandCtx | null, k?: number): void; editing(): boolean; startEdit(i: number, sess?: number): boolean;
}
interface S88AppApi {
  // (design.js: DESIGN, section 49)
  /** why a NET patch cannot be put on an operator, or '' */
  netIssue(d: unknown): string;
  /** the design tools, in the order the page shows them; ready is false for those still to come */
  DESIGN_TOOLS: { name: string; icon: string; ready: boolean; about: string }[];
  /** the factory patches NEW starts from */
  splPatches: S88AppApi['DESIGN_FACTORY'];
  DESIGN_FACTORY: { name:string; about:string; knobs:string[]; nodes:unknown[][]; wires:unknown[][]; defaults?:number[] }[];
  studioPatches: Record<string,S88AppApi['STUDIOS'][number]['tools'][number]>;
  STUDIOS: { id:string; name: string; short: string; about: string; tools: { name: string; tip: string; about: string; knobs: string[]; defaults: number[]; nodes: [string, string, number, number, Record<string, number>][]; wires: [string, string | number, string, string | number][] }[]; keys: { name: string; tip: string; about: string; ops: (group: string) => [string, CommandArgs][] }[]; pieces: { name: string; file: string; about: string }[] }[]; studioGraph(f: S88AppApi['STUDIOS'][number]['tools'][number]): MicroGraph; // (THE STUDIOS, os/app/studios.js)
  tapeDuration(where:InsWhere):number|null;
  tapeLengths():number[];
  tapeTimes:Record<string,number>;
  studioOn(a: CommandArgs): boolean; // (a studio tool on the track: its button lit)
  DESIGN_MACHINE: { name: string; about: string; ported: boolean }[];
  hasPanel(): boolean;
  panelControl(key:string,scene?:boolean): ScriptWidget | undefined;
  panelButtons:Record<string,string>;
  checkControls(widgets:ScriptWidget[],picture:boolean,origins?:WeakMap<object,number>):number;
  refreshPicture(draft:PictureDraft):Promise<void>;
  panelScope(view:ScriptPanel):MenuItem[];
  panelPlaces():PatternPlaceItem[];
  panelTarget(view:ScriptPanel):number;
  panelRoll(view:ScriptPanel):ReturnType<S88AppApi['consolePreview']>;
  scriptPanel(): ScriptPanel | null;
  closePanel(): void;
  runPanel(src: string): Promise<SplResult>;
  transitionScript(p: ReturnType<S88SplApi['parse']>): boolean;
  listenTransition(draft: boolean): Promise<void>;
  /** the effects of ui/spl/sketches as compiled, their controls and the rooms' commands (docs/HANDWRITING.md, docs/FORK.md) */
  sketches: Record<string, { prog: MicroProg; controls: any[] }>; hand: any; lock: any;
  chalk: {
    go?: { t: number; bar: number };
    kick(tr: Track): number;
    rhythm(s: Song, args: {id: string; k: number; n: number; turn: number} | {source: number; clip?: number}): BeatGrid | null;
    sources(s: Song, t: number): unknown[];
    BOX: string[];
    name(id: string): string;
    howOf(tr: Track): string;
    inkOf(tr: Track): any;
    prunePut(put: number[] | undefined, fromBar: number, toBar: number): number[];
    clip: any;
    why(): string;
    ready(): Promise<any>;
  };
  transforms: S88AppTransformsApi;
  sticky: {
    full(p: { lanes: any[] }, song: Song): boolean;
    plan(s: Song): { tracks: Track[]; lanes: any[]; places: Map<any, any> };
    reason(s: Song, t: number, action: string, args: any): string | undefined;
    recipe(id: string): any;
    picture(note: any): number[];
    wave(recipe: any): { shape: number; pts?: number[][] };
    end(note: any): number;
  };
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
  studioIssue(parsed:ReturnType<S88SplApi['parse']>,spec?:Record<string,unknown>):{line:number;error:string}|null;
  readStudio(src:string):Promise<{title:string; [name:string]:unknown}>;
  splRun(src: string): Promise<SplResult>;
  runHere(src: string, values: Record<string, unknown>, label: string): Promise<{
    ok: boolean; error?: string; line?: number; out: string[];
    cmds: string[]; note: string; vars: Map<string, unknown>;
  }>;
  genreHooks: Record<string, string[]>;
  splCommands(): string[];
  splRemainingArgs(head: string, id: string): string[];
  splCommonPrefix(hits: string[]): string;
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
  editorStudios: {id:string;title:string;icon:string;about:string;play?:string;tools?:{name:string;units?:Record<string,string>;knob:string;values:number[];labels:string[];hint:string}[];tabs?:{id:string;label:string;hint:string}[]}[];
  splStudios: string[];
  splFiles: Record<string, string[]>;
  wipePath(id:number):string;
  splWipes: Record<number,string>;
  splLibraries: Record<string, { fields:Record<string,string[]>; funcs: Record<string,string[]>; uses: string[] }>;
  splCallHint(src:string, caret:number, mode?:SplEditorMode): string;
  splComplete(src: string, caret: number, mode?: SplEditorMode): { insert: string; replace?:number; list: string[] };
  pictureLoops():string[];
  loopStill(name:string,libraries:Map<string,string>):Promise<null|((at:number)=>{px:Uint8Array;pal:number[]})>;
  panelTools: {name: string; label: string; tip: string; pitched: boolean}[];
  SPL_SHIPPED: { kind: string, name: string, about: string, files: string[] }[];
  studies: [string, string, string][];
  scriptAddress():string;
  openScriptAddress(path:string,wanted:()=>boolean):Promise<void>;
  splFind(name: string): string;
  splOpenHint(path: string, src: string): string;
  factoryPanelOpen(): boolean;
  splOpen(name: string, stillWanted?: ()=>boolean): Promise<{ ok: boolean, path: string, src: string }>;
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
  /** SPL's tests (ui/os/app/spl-test.js): where they run (the song set by until its end()), run by name, and a script's own */
  splTestEnv(): SplTestEnv;
  splTest(name: string, say?: (line: string) => void): Promise<SplTestResult[]>;
  splTestText(src: string, file?: string): Promise<SplTestResult[]>;
  splTestLines(src: string): Promise<{ ok: boolean, count: number, bad: number, out: string[] }>;
  splTyped(src: string, on: SplHost, sess: SplSession, r: SplResult): Promise<SplResult>;
  splTestAsk(session: { test(words: string): Promise<{ count: number, bad: number, out: string[] }> }, words: string, say: (line: string) => void): Promise<{ ok: boolean, said: string }>;
  consoleLine(text: string): Promise<{ ok: boolean, error?: string }>;
  // CONSOLES (ui/os/app/consoles.js, docs/CONSOLES.md)
  consoles(): any[];
  consoleNamed(name: string): any;
  consoleNow(s?: any): any;
  /** what SMART MIX's ears aim a song with a console at: its loudness, and each part's place */
  consoleAim(s?: any): Promise<{ target?: number; places: number[]; near: number; eq: 0; inserts: 0 } | null>;
  /** the song's console, put on what has come since */
  consoleAgain(): Promise<Op[]>;
  consoleAt(amount: number): Op[];
  consoleReady(): Promise<void>;
  consoleSays(): any;
  consoleFor(genre: string): any;
  mics(): any[];
  eras(): any[];
  eraNow(s?: any): any;
  speakers(): any[];
  habit(): any;
  habitSongs(): number;
  mixChanges(): any;
  listening: string;
  throughConsole(song: any, name: string, amount?: number): Promise<any>;
  /** the ops that finish the song as an era's records were (mix.era, intel.era) */ eraOps(name: string): Promise<Op[]>;
  /** a song's genre in words, and its rooms (genre-intel-cmds.js) */ genreIntel: GenreIntelCommands;
  consoleNames(): { words: string[], aliases: Record<string, string>, commands: string[], names: string[], funcs: string[] };
  consolePrompt(): string;
  consoleComplete(text: string): { text: string, list: string[] };
  macroNames(): string[];
  macroRecording(): string;
  macroSource(name:string): string | undefined;
  consoleReset(): void;
  /** a line for the Script room's console (ui/room-script.js). False: it is not open */
  consoleList?: (text: string) => boolean;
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
  courseProgress(name: string): { passed: number, skipped: number, at: number, finished: boolean, kept: boolean, done: Record<string, string> };
  courseGuide():{pad?:number;complete?:boolean[];done:number;total:number;ok:boolean;at:number;issue?:CPMark;text:string}|null;
  courseScore(): { cf: CPNote[], cp: CPNote[], at: number, keys: number[], interval?: CPVert } | null;
  /** (FUX, os/app/course.js) the room's grid: the cantus a column a bar, the places to strike, the rows, the line, the
   * intervals, the bars that hold, the first rule broken (want: 'task', yours; else what is shown); its loop; SHOW ME */
  fuxGrid(want?: 'task' | 'example'): any;
  fuxLoop(): void;
  fuxDemo(): boolean;
  fuxShowing(): boolean;
  fuxEndDemo(): void;
  courseText(): string[];
  courseParse(name: string, text: string): any;
  consolePreview(typing?: string): { removed?: Set<number>, from: number, to: number, notes: { s: number, n: number, l: number }[], ghost: { s: number, n: number, l: number }[], error: string, cursor: number, sel: number[] | null, span: number[], drum: boolean, unit: string } | null;
  /** what the tool open makes: MUSIC EFFECT, VIDEO EFFECT or WIPE */
  designTool(): string;
  designHold(on: boolean): void;
  designFlush(id?: string): any;
  /** the tool's designs, each with its place in song.micro */
  designsHere(s: Song): [number, MicroProg][];
  DESIGN_MANGLE_OWN: string[];
  /** (VOICE DESIGN) a voice design's frames as it prints them (none when it does not compile) */
  designVoiceFrames(p: MicroProg): Float32Array[];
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
  designKnobs(g: MicroGraph): number;
  /** the design's program, listed a step a line */
  designCost(p:MicroProg):number;
  /** design.instrument's checks of a description's shape: why it cannot go on an operator, or '' */
  builtIssue(d:unknown):string;
  cancelInstruments?(recorded: Op[]): void;
  /** ops, and changes to the instruments kept in this browser, as one step (os/app/modular.js) */ keepWith(ops: Op[], changes: { before: unknown; item: unknown }[], options?: DispatchOpts): boolean;
  /** a rack of ui/spl/racks run: what it built, or why not */ builtRack(id: string): Promise<any>;
  /** why the last change to a rack was refused ('' it was made) */ rackError?: string;
  /** (THE RACKS) the patch read as a rack, said a cable a line, and written back as SPL */ rackOf(g: MicroGraph | null | undefined, tool?: string): { modules: RackModuleT[]; cables: { from: RackJackT; to: RackJackT; a: string; b: string; kind: string }[] }; rackSay(g: MicroGraph | null | undefined, tool?: string): string[]; rackLook(g: MicroGraph | null | undefined, style?: string): Record<string, string>; rackScript(p: MicroProg | null | undefined): string;
  designDraft(p: MicroProg, source: string, statements: any[]): { trace?: Pick<S88EffectRead,"prog"|"sourceLines">; controls: Record<number, FaceControl>; title?: string; warning?: string; error?: string; line?: number };
  designBuffer(p: MicroProg | null): { text:string|null };
  /** a design as the SPL that makes it, and made again from such a text in its place */ designText(p: MicroProg | null | undefined): string; effectTargets(): {list:EffectTarget[]; active:EffectTarget|undefined}; designFromText(src: string, only?: boolean): Promise<{ ok: boolean; error: string; line: number }>;
}
/** a factory genre as a place in GENRE DESIGN's cube: its tempo, swing, drum hits a bar of 16, steps a bar, year and tradition */
interface GenrePlace { name: string; bpm: number; swing: number; dens: number; steps: number; year: number; fam: string }
interface S88AppApi {
  /** your genres read again and handed to the band */
  designGenreSync(): Promise<unknown>;
  /** GENRE DESIGN's HEAR: what is being auditioned (i the section looped, null the whole sketch), or null */
  designGenreSettled(): Promise<void>;
  designGenreHearing(): { i: number | null } | null;
  /** opens a genre a script made (a map) as a draft: what is wrong with it, or '' */
  designGenreMap(map: GenreMap): string;
  designGenreScript(g: BandGenre, o?: { drums?: string, themes?: string, cycles?: boolean, run?: string }): string; designGenreFile(name: string): string;
  /** GENRE DESIGN's named parts (section 49): the default progression names, the chairs, the most of a kind; a
   * progression typed and said (I VI:MIN IV V:7*2); every genre's parts filled in; the section picked (-1 none); what
   * a section of the draft plays */
  designGenreParts: {
    fieldsOf(g: BandGenre): GenreMap;
    current(): { genre: BandGenre | null, seed: number, dirty: boolean };
    /** is this the name of a genre of yours that is not the one open? */ others(name: string): boolean;
    lanes: { lane: string, name: string }[]; kindsOf(t: number): string[];
    ranges: Record<string, [number, number, number]>; dialOf(name: string): { label: string; rest: number; group: string; about: string } | null;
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
  /** THE GM CARD (os/app/gm.js, section 58): the card as the engine has it, or null when out */
  gmCard(): { in?: boolean; samples?: number; programs?: number; drums?: number; [k: string]: unknown } | null;
  /** the GM program a sound plays (0..127, 128 the kit), -1 when none */
  gmProgramOf(p: Partial<Patch> | null | undefined): number;
  /** a program's label: '001 ACOUSTIC GRAND PIANO' */
  gmLabel(p: number): string;
  /** the card's families, with their programs */
  gmFamilies(): { name: string; programs: number[] }[];
  /** the sound a track is given for program p */
  gmPatch(p: number, from: Partial<Patch>): Patch | null;
}
interface S88AppApi {
  /** KEY ZONES (os/app/zones.js, section 59): the song's zones (none: the input where it always went) */
  zones(s?: Song): KeyZone[];
  keysByChannel(): boolean;
  /** the ops that add a zone for track t: the whole keyboard, the keys above the top zone, or the top zone split */
  zoneAddOps(s: Song, t: number): Op[];
  /** LEARN: the key sets the zone end armed; false when none was */
  zoneLearn(key: number): boolean;
  /** a zone's channel choices (ALL, 1..16) and a track's (OFF, 1..16) */
  ZONE_CH: string[]; TRACK_CH: string[]; TRACK_PORT: string[];
  midiSrc(): number; midiSrcNames(): string[]; midiApply(): void;
}
interface S88AppApi {
  /** THE LOOPER (os/app/looper.js, section 60): loop k as the engine says it */
  lossGroup():{mask:number;names:string;grid:string;tip:string}|null;
  loopCycle(loops?:LoopState[]):{period:number;left:number|null;label:string}|null;
  loopProgress(k:number):number;
  loopOf(k: number): LoopState;
  durationName(n:number):string;
  lossFields():S88AppApi['lossPanels'][string];
  lossIssue(key:string,value:unknown):string;
  durationError(id:string):string;
  durationWords:Map<string,Record<string,number>>;
  durationSteps:number[];
}
interface S88AppApi {
  MSEG_SHAPES: Record<string, Partial<Env>>; // (vintage.js)
  cubeDest(op: Partial<Operator> | null | undefined, k: number, axis: string): string; // (mod.js)
  MSEG_LOOPS: string[]; PARA_MODES: string[]; PARA_TRIGS: string[]; PLACE_RENDERS: string[];
  /** a track's place, its defaults filled */
  placeOf(tr: Track | undefined): PlaceSettings;
  /** (os/app/mix.js) the stage cube's axes, 0..127 each: X AZIMUTH (wrapped), Y DISTANCE (log metres), Z HEIGHT; and the lanes that move them */
  placeAxes: { x(az: number): number; az(x: number): number; y(m: number): number; m(y: number): number; z(el: number): number; el(z: number): number; LANES: string[] };
  /** where a track is at a step of its pattern, as its place lanes put it (null: it does not move) */
  placeAt(s: Song, t: number, step: number): number[] | null;
  /** (os/app/mix.js) an effect's SETTING cube: its three axes (M.FX_CUBE, or an SPL effect's `cube`), null for none */
  fxAxes(s: Song, x: Insert | null | undefined, face?: EffectFace | null, where?: InsWhere & { slot?: number }): FxAxis[] | null;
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
  fmVoice(o: Operator): number[];
  fmK(c: CommandCtx): number;
  fmLabel(kind: string, i: number): string;
  fmWideOp(): number;
  fmPatch(kind: string, fm: number[], name: string): Patch;
  fmImport(file: string, bytes: ArrayLike<number>): Promise<{ ok: boolean; n: number; text: string }>;
  /** the bank page's bank of a kind (the one loaded, else made from the user presets) */
  fmBankOf(kind: string): FmBank;
  /** the bank page's bank for the FM operator in front */
  fmBankNow(c: CommandCtx): FmBank;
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
  splModules: { lib: string; fn: string; title: string; group?: string; args: number[]; about: string }[];
  roomWait(ms: number): Promise<void>;
  roomExec: S88CApi['exec'];
  roomDispatch: S88DocApi['dispatch'];
  roomSong: S88AppApi['setSong'];
  roomRefuses(id?: string): boolean;
  readRoom(src: string, genre?: string, form?: { name: string, lead: boolean, parts?: number[] }[], touch?: (name: string) => void): Promise<any>; genreForRoom(name?: string): any; roomGenre(): any; roomFit(): { ok: boolean, says: string[] } | null; roomPad(): { drum: boolean, steps: number, beat: number, rows: { label: string, n: number, root: boolean, ref: string }[], notes: Note[] } | null; roomTap(n: number, s: number): void; roomKinds: Record<string, { open: (room: any) => Promise<void>, met?: (c: any) => boolean | undefined, act?: (x: any) => Promise<boolean>, step?: () => void, begin?: () => void, keep?: () => () => void, stop?: () => void, close?: () => void, score?: (c: any) => RoomScore | null | undefined, replay?: boolean, loop?: () => void, playing?: () => boolean }>;
  /** pages that are studios: a tile on STUDIOS that opens the page */
  pageStudios: { id: string, page: string, title: string, about: string, icon: string }[];
  /** the DJ decks (os/app/dj.js) */
  dj: { deck(k: number): DjDeckView; xf(): number; apart(): { tempo: number, beat: number, bar: number, ms: number }; xfBeats(): number; set(k: number, o: Record<string, unknown>): void; setXf(x: number): void;
    load(k: number, genre: string, seed?: number): Promise<void>; release(): void; reopen(): void; ready(): boolean; useClock(f: (() => number) | null): void; genres(): string[]; EQ_MIN: number; EQ_MAX: number;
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
  /** the melody lessons' surface (os/app/line-room.js): the line as it stands, where the music is in it, how its notes bend, and what of it goes in a song */
  lineRoom: { now(): any; at(): number | null; flash(): Record<string, number>; how(): LineHow; msStep(): number; changes(): number; made(): { id: string, thing: any } };
  /** the chord lessons' surface (os/app/chords-room.js): the chords as they stand, each in its place, where the music is, what you did */
  chordsRoom: { now(): { key: string, manner: string, bpm: number, hide: boolean, sel: number, places: { word: string, show: string, name: string, notes: number[] | null, names: string[], len: number }[], hits: number[], partials: ChangesPartial[], exact: boolean }; did(): { found: number[], wrong: number, landed: number, last: string, pads: string[], taps: { ms: number, ok: boolean, id: number }[], version: number, heard: number[], answer: number, kept: boolean, flash: number, lit: string, hint: number, said: string }; at(): number | null; place(): number; pads(): { name: string, n: number }[]; total(): number; keys(i: number): number[]; name(word: string): { show: string, name: string }; made(): { id: string, thing: WorldThing | null } };
  /** the rhythm lessons' surface (os/app/rhythm-room.js): the cycle as it stands, where the music is in it, your taps */
  rhythmRoom: { now(): { id: string, t: number, thing: WorldThing | null, hits: Note[], rows: string[], heard: string[], turn: number, kept: boolean }; at(): number | null; taps(): { ms: number, ok: boolean, pad: number, id: number }[]; flash(): number[]; lag(): number; targets(on: unknown): { at: number[], len: number }; late(row: string): number; hands(): { on: unknown, pad?: number }[]; made(): { id: string, notes: Note[], swing: number } };
  /** the voice lessons' surface (os/app/voices-room.js): the piece as it stands, where the music is in it, what you sing */
  voicesRoom: { now(): { id: string, name: string, bpm: number, len: number, voices: { name: string, sound: string, notes: { s: number, n: number, l: number, v: number }[], on: boolean, cents: number, shift: number, moved: number }[], thing: WorldThing | null, taken: boolean, youAre: { on: string, n?: number, secs?: number, kind: string, within?: number } | null }; at(): number | null; heard(voice: string): { s: number, n: number, l: number, v: number }[]; noteAt(voice: string, step: number): { s: number, n: number, l: number, v: number } | null; ladder(): number[]; rung(note: number): number; apart(a: number, b: number): number; nameOf(note: number): string; slot(): number; span(): number; beating(q: unknown): number; taps(): { ms: number, ok: boolean, id: number }[]; down(): boolean; got(): Record<number, number>; made(): { id: string, thing: WorldThing | null } };
  /** the pitch lessons' surface (os/app/pitch-room.js), in cents: the row, the notes held, the note that slides, the string, your tune */
  pitchRoom: { patience: number; now(): { id: string, thing: WorldThing | null, name: string, steps: number[], period: number, names: string[], bars: number[], cents(d: number): number, lit: Set<number>, home: number, path: string, stack: { cents: number, name: string, far: number }[], fifth: number, move: number | null, range: number[], string: number | null, touch: number, rang: number[], missed: boolean, held: number[], pairs: { a: number, b: number, beat: { of: number[], rate: number, off: number } | null }[], chords: { name: string, notes: number[] }[], chord: number, line: { d: number[], l: number }[], shift: number, told: number, hearing: number, taken: boolean }; at(): number | null; beats(a: number, b: number, period?: number): { of: number[], rate: number, off: number } | null; made(): { id: string, thing: WorldThing, play: boolean } };
  /** the surface of the lessons in form and colour (os/app/colour-room.js): the piece as you have it, where the music is in it, your taps */
  colourRoom: { now(): { id: string, thing: WorldThing | null, total: number, blocks: Record<string, unknown>[], parts: Record<string, unknown>[], palette: unknown[], letters: string[], own: number[] | null, line: unknown[], secret: string, wrong: string, guessed: number, kept: boolean }; at(): number | null; taps(): { ms: number, ok: boolean, id: number, slow: boolean }[]; flash(): number; lag(): number; targets(on: unknown): { at: number[], len: number, slow: boolean }; wants(): { on: unknown, n: number } | null; beats(cents: number): number; layerOn(part: string, block: number): boolean; hasNotes(part: string, block: number): boolean; span(part: string, octave?: number): number[]; made(): { id: string, thing: WorldThing | null }; setOps(t: number, set: { level?: number, fine?: number }, patch: Patch): Op[] };
  /** the surface of the lessons on rules and chance (os/app/chance-room.js): the machine (os/music/chance.js), its state and what is so of it, where the music is */
  chanceRoom: { now(): { kind: string, v: Record<string, unknown>, facts: Record<string, unknown>, knobs: Record<string, unknown>, waiting: string[], kept: boolean, len: number, seeds: number[] }; at(): number | null; made(): { id?: string, thing: WorldThing | null } };
  /** the sound lessons' surface (os/app/sound-room.js): the scene, its settings, and the numbers its picture is drawn from */
  soundRoom: { now(): { scene: string, v: Record<string, number>, from: Record<string, number>, kept: boolean, tried: number[], near: number | null, flash: number }; range(k: string): { lo: number, hi: number, by?: number, log?: number, unit: string }; along(k: string, v: number): number; read(k: string): number; defaults(scene: string): Record<string, number>; tones(): { hz: number, level: number }[]; every(): number; rough(a: number, b: number, full: boolean): number; made(): { name: string, bpm: number, len: number, tracks: Track[], micro: MicroProg[] } };
    lineRooms: Record<string, unknown>; lineHelp: Record<string, unknown>; makeLineRoom(name: string, key: string, own: Record<string, unknown>): Record<string, unknown>;
  roomCopy<T>(v: T): T; roomKeep(state: Record<string, unknown>, times?: string[], clock?: () => number): () => void; roomStop(): boolean;
  roomBlocks(): { blocks: string[], order: string[], at: number, missing: string }; roomEar(): { right: number, wrong: number, c: number, picked: number, was: number, ok: boolean, busy: boolean, mine: boolean, need: number, choices: { label: string, alts?: number[][], together?: boolean, pad?: number }[] } | null; roomTiles(): RoomTile[]; room(): any; roomStep(): any;
  roomRack(): MicroGraph | null; roomKnob(module: string, knob: string): RoomKnob | null; roomPattern(): Pattern | null;
  /** the first section where the four main parts all play, round and round */
  roomFull(): void;
  roomMet(): boolean; roomScore(): RoomScore | null; roomMeter(text: string, at: number, lo: number, hi: number, ok: boolean): RoomScore; roomCount(have: number, need: number, word: string): RoomScore; roomTravel(b: { module: string, knob: string, lo?: number, hi?: number }, k: RoomKnob): { lo: number, hi: number, at: (v: number) => number, to: (t: number) => number }; roomTick(): void; roomDropTakes(id: string): void; designHeard(): { peak: number, length: number, prog: string } | null; roomRun(src: string): Promise<string>; roomDropMine(id: string): void; splEdit(src: string, name: string): void; openEditorStudio(id: string): void;
  modularRacks(): { id: string; title: string; icon: string; about: string }[];
  modularBuild(src: string): { src: string; hold: number } | null;
  modularModules(): S88AppApi['splModules'];
  lfoPath(k: number, s?: Song): any;
  filterPath(s?: Song): any;
  formTake(s: Song, list: { i: number; bar: number | null }[]): Op[];
  cubeScripts(): any[];
  cubeGallery(): any[];
  slider: {
    layers(): GenreSliderLayerId[];
    source(): { name: string; inferred: boolean };
    monitor(): Song | null;
    target(): GenreSliderTarget;
    state(): {
      crossings: Record<string, number>; comparing: boolean;
      genre: string; blendGenre: string; blendAmount: number; position: number; seed: number;
      held: Record<string, number>; layers: Record<GenreSliderLayerId, number>;
      account: GenreSliderAccountRow[]; summary: string;
    };
    original(): Song;
    preview(pos?: number): GenreSliderResult;
  };
}

interface PrintTakeIo {
  signal: AbortSignal;
  progress: (p: number) => void;
  error?: (msg: string) => void;
}
interface PrintTakeOptions {
  bytes?: boolean;
  left?: string[];
  io?: PrintTakeIo | undefined;
  delay?: ((n: number) => void) | undefined;
  raw?: boolean | undefined;
  master?: boolean | undefined;
  preMaster?: boolean | undefined;
  bus?: number | undefined;
  tail?: number | undefined;
  fixed?: boolean | undefined;
  wrap?: boolean | undefined;
  file?: boolean | undefined;
  sampler?: boolean | undefined;
  measure?: boolean | undefined;
  name?: string | undefined;
  format?: string | undefined;
  rate?: number | undefined;
  stems?: boolean | undefined;
}
type PrintTakeResult = number | boolean | { sample: number } | { peak: number; lufsI: number; truePeak: number };

interface S88AppApi {
  captureLoop?(): { start:number; length:number; origin:number } | null;
  /** the last recording, and each time round of it */
  takes: { began(): number; id(): number; of(t: number, p: number): Note[][]; now(t: number, p: number): number };
  capture: {
    midi(st:number, a:number, b:number, t:number): boolean;
    latest(): number;
    fresh(): boolean;
    recent(t:number): { notes:unknown[]; bpm?:number; first?:number; length?:number } | null;
    guess(notes:{ms:number; v:number}[]): { bpm:number; first:number };
    learn(on:boolean): void;
    pad(): number | 'learn' | null;
  };
  printedLane(lane:{ target?:{ track?:number } }): boolean;
  frozenPlayback(s:Song): Song;
  freezeRule(before:Song, s:Song): Op[];
  clipboardAudio?: {media:number};
  listenTake(id:number,sensitivity?:number):Promise<{hits:number[];tempo?:{bpm:number;down:number}}>;
  detected?: {bpm?:number;down?:number;hits:number[]};
  capturePart(s:Song,t:number,bar:number,bars:number):Promise<PrintTakeResult>;
  captureAudio: { when(c:CommandCtx,a:CommandArgs):boolean; whyNot(c:CommandCtx,a:CommandArgs):string; run(c:CommandCtx,a:CommandArgs):CommandResult };
  printRules: {
    keys(tr:Track,s:Song,t:number):number[];
    watch?:(t:number)=>PrintTakeIo|undefined;
    whyNot(c:CommandCtx,a:CommandArgs):string;
    sourceChanged(before:Song,after:Song,t:number):string;
    mixOf(tr:Track):Partial<Track>;
    mixer(l:NonNullable<Song['automation']>[number]):boolean;
    belongs(l:NonNullable<Song['automation']>[number],t:number):boolean;
    lanes(tr:Track, keep:boolean):Pattern[];
    generation():number;
  };
  printTake(s:Song,t:number,from:number,to:number,options?:PrintTakeOptions):Promise<PrintTakeResult>;
  printSource(s:Song, t:number): Song;
}

interface Window {
  /** the lessons (ui/learn-engine.js) and their courses (ui/kit/course.js) */ S88Learn?: any; S88Course?: any;
  /** the library's families by name, in the person's language (ui/library-families.js) */
  S88LibraryFamilies: {
    title(name: string): string;
    shelf(id: string): { name: string; note?: string };
    howMade(e: unknown, patchOf: unknown): string;
    rackGroups(list: readonly unknown[]): { name: string; items: unknown[]; families: { name: string; items: unknown[] }[] }[];
    studios(list: readonly unknown[], rooms: readonly unknown[]): { video: unknown[]; world: unknown[]; experiments: unknown[] };
  };
  S88Scripts: {
    recording: boolean;
    read(key: string): Record<string, string>;
    write(key: string, data: Record<string, string>): boolean;
    all(): string[];
    get(name: string): string | undefined;
    keep(name: string, text: string): boolean;
    drop(name: string): boolean;
    key(name: string): string | undefined;
    bound(key: string): string | undefined;
    bind(name: string, key: string): boolean;
    onChange?: () => void;
  };
}
interface S88ScoreCreditInput {
  title?: string;
  composer?: string;
  credit?: string;
  edition?: string;
  source?: string;
  licence?: string;
  licenceUrl?: string;
  note?: string;
}
interface S88ScoresApi {
  refresh(song: Song, title?: string): Promise<Song>;
  check(): Promise<boolean>;
  /** everything on a shelf, asked for once and kept */
  shelf(name: string): Promise<ScorePiece[]>;
  creditForBuiltIn(entry: S88ScoreCreditInput | null | undefined): string;
  count(own: number): number;
  reset(): void;
  builtIn(): Promise<ScorePiece[]>;
  all(): Promise<ScorePiece[]>;
  works(pieces: ScorePiece[]): ScorePiece[];
  tree(works: ScorePiece[]): ScoreFolder[];
  matches(piece: ScorePiece, filter: ScoreFilter): boolean;
  ownSong(piece: ScorePiece): Promise<Song>;
}
interface Window {
  S88Scores?: S88ScoresApi;
}
interface MacroStep {
  tracks: CommandTrack[];
  added?: number | undefined;
  after?: number[] | undefined;
  label?: string | undefined;
  id: string;
  args: CommandArgs;
  front: FrontState;
  op?: Op | undefined;
  at?: number | undefined;
  types: CommandArg[];
  control?: CommandArg | undefined;
  target?: string | undefined;
  count: number;
}
type MacroQuestion =
  | { kind: 'slider'; key: string; label: string; value: number; low: number; high: number }
  | { kind: 'choice'; key: string; label: string; options: (string | number | boolean)[]; low: number; high: number; value: number }
  | { kind: 'toggle'; key: string; label: string; value: boolean };
interface S88AppApi {
  macroQuestions(src: string): MacroQuestion[];
}
interface S88AppApi {
  /** a song in one line: the sounds by name, a line read, made into a song, put in the open one (os/app/one-line.js) */
  oneLine: any;
}
