// Stellate 88 SongKit — Quartet 4-instrument meta-instrument.
// A Quartet blends four instruments (MODEL, CUBE, SAMPLE, STUDIO, or VOICE) on a 2D pad
// with per-slot gain/transpose/pan/mute, optional coupling routes, and up to 4 macros.
import { definePart } from '../command-kit/index.mjs';
import { KitRangeError, KitTypeError } from '../shared/errors.mjs';
import { assertDenseArray, assertFiniteNumber, isRecord, ownProp, readFields, readOptionalFields, zeroPos } from '../shared/validate.mjs';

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
  return kind === 'MODEL' || kind === 'CUBE' || kind === 'SAMPLE' || kind === 'STUDIO' || kind === 'VOICE';
}

/**
 * Create a Quartet with four contrasting corner instruments from ui/presets/library.json.
 * Returns a fresh copy; caller inputs are never retained or mutated.
 * @param {QuartetInput} [spec={}]
 * @returns {QuartetSpec}
 */
export function createQuartet(spec = {}) {
  const rec = readOptionalFields(spec, 'spec', 'Quartet specification');
  const rawName = rec.get('name');
  if (rawName !== undefined && typeof rawName !== 'string') {
    throw new KitTypeError('INVALID_TYPE', 'spec.name', 'Quartet name must be a string.');
  }
  const name = (rawName && rawName.length ? rawName : 'Quartet').slice(0, 32);

  /** @type {readonly unknown[]} */
  let rawSlots = [];
  const slotsField = rec.get('slots');
  if (slotsField !== undefined) {
    rawSlots = assertDenseArray(slotsField, 'spec.slots', 'Quartet slots');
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
    if (raw === undefined) return { ...fallback };
    const s = readFields(raw, `spec.slots[${i}]`, `Quartet slot ${i}`);
    const kind = s.get('kind');
    if (!isSlotKind(kind)) {
      throw new KitTypeError('UNKNOWN_VALUE', `spec.slots[${i}].kind`, `Invalid Quartet slot ${i} kind: ${String(kind)}.`);
    }
    const rawRef = s.get('ref');
    if (rawRef !== undefined && typeof rawRef !== 'string') {
      throw new KitTypeError('INVALID_TYPE', `spec.slots[${i}].ref`, 'Slot ref must be a string.');
    }
    return {
      kind,
      ref: rawRef && rawRef.length ? rawRef : fallback.ref,
      gain: clampFinite(s.get('gain') ?? 1, 0, 2, `spec.slots[${i}].gain`),
      transpose: clampFinite(Math.round(assertFiniteNumber(s.get('transpose') ?? 0, `spec.slots[${i}].transpose`, 'Slot transpose')), -36, 36, `spec.slots[${i}].transpose`),
      pan: clampFinite(s.get('pan') ?? 0, -1, 1, `spec.slots[${i}].pan`),
      mute: Boolean(s.get('mute')),
    };
  });

  const blendRec = readOptionalFields(rec.get('blend'), 'spec.blend', 'Quartet blend');
  const blend = {
    x: clampFinite(blendRec.get('x') ?? 0.5, 0, 1, 'spec.blend.x'),
    y: clampFinite(blendRec.get('y') ?? 0.5, 0, 1, 'spec.blend.y'),
  };

  /** @type {Array<{ from: number; to: number; amount: number }>} */
  const coupling = [];
  const rawCoupling = rec.get('coupling');
  if (rawCoupling !== undefined) {
    const list = assertDenseArray(rawCoupling, 'spec.coupling', 'Quartet coupling');
    for (let i = 0; i < list.length; i++) {
      const c = readFields(list[i], `spec.coupling[${i}]`, `Coupling ${i}`);
      coupling.push({
        from: clampFinite(Math.round(assertFiniteNumber(c.get('from'), `spec.coupling[${i}].from`, 'Coupling source')), 0, 3, `spec.coupling[${i}].from`),
        to: clampFinite(Math.round(assertFiniteNumber(c.get('to'), `spec.coupling[${i}].to`, 'Coupling target')), 0, 3, `spec.coupling[${i}].to`),
        amount: clampFinite(c.get('amount') ?? 0, -1, 1, `spec.coupling[${i}].amount`),
      });
    }
  }

  /** @type {Array<{ name: string; value: number }>} */
  const macros = [];
  const rawMacros = rec.get('macros');
  if (rawMacros !== undefined) {
    const list = assertDenseArray(rawMacros, 'spec.macros', 'Quartet macros');
    for (let i = 0; i < Math.min(4, list.length); i++) {
      const m = readFields(list[i], `spec.macros[${i}]`, `Macro ${i}`);
      const mName = m.get('name');
      if (mName !== undefined && typeof mName !== 'string') {
        throw new KitTypeError('INVALID_TYPE', `spec.macros[${i}].name`, 'Macro name must be a string.');
      }
      macros.push({
        name: (mName && mName.length ? mName : `M${i + 1}`).slice(0, 12),
        value: clampFinite(m.get('value') ?? 0.5, 0, 1, `spec.macros[${i}].value`),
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
  const rec = readFields(quartet, 'quartet', 'Quartet');
  const blendRec = readFields(rec.get('blend'), 'quartet.blend', 'Quartet blend');
  const slots = assertDenseArray(rec.get('slots'), 'quartet.slots', 'Quartet slots');
  if (slots.length !== 4) {
    throw new KitRangeError('OUT_OF_RANGE', 'quartet.slots', 'Quartet must have exactly 4 slots.');
  }
  const bx = assertFiniteNumber(blendRec.get('x'), 'quartet.blend.x', 'Quartet blend x');
  const by = assertFiniteNumber(blendRec.get('y'), 'quartet.blend.y', 'Quartet blend y');
  const w = blendWeights(bx, by);
  return slots.map((raw, i) => {
    const slot = readFields(raw, `quartet.slots[${i}]`, `Quartet slot ${i}`);
    const kind = slot.get('kind');
    if (!isSlotKind(kind)) {
      throw new KitTypeError('UNKNOWN_VALUE', `quartet.slots[${i}].kind`, `Invalid Quartet slot ${i} kind.`);
    }
    const gain = assertFiniteNumber(slot.get('gain'), `quartet.slots[${i}].gain`, 'Slot gain');
    const pan = assertFiniteNumber(slot.get('pan'), `quartet.slots[${i}].pan`, 'Slot pan');
    const transpose = assertFiniteNumber(slot.get('transpose'), `quartet.slots[${i}].transpose`, 'Slot transpose');
    const weight = w[i] ?? 0;
    const mute = Boolean(slot.get('mute'));
    return {
      index: i,
      kind,
      ref: String(slot.get('ref') ?? ''),
      weight,
      effectiveGain: mute ? 0 : zeroPos(weight * gain),
      pan,
      transpose,
      mute,
    };
  });
}

/** @param {unknown} slots @returns {unknown[]} */
const slotList = slots => (Array.isArray(slots) ? slots : []);
/** @type {readonly import('../command-kit/index.js').Goal[]} */
export const QUARTET_GOALS = Object.freeze([
  { id: 'quartet:own', name: 'Play your own recording', words: ['sample', 'import', 'mine'],
    done: ({ quartet }) => slotList(quartet?.['slots']).some(s => isRecord(s) && ownProp(s, 'kind') === 'SAMPLE') },
  { id: 'quartet:solo', name: 'Hear one instrument alone', words: ['solo', 'isolate', 'single'],
    done: ({ quartet }) => [0, 4].includes(Number(quartet?.['blendX'])) && [0, 4].includes(Number(quartet?.['blendY'])) },
]);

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
  /** @param {unknown} raw @param {string} key @returns {number} */
  const argInt = (raw, key) => {
    const v = isRecord(raw) ? ownProp(raw, key) : undefined;
    return typeof v === 'number' ? v : 0;
  };
  /** @param {unknown} raw @param {string} key @returns {boolean} */
  const argBool = (raw, key) => isRecord(raw) && ownProp(raw, key) === true;
  /** @param {unknown} raw @returns {QuartetSlotKind} */
  const argKind = raw => {
    const v = isRecord(raw) ? ownProp(raw, 'kind') : undefined;
    return v === 'MODEL' || v === 'CUBE' || v === 'SAMPLE' || v === 'STUDIO' || v === 'VOICE' ? v : 'MODEL';
  };
  /** @typedef {{ readonly state: import('./quartet.d.ts').QuartetPartState }} QuartetCtx */
  /** @type {Record<string, import('../command-kit/index.js').Command<import('./quartet.d.ts').QuartetPartState>>} */
  const commands = {
    setSlotKind: {
      doc: 'Change the instrument kind in one of the four Quartet slots',
      label: 'Instrument',
      words: ['swap', 'replace', 'sample', 'voice', 'cube'],
      examples: QUARTET_SLOT_KINDS.map(kind => ({ say: `play a ${kind.toLowerCase()} in the second slot`, args: { slot: 1, kind } })),
      next: () => [{ command: 'setBlend', args: { x: 4, y: 0 }, why: 'Move the blend toward it to hear it' }],
      input: {
        type: 'object',
        properties: {
          slot: { type: 'integer', minimum: 0, maximum: 3 },
          kind: { enum: [...QUARTET_SLOT_KINDS] },
        },
        required: ['slot', 'kind'],
      },
      can: (/** @type {QuartetCtx} */ c, /** @type {unknown} */ a) => {
        const idx = argInt(a, 'slot');
        const kind = argKind(a);
        const slot = c.state.slots[idx];
        if (!slot) return `Slot ${idx + 1} is unavailable`;
        return slot.kind !== kind || `Slot ${idx + 1} is already ${kind}`;
      },
      does: (/** @type {QuartetCtx} */ c, /** @type {unknown} */ a) => {
        const idx = argInt(a, 'slot');
        const kind = argKind(a);
        const prev = c.state.slots[idx]?.kind ?? 'MODEL';
        const next = c.state.slots.map((s, i) => (i === idx ? { ...s, kind } : s));
        return { set: { slots: next }, back: [['setSlotKind', { slot: idx, kind: prev }]] };
      },
    },
    muteSlot: {
      doc: 'Mute or unmute one Quartet slot',
      label: 'Mute',
      words: ['silence', 'quiet'],
      examples: [{ say: 'silence the first slot', args: { slot: 0, mute: true } }, { say: 'hear it again', args: { slot: 0, mute: false } }],
      input: {
        type: 'object',
        properties: {
          slot: { type: 'integer', minimum: 0, maximum: 3 },
          mute: { type: 'boolean' },
        },
        required: ['slot', 'mute'],
      },
      can: (/** @type {QuartetCtx} */ c, /** @type {unknown} */ a) => {
        const idx = argInt(a, 'slot');
        const mute = argBool(a, 'mute');
        const slot = c.state.slots[idx];
        if (!slot) return `Slot ${idx + 1} is unavailable`;
        return slot.mute !== mute || `Slot ${idx + 1} is already ${mute ? 'muted' : 'unmuted'}`;
      },
      does: (/** @type {QuartetCtx} */ c, /** @type {unknown} */ a) => {
        const idx = argInt(a, 'slot');
        const mute = argBool(a, 'mute');
        const prev = c.state.slots[idx]?.mute ?? false;
        const next = c.state.slots.map((s, i) => (i === idx ? { ...s, mute } : s));
        return { set: { slots: next }, back: [['muteSlot', { slot: idx, mute: prev }]] };
      },
    },
    setBlend: {
      doc: 'Move the Quartet blend position (0..4 grid along X and Y)',
      label: 'Blend',
      words: ['mix', 'morph', 'between'],
      examples: [{ say: 'only the first slot', args: { x: 0, y: 0 } }, { say: 'all four alike', args: { x: 2, y: 2 } }, { say: 'only the second slot', args: { x: 4, y: 0 } }],
      input: {
        type: 'object',
        properties: {
          x: { type: 'integer', minimum: 0, maximum: 4 },
          y: { type: 'integer', minimum: 0, maximum: 4 },
        },
        required: ['x', 'y'],
      },
      can: (/** @type {QuartetCtx} */ c, /** @type {unknown} */ a) => {
        const x = argInt(a, 'x');
        const y = argInt(a, 'y');
        return c.state.blendX !== x || c.state.blendY !== y || 'Already at that blend position';
      },
      does: (/** @type {QuartetCtx} */ c, /** @type {unknown} */ a) => ({
        set: { blendX: argInt(a, 'x'), blendY: argInt(a, 'y') },
        back: [['setBlend', { x: c.state.blendX, y: c.state.blendY }]],
      }),
    },
    setMacro: {
      doc: 'Set one of the four Quartet macro controls (0..4 steps)',
      label: 'Macro',
      words: ['knob', 'tweak'],
      examples: [{ say: 'the first macro all the way up', args: { index: 0, value: 4 } }, { say: 'and off', args: { index: 0, value: 0 } }],
      input: {
        type: 'object',
        properties: {
          index: { type: 'integer', minimum: 0, maximum: 3 },
          value: { type: 'integer', minimum: 0, maximum: 4 },
        },
        required: ['index', 'value'],
      },
      can: (/** @type {QuartetCtx} */ c, /** @type {unknown} */ a) => {
        const index = argInt(a, 'index');
        const value = argInt(a, 'value');
        if (index >= c.state.macros.length) return `Macro ${index + 1} is unavailable`;
        return c.state.macros[index] !== value || `Macro ${index + 1} is already ${value}`;
      },
      does: (/** @type {QuartetCtx} */ c, /** @type {unknown} */ a) => {
        const index = argInt(a, 'index');
        const value = argInt(a, 'value');
        const prev = c.state.macros[index] ?? 0;
        const next = c.state.macros.map((v, i) => (i === index ? value : v));
        return { set: { macros: next }, back: [['setMacro', { index, value: prev }]] };
      },
    },
  };
  return definePart({ name: 'quartet', state, commands });
}
