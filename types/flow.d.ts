// zoom-atlas/flow: directed flow layout for items with `data: { to: ['id'] }` links.
import type { Size, Thing } from './data.js';
import type { Laid, Plugin } from './plugin.js';

/**
 * Lay out items left-to-right in wide containers or top-to-bottom in tall containers. Cycles are broken cleanly.
 * Rows are ordered so that few lines cross. Given its previous result as `was`, things keep their order within a row, unless
 * another order has less than half the crossings.
 */
export function flow(things: readonly Thing[], box: Size, was?: Laid | null): (readonly [number, number, number, number])[];
declare const plugin: Plugin;
export default plugin;
