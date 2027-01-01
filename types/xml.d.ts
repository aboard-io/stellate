// zoom-atlas/xml: parse an XML string, Document, or Element into an Atlas Source.
import type { Source } from './data.js';

/** Numbered or headed elements become items; internal cross-references populate `data.to` for `zoom-atlas/flow`.
 * Pass `name` as a CSS selector identifying title elements inside sections. */
export function fromXML(xml: string | Document | Element, how?: { name?: string }): Source;
