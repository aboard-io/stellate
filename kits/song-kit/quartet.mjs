// Stellate 88 SongKit — Quartet 4-instrument meta-instrument (replaces Neuron).
// A Quartet blends four instruments (MODEL, CUBE, SAMPLE, STUDIO, or VOICE) on a 2D pad
// with per-slot gain/transpose/pan/mute, optional coupling routes, and up to 4 macros.
import { definePart } from '../command-kit/index.mjs';
import { KitRangeError, KitTypeError } from '../shared/errors.mjs';
import { assertDenseArray, assertFiniteNumber, assertRecord, zeroPos } from '../shared/validate.mjs';

/**
 * @typedef {import('./quartet.d.ts').SoundKind} SoundKind
 * @typedef {import('./quartet.d.ts').QuartetSlotKind} QuartetSlotKind
 * @typedef {import('./quartet.d.ts').QuartetSlot} QuartetSlot
 * @typedef {import('./quartet.d.ts').QuartetSpec} QuartetSpec
 * @typedef {import('./quartet.d.ts').QuartetInput} QuartetInput
 * @typedef {import('./quartet.d.ts').QuartetMixEntry} QuartetMixEntry
 * @typedef {import('./quartet.d.ts').QuartetPart} QuartetPart
 */

/** @type {readonly ['MODEL', 'QUARTET', 'CUBE', 'SAMPLE', 'AUDIO', 'STUDIO', 'VOICE']} */
export const SOUND_KINDS = Object.freeze(/** @type {const} */ (['MODEL', 'QUARTET', 'CUBE', 'SAMPLE', 'AUDIO', 'STUDIO', 'VOICE']));
/** @type {readonly ['MODEL', 'CUBE', 'SAMPLE', 'STUDIO', 'VOICE']} */
export const QUARTET_SLOT_KINDS = Object.freeze(/** @type {const} */ (['MODEL', 'CUBE', 'SAMPLE', 'STUDIO', 'VOICE']));

/**
 * @param {unknown} value
 * @param {number} lo
 * @param {number} hi
 * @param {string} path
 * @returns {number}
 */
function clampFinite(value, lo, hi, path) {
  const n = assertFiniteNumber(value, path, 'Quartet setting');
  return zeroPos(Math.max(lo, Math.min(hi, n)));
}

/**
 * @param {unknown} kind
 * @returns {kind is QuartetSlotKind}
 */
function isSlotKind(kind) {
  return typeof kind === 'string' && /** @type {readonly string[]} */ (QUARTET_SLOT_KINDS).includes(kind);
}

/**
 * Create a Quartet with four contrasting corner instruments from ui/presets/library.json.
 * Returns a fresh copy; caller inputs are never retained or mutated.
 * @param {QuartetInput} [spec={}]
 * @returns {QuartetSpec}
 */
