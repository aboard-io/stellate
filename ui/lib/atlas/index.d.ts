// The contract of the atlas: a zoomable space of things. docs/ZUI.md says why. (MIT)
// Pure parts (space, camera, lock) run in node. Only gl.js and atlas.js touch the page.

// the parts, as index.js gives them out
export * as camera from '../surface/camera.js';
export * as math from './math.js';
export * as reading from './reading.js';
export * as sheet from './sheet.js';
export * as lock from './lock.js';
export * as space from './space.js';
export * as spatial from './spatial.js';
export * as scene from './scene.js';
export * as commands from './commands.js';
export * as model from './model.js';
export * as gl from './gl.js';
export * as atlas from './atlas.js';
export * as columns from './columns.js';
export * as columnsView from './columns-view.js';
export * as access from './access.js';
export * as docView from './doc-view.js';
export * as strip from './strip.js';
export * as dataView from './data-view.js';
export * as sheetView from './sheet-view.js';
export * as links from './links.js';
export * as ties from './ties.js';
export * as find from './find.js';
export * as abreast from './abreast.js';
export * as scope from './scope.js';
export * as sourceHttp from './source-http.js';
export * as textView from './text-view.js';
export * as marks from './marks.js';
export * as rich from './rich.js';
export * as peers from './peers.js';
export * as peerLink from './peer-link.js';
export * as talk from './talk.js';
export * as talkView from './talk-view.js';
export * as peopleView from './people-view.js';
export * as term from './term.js';
export * as density from './density.js';
export * as time from './time.js';
export * as when from './when.js';
export * as library from './src/index.js';
export * as core from './src/core.js';

import type { Json } from '../../../types/data.js';
import type { Head } from '../../../types/plugin.js';
import type { Sheet } from './sheet.js';

/** A rectangle in its chunk's unit space: 0..1 across the chunk's own width AND 0..1 down its own height. */
export type UnitRect = [x: number, y: number, w: number, h: number];

/**
 * One request's worth of a space: a node and what is under it, cut where the rest becomes chunks of their own.
 * At most 600 nodes and 64 KB of JSON before compression. Columns, not objects: node i is the i-th entry of each.
 * Node 0 is the chunk's own root, with the rect [0, 0, 1, 1]. A parent always comes before its children.
 */
export interface Chunk {
  v: 1;
  /** the id of node 0. A chunk is asked for by this id */
  id: string;
  /** changes when anything in the chunk does (a hash of it): the cache's key with the id */
  rev: string;
  /** width / height of node 0 in the world, so that a client can keep things square */
  aspect: number;
  ids: string[];
  /** the index of the parent in this chunk; -1 for node 0 */
  up: number[];
  /** 4 numbers a node, relative to the CHUNK (not to the parent) */
  rects: number[];
  names: string[];
  /** index into `kinds` */
  kind: number[];
  kinds: string[];
  /** index into `colors`: #rrggbb */
  color: number[];
  colors: string[];
  /** 1: its children are a chunk of their own, asked for by its id. 2: it has content (Content). 3: both */
  more: number[];
  /** how much is under it, in the space's own unit (lines, bars, files): for "1,204 lines" */
  size: number[];
  /** a short second line, or '' */
  notes: string[];
  /** named numbers 0..1 a node, for colouring by: age, churn, live. Each as long as ids */
  layers?: Record<string, number[]>;
  /** when each was, from and to, for a space of things in time: 2 numbers a node, in years, 0 being 1 BC, and null for what has no time */
  when?: Array<number | null>;
  /** how many things are in each, where that is not its size. It is said beside its name */
  much?: number[];
  /** index into `likes`: what sort of thing each is */
  like?: number[];
  likes?: string[];
  /** where its boxes are means something: none is moved or gathered. heads: the names of its rows and columns, held at the edge */
  keeps?: boolean;
  heads?: readonly Head[];
  /** node 0 is higher than the window, and one goes down it as down a page */
  tall?: boolean;
}

/** What a space says of itself, in `about` of /atlas/manifest.json. A page shows the credit wherever it shows the space */
export interface About {
  title: string;
  /** what sizes count: 'words', 'events' */
  unit: string;
  /** where it is from and under which licence, or '' */
  credit: string;
  /** the layers that it can be coloured by */
  layers: string[];
  /** it can be turned to show its kinds first */
  turns: boolean;
}

/** What is inside one thing when it is near enough to read. */
export interface Content {
  id: string;
  rev: string;
  type: 'text' | 'image' | 'html' | 'audio';
  /** text: its lines, from `from` (0 is the first). At most 2000 lines a request; `total` is all of them */
  lines?: string[];
  from?: number;
  total?: number;
  /** text: spans to colour, [line, start, end, class]; class indexes `classes` */
  spans?: Array<[number, number, number, number]>;
  classes?: string[];
  /** text laid out to be read: the line of the file each of these is from. Asked for with `~written` after the id, a text comes as it is in the file */
  nums?: number[];
  /** single values, like things or a list, to be set in the room there is: reading.js */
  form?: { record: Array<[string, string, string]> } | { table: { names: string[]; right: boolean[]; rows: string[][] } } | { list: string[]; right?: boolean };
  /** what the file says, when there is a kind that can tell: sheet.js, docs/ZUI-KINDS.md */
  sheet?: Sheet;
  /** a file of code that is only data: that data */
  data?: Json;
  /** image, html, audio: where its picture is; `file`: the thing itself, to play or keep; `note`: how long it is, how many notes */
  file?: string;
  note?: string;
  /** text of a part of a file: the file's id and the lines of it that this is, so that the whole can be opened there */
  of?: string;
  at?: number;
  to?: number;
  url?: string;
  width?: number;
  height?: number;
}

