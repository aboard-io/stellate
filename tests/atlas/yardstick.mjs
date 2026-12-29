// CPU speed yardstick run beside timed tests so busy machines scale budgets proportionally
// instead of failing falsely, while idle machines keep the full baseline strictness. MIT
import crypto from 'node:crypto';

const BASELINE_MS = 12;
const MAX_SCALE = 8;

/**
 * Run a fixed deterministic mix of JSON, regex, and SHA-1 work (~12 ms on an idle laptop)
 * and return a multiplier >= 1 reflecting current machine load.
 */
export function yardstick() {
  const sample = JSON.stringify({
    items: Array.from({ length: 120 }, (/** @type {undefined} */ _, i) => ({
      id: 'item_' + i,
      path: `src/mod_${i % 10}/file_${i}.js`,
      lines: 40 + (i % 90),
    })),
  });
  const rx = /"([a-z]+)":\s*"([^"]+)"/g;
  const t0 = performance.now();
  let acc = 0;
  for (let r = 0; r < 60; ++r) {
    const parsed = /** @type {{ items: unknown[] }} */ (JSON.parse(sample));
    acc += parsed.items.length;
    for (const m of sample.matchAll(rx)) acc += /** @type {string} */ (m[2]).length;
    const h = crypto.createHash('sha1').update(sample).digest();
    acc += /** @type {number} */ (h[0]);
  }
  const ms = performance.now() - t0;
  if (acc <= 0) throw new Error('unreachable');
  const scale = Math.min(MAX_SCALE, Math.max(1, ms / BASELINE_MS));
  return { ms, scale, limit: (/** @type {number} */ base) => base * scale };
}
