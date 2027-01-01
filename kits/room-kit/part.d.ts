import type { Command, Goal } from '../command-kit/index.js';

/** Initial room settings passed to createRoomPart. */
export interface RoomPartOptions {
  readonly material?: string;
  readonly dryRoom?: number;
  readonly console?: string;
  readonly consoles?: readonly string[];
  readonly width?: number;
  readonly depth?: number;
  readonly height?: number;
}

/** State managed by createRoomPart. */
export interface RoomPartState {
  material: string;
  dryRoom: number;
  console: string;
  width: number;
  depth: number;
  height: number;
}

/** Command-graph part returned by createRoomPart. */
export interface RoomPart {
  name: string;
  state: RoomPartState;
  commands: Record<string, Command<RoomPartState>>;
}

/** What people come to the room to do, for `matchGoals` and `goalPaths`. */
export declare const ROOM_GOALS: readonly Goal[];

/** Create undoable room settings. Dimensions are in metres. The mix runs from 0 (dry) to 4 (room). */
export declare function createRoomPart(initial?: RoomPartOptions): RoomPart;