export function createQuartet(spec = {}) {
  const rec = spec === undefined ? {} : assertRecord(spec, 'spec', 'Quartet specification');
  const rawName = rec['name'];
  if (rawName !== undefined && typeof rawName !== 'string') {
    throw new KitTypeError('INVALID_TYPE', 'spec.name', 'Quartet name must be a string.');
  }
  const name = (rawName && rawName.length ? rawName : 'Quartet').slice(0, 32);

  let rawSlots = /** @type {readonly unknown[]} */ ([]);
  if (rec['slots'] !== undefined) {
    rawSlots = assertDenseArray(rec['slots'], 'spec.slots', 'Quartet slots');
    if (rawSlots.length !== 0 && rawSlots.length !== 4) {
      throw new KitRangeError('OUT_OF_RANGE', 'spec.slots', 'Quartet requires exactly 4 slots (A, B, C, D).');
    }
  }

  /** @type {readonly QuartetSlot[]} */
  const defaults = [
    { kind: 'MODEL', ref: 'patches:grand-piano-model', gain: 1, transpose: 0, pan: -0.35, mute: false },
    { kind: 'MODEL', ref: 'patches:cello-model', gain: 1, transpose: 0, pan: 0.35, mute: false },
    { kind: 'CUBE', ref: 'waves:basic-shapes', gain: 1, transpose: 0, pan: -0.15, mute: false },
    { kind: 'VOICE', ref: 'patches:tenor-duet-sung', gain: 1, transpose: 0, pan: 0.15, mute: false },
  ];

  /** @type {QuartetSlot[]} */
  const slots = defaults.map((fallback, i) => {
    const raw = rawSlots[i];
    const s = raw !== undefined ? assertRecord(raw, `spec.slots[${i}]`, `Quartet slot ${i}`) : fallback;
    const kind = /** @type {Record<string, unknown>} */ (s)['kind'];
    if (!isSlotKind(kind)) {
      throw new KitTypeError('UNKNOWN_VALUE', `spec.slots[${i}].kind`, `Invalid Quartet slot ${i} kind: ${String(kind)}.`);
    }
    const rawRef = /** @type {Record<string, unknown>} */ (s)['ref'];
    if (rawRef !== undefined && typeof rawRef !== 'string') {
      throw new KitTypeError('INVALID_TYPE', `spec.slots[${i}].ref`, 'Slot ref must be a string.');
    }
    const rawGain = /** @type {Record<string, unknown>} */ (s)['gain'];
    const rawTranspose = /** @type {Record<string, unknown>} */ (s)['transpose'];
    const rawPan = /** @type {Record<string, unknown>} */ (s)['pan'];
    const rawMute = /** @type {Record<string, unknown>} */ (s)['mute'];
    return {
      kind,
      ref: rawRef && rawRef.length ? rawRef : fallback.ref,
      gain: clampFinite(rawGain ?? 1, 0, 2, `spec.slots[${i}].gain`),
      transpose: clampFinite(Math.round(assertFiniteNumber(rawTranspose ?? 0, `spec.slots[${i}].transpose`, 'Slot transpose')), -36, 36, `spec.slots[${i}].transpose`),
      pan: clampFinite(rawPan ?? 0, -1, 1, `spec.slots[${i}].pan`),
      mute: Boolean(rawMute),
    };
  });

  const blendRec = rec['blend'] !== undefined ? assertRecord(rec['blend'], 'spec.blend', 'Quartet blend') : {};
  const blend = {
    x: clampFinite(blendRec['x'] ?? 0.5, 0, 1, 'spec.blend.x'),
    y: clampFinite(blendRec['y'] ?? 0.5, 0, 1, 'spec.blend.y'),
  };

  /** @type {Array<{ from: number; to: number; amount: number }>} */
  const coupling = [];
  if (rec['coupling'] !== undefined) {
    const list = assertDenseArray(rec['coupling'], 'spec.coupling', 'Quartet coupling');
    for (let i = 0; i < list.length; i++) {
      const c = assertRecord(list[i], `spec.coupling[${i}]`, `Coupling ${i}`);
      coupling.push({
        from: clampFinite(Math.round(assertFiniteNumber(c['from'], `spec.coupling[${i}].from`, 'Coupling source')), 0, 3, `spec.coupling[${i}].from`),
        to: clampFinite(Math.round(assertFiniteNumber(c['to'], `spec.coupling[${i}].to`, 'Coupling target')), 0, 3, `spec.coupling[${i}].to`),
        amount: clampFinite(c['amount'] ?? 0, -1, 1, `spec.coupling[${i}].amount`),
      });
    }
  }

  /** @type {Array<{ name: string; value: number }>} */
  const macros = [];
  if (rec['macros'] !== undefined) {
    const list = assertDenseArray(rec['macros'], 'spec.macros', 'Quartet macros');
    for (let i = 0; i < Math.min(4, list.length); i++) {
      const m = assertRecord(list[i], `spec.macros[${i}]`, `Macro ${i}`);
      const mName = m['name'];
      if (mName !== undefined && typeof mName !== 'string') {
        throw new KitTypeError('INVALID_TYPE', `spec.macros[${i}].name`, 'Macro name must be a string.');
      }
      macros.push({
        name: (mName && mName.length ? mName : `M${i + 1}`).slice(0, 12),
        value: clampFinite(m['value'] ?? 0.5, 0, 1, `spec.macros[${i}].value`),
      });
    }
  } else {
    macros.push(
      { name: 'BLEND X', value: blend.x },
      { name: 'BLEND Y', value: blend.y },
      { name: 'COUPLE', value: 0 },
      { name: 'BODY', value: 0.5 },
    );
  }

  return { name, slots, blend, coupling, macros };
}

