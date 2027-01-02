// The page that tools/compose/screen.cjs makes with no browser: as much of an element, an event and the page's own objects as it uses.
interface ScreenEvent {
  type: string; button: number; detail: number; timeStamp: number; cancelable: boolean;
  defaultPrevented: boolean; stopped: boolean; stoppedNow: boolean;
  pointerId?: number; clientX?: number; clientY?: number;
  preventDefault(): void; stopPropagation(): void; stopImmediatePropagation(): void;
}
type ScreenKid = ScreenEl | string;
interface ScreenEl {
  readonly tagName: string;
  attrs: Record<string, string>;
  dataset: Record<string, string | undefined>;
  childNodes: ScreenKid[];
  readonly children: ScreenEl[];
  parentElement: ScreenEl | null;
  readonly classList: { remove(...names: string[]): void; contains(name: string): boolean };
  style: { said?: unknown };
  className: string; html?: string; textContent?: string | null; placeholder?: string; src?: string;
  hidden?: boolean; disabled?: boolean; open?: boolean;
  onload?: (() => void) | null;
  setAttribute(k: string, v: unknown): void;
  getAttribute(k: string): string | null;
  hasAttribute(k: string): boolean;
  removeAttribute(k: string): void;
  toggleAttribute(k: string, on?: boolean): void;
  matches(s: string): boolean;
  closest(s: string): ScreenEl | null;
  querySelector(s: string): ScreenEl | null;
  querySelectorAll(s: string): ScreenEl[];
  append(...kids: ScreenKid[]): void;
  appendChild(k: ScreenKid): ScreenKid;
  insertBefore(k: ScreenKid, at?: ScreenKid): ScreenKid;
  before(...kids: ScreenKid[]): void;
  after(...kids: ScreenKid[]): void;
  replaceWith(...kids: ScreenKid[]): void;
  remove(): void;
  cloneNode(): ScreenEl;
  click(): void;
  showModal(): void;
  close(): void;
  hear(e: ScreenEvent): void;
  dispatchEvent(e: ScreenEvent): boolean;
  scrollIntoView(): void; scrollTo(): void; insertAdjacentHTML(): void;
  animate(): object; checkVisibility(): boolean; getContext(): object; hasPointerCapture(): boolean;
}
interface ScreenDoc {
  body: ScreenEl; documentElement: ScreenEl;
  createElement(tag: string): ScreenEl;
  querySelector(s: string): ScreenEl | null;
  getElementById?(id: string): ScreenEl | null;
  fonts?: { ready: Promise<void> };
  createDocumentFragment?(): ScreenEl;
  createTextNode?(t: unknown): string;
  elementFromPoint?(): null;
  hidden?: boolean;
}
/** one test of a selector, and what stands between it and the one before */
interface ScreenPart { by: string; tests: ((e: ScreenEl) => boolean)[] }
/** what can be pressed now */
interface ScreenPress { el: ScreenEl; k: string; words: string }
interface ScreenRoom { paint?(): void; close?(): void }
type ScreenOps = object[];

interface HouseSeat { t: number; k: number; pad: number }
/** what the page lends its library and its rooms */
interface HousePage {
  U: HouseSeat; entered: string;
  nice(s: unknown): string;
  say(t: unknown): void;
  playing(): boolean; play(): void; heardNow(): void; hearSoon(): void; paint(): void;
  edit(ops: ScreenOps, label?: string): unknown;
  track(): DeskTrack | undefined;
  padsOf(tr: DeskTrack): string[];
  secName(k?: number): string;
  patAt(k: number, t: number): number;
  blankSong(): DeskSong;
  openSong(song: DeskSong, name?: string): boolean;
  enter(id: string): unknown;
}
/** the same, with what the rooms ask for besides */
interface ScreenPage extends HousePage {
  leave(): void; painted?(): void; find(id: string): void;
}
interface HouseChapter { n: string; head: string; title: string }
interface HouseLibrary { ready(): Promise<unknown>; search(words: string): unknown }
/** one row of the library, and a shelf of it with its families */
interface ScreenEntry { id: string; name: string; says?: string; family: string; open?: unknown; use?: unknown }
interface ScreenShelf { id: string; name?: string; families?: { name: string; items: ScreenEntry[] }[] }
/** the library as the rehearsals use it: looked through by words, and a row of it used on a track */
interface ScreenLibrary extends HouseLibrary {
  few: number; shelves: ScreenShelf[];
  found(words: string): { id?: string; name?: string; items: ScreenEntry[] }[];
  use(e: ScreenEntry, target: unknown): unknown;
  get(id: string): unknown;
}
/** the song, with what the rehearsals read of it besides what the desks do */
interface ScreenNote extends DeskNote { a?: number; g?: number }
interface ScreenPattern extends DeskPattern { notes: ScreenNote[] }
interface ScreenTrack extends DeskTrack { mute?: number | boolean; patterns: ScreenPattern[] }
interface ScreenSong extends DeskSong {
  tracks: ScreenTrack[];
  sections: { scene: string; bars: number; repeat?: number; transition?: object }[];
  progs: { chords: { deg?: string | number; root?: string | number }[] }[];
}
/** what the page's help offers next */
interface ScreenOffer { command: string; args: object; ask?: string[]; why: string }
/** the graph, with its help and the names of its commands */
interface ScreenCommands extends Omit<DeskSession['C'], 'help'> {
  act(id: string, args?: object, value?: unknown): unknown;
  labelOf(id: string, args?: object): string;
  help: { next(o?: { most?: number }): ScreenOffer[] };
}
/** a followed lesson: its steps, and what each is checked by */
interface ScreenCheck { bpm: number; sound: string; track: number; listen: number | unknown[]; part: number; transition: string; meter: string }
interface ScreenLesson { steps: { goal: string; check: ScreenCheck | ScreenCheck[] }[] }
interface HousePlayer { on: boolean; status: null; play(): Promise<boolean>; change(): void; stop(): void; end(): void }
/** the parts of the page's own scripts that are used here, where they leave them */
interface HouseHost {
  document?: object;
  __S88_APP__?: unknown;
  S88App: HouseApp;
  S88Edits: { sceneOf(s: DeskSong, k: number): { name?: string; pats: number[] } | undefined };
  S88DawBlank(): DeskSong;
  S88Browse(g: HousePage): HouseLibrary;
  S88DocSearch: { make(index: object, search: object): { find(q: string, o: { limit: number }): { list: HouseChapter[] } } };
  S88Audition: { player(): HousePlayer; page: object };
  S88Host: { use(o: { prompt(q: { title: string; text?: string }, then: (answer: string) => void): void }): void };
  S88LibraryPreview: { target(e: ScreenEntry, tracks: DeskTrack[], t: number): unknown };
  S88Ops: { set(path: (string | number)[], value: unknown): object };
  S88Rooms: { opened(id: string): void; mount(id: string, box: ScreenEl, g: object): Promise<ScreenRoom | undefined> };
  S88Start: { prepare(g: object): { ready(): void } };
  S88TutorialCard?: { close?(): void; now?: { at: number; done: Record<number, boolean> } | null; read(text: string): Promise<ScreenLesson> };
  S88Surface?: object; S88Keymaps?: object; S88Daw?: object; S88Plain?: { closeMenu(): void };
}
interface HouseApp {
  nav?: object;
  U: { track: number };
  editBy(ops: ScreenOps, label?: string): unknown;
  setSong(song: DeskSong, name: string, o: { label: string }): unknown;
}
