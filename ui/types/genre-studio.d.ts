// Genre Studio's shapes (ui/genre-studio*.js), for TypeScript's checker. Not loaded by the page.
// What a placement says about itself travels through a command map as JSON, so those shapes are type
// aliases: an interface is not taken for a JsonObject.
type StudioJson = import('../lib/command-graph/index.js').JsonObject;
type StudioField = import('../lib/command-graph/index.js').MapField;
type StudioMapItem = import('../lib/command-graph/index.js').MapItem;
type StudioRan = import('../lib/command-graph/index.js').Ran;
type StudioCompiledMap = import('../lib/command-graph/index.js').CompiledMap;
type StudioCommandMap = import('../lib/command-graph/index.js').CommandMap;
type StudioMapPlacement = import('../lib/command-graph/index.js').MapPlacement;
type StudioHistory = import('../lib/command-graph/index.js').History;
type StudioChoices = NonNullable<StudioField['choices']>;
type StudioValue = import('../lib/command-graph/index.js').Json;

// ---- what both maps say of a cell in a pattern
/** a key of the roll: where it sounds (midi), what is written for it (n), and how it reads */
type StudioKey = { midi: number; n: number; label: string; inside: boolean; value?: number; offset?: number };
/** a pattern's attacks, for a thumbnail */
type StudioMotif = { len: number; notes: { s: number; n: number; l: number }[] };
type StudioCell = {
  kind: string; on?: boolean; layer?: number;
  /** its place across the roll, the pattern's step there, whether a beat starts on it, and how many places there are */
  column?: number; step?: number; beat?: boolean; count?: number;
  row?: string; mark?: string; midi?: number; offset?: number; inside?: boolean;
  pitches?: StudioKey[]; positions?: number[]; title?: string;
};

// ---- genre-studio-recipe.js: a genre's own source, as placements
type StudioLens='w'|'tone'|'sound'|'world';
type StudioDot={name:string;year:number;production:string[];group:number;x:number;y:number;tradition:string;tone:string;tuning:string;meter:string};
type StudioLink={i:number;j:number;w:number;tone:number;sound:number;world:number};
type StudioNetwork={between(lens:FieldLens,x:number,y:number,aspect:number):FieldBlend;field(lens:FieldLens):FieldPoint[];points:StudioDot[];links:StudioLink[];groups:number[][];blend(x:number,y:number,aspect:number):Record<string,number>;route(from:string,goal:string,lens:StudioLens):readonly string[]};
type StudioTendency = {
  id:string; count:number; traits:string[]; thresholds:number[]; examples:string[]; sounds:string[];
  dials:Record<string,number>; sends:number[][]; swing:number; glue:number;
};
type StudioRecipeMeta = StudioCell & {
  title: string; about: string | undefined; accent: string | undefined;
  icon?: string; group?: string; unit?: string | undefined; detail?: string; rule?: string;
  confirm?: string; exit?: boolean; saved?: boolean; max?: number;
  origin?:string; tendency?: StudioTendency;
  timeline?: {label:string;bars:number;level:number}[];
  dial?: string; dialGroup?: string; rest?: number; initial?: number;
  locked?: boolean; target?: string; motif?: StudioMotif;
  /** the field of the genre's script it changes, the sort of rule that is, and what it needs before it is heard */
  source?: string | undefined; family?: string | undefined; condition?: string | undefined; description?: string | undefined;
  /** a section's place in the form; the first section a player is heard in */
  index?: number; first?: number | undefined;
};
interface StudioRecipeItem extends StudioMapItem { meta: StudioRecipeMeta }
/** group: what is undone in one step; confirmed: the person has answered the question already */
interface StudioHow { group?: string; confirmed?: boolean }
/** a player's place in the band: t 0 bass, 1 chords, 2 lead, 3 drums */
interface StudioSeat extends StudioPriority { seat: string; t: number }
type StudioScoreNode={key:string;title:string;children:StudioScoreNode[];first?:number;last?:number;search?:string;written?:boolean};
type StudioBranch={children?:StudioScoreNode[];title:string;group:string;entries:{id:string;label:string;key?:string;detail:string}[]};
interface StudioRecipeMap extends StudioCompiledMap {
  outline(): StudioBranch[];
  expand(key:string): StudioRecipeItem[];
  network():StudioNetwork|undefined;
  read(): StudioRecipeItem[];
  run(key: string, values?: StudioJson, how?: StudioHow): Promise<StudioRan>;
  readonly history: StudioHistory;
  order: StudioSeat[];
  /** where the take that is heard stands (at an engine step), or null */ now(position?: number): StudioNow | null;
  /** what the last edit changed of the take that is heard */ impact(): StudioImpact | null;
  /** every bar of the take that is heard */ voices(): StudioBar[];
  /** each field the genre's script has, and whether the Studio can change it */ coverage(): StudioCoverage[];
}
/** a value a control takes. It is called what the control is called */
type StudioTake = Omit<StudioField, 'label'>;
/** fields: null when the command's own are meant */
type StudioPutRecipe = (key: string, id: string, bind: StudioJson, label: string,
  meta?: Partial<StudioRecipeMeta>, fields?: StudioTake[] | null) => void;
