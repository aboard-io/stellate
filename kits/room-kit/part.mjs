// Stellate 88 RoomKit — Native CommandKit part for editing a 3D acoustic Room.
import { definePart } from '../command-kit/index.mjs';
import { ROOM_MATERIALS } from './acoustics.mjs';
import { KitRangeError } from '../shared/errors.mjs';
import { assertDenseArray, assertFiniteNumber, assertNonEmptyString, readOptionalFields } from '../shared/validate.mjs';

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
  const safeInit = readOptionalFields(initial, 'initial', 'Room part options');
  const rawConsoles = safeInit.get('consoles');
  const consoles = rawConsoles !== undefined
    ? assertDenseArray(rawConsoles, 'initial.consoles', 'Consoles').map((c, i) => assertNonEmptyString(c, `initial.consoles[${i}]`, 'Console name'))
    : ['Eight-track house', 'Small desk', 'Chamber', 'Concert hall', 'Stone church', 'Four-track cassette'];
  if (!consoles.length) {
    throw new KitRangeError('OUT_OF_RANGE', 'initial.consoles', 'Supply at least one console.');
  }
  const rawMaterialField = safeInit.get('material');
  const rawMaterial = typeof rawMaterialField === 'string' ? rawMaterialField.toUpperCase() : 'WOOD';
  const rawDryRoomField = safeInit.get('dryRoom');
  const rawWidthField = safeInit.get('width');
  const rawDepthField = safeInit.get('depth');
  const rawHeightField = safeInit.get('height');
  const rawDryRoom = rawDryRoomField === undefined ? 2 : assertFiniteNumber(rawDryRoomField, 'initial.dryRoom', 'dryRoom');
  const rawWidth = rawWidthField === undefined ? 8 : assertFiniteNumber(rawWidthField, 'initial.width', 'Room width');
  const rawDepth = rawDepthField === undefined ? 6 : assertFiniteNumber(rawDepthField, 'initial.depth', 'Room depth');
  const rawHeight = rawHeightField === undefined ? 4 : assertFiniteNumber(rawHeightField, 'initial.height', 'Room height');
  const firstConsole = consoles[0] ?? 'Small desk';
  const rawConsoleField = safeInit.get('console');
  const rawConsole = typeof rawConsoleField === 'string' && consoles.includes(rawConsoleField) ? rawConsoleField : firstConsole;

  const state = {
    material: MATERIALS.includes(rawMaterial) ? rawMaterial : 'WOOD',
    dryRoom: Math.max(0, Math.min(4, Math.round(rawDryRoom))),
    console: rawConsole,
    width: Math.max(4, Math.min(20, Math.round(rawWidth))),
    depth: Math.max(4, Math.min(20, Math.round(rawDepth))),
    height: Math.max(2, Math.min(12, Math.round(rawHeight))),
  };
  /** @type {Record<string, import('../command-kit/index.js').Command<import('./part.d.ts').RoomPartState>>} */
  const commands = {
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
  };
  return definePart({ name: 'room', state, commands });
}