/**
 * Bilinear 4-corner weights for Quartet pad coordinates (x, y in 0..1).
 * Sums to one within floating-point precision across [A (0,0), B (1,0), C (0,1), D (1,1)].
 * @param {number} x
 * @param {number} y
 * @returns {[number, number, number, number]}
 */
export function blendWeights(x, y) {
  const cx = clampFinite(x, 0, 1, 'x');
  const cy = clampFinite(y, 0, 1, 'y');
  return [
    zeroPos((1 - cx) * (1 - cy)),
    zeroPos(cx * (1 - cy)),
    zeroPos((1 - cx) * cy),
    zeroPos(cx * cy),
  ];
}

/**
 * Evaluate effective per-slot mix gains taking mute and blend position into account.
 * Returns a fresh array of objects.
 * @param {QuartetSpec} quartet
 * @returns {QuartetMixEntry[]}
 */
export function evaluateQuartetMix(quartet) {
  const rec = assertRecord(quartet, 'quartet', 'Quartet');
  const blendRec = assertRecord(rec['blend'], 'quartet.blend', 'Quartet blend');
  const slots = assertDenseArray(rec['slots'], 'quartet.slots', 'Quartet slots');
  if (slots.length !== 4) {
    throw new KitRangeError('OUT_OF_RANGE', 'quartet.slots', 'Quartet must have exactly 4 slots.');
  }
  const w = blendWeights(/** @type {number} */ (blendRec['x']), /** @type {number} */ (blendRec['y']));
  return slots.map((raw, i) => {
    const slot = assertRecord(raw, `quartet.slots[${i}]`, `Quartet slot ${i}`);
    const kind = slot['kind'];
    if (!isSlotKind(kind)) {
      throw new KitTypeError('UNKNOWN_VALUE', `quartet.slots[${i}].kind`, `Invalid Quartet slot ${i} kind.`);
    }
    const gain = assertFiniteNumber(slot['gain'], `quartet.slots[${i}].gain`, 'Slot gain');
    const pan = assertFiniteNumber(slot['pan'], `quartet.slots[${i}].pan`, 'Slot pan');
    const transpose = assertFiniteNumber(slot['transpose'], `quartet.slots[${i}].transpose`, 'Slot transpose');
    const weight = w[i] ?? 0;
    const mute = Boolean(slot['mute']);
    return {
      index: i,
      kind,
      ref: String(slot['ref'] ?? ''),
      weight,
      effectiveGain: mute ? 0 : zeroPos(weight * gain),
      pan,
      transpose,
      mute,
    };
  });
}

/**
 * Create a native command-graph Part controlling a Quartet's 4 slots, blend position, mute, and macros.
 * Uses bounded integers/enums so command-graph explore() can exhaustively verify reachable states.
 * @param {QuartetInput} [initial]
 * @returns {QuartetPart}
 */
