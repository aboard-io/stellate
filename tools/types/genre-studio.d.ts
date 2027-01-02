// What Genre Studio's test and rehearsals read of the app: tests/genre-studio.test.mjs and
// tools/compose/rehearse-genre-*.mjs. The page's own shapes are in ui/types/genre-studio.d.ts.
type StageJson = import('../../ui/lib/command-graph/index.js').JsonObject;
type StageRan = import('../../ui/lib/command-graph/index.js').Ran;
type StageMapItem = import('../../ui/lib/command-graph/index.js').MapItem;
type StageMap = import('../../ui/lib/command-graph/index.js').CommandMap;
type StageMapSpec = import('../../ui/lib/command-graph/index.js').CommandMapOptions & { at?: { track: number; pattern: number } };

type StageMeta = {
  kind: string; dial?: string; dialGroup?: string; index?: number; panel?: string; rest?: boolean; step?: number; offset?: number; mark?: string; param?: string;
  source?: string; column?: number; motif?: { notes: { w?: string }[] };
};
interface StageItem extends StageMapItem { meta: StageMeta }
interface StageNote { ink?:number; s: number; n: number; l?: number; v?: number; a?: number; g?: number; w?: string }
interface StagePattern { len: number; notes: StageNote[]; lanes: { dst: string; vals: number[] }[] }
interface StageTrack {
  sounds?: { kit?: (StagePatch | null)[] | null }[];
  mode?:number; clips?:object[]; name: string; solo?: number; sound?: string; kit?: (StagePatch | null)[]; patch: StagePatch; patterns: StagePattern[];
  role?: string; mute?: number; level: number; pan: number; sends: number[]; inserts: StageInsert[];
}
interface StageInsert { p:number[]; prog?:number; type: string; on?: number; mix: number; band?: string }
interface StagePatch {
  ops?: {type:string; effort?:number}[];
  name: string; cut: number; filter?: number; lfo?: { div?: number }[]; mod?: { src: number; dst: string; amt: number }[];
}
interface StageSong {
  bpm: number; meter?: { num: number; den: number }; key?: number;
  tracks: StageTrack[]; scenes: { id: string; pats: number[] }[]; sections: { bars:number; transition?:{mode:string;mix:number}; scene: string; pc?: number[]; vowel?: string[] }[];
  automation?: {target:{track?:number;param:string};points:{val:number;curve?:string}[]}[];
  band: { members: number[]; form?:object[]; genre?: string; performed?:{command:string}[]; transformApplied?:boolean };
  // (compared whole, never read)
  tempo?: object; swing?: number; swingDiv?: number; tuning?: object; fx?: object; mix?: {inserts?:StageInsert[]; tape?:number; glue?:number; monoHz?:number}; micro?:{name:string}[]; master?: number; stage?: object;
  buses: { level: number; inserts: StageInsert[] }[];
}
interface StageTune { name: string; text: string; accent?: string; slide?: string }
interface StageSection { name?: string; with?: string[]; tunes?: number[]; tempo?: number | number[] }
interface StageGenre {
  actions?:object[];
  sounds:string[]; mode:string;
  name: string; vary?: number; parent?: string; code?: string; bpm: number; themes: string[]; tunes: StageTune[][]; sections: StageSection[];
  words?: { text?: { chorus?: string[] } }; extras?: { name: string }[]; beat?: { style?: string; hats?: number };
  vars: { kind: string }[][]; dials?: object; flags?: string[]; bassline?: object; melody?: object;
}

// ---- a song made in a genre
interface StagePanel {
  key: string; controls: { kind: string; command: string }[]; example?: { notes: StageNote[] };
}
interface StagePlan {
  panels: StagePanel[]; omitted: { command: string }[]; time: { bar: number; label: string };
}
interface StagePrep { plan: StagePlan; song: StageSong; seed: number }
interface StagePart { panel: StagePanel; track: number; tr?: StageTrack; pat?: StagePattern }
interface StagePosition {
  clip: { k: number; bar: number; bars: number }; all: { k: number }[]; parts: StagePart[]; page: number; pages: number;
}
interface StageSurface extends StageMap {
  read(): StageItem[]; views(): { key: string; label: string }[]; position(): StagePosition | null; turn(n: number): void;
  guide(items: readonly StageMapItem[]): { item: StageItem; values: StageJson; why: string } | null;
}

