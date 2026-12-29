// Units erase to numbers. Validate once where a value enters the SDK.
import { KitRangeError } from './errors.mjs';
import { assertFiniteNumber, assertSafeInteger } from './validate.mjs';

/**
 * @template {string} Name
 * @param {Name} name
 * @param {'positive'|'nonnegative'|'midi'|'index'|'finite'} rule
 */
function unit(name, rule) {
  /**
   * @param {number} n
   * @returns {n is import('./units.d.ts').UnitBrand<number, Name>}
   */
  function valid(n) {
    if (rule === 'index' || rule === 'midi') {
      assertSafeInteger(n, 0, rule === 'midi' ? 127 : Number.MAX_SAFE_INTEGER, name, name);
    }
    if (rule === 'positive') return n > 0;
    if (rule === 'nonnegative') return n >= 0;
    return true;
  }

  /** @param {import('./units.d.ts').Scalar} value */
  return value => {
    const n = assertFiniteNumber(value, name, name);
    if (!valid(n)) {
      throw new KitRangeError('OUT_OF_RANGE', name, name + ' must be ' + rule + '.');
    }
    return n;
  };
}

export const hz = unit('Hz', 'positive');
export const seconds = unit('Seconds', 'nonnegative');
export const metres = unit('Metres', 'nonnegative');
export const midiNote = unit('MidiNoteNumber', 'midi');
export const sampleFrame = unit('SampleFrame', 'index');
export const trackIndex = unit('TrackIndex', 'index');
export const step = unit('Step', 'index');
export const bar = unit('Bar', 'finite');
export const linearGain = unit('LinearGain', 'nonnegative');
export const decibels = unit('Decibels', 'finite');
export const cents = unit('Cents', 'finite');
export const beat = unit('Beat', 'finite');
export const patternId = unit('PatternId', 'index');
export const tick = unit('Tick', 'index');
export const storedPitch = unit('StoredPitch', 'finite');
export const heardPitch = unit('HeardPitch', 'finite');
