// What the goal, lesson and Shapes tests and rehearsals use of the page's globals, with no page. The page's own
// types are in ui/types: goals in commands.d.ts, lessons and Shapes in labs.d.ts.
type StudioMap = import('../../ui/lib/command-graph/index.js').CommandMap;
type StudioArgs = import('../../ui/lib/command-graph/index.js').JsonObject;
type StudioView = import('../../types/index.js').CommandView;

interface StudioNote { s: number; n: number; l: number; v: number }
interface StudioPattern { len: number; notes: StudioNote[] }
interface StudioTrack { name: string; level: number; mode: number; patterns: StudioPattern[] }
interface StudioSong {
  bpm: number;
  key: number;
  scale: string;
  meter?: { num: number; den: number; groups?: number[]; unmetered?: number };
  tuning?: { name?: string; scale?: number[] };
  tracks: StudioTrack[];
  scenes: { id: string; pats: number[] }[];
  sections: { scene: string; bars: number }[];
}

interface StudioAction {
  id: string;
  command: string;
  args?: StudioArgs | undefined;
  requires?: string[];
  gives: string[];
  removes?: string[];
  copy?: Record<string, string>;
  widget?: string;
  group?: string;
}
interface StudioGoal { actions: StudioAction[]; target: string[]; prefer?: string[] }
interface StudioGoalPart {
  id: string;
  must?: string[];
  prefer?: string[];
  review?: string[];
  dimensions?: Record<string, string>;
  priority?: Record<string, number>;
}
interface StudioCompiledGoal extends StudioGoal { prefer: string[]; review: string[]; sources: string[] }
interface StudioControl {
  id: string;
  action: string;
  label: string;
  title: string;
  tip: string;
  instruction: string;
  recap: string;
  requires: string[];
  messages?: Record<string, string>;
}
interface StudioAdvice { status: string; path?: string[]; next?: StudioAction; ranked?: { action: StudioAction }[] }
type StudioReport = StudioAdvice & { missing: string[]; pending: string[] };
type StudioObserve = (fact: string) => boolean | undefined;
interface StudioGoals {
  compose(parts: StudioGoalPart[], actions: StudioAction[]): StudioCompiledGoal;
  assess(goal: StudioCompiledGoal, observe: StudioObserve): StudioReport;
  explore(goal: StudioGoal, known: string[], limit?: number): StudioAdvice & {
    states: object[];
    edges: { from: number; to: number; action: StudioAction }[];
    finishes: Set<number>;
  };
  recommend(goal: StudioGoal, holds: (fact: string) => boolean, available?: (action: StudioAction) => boolean): StudioAdvice;
  measure(goal: StudioGoal, known?: string[], limit?: number): {
    shortest?: number;
    deadEnds?: string[][];
    stuck?: string[][];
    unused?: string[];
    bridges?: string[];
  };
  draftPath(bindings: StudioAction[], plans: { given: string[]; steps: { take: string; withhold?: boolean }[] }[]): {
    actions: (StudioAction & { requires: string[] })[];
    notes: { action: string; before?: string[]; reason: string }[];
  };
  render<T>(actions: StudioAction[], width: number,
    kit: Record<string, { min: number; draw(info: StudioControl, action: StudioAction): T }>,
    translate?: (key: string) => string): T[][];
}
interface StudioCommands {
  goals: StudioGoals;
  exec(id: string, args?: StudioArgs): unknown;
  when(id: string, args?: StudioArgs): boolean;
  whyNot(id: string, args?: StudioArgs): string;
  front(to?: { track?: number; section?: number; pattern?: number }): object;
  map(o: { goal: StudioGoal }): StudioControl[];
  surface(o: { goal: StudioGoal } | import('../../ui/lib/command-graph/index.js').CommandMapOptions): StudioMap;
}

