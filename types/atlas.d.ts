// The atlas itself. Section 2 of docs/LIBRARY.md.
import type { AnyCommand, History, LogLine } from './command.js';
import type { Data, Item, Json, Source, Stop, Thing } from './data.js';
import type { Fault, Inspection } from './fault.js';
import type { Plugin, Setting } from './plugin.js';
import type { Place, Placed, Question, Shell, ShellNow, State } from './shell.js';
import type { Mode, Rule, Theme } from './theme.js';

export interface AtlasOptions {
  data: Source | Item | readonly Item[];
  /** Initially open IDs. The last is in front. */
  open?: readonly string[];
  /** Check command determinism and undo during development. */
  check?: boolean;
  /** plug-ins, after the defaults. The order is that of the list */
  use?: readonly Plugin[];
  /** what is there before them. [] for a bare map */
  defaults?: readonly Plugin[];
  /** a theme, or the name of one that was made. `paper` when nothing is said */
  theme?: Theme | string;
  /** `auto`, when nothing is said: as the system is set, dark or light, and with more contrast when it asks for that */
  mode?: 'auto' | Mode;
  /** after the theme's own */
  rules?: readonly Rule[];
  /** how early things open, and how much room is round words */
  density?: 'roomy' | 'normal' | 'dense';
  /** the size of all type, 1 to 4 */
  type?: number;
  /** a shell, or the name of one. `map` when nothing is said */
  shell?: Shell | string;
  /** other words for the library's own: by name, by the whole name of a command, or by the English sentence with {} for
   * what is put in it: 'There is no "{}" here. Give the id of a thing that is there'. {0} and {1} when their order is another */
  words?: Record<string, string>;
  /** true: the address of the page. Or your own */
  address?: boolean | Address;
  /** from a command to its key. null: none. These are the last word */
  keys?: Record<string, string | readonly string[] | null>;
  /** false turns off app, region and map shortcuts. Tree navigation stays on. */
  shortcuts?: boolean;
  /** the settings of plug-ins, as `acme/review:mine` */
  settings?: Record<string, Setting['default']>;
  /** the history of your own program, for undo and redo */
  history?: History;
  /** at least four lines. The most lines that the log keeps. 2,000 when nothing is said. Infinity keeps all of them */
  log?: number;
}
export interface Address {
  read(): string;
  /** step: it is a step that Back goes to */
  write(address: string, step: boolean): void;
  watch?(changed: () => void): Stop;
}
export type Ran = { ok: true; said?: string } | { ok: false; why: string };
export interface MenuItem { command: string; args?: Json; name?: string }

export interface Atlas {
  /** Everything that is done goes through here. group: runs of one drag have the same, and are one step to take back */
  run(command: string, args?: Json, o?: { group?: string }): Ran;
  /** true, or why not. It changes nothing */
  can(command: string, args?: Json): true | string;
  /** Select a loaded item or fetch it with get. now skips animation. afar: a map shows all of it, with the item in its frame. */
  go(id: string, o?: { open?: boolean; now?: boolean; afar?: boolean }): Promise<boolean>;
  /** changes any of the options. The place is kept, and what is open stays open */
  update(o: Partial<Omit<AtlasOptions, 'open' | 'check'>>): void;
  /** a question that must be answered. Escape gives the safe answer */
  ask(q: Question): Promise<string>;
  menu(at: Element, items: readonly MenuItem[]): void;
  /** a thing that is loaded */
  thing(id: string): Thing | null;
  /** what is on the map now */
  shown(): readonly Placed[];
  /** why a thing looks as it does */
  inspect(id: string): Inspection | null;
  readonly data: Data;
  readonly state: State;
  readonly place: Place;
  readonly chosen: string | null;
  readonly shell: ShellNow;
  /** Shortcut to command ID, region name or local map action. */
  readonly keys: ReadonlyMap<string, string>;
  readonly commands: ReadonlyMap<string, AnyCommand>;
  readonly history: History;
  /** What was run, and what was answered. Of going from thing to thing only the last is kept, and of all the last `log` lines */
  readonly log: readonly LogLine[];
  readonly faults: readonly Fault[];
  address(): string;
  goTo(address: string): Promise<boolean>;
  on<K extends keyof Events>(type: K, tell: (e: Events[K]) => void): Stop;
  /** the first picture is there */
  readonly ready: Promise<void>;
  toSVG(): string;
  /** what its kind draws on an item, as SVG of this size in px, for use outside the map. '' when its kind draws nothing */
  picture(id: string, w: number, h: number): string;
  toText(cols: number, rows: number): string;
  /** gives the element back as it was */
  destroy(): void;
}
export interface Events {
  place: Place;
  choose: { id: string | null };
  open: { id: string };
  close: { id: string };
  setting: { name: string; value: Json };
  /** a theme, a mode or the size of type has changed: ask `paint` again */
  theme: { mode: Mode; type: number };
  shell: ShellNow;
  said: { text: string };
  fault: Fault;
}
