// Missing steps and missing samples must fail a rehearsal before arithmetic turns them into NaN.
/** @template T @param {T} value @returns {NonNullable<T>} */
function required(value) {
  if (value == null) throw new RangeError('Missing score entry or sample');
  return value;
}

// Keep the arity of each literal score tuple when iterating over a phrase.
/** @template {[number,number,...number[]]} T @param {T[]} rows */
required.events = function events(rows) { return rows; };
// Only the headless application supplies this set of globals.
/** @param {unknown} value @returns {value is StudyHost} */
function booted(value) {
  return !!value && typeof value === 'object' && 'S88' in value && 'S88C' in value &&
    'S88Schema' in value && 'S88Edits' in value && 'S88D' in value;
}
required.host = function host() {
  if (!booted(window)) throw new Error('The study needs a running editor');
  return window;
};
/** @param {unknown} value @returns {value is StudyTheory} */
function hasTheory(value) {
  return !!value && typeof value === 'object' && 'S88TheoryShelf' in value && 'S88World' in value;
}
required.theory = function theory() {
  const root = globalThis;
  if (!hasTheory(root)) throw new Error('CompositionKit has not loaded the theory shelf');
  return root;
};
module.exports = required;
