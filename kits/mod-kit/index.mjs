// Stellate 88 ModKit — Layer 1 (MIT)
// Unified modulation: LFO shapes, mod sources, pure waveform & breakpoint lane evaluators
// (matching Synth.cpp / ui/daw-moves.js), and a native CommandKit modulation part.
import { definePart } from '../command-kit/index.mjs';
import { KitRangeError, KitTypeError } from '../shared/errors.mjs';
import { assertSafeInteger, assertDenseArray, assertFiniteNumber, assertNonEmptyString, isRecord, ownProp, readFields, readOptionalFields, zeroPos } from '../shared/validate.mjs';

/**
 * @typedef {import('./index.d.ts').LfoSpec} LfoSpec
 * @typedef {import('./index.d.ts').LanePoint} LanePoint
 * @typedef {import('./index.d.ts').ModPartOptions} ModPartOptions
 * @typedef {import('./index.d.ts').ModPart} ModPart
 */

/** @type {readonly string[]} */
export const LFO_SHAPES = Object.freeze([
  'SINE', 'TRI', 'SAW_UP', 'SAW_DOWN', 'SQUARE', 'PULSE',
  'SH', 'SMOOTH_RAND', 'STEP', 'ABS_SINE', 'EXP', 'DRAWN', 'RAND2', 'CUBE',
]);

/** @type {readonly string[]} */
export const MOD_SOURCES = Object.freeze([
  'OFF', 'MENV', 'LFO1', 'LFO2', 'GLFO', 'VEL', 'KEY', 'WHEEL',
  'RAND', 'AENV', 'LANE', 'SING', 'LFO3', 'LFO4', 'RVEL', 'PRES',
  'HAND_X', 'HAND_Y', 'HAND_PRESS', 'HAND_SPEED',
]);

const STEP_TABLE = Object.freeze([-1, 0.33, -0.33, 1, 0, -0.66, 0.66, -0.2]);
/**
 * @param {number} n
 * @param {number} k
 * @returns {number}
 */
const noise = (n, k) => {
  const x = Math.sin(n * 127.1 + k * 311.7) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
};
/**
 * @param {number} v
 * @param {number} lo
 * @param {number} hi
 * @returns {number}
 */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * Preview a waveform at a fractional cycle. Random shapes use the UI's deterministic noise.
 * @param {LfoSpec} lfo
 * @param {number} cycles
 * @returns {number}
 */
export function evaluateLfo(lfo, cycles) {
  const rec = readFields(lfo, 'lfo', 'LFO specification');
  const rawShape = rec.get('shape');
  const shape = rawShape === undefined ? 0 : assertSafeInteger(rawShape, 0, LFO_SHAPES.length - 1, 'lfo.shape', 'LFO shape');
  const uni = rec.get('uni');
  if (uni !== undefined && typeof uni !== 'boolean' && uni !== 0 && uni !== 1) {
    throw new KitTypeError('INVALID_TYPE', 'lfo.uni', 'Use true, false, 0 or 1.');
  }
  const c = assertFiniteNumber(cycles, 'cycles', 'LFO cycles');
  const n = Math.floor(c);
  const p = c - n;
  /** @type {readonly number[] | null} */
  let st = null;
  if (rec.get('steps') !== undefined) {
    assertDenseArray(lfo.steps, 'lfo.steps', 'LFO steps');
    if (lfo.steps) {
      for (let i = 0; i < lfo.steps.length; i++) {
        const v = lfo.steps[i];
        if (typeof v !== 'number' || !Number.isFinite(v)) {
          assertFiniteNumber(v, `lfo.steps[${i}]`, 'LFO step');
        }
      }
      st = lfo.steps;
    }
  }
  /** @type {number} */
  let y;
  switch (shape) {
    case 1: y = p < 0.5 ? 4 * p - 1 : 3 - 4 * p; break;
    case 2: y = 2 * p - 1; break;
    case 3: y = 1 - 2 * p; break;
    case 4: y = p < 0.5 ? 1 : -1; break;
    case 5: y = p < 51 / 256 ? 1 : -1; break;
    case 6:
    case 12: y = noise(n, shape); break;
    case 7: {
      const s = p * p * (3 - 2 * p);
      const a = noise(n, 7);
      y = a + (noise(n + 1, 7) - a) * s;
      break;
    }
    case 8: y = STEP_TABLE[Math.min(7, Math.floor(p * 8))] ?? 0; break;
    case 9: y = Math.abs(Math.sin(Math.PI * p)) * 2 - 1; break;
    case 10: y = ((Math.exp(p * 4) - 1) / (Math.exp(4) - 1)) * 2 - 1; break;
    case 11: y = st && st.length ? (st[Math.min(st.length - 1, Math.floor(p * st.length))] ?? 0) / 100 : Math.sin(p * 2 * Math.PI); break;
    default: y = Math.sin(p * 2 * Math.PI);
  }
  return zeroPos(uni ? (y + 1) / 2 : y);
}