interface StudioShapesScore {
  mask: number;
  motion: string;
  variation: number;
  seed: number;
  pulse: number;
  playing: boolean;
  shapes: { index: number; current: number; vertices: { on: boolean }[] }[];
  notes: StudioNote[];
}
interface StudioShapes extends StudioMap { score(): StudioShapesScore; views(): StudioView[] }
/** a view as the lab hands it over: it can draw on any pen and stand in any box with the parts it uses */
type StudioLabView = Omit<StudioView, 'draw' | 'mount'> & {
  draw?: { glance?(pen: object, thing: object): void };
  mount?(box: object, map: StudioMap): import('../../types/index.js').Body | void;
};
type StudioAtlas = (canvas: object, map: StudioShapes, options: { views: StudioLabView[]; open: string[] }) => { destroy(): void };
interface StudioShapesLab {
  mount(box: object, host: { getSong(): StudioSong; selectedTrack(): number }, atlas: StudioAtlas): Promise<void>;
  stop(): void;
}

interface StudioLessonStep { fact: string; check: { listen?: number | number[] }; after?: string[]; do: { run?: string; args?: StudioArgs } }
interface StudioLesson { steps: StudioLessonStep[]; song?: string; start?: object }
interface StudioLessons {
  read(source: string): Promise<StudioLesson>;
  prepared(song: StudioSong, start: object | undefined): StudioSong;
  compile(lesson: StudioLesson, id: string): StudioCompiledGoal;
  gesture(step: StudioLessonStep, song: StudioSong): {
    front?: { section: number; track: number; pattern: number };
    commands: { id: string; args: StudioArgs }[];
  } | null;
  achieved(step: StudioLessonStep, song: StudioSong, done: boolean): boolean;
  assess(goal: StudioCompiledGoal, lesson: StudioLesson, song: StudioSong, observe: StudioObserve): StudioReport;
}

type StudioJob = { error?: string } & object;
/** window, once tests/headless.js has booted and the files a test asks for are in */
interface StudioWindow {
  S88: { song: StudioSong };
  S88C: StudioCommands;
  S88Doc: { load(song: StudioSong): boolean };
  S88DawBlank(): StudioSong;
  S88ShapesMap(track: () => number): StudioShapes;
  S88Shapes: { stop(): void };
  S88ShapesLab: StudioShapesLab;
  S88Lesson: StudioLessons;
  S88ExportPage: { plan(song: StudioSong, how: object): StudioJob };
  S88App: { renderOffline(job: StudioJob): Promise<{ peak: number; seconds: number; blob: Blob }> };
}

/** What the band heard of a musical goal: what it needs, what is there, and the moves that are left */
interface StudioEvidence { kind: string; page: number; from: number; facts: string[]; known: string[]; path: string[] }
interface StudioItem extends Omit<import('../../ui/lib/command-graph/index.js').MapItem, 'meta'> {
  meta: { kind: string; why?: string; step?: number; column?: number; evidence?: StudioEvidence };
}
interface StudioPlan { music: { clip: number }[] }
interface StudioClip { k: number; bar: number; bars: number }
interface StudioPart { panel: { key: string }; track: number; tr: StudioTrack; pattern: number; pat: StudioPattern }
interface StudioIdea { evidence: StudioEvidence; change?: StudioItem }
interface StudioSurface extends StudioMap {
  views(): StudioView[];
  position(): { clip: StudioClip; page: number; parts: StudioPart[] } | null;
  turn(by: number): unknown;
  ideas(items: object[], kind: string): StudioIdea | null | undefined;
}
interface StudioGenre { name: string }
type StudioBandSong = StudioSong & { band?: { genre: string } };
/** the genre studio's side of window, once its two files are in */
interface StudioGenreWindow extends Omit<StudioWindow, 'S88'> {
  S88: { song: StudioBandSong; band: { genre(name: string): StudioGenre; genres(): StudioGenre[] } };
  S88GenreStudio: {
    prepare(name: string): Promise<{ plan: StudioPlan; song: StudioBandSong }>;
    compile(genre: StudioGenre, song: StudioBandSong, can?: () => boolean): StudioPlan;
    start(prep: { plan: StudioPlan; song: StudioBandSong }): unknown;
    surface(plan: StudioPlan): StudioSurface;
  };
  S88Heard: { view(song: StudioSong, track: StudioTrack, at: number): { read(note: StudioNote): { n: number } } };
  S88Lock: { tuned(song: StudioSong, track: StudioTrack, note: number): number };
  S88World: { now(song: StudioSong): { scale?: { id: string; kind?: string } } };
  S88Schema: { validate(song: StudioSong): unknown[] };
}
