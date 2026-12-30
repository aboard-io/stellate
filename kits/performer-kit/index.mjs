import { assertDenseArray, assertObject, assertNumberInRange as range, assertSafeInteger as int } from '../shared/validate.mjs';
import { KitTypeError } from '../shared/errors.mjs';

/** Apply already computed gestures away from the audio thread. */
/** @type {typeof import('./index.d.ts').interpret} */
export function interpret(notes, plan, amount = 1) {
  assertDenseArray(notes, 'notes', 'Notes');
  assertDenseArray(plan, 'plan', 'Gestures');
  range(amount, 0, 1, 'amount', 'Amount');
  if (notes.length !== plan.length)
    throw new KitTypeError('INVALID_FORMAT', 'plan', 'Supply one gesture per note.');
  const out = notes.map((note, i) => {
    const at = 'notes[' + i + ']', path = 'plan[' + i + ']', g = plan[i];
    assertObject(note, at, 'Note');
    if (!g) throw new KitTypeError("INVALID_TYPE", path, "Missing gesture.");
    assertObject(g, path, 'Gesture');
    if ('o' in note && note.o !== 0)
      throw new KitTypeError('INVALID_FORMAT', at + '.o', 'Fold the offset into the onset first.');
    int(note.n, 0, 127, at + '.n', 'Pitch');
    range(note.s, 0, Number.MAX_SAFE_INTEGER, at + '.s', 'Start');
    range(note.l, Number.MIN_VALUE, Number.MAX_SAFE_INTEGER, at + '.l', 'Duration');
    int(note.v ?? 100, 1, 127, at + '.v', 'Velocity');
    range(g.shift, -256, 256, path + '.shift', 'Shift');
    range(g.gain, -127, 127, path + '.gain', 'Velocity change');
    range(g.hold, Number.MIN_VALUE, 8, path + '.hold', 'Duration multiplier');
    const copy = structuredClone(note);
    if (!amount) return copy;
    const s = Math.max(0, note.s + amount * g.shift);
    const l = note.l * (1 - amount + amount * g.hold);
    const v = Math.max(1, Math.min(127, Math.round((note.v ?? 100) + amount * g.gain)));
    return { ...copy, s, l, v };
  });
  if (amount) {
    // Sort a separate index so the caller can still address gestures by score index.
    const next = new Map();
    for (const note of [...out].sort((a,b) => b.s - a.s)) {
      const end = next.get(note.n);
      if (end > note.s && note.s + note.l > end) Object.assign(note, { l: end - note.s });
      next.set(note.n, note.s);
    }
  }
  return out;
}
export { qanun } from './qanun.mjs';
