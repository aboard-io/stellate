// The command registry's shapes (ui/os/core/commands.js), for TypeScript's checker. Not loaded by the page.

/** what a command sees (C.ctx): the song, the track and pattern in front, and the modules */
interface CommandCtx {
  view?: { step(i: number): number; symbol(i: number): any };
  voiceGraph?: MicroGraph;
  s: Song; t: number; tr: Track; p: number; pat: Pattern;
  U: UiState; M: S88Model; Host: S88HostApi; O: S88OpsApi; E: S88EditsApi;
  drum: boolean; mono: boolean;
}
/** a command's arguments: what a widget passes it (value: a control's new value, or a prompt's answer) */
type CommandArgs = Record<string, any>;
/** a field of a command that is a constant or a function of the context */
type Lazy<T> = T | ((ctx: CommandCtx, args: CommandArgs) => T);
/** what running a command gives back: ops (one undo step), a promise of them, or an effect's result */
type CommandResult = { tracks: number[] } | { done: string[] } | { stopped: boolean } | { caption: string } | { radius: number; steps: number } | { right?: string; left?: string } | { bpm:number; first:number } | TransformProgram | { program: TransformProgram; spl: string } | { notes: Note[] } | { ok: boolean; issues: unknown[] } | { original: boolean } | Op[] | Promise<unknown> | { files: string[] } | { name: string } | boolean | string | null | undefined | void | { n: number; items: unknown[] };

/** a command (C.def): every action a person can take */
interface CommandSpec {
  id: string;
  label: Lazy<string>;
  short?: Lazy<string>;
  icon?: Lazy<string | undefined>;
  noIcon?: string;
  tip: Lazy<string>;
  scope?: string;
  keys?: string[];
  sets?: string;
  shadows?: string[];
  when?(ctx: CommandCtx, args: CommandArgs): unknown;
  whyNot?: Lazy<string>;
  on?(ctx: CommandCtx, args: CommandArgs): unknown;
  get?(ctx: CommandCtx, args: CommandArgs): unknown;
  /** a command with a get of its own: its choices (an item {label, value} where the value is not its place) or its range */
  opts?(ctx: CommandCtx, args: CommandArgs): unknown[];
  art?(ctx: CommandCtx, args: CommandArgs): unknown;
  range?: { min?: number; max?: number; step?: number; def?: unknown };
  run?(ctx: CommandCtx, args: CommandArgs, options?: ExecOpts): CommandResult;
  value?: {
    path(ctx: CommandCtx, args: CommandArgs): Path;
    min?: Lazy<number>; max?: Lazy<number>; def?: Lazy<any>; step?: number; opts?: Lazy<any[]>;
    fmt?: (v: any) => string; map?(v: any, ctx: CommandCtx, args: CommandArgs): any;
    also?(ctx: CommandCtx, args: CommandArgs, v: any): Op[] | false | null | undefined;
    /** ops that go first (a place the value goes made where it is missing) */
    prep?(ctx: CommandCtx, args: CommandArgs): Op[] | null | undefined;
    show?(v: any): any; unshow?(v: any): any; choices?(ctx: CommandCtx, args: CommandArgs): any[] | undefined; fmtOf?(ctx: CommandCtx, args: CommandArgs): ((v: any) => string) | null | undefined;
  };
  confirm?: { title: Lazy<string>; text: Lazy<string>; ok?: string };
  prompt?: { title: Lazy<string>; text: Lazy<string>; value: Lazy<string>; max?: number; upper?: boolean | undefined };
  keyArgs?(ctx: CommandCtx, key: string, e?: KeyboardEvent): CommandArgs;
  /** Why the song walk must skip this command. */
  noGen?: string | boolean;
  gen?(ctx: CommandCtx, rnd: () => number): CommandArgs | null;
  needs?(ctx: CommandCtx, args?: CommandArgs): [string, CommandArgs] | (string | CommandArgs)[] | null | undefined;
  /** its needs as data: names of needs (C.need), '!' before one that must not hold; C.def makes its when from them */
  requires?: string[];
  /** a when of its own beside its requires (C.def keeps it here) */
  whenOwn?: CommandSpec["when"];
  /** its effects: the places in the song its ops may change ('tracks.*.patterns'; [] none) */
  writes?: string[];
  /** the one place in the song its run sets, or a list where its arguments choose (C.placeOf): 'tracks.$t.kit.$pad.pan', $name an argument, @track what is in front */
  place?: string | string[];
  /** it needs a page (a list it opens, a picture it draws on): why, in words. Without it a command runs with no screen */
  screen?: string;
  /** it reaches what cannot be put back (a sound, a file, a network, a dialog): what, in words. The engine does not try it aside */
  outside?: string;
  /** what it does to the song is only tried (the window hears and shows it, undo and the file have nothing): what it is given to take it off */
  tries?: CommandArgs;
  /** the argument that is the value put there, where it is not `value` */
  placeArg?: string;
  /** it takes no value: it turns its place over (its `on` tells which way it is) */
  toggles?: boolean;
  /** what else people call it (C.help.find) */
  words?: string[];
  examples?: { say: string; args: CommandArgs }[];
  /** what goes well after it, best first */
  next?(ctx: CommandCtx, args: CommandArgs): CommandHint[];
  /** commands that it does a row of at once */
  spares?: string[];
  /** it only goes about: nothing in the song changes */
  goes?: boolean;
  /** what it may be given: name -> 'int' | 'num' | 'bool' | 'str' | 'fn' | 'obj' | 'list' | 'null' | 'any', joined by '|', '?' when optional */
  args?: Record<string, string>;
  [k: string]: unknown;
}
/** what is in front, for the commands that act on it (C.front) */
/** strip: the channel in front in the mixer ({ g: -1 } the master, { g } a bus, { t, pad } a track's or a pad's); slot: its effect; cell: the
 * clip under work, of part k of the song; stop: the bar that play begins at */
