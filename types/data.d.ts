// Things, and where they come from. Decisions 8, 11 and 16 of docs/LIBRARY.md.
import type { Fault } from './fault.js';
import type { Sheet } from './sheet.js';

/** Ends what began it. It may be called more than once */
export type Stop = () => void;
export interface Size { w: number; h: number }
/** What can be written down as JSON. What is kept, sent or written in the log is only this */
export type Json = null | boolean | number | string | readonly Json[] | { readonly [key: string]: Json | undefined };

/** One thing, as a source gives it */
export interface Item {
  /** the same thing has the same id, always. Without one, it is made from the names on the way to it */
  id?: string;
  name: string;
  kind?: string;
  /** how much of the map it asks for, beside the others in the same place. 1 when nothing is said */
  size?: number;
  /** a short second line */
  note?: string;
  /** its place among the others. Without it, the order is that of the list */
  order?: number;
  /** from and to, in years */
  when?: readonly [number, number];
  /** what your own rows hold. `match` and `where` look in it by name; your own plug-ins do what they like. One name is
   * the library's: with `door: true` a thing leads to another place, and is no tab beside its neighbours. Who made the rows knows what they
   * hold, and says it: `Thing & { data: { load: number } }` */
  data?: unknown;
  /** how many children it has, when they are to be asked for */
  count?: number;
  /** true: it has children, to be asked for */
  children?: readonly Item[] | true;
}

/** One thing, as the library gives it back. It is frozen */
export interface Thing extends Readonly<Omit<Item, 'children'>> {
  readonly id: string;
  readonly kind: string;
  readonly size: number;
  /** what it is in. null: it is everything */
  readonly up: string | null;
  /** Child count. 1 also means children are present but the count is unknown. */
  readonly count: number;
}

/** Some of the children of one thing. */
export interface Page {
  items: readonly Item[];
  /** how many there are in all, when that is known */
  total?: number;
  /** which children there are, and in what order, as a number that only goes up. The first page pins it. A page
   * with a lower one is dropped; a higher one moves all the pages on */
  rev: number;
  /** what the source wants to be given for the next page, when it cannot go by number */
  cursor?: string;
}
export interface PageAsked {
  from: number;
  limit: number;
  cursor?: string;
  /** it goes off when nobody wants the answer any more */
  signal: AbortSignal;
}
export interface Asked { signal: AbortSignal }

/** What changed at the source. A watch says nothing else */
export type SourceChange =
  /** facts of things. Nothing beside them is asked again */
  | { type: 'patch'; items: readonly (Partial<Item> & { id: string })[] }
  /** other children in it, or another order */
  | { type: 'children'; id: string; rev: number }
  | { type: 'remove'; ids: readonly string[] }
  /** ask for everything again */
  | { type: 'reset' };

/** Where things come from: rows, a server, files. Only `root` and `children` are needed */
export interface Source {
  readonly root: string;
  children(id: string, q: PageAsked): Promise<Page>;
  /** things that are not loaded, by id. One that is gone is left out */
  get?(ids: readonly string[], q: Asked): Promise<readonly Item[]>;
  /** the way to a thing that is not loaded. null: there is no such thing */
  locate?(id: string, q: Asked): Promise<Located | null>;
  /** what is in a thing: its words, or where its picture is */
  content?(id: string, q: { from: number; signal: AbortSignal }): Promise<Content>;
  search?(words: string, q: { limit: number; signal: AbortSignal }): Promise<readonly Hit[]>;
  links?(id: string, q: Asked): Promise<readonly Link[]>;
  watch?(changed: (change: SourceChange) => void): Stop;
}
export interface Located {
  /** the ids from the root down to what holds it */
  path: readonly string[];
  /** its number among the children there. It says which range to load */
  at?: number;
}
export interface Hit { id: string; name: string; kind?: string; path?: readonly string[] }
/** `from` uses `to`, `count` times */
export interface Link { from: string; to: string; kind: string; count?: number }

export type Content =
  | { type: 'text'; lines: readonly string[]; from: number; total: number; code?: string }
  | { type: 'image'; url: string; width: number; height: number; say: string }
  | { type: 'audio'; url: string; say: string }
  | { type: 'data'; value: Json }
  | { type: 'sheet'; sheet: Sheet };

/** A source of your own rows. The map follows what you change */
export interface EditableSource<T = unknown> extends Source {
  /** all of the rows anew. What stays keeps its place where it can */
  set(rows: T): void;
  patch(id: string, facts: Partial<Item> | { [key: string]: unknown }): void;
  remove(...ids: string[]): void;
}
/** How a row is read. A name of one of its fields, or a function */
export interface RowMap<T> {
  id?: keyof T | ((row: T) => string);
  name?: keyof T | ((row: T) => string);
  kind?: keyof T | ((row: T) => string);
  size?: keyof T | ((row: T) => number);
  note?: keyof T | ((row: T) => string);
  /** its place among the others */
  order?: keyof T | ((row: T) => number);
  /** from and to, in years */
  when?: keyof T | ((row: T) => readonly [number, number] | undefined);
  /** 'name': by name, as a person counts: 2 is before 10. Or a comparison of two rows. Without it, the order is that of
   * the list */
  sort?: 'name' | ((a: T, b: T) => number);
  /** the names of what it is in, from the outside in */
  group?: (row: T) => readonly string[];
  /** what becomes `thing.data`. The row itself when nothing is said */
  data?: (row: T) => unknown;
}
export interface TreeMap<T> extends Omit<RowMap<T>, 'group'> { children?: (node: T) => readonly T[] | undefined }

/** What was asked for, as it is now. While it loads, and when it failed, `value` is what was there before */
export type Reading<T> =
  | { state: 'ready'; value: T }
  | { state: 'loading'; value: T | null }
  | { state: 'failed'; value: T | null; fault: Fault; retry(): void };
export interface Range {
  from: number;
  total: number | null;
  things: readonly Thing[];
}
/** The way in which bodies and plug-ins read a source. Each tells at once what there is and again at each change,
 * until it is stopped. What several ask for is loaded once */
export interface Data {
  /** at most 200 at a time */
  children(id: string, q: { from: number; limit: number }, tell: (r: Reading<Range>) => void): Stop;
  content(id: string, q: { from: number }, tell: (r: Reading<Content>) => void): Stop;
  things(ids: readonly string[], tell: (r: Reading<readonly Thing[]>) => void): Stop;
  links(id: string, tell: (r: Reading<readonly Link[]>) => void): Stop;
}
