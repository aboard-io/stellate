// zoom-atlas/check: headless theme validation without a browser.
import type { Fault } from './fault.js';
import type { Theme } from './theme.js';

export type CheckPart = 'shape' | 'reading' | 'kinds' | 'targets';
export interface Report {
  ok: boolean;
  parts: readonly { part: CheckPart; ok: boolean; tried: number; faults: readonly Fault[] }[];
}
/** Validate a theme across four checks: `shape` (names and rules), `reading` (7:1 text and 3:1 edge contrast),
 * `kinds` (distinguishable under color-vision deficiencies), and `targets` (label room on phone widths). */
export function check(theme: Theme | string, o?: { only?: readonly CheckPart[] }): Promise<Report>;
/** Format a validation report as human-readable text with suggested fixes. */
export function tell(report: Report): string;
