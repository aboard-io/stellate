// Stellate 88 RoomKit — Pure room acoustics & microphone proximity math.
// Aligned with ui/table/things.js (S88RoomFinishes) and ui/consoles.js (Barron hall model).

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const r1 = x => Math.round(x * 10) / 10;
const dB = x => 20 * Math.log10(Math.max(1e-6, x));

/** Room wall finishes aligned verbatim with ui/table/things.js (`S88RoomFinishes`). */
export const ROOM_MATERIALS = Object.freeze({
  CURTAIN: Object.freeze({ back: 0.22, dull: 900, colour: [0.24, 0.052, 0.046], texture: 1, absorption: 0.78 }),
  WOOD: Object.freeze({ back: 0.55, dull: 3200, colour: [0.25, 0.13, 0.063], texture: 2, absorption: 0.45 }),
  PLASTER: Object.freeze({ back: 0.74, dull: 6500, colour: [0.53, 0.49, 0.41], texture: 3, absorption: 0.26 }),
  STONE: Object.freeze({ back: 0.88, dull: 9500, colour: [0.2, 0.235, 0.26], texture: 4, absorption: 0.12 }),
  FELT: Object.freeze({ back: 0.35, dull: 1450, colour: [0.045, 0.135, 0.12], texture: 5, absorption: 0.65 }),
  GLASS: Object.freeze({ back: 0.81, dull: 11500, colour: [0.12, 0.26, 0.32], texture: 6, absorption: 0.19 }),
});

export const ROOM_LIMITS = Object.freeze({
  minWidth: 2,
  maxWidth: 40,
  minDepth: 2,
  maxDepth: 40,
  minHeight: 2,
  maxHeight: 15,
});

/**
 * @handbook room-rectangular-decay
 * `estimateRt60` estimates how many seconds it takes for the sound level to fall by 60 dB.
 * Use meters for width, depth and height. The defaults are 8 × 6 × 3 m with a wood finish.
 * Width and depth are limited to 2–40 m and height to 2–15 m.
 *
 * The Sabine estimate is `0.161 × volume / (surface area × absorption)`. RoomKit uses
 * one finish for all six surfaces, limits the result to 0.15–6 seconds and rounds to
 * tenths. Compare two finishes at the same dimensions to isolate the effect of absorption.
 * @endhandbook
 */
/** Estimate Sabine RT60 (seconds) for a rectangular room given dimensions in metres and finish key. */
export function estimateRt60(room) {
  const w = clamp(Number(room?.width || 8), ROOM_LIMITS.minWidth, ROOM_LIMITS.maxWidth);
  const d = clamp(Number(room?.depth || 6), ROOM_LIMITS.minDepth, ROOM_LIMITS.maxDepth);
  const h = clamp(Number(room?.height || 3), ROOM_LIMITS.minHeight, ROOM_LIMITS.maxHeight);
  const mat = ROOM_MATERIALS[String(room?.material || 'WOOD').toUpperCase()] || ROOM_MATERIALS.WOOD;
  const vol = w * d * h;
  const area = 2 * (w * d + w * h + d * h);
  const effA = Math.max(0.05, area * mat.absorption);
  return r1(clamp((0.161 * vol) / effA, 0.15, 6.0));
}

/**
 * @handbook room-seat-measurements
 * For a quick comparison, pass `seatAcoustics` a hall and a seat in meters.
 * Supply the microphone position as `[x, y, z]` in `mic` or `micPair`. The default is
 * `[0, 0, 3]`. A seat without a height uses 1.2 m.
 *
 * Read `r` as distance in meters, `db` as direct level relative to the reference distance
 * (default 6 m), and `wet` as room energy relative to direct energy in dB. Barron's hall
 * model uses a minimum distance of 0.3 m. Pan spans −100 to 100 with ±45° at the extremes.
 * @endhandbook
 */
/**
 * Barron's hall model for a player seat [x, y, z?] relative to the stereo mic pair.
 * Matches ui/consoles.js `seat(hall, [x, y])`.
 */
export function seatAcoustics(hall, seat) {
  const [mx, my, mz] = hall?.mic ?? hall?.micPair ?? [0, 0, 3];
  const [x, y, z = 1.2] = seat;
  const vol = hall?.volume || ((hall?.width || 8) * (hall?.depth || 6) * (hall?.height || 3));
  const T = Math.max(0.15, Number(hall?.rt60 ?? hall?.seconds ?? estimateRt60(hall)));
  const r = Math.max(0.3, Math.hypot(x - mx, y - my, mz - z));
  const near = hall?.near || 6;
  const roomEnergy = ((31200 * T) / vol) * Math.exp((-0.04 * r) / T);
  const directEnergy = 100 / (r * r);
  return {
    r: r1(r),
    db: r1(dB(near / r)),
    wet: r1(10 * Math.log10(roomEnergy / directEnergy)),
    pan: clamp(Math.round((Math.atan2(x - mx, y - my) / (Math.PI / 4)) * 100), -100, 100),
  };
}

/** Proximity bass boost (dB) for a polar pattern `lean` (1 ribbon, 0.5 cardioid, 0 omni) at distance `metres`. */
export function micProximity(lean, metres, freqHz = 100) {
  if (!lean || !metres) return 0;
  const k = (2 * Math.PI * freqHz) / 343 * metres;
  return 10 * Math.log10(1 + (lean * lean) / (k * k));
}

/** Combine a part EQ object with a microphone profile's EQ and proximity lift (matches ui/consoles.js). */
export function applyMicEq(baseEq, mic, metres = 0.3) {
  const out = { ...(baseEq || {}) };
  const add = { ...(mic?.eq || {}) };
  const up = mic?.lean && metres ? Math.min(6, micProximity(mic.lean, metres)) : 0;
  if (up >= 0.5) add.low = [(add.low ? add.low[0] : 0) + up, 150];
  for (const k of ['low', 'mid', 'high']) {
    if (!add[k]) continue;
    const prev = out[k];
    out[k] = prev
      ? [prev[0] + add[k][0], ...(Math.abs(prev[0]) >= Math.abs(add[k][0]) ? prev : add[k]).slice(1)]
      : add[k].slice();
    out[k][0] = r1(clamp(out[k][0], -12, 12));
  }
  if (add.cut) out.cut = Math.max(out.cut || 0, add.cut);
  return out;
}