export function createQuartetPart(initial) {
  const base = createQuartet(initial);
  const state = {
    name: base.name,
    slots: base.slots,
    blendX: Math.round(base.blend.x * 4),
    blendY: Math.round(base.blend.y * 4),
    macros: base.macros.map(m => Math.round(m.value * 4)),
  };
  /** @typedef {{ readonly state: import('./quartet.d.ts').QuartetPartState }} QuartetCtx */
  return /** @type {QuartetPart} */ (/** @type {unknown} */ (definePart({
    name: 'quartet',
    state,
    commands: {
      setSlotKind: {
        doc: 'Change the instrument kind in one of the four Quartet slots',
        input: {
          type: 'object',
          properties: {
            slot: { type: 'integer', minimum: 0, maximum: 3 },
            kind: { enum: [...QUARTET_SLOT_KINDS] },
          },
          required: ['slot', 'kind'],
        },
        can: (/** @type {QuartetCtx} */ c, /** @type {{ slot: number; kind: QuartetSlotKind }} */ a) => {
          const slot = c.state.slots[a.slot];
          if (!slot) return `Slot ${a.slot + 1} is unavailable`;
          return slot.kind !== a.kind || `Slot ${a.slot + 1} is already ${a.kind}`;
        },
        does: (/** @type {QuartetCtx} */ c, /** @type {{ slot: number; kind: QuartetSlotKind }} */ a) => {
          const prev = c.state.slots[a.slot]?.kind ?? 'MODEL';
          const next = c.state.slots.map((s, i) => (i === a.slot ? { ...s, kind: a.kind } : s));
          return { set: { slots: next }, back: [['setSlotKind', { slot: a.slot, kind: prev }]] };
        },
      },
      muteSlot: {
        doc: 'Mute or unmute one Quartet slot',
        input: {
          type: 'object',
          properties: {
            slot: { type: 'integer', minimum: 0, maximum: 3 },
            mute: { type: 'boolean' },
          },
          required: ['slot', 'mute'],
        },
        can: (/** @type {QuartetCtx} */ c, /** @type {{ slot: number; mute: boolean }} */ a) => {
          const slot = c.state.slots[a.slot];
          if (!slot) return `Slot ${a.slot + 1} is unavailable`;
          return slot.mute !== a.mute || `Slot ${a.slot + 1} is already ${a.mute ? 'muted' : 'unmuted'}`;
        },
        does: (/** @type {QuartetCtx} */ c, /** @type {{ slot: number; mute: boolean }} */ a) => {
          const prev = c.state.slots[a.slot]?.mute ?? false;
          const next = c.state.slots.map((s, i) => (i === a.slot ? { ...s, mute: a.mute } : s));
          return { set: { slots: next }, back: [['muteSlot', { slot: a.slot, mute: prev }]] };
        },
      },
      setBlend: {
        doc: 'Move the Quartet blend position (0..4 grid along X and Y)',
        input: {
          type: 'object',
          properties: {
            x: { type: 'integer', minimum: 0, maximum: 4 },
            y: { type: 'integer', minimum: 0, maximum: 4 },
          },
          required: ['x', 'y'],
        },
        can: (/** @type {QuartetCtx} */ c, /** @type {{ x: number; y: number }} */ a) =>
          c.state.blendX !== a.x || c.state.blendY !== a.y || 'Already at that blend position',
        does: (/** @type {QuartetCtx} */ c, /** @type {{ x: number; y: number }} */ a) => ({
          set: { blendX: a.x, blendY: a.y },
          back: [['setBlend', { x: c.state.blendX, y: c.state.blendY }]],
        }),
      },
      setMacro: {
        doc: 'Set one of the four Quartet macro controls (0..4 steps)',
        input: {
          type: 'object',
          properties: {
            index: { type: 'integer', minimum: 0, maximum: 3 },
            value: { type: 'integer', minimum: 0, maximum: 4 },
          },
          required: ['index', 'value'],
        },
        can: (/** @type {QuartetCtx} */ c, /** @type {{ index: number; value: number }} */ a) => {
          if (a.index >= c.state.macros.length) return `Macro ${a.index + 1} is unavailable`;
          return c.state.macros[a.index] !== a.value || `Macro ${a.index + 1} is already ${a.value}`;
        },
        does: (/** @type {QuartetCtx} */ c, /** @type {{ index: number; value: number }} */ a) => {
          const prev = c.state.macros[a.index] ?? 0;
          const next = c.state.macros.map((v, i) => (i === a.index ? a.value : v));
          return { set: { macros: next }, back: [['setMacro', { index: a.index, value: prev }]] };
        },
      },
    },
  })));
}
