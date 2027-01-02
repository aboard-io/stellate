// The song kernel's shapes, for TypeScript's checker (tsconfig.json). Not loaded by the page.
// The song as stored is what ui/os/doc/schema.js declares (S.song); these are the fields the kernel's code reads, the
// schema the authority on ranges and defaults. A field the schema has and these do not is an error to fix here.

/** A JSON path into the song: keys and indexes. */
type Path = (string | number)[];

type SetOp = { op: 'set'; path: Path; value: any };
type SpliceOp = { op: 'splice'; path: Path; at: number; n: number; items: any[] };
type MoveOp = { op: 'move'; path: Path; at: number; n: number; to: number };
/** Every change to the song is one of these (ui/os/doc/ops.js). */
type Op = SetOp | SpliceOp | MoveOp;

interface Note {
  ink?: number;
  s: number; n: number; l?: number; v?: number; p?: number; c?: number; r?: number; o?: number; g?: number; a?: number;
  id?: number; lines?: SubLine[]; group?: number; place?: number;
  vc?: number; sp?: number; tup?: number[];
  w?: string; ph?: string; cl?: number; rv?: number; f?: number; j?: number; x?: { b?: number[]; p?: number[]; y?: number[] };
}
/** the score player (docs/SCORE-PLAYER.md), in steps from the song's start: phrases' beginnings, [step, track] who has the tune, and by track [step, velocity, ...] the printed swells */
interface ScorePlay { amount?: number; phrases?: number[]; tune?: number[][]; loud?: number[][] }
interface Mangle { type: string; on?: number; p?: Record<string, any>; prog?: number }
interface Lane { handles?:number[]; steps?:number; tail?:number[]; dst: string; vals: number[]; play?: string; on?: number; shape?: string; intensity?: number }
interface SubLine { from: number; when: 'PLAYS' | 'RESTS'; then: 'PLAY' | 'STOP' }
interface SubGroup { how: 'RANDOM' | 'IN TURN' | 'SHUFFLE'; n: number }
/** where a note is: its step and its key or pad */ type NoteAt = [number, number];
interface SubVar { rep: number; notes: Note[]; groups?: SubGroup[] }
type PanelValue = number | number[] | string;
interface SubPanel { input?: number[]; src: string; controls: { key: string; value: PanelValue }[] }
/** a LIFE SUB's automaton (sub-life.js) */
interface SubLifeData { rule: string; seed?: number; fill?: number; cells?: number[]; wrap?: number; end?: 'AGAIN' | 'NEW' | 'HOLD'; every?: number; step?: number; keys?: 'SCALE' | 'FIVE' | 'ALL'; most?: number; join?: number; v?: number; flat?: number; fresh?: number }
/** ui/os/music/automata.js: a picture's cells and how loud each is, the run of a rule, and the rules there are */
interface LifeFrame { cells: Uint8Array; loud: Uint8Array }
interface LifeRun { rule: { kind: string }; rows: number; cols: number; frame(g: number): LifeFrame; length(g?: number): number }
interface LifeRule { family: string; name: string; rule: string; about: string; from: string; fill: number }
interface S88AutomataApi {
  readonly FAMILIES: readonly (readonly string[])[];
  begin(o: { rule: string; rows: number; cols: number; wrap?: number | boolean; seed?: number; fill?: number; cells?: number[] | null; end?: string }): LifeRun;
  notes(f: Pick<LifeFrame, "loud">, rows: number, cols: number,
    o: { most?: number; join?: number | boolean; v?: number;
      flat?: number | boolean; fresh?: number | boolean }): { c: number; r: number; len: number; v: number }[];
  shape(name: string, rows: number, cols: number, rule: string): number[] | null;
  shapesFor(rule: string): { id: string; name: string }[];
  typed(text: string): string | null; nameOf(rule: string): string; longest(rows: number, cols: number): number;
  RULES: LifeRule[]; SHAPES: [string, string][]; [k: string]: any;
}
/** ui/os/doc/sub-life.js: what a LIFE SUB's settings make of its box */
interface LifeGrid { keys: number[]; rows: number; cols: number; step: number }
type LifeSettings = Required<Omit<SubLifeData, 'cells'>> & { cells?: number[] };
interface S88SubLifeApi {
  DEFAULTS: LifeSettings; ENDS: string[]; KEYS: string[];
  of(u: Partial<Sub>): LifeSettings; ruleOf(t: unknown): string | null; isShape(t: string): boolean;
  grid(s: SongData, drum: boolean, u: Sub, tr?: Track): LifeGrid; run(s: SongData, drum: boolean, u: Sub, tr?: Track): { l: LifeSettings; g: LifeGrid; run: LifeRun };
  asked(s: SongData, drum: boolean, u: Sub, a: Record<string, unknown>, tr?: Track): Record<string, unknown>; change(l: Partial<SubLifeData> | null | undefined, by: Record<string, unknown>): SubLifeData | null;
  pictureAt(u: Sub, plays: number): number; notesOf(s: SongData, drum: boolean, u: Sub, g: number, tr?: Track): Note[];
  cellsFrom(s: SongData, drum: boolean, u: Sub, notes: Note[], joined: boolean, tr?: Track): number[]; rebase(s: SongData, drum: boolean, u: Sub, to: Partial<Sub>, tr?: Track): SubLifeData | null | undefined;
}
/** ui/os/doc/sub-types.js: the types of SUB, one entry each (its header says what an entry has) */
interface SubTypeDef { id: SubTypeId; name: string; tip: string; own?: boolean; dock?: string; over?: string; field?: 'life'; schema?(b: any): any; enter?(x: any): Op[]; leave?(x: any): Op[]; notes?(s: any, drum: boolean, u: any, plays: number, tr?: Track): any[] }
interface SubPass { plays: number; die: number[] }
interface S88SubTypesApi { LIST: SubTypeDef[]; ids: SubTypeId[]; get(id: string): SubTypeDef | undefined; of(u: any): any; fields(b: any): { [k: string]: any }; bySection(s: Song): ((SubPass | null)[] | null)[] | null; grown(s: any, t: number, pat: any, sec: number): { at(pass: number): Note[]; forEach(visit: (notes: Note[], i: number) => void): void } | null }
type SubTypeId = 'NOTES' | 'LINKS' | 'LIFE';
interface Sub { type?: SubTypeId; life?: SubLifeData | null; panel?: SubPanel; s: number; len: number; lo: number; hi: number; sel?: number; vars: SubVar[] }
type TransformParamValue = string | number | boolean;
type TransformParams = Record<string, TransformParamValue>;
interface TransformCell {
  r: number; c: number; tile: string; params?: TransformParams;
  down?: boolean; up?: boolean; mute?: boolean; bypass?: boolean;
}
interface TransformProgram {
  id: string; name: string; about?: string; rows: number; cols: number; seed: number;
  live?: boolean | number;
  cells: TransformCell[];
}
interface LiveTransform {
  program: TransformProgram; live: boolean | number; outputs?: Note[][];
  sourceFrom?: number; sourceTo?: number; seed?: number;
  origLen?: number; origName?: string;
}
interface Song {
  transforms?: TransformProgram[];
  transformLinks?: (LiveTransform & {
    extension?: { k: number; scene: string; bars: number; to: number };
    placedIn?: string; addedClef?: unknown; voicesMade?: unknown[];
    id: string; sourceTrack: number; sourcePattern?: number; targetTracks: number[]; baseNotes?: Note[];
  })[];
}
interface Pattern {
  transform?: (LiveTransform & { sourceNotes: Note[]; fragment?: number }) | null;
  /** Marks held with this pattern while another loop plays. */
  chalk?: Track['chalk'];
  /** written for a clip; what its clips name it by; it only keeps a place (os/doc/cells.js) */ made?: number; id?: number; spare?: number; /** the notes as a hand drew them (os/doc/chord-move.js) */ drawn?: { sign: string; chords: Prog; len?: number; notes?: Note[] }[] | null; /** notes under page transforms */ shaped?: object | null; /** words with no note to sing them (os/app/words.js) */ wordsLeft?: string; padSteps?: number[]; name: string; len: number; notes: Note[]; mangles: Mangle[]; lanes: Lane[]; subs?: Sub[]; spans?: Span[]; srcs?: ClipMusic[] }
/** the music of a clip, as a pattern keeps it beside its notes. hand: steps that were changed on one time round only (os/doc/cell-music.js) */
interface ClipMusic extends Omit<Pattern, 'name' | 'spans' | 'srcs' | 'mangles' | 'lanes' | 'made' | 'id' | 'spare' | 'drawn' | 'chalk'> { mangles?: Mangle[]; lanes?: Lane[]; hand?: { at: number; notes?: Omit<Note, 's'>[]; lanes?: Record<string, number> }[] }
/** a clip in a pattern that was written for one part, and where it is in its own music (os/doc/cells.js) */
interface Span { s: number; len: number; name?: string; on?: number; more?: number; at?: number; loop?: number; src?: number; plays?: number; stop?: number; nat?: number; rest?: number; of?: number; die?: number[]; mute?: number[] }
/** Sound-bearing fields shared by tracks, bank entries and rack units. */
interface SoundSlot {
  mode?: number;
  patch?: Patch | null | undefined;
  kit?: Patch[] | null;
  sounds?: SoundSlot[];
  layers?: SoundSlot[];
  units?: Record<string,SoundSlot>;
}
interface Sound { name: string; patch?: any; kit?: any[] | null; layers?: { patch: Patch | null | undefined }[] }
interface LossRoute {
  slit?:number; contrast?:number; filmRate?:number; weave?:number; grain?:number; dust?:number;
  rpm?:number; groove?:number; eccentric?:number; bleed?:number; scratch?:number; crackle?:number;
  target?:number; amount?:number; period?:number; shape?:number; offset?:number;
  depth?:number; width?:number; height?:number; reflections?:number; damping?:number; axis?:number;
  medium?:number; stock?:number; playback?:number; speed?:number; bias?:number; wear?:number; drive?:number;
  hiss?:number; wow?:number; flutter?:number; dropout?:number; seed?:number;
  copy?:number; listen?:number; hz?:number; bits?:number; linear?:number; on?:number; monitor?:number; solo?:number; bypass?:number; grid?:number; length?:number; inputSteps?:number; inserts?: any[] }
