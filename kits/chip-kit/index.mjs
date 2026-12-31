// SPDX-License-Identifier: MIT
// Optional ChipKit — retro tracker macros, chip voices, and 8-bit preset helpers.
// Kept outside the core Studio workstation surface as an opt-in SDK kit.

/** @typedef {import('./index.d.ts').ChipVoice} ChipVoice */
/** @typedef {import('./index.d.ts').ChipMacro} ChipMacro */
/** @typedef {import('./index.d.ts').ChipPatch} ChipPatch */
/** @typedef {import('./index.d.ts').ChipStart} ChipStart */

/** @type {readonly ['OFF', 'PULSE', 'TRI', 'WAVE', 'NOISE', 'BUZZ']} */
export const CHIP_VOICES = Object.freeze(/** @type {const} */ (['OFF', 'PULSE', 'TRI', 'WAVE', 'NOISE', 'BUZZ']));

/** @type {readonly ['arp', 'pitch', 'vol', 'duty', 'noise', 'cube', 'cubeY', 'cubeZ']} */
export const CHIP_MACROS = Object.freeze(/** @type {const} */ (['arp', 'pitch', 'vol', 'duty', 'noise', 'cube', 'cubeY', 'cubeZ']));

/** Default 32-step 4-bit sine wavetable used by new chip patches. */
export const DEFAULT_WRAM = Object.freeze(
  Array.from({ length: 32 }, (_, i) => Math.round(7.5 + 7.5 * Math.sin(2 * Math.PI * (i + 0.5) / 32))),
);

/**
 * Create a tracker macro sequence.
 * @param {readonly number[]} [values]
 * @param {number} [loop]
 * @param {number} [rel]
 * @param {number} [mode]
 * @returns {ChipMacro}
 */
export function createMacro(values = [], loop = -1, rel = -1, mode = 0) {
  return { v: values.slice(0, 64), loop, rel, mode };
}

/**
 * Create an empty chip extension (`patch.chip`).
 * @returns {ChipPatch}
 */
export function createChip() {
  return {
    rate: 0,
    sync: 6,
    voice: [0, 0, 0, 0],
    clock: 0,
    mix: 0,
    buzz: 0,
    ratio: 1,
    sq: 0,
    semi: 0,
    wram: [DEFAULT_WRAM.slice()],
    arp: createMacro(),
    pitch: createMacro(),
    vol: createMacro(),
    duty: createMacro(),
    noise: createMacro(),
    cube: createMacro(),
    cubeY: createMacro(),
    cubeZ: createMacro(),
  };
}

/** @type {readonly ChipStart[]} */
export const CHIP_STARTS = Object.freeze([
  Object.freeze({ name: 'MAJOR ARP', tip: 'A major chord on one voice, a note a tick', chip: { voice: [1], arp: createMacro([0, 4, 7], 0) } }),
  Object.freeze({ name: 'MINOR ARP', tip: 'A minor chord on one voice, a note a tick', chip: { voice: [1], arp: createMacro([0, 3, 7], 0) } }),
  Object.freeze({ name: 'DUTY SWEEP', tip: 'The pulse steps through its four duties and back', chip: { voice: [1], duty: createMacro([0, 0, 1, 1, 2, 2, 3, 3, 2, 2, 1, 1], 0) } }),
  Object.freeze({ name: 'PLUCK FADE', tip: 'Full, then down a step a tick, held at the release point', chip: { voice: [1], vol: createMacro([15, 13, 12, 11, 10, 9, 9, 8, 6, 4, 2, 0], -1, 6) } }),
  Object.freeze({ name: 'NOISE SNARE', tip: 'Noise, then a tone falling, in a few ticks', chip: { voice: [1], noise: createMacro([1, 1, 0, 0, 1, 0]), arp: createMacro([12, 0, -5, -9, -12, -12]), vol: createMacro([15, 13, 11, 9, 6, 3, 1, 0]) } }),
  Object.freeze({ name: 'PITCH TOM', tip: 'A triangle whose pitch falls a little more each tick', chip: { voice: [2], pitch: createMacro([0, -40, -60, -80, -100, -100, -100, -100, -100]) } }),
  Object.freeze({ name: 'BUZZ BASS', tip: 'The buzzer as the wave, a square at the note gating it', chip: { voice: [5], buzz: 0, sq: 100, ratio: 1 } }),
  Object.freeze({ name: 'WAVE BASS', tip: 'A wave drawn in 32 steps of 4 bits', chip: { voice: [3], wram: [[15, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]] } }),
  Object.freeze({ name: 'VIBRATO', tip: 'A late vibrato, up and down in cents', chip: { voice: [1], pitch: createMacro([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10, 10, 10, -10, -10, -10, -10, -10, -10, 10, 10, 10], 12) } }),
]);

/**
 * Build a fresh chip patch from one of the starter names.
 * @param {string} name
 * @returns {ChipPatch | null}
 */
export function applyChipStart(name) {
  const key = String(name || '').toUpperCase();
  const start = CHIP_STARTS.find(s => s.name === key);
  if (!start) return null;
  const base = createChip();
  const src = start.chip;
  if (src.voice) base.voice = src.voice.concat([0, 0, 0, 0]).slice(0, 4);
  if (src.buzz !== undefined) base.buzz = src.buzz;
  if (src.sq !== undefined) base.sq = src.sq;
  if (src.ratio !== undefined) base.ratio = src.ratio;
  if (src.wram) base.wram = src.wram.map(row => row.slice());
  for (const m of CHIP_MACROS) {
    const val = src[m];
    if (val) base[m] = createMacro(val.v, val.loop, val.rel, val.mode);
  }
  return base;
}