/** a theme by its text, or a drum bar by its lanes */
type StudioTheme = { text: string; accent?: string; slide?: string; lanes?: undefined }
  | { lanes: Record<string, string>; text?: undefined; accent?: undefined; slide?: undefined };

// ---- the take that is heard, bar by bar
/** one player in one bar. k: the pattern; v: its variation (0 as written); events and mix: to compare two takes by */
interface StudioPlaying {
  track: number; k: number; v: number; name: string | undefined; change: string | undefined;
  notes: BandPatternNote[]; sweeping: boolean; player: string | undefined; sound: string | undefined; events: string; mix: string | undefined;
}
interface StudioBar {transition?:string; absolute: number; index: number; section: string; bar: number; length: number; playing: Record<string, StudioPlaying> }
interface StudioScore { bars: StudioBar[]; pulse: BandPulse; global: string; tempo: NonNullable<SongData['tempo']> }
interface StudioNow extends StudioBar { step: number; steps: number; beat: number }
interface StudioImpact {
  key: string; label: string; source: string | undefined; condition: string | undefined; scope: number | null;
  changes: { absolute: number; index: number; bar: number; section: string; players: { seat: string; name: string | undefined }[]; global: boolean }[];
}

// ---- genre-studio-compiler.js: the fields of a genre's script, as placements
interface StudioCoverage { path: string; status: 'editable' | 'partial' | 'derived' | 'hidden' | 'missing'; reason: string; key: string | undefined }
/** bars: -2 as the section's role has it, -1 off, 0 the whole section; global: the player's own cycle; build: a build opens it */
interface StudioSweep { bars: number; global: number | undefined; build: boolean; active: boolean }
interface StudioRules {
  /** the script's fields, and those of one group ({} when it says nothing) */ values: GenreSaid; said(group: string): GenreSaid;
  /** the generator of each seat; the four, then who joins them; all who are there */
  maker: Record<string, string>; seats: string[]; extras: string[]; hasKit: boolean; players: string[];
  controls(put: StudioPutRecipe, seat?: string, sounds?: { patches: readonly { name: string }[]; kits: readonly { name: string }[] }): void;
  condition(path: string | undefined, score: StudioScore | null): string | undefined;
  section(put: StudioPutRecipe, i: number): void; sweep(q: BandGenreSection, seat: string): StudioSweep | null;
  percussion(put: StudioPutRecipe, seat: string, pulse: BandPulse): void;
  family(seat: string, path: string | undefined, kind: string | undefined): string | undefined;
  origin(seat: string, id: string, bind: StudioJson): string | undefined;
  coverage(items: readonly StudioRecipeItem[]): StudioCoverage[];
}
interface GenreFieldPlace { steps: number; meter?: string; lined?(who: string): boolean; theory?: GenreValue }
/** a field of a genre's script (ui/genre-spl.js, FIELDS). ok: '' or what is wrong with a value; bounds: [least, most, step] of a number */
interface GenreField {
  path: string; about: string; words?: string | object; read(g: BandGenre): GenreValue;
  ok: { (v: GenreValue, f?: GenreField | null, c?: GenreFieldPlace): string; bounds?: number[] };
}
interface S88GenreSplApi {
  /** what the about of a field says when nothing uses it */ UNUSED: string;
  FIELD(path: string): GenreField | undefined; FIELDS: GenreField[]; GROUPS: string[]; MEMBERS: string[];
  WORDS: Record<string, Record<string, string | number>> & Record<'effect' | 'wave' | 'away' | 'scale' | 'tune_scale', Record<string, string>>;
  LANES: Record<string, string>; EXTRAS: Record<string, string>; WRITTEN: Record<string, string>; EVERY: Record<string, string>;
  SECTION: Record<string, [string, (v: GenreValue) => string]>;
  MAKERS: Record<string, { FIELDS: Record<string, [string, string, number[]?]>; check(key: string, v: GenreValue, steps: number): string }>;
  /** one field changed in a draft, which keeps the rest of what it has: its pattern banks and what its sections play */
  revise(draft: BandGenre, source: GenreMap, path: string, slot: string | undefined, value: StudioValue | undefined, ctx?: object): void;
}