interface FrontPlace { clips?: boolean; strip?: { g?: number; t?: number; pad?: number } | null; slot?: number; cell?: { k: number; t: number; p: number } | null; stop?: number | null; track?: number; pattern?: number | null; pad?: number; op?: number; section?: number; notes?: number[]; clip?: number | null | undefined; comp?: string | null | undefined }
/** what C.front() returns: the six always-present fields plus optional audio clip/comp when on an audio track */
interface FrontState { track: number; pattern: number | null; pad: number; op: number; section: number; notes: number[]; clip?: number | null | undefined; comp?: string | null | undefined }
/** something to do now, and why; ask: the arguments that only a person can give */
interface CommandHint { command: string; args?: CommandArgs; ask?: string[]; why: string }
/** what was asked for from outside, refused or done (C.heard) */
interface CommandTrack { id: number; name: string; slots: number }
interface CommandAsked { tracks?: CommandTrack[] | undefined; front?: FrontState | undefined; step?: Op | undefined; command: string; args: CommandArgs; ok: boolean; changed: boolean; why?: string | undefined; said?: string | undefined; back?: boolean | undefined }
/** how a command ended (C.run): no is never without why; try: what would make it possible, or the names nearest to it */
interface CommandAnswer { ok: boolean; changed: boolean; said?: string; why?: string; try?: [string, CommandArgs][]; gave?: unknown }
/** the help of the command-graph package (ui/lib/command-graph/index.d.ts has it whole) */
interface CommandHelp {
  find(text: string, o?: { most?: number }): { id: string; label: string; doc: string; example?: { say: string; args: CommandArgs } }[];
  about(id: string, args?: CommandArgs): any;
  way(id: string, args?: CommandArgs): [string, CommandArgs][] | null;
  next(o?: { most?: number }): CommandHint[];
  friction(asked?: CommandAsked[]): import('../lib/command-graph/index.js').Friction;
  asked: CommandAsked[]; hush(hint: CommandHint): void; clear(): void; close(): void;
}
/** what a hand did, once: on what, at which place of it, and the commands that came of it */
interface HandMotion { hand: string; on: string; at?: unknown; to?: unknown; via?: readonly unknown[]; by?: unknown; keys?: { shift?: boolean; alt?: boolean; own?: boolean; touch?: boolean } }
interface HandDone extends HandMotion { ok: boolean; travel: number; did: string[]; why?: string }
interface CommandHand {
  put(name: string, surface: unknown): () => void; readonly things: string[]; readonly log: HandDone[]; clear(): void; close(): void;
  over(on: string, at?: unknown, keys?: unknown): HandDone; press(on: string, at?: unknown, keys?: unknown): HandDone; twice(on: string, at?: unknown, keys?: unknown): HandDone; rest(on: string, at?: unknown, keys?: unknown): HandDone;
  drag(on: string, from: unknown, to: unknown, keys?: unknown, via?: readonly unknown[]): HandDone; scroll(on: string, by: { x?: number; y?: number }): HandDone; pinch(on: string, by: number, at?: unknown): HandDone;
  reach(on: string, at: unknown, edge?: number): HandDone | null; saw<T>(m: HandMotion & { travel?: number }, f: () => T): T;
  begin(m: HandMotion): { end(more?: Partial<HandMotion> & { travel?: number }): HandDone | null; drop(): void } | null;
  /** what F asks for is a motion of its own, or none of the hand that is down */ apart<T>(f: () => T): T;
  play(l: readonly HandMotion[]): HandDone[]; friction(l?: readonly HandDone[]): import('../lib/command-graph/index.js').HandFriction;
}
/** how a command is run (C.exec) */
interface ExecOpts {
  instrumentNotice?: (message: string) => void;
  confirmed?: boolean; merge?: string | null; at?: FrontPlace | null; label?: string; history?: boolean;
  /** the song playing itself (a lane of automation), not something done: no undo step, and not in C.ran */
  played?: boolean; expect?: (ops: Op[]) => boolean;
  /** it is only tried: heard, but no step, not saved and told to nobody, until S88Doc.tried takes it off */
  trial?: boolean;
  /** C.run asks for the answer whoever listens */
  answer?: boolean }
