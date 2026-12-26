// What went wrong, and why a thing looks as it does. Decision 9 of docs/LIBRARY.md.
import type { Look, PaintName, Rule, RuleState } from './theme.js';
import type { Level } from './pen.js';

/** Every fault says what, where, and how to put it right */
export interface Fault {
  /** a short name that never changes, such as `pen.option`, `theme.contrast`, `command.throws` */
  code: string;
  /** the place in what was written: `acme/service kinds.service.draw.face` */
  at: string;
  found: string;
  wanted: string;
  /** what to write in its place */
  repair: string;
  /** the thing it happened to */
  thing?: string;
  /** what was thrown, when something was */
  cause?: unknown;
}
/** What is thrown when an atlas, a plug-in, a theme or a shell cannot be made. It has all of the faults */
export class AtlasError extends Error {
  constructor(faults: readonly Fault[]);
  readonly faults: readonly Fault[];
}
/** Why a thing looks as it does */
export interface Inspection {
  id: string;
  kind: string;
  /** the plug-in that the kind is from, and whether it was named or matched */
  from: { plugin: string; by: 'name' | 'match' | 'nothing' };
  depth: number;
  state: readonly RuleState[];
  level: Level;
  look: Look;
  /** the rules that fit, in order, each with what it set that no later one did */
  rules: readonly { from: string; at: number; rule: Rule; set: readonly string[] }[];
  /** the words in it, on what is really under them */
  words: readonly { ink: PaintName; on: PaintName; ratio: number; moved: boolean }[];
  faults: readonly Fault[];
}
