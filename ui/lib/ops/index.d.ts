// Stellate 88 — Ops & Document Store TypeScript Contract (MIT)
/** A sequence of object keys and zero-based array indices. An empty path selects the entire document. */
export type JsonPath = Array<string | number>;

/** A single edit. Use `set` for a value, `splice` to replace array items or `move` to reorder them. */
export type DocOp =
  | { op: 'set'; path: JsonPath; value: any }
  | { op: 'splice'; path: JsonPath; at: number; n: number; items?: any[] }
  | { op: 'move'; path: JsonPath; at: number; n: number; to: number };

/** One undo or redo entry. A gesture can group many individual edits under one label and drag identifier. */
export interface HistorySummaryItem {
  label: string;
  dragId: string | null;
  opCount: number;
}

/** Keep the current snapshot and its undo history. Treat snapshots as read-only. Subscribe to receive changes and call the returned function to stop listening. */
export interface DocumentStore<T> {
  get(): T;
  dispatch(ops: DocOp | DocOp[], meta?: { label?: string; dragId?: string | null }): T;
  undo(): boolean;
  redo(): boolean;
  canUndo(): boolean;
  canRedo(): boolean;
  history(): { past: HistorySummaryItem[]; future: HistorySummaryItem[] };
  clearHistory(): void;
  subscribe(listener: (doc: T, meta: { kind: string; label?: string }) => void): () => void;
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
  options?: { validate?: (doc: T) => void | string | boolean; maxHistory?: number }
): DocumentStore<T>;

/** Apply one edit and return the updated document. Only containers on the edited path are copied, so unchanged branches remain shared. */
export declare function apply<T>(doc: T, op: DocOp): T;
/** Apply edits in order, using the result of each edit as the starting document for the next. */
export declare function applyAll<T>(doc: T, ops: DocOp[]): T;
/** Build an edit that reverses one operation. Pass the original document from before the change. */
export declare function invert<T>(doc: T, op: DocOp): DocOp;
/** Build the undo sequence for a batch of edits. The returned operations are already in reverse order and ready for `applyAll`. */
export declare function invertAll<T>(doc: T, ops: DocOp[]): DocOp[];
/** Return operations that turn the first document into the second. Optional `path` and `out` let a caller append changes for a subtree to an existing list. */
export declare function diff(a: any, b: any, path?: JsonPath, out?: DocOp[]): DocOp[];
/** Compare nested JSON values by content. Object key order does not matter and array order does. */
export declare function equal(a: any, b: any): boolean;
/** Deep-copy JSON data by serializing and parsing it. A top-level undefined value remains undefined. */
export declare function clone<T>(value: T): T;
/** Read the value at a path. A missing key or an intermediate null value yields undefined. */
export declare function get(doc: any, path: JsonPath): any;
/** Build a replacement at a path. Pass undefined to remove an object key, or an empty path to replace the entire document. */
export declare function set(path: JsonPath, value: any): DocOp;
/** Build an edit that removes `n` array items starting at `at`, then inserts the supplied items at that position. */
export declare function splice(path: JsonPath, at: number, n: number, items?: any[]): DocOp;
/** Build an edit that inserts one or more items before the given array index without removing any existing items. */
export declare function insert(path: JsonPath, at: number, ...items: any[]): DocOp;
/** Build an edit that removes `n` consecutive array items starting at `at`. The default count is one. */
export declare function remove(path: JsonPath, at: number, n?: number): DocOp;
/** Build an edit that moves `n` items starting at `at`. Count the destination index `to` in the array after removing those items. */
export declare function move(path: JsonPath, at: number, n: number, to: number): DocOp;
/** Format an edit as a short history label with its operation, path and any array positions. */
export declare function describe(op: DocOp): string;
/** The workstation’s document operations collected in one object. Use `Ops.apply` for a single edit or `Ops.diff` to compare snapshots. */
export declare const Ops: any;