/** a need (C.need): a condition a command can name in its requires */
interface NeedSpec { name: string; test(ctx: CommandCtx, args: CommandArgs): unknown; says: string }
/** a command's range for a control (C.range) */
interface CommandRange { min: number | undefined; max: number | undefined; def: any; step: number; opts: readonly unknown[] | undefined }

/** ui/os/core/commands.js: window.S88C */
interface S88CApi {
  isThenable(v: unknown): v is PromiseLike<unknown>;
  goals: GoalEngine;
  /** Live placements for either a custom instrument or Zoom Atlas. */
  surface(options?: import('../lib/command-graph/index.js').CommandMapOptions & { at?: { track: number; pattern: number } } | { goal: CreativeGoal }): import('../lib/command-graph/index.js').CommandMap;
  /** how a value reads on every surface */
  fmt: { pct(v: number): string; ms(v: number): string; db(v: number): string; signed(v: number): string; pan(v: number): string };
  reached: ReadonlyMap<string, number>;
  /** what a run gives back where all is so already: nothing is written, and whoever asked is told */
  SAME: Op[];
  readonly ran: { id: string; args: CommandArgs; at?: FrontPlace }[];
  /** the engine that every command is run by (command-graph's createLive): its registry is the only list of them */
  engine: import('../lib/command-graph/index.js').Live;
  /** told of each command as it runs (a tutorial's steps), with how it was run (o.merge: one gesture's) */
  watchers: ((id: string, args: CommandArgs, o?: ExecOpts) => void)[];
  all(): CommandSpec[];
  get(id: string): CommandSpec | undefined;
  def(spec: CommandSpec): CommandSpec;
  defs(scope: string, list: CommandSpec[]): void;
  ctx(): CommandCtx;
  tipOf(id: string, args?: CommandArgs): string;
  labelOf(id: string, args?: CommandArgs): string;
  /** its icon's name, null when it has none (or one drawn by a function that cannot say here) */
  iconOf(id: string, args?: CommandArgs): string | null;
  when(id: string, args?: CommandArgs, ctx?: CommandCtx): boolean;
  can(id: string, args?: CommandArgs): boolean;
  readsValue(id: string): boolean;
  ghostTip(id: string, args?: CommandArgs, tip?: string): string;
  keyName(k: string): string;
  whyNot(id: string, args?: CommandArgs): string;
  exec(id: string, args?: CommandArgs, o?: ExecOpts): any;
  /** ask for a command and hear how it went, in words; group: several asked for as one step to undo (ui/os/core/ask.js) */
  run(id: string, args?: CommandArgs, o?: ExecOpts & { group?: string }): Promise<CommandAnswer>;
  /** told of all that is asked for from outside, refused or done; what it gives stops that */
  heard(f: (q: CommandAsked) => void, withFront?: boolean): () => void;
  /** what a family would do as things stand, best first */
  hints(family: string, f: (ctx: CommandCtx) => CommandHint[]): void;
  help: CommandHelp;
  /** what a pointer does, as commands (ui/lib/command-graph/hand.js) */
  hand: CommandHand;
  /** what is in front; with a place, that put in front first */
  front(to?: FrontPlace): FrontState;
  /** Inspect a target synchronously without selecting it on the instrument. */
  withFront<T>(place: FrontPlace | undefined, read: () => T): T;
  /** where in the song a command that sets one place writes: 'tracks.$t.level' (several where its arguments choose; none for the others) */
  placeOf(id: string): string[];
  /** is it a place of the song, with * for a number ('tracks.*.level')? */
  placeOk(path: string): boolean;
  /** chance, for a command: the same where the same is done again (session: the number that it starts from) */
  dice(): number; session: number;
  /** what must be so after every command (tests/rules), and whether each that is asked for is held against them as it is run */
  rules: import('../lib/command-graph/index.js').Rule[]; strict: boolean;
  /** the commands that put a value at a place, best first: [id, args, what must be in front] */
  /** where a command that holds a value puts it in the song now, or null */ markedPath(id: string): Path | null;
  settersOf(path: Path, value: unknown): [string, CommandArgs, FrontPlace][];
  range(id: string, args?: CommandArgs, context?:CommandCtx): CommandRange;
  getValue(id: string, args?: CommandArgs): any;
  setValue(c: CommandSpec, ctx: CommandCtx, args: CommandArgs): Op[] | false;
  bind<X extends object = {}>(id: string, args?: CommandArgs, extra?: X): CommandBinding & X;
  buttonOpts(id: string, args?: CommandArgs): Record<string, any>;
  itemOpts(id: string, args?: CommandArgs): Record<string, any>;
  describe(id: string, args?: CommandArgs, at?: FrontPlace | null): ControlDesc;
  kindOf(id: string, args?: CommandArgs): string;
  act(id: string, args?: CommandArgs, value?: any, o?: ExecOpts): any;
  /** say what arguments are, by name: 'scene.prog.k' one command's, 'scene.k' a family's, 'k' any one's */
  about(table: Record<string, CommandArgAbout>): void;
  /** what a command takes, each argument whole */
  aboutArg(id: string, key: string): CommandArgAbout | null;
  /** ui/os/core/arg-words.js: a script's words for the arguments, and what is wrong with those it gave */
  wordOf(id: string, key: string): string;
  keyOfWord(id: string, word: string): string | undefined;
  argsIn(id: string, args: Record<string, any>): Record<string, any>;
  argsOut(id: string, args: Record<string, any>): Record<string, any>;
  given(id: string, args: Record<string, any>): { args: Record<string, any>, error?: string };
  sayArgs(id: string, args: Record<string, unknown>): string[];
  outOfReach(id: string, args: Record<string, unknown>): string;
  pastRange(id: string, args: Record<string, unknown>): string;
  argsOf(id: string, args?: CommandArgs, o?: { now?: boolean | undefined }): CommandArg[];
  /** a command whole; now: false leaves out its value and whether it can run */
  info(id: string, args?: CommandArgs, o?: { now?: boolean | undefined }): CommandInfo;
  /** every command whole, or those that match; screen: false leaves out those that need a page */
  /** @deprecated Use map for new surfaces. */
  graph: S88CApi['map'];
  map(o?: { goal?: CreativeGoal; match?: string; family?: string; page?: string; now?: boolean | undefined; screen?: boolean }): CommandInfo[];
  keyOf(e: KeyboardEvent | { key?: string; code?: string; metaKey?: boolean; ctrlKey?: boolean; altKey?: boolean; shiftKey?: boolean }): string;
  forKey(key: string, page?: string): CommandSpec | null;
  key(e: KeyboardEvent): boolean;
  collisions(): string[];
  TYPES: Record<string, (v: unknown) => boolean>;
  checkArgs(id: string, args?: CommandArgs): string[];
  argErrors: string[];
  need(name: string, test: (ctx: CommandCtx, args: CommandArgs) => unknown, says: string): NeedSpec;
  needList(): NeedSpec[];
  holds(name: string, ctx: CommandCtx, args?: CommandArgs): boolean;
  needsOf(id: string): string[];
  writeErrors: string[];
  lint(): string[];
}

