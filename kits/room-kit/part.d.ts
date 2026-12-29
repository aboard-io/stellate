import type { Command } from '../command-kit/index.js';

/** Create undoable room settings. Dimensions are in metres. The mix runs from 0 (dry) to 4 (room). */
export declare function createRoomPart(initial?: {
  material?: string;
  dryRoom?: number;
  console?: string;
  consoles?: string[];
  width?: number;
  depth?: number;
  height?: number;
}): { name: string; state: { material: string; dryRoom: number; console: string; width: number; depth: number; height: number }; commands: Record<string, Command> };
