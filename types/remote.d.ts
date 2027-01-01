// zoom-atlas/remote: expose any Atlas Source over HTTP and consume it in the browser.
import type { Source } from './data.js';

/** Server adapter converting a `Request` into a `Response` for a single route. Authenticate callers before delegating. */
export function answers(source: Source): (request: Request) => Promise<Response>;
/** Browser client connected to a remote `answers()` endpoint. */
export function fromRemote(url: string, o?: { fetch?: typeof fetch }): Promise<Source>;