export interface Hit { id: string; name: string; kind: string; path: string[]; score: number }

/** Where a space comes from: a server (tools/atlas/), files on a static site, or the page itself (a song). */
export interface Source {
  root: string;
  chunk(id: string, signal?: AbortSignal): Promise<Chunk>;
  content(id: string, from?: number, signal?: AbortSignal): Promise<Content>;
  search(q: string, limit?: number, signal?: AbortSignal): Promise<Hit[]>;
  /** where the picture of a thing is (a waveform, notes, letters, a picture), or '' when it has none. A chunk's `more` has 8 for what has one */
  picture?(id: string, rev?: string): string;
  /** Optional local summaries, without loading another chunk. */
  inside?(id: string): string[] | undefined;
  more?(count: number): string;
  /** Draw a preview in place of the children at this scale. */
  face?(id: string, box: Rect, win: { w: number; h: number }, chosen?: string | null):
    ((body: Rect & {
      unit: number; ink: string; a: number;
      measure(text: string, weight: number): number;
      wrap(text: string, width: number, height: number): string[];
    }) => Op[]) | undefined;
  /** the chunk ids from the root to the one that holds this node, to fly to a thing that is not loaded */
  path(id: string, signal?: AbortSignal): Promise<string[]>;
  /** told when chunks change: their ids. Returns the way to stop */
  watch?(changed: (ids: string[]) => void, live?: (event: LiveEvent) => void): () => void;
}
/** Something happening now: lit on the map and fading. heat 0..1 */
export interface LiveEvent { id: string; heat: number; what: string }

// ------------------------------------------------------------------ the camera
/** The world point at the window's top left, and CSS pixels per world unit. The world is 1 wide; doubles throughout. */
export interface View { x: number; y: number; z: number }

// ------------------------------------------------------------------ the lock (docs/ZUI.md, "Lock and unlock")
export type LockState = 'free' | 'approach' | 'locking' | 'locked' | 'pulling' | 'leaving';
/** All that the lock is. next: what it goes on to once it has left. spent: this gesture has done what it does */
export interface Lock { state: LockState; id: string | null; by: string; pull: number; spent: boolean; next: string | null }
export interface LockTraits {
  /** A panel grows over the map without enlarging the map behind it. */
  panel?: boolean;
  /** the size it is made for, in CSS px. Locked, it is given the window, and never less than min */
  width: number; height: number; minWidth?: number;
  /** what a one-finger drag or a plain wheel does inside it */
  scroll: 'none' | 'x' | 'y' | 'both';
  /** has it a scale of its own (time across, notes down)? A pinch inside then changes THAT, never the camera */
  zoom: 'none' | 'x' | 'both';
}
export type LockEvent =
  | { type: 'press'; id: string } | { type: 'key'; key: 'Enter'; id?: string } | { type: 'key'; key: 'Escape' }
  | { type: 'close' } | { type: 'arrived' } | { type: 'swap'; id: string }
  /** the thing is gone from the space */
  | { type: 'lost' }
  /** factor: this gesture's scale so far, 1 at its start. cover: how much of the window the facing thing takes, 0..1 (math.js, faced). edge: its own zoom was all the way out when the gesture began, and that is not asked again until the next */
  | { type: 'zoom'; factor: number; facing: string | null; cover: number; ended: boolean; edge?: boolean };

// ------------------------------------------------------------------ what the core gives a renderer (docs/ZUI-MATH.md, 12)
/** One mark. color: '#rrggbb', '#rgb', 'rgb(…)', or the name of a paint in the look, such as 'ink' */
export type Op =
  /** r: its corner. line: only its edge, so thick, all of it inside the box */
  | { op: 'rect'; x: number; y: number; w: number; h: number; r: number; color: string; a: number; id?: string; line?: number }
  /** y: the line that its letters stand on. weight 0 is the font of code */
  | { op: 'text'; x: number; y: number; size: number; weight: number; color: string; a: number; text: string; most: number;
    id?: string; role: 'face' | 'heading' | 'line' | 'note' | 'sign' }
  /** say: what it is, where no picture can be shown */
  | { op: 'image'; x: number; y: number; w: number; h: number; a: number; src: string; until?: string; id?: string; say?: string }
  /** through x, y, x, y… Its ends and its corners are round */
  | { op: 'line'; points: readonly number[]; width: number; color: string; a: number; id?: string }
  /** a path in a square of 24, drawn as a line. x and y are its top left. say: a letter or a word for it in a terminal */
  | { op: 'sign'; path: string; x: number; y: number; size: number; color: string; a: number; say?: string; id?: string }
  /** what a pen drew, kept and moved: its marks are in px at type 1 from x, y, and what is outside w and h is cut off.
   * unit: how large such a px is now */
  | { op: 'drawing'; marks: readonly Op[]; x: number; y: number; w: number; h: number; unit: number; a: number; id?: string }
  | { op: 'clip'; x: number; y: number; w: number; h: number } | { op: 'unclip' };
