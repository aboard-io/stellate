// Stellate 88 RoomKit — Pure room acoustics & microphone proximity math.
// Aligned with ui/table/things.js (S88RoomFinishes) and ui/consoles.js (Barron hall model).
import { KitRangeError } from '../shared/errors.mjs';
import { assertDenseArray, assertFiniteNumber, assertRecord, deepFreeze, zeroPos } from '../shared/validate.mjs';

/**
 * @typedef {import('./acoustics.d.ts').RoomMaterialName} RoomMaterialName
 * @typedef {import('./acoustics.d.ts').RoomMaterialSpec} RoomMaterialSpec
 * @typedef {import('./acoustics.d.ts').RoomDimensionsInput} RoomDimensionsInput
 * @typedef {import('./acoustics.d.ts').HallAcousticsInput} HallAcousticsInput
 * @typedef {import('./acoustics.d.ts').SeatAcousticsResult} SeatAcousticsResult
 * @typedef {import('./acoustics.d.ts').MicEq} MicEq
 * @typedef {import('./acoustics.d.ts').MicProfileInput} MicProfileInput
 */

/** @param {number} v @param {number} lo @param {number} hi */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** @param {number} x */
const r1 = x => zeroPos(Math.round(x * 10) / 10);
/** @param {number} x */
const dB = x => 20 * Math.log10(Math.max(1e-6, x));

/**
 * Room wall finishes aligned verbatim with ui/table/things.js (`S88RoomFinishes`), deeply frozen.
 * @type {Readonly<Record<RoomMaterialName, RoomMaterialSpec>>}
 */
