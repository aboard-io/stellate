// Diagnostic fault and inspection types.
import type { Look, PaintName, Rule, RuleState } from './theme.js';
import { FaultError, type Fault } from '../ui/lib/command-graph/index.js';
export type { Fault };
import type { Level } from './pen.js';

/** Error thrown when an Atlas, plugin, theme, or shell fails validation. Contains all collected faults. */
export { FaultError as AtlasError };
/** Diagnostic explanation of why an item renders with its current appearance. */
export interface Inspection {
  id: string;
  kind: string;
  /** Plugin providing the kind and how it was resolved. */
  from: { plugin: string; by: 'name' | 'match' | 'nothing' };
  depth: number;
  state: readonly RuleState[];
  level: Level;
  look: Look;
  /** Matching rules in application order, listing which properties each rule contributed. */
  rules: readonly { from: string; at: number; rule: Rule; set: readonly string[] }[];
  /** Effective foreground/background contrast ratios for text drawn on this item. */
  words: readonly { ink: PaintName; on: PaintName; ratio: number; moved: boolean }[];
  faults: readonly Fault[];
}
