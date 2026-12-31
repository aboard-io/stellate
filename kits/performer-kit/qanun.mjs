import { assertDenseArray, assertObject, assertNumberInRange as range, assertSafeInteger as int } from '../shared/validate.mjs';
import { KitTypeError } from '../shared/errors.mjs';

/** Gesture expansion changes the strokes, leaving tuning and nail contact to the track. */
/** @type {typeof import('./qanun.d.ts').qanun} */
export function qanun(notes, options) {
  assertDenseArray(notes, 'notes', 'Notes');
  assertObject(options, 'options', 'Options');
  range(options.bpm, 1, 400, 'options.bpm', 'Tempo');
  const rate = options.bpm / 15;
  /** @type {ReturnType<typeof import('./qanun.d.ts').qanun>} */
  const out = [];
  for (const [i, note] of notes.entries()) {
    const path = 'notes[' + i + ']';
    assertObject(note, path, 'Note');
    if ('o' in note && note.o !== 0)
      throw new KitTypeError('INVALID_FORMAT', path + '.o', 'Fold the offset into the onset first.');
    const {n, s, l, v = 84} = note;
    int(n, note.gesture === 'octave' ? 12 : 0, 127, path + '.n', 'Key');
    int(v, 1, 127, path + '.v', 'Velocity');
    range(s, 0, 65536, path + '.s', 'Start');
    range(l, .01, 256, path + '.l', 'Duration');
    /** @param {number} key @param {number} offset @param {number} duration @param {number} strength */
    function strike(key, offset, duration, strength) {
      out.push({n:key, s:s+offset, l:duration, v:Math.max(1,Math.round(v*strength))});
    }
    switch (note.gesture) {
      case undefined:
      case 'plain': break;
      case 'octave': {
        // The left hand sounds the lower course just before the melody.
        const delay = Math.max(.01, .032 * rate);
        if (l < 3 * delay) break;
        strike(n-12, 0, .82*l, .78);
        strike(n, delay, l-delay, 1);
        continue;
      }
      case 'turn': {
        const key = note.neighbor;
        int(key, 0, 127, path + '.neighbor', 'Neighbor key');
        if (key === n)
          throw new KitTypeError('INVALID_FORMAT', path + '.neighbor', 'Choose a different course for the turn.');
        const dt = Math.max(.012, Math.min(l*.26, rate*.093));
        if (l < 3*dt || l < .19*rate) break;
        strike(n, 0, dt, .93);
        strike(key, dt, dt*.87, .69);
        strike(n, dt*1.87, l-dt*1.87, 1);
        continue;
      }
      case 'roll': {
        // About ten strokes per second. Reserve extra time for the last
        // pluck to ring and keep an odd count so the leading hand lands.
        const count = Math.min(127, 2*Math.round(l*5/rate)-1);
        if (count < 3 || l < (count+1)*.01) break;
        const dt = l/(count+1);
        for (let j=0; j<count; j++) {
          const arc = Math.sin(Math.PI*j/(count-1));
          const strength = j===0 ? 1 : j===count-1 ? .85 : .67+.16*arc-(j%2)*.10;
          strike(n, j*dt, j===count-1 ? l-j*dt : dt, strength);
        }
        continue;
      }
      default: throw new KitTypeError('UNKNOWN_VALUE', path+'.gesture', 'Unknown qanun gesture.');
    }
    strike(n, 0, l, 1);
  }
  return out.sort((a,b)=>a.s-b.s);
}
