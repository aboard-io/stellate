// zoom-atlas/flow: directed flow layout for items with `data: { to: ['id'] }` links.
import type { Size, Thing } from './data.js';
import type { Plugin } from './plugin.js';

/** Lay out items left-to-right in wide containers or top-to-bottom in tall containers. Cycles are broken cleanly. */
export function flow(things: readonly Thing[], box: Size): (readonly [number, number, number, number])[];
declare const plugin: Plugin;
export default plugin;