// ---- genre-studio-map.js: a song made in the genre, as placements
interface StudioPriority {
  evidence: { source: string; weight: number }[]; opens: boolean; slides: unknown; weight: number;
}
/** bar, beat and starts: in steps */
interface StudioClock { label: string; bar: number; beat: number; starts: number[] }
interface StudioControl { kind: string; command: string; rows?: number[]; param?: string; dst?: string; bus?: number }
/** a player: one of the four seats, or an extra (seat -1) by its place among those added */
interface StudioMember { key: string; seat: number; role: string; extra?: number }
interface StudioExampleNote { s: number; n: number; l: number | undefined; v: number | undefined }
interface StudioPanel extends StudioMember {
  sound: string | undefined; evidence: StudioPriority['evidence']; weight: number; controls: StudioControl[];
  example: { clip: number; notes: StudioExampleNote[] } | undefined;
}
interface StudioPlan {
  version: number; goal: string; genre: string; tempo: (number | undefined)[]; meter: BandMeter; time: StudioClock;
  form: { name: string; bars: number; parts: string[] }[];
  header: { key: string; controls: StudioControl[] }; panels: StudioPanel[];
  omitted: { panel: string; kind: string; command: string }[];
  music?: StudioGoal[];
}
/** a section of the song with its scene's patterns; bar and bars: of sixteen steps */
interface StudioClip { k: number; bar: number; bars: number; name: string | undefined; pats: number[] }
interface StudioPrep { plan: StudioPlan; song: Song; seed?: number }
type StudioMeta = StudioCell & {
  panel: string; rest?: boolean; bank?: boolean; harmony?: boolean; suggest?: boolean;
  pitch?: string; maxLength?: number; param?: string | undefined; beats?: number; uses?: number; len?: number;
  start?: number; size?: number; page?: number; why?: string; evidence?: StudioEvidence;
};
interface StudioItem extends StudioMapItem { meta: StudioMeta }
interface StudioPlacement extends StudioMapPlacement {
  bind: StudioJson; group: string; meta: StudioMeta;
}
type StudioPut = (control: StudioControl, id: string, bind: StudioJson, label: string,
  extra?: Partial<StudioMeta>, fields?: StudioField[] | null) => void;
/** a player at the page in front. The second row is there when the clip has a pattern for it */
interface StudioPart {
  panel: StudioPanel; track: number; tr: Track | undefined; pattern: number | undefined; pat: Pattern | undefined;
  anchor?: number; first?: number; rate?: number; count?: number; repeats?: boolean; uses?: number;
}
interface StudioPosition {
  song: Song; all: StudioClip[]; clip: StudioClip; parts: StudioPart[]; pages: number; page: number; steps: number;
}
interface StudioView { key: string; label: string; select?(item: StudioMapItem): boolean }
interface StudioGuide { item: StudioItem; values: StudioJson; path: string[] | undefined; why: string }
interface StudioIdeas {
  options: StudioItem[]; listen: StudioItem; change: StudioItem | undefined; why: string | undefined; evidence: StudioEvidence;
}
interface StudioSurface {
  read(): StudioItem[];
  run(key: string, values?: StudioJson, how?: { group?: string }): StudioRan | Promise<StudioRan>;
  history: StudioHistory | undefined;
  views(): StudioView[]; position(): StudioPosition | null; plan: StudioPlan;
  guide(items: readonly StudioMapItem[]): StudioGuide | null;
  ideas(items: readonly StudioMapItem[], goal?: string): StudioIdeas | null;
  turn(n: number): void; subscribe(fn: () => void): () => void;
}

