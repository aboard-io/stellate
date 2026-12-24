// Stellate 88 — Ops & Document Store TypeScript Contract (GPL-3.0-or-later)
export type JsonPath = Array<string | number>;

export type DocOp =
  | { op: 'set'; path: JsonPath; value: any }
  | { op: 'splice'; path: JsonPath; at: number; n: number; items?: any[] }
  | { op: 'move'; path: JsonPath; at: number; n: number; to: number };

export interface HistorySummaryItem {
  label: string;
  dragId: string | null;
  opCount: number;
}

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

export declare function createDocumentStore<T>(
  initialDoc: T,
  options?: { validate?: (doc: T) => void | string | boolean; maxHistory?: number }
): DocumentStore<T>;

export declare function apply<T>(doc: T, op: DocOp): T;
export declare function applyAll<T>(doc: T, ops: DocOp[]): T;
export declare function invert<T>(doc: T, op: DocOp): DocOp;
export declare function invertAll<T>(doc: T, ops: DocOp[]): DocOp[];
export declare function diff(a: any, b: any, path?: JsonPath, out?: DocOp[]): DocOp[];
export declare function equal(a: any, b: any): boolean;
export declare function clone<T>(value: T): T;
export declare function get(doc: any, path: JsonPath): any;
export declare function set(path: JsonPath, value: any): DocOp;
export declare function splice(path: JsonPath, at: number, n: number, items?: any[]): DocOp;
export declare function insert(path: JsonPath, at: number, ...items: any[]): DocOp;
export declare function remove(path: JsonPath, at: number, n?: number): DocOp;
export declare function move(path: JsonPath, at: number, n: number, to: number): DocOp;
export declare function describe(op: DocOp): string;
export declare const Ops: any;