interface ExtPluginMacroMapEntry {
  paramId: number;
  name: string;
  lo: number;
  hi: number;
}
interface ExtPlugin {
  slot: number;
  uid?: string;
  id?: string;
  pluginId?: string;
  name?: string;
  format?: string;
  vendor?: string;
  bundlePath?: string;
  fileOrIdentifier?: string;
  uniqueId?: number;
  deprecatedUid?: number;
  isInstrument?: number | boolean;
  bypass?: number;
  latencySamples?: number;
  params?: Record<string, number>;
  macros?: number[];
  macroNames?: string[];
  macroMap?: (ExtPluginMacroMapEntry | null)[];
  stateB64?: string;
  stateRef?: string;
  preferFreeze?: number;
  frozenMediaId?: number;
  frozenName?: string;
  frozenHash?: string;
  state?: string;
}
interface Track {
  midiKnobs?: Record<string, string>;
  layers?: { patch: Patch | null | undefined }[];
  /** the lock, and what is drawn on the track's sheet (os/doc/lock.js, chalk.js) */
  lock?: any; chalk?: any;
  stickies?: { program?: TransformProgram | null; id: string; bar: number; beats: number; amount: number }[];
  freeze?: { media:number, stale?:number } | undefined;
  comps?: AudioComp[] | undefined;
  bounce?: {media:number; delay?:number; from?:number; end?:number; added?:number; moved?:number; mute?:number; solo?:number; clips?:Track['clips']; comps?:Track['comps']} | undefined;
  skipStem?: number;
  /** a studio that is its instrument, or a rack's controllers (os/core/hosts.js) */
  host?: { id: string; v?: number; name?: string; notes?: string; cc?: Record<string, string>; state?: any } | null;
  /** the synth on the Table that this track stands at (docs/ROOM-SYNTHS.md) */ stands?: number;
  roomOut?: number; detached?: number;
  lossSends?: number[];
  auxOut?: number[];
  /** the machines in its rack that have a beat of their own, by id (os/core/rack-tracks.js) */
  units?: Record<string, any>;
  /** the preset its instrument began from (ui/os/core/rack-presets.js) */ preset?: { for: string; of: string; id: string; name: string; sum: string } | null;
  name: string; color?: string; mode: number; patch?: any; kit?: any[] | null; lyric?: string; word?: number;
  /** the VECTOR: on, where its point is (0 to 100), and the path it goes round */
  level?: number; pan?: number; /** where it stands on the stage, front to back (os/app/stage.js) */ depth?: number | null; height?: number; spaceLfo?: SpaceLfo | null; voicePlaces?: VoicePlace[] | null; width?: number; sends?: number[]; mute?: number; solo?: number; padMute?: number; padSolo?: number;
  patterns: Pattern[]; cur?: number; div?: number; groove?: number; human?: number; shuffle?: number; dynamics?: number; snap?: number; midiCh?: number; midiPort?: number; midiOutCh?: number; midiLocal?: number; console?: number; follow?: string;
  insert?: any; inserts?: any[]; decay?: number; dac?: string; tuning?: any; para?: string; paraTrig?: string; place?: Partial<PlaceSettings>; role?: string; sounds?: Sound[];
  kindWas?: object | null; mixWas?: object | null; mic?: { name: string; near?: number } | null; autoMode?: string;
  /** the track whose instrument its notes play (-1 or none: its own) */
  playsInto?: number; still?: number;
  lang?: string; vowel?: string; wordsFrom?: number;
  
  eq?: any; out?: number | undefined; vca?: number; free?: number; freeKind?: string; timeBase?: string; fps?: number; freeClips?: any[]; sendPre?: number[]; phase?: number; vid?: number; clips?: any[]; clock?: any;
  /** the inputs and outputs, and the plug-ins the track keeps (os/app/host-io-commands.js) */
  arm?: number; monitor?: string; inputBus?: number; outputBus?: number; cueSend?: number[]; extPlugins?: ExtPlugin[]; joins?: LabJoin[];
}
/** beats: how much later an echo is; was: the singer's own settings, to go back to */
/** one of a choir (M.choirOf): the part of a note, 1 the tune, 3 a third over it, -8 an octave under; and which of M.SINGERS, the sound's own if not said */
interface ChoirMember { sings?: number; voice?: number | null }
interface Scene { /** the scene it is a copy of, made for a clip (os/doc/cells.js) */ made?: string; id: string; name?: string; pats: number[]; padMute?: number[]; color?: string; lanes?: Lane[]; prog?: string; /** its picture in the film (os/app/film.js) */ picture?: any }
interface Section { /** cut from the one before it, which had so many bars; put after the end, for a clip (os/doc/cells.js) */ on?: number; grown?: number; transition?: { beat?:number; beats?:number; mode: string; title?: string; source?: string; steps?: {op:string; parts:number}[]; seed: number; length?: string; mix: number } | null; scene: string; bars: number; repeat?: number; pc?: number[]; vowel?: string[]; /** its own picture, and the change it comes in with (os/app/film.js) */ picture?: any; entrance?: any }
/** a chord of a sequence. As the composer voices it (each optional): voicing, the notes in semitones from the root
 * placed at C4 (H.voicingRoot: 60 + the root's pitch class), the whole chord as it sounds; addBass (1), the root
 * doubled an octave below; pedal, a bass note held under this chord and the span - 1 chords after it */
interface Chord { deg?: string; root?: string; q: string; inv?: number; bass?: string; beats: number; tr?: number; voicing?: number[]; addBass?: number; pedal?: ChordPedal }
/** a held bass: a note's name (as bass), and how many chords it holds under, this one first (1: this chord alone) */
interface ChordPedal { note: string; span: number }
interface Prog { /** rotation in beats made for a clip */ clipAt?: number; id: string; name?: string; chords: Chord[]; home?: Chord | null }
/** a bus (song.buses; docs/machine/mix.md): what tracks play into (out) and send to */
interface Bus { name?: string; color?: string; level?: number; pan?: number; depth?: number | null; height?: number; spaceLfo?: SpaceLfo | null; sends?: number[]; sendPre?: number[]; inserts?: Insert[]; joins?: LabJoin[]; [k: string]: any }
/** an effect slot in a genre */
interface SongFx { type: string; p: number[]; ret?: number; sync?: number; div?: number; feed?: number; [k: string]: unknown }
/** a table set of the song's own (song.tables): its frames as text, its cube's sides, the design it was printed from */
interface SongTable { name: string; frames: string[]; dims?: number[]; design?: number }
/** what a song may use of the engine, each a number or free (os/app/limits.js; src/stellate88/SongLimits.h) */
interface SongLimits { tracks?: number; voices?: number; operators?: number; slots?: number; effects?: number; rate?: number; bits?: number; memory?: number; converter?: string }
interface LimitField { key: string; name: string; lo: number; hi: number; unit: string; tip: string }
interface LimitPreset { name: string; about: string; limits: SongLimits }
/** ui/os/doc/limits.js: window.S88Limits */
interface S88LimitsApi { FIELDS: LimitField[]; PRESETS: LimitPreset[]; CONVERTERS: string[]; of(s?: SongData | null): SongLimits; presetOf(s?: SongData | null): string; text(key: string, s?: SongData | null): string; set(s: SongData, key: string, v: unknown): Op[]; preset(s: SongData, name: string): Op[] }
/** the master section (song.mix: every field optional; M.MIX_DEFAULTS has what a song leaves out) */
interface SongMix {
  joins?: LabJoin[];
  consoleDrive?: number; consoleOn?: number; gain?: number; monoBass?: number; monoHz?: number; width?: number; comp?: number; glue?: number; tape?: number; limiter?: number; ceiling?: number; bits?: number;
  dither?: number; eq?: any; inserts?: Insert[]; [k: string]: unknown;
}
/** a song as it comes (a file, a factory record, a song being built): what readSong fills in may be missing */
interface SongData {
  videoLab?: PictureLab | null;
  /** the film: its own strip of scenes, or following the music (os/app/film.js) */
  film?: any;
  v?: number; name?: string; note?: string; id?: string; bpm?: number; swing?: number; swingDiv?: number; key?: number; scale?: string; tuning?: any; ref?: { n: number; hz: number } | null;
  master?: number; tracks: Track[]; tempo?: { bar: number; bpm: number; to?: string }[]; swell?: number; play?: ScorePlay | null; meter?: { num: number; den: number; groups?: number[]; unmetered?: number; cycleName?: string; step?: number; turned?: number } | null;
  theory?: {
    rhythm?: string; scale?: string; tuning?: string; guide?: string; example?: string; own?: WorldThing[];
  } | null;
  scenes: Scene[]; sections: Section[]; curScene?: number;
  prog?: { text?: string; bars?: number }; progs?: Prog[]; perform?: any; seed?: number; micro?: MicroProg[];
  tables?: SongTable[]; band?: any; pron?: Record<string, string>; fold?: any; machine?: any; limits?: SongLimits | null; mix?: SongMix; drawings?: {clips:(VidClip|null)[];motion:(MotionScene|null)[]}|null; buses?: Bus[]; remix?: any; cubes?: any[]; paths?: LibPath[]; zones?: KeyZone[]; loops?: SongLoop[] | undefined; loss?: LossRoute[] | undefined; lossDry?: number; sampleLoops?: Record<string, number[]>; importEra?: number;
}
/** a song loaded (S88Schema.readSong's): its effects, its master section and its chord progressions always there */
/** KEY ZONES (section 59): keys lo..hi on channel ch (0 any), struck vlo..vhi, to track t moved tr; pedal: the sustain pedal reaches it */
interface KeyZone { t: number; lo: number; hi: number; ch?: number; tr?: number; vlo?: number; vhi?: number; pedal?: number; thru?: number }
interface SongLoop { firstMedia?:number; latestMedia?:number; passCount?:number; passPhase?:number; k: number; media: number; steps: number; at?: number; level?: number; fade?: number; track?: number; stop?: number }
interface SongIoHwInsert { sendBus?: number; returnBus?: number; latencySamples?: number; calibrated?: number }
interface SongIo {
  deviceName?: string; sampleRate?: number; bufferSize?: number;
  inputChannels?: number; outputChannels?: number;
  lowLatencyLimitMs?: number; lowLatencyActive?: number;
  inputBuses?: { id: string; name: string; firstCh: number; width: number; enabled: number }[];
  outputBuses?: { id: string; name: string; firstCh: number; width: number; enabled: number }[];
  cues?: { name: string; outBus: number; level: number; preFader: number }[];
  midiPorts?: unknown[];
  hwInsert?: SongIoHwInsert;
}
interface Song extends SongData { /** who stands on the stage hears this room (os/app/stage.js) */ stage?: Record<string, unknown> | null | undefined; tapeTable?: { tape?: {media?: number; worn?: number}; media?: number; sends?: number[]; sendPre?: number[]; [k: string]: unknown } | null | undefined; automation?: {id?: string; mode?: 'offset' | 'override'; points?: {bar:number; val:number; curve?:string}[]; name?: string; on?: number | boolean; target: { track?:number; pad?:number; module?:string; k?:number; label?:string; lo?:number;hi?:number;param:string }}[] | undefined; io?: SongIo; markers?: { id: string; name?: string; timeBase?: string; at: number; color?: string }[]; name: string; bpm: number; buses: Bus[]; mix: SongMix; progs: Prog[] }