/**
 * Evaluate a breakpoint automation lane at a bar position (supports LINEAR and HOLD segments).
 * Does not mutate `points`.
 * @param {readonly LanePoint[]} points
 * @param {number} bar
 * @returns {number}
 */
export function evaluateLane(points, bar) {
  const list = assertDenseArray(points, 'points', 'Lane points');
  const pos = assertFiniteNumber(bar, 'bar', 'Bar position');
  if (!list.length) return 0.5;
  /** @type {{ bar: number; val: number; to?: 'LINEAR' | 'HOLD' } | undefined} */
  let before;
  /** @type {{ bar: number; val: number; to?: 'LINEAR' | 'HOLD' } | undefined} */
  let after;
  for (let i = 0; i < list.length; i++) {
    const rec = readFields(list[i], `points[${i}]`, `Lane point ${i}`);
    const pBar = assertFiniteNumber(rec.get('bar'), `points[${i}].bar`, 'Point bar');
    const pVal = assertFiniteNumber(rec.get('val'), `points[${i}].val`, 'Point value');
    const rawTo = rec.get('to');
    if (rawTo !== undefined && rawTo !== 'LINEAR' && rawTo !== 'HOLD') {
      throw new KitTypeError('UNKNOWN_VALUE', `points[${i}].to`, 'Choose LINEAR or HOLD.');
    }
    /** @type {{ bar: number; val: number; to?: 'LINEAR' | 'HOLD' }} */
    const point = rawTo !== undefined ? { bar: pBar, val: pVal, to: rawTo } : { bar: pBar, val: pVal };
    if (point.bar <= pos) {
      if (!before || point.bar >= before.bar) before = point;
    } else if (!after || point.bar <= after.bar) {
      after = point;
    }
  }
  if (!before) return after ? after.val : 0.5;
  if (!after || before.to === 'HOLD') return before.val;
  const fraction = (pos - before.bar) / (after.bar - before.bar);
  return zeroPos(before.val + (after.val - before.val) * fraction);
}

/** @param {string} [name] @returns {readonly import('../command-kit/index.js').Goal[]} */
export function modGoals(name = 'mod') {
  return [
    { id: name + ':move', name: 'Make a sound move by itself', words: ['wobble', 'vibrato', 'tremolo', 'LFO'],
      done: slices => { const routes = slices[name]?.['routes']; return Array.isArray(routes) && routes.length > 0; } },
    { id: name + ':fade', name: 'Fade something in over the song', words: ['rise', 'build', 'automation', 'swell'],
      done: slices => {
        const lanes = slices[name]?.['lanes'];
        return !!lanes && typeof lanes === 'object' && Object.values(lanes).some(l => {
          const points = Array.isArray(l) ? l.filter(isRecord).map(p => Number(ownProp(p, 'val'))) : [], [first = 0] = points;
          return points.length > 1 && (points.at(-1) ?? 0) > first;
        });
      } },
  ];
}

/**
 * Create a native CommandKit modulation Part supporting wiring, unwiring, amounts, LFOs, and lane points.
 * @param {ModPartOptions} [opts={}]
 * @returns {ModPart}
 */