// ---- a genre's own source
/** a stroke of a player's own steps, as a script says it */
type StageHit = number | { at: number; chance?: number };
interface StageVoice { line?: [number, number, number][]; sound?: string; steps: { clap?: StageHit[] } }
/** a genre as its script says it (ui/genre-spl.js, read) */
interface StageSaid {
  actions?:object[];
  counter?: StageVoice; percussion?: StageVoice; texture?: StageVoice; tune_scale?: string; meter?: string; form: { sections: { scale?: string }[] };
  harmony: { verse?: object; chorus?: object; bridge?: object };
}
interface StagePlaying { name?: string; change?: string; sweeping: boolean; notes: StageNote[] }
interface StageBar { absolute: number; section: string; index: number; bar: number; playing: { [seat: string]: StagePlaying | undefined } }
interface StageImpact {
  key: string; condition?: string; changes: { absolute: number; section: string; players: { seat: string; name?: string }[] }[];
}
interface StageCoverage { path: string; status: string; reason: string; key?: string }
type StagePutRule = (key: string, id: string, bind: StageJson, label: string, meta?: object, fields?: { kind: string }[] | null) => void;
interface StageRules {
  values: { harmony?: object }; players: string[]; coverage(items: StageItem[]): StageCoverage[];
  controls(put: StagePutRule, seat: string | undefined, sounds: object): void;
}
interface StageScoreNode {title:string;key:string;children:StageScoreNode[];first?:number;last?:number;written?:boolean}
interface StageRecipe extends StageMap {
  expand(key:string):StageItem[];
  outline():{children?:StageScoreNode[];title:string; entries:{key?:string;id:string;label:string;detail:string}[]}[];
  network(): {
    points: {name:string; x:number; y:number; group:number}[];
    links: {i:number; j:number}[]; groups: number[][];
    between(lens:string,x:number,y:number,aspect:number):{from:string;to:string;amount:number};
    blend(x:number,y:number,aspect:number): Record<string,number>;
    route(from:string,goal:string,lens:'w'|'tone'|'world'|'sound'): readonly string[];
  } | undefined;
  read(): StageItem[];
  run(key: string, values?: StageJson, how?: { group?: string; confirmed?: boolean }): Promise<StageRan>;
  now(step?: number): (StageBar & { beat: number; steps: number }) | null; voices(): StageBar[]; impact(): StageImpact | null; coverage(): StageCoverage[];
}