// ---- genre-studio-music.js: musical goals, by place and interval
interface StudioCadence { kind: 'half' | 'authentic'; root: number; from: number; at: number }
/** a way through another maqam: degrees and cents from the home note, a list for each of its three turns */
interface StudioRoute {
  home: string; upper: string; pivot: number; colour: number[]; turns: number[][]; intervals: number[][]; weight: number;
}
interface StudioModulation extends StudioRoute {
  kind: 'modulation'; clip: number; start: number; sizes: number[]; tonic: number;
}
interface StudioCadenceGoal { kind: 'half' | 'authentic'; clip: number }
type StudioGoal = StudioModulation | StudioCadenceGoal;
/** what was heard of a step: a melody over two roots, or the cents of a phrase */
type StudioHeard = { roots: number[]; melody: number; target: number } | { pitches: number[]; target: number[] };
/** what a step writes: another key for a note, or a phrase */
type StudioChange = { i: number; n: number } | { notes: { s: number; n: number; l: number; v: number }[] };
interface StudioStep {
  id: string; done: boolean; heard: StudioHeard; blocked?: boolean; command: string; args: StudioChange; why: string;
  stamp?: (number | undefined)[];
}
type StudioEvidence = {
  kind: string; clip: number; page: number | undefined; heard: { [step: string]: StudioHeard };
  known: string[]; facts: string[]; path: string[] | undefined; from: number;
};
interface StudioAdvice { move: StudioStep | undefined; track: number; pattern: number; why: string; evidence: StudioEvidence }
/** the lead's own pattern in a clip */
interface StudioLine { tr: Track; pat: Pattern; track: number; pattern: number; view: HeardView }
/** what the Studio reads of ui/os/doc/lock.js */
interface StudioChordSpan { from: number; to: number; id: string; chord: ChordPcs }
interface StudioLock {
  tuned(s: Song, tr: Track, n: number): number | null;
  chords(s: Song): StudioChordSpan[];
  spanAt(spans: StudioChordSpan[], step: number): StudioChordSpan | undefined;
}

// ---- genre-studio.js: the room
type StudioAtlasOptions = Required<Pick<import('../../types/index.js').CommandAtlasOptions, 'renderers' | 'open'>>;
type StudioGlance = NonNullable<NonNullable<import('../../types/index.js').Kind['draw']>['glance']>;
type StudioAtlasMaker = (el: HTMLElement, map: StudioRecipeMap, options: StudioAtlasOptions) => { destroy(): void };
interface StudioMounted { rest(): void; wake(): void; close(): void }
type StudioSend = (item: StudioRecipeItem, values?: StudioJson, group?: string) => unknown;
/** an element by its tag */
type StudioElement = <K extends keyof HTMLElementTagNameMap>(tag: K, props?: Parameters<S88PlainApi['h']>[1],
  ...children: unknown[]) => HTMLElementTagNameMap[K];

interface Window {
  /** ui/studio-labs.js: the labs, one at a time. history: the undo of one that edits something other than the song, or null */
  S88StudioLabs: {
    APPS: { id: string; title: string; about: string; cat: string; col: string }[];
    SUBWAY_STATIONS: object[]; RACKS_CATALOG: object[]; LOSS_PRESETS: object[]; runtime: { activeApp: string };
    stopAll(): void; mountStudioStage(el: HTMLElement | null, id: string, host: object): void; history(): StudioHistory | null;
  };
  S88StudioMusic: {
    compile(song: Song, all: StudioClip[], time: StudioClock, available: (id: string) => boolean): StudioGoal[];
    advice(song: Song, all: StudioClip[], goal: StudioGoal, bar: number): StudioAdvice | undefined;
  };
  S88GenreStudio: {
    priority(g: BandGenre, role: string, seat: number): StudioPriority;
    compile(g: BandGenre, s: Song, available?: (id: string) => boolean): StudioPlan;
    entry(plan: StudioPlan, s: Song): number;
    prepare(name: string, seed?: number): Promise<Required<StudioPrep>>;
    start(prep: StudioPrep, blank?: boolean): void;
    surface(plan: StudioPlan, o?: { whole?: boolean }): StudioSurface;
    trackOf(song: Song, panel: Pick<StudioMember, 'seat' | 'extra'>): number;
    recipe?(): StudioRecipeMap;
    /** a genre's script as the Studio shows it */ sourceRules?(g: BandGenre): StudioRules;
    /** what running this would replace, as a question ('' nothing) */
    replaces?(item: StudioRecipeItem, values?: StudioJson): string;
    /** a mode as the app's scale menus name it */
    modeName?(mode: string): string;
  };
  S88GenreStudioLab: {
    mount(container: HTMLElement, host?: { openArrange?(): void } | null, createAtlas?: StudioAtlasMaker): Promise<void>;
    stop(): void;
    /** the open genre's own undo, or null: ui/room-host.js gives it the keys */
    history(): StudioHistory | null;
  };
}

interface StudioNetworkApi {
  network():StudioNetwork|undefined;
  tendencies():StudioTendency[];
  amounts(g:BandGenre):Record<string,number>;
  validBlend(mix:unknown):boolean;
  pull(g:BandGenre,id:string,value:number,blend?:Record<string,number>):void;
}
interface Window { S88GenreNetwork:StudioNetworkApi }
declare var S88GenreNetwork:StudioNetworkApi;
