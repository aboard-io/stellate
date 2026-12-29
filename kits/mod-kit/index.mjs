// Stellate 88 ModKit — Layer 1 (MIT)
// Unified modulation: LFO shapes, mod sources, pure waveform & breakpoint lane evaluators
// (matching Synth.cpp / ui/daw-moves.js), and a native CommandKit modulation part.
import { definePart } from '../command-kit/index.mjs';

export const LFO_SHAPES = Object.freeze([
  'SINE', 'TRI', 'SAW_UP', 'SAW_DOWN', 'SQUARE', 'PULSE',
  'SH', 'SMOOTH_RAND', 'STEP', 'ABS_SINE', 'EXP', 'DRAWN', 'RAND2', 'CUBE',
]);

export const MOD_SOURCES = Object.freeze([
  'OFF', 'MENV', 'LFO1', 'LFO2', 'GLFO', 'VEL', 'KEY', 'WHEEL',
  'RAND', 'AENV', 'LANE', 'SING', 'LFO3', 'LFO4', 'RVEL', 'PRES',
  'HAND_X', 'HAND_Y', 'HAND_PRESS', 'HAND_SPEED',
]);

const STEP_TABLE = [-1, 0.33, -0.33, 1, 0, -0.66, 0.66, -0.2];
const noise = (n, k) => {
  const x = Math.sin(n * 127.1 + k * 311.7) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
};
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * Preview a waveform at a fractional cycle. Random shapes use the UI's deterministic noise.
 * @param {{ shape?: number, uni?: boolean | number, steps?: number[] }} lfo
 * @param {number} cycles
 */
export function evaluateLfo(lfo, cycles) {
  const shape = Number(lfo?.shape || 0);
  const c = Number(cycles || 0);
  const n = Math.floor(c);
  const p = c - n;
  const st = Array.isArray(lfo?.steps) ? lfo.steps : null;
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
    case 8: y = STEP_TABLE[Math.min(7, Math.floor(p * 8))]; break;
    case 9: y = Math.abs(Math.sin(Math.PI * p)) * 2 - 1; break;
    case 10: y = ((Math.exp(p * 4) - 1) / (Math.exp(4) - 1)) * 2 - 1; break;
    case 11: y = st?.length ? st[Math.min(st.length - 1, Math.floor(p * st.length))] / 100 : Math.sin(p * 2 * Math.PI); break;
    default: y = Math.sin(p * 2 * Math.PI);
  }
  return lfo?.uni ? (y + 1) / 2 : y;
}

/**
 * Evaluate a breakpoint automation lane at a bar position (supports LINEAR and HOLD segments).
 * @param {Array<{ bar: number, val: number, to?: 'LINEAR' | 'HOLD' }>} points
 * @param {number} bar
 */
export function evaluateLane(points, bar) {
  if (!Array.isArray(points) || !points.length) return 0.5;
  // Find the enclosing segment in one pass, even for unsorted points.
  // A later point at the same bar replaces an earlier one.
  let before;
  let after;
  for (const point of points) {
    if (point.bar <= bar) {
      if (!before || point.bar >= before.bar) before = point;
    } else if (!after || point.bar <= after.bar) {
      after = point;
    }
  }
  if (!before) return after.val;
  if (!after || before.to === 'HOLD') return before.val;
  const fraction = (bar - before.bar) / (after.bar - before.bar);
  return before.val + (after.val - before.val) * fraction;
}

/**
 * Create a native CommandKit modulation Part supporting wiring, unwiring, amounts, LFOs, and lane points.
 * @param {{ name?: string, sources?: string[], targets?: string[], maxRoutes?: number }} [opts]
 */
