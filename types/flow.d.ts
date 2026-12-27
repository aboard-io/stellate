// zoom-atlas/flow: what feeds what. A thing with `data: { to: ['id'] }` stands before what it feeds, with a line between them.
import type { Size, Thing } from './data.js';
import type { Plugin } from './plugin.js';

/** Across a wide box, and down a tall one. A circle is cut where it closes */
export function flow(things: readonly Thing[], box: Size): (readonly [number, number, number, number])[];
declare const plugin: Plugin;
export default plugin;
