// What Genre Studio's test and rehearsals read of the app: tests/genre-studio.test.mjs and
// tools/compose/rehearse-genre-*.mjs. The page's own shapes are in ui/types/genre-studio.d.ts.
type StageJson = import('../../ui/lib/command-graph/index.js').JsonObject;
type StageRan = import('../../ui/lib/command-graph/index.js').Ran;
type StageMapItem = import('../../ui/lib/command-graph/index.js').MapItem;
type StageMap = import('../../ui/lib/command-graph/index.js').CommandMap;
type StageMapSpec = import('../../ui/lib/command-graph/index.js').CommandMapOptions & { at?: { track: number; pattern: number } };

type StageMeta = {
  kind: string; panel?: string; rest?: boolean; step?: number; offset?: number; mark?: string; param?: string;
};
interface StageItem extends StageMapItem { meta: StageMeta }
interface StageNote { s: number; n: number; l?: number; v?: number; a?: number; g?: number }
interface StagePattern { len: number; notes: StageNote[]; lanes: { dst: string; vals: number[] }[] }
interface StageTrack {
  name: string; solo?: number; sound?: string; kit?: object; patch: { name: string; cut?: number }; patterns: StagePattern[];
}
interface StageSong {
  bpm: number; meter?: { num: number; den: number }; key?: number;
  tracks: StageTrack[]; scenes: object[]; sections: object[]; band: { members: number[] };
}
interface StageTune { name: string; text: string }
interface StageGenre {
  name: string; parent?: string; code?: string; bpm: number; themes: string[]; tunes: StageTune[][]; sections: object[];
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
interface StageRecipe extends StageMap {
  read(): StageItem[];
  run(key: string, values?: StageJson, how?: { group?: string; confirmed?: boolean }): Promise<StageRan>;
}

interface StageModel {
  song: StageSong; transport: { playing: boolean };
  band: {
    ready?: Promise<object>; genre(name: string): StageGenre; genres(): { name: string }[];
    parseTheme(text: string, bar?: number): { notes: { s: number; d: number; l: number }[] };
  };
  /** what tells the engine: a rehearsal listens in on these */
  stop?(...args: unknown[]): unknown; locate?(...args: unknown[]): unknown;
  play?(...args: unknown[]): unknown; replaceSoon?(...args: unknown[]): unknown;
}
interface StageExportJob { error?: string }
interface GenreStage {
  S88: StageModel;
  S88C: {
    argErrors: string[]; get(id: string): object | undefined; exec(id: string, args?: StageJson): unknown;
    front(at?: { track: number; pattern: number }): { track: number }; surface(spec: StageMapSpec): StageMap;
  };
  S88App: {
    designGenreParts: { current(): { genre: StageGenre | null; seed: number } };
    designGenreHearing(): { i: number | null } | null; designGenreRules(): Promise<object | null>;
    designGenreSettled(): Promise<void>; bandMake(name: string, seed: number, quiet?: boolean): Promise<string>;
    renderOffline(job: StageExportJob): Promise<{ peak: number; seconds: number; blob: Blob }>;
  };
  S88Doc: { history: object[] };
  S88Drawers: { ready(name: string): Promise<object> };
  S88Schema: { validate(song: object): string[] };
  S88Heard: { view(song: StageSong, tr: StageTrack, at: number): { read(note: StageNote): { n: number } } };
  S88Lock: { tuned(song: StageSong, tr: StageTrack, n: number): number };
  S88ExportPage: { plan(song: StageSong, how: object): StageExportJob };
  S88GenreStudio: {
    prepare(name: string, seed?: number): Promise<StagePrep>; start(prep: StagePrep, blank?: boolean): void;
    compile(genre: object, song: StageSong, available?: (id: string) => boolean): StagePlan;
    surface(plan: StagePlan): StageSurface; recipe(): StageRecipe;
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
interface StudioTestHand { move(at: { clientX: number; clientY: number }): void; end(): unknown }
interface StudioTestPage extends GenreStage {
  S88GenreStudioLab: {
    mount(box: StudioTestNode, host: { openArrange(): void }, atlas: StudioTestAtlas): Promise<void>; stop(): void;
  };
  S88Hold: { start(e: object, hand: StudioTestHand): boolean };
  confirm(words?: string): boolean;
}
type StudioTestAtlas = (box: StudioTestNode, map: StageRecipe,
  how: { renderers: NonNullable<import('../../types/index.js').CommandRows['renderers']>; open: string[] }) => { destroy(): void };