/** what an argument is (C.about): of names what an index counts */
interface CommandArgAbout { tip?: Lazy<string>; min?: Lazy<number>; max?: Lazy<number>; step?: number; unit?: string; choices?: Lazy<any[]>; of?: string }
/** an argument, whole: a choice is { value, label } or a word; now is its value, for `value` */
interface CommandArg { name: string; word: string; type: string; optional?: boolean | undefined; tip?: string; min?: number; max?: number; step?: number; unit?: string; choices?: any[]; of?: string; now?: any; def?: any }
/** a command, whole (C.info, C.graph; docs/GRAPH.md) */
interface CommandInfo { id: string; family: string; page: string; kind: ControlDesc['kind']; label: string; tip: string; icon?: string | undefined; keys?: string[] | undefined; /** its place in the menu tree */ menu?: string | undefined; args: CommandArg[]; /** the arguments its value and `enabled` are told for, where it must be given some */ example?: CommandArgs | undefined; writes?: string[] | undefined; needs?: string[] | undefined; asks?: 'confirm' | 'prompt' | undefined; screen?: string | undefined; value?: any | undefined; text?: string | undefined; on?: boolean | undefined; enabled?: boolean | undefined; why?: string | undefined }
/** one control as data, for any surface (C.describe) */
interface ControlDesc {
  id: string; args: CommandArgs; kind: 'action' | 'toggle' | 'number' | 'choice' | 'text' | 'ask';
  label: string; short?: string | undefined; icon?: string | undefined; tip: string; keys: string[]; page: string;
  value?: any; text?: string; on?: boolean; min?: number; max?: number; step?: number; def?: any; opts?: string[];
  enabled: boolean; why?: string;
}
declare var S88C: S88CApi;
/** the settings in words (ui/os/doc/settings.js): what each is called, its group, its choices, how it is turned and how it reads */
interface S88SettingsApi {
  patchLabel(k: string, patch?: any): string; filterKey(n: string): string; shapeName(type: number): string;
  nice(s: any): string; word(k: any): string; WORDS: Record<string, string>; LISTS: Record<string, (o?: any) => any>; OPS: Record<string, string>; OPL: Record<string, () => any>;
  MODS: Record<string, Record<string, string>>; BY: Record<string, Record<string, string>>; kindOf(path: (string | number)[]): Record<string, string>;
  layer(op: any): { top: string[]; own: string[]; says: Record<string, any> };
  how(node: any, key: string, o?: { list?: any[]; owner?: any }): any; valueAt(how: any, place: number): number; placeAt(how: any, value: number): number;
  EQSAY: Record<string, (v: number) => string>; hz(v: number): string; ms(v: number): string; db(v: number): string;
}
declare var S88Settings: S88SettingsApi;
/** one thing to turn, choose, switch or press, as it stands (S88Menu.controls) */
interface MenuControl {
  path: string; name: string; /** its name in the language of the page */ label: string; short: string; about?: string | undefined; control: 'turned' | 'chosen' | 'switched' | 'typed' | 'pressed' | 'played' | 'steps' | 'pad' | 'drawn';
  value?: any; text: string; min?: number; max?: number; step?: number; def?: any; unit?: string; curve?: 'cube' | 'log' | 'time' | 'lin'; mid?: boolean; choices?: string[]; values?: any[]; count?: number;
  /** its place in the song, when it is a setting */ song?: (string | number)[]; songY?: (string | number)[]; x?: { min: number; max: number }; y?: { min: number; max: number };
  command?: string; args?: CommandArgs; /** what must be in front for it */ front?: any; /** the argument its value goes in */ sets?: string | string[]; /** what it must still be told */ wants?: string[]; enabled: boolean; why?: string | undefined;
}
interface MenuRow { path: string; name: string; label: string; short: string; kind: string; list?: string | undefined; /** of a list: the name of each there is now */ items?: string[]; command?: string; /** a command that must be told more than its place */ needs?: boolean }
interface S88MenuApi {
  /** what is on the knobs and pads at a place: a page of it */
  controls(path: string, o?: { knobs?: number; pads?: number; page?: number; /** pads for what is pressed, and nothing else */ press?: boolean; at?: Record<string, number> }): { path: string; name: string; label: string; at: Record<string, number>; page: number; pages: number; knobs: MenuControl[]; pads: MenuControl[]; rest: string[]; menu: string[] } | null;
  /** what is at a place, as rows: the places under it, then its own */
  list(path?: string, at?: Record<string, number>): MenuRow[] | null;
  /** one control by its path */
  at(path: string, at?: Record<string, number>): MenuControl | null;
  /** set it, by the command that does */
  set(control: MenuControl, value?: any, o?: ExecOpts): any;
  /** a path as the tree writes it, however it was typed */ find(path: string): string | null;
  /** where a command is */ of(id: string): string | undefined;
  /** where a setting is */ ofSetting(path: (string | number)[]): string | undefined;
  /** a package's own families: { lab: 'Studios > Labs' } */ home(table: Record<string, string>): void;
  /** commands that a split family names and the graph does not have: none, or the list in ui/os/core/menu.js is old */ readonly lost: string[];
  brief(s: string, n?: number): string;
  /** a name of the tree in the language of the page */ say(name: string): string;
  /** the message a name has (ui/locales/en/tree.ftl) */ slug(name: string): string;
  /** has the track an instrument with knobs of its own: a rack, a studio, a drum machine */ instrument(at?: Record<string, number>): boolean;
  whole(): { places: { path: string; name: string; short: string; kids: string[]; list?: string | undefined; leaves: unknown[] }[]; left: string[]; reasons: Record<string, string> };
}
declare var S88Menu: S88MenuApi;
/** a row of a menu as it is given (ui/os/app/menus.js), or a line, or nothing */
type S88MenuGiven = S88MenuSpec | '-' | false | null | undefined;
interface S88MenuSpec {
  /** the command it does */ run?: string | undefined; args?: CommandArgs | undefined; /** its name: a message, and what goes in it */ label?: string | undefined; words?: { [name: string]: string | number } | undefined; /** or its words */ name?: string | undefined;
  /** a smaller menu */ rows?: S88MenuGiven[] | (() => S88MenuGiven[] | Promise<S88MenuGiven[]>) | undefined; /** a thing of the page's own */ part?: string | undefined;
  on?: boolean | undefined; check?: boolean | undefined; off?: boolean | string | undefined; bad?: boolean | undefined; /** a list of values, which may be long */ choice?: boolean | undefined; k?: string | undefined; at?: ExecOpts['at'] | undefined;
  /** its value is typed, under this message */ ask?: string | undefined; value?: string | undefined; max?: number | undefined; /** side by side with the next: 1, and that one 2 */ pair?: number | undefined;
}
/** the same, in words and with what it can do now */
interface S88MenuRow {
  k: string; name: string; bad: boolean; choice: boolean; run?: string | undefined; args?: CommandArgs | undefined; part?: string | undefined; rows?: (() => (S88MenuRow | '-')[] | Promise<(S88MenuRow | '-')[]>) | undefined;
  on?: boolean | undefined; check?: boolean | undefined; off?: boolean | string | undefined; at?: ExecOpts['at'] | undefined; ask?: string | undefined; value?: string | undefined; max?: number | undefined; pair?: number | undefined;
}
/** what a menu is for: each takes what its heading in ui/os/app/menus.js names */
interface S88MenuAt {
  id?: string; picks?: { value: string | number | boolean; label: string }[]; now?: unknown; where?: CommandArgs; type?: string; sounds?: { name: string; p: number[]; on: boolean }[];
  t?: number | undefined; k?: number | undefined; i?: number | undefined; p?: number; from?: number; to?: number; name?: string; small?: boolean; lent?: { canUndo(): boolean } | null; keymap?: string | undefined; keysChanged?: boolean; view?: string;
  meter?: boolean; key?: boolean; metro?: boolean; start?: boolean; fresh?: boolean; turns?: boolean; editor?: boolean; beat?: number | undefined; rooms?: { id: string; name: string }[]; cut?: number | null; drawn?: boolean; list?: number[][];
  shown?: (id: string) => boolean; over?: { id: string; name: string; free: [string, string][] }[]; lanes?: boolean; snaps?: [number | string, string][]; snap?: number | string;
  place?: string; route?: S88MoverTo | null; typed?: boolean; back?: boolean; lay?: boolean; line?: { on: boolean } | null; loses?: string; would?: (ctx: CommandCtx, args: CommandArgs) => WordsAnswer; cc?: number; more?: S88MenuSpec[];
}
interface S88MenuTold { name: string; command?: string; args?: CommandArgs; on?: boolean; off?: string | boolean; rows?: S88MenuTold[] }
declare var S88Menus: {
  add(name: string, rows: (at: S88MenuAt) => S88MenuGiven[]): void; of(name: string, at?: S88MenuAt): (S88MenuRow | '-')[]; run(row: S88MenuRow, value?: unknown): unknown;
  names(): string[]; scales(world: boolean): { name: string; list: { name: string; text: string }[] }[];
};
interface S88MenuRowsOptions { label?: string; cls?: string; do?: { [k: string]: ((row: S88MenuRow, value?: unknown) => unknown) | undefined }; keys?: { [k: string]: string }; /** what the page draws of a menu itself: rows, one of them, or what a row does */ parts?: { [part: string]: () => PlainMenuRow[] | PlainMenuItem | Node | (() => unknown) }; closed?: () => void }
interface S88MenuRowsApi {
  open(el: HTMLElement, name: string, at: S88MenuAt, o?: S88MenuRowsOptions): unknown; items(name: string, at: S88MenuAt, o?: S88MenuRowsOptions): (PlainMenuItem | '-' | Node)[];
  buttons(name: string, at: () => S88MenuAt, o?: S88MenuRowsOptions): HTMLElement[];
  ask(el: Element, label: string, value: string, done: (value: string) => void, max?: number): void; under(): HTMLElement; gives(does: NonNullable<S88AppApi['opens']>): void;
}
declare var S88MenuRows: S88MenuRowsApi;
/** what the core asks of the surface that shows it (ui/os/host/host.js) */
interface S88HostApi {
  pictures(): any;
  picturePanel(slot?:number, focus?:number): void;
  lessonOrder?(): Record<string, string[]> | null;
  /** the page goes to a lesson of any kind, by its id on the shelf */ enterLesson?(uid: string): void;
  openStudio?(name:string,src?:string):void;
  mic(on: boolean): Promise<boolean>; click(high: boolean): void;
  soundDevices(): Promise<{ inputs: S88Device[]; outputs: S88Device[] } | null>; soundOutput(id: string): Promise<boolean>; soundBuffer(way: string, playing: boolean): boolean;
  midiInputs(changed: (list: S88Device[]) => void): Promise<S88Device[] | null>; midiHear(id: string | null, heard?: (status: number, key: number, velocity: number, ms: number) => void): void;
  micRead(): { buf: Float32Array; rate: number } | null;
  say(text: string): void; now(): number;
  confirm(q: { title: string; text: string; ok?: string }, yes: () => void): void;
  prompt(q: { title: string; text: string; value: string; max?: number; upper?: boolean | undefined }, answer: (v: string) => void): void;
  frame(): any; gesture(): string | null; hidden(): boolean;
  script(src: string): Promise<boolean>;
  /** the surface shows a page; headless, the page is kept in shown */
  go(page: string): void; shown?: string;
  pickFile(exts: string[]): Promise<{ name: string; bytes: Uint8Array } | null>; copy(text: string): Promise<boolean>; copied(): Promise<string | null>; download(name: string, bytes: Uint8Array | Blob, mime?: string): boolean;
  /** a small text kept here under a name, and keeping one (null throws it away) */
  kept(name: string): string | null; keep(name: string, text: string | null): boolean;
  exportFile?(name: string, base64: string, mime?: string): Promise<string> | string | void;
  use(impl: Partial<S88HostHandlers>): Partial<S88HostHandlers>; headless(): void; nextFrame(): void; said: string[];
  clamp(v: number, a: number, b: number): number;
}
declare var S88Host: S88HostApi;
/** instruments a track can hold: racks and studios (os/core/hosts.js) */
declare var S88Hosts: any;
declare var S88RackMatrix: any;
declare var S88RackCase: any;

