// app-a's members of the app (S88App) and the screen (S88V), for TypeScript's checker. Not loaded by the page.
// The members its files define: app/notes.js, app/video.js, app/mix.js, app/table.js, app/desk.js, app/blocks.js, app/chords.js, app/common.js, app/arrange.js, app/song.js.

// ======================================================================= common.js: what every page shares

/** a command known to run (C.get of one that has a run) */
type RunnableCommand = CommandSpec & { run(ctx: CommandCtx, args: CommandArgs): CommandResult };

/** a page of the screen (A.add): its key, its tab's name, icon and tip, the page whose tab it sits under, its drawing */
interface ScreenPage { key: string; name: string; icon: string; tip: string; parent?: string; draw(r: Rect): void }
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
interface FxSlot { type: string; p: number[]; ret: number; sync: number; div?: number; feed?: number; [k: string]: unknown }
/** every part's INIT (A.INIT) */
interface InitParts {
  song(): SongData;
  track(i: number): Track;
  pattern(name?: string, len?: number): Pattern;
  patch(): Patch;
  kit(): Patch[];
  op(): Operator;
  fx(): FxSlot;
  insert(): { type: string; p: number[]; steps: number; mix: number; on?: number; mode?: number };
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
  SIDE: number; BW: number[];
  /** the timeline's width and length, from the last frame */
  view: { gw: number; total: number };
  scrollTo(b: number): void;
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

// ======================================================================= video.js: the VSE-88's song side
/** a channel's envelope */
interface VidEnv { on: number; a: number; d: number; s: number; r: number }
/** a wipe as the chip runs it: -1 none, else a wipe's number; pos 0..256 */
interface VidCut { wipe: number; pos: number }
/** a channel of the video (song.video.channels[i]) */
interface VidChannel {
  gen: string; seed: number; speed: number; fader: number; blend: string; mute: number; solo: number; env: VidEnv;
  x: number; y: number; zoom: number; text: string; font: string; look: string; clip: number; loopA: number; loopB: number;
  ping: number; trig: string; level: number; k: number[]; cut?: VidCut; edge?: { soft: number; border: number; bcol: number; rev: number };
  /** (43.19) the DVE: turned about X, Y and Z in degrees, the eye's distance in pixels */
  rotX: number; rotY: number; rotZ: number; eye: number;
  /** (43.20) the designs (song.micro's places) its USER source, its effect and its own wipe play; -1 none */
  prog?: number; fx?: number; wprog?: number;
  [k: string]: unknown;
}
/** the video's master (song.video.master); strobe: an old song's, read as pulse */
interface VidMaster { trails: number; echo: number; echoMix: number; pulse: number; depth: number; scan: number; screen: string; aa: string; strobe?: number; [k: string]: unknown }
/** a cue of the video lane: at a bar, a channel cut or wiped in or out (its wipe's edge: SOFT, BORDER, colour, REVERSE) */
/** (the schema fills in the edge: soft, border, bcol, rev) */
interface VidMangle { stride:number; alternate:number; flip:number; rate:number; offset:number; repeat:number; reverse:number; hold:number; mirror:number; crop:number; cycle:number; bypass:number }
interface VidCue { generator?:number; join?:number; mangle?:VidMangle; slot?: number; bar: number; ch: number; do: string; wipe: number; beats: number; soft: number; border: number; bcol: number; rev: number; text?: string }
/** a clip: frames of indexes into a palette, run-length coded, base64; its card's fields */
interface VidClip {
  variation?:VidMangle;
  name: string; n: number; pal: number[]; data: string;
  note?: string; url?: string; title?: string; year?: string; cat?: string; licence?: string;
  /** (43.18) PAINT's: a string a frame, in place of data; colour cycling's ranges */
  fd?: string[]; cycle?: VidCycle[]; beats?: number;
}
/** a range of a clip's palette turned round as it plays (43.18) */
interface VidCycle { lo: number; hi: number; rate: number; beat: number; rev: number; on: number }
/** karaoke's lines */
interface VidKara { on: number; t: number; bars: number }
/** the song's video (song.video) */
type VidGenerator = Pick<VidChannel,'gen'|'seed'|'speed'|'text'|'font'|'look'|'k'|'prog'> & {name:string;variation?:VidMangle};
interface VidVideo { broadcastLists?:Record<number,Int32Array>; generators?:VidGenerator[]; v?: number; fps: number; channels: VidChannel[]; master: VidMaster; cues: VidCue[]; clips: (VidClip | null)[]; kara: VidKara; wide?: number }
/** a source's setting: a number up to max (fmt: how it reads) or a choice of opts; lo..hi where RANDOM picks (keep: RANDOM leaves it) */
interface VidKnob { control?: FaceControl; label: string; max?: number; lo?: number; hi?: number; opts?: string[]; keep?: number; tip: string; fmt?: (v: number) => string }
/** a source's preset: its name, its settings, its speed */
type VidPreset = [string, number[], number, { font: string; look: string }?];
/** a film of the clip library (ui/clips/index.json), with the notes kept on this machine */
interface LibClip {
  id: string; name: string; file: string; frames?: number; fps?: number; title?: string; year?: number | string; licence?: string;
  item?: string; source?: string; note?: string; cat?: string; url?: string;
}
/** VID's state (U.vid): the channel whose card shows, the view, WIPES' family, page and cue, FULL, BLOCKS' box, the clip slot,
 *  the library's film and its FRAMES */
type VidUi = NonNullable<UiState['vid']> & { libN?: number; boxPg?: number; tryW?: number; wipePer?:number; showMusic?: boolean; scrub?: number; scrubStopping?: boolean; scoreBars?: number; timeBars?: number; timelineStart?: number };
/** a word sung: its text and its syllables' notes, where each sits in it */
interface VidWord { text: string; parts: { n: Note; from: number; len: number }[] }
/** a karaoke line: its text and its syllables (step, length, where in the text) */
interface VidLine { text: string; syl: { s: number; l: number; from: number; len: number }[] }
/** what the karaoke title shows */
interface VidTitle { l1: string; l2: string; sung: number; frac: number; dots: number }
/** a wipe's edge */
interface VidEdge { soft: number; border: number; bcol: number; rev: number }
/** a singer's note near now, as a pitch bar */
interface VidPitchBar { start: number; len: number; note: number }
/** a file read in as a clip (L.local.importFile's) */
interface VidFile { name: string; base64: string }
/** the chip's frame cost, and the frame rate it makes (vid.meter) */
interface VidPreviewScene { backdrop?:string; slot?:number; generator?:number; target?:{ch:number;bar:number} }
interface VidTrial { page:number; args:CommandArgs; k:number; value:number; next:VidCue; before:boolean }
interface VidLoopPreview { mix?:{ch:number;bar:number}; trial?:VidTrial; scene?:VidPreviewScene; sampling?:boolean; at:number; count:number; total:number; fps:number; start:number; step:number; peak:number; layers:number[] }
interface VidMeter { cost:number; layers?:number[]; fps: number; rate: number; next: number; budget: number; [k: string]: unknown }
/** the VSE-88 (A.vid): the song's video and the chip's driver (os/app/video.js; the chip's part os/hires/vid.js) */
interface PixelFrame { readonly position:number; testCard?:boolean; compare?(bypass:boolean):PixelFrame; advance(now:number):Uint8Array|null; w:number; h:number; rgba:Uint8Array; cost:number; budget:number }
type PixelPlan = {title?:string;ch:number;knobs:Record<number,number>} & (
  {backdrop?:undefined;seed?:never;program:MicroProg} |
  {backdrop:string;seed:number;program:{kind:'BACKDROP';name:string;graph?:never;knobs?:never;about?:never}}
);
interface EffectDraft {
  design?:MicroProg; controlLine?:number; wave?:Float32Array[];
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
type PixelDraft = PixelPlan & {
  original?:number[]; originalText?:string; scroll?:number;
  bypass?:boolean;
  src:string; base:Song; source:boolean; playing:boolean; frame?:PixelFrame; error:string; busy:boolean;
}
interface VidApi {
  generatorStill(s:Song,scene:VidGenerator):Promise<{w:number;h:number;rgba:Uint8Array}|null>;
  pixelFrame(s:Song, plan:PixelPlan, startFrame?:number, saved?:VidGenerator): Promise<PixelFrame>;
  GENS: string[]; FONTS: string[]; CART: { name: string; first: number };
  isCartFace(f: string): boolean;
  facesIn(): string[];
  DISK: { name: string; first: number }; isDiskFace(f: string): boolean;
  /** (43.20) the pixel microcode: the kinds by slot, the song's picture designs of a kind, a channel's three as the chip's integers */
  pictureLabel(s: Song, c: VidChannel): string;
  PIX_KINDS: string[]; pixDesigns(s: Song, kind: string): [number, MicroProg][]; pixOf(s: Song, i: number, source?: VidChannel): (number[] | null)[];
  LOOKS: string[]; BLENDS: string[]; FPS: number[]; TRIGS: string[]; CUE_DO: string[]; WIPES: string[]; PULSES: string[];
  PULSE_HZ: number; PULSE_MAX: number; SCREENS: string[]; AAS: string[];
  W: number; H: number; CW: number; CH: number; CLIP_SLOTS: number; CLIP_FRAMES: number; CLIP_RAM: number; MAX_CUES: number;
  defChannel(i: number): VidChannel;
  defMaster(): VidMaster;
  defVideo(): VidVideo;
  of(s: Song | null | undefined): VidVideo;
  chan(s: Song | null | undefined, i: number): VidChannel;
  /** a channel's setting by name ('env.a': its envelope's): each its own type, as the command reads it */
  get(s: Song | null | undefined, i: number, key: string): any;
  master(s: Song | null | undefined): VidMaster;
  cues(s: Song | null | undefined): VidCue[];
  clips(s: Song | null | undefined): (VidClip | null)[];
  kara(s: Song | null | undefined): VidKara;
  whole(s: Song): VidVideo;
  setOps(s: Song, path: Path, value: unknown): Op[];
  ops(s: Song, i: number, key: string, value: unknown): Op[];
  fpsOps(s: Song, fps: number): Op[];
  masterOps(s: Song, key: string, value: unknown): Op[];
  karaOps(s: Song, key: string, value: unknown): Op[];
  then(s: Song, ops: Op[], f: (s: Song) => Op[]): Op[];
  showOps(s: Song, ch: number, previous:Song): Op[];
  clipLength(s:Song,k:number):{next:number;bars:number;max:number}|null;
  cueAddOps(s: Song, cue: Partial<VidCue>): Op[];
  cueDelOps(s: Song, k: number): Op[];
  cueSetOps(s: Song, k: number, key: string, value: unknown): Op[];
  cueNow(s: Song, pos: number): number[];
  singing(): boolean; sing(on: boolean): Promise<boolean>; singBars: { start: number; len: number; note: number }[]; singTake(bars: { start: number; len: number; note: number }[], ms: number): void; singLine(ms: number, bpm: number): { x: number; y: number; hit: boolean; gap: boolean }[]; drawSing(x: number, y: number, w: number, h: number): void;
  cueWordsNow(s: Song, pos: number): number[]; cueText(s: Song, ch: number, pos: number): string; cueWordsOps(s: Song, bar: number, ch: number, text: string): Op[];
  exportStep?: number;
  pictureName(s: Song, source?: string, limit?: number, suffix?:string): string;
  variation(s: Song, slot:number): VidMangle | undefined;
  cueSlot(s:Song,q:VidCue):number;
  clipSettings(s:Song,q:VidCue):VidMangle | undefined;
  clipLinks(s:Song,ch:number,k:number):{ch:number;bar:number;k:number}[]|null;
  linkItems(s:Song,uses:{ch:number;bar:number;k:number}[],current:number,ch:number):{cmd:string;args:CommandArgs;label:string;hint:string}[];
  linkedBars(s:Song,ch:number,k:number):Set<number>[]|null;
  appearances(s: Song, slot:number, generator?:number): {ch:number,bar:number,k:number}[];
  nextPicture(s: Song): number;
  clipOps(s: Song, slot: number, clip: VidClip | null): Op[];
  fromOf(s: Song, i: number): number;
  /** a track has sung words; the track a WORDS channel shows the words of (-1 none) */
  hasWords(tr: Track | undefined): boolean;
  wordsTrack(s: Song, i: number, play: boolean): number;
  wordsHint(s: Song, i: number): string;
  /** a WORDS channel's line while stopped: the first line of the picked track's words */
  firstLine(s: Song, i: number): string;
  fromOps(s: Song, i: number, t: number): Op[];
  PALETTES: string[];
  KNOBS: Record<string, VidKnob[]>;
  PRESETS: Record<string, VidPreset[]>;
  knobs(s: Song, i: number): number[];
  /** (43.20) the source page's settings of a channel: its generator's, or a USER source's as its design names them (unused: one it does not read) */
  knobList(s: Song, i: number): (VidKnob & { unused?: number })[];
  knobOps(s: Song, i: number, j: number, v: number): Op[];
  presetOps(s: Song, i: number, n: number): Op[];
  randomOps(s: Song, i: number, r: () => number): Op[];
  inUse(s: Song | null | undefined): boolean;
  VIEWS: string[];
  viewLabel(key:string):string;
  ui(): VidUi;
  clipFromRGBA(name: string, frames: ArrayLike<number>[]): VidClip;
  clipFrames(clip: VidClip | null | undefined): Uint8Array[] | null;
  /** one frame as (count, index) pairs in base64, and back (43.18) */
  frameTo(px: ArrayLike<number>): string;
  frameFrom(b64: string): Uint8Array;
  testCard(): VidClip;
  clipBytes(s: Song): number;
  LIB_FRAMES: number[];
  library(): LibClip[];
  setLibrary(list: LibClip[] | null): void;
  libraryReady(): Promise<void>;
  libEdit(id: string, key: string, value: unknown): void;
  clipInfo(c: { title?: string; year?: number | string; item?: string; cat?: string; licence?: string }): string;
  libFit(s: Song, slot: number): number;
  libCount(s: Song, slot: number): number;
  libFrames(grid: ArrayLike<number>, n: number, fw?: number, fh?: number): Uint8ClampedArray[];
  libImage: Record<string, HTMLImageElement>;
  /** a clip's card's fields: key, label, longest */
  CLIP_FIELDS: [string, string, number][];
  clipMetaOps(s: Song, slot: number, key: string, value: unknown): Op[];
  words(notes: Note[] | null | undefined): VidWord[];
  wordAt(notes: Note[] | null | undefined, pos: number): string;
  lines(notes: Note[] | null | undefined): VidLine[];
  title(lines: VidLine[], pos: number): VidTitle;
  spans(s: Song, ch: number, end: number): [number, number][];
  joinLimit(s: Song, q: VidCue): number;
  overlapAt(s: Song, ch: number, pos: number): {old:VidChannel,mode:number,pos:number}|null;
  entranceAt(s:Song,ch:number,pos:number):number|null;
  pictureAt(s: Song, ch: number, pos: number): VidChannel & {variation?:VidMangle; elapsed?:number};
  mangleText(q:Pick<VidCue,"mangle">):string;
  sceneChoice(s:Song,slot:number):{label:string;icon:string;hint:string}|null;
  titleCard(s:Song,args:CommandArgs):VidGenerator|string;
  sceneBadge(sc:VidGenerator):{icon:string;hint:string};
  generatorName(s:Song,title:string):string;
  backdrop(s:Song,title:string):VidGenerator|undefined;
  backdrops: {label:string;tip?:string;hint:string;cmd:string;args:{backdrop:string};icon:string}[];
  editPreview(scene:VidPreviewScene):void;
  openPainting(slot:number):void;
  openScene(ch:number,index:number,at:number):void;
  newSceneMenu(): {label:string;icon:string;cmd:string;act:()=>void}[];
  timelineVisible():boolean;
  sceneChoices(s:Song,ch:number,bar?:number):{label:string;icon:string;hint?:string;cmd:string;args:CommandArgs}[];
  mangleItems(k:number):MenuItem[];
  mangleMenu(k:number):MenuItem[];
  adjustIcon:string|null;
  adjustClip(k:number):CommandArgs|null;
  clipValues(s:Song,k?:number):VidMangle;
  clipArgs(s:Song,k:number|undefined,value:number):CommandArgs;
  trialPanel(trial:VidTrial):{first:number;pages:number;labels:string[];controls:ReturnType<typeof S88App.vid.trialControls>;select:(page:number)=>void};
  trialControls(trial:VidTrial):{opts?:string[];key:string;label:string;min:number;max:number;def:number;get:()=>number;set:(v:number)=>void}[];
  cueState(s: Song, ch: number, pos: number): VidCut;
  BCOLS: string[]; BCOL12: number[];
  wipeSlice(list:number[],picked:number,per:number):number[];
  wipeEdge(c:VidCue):VidEdge;
  cueEdge(s: Song, ch: number, pos: number): VidEdge;
  playing(): boolean;
  pos(): number;
  previewStep(): number | undefined;
  pulseAt(m: VidMaster, pos: number, bpm: number | undefined): number;
  TRY_MS: number;
  /** BLOCKS' video on the chip while it is on the air (or a box picked), else null */
  override: VidVideo | null;
  titleNow: VidTitle | null;
  pitchBars(notes: Note[] | null | undefined, pos: number, cyc: number): VidPitchBar[];
  textOf(s: Song, i: number, play: boolean, pos?: number, source?: VidChannel): string;
  chordShift(s: Song, pos: number): number;
  notesSent: number; syllables: number;
  WIPE_COUNT: number; ICON_W: number; ICON_H: number;
  familyOf(f: number): number[];
  iconRGBA(i: number, pos: number, e?: VidEdge | null): Uint8Array | null;
  // the chip's part (os/hires/vid.js)
  cartIn(): boolean;
  setCart(on: boolean): void;
  cartMissing(s: Song): string[];
  diskIn(): boolean; setDisk(on: boolean): void; diskMissing(s: Song): string[];
  picker?: (exts: string[]) => Promise<VidFile | null>;
  importFile(slot: number): Promise<unknown>;
  putClip(slot: number, name: string, frames: ArrayLike<number>[]): unknown;
  libLoad(c: LibClip): HTMLImageElement | null;
  libPut(slot: number, c: LibClip, grid?: ArrayLike<number> | null): Promise<unknown>;
  decode(f: VidFile): Promise<Uint8ClampedArray[] | null>;
  state: string; why: string; wasmBinary: ArrayBuffer | null; SCRIPT_MS: number;
  useFactory(f: unknown): unknown;
  load(): unknown;
  ready(): boolean;
  tryWipe(w: number, ch: number, now: number, cue?:VidCue): void;
  trying(): { w: number; ch: number; t0: number; edge?:VidEdge; out?:boolean } | null;
  step(n?: number): number;
  pump(now: number): number;
  toneWanted(s: Song): boolean;
  toneOn(): boolean;
  background(now: number): number;
  meter(): VidMeter | null;
  loopPreview(): VidLoopPreview | null;
  placement(s:Song,ch:number,bar:number):{edge?:VidCue;until?:number;opening:boolean;room:boolean;blocked:boolean;label:string};
  previewPlacement(s:Song,scene:VidPreviewScene):Song|null;
  startPreview(scene?:VidPreviewScene,trial?:VidTrial,mix?:boolean):void;
  previewScenes(s:Song,limit?:number):{cmd:string;args:CommandArgs;label:string;hint?:string;icon:string}[];
  stopPreview():void;
  syncPreview():void;
  layerBlock(s:Song,i:number):{label:string;short:string;cmd:string;action:string;tip:string}|null;
  opacity(i: number): number;
  note(i: number): number;
  noteOn(ch: number, n: number, v: number): void;
  checksum(): number;
  /** the song's degrees as the chip's 1024ths of a turn (43.19) */
  turn(d: number | undefined): number;
  canvas(): HTMLCanvasElement | null;
  rgba(): Uint8Array | null;
  wipeName(i: number): string;
  wipeFamilies(): number;
  wipeFamily(i: number): number;
  familyName(f: number): string;
  ramp(i: number): Uint8Array | null;
  icon(i: number): HTMLCanvasElement | null;
  iconRunning(i: number, now: number, e?: VidEdge | null): HTMLCanvasElement | null;
}
/** a track sent to a channel, as the chip follows it: the pattern's key, the channel, where it is, its loop, the notes on */
interface VidFollow { key: string; ch: number; pos: number; cyc: number; on: { n: number; end: number }[] }
/** the pattern a track plays now, its loop's length and where it is in it */
interface VidPatNow { pat: Pattern; cyc: number; pos: number }
/** the video's parts the chip's driver reads (A.videoParts) */
interface VideoParts {
  vid: VidApi;
  clipKey(s: Song): string;
  playing(): boolean;
  posNow(): number;
  patNow(s: Song, t: number): VidPatNow | null;
  /** each pattern's notes as the engine plays them, by track:pattern:version */
  rendered: Map<string, Note[]>;
  pending: Set<string>;
  follows(tr: Track): boolean;
  follow: (VidFollow | null)[];
  wipeNames: string[]; famNames: string[]; wipeFams: number[]; ramps: Uint8Array[]; icons: RgbaCanvas[];
  Bt: BootLog | undefined;
}

// ======================================================================= blocks.js: BLOCKS, the VSE-88's channel
/** a box of BLOCKS: a picture (bg, seed, speed, settings), words (kind, text, font, look), a crawl, music, how long (secs,
 *  len, bars), how it comes in (wipe: -1 a cut), how often (every), skipped */
interface BroadcastScene {
  name:string; bpm:number; source?:VidGenerator; program?:number[]; clip?:VidClip;
  list?:number[]; sprites?:Record<number,string>; variation?:VidMangle;
}
interface ChannelBox {
  scene?:BroadcastScene;
  bg: string; seed: number; speed: number; k: number[]; kind: string; text: string; font: string; look: string; crawl: string;
  music: string; secs: number; len: string; bars: number; wipe: number; every: number; skip: number; ad?: string;
}
/** an ad of BLOCKS (roadmap 4.4): a clip of the chip's own channels, cues against its own clock, and moves */
interface AdMove { ch: number; key: string; from: number; to: number; at: number; len: number }
interface BlocksAd { name: string; bpm: number; bars: number; lines: string[]; master: Partial<VidMaster>; channels: Partial<VidChannel>[]; cues: VidCue[]; moves: AdMove[] }
/** a box's fields that are words, and that are numbers */
type BoxTextKey = 'bg' | 'kind' | 'font' | 'look' | 'text' | 'crawl' | 'music' | 'len';
type BoxNumKey = 'seed' | 'speed' | 'secs' | 'bars' | 'wipe' | 'every' | 'skip';
/** BLOCKS on the air (U.channel): the box on and the one before, its start and end, the loop, the log, the song kept */
interface ChannelState {
  previousMs?:number; on: number; at: number; prev: number; t0: number; until: number; loop: number; log: string[]; kept: string | null;
  keptSong?: Song | null; making: number; fails: number; playing: string; pending?: Promise<unknown>;
}
/** the chip's crawl */
interface ChannelCrawl { text: string; speed: number; bg: number; fg: number }
/** BLOCKS (A.channel): the boxes and the night on the air (os/app/blocks.js; the chip's part os/hires/channel.js) */
interface BlocksChannel {
  PER: number; pages(): number; page(): number;
  MAX: number; KINDS: string[]; BACKS: string[]; SECS: [number, number]; LENS: string[];
  msOf(b: ChannelBox, song: Song | null | undefined): number;
  WIPE_MS: number; LOG: number; STATION: string;
  first(): ChannelBox[];
  boxes(): ChannelBox[];
  persisted:boolean;
  backgrounds(n:number):string[];
  sceneList(sc:BroadcastScene):Int32Array;
  set(l: Partial<ChannelBox>[]): void;
  wall(): number;
  temp(ms: number): number;
  clock(ms: number): string;
  says(b: ChannelBox): string;
  saysNow(b: ChannelBox): string;
  presetsOf(b: ChannelBox): VidPreset[];
  videoOf(b: ChannelBox, prev?: ChannelBox | null, p?: number, ms?: number, previousMs?:number): VidVideo;
  ADS: BlocksAd[]; adNames(): string[]; adOf(b: Partial<ChannelBox>): BlocksAd; adMs(ad: BlocksAd): number; adPos(ad: BlocksAd, ms: number): number; adVideo(ad: BlocksAd, ms: number): VidVideo;
  thumb(n: number): HTMLCanvasElement | null;
  st(): ChannelState;
  on(): boolean;
  kept(): Song | null;
  crawl: ChannelCrawl | null;
  stop(): void;
  /** the number fields' ranges, for C.bind */
  RANGES: Record<string, NonNullable<CommandSpec['range']>>;
  musics(): string[];
  // the chip's part (os/hires/channel.js)
  preview(n: number): VidVideo | null;
  grab(): void;
  bandFor(b: { music: string }, n: number, loop: number): Promise<SongData>;
  step(now: number): boolean;
  start(now: number): Promise<unknown> | undefined;
}
/** BLOCKS' parts the chip's part reads (A.blocksParts) */
interface BlocksParts {
  B: BlocksChannel;
  box(o?: Partial<ChannelBox> | null): ChannelBox;
  save(): void;
  edit(n: number, f: (b: ChannelBox, l: ChannelBox[]) => void): void;
  hash(a: number, b: number): number;
  thumbs: (HTMLCanvasElement | null)[];
  log(line: string): void;
  nextOf(n: number, loop: number): { i: number; loop: number } | null;
  ahead: Map<string, Promise<SongData>>;
  music(b: ChannelBox, n: number, loop: number): Promise<void>;
  rnd(r: () => number, n: number): number;
  boxGen(f?: ((c: CommandCtx, r: () => number) => CommandArgs) | undefined): (c: CommandCtx, r: () => number) => CommandArgs | null;
  pick(id: string, key: BoxTextKey, label: string, list: () => string[], tip: string): CommandSpec;
  num(id: string, key: BoxNumKey, label: string, min: number, max: number, tip: string): CommandSpec;
  text(id: string, key: BoxTextKey, label: string, max: number, tip: string): CommandSpec;
}

// ======================================================================= desk.js: the MXA-88 desk
/** what an insert command addresses: a track's slots ({t, slot}), a GROUP's ({g, slot}) or a pad's one ({t, pad, slot 0}) */
interface InsWhere { t?: number; g?: number | null; pad?: number | null; loss?: number | null; slot?: number }
/** a pad's strip, every value filled in */
interface FullPadStrip { level: number; pan: number; sends: number[]; sendPre: number[]; insert: Insert | null; eq: EqSettings | null }
/** a KEY's choice: a track (-1 itself), a pad of it (-1 the whole track), its name */
interface KeyChoice { key: number; keyPad: number; label: string }
/** an EQ band: its key in the EQ, its short name, its name */
type EqBand = [string, string, string];
/** a strip's EQ, every band there */
type FullEq = ReturnType<S88Model['EQ_DEFAULTS']>;
/** a strip of a mix kept by A/B */
interface DeskMixTrack {
  level: number | undefined; pan: number | undefined; sends: number[]; sendPre: number[]; out: number; phase: number; mute: number; solo: number;
  eq: EqSettings | null; inserts: Insert[]; strips: (PadStrip | null)[];
}
/** a mix, as A/B keeps it: every strip, the GROUPs, the effects, the master section and level */
interface DeskMix { fxOrder: number[]; fxPin: number; tracks: DeskMixTrack[]; groups: Group[]; fx: SongFx[] | undefined; mix: Record<string, unknown>; master: number | undefined }
/** a command with a get of its own (C.get of one) */
type GettableCommand = CommandSpec & { get(ctx: CommandCtx, args: CommandArgs): unknown };
/** a get/run command bound for a bar (A.bindRun) */
type RunBinding = Pick<CommandBinding, 'cmd' | 'args' | 'tip' | 'get' | 'set' | 'dest'>;
/** the desk's parts the drawing reads (A.deskLo) */
interface DeskParts {
  SEND_COL: string[]; GROUP_COL: string[];
  EQ_DEF(): FullEq;
  groupInputs(s:Song,g:number):{label:string;hint:string;icon:string;tip:string;cmd:string;args:{t:number;value:number}}[];
  groupOf(s: Song, g: number): Group | undefined;
  SENDK(k: number): string;
  EQ_ORDER: EqBand[];
  eqFmt(b: string): (v: number) => string;
  bindRun: S88AppApi['bindRun'];
}

// ======================================================================= mix.js: MIX
/** a strip of MIX, in order: a track's, a pad's of a DRUMS track, a GROUP's */
interface MixCol { t?: number; pad?: number; g?: number }
/** the master section as a song keeps it (song.mix), every value there */
type MixSettings = ReturnType<S88Model['MIX_DEFAULTS']> & { eq?: EqSettings; [k: string]: unknown };
/** a switch of the master section */
type MixSwitch = 'monoBass' | 'comp' | 'limiter' | 'dither';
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
type GoneRoute = Route & { part?: string };
/** an insert's setting bound for a control (mixLo.ib) */
type InsertBinding = Pick<CommandBinding, 'cmd' | 'args' | 'set' | 'tip' | 'dest'> & { get: () => number };
/** MIX's parts the drawing reads (A.mixLo) */
interface MixParts {
  mixCols(s: Song): MixCol[];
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
  editable(set: TableSetView, merge?: string): TableSetView;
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
  BLACK: number[];
  audition(n: number, v?: number): void;
  rnd(r: () => number, n: number): number;
  selKey(c: CommandCtx): string;
  sel(c?: CommandCtx): number[];
  SHAPES: string[];
  shapedAt: LaneShapedAt;
  heldVals(vals: number[], loop?:boolean): (number | null)[];
  ZX: number[]; ROWH: number[];
  mangleDsts(c: CommandCtx): string[];
  dstLabel(c: CommandCtx, dst: string | null | undefined): string;
  laneName(c: CommandCtx, j: number): string;
  onOp(a: MangleAt | null | undefined): boolean;
  ML(c: CommandCtx, a: MangleAt): Path;
  opOk(c: CommandCtx, a: MangleAt): boolean;
  mlist(c: CommandCtx, a: MangleAt): Mangle[];
  mmax(a: MangleAt): number;
  mmode(c: CommandCtx, a: MangleAt): number;
  mselGet(a: MangleAt): number;
  mselSet(a: MangleAt, v: number): void;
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
  scrollRoll(d: number, folded: number[] | null, shown: number): void;
}

interface S88AppApi {
  // (notes.js)
  selectAfterEdit(c: CommandCtx, ops: Op[], after: number[], target?:number): Op[];
  copyCellNotes(c:CommandCtx,k:number,t:number,edit?:{field:'notes'|'subs';value:Note[]|Sub[];selection:number[]}):Op[];
  laneDstLabel(dst: string | null | undefined, c?: CommandCtx): string;
  laneDsts(c?: CommandCtx): string[];
  laneShapedAt: LaneShapedAt;
  laneShapes: string[];
  laneShapeChoices: {label:string; icon:string; hint:string; tip:string}[];
  mangleChain(c?: CommandCtx | null, at?: MangleAt | null): Mangle[];
  mangleSetItems(at?: MangleAt): MenuItem[];
  notesParts: NotesParts;
  variation(k:number|undefined,t:number):PatternPlaceItem|null;
  cellLoops(s:Song,k:number,t:number):Pick<MenuItem,'cmd'|'args'|'icon'|'label'|'hint'|'tip'>[];
  loopSpan(section:Section,div:number|undefined,length:number,play?:string):{len:number;steps:number;tail:number;summary:string};
  sectionCycle(s:Song,k:number,tracks?:number[]):{period:number;bars:number;aligned:boolean;label:string;tip:string}|null;
  sceneGuide(s:Song,k:number):{line:string,compact?:string,tip:string,action:ButtonOpts|null}|null;
  cellScope(s:Song,k:number,t:number,alone:boolean):{pattern:number,notes:number[],choices:number[],hint:string};
  /** THE FORM (arrange.js): each scene a place (DENSITY, ENERGY, BRIGHTNESS, 0..127), the sections a path through them */
  formOf(s:Song):{at:number[][];places:{x:number;y:number;z:number;time:number}[];barMs:number;fmt:((v:number)=>string)[];parts:number};
  formScene(s:Song,p:number[]):number;
  patternPlaces(s:Song,t:number,p:number):PatternPlace[];
  patternFocus(places:PatternPlace[],t:number,p:number):{origin?:PatternPlace;back?:PatternAction;reach?:string;copy?:PatternAction};
  patternDestinations(s:Song,t:number,p:number):PatternPlaceItem[];
  placeItems(places:PatternPlace[],t:number,copy:boolean):PatternPlaceItem[];
  selectedKeys(c?: CommandCtx): Set<number>;
  readSelection(c?: CommandCtx): string;
  readNotes(notes:Note[],s:Song):string[];
  notesSel(c?: CommandCtx): number[];
  pasteStatus(c?:CommandCtx):string;
  subPosition(c: CommandCtx, k: number): {index:number;repeat:number;count:number} | null;
  /** the VSE-88 (video.js) */
  vid: VidApi;
  /** karaoke's pitch tracker, score and live line (karaoke.js, 43.21) */
  kara: any;
  /** PAINT, the VSE-88's paint program (paint.js, 43.18) */
  paint: PaintApi;
  /** CLIP ART DISK 1 and PHOTO DISK 1 (43.37, art.js) */
  art: ArtApi;
  videoParts: VideoParts;
  // (mix.js)
  /** a LOW CUT's value as it reads */
  cutText(v: number): string;
  mixCols(): MixCol[];
  mixLo: MixParts;
  /** a row's changes, each with its reason */
  smartItems(q: SmartRow): { text: string; tip: string }[];
  smartLine(q: SmartRow): string;
  /** SMART MIX's stand-in, for an engine without it: each track's level by its role */
  smartMixStub(song: Song): SmartMixResult;
  /** the genre SMART MIX mixes the song for, as the band's profile says */
  smartProfile(song: Song | null | undefined): BandSmartProfile | undefined;
  smartReport(rep: SmartRow[] | EngineSmartReport | null | undefined): SmartReportView;
  // (table.js)
  /** what grows along each axis of a set, a word (null: a flat axis) */
  tableAxes(set: TableSetView): (string | null)[];
  tableDims(set: TableSetView): TableDims;
  /** the path of the operator TABLE works on (the track's patch, or a drum kit's pad's) */
  tableOpPath(): Path;
  /** a track's first TABLE operator, or -1 */
  tableOpOf(t: number): number;
  tableParts: TableParts;
  // (desk.js)
  EQ_BANDS: EqBand[];
  /** the GROUPs' colours */
  GROUP_COL: string[];
  /** a value command's binding for a get/run command, as the bars take it */
  bindRun<X extends object = {}>(id: string, args: CommandArgs, extra?: X): RunBinding & X;
  deskLo: DeskParts;
  /** the strip MIX's insert panel edits: the track selected, or a GROUP or a pad picked on its strip */
  deskSel(): InsWhere;
  groups(): Group[];
  trackListen(s: Song, tr: Track): {silent:boolean; label:string; reason:string};
  /** an insert the KEY is for: a COMPRESSOR or NOISE GATE's (keyed), or a VOCODER's */
  hasKey(it: { type: string } | null | undefined): boolean;
  insList(s: Song, a: InsWhere): Insert[];
  insMax(a: InsWhere): number;
  insName(s: Song, a: InsWhere): string; plainBus(name: string, g: number): boolean;
  insOps(s: Song, a: InsWhere, fn: (list: Insert[]) => Insert[]): Op[];
  /** an insert type's modes as a pop-up's options (MULTIMODE's: the filter library's types, grouped) */
  effectOptions(types: string[], pad?: boolean): { label: string; group?: string; icon: string; tip: string; disabled: boolean }[];
  effectIcon(program?: MicroProg | null): string;
  userInsert(song: Song, prog: number, defaults?: number[]): Insert;
  insModes(type: string | undefined): { label: string; group?: string; tip?: string }[];
  insOwner(c: CommandCtx, a: InsWhere): boolean;
  keyLabel(it:Insert|undefined):string;
  keyOptions(s:Song,a:InsWhere):{label:string;icon:string;group?:string;hint?:string}[];
  activeKey(s:Song,it:Insert|undefined):boolean;
  keyCaption(s:Song,it:Insert):string;
  keySource():Insert|undefined;
  keyChoices(s: Song, a: InsWhere): KeyChoice[];
  keyIndex(s: Song, a: InsWhere, it: Insert | null | undefined): number;
  keyText(s: Song, it: Insert | null | undefined): string;
  keyed(it: { type: string } | null | undefined): boolean;
  /** a pad on a strip of its own (not as it came) */
  padSplit(tr: Track | null | undefined, p: number): boolean;
  padStrip(tr: Track | null | undefined, p: number): FullPadStrip;
  /** a key's remap when tracks are removed, moved or copied */
  remapInserts(s: Song, change: (x: Insert) => Insert): Op[];
  remapKeys(s: Song, map: (t: number) => number): Op[];
  /** BLOCKS (blocks.js) */
  blocksParts: BlocksParts;
  channel: BlocksChannel;
  // (chords.js)
  /** the chord library: the song's genres' sequences first (captions between), then the general */
  chordVoicing(s:Song,ch:ChordLike,tones:ReturnType<S88Model['chordKeys']>):string[];
  pressChordKey(p:number,i:number,pc:number):void;
  chordFit(s:Song,ch:ChordLike):{notes:string;outside:string[];scale:string;detail:string;tones:ReturnType<S88Model['chordKeys']>};
  chordQualities(s:Song,ch:ChordLike):{label:string;group:string;hint:string;tip:string;name:string;firstGroup:boolean;outside:boolean}[];
  chordPalette(s:Song):{inKey:boolean;label:string;hint:string;tip:string;chord:Chord}[];
  chordAddItems(s:Song,p:number,i:number):({head:string}|{label:string;hint:string;tip:string;cmd:string;args:{p:number;i:number;chord:Chord}})[];
  chordLib(s: Song): ChordLibRow[];
  /** who follows the chords, said when one changes */
  followers(s: Song): string;
  /** a Scala file into the song's tuning or the selected track's */
  tuningTable(t: Tuning | null | undefined, key: number): number[] | null;
  importTuning(where: string): Promise<null>;
  /** the sequence a scene plays */
  copyProg(s: Song, p: number): Prog;
  playingChord(p: number): number;
  /** notes heard for a moment on the chosen (or first) track that sounds: a chord edited, a note on VOICES pressed */
  hearNotes(notes: number[], s: Song): void;
  /** LOOP: sequence p round and round on a keys sound of its own (the song, transport and undo untouched) */
  chordLoop: { start(p: number): boolean; stop(): boolean; on(): boolean; p(): number; at(): number };
  /** the scenes (names) that play sequence p */
  progScenes(s: Song, p: number): string[];
  /** ADD TO ARRANGEMENT's choices: each scene, the sections placing it, whether it plays p now */
  /** a scene's chords by name: each sequence (scene.prog), then NEW SEQUENCE FROM HERE (scene.newProg) */
  sceneProgItems(s: Song, k: number): MenuItem[];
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
  rhythmBar(c: CommandCtx, at: number[]): { hits: number[]; n: number };
  rhythmRow(c: CommandCtx): { row: number; hits: number[]; n: number };
  /** the rhythm cube's choices for the row: a caption, or a command to run */
  rhythmItems(c: CommandCtx): RhythmItem[];
  progOfScene(s: Song, sc: Scene | null | undefined): Prog;
  /** which tuning choice is on: 0 none, a built-in's, or after them an imported one */
  tuningAt(t: Tuning | null | undefined): number;
  tuningOpts(t: Tuning | null | undefined, first?: TuningOpt | null): TuningOpt[];
  // (common.js)
  /** the pages' old names (and hash routes) */
  ALIAS: Record<string, string>;
  /** one gap between any two bars stacked in a column */
  BAR_GAP: number;
  /** the content area, logical pixels */
  CR: Rect;
  /** why a page is closed ('' open), by key */
  PAGE_NEEDS: Record<string, () => string>;
  U: UiState;
  /** the pages with no track list beside them */
  WIDE: Record<string, number>;
  add(p: ScreenPage): ScreenPage;
  addTrack(o?: NonNullable<Init>): void;
  canRedo(): boolean;
  canUndo(): boolean;
  chart(): TransportState;
  chordNotes(sym: string): number[];
  chords(): ChordBar[];
  commit(): void;
  commonLo: { U: UiState };
  dispatch(ops: Op[], label?: string): boolean;
  drum(): boolean;
  dupTrack(i: number): void;
  edited(): void;
  followEngine(): void;
  keyName(): string;
  maxTracks(): number;
  mono(): boolean;
  moveTrack(from: number, to: number): void;
  noteName(n: number): string;
  page(key: string): ScreenPage | undefined;
  pageCmds(): void;
  pageRect(): Rect;
  pageWhy(key: string): string;
  pages: ScreenPage[];
  patternIndex(t:number): number;
  pattern(): Pattern;
  playStep(t: number): number | null;
  laneStep(t:number,lane?:Lane):number|null;
  playing(): boolean;
  playingScene(): number;
  presetOps(cx: PresetContext, rec: PickRec): Op[];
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
  auditionStop(hush?: boolean): boolean;
  auditioning(): boolean;
  auditionWatch(): void;
  presetPicker(cx?: PresetContext): PresetPick;
  /** the factory patches' operators of a kind, as OPERATOR SOUNDS */
  opPresets(ty: string): PickRec[];
  /** the VID channel shown */
  vidSel(): number;
  /** the voice design a TABLE operator of the track shown plays LIVE, or null */
  liveDesignOf(k: number): MicroProg | null;
  ramp(param: number | string, value: number, smooth?: string | null, local?: RampLocal | null): void;
  removeTrack(i: number): void;
  replaceSong(json: string | RawSong, label?: string): boolean;
  resetHistory(): void;
  sectionAtBar(bar: number): number;
  sectionOfScene(i: number): number;
  setSong(json: string | RawSong, name?: string | null, o?: { label?: string }): void;
  song(): Song;
  transport(ev: TransportEvent | TransportSimpleEvent): TransportState;
  arrangeParts: ArrangeParts;
  // (song.js)
  INIT: InitParts;
  /** a send slot set: the slot, and the chain's order with the reverbs last unless it was set by hand */
  fxSlotOps(s: Song, k: number, slot: FxSlot): Op[];
  /** the ops that make a track's inserts fn(list) */
  insertOps(t: number, fn: (list: Insert[]) => Insert[]): Op[];
  redo(): string | null;
  undo(): string | null;
}
interface S88ScreenApi {
}

interface S88AppApi {
  transitionWindow(k:number,start?:number,draftOp?:string):{first:number;cue:number;span:number;lead:number;where:string;hear:{cmd:string;args:{bar:number};label:string;icon:string;tip:string}};
  transitionControls(k:number):{id:string;label:string;min:number;max:number;get:()=>number;set:(v:number)=>void;fmt:(v:number)=>string;tip:string}[];
  transitionChoices(k:number):{modes:TransitionChoice[];lengths:TransitionChoice[]};
  txIcon(mode: string): string;
  loopsWanted(): SongLoop[];
  sampleOp(): { base: Path; k: number; op: Operator; patch: Patch } | null;
  loopFind(data: ArrayLike<number>, start?: number, end?: number, count?: number): { start: number; end: number; score: number }[];
  snapZero(data: ArrayLike<number>, index: number): number;
  VINTAGE: {
    INTERPS: { id: string; tip: string }[];
    CODECS: { id: string; tip: string }[];
    ERAS: { id: string; tip: string; interp: number; codec: number; bits: number; rate: number; law: number }[];
  };
}

interface TransitionChoice {cmd:string;args:CommandArgs;label:string;icon:string|null;on:boolean}
/** a rhythm cube choice (os/app/notes.js A.rhythmItems): a caption, or a command */
type RhythmItem = { head: string } | { label: string; hint: string; cmd: string; args: CommandArgs };