/** ui/os/doc/ops.js: window.S88Ops */
interface S88OpsApi {
  replaceSound(path:Path,value:unknown):Op;
  isSoundLoad(op:Op):boolean;
  clone<T>(x: T): T;
  /** X made again as this page's own, where a room's page made it (a room that is held is never let go) */
  ours<T>(x: T): T;
  get(doc: any, path: Path): any;
  apply<D>(doc: D, op: Op): D;
  invert(doc: any, op: Op): Op;
  /** what was done from WAS to ITS, done to NOW */
  follow(was: any, its: any, now: any, there?: (path: Path) => Path | null): any;
  applyAll<D>(doc: D, ops: Op[]): D;
  invertAll(doc: any, ops: Op[]): Op[];
  equal(a: unknown, b: unknown): boolean;
  diff(a: unknown, b: unknown, path?: Path, out?: Op[]): Op[];
  set(path: Path, value: unknown): Op;
  splice(path: Path, at: number, n: number, items?: unknown[]): Op;
  insert(path: Path, at: number, ...items: unknown[]): Op;
  remove(path: Path, at: number, n?: number): Op;
  move(path: Path, at: number, n: number, to: number): Op;
  describe(op: Op): string;
  _spl?: S88SplApi | null;
}

interface SampleZone {
  sfz?: number; group?: string; root?: number; lo?: number; hi?: number;
  vel?: number; rr?: number; tune?: number; loop?: number[] | null; peak?: number;
}
/** A checked song before filling defaults. */
interface OldPicture {
  gen?:string; k?:number[]; text?:string; font?:string; look?:string; clip?:number; trig?:string;
  mute?:number; solo?:number; fader?:number; blend?:string; x?:number; y?:number; zoom?:number;
  rotX?:number; rotY?:number; rotZ?:number; speed?:number; loopA?:number; loopB?:number; ping?:number;
  fx?:number; wprog?:number; env?:{on:number}; level?:number; hue?:number; bright?:number;
  variation?:{rate?:number;offset?:number}; lyrics?:number; bars?:number;
}
interface OldVideo {
  channels?:OldPicture[]; generators?:OldPicture[]; fps?:number;
  cues?:{ch:number;bar:number;do:string;beats:number;generator?:number;slot?:number;text?:string;mangle?:OldPicture['variation']}[];
  kara?:{on:number;t:number;bars:number};
  master?:{pulse?:number;strobe?:number;screen?:string;scan?:number;trails?:number;echo?:number};
  clips?:((VidClip & Pick<OldPicture,'variation'>)|null)[];
  motion?:(MotionScene|null)[];
}
interface RawSong {
  video?:OldVideo;
  automation?:Song['automation'];
  drawings?: Exclude<Song['drawings'],undefined>;
  videoLab?: PictureLab | null;
  v?: number; id?: string; name?: string; bpm?: number; seed?: number; curScene?: number;
  tracks?: Track[]; scenes?: Scene[]; sections?: Section[]; progs?: Prog[];
  key?: number; scale?: string; prog?: Exclude<SongData['prog'], undefined>; tables?: SongTable[]; perform?: object;
  master?: number; loss?: LossRoute[] | undefined; theory?: Exclude<SongData['theory'], undefined>; remix?: { target?: number } | null;
  fold?: unknown[]; media?: unknown; recordings?: unknown; clips?: unknown; loop?: unknown;
  band?: { genre?: string; moreLike?: { to?: string }; members?: number[]; added?: { track: number }[] } | null | undefined;
  buses?: Bus[]; mix?: SongMix; loops?: SongLoop[] | undefined; cubes?: unknown[]; tapeTable?: Song['tapeTable'];
  userSamples?: { index: number; right?: string | undefined; wrap?: boolean | undefined; zone?: SampleZone | undefined }[];
}

/** a scene's music (names.js): tracks playing notes, how full, whether the drums play */
interface SceneMeasure { n: number; fill: number; drums: boolean }
/** ui/os/doc/names.js: window.S88Names. Its songs are raw: the migration hands it songs not yet checked. */
interface S88NamesApi {
  measure(song: RawSong, sc: unknown): SceneMeasure;
  peakWord(song: RawSong): string;
  roles(song: RawSong, extra?: string[]): { sec: string[]; secs: { scene: string; bars?: unknown; repeat?: unknown }[]; alone: string[] };
  sceneNames(song: RawSong, ids: string[]): string[];
  nameFor(song: RawSong, pats: number[], at?: number, bars?: number): string;
  generic(name: unknown): boolean;
  copyName(song: RawSong, name: unknown): string;
}

/** ui/os/doc/fold.js: window.S88Fold */
interface S88FoldApi { fold<T extends RawSong | null | undefined>(s: T, most?: number): T; MAX: number }
/** ui/os/doc/sends-to-buses.js: window.S88SendsToBuses */
interface BusSendSlot { type?: string | undefined; on?: number | undefined; name?: string | undefined; ret?: number | undefined; feed?: number | undefined; boost?: number | undefined; mix?: number | undefined; mode?: number | undefined; p?: number[] | undefined }
interface BusSendHost { sends?: number[] | undefined; sendPre?: number[] | undefined }
interface BusLike { name?: string | undefined; color?: string | undefined; level?: number | undefined; out?: number | undefined; sends?: number[] | undefined; sendPre?: number[] | undefined; inserts?: BusSendSlot[] | undefined }
interface BusSoundHolder { patch?: { strip?: BusSendHost | null | undefined; ops?: { out?: number | undefined }[] | undefined } | null | undefined; kit?: ({ strip?: BusSendHost | null | undefined; ops?: { out?: number | undefined }[] | undefined } | null | undefined)[] | null | undefined }
interface BusTrackLike extends BusSoundHolder { out?: number | undefined; roomOut?: number | undefined; vca?: number | undefined; auxOut?: number[] | undefined; sends?: number[] | undefined; sendPre?: number[] | undefined; sounds?: (BusSoundHolder | null | undefined)[] | null | undefined; mixWas?: { was?: object | null | undefined; set?: object | null | undefined } | null | undefined }
interface BusSongLike { v?: number | undefined; buses?: BusLike[] | null | undefined; fx?: (BusSendSlot | null | undefined)[] | null | undefined; fxOrder?: number[] | null | undefined; tracks?: (BusTrackLike | null | undefined)[] | undefined; scenes?: (object | null | undefined)[] | null | undefined; perform?: object | null | undefined; tapeTable?: BusSendHost | null | undefined; automation?: ({ target?: { module?: string | undefined; k?: number | undefined; param?: string | undefined; lo?: number | undefined; hi?: number | undefined } | null | undefined } | null | undefined)[] | null | undefined; stage?: { bus?: number | undefined } | null | undefined; mixWas?: { was?: object | null | undefined; set?: object | null | undefined } | null | undefined }
interface S88SendsToBusesApi {
  buildReturns<T extends BusSongLike>(s: T): T & { buses: BusLike[] };
  follow(s: BusSongLike, next: readonly (BusLike | undefined)[], map: (g: number) => number): Op[];
  effect<T extends BusSendSlot>(f: T, type: string): T & { mix: number; type: string };
  /** what a bus is for: 'space', 'echo', 'colour' or '' */
  kindOf(b: BusLike | null | undefined): string;
  /** the buses that are only sent to, by number */
  returns(s: BusSongLike): number[];
  like(from: BusSongLike, to: BusSongLike): number[];
  sent(sends: readonly number[] | null | undefined, map: readonly number[], n: number): number[];
  takeReturns(s: BusSongLike, from: BusSongLike): number[];
  NAMES: Record<string, string>;
}
/** what the fold-down did to a song (song.fold) */
interface FoldReport { name: string; how: string; into: string; sound?: number }