export function createModPart(opts = {}) {
  const safeOpts = readOptionalFields(opts, 'opts', 'Mod part options');
  const rawName = safeOpts.get('name');
  const name = rawName !== undefined ? assertNonEmptyString(rawName, 'opts.name', 'Part name') : 'mod';
  const rawSources = safeOpts.get('sources');
  const sources = rawSources !== undefined
    ? assertDenseArray(rawSources, 'opts.sources', 'Sources').map((v, i) => assertNonEmptyString(v, `opts.sources[${i}]`, 'Source'))
    : ['LFO1', 'LFO2', 'MENV', 'HAND_PRESS'];
  const rawTargets = safeOpts.get('targets');
  const targets = rawTargets !== undefined
    ? assertDenseArray(rawTargets, 'opts.targets', 'Targets').map((v, i) => assertNonEmptyString(v, `opts.targets[${i}]`, 'Target'))
    : ['cutoff', 'res', 'pan', 'level'];
  if (!sources.length || !targets.length) {
    throw new KitRangeError('OUT_OF_RANGE', !sources.length ? 'opts.sources' : 'opts.targets', 'Supply at least one source and target.');
  }
  const rawMaxField = safeOpts.get('maxRoutes');
  const rawMax = rawMaxField === undefined ? 4 : assertFiniteNumber(rawMaxField, 'opts.maxRoutes', 'maxRoutes');
  const maxRoutes = clamp(Math.round(rawMax), 1, 32);
  /** @type {Record<string, LanePoint[]>} */
  const lanes = {};
  for (const t of targets) lanes[t] = [];
  /** @type {import('./index.d.ts').ModPartState} */
  const state = {
    routes: [],
    lfos: [
      { shape: 0, rate: 50, depth: 100, uni: false },
      { shape: 1, rate: 25, depth: 50, uni: false },
    ],
    lanes,
  };

  /** @param {unknown} raw @param {string} key @returns {string} */
  const argStr = (raw, key) => {
    const v = isRecord(raw) ? ownProp(raw, key) : undefined;
    return typeof v === 'string' ? v : '';
  };
  /** @param {unknown} raw @param {string} key @returns {number} */
  const argNum = (raw, key) => {
    const v = isRecord(raw) ? ownProp(raw, key) : undefined;
    return typeof v === 'number' ? v : 0;
  };
  /** @param {unknown} raw @returns {'LINEAR' | 'HOLD'} */
  const argTo = raw => (isRecord(raw) && ownProp(raw, 'to') === 'HOLD' ? 'HOLD' : 'LINEAR');
  /** @param {unknown} raw @returns {LanePoint[]} */
  const argPoints = raw => {
    const list = isRecord(raw) ? ownProp(raw, 'points') : undefined;
    if (!Array.isArray(list)) return [];
    /** @type {LanePoint[]} */
    const out = [];
    for (const item of list) {
      if (!isRecord(item)) continue;
      const bar = ownProp(item, 'bar');
      const val = ownProp(item, 'val');
      const to = ownProp(item, 'to') === 'HOLD' ? 'HOLD' : 'LINEAR';
      if (typeof bar === 'number' && typeof val === 'number') out.push({ bar, val, to });
    }
    return out;
  };

  const src0 = sources[0] ?? '', dst0 = targets[0] ?? '';
  /** @typedef {{ readonly state: import('./index.d.ts').ModPartState }} ModCtx */
  /** @type {Record<string, import('../command-kit/index.js').Command<import('./index.d.ts').ModPartState>>} */
  const commands = {
      wire: {
        doc: 'Connect a modulation source to a target parameter',
        label: 'Connect',
        words: ['cable', 'patch', 'wobble', 'vibrato'],
        examples: [{ say: `${src0} moves ${dst0}`, args: { src: src0, dst: dst0, amt: 50 } }],
        next: (/** @type {ModCtx} */ _c, /** @type {unknown} */ a) => [{ command: 'setAmount', args: { src: argStr(a, 'src'), dst: argStr(a, 'dst') }, ask: ['amt'], why: 'Set how far it moves' }],
        input: {
          type: 'object',
          properties: {
            src: { enum: sources },
            dst: { enum: targets },
            amt: { type: 'integer', minimum: -100, maximum: 100 },
          },
          required: ['src', 'dst', 'amt'],
        },
        can: (/** @type {ModCtx} */ c, /** @type {unknown} */ a) => {
          const src = argStr(a, 'src');
          const dst = argStr(a, 'dst');
          if (c.state.routes.some(r => r.src === src && r.dst === dst)) return `${src} is already wired to ${dst}`;
          if (c.state.routes.length >= maxRoutes) return `Maximum of ${maxRoutes} modulation routes reached`;
          return true;
        },
        does: (/** @type {ModCtx} */ c, /** @type {unknown} */ a) => {
          const src = argStr(a, 'src');
          const dst = argStr(a, 'dst');
          const amt = argNum(a, 'amt');
          return {
            set: { routes: [...c.state.routes, { src, dst, amt }] },
            back: [['unwire', { src, dst }]],
          };
        },
      },
      unwire: {
        doc: 'Remove a modulation route between a source and target',
        label: 'Disconnect',
        words: ['unplug', 'delete'],
        examples: [{ say: `${src0} leaves ${dst0} alone`, args: { src: src0, dst: dst0 } }],
        input: {
          type: 'object',
          properties: {
            src: { enum: sources },
            dst: { enum: targets },
          },
          required: ['src', 'dst'],
        },
        can: (/** @type {ModCtx} */ c, /** @type {unknown} */ a) => {
          const src = argStr(a, 'src');
          const dst = argStr(a, 'dst');
          return c.state.routes.some(r => r.src === src && r.dst === dst) || `No route from ${src} to ${dst}`;
        },
        needs: (_c, /** @type {unknown} */ a) => [['wire', { src: argStr(a, 'src') || src0, dst: argStr(a, 'dst') || dst0, amt: 50 }]],
        does: (/** @type {ModCtx} */ c, /** @type {unknown} */ a) => {
          const src = argStr(a, 'src');
          const dst = argStr(a, 'dst');
          const prev = c.state.routes.find(r => r.src === src && r.dst === dst);
          return {
            set: { routes: c.state.routes.filter(r => !(r.src === src && r.dst === dst)) },
            back: prev ? [['wire', { src: prev.src, dst: prev.dst, amt: prev.amt }]] : [],
          };
        },
      },
      setAmount: {
        doc: 'Adjust the depth of an existing modulation route',
        label: 'Amount',
        words: ['more', 'less', 'invert'],
        examples: [{ say: 'all the way', args: { src: src0, dst: dst0, amt: 100 } }, { say: 'the other way up', args: { src: src0, dst: dst0, amt: -50 } }],
        needs: (/** @type {ModCtx} */ c, /** @type {unknown} */ a) => c.state.routes.some(r => r.src === argStr(a, 'src') && r.dst === argStr(a, 'dst')) ? []
          : [['wire', { src: argStr(a, 'src') || src0, dst: argStr(a, 'dst') || dst0, amt: argNum(a, 'amt') === 50 ? 25 : 50 }]],
        input: {
          type: 'object',
          properties: {
            src: { enum: sources },
            dst: { enum: targets },
            amt: { type: 'integer', minimum: -100, maximum: 100 },
          },
          required: ['src', 'dst', 'amt'],
        },
        can: (/** @type {ModCtx} */ c, /** @type {unknown} */ a) => {
          const src = argStr(a, 'src');
          const dst = argStr(a, 'dst');
          const amt = argNum(a, 'amt');
          const r = c.state.routes.find(x => x.src === src && x.dst === dst);
          if (!r) return `No route from ${src} to ${dst}`;
          return r.amt !== amt || `Route amount is already ${amt}`;
        },
        does: (/** @type {ModCtx} */ c, /** @type {unknown} */ a) => {
          const src = argStr(a, 'src');
          const dst = argStr(a, 'dst');
          const amt = argNum(a, 'amt');
          const prev = c.state.routes.find(x => x.src === src && x.dst === dst);
          return {
            set: { routes: c.state.routes.map(r => (r.src === src && r.dst === dst ? { ...r, amt } : r)) },
            back: prev ? [['setAmount', { src: prev.src, dst: prev.dst, amt: prev.amt }]] : [],
          };
        },
      },
      setLfoShape: {
        doc: 'Set the waveform shape of LFO 1 or 2',
        label: 'Shape',
        words: ['sine', 'square', 'wave'],
        examples: LFO_SHAPES.map((name, shape) => ({ say: `the first LFO as ${String(name).toLowerCase()}`, args: { index: 0, shape } })),
        input: {
          type: 'object',
          properties: {
            index: { type: 'integer', minimum: 0, maximum: 1 },
            shape: { type: 'integer', minimum: 0, maximum: LFO_SHAPES.length - 1 },
          },
          required: ['index', 'shape'],
        },
        can: (/** @type {ModCtx} */ c, /** @type {unknown} */ a) => {
          const index = argNum(a, 'index');
          const shape = argNum(a, 'shape');
          const lfo = c.state.lfos[index];
          if (!lfo) return `LFO ${index + 1} is unavailable`;
          return lfo.shape !== shape || `LFO ${index + 1} is already using that shape`;
        },
        does: (/** @type {ModCtx} */ c, /** @type {unknown} */ a) => {
          const index = argNum(a, 'index');
          const shape = argNum(a, 'shape');
          const prev = c.state.lfos[index]?.shape ?? 0;
          const next = c.state.lfos.map((l, i) => (i === index ? { ...l, shape } : l));
          return { set: { lfos: next }, back: [['setLfoShape', { index, shape: prev }]] };
        },
      },
      setLanePoint: {
        doc: 'Add or update a breakpoint in a parameter automation lane',
        label: 'Draw',
        words: ['automate', 'fade', 'curve'],
        examples: [{ say: `${dst0} starts at nothing`, args: { dst: dst0, bar: 0, val: 0 } }, { say: 'and is all the way up at bar 4', args: { dst: dst0, bar: 4, val: 100 } }],
        input: {
          type: 'object',
          properties: {
            dst: { enum: targets },
            bar: { type: 'integer', minimum: 0, maximum: 16 },
            val: { type: 'integer', minimum: 0, maximum: 100 },
            to: { enum: ['LINEAR', 'HOLD'] },
          },
          required: ['dst', 'bar', 'val'],
        },
        can: (/** @type {ModCtx} */ c, /** @type {unknown} */ a) => {
          const dst = argStr(a, 'dst');
          const bar = argNum(a, 'bar');
          const val = argNum(a, 'val');
          const to = argTo(a);
          const pts = c.state.lanes[dst] || [];
          const same = pts.find(p => p.bar === bar && p.val === clamp(val, 0, 100) && p.to === to);
          return !same || 'That lane point already matches';
        },
        does: (/** @type {ModCtx} */ c, /** @type {unknown} */ a) => {
          const dst = argStr(a, 'dst');
          const bar = argNum(a, 'bar');
          const val = argNum(a, 'val');
          const to = argTo(a);
          const prevPts = c.state.lanes[dst] || [];
          const nextPts = [...prevPts.filter(p => p.bar !== bar), { bar, val: clamp(val, 0, 100), to }].sort((x, y) => x.bar - y.bar);
          return {
            set: { lanes: { ...c.state.lanes, [dst]: nextPts } },
            back: [['restoreLane', { dst, points: prevPts.map(p => ({ bar: p.bar, val: p.val, to: p.to ?? 'LINEAR' })) }]],
          };
        },
      },
      restoreLane: {
        touch: 'inner',
        doc: 'Restore a previous automation lane',
        input: {
          type: 'object',
          properties: {
            dst: { enum: targets },
            points: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  bar: { type: 'integer', minimum: 0, maximum: 16 },
                  val: { type: 'integer', minimum: 0, maximum: 100 },
                  to: { enum: ['LINEAR', 'HOLD'] },
                },
                required: ['bar', 'val', 'to'],
              },
            },
          },
          required: ['dst', 'points'],
        },
        does: (/** @type {ModCtx} */ c, /** @type {unknown} */ a) => ({
          set: { lanes: { ...c.state.lanes, [argStr(a, 'dst')]: argPoints(a) } },
        }),
      },
    };
  return definePart({ name, state, commands });
}
