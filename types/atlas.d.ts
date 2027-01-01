// Core Atlas instance interface and options. See docs/LIBRARY.md.
import type { AnyCommand, History, LogLine } from './command.js';
import type { Data, Item, Json, Source, Stop, Thing } from './data.js';
import type { Fault, Inspection } from './fault.js';
import type { Plugin, Setting } from './plugin.js';
import type { Place, Placed, Question, Shell, ShellNow, State } from './shell.js';
import type { Mode, Rule, Theme } from './theme.js';

export interface AtlasOptions {
  data: Source | Item | readonly Item[];
  /** Initially open item IDs. The last ID is focused in front. */
  open?: readonly string[];
  /** Check command determinism and undo integrity during development. */
  check?: boolean;
  /** Additional plugins applied in order after `defaults`. */
  use?: readonly Plugin[];
  /** Built-in plugins loaded before `use`. Pass `[]` for a bare map. */
  defaults?: readonly Plugin[];
  /** Theme object or registered theme name. Defaults to `'paper'`. */
  theme?: Theme | string;
  /** Color mode. Defaults to `'auto'`, following system light/dark and contrast preferences. */
  mode?: 'auto' | Mode;
  /** Style rules appended after the theme's own rules. */
  rules?: readonly Rule[];
  /** Visual spacing and reveal threshold density. */
  density?: 'roomy' | 'normal' | 'dense';
  /** Personal UI text scale factor from 1 to 4. */
  type?: number;
  /** Shell object or registered shell name. Defaults to `'map'`. */
  shell?: Shell | string;
  /** Translation overrides keyed by token, full command ID, or English template with `{}` / `{0}` placeholders. */
  words?: Record<string, string>;
  /** `true` syncs navigation state with the page URL hash, or pass a custom `Address` adapter. */
  address?: boolean | Address;
  /** Override keyboard shortcuts per command ID. Pass `null` to unbind. */
  keys?: Record<string, string | readonly string[] | null>;
  /** Pass `false` to disable app, region, and map shortcuts (tree navigation stays active). */
  shortcuts?: boolean;
  /** Initial plugin settings keyed by full name (e.g. `'acme/review:mine'`). */
  settings?: Record<string, Setting['default']>;
  /** External undo/redo history adapter supplied by the host application. */
  history?: History;
  /** Maximum command log entries retained (minimum 4; defaults to 2,000; `Infinity` keeps all). */
  log?: number;
}
export interface Address {
  read(): string;
  /** Write a new address. `step: true` creates a browser Back history entry. */
  write(address: string, step: boolean): void;
  watch?(changed: () => void): Stop;
}
export type Ran = { ok: true; said?: string } | { ok: false; why: string };
export interface MenuItem { command: string; args?: Json; name?: string }

export interface Atlas {
  /** Execute a command by ID. Pass the same `group` across a drag gesture to coalesce undo into one step. */
  run(command: string, args?: Json, o?: { group?: string }): Ran;
  /** Check whether a command can run right now without side effects. Returns `true` or a refusal reason. */
  can(command: string, args?: Json): true | string;
  /** Navigate to an item (fetching via `get` if unloaded). `now` skips animation; `afar` frames the full map around it. */
  go(id: string, o?: { open?: boolean; now?: boolean; afar?: boolean }): Promise<boolean>;
  /** Update options in place while preserving the current camera position and open Views. */
  update(o: Partial<Omit<AtlasOptions, 'open' | 'check'>>): void;
  /** Prompt the user with a modal choice. Pressing Escape returns `q.safe`. */
  ask(q: Question): Promise<string>;
  menu(at: Element, items: readonly MenuItem[]): void;
  /** Return a currently loaded item by ID, or `null`. */
  thing(id: string): Thing | null;
  /** Return items currently visible on the map with screen bounds. */
  shown(): readonly Placed[];
  /** Return diagnostic information explaining the computed appearance of an item. */
  inspect(id: string): Inspection | null;
  readonly data: Data;
  readonly state: State;
  readonly place: Place;
  readonly chosen: string | null;
  readonly shell: ShellNow;
  /** Effective shortcut-to-action map covering commands, regions, and local map bindings. */
  readonly keys: ReadonlyMap<string, string>;
  readonly commands: ReadonlyMap<string, AnyCommand>;
  readonly history: History;
  /** Recent command log entries (consecutive navigation moves coalesce to the latest). */
  readonly log: readonly LogLine[];
  readonly faults: readonly Fault[];
  address(): string;
  goTo(address: string): Promise<boolean>;
  on<K extends keyof Events>(type: K, tell: (e: Events[K]) => void): Stop;
  /** Resolves once the initial frame has rendered. */
  readonly ready: Promise<void>;
  toSVG(): string;
  /** Render a kind's preview for an item as standalone SVG, or `''` if the kind draws nothing. */
  picture(id: string, w: number, h: number): string;
  toText(cols: number, rows: number): string;
  /** Unmount the Atlas and restore its container element. */
  destroy(): void;
}
export interface Events {
  place: Place;
  choose: { id: string | null };
  open: { id: string };
  close: { id: string };
  setting: { name: string; value: Json };
  /** Fired when the active theme, color mode, or personal text scale changes. Re-query `paint()`. */
  theme: { mode: Mode; type: number };
  shell: ShellNow;
  said: { text: string };
  fault: Fault;
}
