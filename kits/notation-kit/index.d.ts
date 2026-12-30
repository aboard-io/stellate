import type { Section } from '../composition-kit/index.js';
import type { PatternNote } from '../music-kit/index.js';
/** Available notation fonts by stable identifier and display name. */
export const scoreFonts: readonly { readonly id: string; readonly name: string }[];
/** Load a bundled SMuFL pack before drawing. Bravura is embedded and always available. */
export function prepareScoreFont(id: string): Promise<void>;
/** Render with the Score room engraver at 120–8192 CSS pixels, 1–400 BPM. */
export function scorePage(
  section: Section,
  options?: { width?: number; bpm?: number; font?: string },
): { abc: string; svg: string };
/** New copies of the notes sounding at a fractional sixteenth, excluding their release. */
export function activeNotes(section: Section, step: number): PatternNote[];
/** Replace one pitch at a sixteenth-note onset. Omit duration to erase. Returns a sorted copy in written pitch. */
export function editNote(
  section: Omit<Section, 'transpose'>,
  key: number,
  step: number,
  duration?: number,
): { steps: number; notes: PatternNote[] };
