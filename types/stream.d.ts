// zoom-atlas/stream: what happens now, as a source.
import type { Json, Source, TreeMap } from './data.js';

/** Rows as they come: `{ id, name, up }`. One that comes again is the same thing with other facts, and `{ id, gone: true }` takes it
 * away. The body of a `fetch` is read as lines of JSON, or as events. To stop it, stop the fetch
 * up: what a row is in, by its id. top: what all of it is called. ended: when the stream has ended, or why it broke */
export function fromStream<T = unknown>(stream: ReadableStream<Uint8Array> | AsyncIterable<T>,
  how?: Omit<TreeMap<T>, 'children'> & { up?: keyof T | ((row: T) => string | null | undefined); top?: string }): Source & { ended: Promise<void> };
/** the objects in a body, one by one */
export function rowsIn(body: ReadableStream<Uint8Array>): AsyncGenerator<Json, void, undefined>;
