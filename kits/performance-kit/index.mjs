import '../../ui/sight-timing.js';
import { checkNotes } from '../shared/phrase.mjs';
import {
  assertSafeInteger as int,
  assertNumberInRange as range,
  assertDenseArray,
  assertFiniteNumber,
} from '../shared/validate.mjs';
import { KitTypeError } from '../shared/errors.mjs';

/** Share the sight reader's nearest-onset rule, including repeated notes. */
/** @type {typeof import('./index.d.ts').practice} */
export const practice = function (notes, bpm, mode = 'normal') {
  checkNotes(notes);
  range(bpm, 1, 400, 'bpm', 'Tempo');
  if (!['normal', 'close', 'wide'].includes(mode))
    throw new KitTypeError('UNKNOWN_VALUE', 'mode', 'Unknown timing mode.');
  const take = Reflect.get(globalThis, 'S88SightTiming').exercise(notes, mode);
  return {
    press(note, ms) {
      int(note, 0, 127, 'note', 'Key');
      assertFiniteNumber(ms, 'ms', 'Time');
      return structuredClone(take.press(note, (ms * bpm) / 60000, bpm));
    },
    result: take.result,
  };
};

/** Listen only to an already opened port. Never request device access on import. */
/** @type {typeof import('./index.d.ts').listenMidi} */
export const listenMidi = function (input, receive) {
  if (
    typeof input?.addEventListener !== 'function' ||
    typeof input.removeEventListener !== 'function' ||
    typeof receive !== 'function'
  )
    throw new KitTypeError('INVALID_TYPE', 'input', 'Provide a MIDI input and a listener.');
  const active = new Map();
  /** @param {Event} message */
  function read(message) {
    if (!('data' in message)) return;
    const { data, timeStamp } = message;
    if (!(data instanceof Uint8Array) && !Array.isArray(data)) return;
    if (!data || data.length < 3) return;
    const [status = 0, note = 0, value = 0] = data,
      channel = status & 15;
    if (status < 128 || status >= 160 || note > 127 || value > 127) return;
    const velocity = status < 144 ? 0 : value;
    const event = { note, velocity, channel, time: timeStamp };
    if (velocity) active.set(channel * 128 + note, event);
    else active.delete(channel * 128 + note);
    receive(event);
  }
  input.addEventListener('midimessage', read);
  return () => {
    input.removeEventListener('midimessage', read);
    const pending = Array.from(active.values());
    active.clear();
    for (const e of pending) receive({ ...e, velocity: 0, time: performance.now() });
  };
};
/** Estimate tempo by the median gap between taps, ignoring isolated outliers. */
/** @type {typeof import('./index.d.ts').tapTempo} */
export const tapTempo = function (times) {
  assertDenseArray(times, 'times', 'Taps');
  if (times.length < 2) throw new KitTypeError('INVALID_TYPE', 'times', 'Tap at least twice.');
  /** @type {number[]} */
  const gaps = [];
  times.forEach((ms, i) => {
    assertFiniteNumber(ms, 'times', 'Tap');
    if (i) gaps.push(range(ms - (times[i - 1] ?? 0), 1, 60000, 'gap', 'Tap interval'));
  });
  gaps.sort((a, b) => a - b);
  return 120000 / ((gaps[(gaps.length - 1) >> 1] ?? 0) + (gaps[gaps.length >> 1] ?? 0));
};
