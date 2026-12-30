import { Abc } from '../music-kit/index.mjs';
import { arrange } from '../composition-kit/index.mjs';
import { assertSafeInteger as int, assertNumberInRange as range, assertObject } from '../shared/validate.mjs';

/** Keep playback on the source clock even when the engraver inserts rests. */
/** @type {typeof import('./index.d.ts').scorePage} */
export const scorePage = function (section, options = {}) {
  assertObject(options, 'options', 'Score options');
  const { steps, notes } = arrange([section]);
  const width = int(options.width ?? 640, 120, 8192, 'width', 'Width');
  const bpm = int(options.bpm ?? 120, 1, 400, 'bpm', 'Tempo');
  const abc = Abc.patternToAbc({ notes, len: steps }, { bpm });
  return { abc, svg: Abc.engrave(abc, { width }).svg };
};
/** @type {typeof import('./index.d.ts').activeNotes} */
export const activeNotes = function (section, step) {
  const { steps, notes } = arrange([section]);
  range(step, 0, steps, 'step', 'Playhead');
  return notes.filter((n) => n.s <= step && step < n.s + n.l);
};

/** Preserve articulation and other metadata when changing a duration. */
/** @type {typeof import('./index.d.ts').editNote} */
export const editNote = function (section, key, step, duration) {
  const { steps, notes } = arrange([{ ...section, transpose: 0 }]);
  int(key, 0, 127, 'key', 'Key');
  int(step, 0, steps - 1, 'step', 'Start');
  const other = notes.filter((n) => n.s !== step || n.n !== key);
  if (duration !== undefined) {
    const l = int(duration, 1, steps - step, 'duration', 'Duration');
    other.push({ ...notes.find((n) => n.s === step && n.n === key), s: step, n: key, l });
  }
  return { steps, notes: other.sort((a, b) => a.s - b.s || a.n - b.n) };
};
