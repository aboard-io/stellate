import '../../ui/os/doc/musicxml.js';
import '../../ui/os/doc/score-engrave.js';
import { readJson, isNode } from '../shared/assets.mjs';
import { KitTypeError, hostCall } from '../shared/errors.mjs';
import { Abc } from '../music-kit/index.mjs';
import { arrange } from '../composition-kit/index.mjs';
import { assertSafeInteger as int, assertNumberInRange as range, assertObject } from '../shared/validate.mjs';

// Use the workstation's SMuFL outlines and MusicXML pitch spelling on every host.
const engraver = Reflect.get(globalThis, 'S88ScoreEngrave');
/** @type {typeof import('./index.d.ts').scoreFonts} */
export const scoreFonts = Object.freeze(
  engraver.FONTS.map((/** @type {{id:string,name:string}} */ f) => Object.freeze({ id: f.id, name: f.name })),
);
/** @type {typeof import('./index.d.ts').prepareScoreFont} */
export const prepareScoreFont = async function (id) {
  if (!scoreFonts.some((f) => f.id === id))
    throw new KitTypeError('UNKNOWN_VALUE', 'font', 'Unknown score font.');
  if (engraver.hasFont(id)) return;
  const base = new URL('../../ui/fonts/smufl/', import.meta.url);
  if (isNode && base.protocol === 'file:') {
    const data = await readJson(new URL(id + '.json', base));
    if (!engraver.registerFont(id, data))
      throw new KitTypeError('INVALID_FORMAT', 'font', 'Invalid score font pack.');
  } else await hostCall('font', () => engraver.prepareFont(id, base.href));
};

/** Keep playback on the source clock even when the engraver inserts rests. */
/** @type {typeof import('./index.d.ts').scorePage} */
export const scorePage = function (section, options = {}) {
  assertObject(options, 'options', 'Score options');
  const { steps, notes } = arrange([section]);
  const width = int(options.width ?? 640, 120, 8192, 'width', 'Width');
  const bpm = int(options.bpm ?? 120, 1, 400, 'bpm', 'Tempo');
  const abc = Abc.patternToAbc({ notes, len: steps }, { bpm });
  const font = options.font ?? engraver.getFont();
  if (!engraver.hasFont(font))
    throw new KitTypeError('UNKNOWN_VALUE', 'font', 'Prepare the score font before rendering.');
  const pattern = { len: steps, notes };
  const { svg } = engraver.renderPattern({ bpm, tracks: [{ patterns: [pattern] }] }, 0, 0, { width, font });
  return { abc, svg };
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