/** an undo step (store.js): the ops, and the ops that undo them */
interface HistoryEntry { label: string; ops: Op[]; inv: Op[]; merge?: string | null; inPlace?: boolean; /** recorded by the engine */ heard?: boolean }
/** how a dispatch is remembered (store.js) */
/** where a gesture began (store.js) */
interface Mark { songs: number; after: HistoryEntry | null }
interface DispatchOpts { label?: string; history?: boolean; played?: boolean; settles?: boolean; trial?: boolean; again?: () => unknown; source?: 'user' | 'engine' | 'remote'; merge?: string | null }
/** what a listener is told besides (store.js) */
interface DocNews { played?: boolean; look?: boolean; others?: Op[] }
/** ui/os/doc/store.js: window.S88Doc */
interface S88DocApi {
  checkpoint(): () => void;
  /** work done to the song only to see what comes of it: all is put back, and nobody is told */ apart<T>(work: () => T): T;
  /** another song stands here, as it is, while something is done apart */ stand(song: Song): void;
  refuseEdit?: () => boolean;
  /** what must hold of a part of the song whoever changed it, and who says why a change was refused */
  rules: ((was: Song | null, is: Song, ops?: Op[], o?: { source?: string }) => Op[] | { no: string } | null)[]; onVideoNotice?: (message:string)=>void; onRefused: ((why: string) => void) | null;
  history: HistoryEntry[]; future: HistoryEntry[]; errors: string[];
  listeners: ((why: string, applied: Op[], recorded: Op[], more?: DocNews) => void)[];
  /** those that only keep what is in front with the song: told of what is only tried too */
  followers: ((why: string, applied: Op[], recorded: Op[], more?: DocNews) => void)[];
  log: { label?: string; ops: Op[]; source: string }[] | null;
  readSong(input: unknown, quiet?: boolean, reportVideo?: boolean): Song | null;
  load(song: SongData | RawSong | string, o?: { name?: string | null | undefined; beforeLoad?: (() => void) | undefined; opening?: boolean | undefined; reportVideo?: boolean; undoable?: boolean; merge?: string | undefined; label?: string; keepHistory?: boolean; quiet?: boolean; source?: 'remote' }): boolean;
  ensure(): void;
  dispatch(ops: Op[], o?: DispatchOpts): boolean;
  receive(ops: Op[], label?: string): boolean;
  seal(): void;
  /** a gesture under one hand: the step it began after, and everything since made one step */
  settle(ops: Op[], step?: HistoryEntry): boolean;
  mark(): Mark; gather(mark: Mark | null, label?: string): void;
  /** what is only tried (trial) is taken off */
  tried(): boolean; trying(): boolean; beneath<T>(work: () => T): T;
  /** each track's number, and its patterns', which stay with them */
  whos(): { id: number; patterns: number[] }[];
  /** a run of commands: no step of undo is let go of until it ends */
  begin(): void;
  end(): void;
  /** (SPL, 53) the undo steps since history had `from`, made one */
  collapse(from: number, label: string): void;
  cancelRun(from:number, redo:HistoryEntry[]):void;
  /** what is made ready for a step that may come: it goes under that step, or back as if it had never been. null: nothing was made */
  ready(work: () => void): { under(step: HistoryEntry): void; back(): void } | null;
  /** what a hand does until it is let go: kept, or cancelled as if it had never been (ui/kit/hold.js) */
  provisional(): { keep(): void; cancel(): void };
  /** what a room takes only to open, unless it has it: in the song, but no step of undo until a command writes the song */
  look<T>(label: string, work: () => T, has: () => boolean): T | undefined;
  /** the room is closed; true when what it took has gone again, false when it is kept, or there was nothing */
  /** (room: only if it is that one still, which room() told) */
  lookDone(room?: unknown): boolean; room(): unknown;
  /** is something only looked at? Kept with nothing changed, it is a step of undo */
  looked(): boolean; keep(): boolean;
  /** the song to save, send or export: without what is only looked at, and as it is when nothing plays */
  own(): Song;
  /** set by the page: what is chosen now, and the way to choose it again; a song without what plays has moved in it */
  here: (() => () => void) | null; atRest: ((song: Song, whole?: boolean) => Song) | null;
  /** which document this is, and which look at it */
  standing(): { song: number; look: number };
  /** how many songs have been loaded */
  loads: number;
  /** another song that something put in M.song comes in, as ops. False at once when it is the store's own */
  sync(label?: string): boolean;
  undo(): string | null;
  redo(): string | null;
  canUndo(): boolean;
  canRedo(): boolean;
  /** the recorded operations that a listener has tied something to: a merge leaves them in their step */
  noted: WeakSet<Op>;
  clearHistory(): void;
  fromEngine(ops: Op[], label?: string): boolean;
  engineSong(song: SongData | RawSong | string, label?: string, take?: number): boolean;
  /** is M.song the song the store left there? */
  knows(): boolean;
}

/** a SUB's box: steps s..s+len-1, rows lo..hi */
interface SubRect { s: number; len: number; lo: number; hi: number }
/** ui/os/doc/edits.js: window.S88Edits. Each takes the song (never changes it) and returns the ops that make the edit;
 *  t a track, p a pattern, k a scene or section (as named), i a note or mangle, j a lane. */
