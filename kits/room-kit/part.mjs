// Stellate 88 RoomKit — Native CommandKit part for editing a 3D acoustic Room.
import { definePart } from '../command-kit/index.mjs';
import { ROOM_MATERIALS } from './acoustics.mjs';
import { KitRangeError } from '../shared/errors.mjs';
import { assertDenseArray, assertFiniteNumber, assertNonEmptyString, assertRecord } from '../shared/validate.mjs';

/**
 * @typedef {import('./part.d.ts').RoomPartOptions} RoomPartOptions
 * @typedef {import('./part.d.ts').RoomPart} RoomPart
 */

const MATERIALS = Object.keys(ROOM_MATERIALS);

/**
 * Create a native CommandKit (`command-graph`) Part for configuring a 3D Room:
 * wall finish, dry/room balance, console preset, and dimensions.
 * @param {RoomPartOptions} [initial={}]
 * @returns {RoomPart}
 */
export function createRoomPart(initial = {}) {
  const safeInit = initial === undefined ? {} : assertRecord(initial, 'initial', 'Room part options');
  const consoles = safeInit['consoles'] !== undefined
    ? assertDenseArray(safeInit['consoles'], 'initial.consoles', 'Consoles').map((c, i) => assertNonEmptyString(c, `initial.consoles[${i}]`, 'Console name'))
    : ['Eight-track house', 'Small desk', 'Chamber', 'Concert hall', 'Stone church', 'Four-track cassette'];
  if (!consoles.length) {
    throw new KitRangeError('OUT_OF_RANGE', 'initial.consoles', 'Supply at least one console.');
  }
  const rawMaterial = typeof safeInit['material'] === 'string' ? safeInit['material'].toUpperCase() : 'WOOD';
  const rawDryRoom = safeInit['dryRoom'] === undefined ? 2 : assertFiniteNumber(safeInit['dryRoom'], 'initial.dryRoom', 'dryRoom');
  const rawWidth = safeInit['width'] === undefined ? 8 : assertFiniteNumber(safeInit['width'], 'initial.width', 'Room width');
  const rawDepth = safeInit['depth'] === undefined ? 6 : assertFiniteNumber(safeInit['depth'], 'initial.depth', 'Room depth');
  const rawHeight = safeInit['height'] === undefined ? 4 : assertFiniteNumber(safeInit['height'], 'initial.height', 'Room height');
  const firstConsole = consoles[0] ?? 'Small desk';
  const rawConsole = typeof safeInit['console'] === 'string' && consoles.includes(safeInit['console']) ? safeInit['console'] : firstConsole;

  const state = {
    material: MATERIALS.includes(rawMaterial) ? rawMaterial : 'WOOD',
    dryRoom: Math.max(0, Math.min(4, Math.round(rawDryRoom))),
    console: rawConsole,
    width: Math.max(4, Math.min(20, Math.round(rawWidth))),
    depth: Math.max(4, Math.min(20, Math.round(rawDepth))),
    height: Math.max(2, Math.min(12, Math.round(rawHeight))),
  };
  return /** @type {RoomPart} */ (definePart({
    name: 'room',
    state,
    commands: {
      setMaterial: {
        doc: 'Change the acoustic wall finish of the 3D Room',
        input: { type: 'object', properties: { material: { enum: MATERIALS } }, required: ['material'] },
        can: (c, a) => c.state.material !== a.material || `Room walls are already ${a.material}`,
        does: (c, a) => ({
          set: { material: a.material },
          back: [['setMaterial', { material: c.state.material }]],
        }),
      },
      setDryRoom: {
        doc: 'Adjust the DRY · ROOM blend between near mics and room stereo pair (0..4)',
        input: { type: 'object', properties: { level: { type: 'integer', minimum: 0, maximum: 4 } }, required: ['level'] },
        can: (c, a) => c.state.dryRoom !== a.level || `DRY · ROOM is already ${a.level}`,
        does: (c, a) => ({
          set: { dryRoom: a.level },
          back: [['setDryRoom', { level: c.state.dryRoom }]],
        }),
      },
      applyConsole: {
        doc: 'Apply a historical mixing console setup to the Room',
        input: { type: 'object', properties: { console: { enum: consoles } }, required: ['console'] },
        can: (c, a) => c.state.console !== a.console || `Already using console "${a.console}"`,
        does: (c, a) => ({
          set: { console: a.console },
          back: [['applyConsole', { console: c.state.console }]],
        }),
      },
      setDimensions: {
        doc: 'Resize the 3D Room in metres',
        input: {
          type: 'object',
          properties: {
            width: { type: 'integer', minimum: 4, maximum: 20 },
            depth: { type: 'integer', minimum: 4, maximum: 20 },
            height: { type: 'integer', minimum: 2, maximum: 12 },
          },
          required: ['width', 'depth', 'height'],
        },
        can: (c, a) =>
          c.state.width !== a.width || c.state.depth !== a.depth || c.state.height !== a.height || 'Room already has those dimensions',
        does: (c, a) => ({
          set: { width: a.width, depth: a.depth, height: a.height },
          back: [['setDimensions', { width: c.state.width, depth: c.state.depth, height: c.state.height }]],
        }),
      },
    },
  }));
}
