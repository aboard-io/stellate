// zoom-atlas/check: tries a theme in every way that it may be used. It needs no page.
import type { Fault } from './fault.js';
import type { Theme } from './theme.js';

export type CheckPart = 'shape' | 'reading' | 'kinds' | 'targets';
export interface Report {
  ok: boolean;
  parts: readonly { part: CheckPart; ok: boolean; tried: number; faults: readonly Fault[] }[];
}
/** `shape`: its names and rules. `reading`: words are 7 to 1 and edges 3 to 1. `kinds`: they can be told apart, by those too
 * who see fewer colors. `targets`: a name has room on a phone. Samples common depths and states in each mode */
export function check(theme: Theme | string, o?: { only?: readonly CheckPart[] }): Promise<Report>;
/** A report as text: each part, and each fault with what to write in its place */
export function tell(report: Report): string;
