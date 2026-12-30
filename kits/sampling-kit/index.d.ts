/** Capacity 1–16777216 mono frames. write copies and reports accepted frames. finish closes once. */
export function recorder(capacity: number): { write(input: Float32Array): number; finish(): Float32Array };
/** Return a copy of the nonempty interval [start,end) in frames. */
export function slice(input: Float32Array, start: number, end: number): Float32Array;
/** MIDI note and root in 0–127. Returns interpolated mono PCM at the source rate, at most 16777216 frames. */
export function playSample(
  input: Float32Array,
  options: { note: number; root: number; frames?: number; loop?: boolean },
): Float32Array;
/** Map a sample to an inclusive range of MIDI keys and velocities. */
export interface SampleZone {
  /** Root key, inclusive key limits and optional inclusive velocity limits. MIDI keys 0–127, velocities 1–127. */
  root: number;
  low: number;
  high: number;
  soft?: number;
  loud?: number;
}
/** Return a matching borrowed zone, preferring the nearest root then declaration order. Null for a gap. */
export function zoneFor<T extends SampleZone>(zones: readonly T[], note: number, velocity?: number): T | null;
