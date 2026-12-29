// Stellate 88 MusicKit — Layer 0 (MIT)
// Pure music theory, counterpoint, harmony, Euclidean rhythms, ABC notation, and automata.
// Zero DOM, zero audio-engine dependency.
import { Phrase } from '../../ui/lib/music/index.mjs';
import { KitRangeError, KitTypeError } from '../shared/errors.mjs';
import { assertDenseArray, assertFiniteNumber, assertRecord, zeroPos } from '../shared/validate.mjs';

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

/** @typedef {import('./index.d.ts').MidiNote} MidiNote */

/**
 * Validate a finite MIDI note in 0..127.
 * @param {unknown} value
 * @param {string} path
 * @returns {number}
 */
function midiNumber(value, path) {
  const n = assertFiniteNumber(value, path, 'MIDI note');
  if (n < 0 || n > 127) {
    throw new KitRangeError('OUT_OF_RANGE', path, `MIDI note must be in 0..127, received ${n}.`);
  }
  return n;
}

/**
 * Validate a single MidiNote record at a list index.
 * @template {MidiNote} T
 * @param {T | undefined} item
 * @param {number} index
 * @returns {T}
 */
function copyNote(item, index) {
  const path = `notes[${index}]`;
  if (!item) throw new KitTypeError('INVALID_TYPE', path, 'Expected a note.');
  assertRecord(item, path, 'Note');
  const note = { ...item };
  assertFiniteNumber(note.s, path + '.s', 'Note start');
  midiNumber(note.n, path + '.n');
  assertFiniteNumber(note.l, path + '.l', 'Note length');
  if (note.v !== undefined) midiNumber(note.v, path + '.v');
  return note;
}

/**
 * Round a MIDI note to the nearest semitone and spell it with sharps, e.g. C#4.
 * @param {number} midi
 * @returns {string}
 */
export function midiToName(midi) {
  return Phrase.name(Math.round(midiNumber(midi, 'midi'))).toUpperCase();
}

/**
 * Parse a pitch with an octave, including Unicode accidentals. Reject notes outside MIDI.
 * @param {string | number} name
 * @returns {number}
 */
export function nameToMidi(name) {
  if (typeof name === 'number') return midiNumber(name, 'name');
  if (typeof name !== 'string' || !name.trim()) {
    throw new KitTypeError('INVALID_TYPE', 'name', 'Pitch name must be a non-empty string or MIDI number.');
  }
  const pitch = Phrase.pitch(name);
  if (pitch == null) {
    throw new KitRangeError('INVALID_FORMAT', 'name', `Invalid pitch name: ${name}.`);
  }
  return pitch;
}

/**
 * Copy and transpose a list of note objects ({ s, n, l, v }) by whole semitones, clamped to 0..127.
 * Caller objects are never mutated; returns a fresh array of shallow copies.
 * @template {MidiNote} T
 * @param {readonly T[]} notes
 * @param {number} semitones
 * @returns {import('./index.d.ts').Transposed<T>[]}
 */
export function transposeNotes(notes, semitones) {
  assertDenseArray(notes, 'notes', 'Notes');
  const d = Math.round(assertFiniteNumber(semitones, 'semitones', 'Semitones'));
  if (!Number.isSafeInteger(d)) {
    throw new KitRangeError('OUT_OF_RANGE', 'semitones', 'Semitones must be within safe integer range.');
  }
  const out = [];
  for (let i = 0; i < notes.length; i++) {
    const note = copyNote(notes[i], i);
    const shifted = Math.max(0, Math.min(127, Math.round(note.n + d)));
    out.push({ ...note, n: zeroPos(shifted) });
  }
  return out;
}

/**
 * Copy and quantize note start times (s) to a step grid (e.g. grid=4 for quarter-note steps).
 * Caller objects are never mutated; returns a fresh array of shallow copies.
 * @template {MidiNote} T
 * @param {readonly T[]} notes
 * @param {number} [grid=1]
 * @returns {import('./index.d.ts').Quantized<T>[]}
 */
export function quantizeNotes(notes, grid = 1) {
  assertDenseArray(notes, 'notes', 'Notes');
  const step = assertFiniteNumber(grid, 'grid', 'Grid');
  if (step <= 0 || step > Number.MAX_SAFE_INTEGER) {
    throw new KitRangeError('OUT_OF_RANGE', 'grid', 'Grid must be positive and within safe numeric range.');
  }
  const out = [];
  for (let i = 0; i < notes.length; i++) {
    const note = copyNote(notes[i], i);
    const snapped = zeroPos(Math.round(note.s / step) * step);
    assertFiniteNumber(snapped, `notes[${i}].s`, 'Quantized start');
    out.push({ ...note, s: snapped });
  }
  return out;
}