export function createModPart(opts = {}) {
  const name = opts.name || 'mod';
  const sources = opts.sources?.slice() || ['LFO1', 'LFO2', 'MENV', 'HAND_PRESS'];
  const targets = opts.targets?.slice() || ['cutoff', 'res', 'pan', 'level'];
  if (!sources.length || !targets.length) throw new RangeError('Supply at least one source and target');
  if (!Number.isFinite(opts.maxRoutes ?? 4)) throw new RangeError('maxRoutes must be finite');
  const maxRoutes = clamp(Math.round(opts.maxRoutes ?? 4), 1, 32);
  const state = {
    routes: /** @type {Array<{ src: string, dst: string, amt: number }>} */ ([]),
    lfos: [
      { shape: 0, rate: 50, depth: 100, uni: false },
      { shape: 1, rate: 25, depth: 50, uni: false },
    ],
    lanes: /** @type {Record<string, Array<{ bar: number, val: number, to: 'LINEAR' | 'HOLD' }>>} */ (Object.fromEntries(targets.map(t => [t, []]))),
  };

  return definePart({
    name,
    state,
    commands: {
      wire: {
        doc: 'Connect a modulation source to a target parameter',
        input: {
          type: 'object',
          properties: {
            src: { enum: sources },
            dst: { enum: targets },
            amt: { type: 'integer', minimum: -100, maximum: 100 },
          },
          required: ['src', 'dst', 'amt'],
        },
        can: (c, a) => {
          if (c.state.routes.some(r => r.src === a.src && r.dst === a.dst)) return `${a.src} is already wired to ${a.dst}`;
          if (c.state.routes.length >= maxRoutes) return `Maximum of ${maxRoutes} modulation routes reached`;
          return true;
        },
        does: (c, a) => ({
          set: { routes: [...c.state.routes, { src: a.src, dst: a.dst, amt: a.amt }] },
          back: [['unwire', { src: a.src, dst: a.dst }]],
        }),
      },
      unwire: {
        doc: 'Remove a modulation route between a source and target',
        input: {
          type: 'object',
          properties: {
            src: { enum: sources },
            dst: { enum: targets },
          },
          required: ['src', 'dst'],
        },
        can: (c, a) => c.state.routes.some(r => r.src === a.src && r.dst === a.dst) || `No route from ${a.src} to ${a.dst}`,
        needs: (_c, a) => [['wire', { src: a?.src || sources[0], dst: a?.dst || targets[0], amt: 50 }]],
        does: (c, a) => {
          const prev = c.state.routes.find(r => r.src === a.src && r.dst === a.dst);
          return {
            set: { routes: c.state.routes.filter(r => !(r.src === a.src && r.dst === a.dst)) },
            back: [['wire', { src: prev.src, dst: prev.dst, amt: prev.amt }]],
          };
        },
      },
      setAmount: {
        doc: 'Adjust the depth of an existing modulation route',
        input: {
          type: 'object',
          properties: {
            src: { enum: sources },
            dst: { enum: targets },
            amt: { type: 'integer', minimum: -100, maximum: 100 },
          },
          required: ['src', 'dst', 'amt'],
        },
        can: (c, a) => {
          const r = c.state.routes.find(x => x.src === a.src && x.dst === a.dst);
          if (!r) return `No route from ${a.src} to ${a.dst}`;
          return r.amt !== a.amt || `Route amount is already ${a.amt}`;
        },
        does: (c, a) => {
          const prev = c.state.routes.find(x => x.src === a.src && x.dst === a.dst);
          return {
            set: { routes: c.state.routes.map(r => (r.src === a.src && r.dst === a.dst ? { ...r, amt: a.amt } : r)) },
            back: [['setAmount', { src: prev.src, dst: prev.dst, amt: prev.amt }]],
          };
        },
      },
      setLfoShape: {
        doc: 'Set the waveform shape of LFO 1 or 2',
        input: {
          type: 'object',
          properties: {
            index: { type: 'integer', minimum: 0, maximum: 1 },
            shape: { type: 'integer', minimum: 0, maximum: LFO_SHAPES.length - 1 },
          },
          required: ['index', 'shape'],
        },
        can: (c, a) => c.state.lfos[a.index].shape !== a.shape || `LFO ${a.index + 1} is already using that shape`,
        does: (c, a) => {
          const prev = c.state.lfos[a.index].shape;
          const next = c.state.lfos.map((l, i) => (i === a.index ? { ...l, shape: a.shape } : l));
          return { set: { lfos: next }, back: [['setLfoShape', { index: a.index, shape: prev }]] };
        },
      },
      setLanePoint: {
        doc: 'Add or update a breakpoint in a parameter automation lane',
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
        can: (c, a) => {
          const pts = c.state.lanes[a.dst] || [];
          const same = pts.find(p => p.bar === a.bar && p.val === clamp(a.val, 0, 100) && p.to === (a.to || 'LINEAR'));
          return !same || 'That lane point already matches';
        },
        does: (c, a) => {
          const prevPts = c.state.lanes[a.dst] || [];
          const nextPts = [...prevPts.filter(p => p.bar !== a.bar), { bar: a.bar, val: clamp(a.val, 0, 100), to: a.to || 'LINEAR' }].sort((x, y) => x.bar - y.bar);
          return {
            set: { lanes: { ...c.state.lanes, [a.dst]: nextPts } },
            back: [['restoreLane', { dst: a.dst, points: prevPts }]],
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
        does: (c, a) => ({ set: { lanes: { ...c.state.lanes, [a.dst]: a.points } } }),
      },
    },
  });
}
