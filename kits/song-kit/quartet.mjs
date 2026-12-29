// Stellate 88 SongKit — Quartet 4-instrument meta-instrument (replaces Neuron).
// A Quartet blends four instruments (MODEL, CUBE, SAMPLE, VOICE, or RACK) on a 2D pad
// with per-slot gain/transpose/pan/mute, optional coupling routes, and up to 4 macros.
import { definePart } from '../command-kit/index.mjs';

export const SOUND_KINDS = Object.freeze(['MODEL', 'QUARTET', 'CUBE', 'SAMPLE', 'AUDIO', 'STUDIO', 'VOICE']);
export const QUARTET_SLOT_KINDS = Object.freeze(['MODEL', 'CUBE', 'SAMPLE', 'STUDIO', 'VOICE']);

function clamp(value, lo, hi) {
  if (!Number.isFinite(value)) throw new RangeError('Quartet settings must be finite numbers');
  return Math.max(lo, Math.min(hi, value));
}

/** Create a Quartet with four contrasting corner instruments from ui/presets/library.json. */
export function createQuartet(spec = {}) {
  const name = String(spec.name || 'Quartet').slice(0, 32);
  const rawSlots = Array.isArray(spec.slots) ? spec.slots : [];
  if (rawSlots.length && rawSlots.length !== 4) {
    throw new RangeError('Quartet requires exactly 4 slots (A, B, C, D)');
  }
  const defaults = [
    { kind: 'MODEL', ref: 'patches:grand-piano-model', gain: 1, transpose: 0, pan: -0.35, mute: false },
    { kind: 'MODEL', ref: 'patches:cello-model', gain: 1, transpose: 0, pan: 0.35, mute: false },
    { kind: 'CUBE', ref: 'waves:basic-shapes', gain: 1, transpose: 0, pan: -0.15, mute: false },
    { kind: 'VOICE', ref: 'patches:tenor-duet-sung', gain: 1, transpose: 0, pan: 0.15, mute: false },
  ];
  const slots = defaults.map((fallback, i) => {
    const s = rawSlots[i] || fallback;
    if (!QUARTET_SLOT_KINDS.includes(s.kind)) {
      throw new TypeError(`Invalid Quartet slot ${i} kind: ${s.kind}`);
    }
    return {
      kind: s.kind,
      ref: String(s.ref || fallback.ref),
      gain: clamp(Number(s.gain ?? 1), 0, 2),
      transpose: clamp(Math.round(Number(s.transpose ?? 0)), -36, 36),
      pan: clamp(Number(s.pan ?? 0), -1, 1),
      mute: !!s.mute,
    };
  });
  const blend = {
    x: clamp(Number(spec.blend?.x ?? 0.5), 0, 1),
    y: clamp(Number(spec.blend?.y ?? 0.5), 0, 1),
  };
  const coupling = Array.isArray(spec.coupling)
    ? spec.coupling.map(c => ({
        from: clamp(Math.round(Number(c.from)), 0, 3),
        to: clamp(Math.round(Number(c.to)), 0, 3),
        amount: clamp(Number(c.amount ?? 0), -1, 1),
      }))
    : [];
  const macros = Array.isArray(spec.macros)
    ? spec.macros.slice(0, 4).map((m, i) => ({
        name: String(m.name || `M${i + 1}`).slice(0, 12),
        value: clamp(Number(m.value ?? 0.5), 0, 1),
      }))
    : [
        { name: 'BLEND X', value: blend.x },
        { name: 'BLEND Y', value: blend.y },
        { name: 'COUPLE', value: 0 },
        { name: 'BODY', value: 0.5 },
      ];
  return { name, slots, blend, coupling, macros };
}

/**
 * Bilinear 4-corner weights for Quartet pad coordinates (x, y in 0..1).
 * Sums to one within floating-point precision across [A (0,0), B (1,0), C (0,1), D (1,1)].
 */
export function blendWeights(x, y) {
  const cx = clamp(Number(x), 0, 1);
  const cy = clamp(Number(y), 0, 1);
  return [(1 - cx) * (1 - cy), cx * (1 - cy), (1 - cx) * cy, cx * cy];
}

/** Evaluate effective per-slot mix gains taking mute and blend position into account. */
export function evaluateQuartetMix(quartet) {
  const w = blendWeights(quartet.blend.x, quartet.blend.y);
  return quartet.slots.map((slot, i) => ({
    index: i,
    kind: slot.kind,
    ref: slot.ref,
    weight: w[i],
    effectiveGain: slot.mute ? 0 : w[i] * slot.gain,
    pan: slot.pan,
    transpose: slot.transpose,
    mute: slot.mute,
  }));
}

/**
 * Create a native command-graph Part controlling a Quartet's 4 slots, blend position, mute, and macros.
 * Uses bounded integers/enums so command-graph explore() can exhaustively verify reachable states.
 */
export function createQuartetPart(initial) {
  const base = createQuartet(initial);
  const state = {
    name: base.name,
    slots: base.slots,
    blendX: Math.round(base.blend.x * 4), // 0..4 quarter-pad steps for exhaustive verification
    blendY: Math.round(base.blend.y * 4),
    macros: base.macros.map(m => Math.round(m.value * 4)),
  };
  return definePart({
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
        can: (c, a) => c.state.slots[a.slot].kind !== a.kind || `Slot ${a.slot + 1} is already ${a.kind}`,
        does: (c, a) => {
          const prev = c.state.slots[a.slot].kind;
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
        can: (c, a) => c.state.slots[a.slot].mute !== a.mute || `Slot ${a.slot + 1} is already ${a.mute ? 'muted' : 'unmuted'}`,
        does: (c, a) => {
          const prev = c.state.slots[a.slot].mute;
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
        can: (c, a) => c.state.blendX !== a.x || c.state.blendY !== a.y || 'Already at that blend position',
        does: (c, a) => ({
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
        can: (c, a) => {
          if (a.index >= c.state.macros.length) return `Macro ${a.index + 1} is unavailable`;
          return c.state.macros[a.index] !== a.value || `Macro ${a.index + 1} is already ${a.value}`;
        },
        does: (c, a) => {
          const prev = c.state.macros[a.index];
          const next = c.state.macros.map((v, i) => (i === a.index ? a.value : v));
          return { set: { macros: next }, back: [['setMacro', { index: a.index, value: prev }]] };
        },
      },
    },
  });
}
