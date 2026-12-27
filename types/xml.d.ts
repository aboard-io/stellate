// zoom-atlas/xml: any XML as a source, such as a bill. It needs a page, or a document that you give it.
import type { Source } from './data.js';

/** What has a number or a heading of its own is a thing. Words that stand between things are things too. References inside the
 * document are in `data.to`, which `zoom-atlas/flow` draws. name: the elements that name what they are in, as a selector */
export function fromXML(xml: string | Document | Element, how?: { name?: string }): Source;
