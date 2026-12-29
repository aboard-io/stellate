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

// Reuse the workstation's scientific pitch spelling and accidentals (Phrase, MIT).
import { Phrase } from '../../ui/lib/music/index.mjs';

function midiNumber(value) {
  if (!Number.isFinite(value) || value < 0 || value > 127) {
    throw new RangeError(`MIDI note must be in 0..127, received ${value}`);
  }
  return value;
}

/** Round a MIDI note to the nearest semitone and spell it with sharps, e.g. C#4. */
export function midiToName(midi) {
  return Phrase.name(Math.round(midiNumber(midi))).toUpperCase();
}

/** Parse a pitch with an octave, including Unicode accidentals. Reject notes outside MIDI. */
export function nameToMidi(name) {
  if (typeof name === 'number') return midiNumber(name);
  const pitch = Phrase.pitch(name);
  if (pitch == null) throw new RangeError(`Invalid pitch name: ${name}`);
  return pitch;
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
  if (!Number.isFinite(grid) || grid <= 0) throw new RangeError('Grid must be positive and finite');
  return (notes || []).map(note => ({
    ...note,
    s: Math.round(note.s / grid) * grid,
  }));
}
