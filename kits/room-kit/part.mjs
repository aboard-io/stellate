// Stellate 88 RoomKit — Native CommandKit part for editing a 3D acoustic Room.
import { definePart } from '../command-kit/index.mjs';
import { ROOM_MATERIALS } from './acoustics.mjs';

const MATERIALS = Object.keys(ROOM_MATERIALS);

/**
 * Create a native CommandKit (`command-graph`) Part for configuring a 3D Room:
 * wall finish, dry/room balance, console preset, and dimensions.
 */
export function createRoomPart(initial = {}) {
  const consoles = initial.consoles?.slice() || ['Eight-track house', 'Small desk', 'Chamber', 'Concert hall', 'Stone church', 'Four-track cassette'];
  if (!consoles.length) throw new RangeError('Supply at least one console');
  const state = {
    material: MATERIALS.includes(String(initial.material || 'WOOD').toUpperCase()) ? String(initial.material || 'WOOD').toUpperCase() : 'WOOD',
    dryRoom: Math.max(0, Math.min(4, Math.round(initial.dryRoom ?? 2))), // 0=dry..4=room steps for exhaustive explore()
    console: consoles.includes(initial.console) ? initial.console : consoles[0],
    width: Math.max(4, Math.min(20, Math.round(initial.width ?? 8))),
    depth: Math.max(4, Math.min(20, Math.round(initial.depth ?? 6))),
    height: Math.max(2, Math.min(12, Math.round(initial.height ?? 4))),
  };
  return definePart({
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
  });
}
