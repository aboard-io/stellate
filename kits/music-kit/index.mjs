// Stellate 88 MusicKit — Layer 0 (MIT)
// Pure music theory, counterpoint, harmony, Euclidean rhythms, ABC notation, and automata.
// Zero DOM, zero audio-engine dependency.
export {
  Chords,
  Phrase,
  Counterpoint,
  Harmony,
  Bass,
  Drums,
  Rhythm,
  Abc,
  Automata,
} from '../../ui/lib/music/index.mjs';

const NOTE_LETTERS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const LETTER_TO_PC = /** @type {Record<string, number>} */ ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 });

/** Convert a MIDI note number (0..127) to scientific pitch notation (e.g. 60 -> "C4"). */
export function midiToName(midi) {
  const n = Math.round(Number(midi));
  return `${NOTE_LETTERS[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}`;
}

/** Convert scientific pitch notation (e.g. "C4", "Eb3", "F#5") to a MIDI note number. */
export function nameToMidi(name) {
  if (typeof name === 'number') return name;
  const m = /^([A-Ga-g])([#b♯♭]?)(-?\d+)$/.exec(String(name).trim());
  if (!m) throw new RangeError(`Invalid pitch name: ${name}`);
  const base = LETTER_TO_PC[m[1].toUpperCase()];
  const acc = m[2] === '#' || m[2] === '♯' ? 1 : m[2] === 'b' || m[2] === '♭' ? -1 : 0;
  return (Number(m[3]) + 1) * 12 + base + acc;
}

/** Transpose a list of note objects ({ s, n, l, v }) by semitones, clamped to 0..127. */
export function transposeNotes(notes, semitones) {
  const d = Math.round(Number(semitones) || 0);
  return (notes || []).map(note => ({
    ...note,
    n: Math.max(0, Math.min(127, Math.round(note.n + d))),
  }));
}

/** Quantize note start times (s) to a step grid (e.g. grid=4 for quarter-note steps in 16th-note patterns). */
export function quantizeNotes(notes, grid = 1) {
  const g = Math.max(1e-6, Number(grid) || 1);
  return (notes || []).map(note => ({
    ...note,
    s: Math.round(note.s / g) * g,
  }));
}
