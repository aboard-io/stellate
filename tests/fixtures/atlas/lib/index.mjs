// Entry point tying the fixture library modules together. MIT
import { createRequire } from 'node:module';
import { clamp, lerp, distribute } from './math.js';
import catalog from './data.mjs';

const require = createRequire(import.meta.url);
const mathCjs = require('./math.js');

export function summarize(width) {
  const weights = catalog.items.map(item => item.weight);
  const widths = distribute(weights, width);
  return catalog.items.map((item, idx) => ({
    id: item.id,
    width: clamp(widths[idx], 1, width),
    ratio: lerp(0, 1, widths[idx] / Math.max(1, width)),
    same: mathCjs.clamp === clamp,
  }));
}