export const ROOM_MATERIALS = deepFreeze({
  CURTAIN: { back: 0.22, dull: 900, colour: /** @type {const} */ ([0.24, 0.052, 0.046]), texture: 1, absorption: 0.78 },
  WOOD: { back: 0.55, dull: 3200, colour: /** @type {const} */ ([0.25, 0.13, 0.063]), texture: 2, absorption: 0.45 },
  PLASTER: { back: 0.74, dull: 6500, colour: /** @type {const} */ ([0.53, 0.49, 0.41]), texture: 3, absorption: 0.26 },
  STONE: { back: 0.88, dull: 9500, colour: /** @type {const} */ ([0.2, 0.235, 0.26]), texture: 4, absorption: 0.12 },
  FELT: { back: 0.35, dull: 1450, colour: /** @type {const} */ ([0.045, 0.135, 0.12]), texture: 5, absorption: 0.65 },
  GLASS: { back: 0.81, dull: 11500, colour: /** @type {const} */ ([0.12, 0.26, 0.32]), texture: 6, absorption: 0.19 },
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
 * @param {unknown} name
 * @returns {RoomMaterialSpec}
 */
function resolveMaterial(name) {
  const key = typeof name === 'string' ? name.toUpperCase() : 'WOOD';
  if (Object.hasOwn(ROOM_MATERIALS, key)) {
    return ROOM_MATERIALS[/** @type {RoomMaterialName} */ (key)];
  }
  return ROOM_MATERIALS.WOOD;
}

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
/**
 * Estimate Sabine RT60 (seconds) for a rectangular room given dimensions in metres and finish key.
 * @param {RoomDimensionsInput} room
 * @returns {number}
 */
export function estimateRt60(room) {
  const rec = assertRecord(room, 'room', 'Room');
  const wVal = rec['width'] === undefined ? 8 : assertFiniteNumber(rec['width'], 'room.width', 'Room width');
  const dVal = rec['depth'] === undefined ? 6 : assertFiniteNumber(rec['depth'], 'room.depth', 'Room depth');
  const hVal = rec['height'] === undefined ? 3 : assertFiniteNumber(rec['height'], 'room.height', 'Room height');
  const w = clamp(wVal || 8, ROOM_LIMITS.minWidth, ROOM_LIMITS.maxWidth);
  const d = clamp(dVal || 6, ROOM_LIMITS.minDepth, ROOM_LIMITS.maxDepth);
  const h = clamp(hVal || 3, ROOM_LIMITS.minHeight, ROOM_LIMITS.maxHeight);
  const mat = resolveMaterial(rec['material']);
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
 * Matches ui/consoles.js `seat(hall, [x, y])`. Returns a fresh measurement object.
 * @param {HallAcousticsInput} hall
 * @param {readonly [number, number] | readonly [number, number, number]} seat
 * @returns {SeatAcousticsResult}
 */
export function seatAcoustics(hall, seat) {
  const rec = assertRecord(hall, 'hall', 'Hall');
  const seatArr = assertDenseArray(seat, 'seat', 'Seat coordinates');
  if (seatArr.length < 2 || seatArr.length > 3) {
    throw new KitRangeError('OUT_OF_RANGE', 'seat', 'Seat must be [x, y] or [x, y, z] in metres.');
  }
  const x = assertFiniteNumber(seatArr[0], 'seat[0]', 'Seat x');
  const y = assertFiniteNumber(seatArr[1], 'seat[1]', 'Seat y');
  const z = seatArr.length === 3 ? assertFiniteNumber(seatArr[2], 'seat[2]', 'Seat z') : 1.2;

  const rawMic = rec['mic'] ?? rec['micPair'];
  let mx = 0;
  let my = 0;
  let mz = 3;
  if (rawMic !== undefined) {
    const micArr = assertDenseArray(rawMic, rec['mic'] !== undefined ? 'hall.mic' : 'hall.micPair', 'Mic coordinates');
    if (micArr.length !== 3) {
      throw new KitRangeError('OUT_OF_RANGE', 'hall.mic', 'Mic position must be [x, y, z] in metres.');
    }
    mx = assertFiniteNumber(micArr[0], 'hall.mic[0]', 'Mic x');
    my = assertFiniteNumber(micArr[1], 'hall.mic[1]', 'Mic y');
    mz = assertFiniteNumber(micArr[2], 'hall.mic[2]', 'Mic z');
  }

  const vol = rec['volume'] !== undefined
    ? assertFiniteNumber(rec['volume'], 'hall.volume', 'Hall volume')
    : ((rec['width'] !== undefined ? assertFiniteNumber(rec['width'], 'hall.width', 'Hall width') : 8)
      * (rec['depth'] !== undefined ? assertFiniteNumber(rec['depth'], 'hall.depth', 'Hall depth') : 6)
      * (rec['height'] !== undefined ? assertFiniteNumber(rec['height'], 'hall.height', 'Hall height') : 3));
  if (vol <= 0) throw new KitRangeError('OUT_OF_RANGE', 'hall.volume', 'Hall volume must be positive.');
  const rawT = rec['rt60'] ?? rec['seconds'];
  const T = Math.max(0.15, rawT !== undefined ? assertFiniteNumber(rawT, 'hall.rt60', 'Hall RT60') : estimateRt60(hall));
  const r = Math.max(0.3, Math.hypot(x - mx, y - my, mz - z));
  const near = rec['near'] !== undefined ? assertFiniteNumber(rec['near'], 'hall.near', 'Reference distance') : 6;
  if (near <= 0) throw new KitRangeError('OUT_OF_RANGE', 'hall.near', 'Reference distance must be positive.');
  const roomEnergy = ((31200 * T) / vol) * Math.exp((-0.04 * r) / T);
  const directEnergy = 100 / (r * r);
  return {
    r: r1(r),
    db: r1(dB(near / r)),
    wet: r1(10 * Math.log10(roomEnergy / directEnergy)),
    pan: zeroPos(clamp(Math.round((Math.atan2(x - mx, y - my) / (Math.PI / 4)) * 100), -100, 100)),
  };
}

/**
 * Proximity bass boost (dB) for a polar pattern `lean` (1 ribbon, 0.5 cardioid, 0 omni) at distance `metres`.
 * @param {number} lean
 * @param {number} metres
 * @param {number} [freqHz=100]
 * @returns {number}
 */
export function micProximity(lean, metres, freqHz = 100) {
  const l = assertFiniteNumber(lean, 'lean', 'Polar lean');
  const m = assertFiniteNumber(metres, 'metres', 'Distance in metres');
  const f = assertFiniteNumber(freqHz, 'freqHz', 'Frequency in Hz');
  if (m < 0) throw new KitRangeError('OUT_OF_RANGE', 'metres', 'Distance must be non-negative.');
  if (f <= 0) throw new KitRangeError('OUT_OF_RANGE', 'freqHz', 'Frequency must be positive.');
  if (!l || !m) return 0;
  const k = ((2 * Math.PI * f) / 343) * m;
  return zeroPos(10 * Math.log10(1 + (l * l) / (k * k)));
}

/**
 * Combine a part EQ object with a microphone profile's EQ and proximity lift (matches ui/consoles.js).
 * Returns a fresh EQ object with copied band arrays.
 * @param {MicEq | undefined} baseEq
 * @param {MicProfileInput} mic
 * @param {number} [metres=0.3]
 * @returns {MicEq}
 */
export function applyMicEq(baseEq, mic, metres = 0.3) {
  const safeBase = baseEq === undefined ? {} : assertRecord(baseEq, 'baseEq', 'Base EQ');
  const safeMic = assertRecord(mic, 'mic', 'Mic profile');
  const dist = assertFiniteNumber(metres, 'metres', 'Distance in metres');
  if (dist < 0) throw new KitRangeError('OUT_OF_RANGE', 'metres', 'Distance must be non-negative.');
  const lean = safeMic['lean'] === undefined ? 0 : assertFiniteNumber(safeMic['lean'], 'mic.lean', 'Mic lean');
  const micEqRec = safeMic['eq'] === undefined ? {} : assertRecord(safeMic['eq'], 'mic.eq', 'Mic EQ');

  /** @type {Record<string, unknown>} */
  const out = {};
  for (const [k, v] of Object.entries(safeBase)) {
    out[k] = Array.isArray(v) ? [...v] : v;
  }
  /** @type {Record<string, unknown>} */
  const add = {};
  for (const [k, v] of Object.entries(micEqRec)) {
    add[k] = Array.isArray(v) ? [...v] : v;
  }

  const up = lean && dist ? Math.min(6, micProximity(lean, dist)) : 0;
  if (up >= 0.5) {
    const existingLow = Array.isArray(add['low']) ? /** @type {number[]} */ (add['low']) : null;
    add['low'] = [(existingLow?.[0] ?? 0) + up, 150];
  }
  for (const k of ['low', 'mid', 'high']) {
    const addBand = add[k];
    if (!Array.isArray(addBand) || typeof addBand[0] !== 'number') continue;
    const prev = out[k];
    /** @type {number[]} */
    const next = Array.isArray(prev) && typeof prev[0] === 'number'
      ? [prev[0] + addBand[0], ...(Math.abs(prev[0]) >= Math.abs(addBand[0]) ? prev : addBand).slice(1)]
      : [...addBand];
    next[0] = r1(clamp(next[0] ?? 0, -12, 12));
    out[k] = next;
  }
  const addCut = add['cut'];
  if (typeof addCut === 'number' && Number.isFinite(addCut) && addCut > 0) {
    const prevCut = typeof out['cut'] === 'number' && Number.isFinite(out['cut']) ? out['cut'] : 0;
    out['cut'] = Math.max(prevCut, addCut);
  }
  return /** @type {MicEq} */ (out);
}