/** Anything that can draw: WebGL, a canvas, Metal, a terminal, pads. */
export interface Renderer {
  /** the width of a string at size 1 */
  measure(text: string, weight: number): number;
  draw(list: Op[], width: number, height: number): void;
}
export interface Rect { x: number; y: number; w: number; h: number }
export interface Insets { top?: number; right?: number; bottom?: number; left?: number }

// ------------------------------------------------------------------ what is happening (docs/ZUI.md, 9)
export type Verb = 'read' | 'edit' | 'test' | 'run' | 'wait' | 'done' | 'failed';
/** Someone doing something to a thing, now. `at` and `until` are ms since 1970; from and to are lines, 0 the first */
// A program uses who for its short name. Its run is a live snapshot with at = start.
// Its done is one news item with at = observed stop and what = elapsed time.
export interface Doing {
  who: string; kind: 'agent' | 'person' | 'program'; id: string;
  verb: Verb; what: string; at: number; until?: number;
  from?: number; to?: number; branch?: string
}
export interface Person { id: string; name: string; kind: 'agent' | 'person'; color?: string }
/** Where a person's eye is: a view of the space, the thing they have locked, and their pointer as a place in a thing, 0..1 across it */
export interface Presence { who: string; at: number; view?: { id: string; cover: number }; locked?: string; point?: { id: string; x: number; y: number } }
/** A note: Tiny Little Office v2's Comment row, with the thing it hangs on */
export interface Note { id: string; on: string; thread_id?: string; parent_id?: string; quote?: string; block?: number; offset?: number; by: string; text: string; change_ids?: string[]; resolved_at?: string; created_at: string; deleted_at?: string; /** what it hung on is gone and this holds it now */ moved_from?: string }

// ------------------------------------------------------------------ connections (10)
/** a uses b, `n` times. By column, like a chunk; kind indexes kinds ('import', 'call', 'command', 'include', 'test', 'signal') */
export interface Links { v: 1; rev: string; ids: string[]; from: number[]; to: number[]; n: number[]; kind: number[]; kinds: string[] }
/** What a chosen thing is joined to, rolled up to what is drawn now */
export interface Joined { id: string; dir: 'in' | 'out'; n: number; kinds: string[]; /** true: it is closed and holds `under` ends */ under: number }

// ------------------------------------------------------------------ seeing less (11)
export interface Scope {
  name?: string; within?: string[]; kinds?: string[]; words?: string;
  layer?: { name: string; min: number };
  doing?: boolean; running?: boolean; notes?: boolean; since?: number
}
export type Calm = 'lit' | 'sparse' | 'only';
/** What a scope finds: matching ids with how many matches are under each container, so that a closed folder can say "7" */
export interface Found { total: number; ids: string[]; under: Record<string, number> }

// ------------------------------------------------------------------ what a Source may also have
export interface MoreSource {
  links?(id: string, signal?: AbortSignal): Promise<Links>;
  scope?(s: Scope, signal?: AbortSignal): Promise<Found>;
  people?(): Promise<Person[]>;
  notes?(id?: string): Promise<Note[]>;
  news?(since?: number): Promise<Doing[]>;
  /** What a model wrote back to the notes, as JSON Lines. All of it is kept or none; a refusal names the line */
  answer?(answers: string, signal?: AbortSignal): Promise<{ ok: true; count: number }>;
}

// ------------------------------------------------------------------ voices and screens (docs/ZUI-LIVE.md): talk.js
export type Mic = 'off' | 'asking' | 'on' | 'muted';
/** One other person on a direct line */
export interface Voice { peer: string; who: string; mine: boolean; mic: Mic; speaking: boolean; screen: MediaStream | null }
export interface TalkState {
  /** why there are no voices now, or '' when there may be */
  why: '' | 'insecure' | 'browser' | 'connecting' | 'elsewhere' | 'full' | 'unable';
  mic: Mic; speaking: boolean; screen: '' | 'asking' | 'screen' | 'tab'; mine: MediaStream | null;
  apart: boolean; blocked: boolean; canShare: boolean; canShareTab: boolean;
  others: Voice[]; reached: number; far: string[]; problem: string;
}

// ------------------------------------------------------------------ commands (8)
/** What a Source may say of its things beyond their colors: the same word is the same kind of thing anywhere (docs/ZUI.md, 15) */
export interface Likes { like?: number[]; likes?: string[] }
/** A Source that can lay its first level in other ways over the same parts: tall for a phone, or turned about */
export interface Turning { turned?(how: { turn: string; tall: boolean }): Source }
export type { Command } from '../../../types/command.js';
