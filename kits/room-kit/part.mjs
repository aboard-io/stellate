// Stellate 88 RoomKit — Native CommandKit part for editing a 3D acoustic Room.
import { definePart } from '../command-kit/index.mjs';
import { ROOM_MATERIALS } from './acoustics.mjs';
import { KitRangeError } from '../shared/errors.mjs';
import { assertDenseArray, assertFiniteNumber, assertNonEmptyString, isRecord, ownProp, readOptionalFields } from '../shared/validate.mjs';

/**
 * @typedef {import('./part.d.ts').RoomPartOptions} RoomPartOptions
 * @typedef {import('./part.d.ts').RoomPart} RoomPart
 */

const MATERIALS = Object.keys(ROOM_MATERIALS);

/** @type {readonly import('../command-kit/index.js').Goal[]} */
export const ROOM_GOALS = Object.freeze([
  { id: 'room:hall', name: 'Sound like a large hall', words: ['church', 'cathedral', 'big', 'reverb'],
    done: ({ room }) => Number(room?.['width']) >= 16 && Number(room?.['height']) >= 8 && Number(room?.['dryRoom']) >= 3 },
  { id: 'room:close', name: 'Record up close and dry', words: ['near', 'booth', 'dead'], done: ({ room }) => room?.['dryRoom'] === 0 },
]);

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
  /** @param {unknown} raw @param {string} key @returns {string} */
  const argStr = (raw, key) => {
    const v = isRecord(raw) ? ownProp(raw, key) : undefined;
    return typeof v === 'string' ? v : '';
  };
  /** @param {unknown} raw @param {string} key @param {number} fallback @returns {number} */
  const argNum = (raw, key, fallback) => {
    const v = isRecord(raw) ? ownProp(raw, key) : undefined;
    return typeof v === 'number' ? v : fallback;
  };
  /** @type {Record<string, import('../command-kit/index.js').Command<import('./part.d.ts').RoomPartState>>} */
  const commands = {
    setMaterial: {
      doc: 'Change the acoustic wall finish of the 3D Room',
      label: 'Walls',
      words: ['surface', 'echo', 'bright'],
      examples: MATERIALS.map(material => ({ say: `walls of ${material.toLowerCase()}`, args: { material } })),
      next: c => c.state.dryRoom ? [] : [{ command: 'setDryRoom', args: { level: 2 }, why: 'Only the near microphones are heard. Bring up the room to hear its walls' }],
      input: { type: 'object', properties: { material: { enum: MATERIALS } }, required: ['material'] },
      can: (c, /** @type {unknown} */ a) => {
        const material = argStr(a, 'material');
        return c.state.material !== material || `Room walls are already ${material}`;
      },
      does: (c, /** @type {unknown} */ a) => ({
        set: { material: argStr(a, 'material') },
        back: [['setMaterial', { material: c.state.material }]],
      }),
    },
    setDryRoom: {
      doc: 'Adjust the DRY · ROOM blend between near mics and room stereo pair (0..4)',
      label: 'Dry · Room',
      words: ['reverb', 'distance', 'closer', 'farther'],
      examples: [{ say: 'close and dry', args: { level: 0 } }, { say: 'all room', args: { level: 4 } }],
      input: { type: 'object', properties: { level: { type: 'integer', minimum: 0, maximum: 4 } }, required: ['level'] },
      can: (c, /** @type {unknown} */ a) => {
        const level = argNum(a, 'level', c.state.dryRoom);
        return c.state.dryRoom !== level || `DRY · ROOM is already ${level}`;
      },
      does: (c, /** @type {unknown} */ a) => ({
        set: { dryRoom: argNum(a, 'level', c.state.dryRoom) },
        back: [['setDryRoom', { level: c.state.dryRoom }]],
      }),
    },
    applyConsole: {
      doc: 'Apply a historical mixing console setup to the Room',
      label: 'Console',
      words: ['desk', 'mixer'],
      examples: consoles.map(name => ({ say: `mix on the ${name.toLowerCase()}`, args: { console: name } })),
      input: { type: 'object', properties: { console: { enum: consoles } }, required: ['console'] },
      can: (c, /** @type {unknown} */ a) => {
        const name = argStr(a, 'console');
        return c.state.console !== name || `Already using console "${name}"`;
      },
      does: (c, /** @type {unknown} */ a) => ({
        set: { console: argStr(a, 'console') },
        back: [['applyConsole', { console: c.state.console }]],
      }),
    },
    setDimensions: {
      doc: 'Resize the 3D Room in metres',
      label: 'Size',
      words: ['bigger', 'smaller', 'hall', 'booth'],
      examples: [{ say: 'a small booth', args: { width: 4, depth: 4, height: 2 } }, { say: 'a large hall', args: { width: 20, depth: 20, height: 12 } }],
      input: {
        type: 'object',
        properties: {
          width: { type: 'integer', minimum: 4, maximum: 20 },
          depth: { type: 'integer', minimum: 4, maximum: 20 },
          height: { type: 'integer', minimum: 2, maximum: 12 },
        },
        required: ['width', 'depth', 'height'],
      },
      can: (c, /** @type {unknown} */ a) => {
        const width = argNum(a, 'width', c.state.width);
        const depth = argNum(a, 'depth', c.state.depth);
        const height = argNum(a, 'height', c.state.height);
        return c.state.width !== width || c.state.depth !== depth || c.state.height !== height || 'Room already has those dimensions';
      },
      does: (c, /** @type {unknown} */ a) => ({
        set: {
          width: argNum(a, 'width', c.state.width),
          depth: argNum(a, 'depth', c.state.depth),
          height: argNum(a, 'height', c.state.height),
        },
        back: [['setDimensions', { width: c.state.width, depth: c.state.depth, height: c.state.height }]],
      }),
    },
  };
  return definePart({ name: 'room', state, commands });
}