interface S88EditsApi {
  boundPattern(s: Song, t: number, p: number): Pattern;
  roomBus(s: Song): number;
  away(s: Song, t: number): Op;
  disconnect(s: Song, t: number, g?: number): Op[];
  leaveRoom(s: Song): Op[];
  followKnobs: (path: Path, knobs: any, prefix: string, map: (n: number) => number) => Op[];
  /** a key's remap when tracks are removed, moved or copied: the desk's logic puts it in (the kernel calls up to no page) */
  keyRemap: null | ((s: Song, map: (t: number) => number) => Op[]);
  newSceneId(s: Song): string;
  MAX_SCENES: number; SCENES_MAX: number; SCENES_FULL: string;
  sceneRoom(s: Song): boolean;
  padLength(p: Pattern, pad: number): number;
  setPadLength(s: Song, t: number, p: number, pad: number, value: number): Op[];
  gridLength(p: Pattern, drums: boolean): number;
  livePads(tr: Track | undefined): number;
  scenePads(sc: Scene | undefined, t: number): number;
  // tracks
  addTrack(s: Song, o?: Record<string, unknown>): Op[];
  removeTrackWrites: string[];
  removeTrack(s: Song, i: number): Op[];
  duplicateTrack(s: Song, i: number): Op[];
  /** PLAYS INTO: the track whose instrument t plays (-1 its own), the tracks that play into t, why t cannot play into to, and the change */
  tempoFactors(s: Pick<Song, 'bpm' | 'tempo'>): [number, number];
  tempoTo(s: Pick<Song, 'bpm' | 'tempo' | 'sections'>, bpm: number, cell?: number | null, current?: Pick<Song, 'bpm' | 'tempo'>): Op[];
  playsInto(s: Song, t: number): number; handsOf(s: Song, t: number): number[]; whyNotInto(s: { tracks: Track[]; limits?: Song['limits'] }, t: number, to: number, set?: boolean): string; playInto(s: Song, t: number, to: number): Op[];
  moveTrack(s: Song, from: number, to: number): Op[];
  // track sounds
  setPc(s: Song, k: number, t: number, v: number): Op[];
  setSectionVowel(s: Song, k: number, t: number, v: string): Op[];
  addSound(s: Song, t: number): Op[];
  editSound(s: Song, t: number, p: number): Op[];
  removeSound(s: Song, t: number, p: number): Op[];
  // patterns
  fillPattern(q: Omit<Pattern, 'mangles' | 'lanes'> & { mangles?: Mangle[]; lanes?: Lane[] }): Pattern;
  newPattern(name: string, len: number): Pattern;
  freshId(s: Song): number; ownPattern<P extends Pattern>(s: Song, q: P): P;
  PATTERNS_MAX: number;
  nextPatternName(tr:Track): string;
  addPattern(s: Song, t: number, name: string, len: number): Op[];
  duplicatePattern(s: Song, t: number, p: number): Op[];
  deletePattern(s: Song, t: number, p: number): Op[];
  knobsThere(tr: Track): Record<string, string> | undefined;
  laneIn(l: Lane, len: number): Lane;
  resizePattern(tr: Track, t: number, p: number, len: number): Op[];
  setPatternLength(s: Song, t: number, p: number, len: number): Op[];
  musics(pat: Pattern): { at: Path; q: Pattern | ClipMusic }[];
  anew<P extends Partial<Pattern>>(pat: P): Omit<P, 'spans' | 'srcs'>;
  sameMangles(was: Song | null, is: Song): Op[] | null;
  /** what puts the notes NOW right, where one lies over another at its pitch and an edit of WAS made it so */
  overlaps(was: Note[], now: Note[], mode: number): { cut: [number, number][]; gone: number[]; words: [number, number][] };
  cleared(is: Song, t: number, p: number, was: Note[]): Op[];
  oneAtATime(was: Song | null, is: Song, ops?: Op[]): Op[] | null;
  byRule: WeakSet<Op>;
  clearPattern(s: Song, t: number, p: number): Op[];
  replacePattern(s: Song, t: number, p: number, q: { notes: Note[]; len?: number; subs?: Sub[]; padSteps?: number[] }): Op[];
  // notes
  addNotes(s: Song, t: number, p: number, notes: Partial<Note>[]): Op[];
  removeNotes(s: Song, t: number, p: number, idxs: number[]): Op[];
  setNote(s: Song, t: number, p: number, i: number, fields: Partial<Note>): Op[];
  setNotes(s: Song, t: number, p: number, idxs: number[], fn: (n: Note, i: number) => Partial<Note>): Op[];
  unsaid<N extends Partial<Note>>(n: N): N; splitNotes(s: Song, t: number, p: number, idxs: number[], n?: number): Op[];
  joinNotes(s: Song, t: number, p: number, idxs: number[]): Op[];
  // scenes and sections
  sceneOf(s: Song, k: number): Scene | undefined;
  sceneIndex(s: Song, id: string): number;
  sceneSections(s:Song,k:number):number[];
  isGhost(s: Song, k: number): boolean;
  captureScene(s: Song, o?: { editing?: { t:number; p:number }; at?: number; bars?: number; color?: string }): Op[];
  deleteScene(s: Song, k: number): Op[];
  sceneNow(s: Song, k: number): Op[];
  addSection(s: Song, at: number, scene: string, bars: number): Op[];
  removeSection(s: Song, k: number): Op[];
  moveSection(s: Song, k: number, to: number): Op[];
  sectionBars(s: Song, k: number, bars: number): Op[];
  runOf(s: Song, k: number): [number, number];
  runBars(s: Song, k: number, bars: number): Op[];
  copySection(s: Song, k: number): Op[];
  copyCell(s: Song, k: number, t: number): Op[];
  ghostSection(s: Song, k: number, at?: number): Op[];
  unlinkSection(s: Song, k: number): Op[];
  setCell(s: Song, k: number, t: number, p: number, alone?: boolean): Op[];
  setCellPad(s: Song, k: number, t: number, pad: number, alone?: boolean): Op[];
  songBars(s: Song): number;
  sectionAt(s: Song, bar: number): { k: number; start: number } | null;
  sectionStart(s: Song, k: number): number;
  // mangles and lanes
  addMangle(s: Song, t: number, p: number, m: Mangle): Op[];
  removeMangle(s: Song, t: number, p: number, i: number): Op[];
  moveMangle(s: Song, t: number, p: number, i: number, to: number): Op[];
  addLane(s: Song, t: number, p: number, dst: string, play?: string): Op[];
  sketchLane(lane: Lane, points: number[]): Lane;
  laneHandles(lane: Lane): number[];
  setLaneLength(s: Song, t: number, p: number, j: number, steps: number): Op[];
  setLaneVals(s: Song, t: number, p: number, j: number, vals: number[]): Op[];
  // SUBs (k a SUB, v a variant)
  SUB_MAX: number; VAR_MAX: number; REP_MAX: number;
  subsOverlap(a: SubRect, b: SubRect): boolean;
  noteStart(n: { s: number, o?: number }): number;
  subInside(u: SubRect, n: Note): boolean;
  subFits(q: Pattern, r: SubRect, skip?: number): boolean;
  variantPosition(u: Sub, pass: number): {index:number;repeat:number;count:number};
  variantAt(u: Sub, pass: number): number;
  makeCycle(q: Pattern, passes: { rep: number; notes: Note[] }[], target?: number): Sub | string;
  expandCycle(q: Pattern, k: number, rect: SubRect): Sub;
  variantNotes(q: Pattern, k: number, v: number): Note[];
  addSub(s: Song, t: number, p: number, r: SubRect): Op[];
  showVariant(s: Song, t: number, p: number, k: number, v: number): Op[];
  addVariant(s: Song, t: number, p: number, k: number, dup?: boolean): Op[];
  removeVariant(s: Song, t: number, p: number, k: number, v: number): Op[];
  moveVariant(s: Song, t: number, p: number, k: number, from: number, to: number): Op[];
  setRepeat(s: Song, t: number, p: number, k: number, v: number, rep: number): Op[];
  dissolveSub(s: Song, t: number, p: number, k: number, plays?: number): Op[];
  subType(u: Sub): SubTypeId;
  setSubType(s: Song, t: number, p: number, k: number, id: string): Op[];
  setLife(s: Song, t: number, p: number, k: number, by: Record<string, unknown>): Op[];
  playsBefore(s: Song, t: number, sec: number): number;
  subRect(u: SubRect): SubRect;
  sameRect(a: SubRect, b: SubRect): boolean;
  subLines(q: Pattern, k: number): { from: Note; to: Note; when: SubLine['when']; then: SubLine['then'] }[];
  subGroups(q: Pattern, k: number): { g: number; how: SubGroup['how']; n: number; notes: Note[] }[];
  subTell(u: Sub, notes: Note[]): boolean;
  setLine(s: Song, t: number, p: number, k: number, from: NoteAt, to: NoteAt, line: { when?: SubLine['when']; then?: SubLine['then'] } | null): Op[];
  clearLines(s: Song, t: number, p: number, k: number, to: NoteAt): Op[];
  setGroup(s: Song, t: number, p: number, k: number, g: number, o: { how?: SubGroup['how']; n?: number; notes?: NoteAt[] }): Op[];
  ungroup(s: Song, t: number, p: number, k: number, g: number): Op[];
  freeGroup(q: Pattern, k: number): number;
  subDrops(q: Pattern, k: number, r: SubRect): number;
  resizeSub(s: Song, t: number, p: number, k: number, r: SubRect, top?: number): Op[];
  refitSub(s: Song, t: number, p: number, k: number, r: SubRect, top?: number, how?: string): Op[];
  moveSub(s: Song, t: number, p: number, k: number, to: { s: number; lo: number }, top?: number): Op[];
  subReach(q: Pattern, k: number, want: SubRect, top?: number, move?: boolean): SubRect | null;
}

/** a node of the song's schema (schema.js): what a value is, its range and its default; any may be null when nullable */
interface SchemaBase { def?: unknown; nullable?: boolean; bool?: boolean }
interface NumNode extends SchemaBase { t: 'int' | 'num'; min: number; max: number }
interface StrNode extends SchemaBase { t: 'str'; max: number }
interface EnumNode extends SchemaBase { t: 'enum'; list: readonly unknown[]; also?: (v: unknown) => boolean }
/** a name of a list, or anything else that ok() says is one: a chord's kind, a scale */
interface KindNode extends SchemaBase { t: 'kind'; list: readonly unknown[]; ok(v: unknown): boolean }
interface ObjNode extends SchemaBase { t: 'obj'; fields: Record<string, SchemaNode>; req?: string[]; open?: boolean; /** what each entry of an open one is, whatever its name */ each?: SchemaNode }
interface ArrNode extends SchemaBase { t: 'arr'; item: SchemaNode; min: number; max: number }
interface AnyNode extends SchemaBase { t: 'any' }
interface OrNode extends SchemaBase { t: 'or'; alts: SchemaNode[] }
type SchemaNode = NumNode | StrNode | EnumNode | KindNode | ObjNode | ArrNode | AnyNode | OrNode;
/** ui/os/doc/schema.js: window.S88Schema. The nodes by name (S.song, S.track, S.note ...) and what reads them. */
interface S88SchemaApi {
  inputError(s: unknown, supplied?: ReadonlySet<number>): string;
  song: ObjNode; MIN_VERSION: number; VERSION: number;
  at(path: Path, node?: SchemaNode): SchemaNode | null;
  def(n: SchemaNode): unknown;
  check(n: SchemaNode, v: unknown, path?: Path, errs?: string[]): string[];
  invariants(s: SongData | RawSong, errs?: string[], supplied?: ReadonlySet<number>): string[];
  /** the same, of a song that nobody writes in: only what is new in it is looked at */
  holds(s: SongData | RawSong): string[];
  validate(song: SongData | RawSong, supplied?: ReadonlySet<number>): string[];
  /** The answer forgets the sounds that this song added. */
  openSounds(song: Song, keep?: boolean): () => void;
  checkOp(doc: SongData, op: Op, start?: SongData): string[];
  checkRemote(next: Song, prev: Song): string[];
  videoNotice(input:unknown):string;
  readSong(input: unknown, supplied?: ReadonlySet<number>): Song;
  /** Visit the live insert chains with paths suitable for document edits. */
  insertOwner(song: Song | SongData | RawSong, path: Path): { inserts?: Insert[]; joins?: LabJoin[] } | undefined;
  forEachInsertChain(song: Song | SongData | RawSong, visit: (path: Path, inserts: Insert[]) => void): void;
  readRaw(input: unknown, supplied?: ReadonlySet<number>): RawSong;
  fold<T extends RawSong | null | undefined>(s: T): T;
  fillInPlace(s: RawSong): RawSong;
  [k: string]: any;
}

