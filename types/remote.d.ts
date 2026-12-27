// zoom-atlas/remote: any source, on a server, as the same source in a page.
import type { Source } from './data.js';

/** On the server: a function from a Request to a Response, for one address. Who may ask is for you to say, before it */
export function answers(source: Source): (request: Request) => Promise<Response>;
/** In the page */
export function fromRemote(url: string, o?: { fetch?: typeof fetch }): Promise<Source>;