/** a command bound for a control (C.bind): what a widget needs to show it, read it and set it */
interface CommandBinding {
  cmd: string; args: CommandArgs;
  /** what a route or a lane can move (right-click it), or null */
  dest: any;
  disabled: boolean | undefined;
  tip: string;
  label: string | ((ctx: CommandCtx, args: CommandArgs) => string) | undefined;
  get(): any;
  set(v: any): any;
  min: number | undefined; max: number | undefined; def: any; step: number | undefined;
  fmt: ((v: any) => string) | null | undefined;
  opts: unknown[] | undefined;
  art?: unknown;
}

/** the app (window.S88App): the core's shared logic, built up by ui/os/app/*.js and the pages (each group's members in
 *  ui/types/app-*.d.ts, merged here) */
interface S88AppApi {
  /** (ready.js) the model, an empty song, the presets, the song list and the genres are in */
  ready(): Promise<boolean>;
  /** (ready.js) once a frame, whoever shows it: automation, the panels' reactions, a room's lesson, the song's video */
  beat(now: number): void;
  /** automation (os/app/automation.js), where it is loaded */
  auto?: { tick(): void; [more: string]: any };
  /** the panels a script builds (os/app/sdk.js), where they are loaded */
  sdk?: { tickReactions(): void; [more: string]: any };
  /** (a page's, for shelves.js) the library: all there is, found, heard, used */
  shelves?: { ready(): Promise<any>; again?(): Promise<void>; get(id: string): any; search(words: string, shelf?: string): any[]; hear(e: any, own?: (() => Promise<any>) | null, gain?: number): any; sample(e: any): Promise<any>; point(e: any): any; auto: boolean; stop(): void; use(e: any, t: number, at?: { pad?: number; clip?: number; add?: boolean }): any; alike?(what: any): Promise<any>; heard?(t: number, always?: boolean): void; readonly on: string };
  /** (shelves.js) what is heard beside the song by song.hear, by the id it was given ('': nothing), and who is told when that changes.
   *  lend: it is the song's own engine that plays it, and END gives that back */
  beside: { on: string; song: any; still: boolean; watch(f: (on: string) => void): () => void; lend(id: string, end: () => void): void; /** it has ended by itself */ done(id: string): void; /** a sound that the host plays by itself */ sound(id: string, o: S88Sound | null | Promise<S88Sound | null>): Promise<boolean> };
  /** (voice.js) two bars of what the singer of a track sings in a section, or a short example */
  singerPhrase(t: number, k: number): any;
  /** (a page's, for shelves.js) what moves the page */
  nav?: any;
  /** what does each command page.* (ui/os/app/page.js) */ opens?: { [command: string]: (args: CommandArgs) => unknown };
  /** a deep copy, by JSON */
  clone<T>(o: T): T;
  /** the track in front */
  tr(): Track;
  /** the sound in front: the track's patch, or on a drum track the selected pad's */
  patch(): Patch;
  selectTrack(t: number): void;
  selectPad(pad:number,openStrip?:boolean):void;
  /** a track's insert chain (an old song's single insert read as one) */
  inserts(tr: Track): Insert[];
  padName(tr: Track | null | undefined, k: number): string;
  /** a pad's name without its number or PAD in front */
  drumFace(tr: Track | null | undefined, k:number): {icon:string|null;label:string;role:string;kit:string};
  padShort(tr: Track | null | undefined, k: number): string;
}
declare var S88App: S88AppApi;