// the modules as globals (window.X in the page, globalThis.X in node)
declare var S88Ops: S88OpsApi;
declare var S88Fold: S88FoldApi;
declare var S88SendsToBuses: S88SendsToBusesApi;
declare var S88Limits: S88LimitsApi;
declare var S88Names: S88NamesApi;
declare var S88Schema: S88SchemaApi;
declare var S88Edits: S88EditsApi;
/** ui/os/doc/piece.js: the song as a written piece, in bars of its own metre, for two hands */
interface S88PieceApi {
  findChords(s: Song, pickup?: number): Chord[];
  withChords(s: Song, chords: Chord[]): { scenes: Scene[]; progs: Prog[]; prog: { text: string; bars: number } };
  metre(s: SongData): { num: number; den: number; bar: number; beat: number; one: number }; unit(s: SongData): number; bars(s: SongData): number; long(s: SongData): number;
  hands(s: SongData, front?: number): { right: number; left: number }; notes(s: SongData, t: number, a: number, b: number): (Note & { l: number })[];
  put(s: SongData, parts: { t: number; notes: Note[] }[], a: number, b: number): { ops: Op[]; why?: string };
  span(s: SongData, text?: string | number): { a: number; b: number; from: number; to: number; why?: string };
  draft(s: Song): { s: Song; ops: Op[]; add(ops: Op[]): void };
}
declare var S88Piece: S88PieceApi;
declare var S88PieceChords: Pick<S88PieceApi, 'findChords' | 'withChords'>;
/** the command-graph package as a plain script (tools/atlas-vendor.mjs), with the commands' engine as its help reads it */
interface S88HelpSource {
  readonly registry: { readonly commands: { get(id: string): import('../lib/command-graph/index.js').LiveEntry | undefined; values(): Iterable<import('../lib/command-graph/index.js').LiveEntry> } };
  can(command: string, args?: CommandArgs): true | string;
  context(owner: string): unknown;
  heard(f: (q: CommandAsked) => void): () => void;
  readonly parts: readonly { readonly name: string; readonly hints?: unknown }[];
}
declare var S88CommandGraph: Omit<typeof import('../lib/command-graph/index.js'), 'createHand' | 'createHelp'> & {
  createHand(o?: { heard?(f: (q: CommandAsked) => void): unknown; goes?(command: string): boolean; log?: number }): CommandHand;
  createHelp(source: S88HelpSource, o?: { start?(ctx: CommandCtx): readonly CommandHint[] }): CommandHelp;
};
/** ui/os/doc/cells.js: the clips of a track where they are on the bars */
declare var S88CellMusic: {
  reader(s: Song, t: number, src: ClipMusic, when: SubPass): (from: number, to: number) => { q: Note; quiet: boolean; id: number; x: number }[];
  [key: string]: any;
};
// cell-layout.js reads a clip as one piece per part. cells.js adds the edits.
interface CellPiece {
  // p indexes the pattern, k the section. A span of -1 covers the whole pattern.
  from: number; to: number; pat: Pattern; p: number; k: number; i: number;
  // go is the first step played, phase its position in the pattern.
  // at and loop describe the same window in the original music.
  span: number; name: string; phase: number; go: number; at: number;
  loop: number; plays: number; free: boolean;
  on?: number; more?: number; src?: number; stop?: number; nat?: number;
  rest?: number; of?: number; die?: number[]; mute?: number[];
}
interface CellView { from: number; to: number; list: CellPiece[] }
declare var S88Cells: {
  bars(x: Section): number;
  patOf(s: Song, k: number, t: number): number;
  freely(s: Song, t: number): boolean;
  startsOf(s: Song): number[];
  of(s: Song, t: number): CellPiece[];
  clips(s: Song, t: number): CellView[];
  at(s: Song, t: number, where: number): CellView | null;
  inPart(s: Song, t: number, k: number, start?: number): CellPiece[];
  spans(pat: Pattern): Span[] | null;
  steps(tr: Track): number;
  [key: string]: any;
};
/** ui/os/doc/recordings.js: built-in sound files shipped with the program */
interface BuiltInRecording { id: number; name: string; title: string; file: string; rate: number; says: string; by: string; source: string; licence: string }
interface S88RecordingsApi { list: BuiltInRecording[]; of(id: number): BuiltInRecording | null; named(name: string): BuiltInRecording | null }
declare var S88Recordings: S88RecordingsApi;
/** ui/os/doc/clips.js: the arithmetic of audio clips, from clips to clips */
interface ClipTakes { rate(id: number): number; len(id: number): number }
interface ClipClock { secs(step: number): number; step(sec: number): number; even: number }
interface ClipGeo {
  rate: number; from: number; len: number; loops: number; lock: boolean; fps: number;
  beat(f: number): number; frame(q: number): number; place(v: number): number; at(s: number): number;
  steps: number; end: number; all: number; passQ: number;
}
interface AudioCompLane { media: number; from: number; name?: string; col?: number }
interface AudioCompPart { lane: number; q: number }
interface AudioComp {
  id: string; name: string; at: number; len: number;
  lanes: AudioCompLane[]; parts: AudioCompPart[];
  fade: number; lock: number; bpm: number;
}
interface WavSourceInfo {
  rate: number; start: number; frames: number; align: number;
  decode(v: DataView, p: number, m: number): Float32Array;
}
interface S88ClipsApi {
  clock(song: SongData, map?: TempoMap | null): ClipClock;
  geo(c: AudioClip, T: ClipTakes, C: ClipClock): ClipGeo;
  fades(c: AudioClip, all: number, first?: 'fadeIn' | 'fadeOut'): AudioClip;
  split(c: AudioClip, s: number, T: ClipTakes, C: ClipClock): AudioClip[];
  trimStart(c: AudioClip, s: number, T: ClipTakes, C: ClipClock): AudioClip;
  trimEnd(c: AudioClip, s: number, T: ClipTakes, C: ClipClock): AudioClip;
  slip(c: AudioClip, frames: number, T: ClipTakes, C: ClipClock): AudioClip;
  move(c: AudioClip, s: number): AudioClip;
  speed(c: AudioClip, T: ClipTakes, C: ClipClock): number;
  atSpeed(c: AudioClip, v: number, T: ClipTakes, C: ClipClock): AudioClip;
  crossfade(a: AudioClip, b: AudioClip, ms: number, T: ClipTakes, C: ClipClock): [AudioClip, AudioClip] | null;
  addMark(c: AudioClip, frame: number, T: ClipTakes, C: ClipClock): AudioClip;
  moveMark(c: AudioClip, k: number, s: number, T: ClipTakes, C: ClipClock): AudioClip;
  dropMark(c: AudioClip, k: number, T: ClipTakes, C: ClipClock): AudioClip;
  withMarks(c: AudioClip, marks: number[][], T: ClipTakes, C: ClipClock, hold?: number): AudioClip | null;
  straighten(c: AudioClip, grid: number, amount: number, T: ClipTakes, C: ClipClock): AudioClip | null;
  fit(c: AudioClip, bpm: number, down: number, T: ClipTakes, C: ClipClock): AudioClip;
  compOf(clip: AudioClip, len: number, T: ClipTakes, C: ClipClock, name?: string): AudioComp;
  choose(comp: AudioComp, lane: number, a: number, b: number): AudioComp;
  compClips(comp: AudioComp, T: ClipTakes, C: ClipClock, solo?: number): AudioClip[];
  readWav(buf: ArrayBuffer): { rate: number; data: Float32Array } | null;
  wavSource(buf: ArrayBuffer, size: number): WavSourceInfo | null;
  tidy(c: AudioClip): AudioClip;
}
declare var S88Clips: S88ClipsApi;
/** ui/os/doc/sung.js: pitch-edited notes in a vocal recording (clip.sung) */
type SungSettingKey = 'drift' | 'vib' | 'bend' | 'gain' | 'throat';
interface SungNote { a: number; b: number; was: number; to?: number; drift?: number; vib?: number; bend?: number; gain?: number; throat?: number; start?: number; end?: number }
interface SungNoteInput { a: number; b: number; was: number; to?: number | null; drift?: number | null; vib?: number | null; bend?: number | null; gain?: number | null; throat?: number | null; start?: number | null; end?: number | null }
interface SungCurve { hop: number; from: number; semis: (number | null)[]; loud: number[] }
interface S88SungApi {
  MOST: number;
  SETTINGS: Record<SungSettingKey, [number, number, number]>;
  tidy(n: SungNoteInput): SungNote;
  notes(clip: { sung?: { notes?: SungNote[] } } | null | undefined): SungNote[];
  put<C extends { sung?: { v: number; notes: SungNote[] } }>(clip: C, list: readonly SungNoteInput[]): C;
  found<C extends { sung?: { v: number; notes: SungNote[] } }>(clip: C, list: readonly { a: number; b: number; was: number }[], from: number, len: number): C;
  start(n: SungNote): number;
  end(n: SungNote): number;
  pitch(n: SungNote): number;
  edited(n: SungNote): boolean;
  played(clip: { sung?: { notes?: SungNote[] } } | null | undefined, from: number, len: number): number[];
  change(list: readonly SungNote[], idx: Iterable<number>, fn: (n: SungNote, i: number) => SungNoteInput): SungNote[];
  keyPitch(t: Tuning, key: number, n: number): number | null;
  nearest(pitches: readonly number[], p: number): number;
  stepped(pitches: readonly number[], p: number, by: number): number;
  snap(list: readonly SungNote[], idx: Iterable<number>, pitches: readonly number[], amount?: number, drift?: number | null): SungNote[];
  tuned(list: readonly SungNote[], pitches: readonly number[]): number;
  set(list: readonly SungNote[], idx: Iterable<number>, to: Partial<SungNoteInput>): SungNote[];
  reset(list: readonly SungNote[], idx: Iterable<number>): SungNote[];
  time(list: readonly SungNote[], i: number, from: number | null | undefined, to: number | null | undefined, all: number, least?: number): SungNote[];
  shift(list: readonly SungNote[], idx: Iterable<number>, by: number, all: number): SungNote[];
  quantise(list: readonly SungNote[], idx: Iterable<number>, line: (frame: number) => number, amount: number, all: number, least?: number): SungNote[];
  split(list: readonly SungNote[], i: number, at: number, middle?: ((a: number, b: number) => number | null) | null, least?: number): readonly SungNote[];
  sungAt(n: SungNote, f: number): number;
  join(list: readonly SungNote[], idx: Iterable<number>, middle?: ((a: number, b: number) => number | null) | null): SungNote[];
  remove(list: readonly SungNote[], idx: Iterable<number>): SungNote[];
  span(curve: SungCurve, a: number, b: number): [number, number];
  middle(curve: SungCurve | null | undefined, a: number, b: number): number | null;
  loudest(curve: SungCurve | null | undefined, a: number, b: number): number | null;
}
declare var S88Sung: S88SungApi;
/** ui/os/doc/freeform.js: linear free-form track math */
interface FreeFormSong { bpm?: number; tempo?: { bar: number; bpm: number; to?: string }[] }
interface FreeClipNote { t: number; dur: number; pitch: number; vel: number; chan: number; bend: number }
interface FreeClipCc { t: number; cc: number; val: number }
interface FreeClip {
  id: string; start: number; dur: number; offset: number; rate: number; pitchSemi: number; gainDb: number;
  fadeIn: number; fadeOut: number; fadeCurve: string; warpPts: [number, number][]; loop: number; mute: number;
  media: number; notes: FreeClipNote[]; cc: FreeClipCc[]; name: string; color: string;
}
interface FreeMarker { id: string; name: string; timeBase: string; at: number; color: string }
interface S88FreeFormApi {
  TIME_BASES: string[]; FREE_KINDS: string[]; AUTO_MODES: string[]; FADE_CURVES: string[]; SMPTE_RATES: number[];
  beatsToSeconds(beats: number, song?: FreeFormSong | null): number;
  secondsToBeats(sec: number, song?: FreeFormSong | null): number;
  formatSmpte(sec: number, fps?: number): string;
  formatSeconds(sec: number): string;
  formatBeats(beats: number): string;
  formatTime(val: number, timeBase: string, song?: FreeFormSong | null, fps?: number): string;
  toSeconds(val: number, timeBase: string, song?: FreeFormSong | null): number;
  fromSeconds(sec: number, timeBase: string, song?: FreeFormSong | null): number;
  clipSongRange(clip: Pick<FreeClip, 'start' | 'dur'>, timeBase: string, song?: FreeFormSong | null): { startSec: number; endSec: number; durSec: number; startBeat: number; endBeat: number; durBeat: number };
  normalizeWarpPts(pts: unknown): [number, number][];
  warpSrcToDst(pts: readonly [number, number][] | null | undefined, src: number): number;
  warpDstToSrc(pts: readonly [number, number][] | null | undefined, dst: number): number;
  fadeGain(t: number, dur: number, fadeIn?: number, fadeOut?: number, curve?: string): number;
  newId(prefix?: string): string;
  tidyClip(raw?: Partial<FreeClip> | null): FreeClip;
  moveClip(clip: FreeClip, start: number): FreeClip;
  resizeClip(clip: FreeClip, start: number | null | undefined, dur: number | null | undefined, offset?: number | null): FreeClip;
  splitClip(clip: FreeClip, at: number): FreeClip[];
  convertClipTimeBase(clip: FreeClip, fromTB: string, toTB: string, song?: FreeFormSong | null): FreeClip;
  makeMarker(raw?: Partial<FreeMarker>): FreeMarker;
  markerToSeconds(marker: Pick<FreeMarker, 'at' | 'timeBase'>, song?: FreeFormSong | null): number;
}
declare var S88FreeForm: S88FreeFormApi;
/** the lines a pitch is drawn to (ui/os/doc/lock.js), and what is drawn on the sheet as notes (chalk.js) */
interface HeardChordSpan { id: string; to: number; symbol: string }
interface HeardPassPlace { from: number; first: number; last: number; symbol: string }
interface HeardPass {
  index: number; count: number; length: number; from: number; different: boolean;
  first?: number; last?: number; symbol?: string; next?: HeardPassPlace; previous?: HeardPassPlace | null;
}
interface HeardView {
  on: boolean; from: number;
  step(i: number): number;
  heard(i: number, n: number, o?: number): number;
  read(q: Note | undefined): Note;
  write(i: number, n: number, o?: number): { n: number; off: number };
  written(notes: Note[] | undefined): { notes: Note[]; missed: boolean };
  pattern(p: Pattern): Pattern;
  symbol(i: number): string;
  nearest(i: number, n: number): number;
}
interface S88HeardApi {
  follows(tr: Track | null | undefined): boolean;
  pass(s: Song, tr: Track, len: number, k: number, bar?: number): HeardPass;
  view(s: Song, tr: Track, from: number, each?: number): HeardView;
  table(s: Song): HeardChordSpan[] | null;
  sounds(s: Song, tr: Track, spans: HeardChordSpan[] | null | undefined, anchor: number, at: number, n: number, made?: unknown): number;
}
declare var S88Heard: S88HeardApi;
declare var S88Lock: Record<string, any>;
declare var S88ChordMove: { after(was: Song, is: Song): Op[]; drawnAnew(was: Song, is: Song, ops: Op[]): Op[]; doubled(s: Song): number[]; goes(tr: Track): boolean };
interface SectionCutSpan { sc: Scene | undefined; at: number; size?: number }
interface SectionCutDraft { w: Song; run(ops: Op[]): void }
interface S88SectionCutApi {
  progression(d: ReturnType<S88PieceApi['draft']>, spans: SectionCutSpan[], clip?: boolean): { prog?: string; why?: undefined } | { why: string; prog?: undefined };
  scene(d: ReturnType<S88PieceApi['draft']>, settings: Omit<Scene, 'id' | 'prog'> & { id?: string; prog?: string | undefined }): string | null;
  part(sec: Section, at: number, size: number): { sec: Section; why?: undefined } | { why: string; sec?: undefined };
  split(s: Song, k: number, at: number): { why: string; ops: Op[] };
  divide(s: Song, limit?: number, notes?: { at: number }[] | null): { why: string; s: Song; ops: Op[] };
  turning(x: Section): { long: number; from: number } | null;
  clipParts(g: SectionCutDraft, k: number, c: number, one?: number): string;
  continues(s: Song, first: Scene, next: Scene, at: number): boolean;
  release(g: SectionCutDraft, sc: Scene, source: Scene | string | false | null | undefined): void;
  ruler(before: Song, after: Pick<Song, 'sections'>, ops: Op[]): void;
}
interface ZipWriteEntry { name: string; data: Uint8Array | ArrayBuffer | ArrayBufferView | string; store?: boolean }
interface ZipReadOptions { maxEntries?: number; maxTotalBytes?: number; maxBytes?: number; skipZeroCrc?: boolean }
interface ZipDirectoryEntry { name: string; method: number; crc: number; compSize: number; rawSize: number; localOff: number; end: number; slice: Uint8Array }
interface ZipArchive { names: string[]; get(name: string, limit?: number): Promise<Uint8Array | undefined>; files: Map<string, Uint8Array>; sync(): Map<string, Uint8Array> }
interface S88ZipApi {
  crc32(bytes: Uint8Array, seed?: number): number;
  isZip(bytes: Uint8Array | ArrayBuffer | ArrayBufferView | string): boolean;
  write(entries: ZipWriteEntry[], when?: Date): Uint8Array;
  writeAsync(entries: ZipWriteEntry[], when?: Date): Promise<Uint8Array>;
  read(bytes: Uint8Array | ArrayBuffer | ArrayBufferView | string, opts?: ZipReadOptions): Map<string, Uint8Array>;
  readAsync(bytes: Uint8Array | ArrayBuffer | ArrayBufferView | string, opts?: ZipReadOptions): Promise<Map<string, Uint8Array>>;
  open(bytes: Uint8Array | ArrayBuffer | ArrayBufferView | string, opts?: ZipReadOptions): ZipArchive;
  parseDirectory(bytes: Uint8Array | ArrayBuffer | ArrayBufferView | string, opts?: ZipReadOptions): ZipDirectoryEntry[];
}
declare var S88Zip: S88ZipApi;
declare var S88SectionCut: S88SectionCutApi;
declare var S88Chalk: Record<string, any>;
declare var S88Doc: S88DocApi;
declare var S88_FROZEN: boolean | undefined;
declare var S88Automata: S88AutomataApi;
declare var S88SubLife: S88SubLifeApi;
declare var S88SubTypes: S88SubTypesApi;

