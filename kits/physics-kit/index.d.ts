import type { HallAcousticsInput, SeatAcousticsResult } from '../room-kit/index.js';
/** Height 0–10000 metres above the floor and upward velocity −1000 to 1000 m/s. */
export interface Body {
  height: number;
  velocity: number;
}
/** Time since start of interval in seconds. Speed immediately before contact in m/s. */
export interface Hit {
  time: number;
  speed: number;
}
/** Advance 0–10 seconds, bounce 0–1. Rebound speeds below .05 m/s settle. */
export function drop(body: Body, seconds: number, options?: { bounce?: number }): Body & { hits: Hit[] };
/** MIDI velocity 1–127 and reverberation time in seconds. Seat coordinates use RoomKit metres. */
export function impacts(
  body: Body,
  seconds: number,
  hall: HallAcousticsInput,
  seat: readonly [number, number] | readonly [number, number, number],
  bounce?: number,
): Body & { hits: (Hit & SeatAcousticsResult & { decay: number; velocity: number })[] };
