import { KitTypeError } from './errors.mjs';
import { assertDenseArray, assertObject, assertSafeInteger as int } from './validate.mjs';

/** The studio pattern clock counts sixteenths. Check before handing a phrase to a codec. */
/** @param {readonly import('../../ui/lib/music/index.js').PatternNote[]} notes */
export function checkNotes(notes, steps = 65536) {
  assertDenseArray(notes, 'notes', 'Notes');
  for (const [i, note] of notes.entries()) {
    const at = 'notes[' + i + ']';
    assertObject(note, at, 'Note');
    int(note.n, 0, 127, at + '.n', 'Pitch');
    int(note.s, 0, steps - 1, at + '.s', 'Onset');
    int(note.l, 1, steps - note.s, at + '.l', 'Duration');
    if ('w' in note && typeof note.w !== 'string')
      throw new KitTypeError('INVALID_TYPE', at + '.w', 'A lyric must be text.');
    int(note.v ?? 100, 1, 127, at + '.v', 'Velocity');
  }
}