// Picture IDs are stable across edits. Only audio inputs use sound track positions.
type PictureSpec = Record<string, readonly [number, number, number, boolean?] | readonly string[]>;
interface PictureSignal {
  source: string; mode: string; level: number; cutoff: number; softness: number;
}
interface PictureClip {
  id: number; source: string; at: number; len: number; offset: number; rate: number;
  loop: number; fadeIn: number; fadeOut: number; inElapsed: number; outElapsed: number;
  key?:1;
  warp: [number, number][];
  words?: Record<string, string | number>;
}
interface PictureStage {
  id: number; kind: string; on: number; wet: number; cross: number;
  [key: string]: string | number;
}
interface PictureRoute {
  target: string; by: string; track: number; index: number; depth: number;
}
interface PictureTrack {
  mix?: number; power?: number;
  id: number; name: string; mute: number; solo: number; opacity: number; blend: string;
  x: number; y: number; size: number; turn: number;
  clips: PictureClip[]; signals: PictureSignal[]; stages: PictureStage[]; routes: PictureRoute[];
}
interface PictureLab { shape: string; next: number; tracks: PictureTrack[] }
interface PictureControl { owner: object; key: string; spec: PictureSpec[string] }
declare var S88VideoLab: {
  migrate(song:RawSong):string;
  presets:[string,...{kind:string,[key:string]:string|number}[]][];
  kinds: Record<string, PictureSpec>;
  defaults(spec: PictureSpec): Record<string, string | number>;
  valid(lab: unknown, tracks: number): lab is PictureLab;
  control(track: PictureTrack, address: string): PictureControl | null;
  setting(song: Song, address: string): (PictureControl & {
    part:number; label:string; track:string; value:number; norm:number; read(u:number):number
  }) | null;
  remap(lab: PictureLab, map: (index: number) => number): PictureLab;
  opacity(clip: PictureClip, local: number): number;
  sourceBeat(clip: PictureClip, local: number): number;
  cut(clip: PictureClip, from: number, to: number): PictureClip;
};

