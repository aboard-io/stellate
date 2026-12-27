// What went wrong, and why a thing looks as it does. Decision 9 of docs/LIBRARY.md.
import type { Look, PaintName, Rule, RuleState } from './theme.js';
import { FaultError, type Fault } from '../ui/lib/command-graph/index.js';
export type { Fault };
import type { Level } from './pen.js';

/** What is thrown when an atlas, a plug-in, a theme or a shell cannot be made. It has all of the faults */
export { FaultError as AtlasError };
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
