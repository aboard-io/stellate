// Numeric helpers for the fixture repository. MIT
'use strict';

/** Clamp `value` into the closed interval `[low, high]`. */
function clamp(value, low, high) {
  if (value < low) return low;
  if (value > high) return high;
  return value;
}

/** Linearly interpolate between `a` and `b` by `t`. */
function lerp(a, b, t) {
  const k = clamp(t, 0, 1);
  return a + (b - a) * k;
}

/** Map a value from `[inLow, inHigh]` to `[outLow, outHigh]`. */
function remap(value, inLow, inHigh, outLow, outHigh) {
  const span = inHigh - inLow;
  if (span === 0) return outLow;
  return lerp(outLow, outHigh, (value - inLow) / span);
}

/** Pack weighted items into proportional widths that sum to `total`. */
function distribute(weights, total) {
  let sum = 0;
  for (let i = 0; i < weights.length; ++i) sum += Math.max(0, weights[i]);
  if (sum <= 0) return weights.map(() => 0);
  const scale = total / sum;
  return weights.map(w => Math.max(0, w) * scale);
}

/** Compute moving average over a rolling window. */
function smoothSeries(values, windowSize) {
  const out = [];
  const size = Math.max(1, windowSize | 0);
  let acc = 0;
  for (let i = 0; i < values.length; ++i) {
    acc += values[i];
    if (i >= size) acc -= values[i - size];
    const count = i + 1 < size ? i + 1 : size;
    out.push(acc / count);
  }
  return out;
}

const api = { clamp, lerp, remap, distribute, smoothSeries };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
export { clamp, lerp, remap, distribute, smoothSeries };
export default api;
