// Data model, items, pages, and Source interfaces for Zoom Atlas.
import type { Fault } from './fault.js';
import type { Sheet } from './sheet.js';

/** Idempotent unsubscribe/cleanup callback. */
export type Stop = () => void;
export interface Size { w: number; h: number }
/** Strict JSON value type used for state, logs, and serialized messages. */
export type Json = null | boolean | number | string | readonly Json[] | { readonly [key: string]: Json | undefined };

/** Raw item returned by a data `Source`. */
export interface Item {
  /** Stable identifier. If omitted, derived from the ancestor path and name. */
  id?: string;
  name: string;
  kind?: string;
  /** Relative layout weight compared to siblings. Defaults to 1. */
  size?: number;
  /** Optional secondary subtitle or status line. */
  note?: string;
  /** Explicit sort order among siblings. Defaults to source order. */
  order?: number;
  /** Optional time span `[startYear, endYear]`. */
  when?: readonly [number, number];
  /** Arbitrary domain payload inspected by plugins, `where` rules, and custom Views.
   * Setting `door: true` marks the item as a link to another place rather than a sibling tab. */
  data?: unknown;
  /** Child count hint when children are loaded lazily. */
  count?: number;
  /** Inline child array, or `true` to indicate lazily loadable children. */
  children?: readonly Item[] | true;
}

/** Normalized, frozen item returned by the Atlas API. */
export interface Thing extends Readonly<Omit<Item, 'children'>> {
  readonly id: string;
  readonly kind: string;
  readonly size: number;
  /** Parent item ID, or `null` for the root item. */
  readonly up: string | null;
  /** Child count (`1` also indicates lazily loaded children whose exact count is not yet known). */
  readonly count: number;
}

/** One page of children for a parent item. */
export interface Page {
  items: readonly Item[];
  /** Total number of children if known. */
  total?: number;
  /** Monotonically increasing revision number. Stale pages with lower revisions are ignored; higher revisions refresh sibling pages. */
  rev: number;
  /** Optional opaque cursor for cursor-paginated sources. */
  cursor?: string;
}
export interface PageAsked {
  from: number;
  limit: number;
  cursor?: string;
  /** Aborted when the caller no longer needs this page. */
  signal: AbortSignal;
}
export interface Asked { signal: AbortSignal }

/** Incremental change event emitted by `Source.watch()`. */
export type SourceChange =
  /** Update properties of existing items without refetching siblings. */
  | { type: 'patch'; items: readonly (Partial<Item> & { id: string })[] }
  /** Child list membership or ordering changed for `id`. */
  | { type: 'children'; id: string; rev: number }
  | { type: 'remove'; ids: readonly string[] }
  /** Invalidate and refetch the entire source. */
  | { type: 'reset' };

/** Data provider interface for rows, trees, databases, streams, and servers. Only `root` and `children` are required. */
export interface Source {
  readonly root: string;
  children(id: string, q: PageAsked): Promise<Page>;
  /** Batch-fetch unloaded items by ID. Missing items are omitted. */
  get?(ids: readonly string[], q: Asked): Promise<readonly Item[]>;
  /** Return the ancestor path and sibling index for an unloaded item, or `null` if absent. */
  locate?(id: string, q: Asked): Promise<Located | null>;
  /** Fetch an item's readable body content (text, media, JSON, or structured sheet). */
  content?(id: string, q: { from: number; signal: AbortSignal }): Promise<Content>;
  search?(words: string, q: { limit: number; signal: AbortSignal }): Promise<readonly Hit[]>;
  links?(id: string, q: Asked): Promise<readonly Link[]>;
  watch?(changed: (change: SourceChange) => void): Stop;
}
export interface Located {
  /** Ancestor IDs from root down to the item's parent. */
  path: readonly string[];
  /** Zero-based sibling index within the parent, used to fetch the right page. */
  at?: number;
}
export interface Hit { id: string; name: string; kind?: string; path?: readonly string[] }
/** Directed reference indicating `from` uses `to` (`count` times). */
export interface Link { from: string; to: string; kind: string; count?: number }

export type Content =
  | { type: 'text'; lines: readonly string[]; from: number; total: number; code?: string }
  | { type: 'image'; url: string; width: number; height: number; say: string }
  | { type: 'audio'; url: string; say: string }
  | { type: 'data'; value: Json }
  | { type: 'sheet'; sheet: Sheet };

/** Mutable in-memory data source that notifies the Atlas on every change. */
export interface EditableSource<T = unknown> extends Source {
  /** Replace all rows while preserving layout stability for unchanged IDs. */
  set(rows: T): void;
  patch(id: string, facts: Partial<Item> | { [key: string]: unknown }): void;
  remove(...ids: string[]): void;
}
/** Field mapping options for `fromRows()`. */
export interface RowMap<T> {
  id?: keyof T | ((row: T) => string);
  name?: keyof T | ((row: T) => string);
  kind?: keyof T | ((row: T) => string);
  size?: keyof T | ((row: T) => number);
  note?: keyof T | ((row: T) => string);
  /** Sort order among siblings. */
  order?: keyof T | ((row: T) => number);
  /** Time span `[startYear, endYear]`. */
  when?: keyof T | ((row: T) => readonly [number, number] | undefined);
  /** `'name'` sorts naturally (2 before 10), or pass a comparator. Defaults to input order. */
  sort?: 'name' | ((a: T, b: T) => number);
  /** Ancestor folder names from outermost to innermost. */
  group?: (row: T) => readonly string[];
  /** Value stored in `thing.data`. Defaults to the row itself. */
  data?: (row: T) => unknown;
}
export interface TreeMap<T> extends Omit<RowMap<T>, 'group'> { children?: (node: T) => readonly T[] | undefined }

/** Async load state. Preserves the last known `value` while loading or after failure. */
export type Reading<T> =
  | { state: 'ready'; value: T }
  | { state: 'loading'; value: T | null }
  | { state: 'failed'; value: T | null; fault: Fault; retry(): void };
export interface Range {
  from: number;
  total: number | null;
  things: readonly Thing[];
}
/** Subscription-based reader exposed to plugins and View bodies. Deduplicates concurrent requests. */
export interface Data {
  /** Up to 200 items per page. */
  children(id: string, q: { from: number; limit: number }, tell: (r: Reading<Range>) => void): Stop;
  content(id: string, q: { from: number }, tell: (r: Reading<Content>) => void): Stop;
  things(ids: readonly string[], tell: (r: Reading<readonly Thing[]>) => void): Stop;
  links(id: string, tell: (r: Reading<readonly Link[]>) => void): Stop;
}