interface StageStrokeNote {at:number;v:number;c:number;pad?:number;len:number}
interface StageStroke {
  i:number; notes:StageStrokeNote[];
  q:{layer?:number;m?:number;source?:object;straight?:boolean;lock?:{rhythm?:{id:string;period:number}}};
}
interface StageModel {
  padsOf(track:StageTrack):number;
  INSERT_TYPES:{name:string; params:object[]}[];
  song: StageSong; transport: { playing: boolean };
  band: {
    ready?: Promise<object>; genre(name: string): StageGenre; genres(): { name: string }[]; presets(): object;
    parseTheme(text: string, bar?: number): { notes: { s: number; d: number; l: number }[] };
  };
  /** what tells the engine: a rehearsal listens in on these */
  stop?(...args: unknown[]): unknown; locate?(...args: unknown[]): unknown;
  play?(...args: unknown[]): unknown; replaceSoon?(...args: unknown[]): unknown;
}
interface StageExportJob { error?: string }
interface GenreStage {
  S88Chalk:{
    board(song:StageSong,t:number):{list:StageStroke[]};
    stroke(layer:number,points:number[][]):StageJson;
    sketch(song:StageSong,t:number,turn:number):object;
    brush(song:StageSong,t:number):{period:number;hits:number[]}|null;
  };
  S88: StageModel;
  S88C: {
    can(id:string,args:StageJson):boolean;
    argErrors: string[]; get(id: string): object | undefined; exec(id: string, args?: StageJson): unknown;
    front(at?: { track: number; pattern: number }): { track: number }; surface(spec: StageMapSpec): StageMap;
  };
  S88App: {
    chalk:{ready():Promise<void>};
    genreRun(s:StageSong,g:{actions:object[]},units:object[]):StageSong;
    genreTrack(s:StageSong,seat:string):number;
    designGenreParts: { current(): { genre: StageGenre | null; seed: number }; selSec(): number };
    designGenreHearing(): { i: number | null } | null; designGenreRules(): Promise<object | null>;
    designGenreSettled(): Promise<void>; bandMake(name: string, seed: number, quiet?: boolean): Promise<string>;
    renderOffline(job: StageExportJob): Promise<{ peak: number; seconds: number; blob: Blob }>;
    designGenreScript(g: StageGenre): string; splHost: object;
    field?:ReturnType<GenreStage['S88App']['playgroundField']>;
    playgroundField(clock:()=>number):{
      find(query:string,lens?:string):{name:string;cluster:number;x:number;y:number}[];
      map: {read(): (StageMapItem & {meta?:{on?:boolean;form?:boolean;mode?:string;amount?:number;every?:number;quality?:Record<string,number>;
        best?:string;advice?:string;suggestions?:{mode:string;changed:number;windows:number;score:number;start:number;reason:string;why:string}[];
        timing?:{anchors?:number[];meter:string;barSteps:number;barStep:number;cycleSteps:number;cycleStep:number;loopSteps:number;basis:string;bars:number;turns:number[]|null;rhythm:string;rhythmSteps:number;rhythmBars:number;groups:number[];starts:number[];drumBars:number;stretch:number};
        width?:number;bars?:number;step?:number;turns?:{link?:{mode:string;from:number;to:number;step:number;changed:boolean};memory?:{section:string;stage:string;recall:number;from:number;to:number};basis:string;bars:number;position:number;pulse:number;lead:number;answer:number;step:number;echo:number[]}[];current?:number;role?:string;source?:string;tone?:string;instrument?:string;picture?:string;production?:{year:number;labs:string[];tape?:number};pin?:boolean;blend?:{from:string;to:string;amount:number}}})[];
        run(key:string,values?:StageJson,how?:{confirmed?:boolean;group?:string}):StageRan|Promise<StageRan>};
      tick():void; close():void; status():{playing:boolean;length:number;recording:boolean;queued:number};
    };
    playgroundMixer(clock:()=>number):{
      map: {read(): (StageMapItem & {meta?:{group:number;source:string}})[]; run(key:string,values?:StageJson,how?:{confirmed?:boolean;group?:string}):StageRan|Promise<StageRan>};
      playing():boolean; length():number; recording():boolean; dispose():void;
    };
  };
  S88Spl: { run(src: string, host: object): Promise<{ ok: boolean; error?: string }> };
  S88Doc: { history: object[]; undo(): unknown };
  S88GenreNetwork: { network():ReturnType<StageRecipe['network']> };
  S88GenreSpl: { read(g: StageGenre): StageSaid; FIELD(path: string): object | undefined };
  S88Drawers: { ready(name: string): Promise<object> };
  S88Schema: { validate(song: object): string[]; readSong(raw:string):StageSong };
  S88Automation:{forEngine(song:StageSong):{at:string;lo:number;hi:number;pts:number[]}[]};
  S88Heard: { view(song: StageSong, tr: StageTrack, at: number): { read(note: StageNote): { n: number } } };
  S88Lock: { linesAt(song:StageSong,track:StageTrack,lock:{to:string},at:number):{c:number}[]; tuned(song: StageSong, tr: StageTrack, n: number): number };
  S88ExportPage: { plan(song: StageSong, how: object): StageExportJob };
  S88GenreStudio: {
    prepare(name: string, seed?: number): Promise<StagePrep>; start(prep: StagePrep, blank?: boolean): void;
    compile(genre: object, song: StageSong, available?: (id: string) => boolean): StagePlan;
    surface(plan: StagePlan): StageSurface; recipe(): StageRecipe;
    sourceRules(g: StageGenre): StageRules;
  };
}

/** the engine by itself, as emscripten gives it */
interface StageEngine {
  HEAPF32: Float32Array;
  _malloc(n: number): number; _free(p: number): void; lengthBytesUTF8(s: string): number;
  stringToUTF8(s: string, p: number, n: number): void; UTF8ToString(p: number): string;
  _s88_init(rate: number, block: number): void; _s88_call(cmd: number, args: number): number;
  _s88_process(n: number): void; _s88_out_left(): number; _s88_status(track: number): number;
}
type StageEngineMaker = (how: { wasmBinary: Uint8Array; print(): void; printErr(): void }) => Promise<StageEngine>;

// ---- the page's own room, on tests/lab-dom.mjs
type StudioTestNode = import('../../tests/lab-dom.mjs').Node;
interface StudioTestHand { cancel(): void; move(at: { clientX: number; clientY: number }): void; end(): unknown }
interface StudioTestPage extends GenreStage {
  S88GenreStudioLab: {
    mount(box: StudioTestNode, host: { openArrange(): void }, atlas: StudioTestAtlas): Promise<void>; stop(): void;
  };
  S88Hold: { start(e: object, hand: StudioTestHand): boolean };
  confirm(words?: string): boolean;
}
type StudioTestAtlas = (box: StudioTestNode, map: StageRecipe,
  how: { renderers: NonNullable<import('../../types/index.js').CommandRows['renderers']>; open: string[] }) => { destroy(): void };