interface PicturePreview {
  track:number;
  feedback:boolean;
  show(ref:string,image:CanvasImageSource):void;
}
interface PictureFrame {
  preview?:PicturePreview|undefined;
  song: Song; lab: PictureLab; w: number; h: number; frame: number; beat: number;
  playing: boolean; missing: Promise<unknown>[] | undefined; film: HTMLCanvasElement;
  out: CanvasRenderingContext2D; dry: CanvasRenderingContext2D[];
}
interface PictureFrame {deferred?:boolean;refresh?:boolean;replay?:boolean;making?:boolean;generation?:number; presented?:number; still?:boolean;reduced?:boolean;shown?:boolean;width?:number;limit?:number;quick?:number;slow?:number}
declare var S88Pictures: {
  television(song:Song,canvas:HTMLCanvasElement,source:HTMLCanvasElement,seek:boolean):void;
  restored():void;
  seek(canvas:HTMLCanvasElement):void;
  move(from:HTMLCanvasElement,to:HTMLCanvasElement):void;
  needsFilm(lab:PictureLab):boolean;
  current(canvas:HTMLCanvasElement):PictureLab|undefined;
  frame(canvas:HTMLCanvasElement):PictureFrame|undefined;
  close(canvas:HTMLCanvasElement):void;
  render(song: Song, canvas: HTMLCanvasElement, beat: number, playing: boolean, missing?: Promise<unknown>[], making?: boolean, preview?:PicturePreview,printWidth?:number): void;
  size(shape: string, width?: number): number[];
  source(f: PictureFrame, ctx: CanvasRenderingContext2D, ref: string, beat: number, clip?: PictureClip,key?:boolean): void;
  dry(f: PictureFrame, ctx: CanvasRenderingContext2D, track: PictureTrack): void;
  seconds(song: Song, beat: number): number;
  sheet(w:number,h:number): CanvasRenderingContext2D;
};
interface PictureStroke { tool:string; color:string; width:number; points:number[]; photo?:string }
interface PictureSheet { drawing?:number; frames:PictureStroke[][]; period:number }
interface PictureLab { sheets?: Record<string,PictureSheet> }
interface PictureView {
  closeMic():void;
  pages(paint?:()=>void):HTMLElement;
  portrait(demo:Song,id:string):HTMLCanvasElement;
  sampleSong():Promise<Song>;
  track: number; clip:number; stage:number; tab:string; beat:number;
  add():void; open(track:number,clip?:number,tab?:string):void;
  rows(bars:number):{head:HTMLElement;row:HTMLElement;h:number}[];
  lanes(bars:number):HTMLElement;
  strip(t:PictureTrack):HTMLElement;
  draw(box:HTMLElement,paint:()=>void):void;
}
declare var S88PictureView:PictureView;
declare var S88PictureShaders: {
  vertex:string; fragment(name:string):string; keys:Record<string,string[]>; stages:Record<string,string>
};
declare var S88PictureGPU: {
  television(f:PictureFrame,source:HTMLCanvasElement):HTMLCanvasElement|OffscreenCanvas|undefined;
  plan(lab: PictureLab):object[];
  draw(f: PictureFrame): HTMLCanvasElement|OffscreenCanvas|null;
  release(f: PictureFrame):void;
  lost():boolean;
  transfer(old:PictureFrame,next:PictureFrame):void;
  compile():string[];
};

interface PictureMotion {work:PictureLab;step(f:PictureFrame):void}
interface PictureFrame {motion?:PictureMotion|undefined; original?:PictureLab}
declare var S88PictureMotion: {
  bind(song:Song,lab:PictureLab,work?:PictureLab):PictureMotion;
  wave(by:string,index:number,beat:number):number;
};
interface VideoSoundSample {bands?:Float32Array}
declare var S88ModBar: {
  waveChip(id:string):{e:HTMLElement;name:HTMLElement;count:HTMLElement;path:SVGPathElement};
  line(pts:number[]):string;
};
type SingingBar = {start:number;len:number;note:number};
type SingingPoint = {ms:number;m:number|null;hit:boolean};
interface SingingScore {
  detect:typeof S88PictureArt.detect;
  midi(hz:number,song?:Song):number; fold(m:number,to:number):number; off(m:number,to:number):number;
  target(bars:SingingBar[]):number|null;
  st:{hit:number;total:number;trail:SingingPoint[];last:{m:number;target:number|null;hit:boolean}|null}|null;
  begin():NonNullable<SingingScore['st']>;
  take(ms:number,target:number|null,sung:number|null):boolean;
  pct():number;
  line(bars:SingingBar[],trail:SingingPoint[],ms:number,bpm:number,w:number,h:number):{x:number;y:number;hit:boolean;gap:boolean}[];
}
declare var S88PictureArt: {
  singer():SingingScore;
  sample(face:string,text:string):HTMLCanvasElement;
  words(f:PictureFrame,ctx:CanvasRenderingContext2D,s:Record<string,string|number>,beat:number):void;
  paint(f:PictureFrame,ctx:CanvasRenderingContext2D,id:number,beat:number,first?:number,period?:number):void;
  stroke(ctx:CanvasRenderingContext2D,line:PictureStroke,missing?:Promise<unknown>[]):boolean;
  index(beat:number,period:number,count:number,first?:number):number;
  lyric(song:Song,t:number,beat:number):string;
  target(song:Song,t:number,beat:number):number|undefined;
  detect(buf:Float32Array,rate:number):{hz:number;clarity:number}|null;
  letters(text:string):string[];
  faces:string[];
};

interface PictureFrame {surface?:DrawingSurface;drawing?:CanvasRenderingContext2D; pixels?:ImageData}

interface DrawingSurface {key?:boolean}
declare var S88PictureStudio:{
  make(slot:number,moving:boolean,image:HTMLElement,live:HTMLCanvasElement,paint:()=>void):
    {tools:HTMLElement;options:HTMLElement;foot:HTMLElement};
};
interface LabShelfItem {
  label:string;
  folder?:string;
  ir?:string;
  on?:number;
  mix:number;
  p:number[];
  rows?:string[];
  labClock?:number[];
  card?:HTMLElement;
  go?():unknown;
}
interface Window {
  S88Labs:{
    sounds(host:object):{list:LabShelfItem[];now?:LabShelfItem}|null;
    icon(k:string):HTMLElement;
    presetBank(type:string,sheet:object):LabShelfItem[];
    presetItems(sheet:object, recall?:(p:number[],item:LabShelfItem)=>void):LabShelfItem[];
    stepPreset(list:LabShelfItem[], index:number, direction:number):LabShelfItem|undefined;
    presetShelf(options:{
      sheet:object; shelf:HTMLElement; bank:LabShelfItem[]; nice:StringConstructor;
      folder?:string; select?:(folder:string)=>void;
      bpm:()=>number; recall:(item:LabShelfItem)=>void; showPreset:()=>void;
    }):void;
  };
  S88Pictures:typeof S88Pictures;
}
