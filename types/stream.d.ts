// zoom-atlas/stream: live streaming Atlas Source from newline-delimited JSON or async iterables.
import type { Json, Source, TreeMap } from './data.js';

/** Stream items shaped `{ id, name, up }`. Repeated IDs update existing items; `{ id, gone: true }` removes them.
 * Pass `up` to select the parent-ID field, `top` for the root label, and observe `ended` for completion or errors. */
export function fromStream<T = unknown>(stream: ReadableStream<Uint8Array> | AsyncIterable<T>,
  how?: Omit<TreeMap<T>, 'children'> & { up?: keyof T | ((row: T) => string | null | undefined); top?: string }): Source & { ended: Promise<void> };
/** Yield parsed JSON objects from a `ReadableStream`. */
export function rowsIn(body: ReadableStream<Uint8Array>): AsyncGenerator<Json, void, undefined>;
