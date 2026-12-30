import type { Section } from '../composition-kit/index.js';
import type { PatternNote } from '../music-kit/index.js';
/** Render with MusicKit at 120–8192 CSS pixels, 1–400 BPM. */
export function scorePage(
  section: Section,
  options?: { width?: number; bpm?: number },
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
