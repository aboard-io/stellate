// Stellate 88 — Ops & Document Store TypeScript Contract (MIT)

/** Any JSON-compatible document value. */
export type OpsJson =
  | null
  | boolean
  | number
  | string
  | readonly OpsJson[]
  | { readonly [key: string]: OpsJson | undefined };

/** A sequence of object keys and zero-based array indices. An empty path selects the entire document. */
export type JsonPath = readonly (string | number)[];

/** A single edit. Use `set` for a value, `splice` to replace array items or `move` to reorder them. */
export type DocOp =
  | { readonly op: 'set'; readonly path: JsonPath; readonly value: unknown }
  | { readonly op: 'splice'; readonly path: JsonPath; readonly at: number; readonly n: number; readonly items?: readonly unknown[] }
  | { readonly op: 'move'; readonly path: JsonPath; readonly at: number; readonly n: number; readonly to: number };

/** One undo or redo entry. A gesture can group many individual edits under one label and drag identifier. */
export interface HistorySummaryItem {
  readonly label: string;
  readonly dragId: string | null;
  readonly opCount: number;
}

/** Keep the current snapshot and its undo history. Treat snapshots as read-only. Subscribe to receive changes and call the returned function to stop listening. */
export interface DocumentStore<T> {
  get(): T;
  dispatch(ops: DocOp | readonly DocOp[], meta?: { readonly label?: string; readonly dragId?: string | null }): T;
  undo(): boolean;
  redo(): boolean;
  canUndo(): boolean;
  canRedo(): boolean;
  history(): { readonly past: HistorySummaryItem[]; readonly future: HistorySummaryItem[] };
  clearHistory(): void;
  subscribe(listener: (doc: T, meta: { readonly kind: string; readonly label?: string }) => void): () => void;
}

/**
 * Clone a JSON document and start an edit history. Consecutive dispatches with the same nonempty `dragId` form one undo step.
 *
 * @param initialDoc - The starting JSON value.
 * @param options - History holds 200 entries by default. A validator may return false or a nonempty error message to reject a change before it reaches history.
 * @example
 * import { createDocumentStore, set } from './kits/command-kit/index.mjs'
 * const store = createDocumentStore({ level: 20 })
 * store.dispatch(set(['level'], 40))
 * store.undo()
 * store.get().level // 20
 */
export declare function createDocumentStore<T>(
  initialDoc: T,
  options?: { readonly validate?: (doc: T) => void | string | boolean; readonly maxHistory?: number }
): DocumentStore<T>;

/** Apply one edit and return the updated document. Only containers on the edited path are copied, so unchanged branches remain shared. */
export declare function apply<T>(doc: T, op: DocOp): T;
/** Apply edits in order, using the result of each edit as the starting document for the next. */
export declare function applyAll<T>(doc: T, ops: readonly DocOp[]): T;
/** Build an edit that reverses one operation. Pass the original document from before the change. */
export declare function invert<T>(doc: T, op: DocOp): DocOp;
/** Build the undo sequence for a batch of edits. The returned operations are already in reverse order and ready for `applyAll`. */
export declare function invertAll<T>(doc: T, ops: readonly DocOp[]): DocOp[];
/** Return operations that turn the first document into the second. Optional `path` and `out` let a caller append changes for a subtree to an existing list. */
export declare function diff(a: unknown, b: unknown, path?: JsonPath, out?: DocOp[]): DocOp[];
/** Compare nested JSON values by content. Object key order does not matter and array order does. */
export declare function equal(a: unknown, b: unknown): boolean;
/** Deep-copy JSON data by serializing and parsing it. A top-level undefined value remains undefined. */
export declare function clone<T>(value: T): T;
/** Read the value at a path. A missing key or an intermediate null value yields undefined. */
export declare function get(doc: unknown, path: JsonPath): unknown;
/** Build a replacement at a path. Pass undefined to remove an object key, or an empty path to replace the entire document. */
export declare function set(path: JsonPath, value: unknown): DocOp;
/** Build an edit that removes `n` array items starting at `at`, then inserts the supplied items at that position. */
export declare function splice(path: JsonPath, at: number, n: number, items?: readonly unknown[]): DocOp;
/** Build an edit that inserts one or more items before the given array index without removing any existing items. */
export declare function insert(path: JsonPath, at: number, ...items: readonly unknown[]): DocOp;
/** Build an edit that removes `n` consecutive array items starting at `at`. The default count is one. */
export declare function remove(path: JsonPath, at: number, n?: number): DocOp;
/** Build an edit that moves `n` items starting at `at`. Count the destination index `to` in the array after removing those items. */
export declare function move(path: JsonPath, at: number, n: number, to: number): DocOp;
/** Format an edit as a short history label with its operation, path and any array positions. */
export declare function describe(op: DocOp): string;

/** The workstation's document operations collected in one object. */
export interface OpsNamespace {
  readonly apply: typeof apply;
  readonly applyAll: typeof applyAll;
  readonly invert: typeof invert;
  readonly invertAll: typeof invertAll;
  readonly diff: typeof diff;
  readonly equal: typeof equal;
  readonly clone: typeof clone;
  readonly get: typeof get;
  readonly set: typeof set;
  readonly splice: typeof splice;
  readonly insert: typeof insert;
  readonly remove: typeof remove;
  readonly move: typeof move;
  readonly describe: typeof describe;
}

/** The workstation’s document operations collected in one object. Use `Ops.apply` for a single edit or `Ops.diff` to compare snapshots. */
export declare const Ops: OpsNamespace;