interface JamSequence { session:number; seq:number }
interface JamMessage {
  t:string; from:string; room?:string; name?:string; color?:Colour; track?:number;
  session?:number; seq?:number; ops?:Op[]; song?:Song;
  n?:number; v?:number; on?:boolean; playing?:boolean;
}
declare var S88JamWire: {
  bytes:number; ops:number;
  admit(msg:JamMessage,seen:Map<string,JamSequence>):boolean;
};

interface GoalAction {
  id: string; command: string; args?: CommandArgs|undefined;
  requires?: string[]|undefined; gives: string[]; removes?: string[];
  copy?: Record<string,string|undefined>; widget?: string; group?: string;
}
interface RankedSuggestion {
  action:GoalAction; path:string[]; resolves:string[]; supports:string[]; loses:string[]; priority:number;
}
interface CreativeGoal { prefer?:string[]; priority?:Record<string,number>; actions: GoalAction[]; target: string[] }
interface GoalControl extends CommandInfo {
  requires:string[]; gives:string[]; removes:string[];
  action: string; group: string; widget: string; title: string;
  instruction: string; recap: string; messages?: Record<string,string|undefined>|undefined;
}
type GoalKit<T> = Record<string,{min:number;draw:(info:GoalControl,action:GoalAction)=>T}>;
interface GoalSpec {
  id:string; priority?:Record<string,number>; must?:string[]; prefer?:string[]; review?:string[]; dimensions?:Record<string,string>;
}
interface CompiledGoal extends CreativeGoal {
  sources:string[]; prefer:string[]; review:string[]; dimensions:Record<string,string>;
}
interface CreativePlan {
  given:string[];
  steps:{take:string;withhold?:boolean}[];
}
interface GoalEngine {
  draftPath(bindings:GoalAction[],plans:CreativePlan[]):{
    actions:GoalAction[];notes:{action:string;before?:string[];reason:string}[];
  };
  compose(parts:GoalSpec[],actions:GoalAction[]):CompiledGoal;
  assess(goal:CompiledGoal,observe:(fact:string)=>boolean|undefined,available?:(a:GoalAction)=>boolean): {
    status:string;ranked?:RankedSuggestion[];next?:GoalAction|undefined;path?:string[]|undefined;missing:string[];pending:string[];
    unknown:string[];preferences:string[];evidence:Record<string,boolean|undefined>;
  };
  explore(goal:CreativeGoal,known:string[],limit?:number): {
    status:string; next?:GoalAction|undefined; path?:string[]|undefined; truncated:boolean;
    states:{facts:Set<string>;path:string[]}[]; edges:{from:number;to:number;action:GoalAction}[];
    used:Set<string>;finishes:Set<number>;
  };
  recommend(goal:CreativeGoal,holds:(fact:string)=>boolean,available?:(a:GoalAction)=>boolean): {
    status:string;ranked:RankedSuggestion[];next?:GoalAction|undefined;path?:string[]|undefined;known:string[];unavailable:string[];truncated:boolean;
  };
  measure(goal:CreativeGoal,known?:string[],limit?:number): {
    states:number;edges:number;truncated:boolean;shortest?:number|undefined;deadEnds?:string[][];
    stuck?:string[][];unused?:string[];bridges?:string[];
  };
  describe(action:GoalAction,translate?:(key:string)=>string):GoalControl;
  render<T>(actions:GoalAction[],width:number,kit:GoalKit<T>,translate?:(key:string)=>string):T[][];
}
interface S88PlainApi {
  mapControl(item: import('../lib/command-graph/index.js').MapItem,
    send: (item: import('../lib/command-graph/index.js').MapItem, values?: import('../lib/command-graph/index.js').JsonObject, group?: string) => void): HTMLElement;
  goalKit(send:(a:GoalAction,value?:unknown,gesture?:string)=>void):GoalKit<HTMLElement>;
}
