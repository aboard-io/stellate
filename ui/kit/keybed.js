// A KEYBOARD, LAID OUT: the one place that says where its keys lie. Whatever draws a keyboard asks here, so that they
// are all the same keyboard: the black keys start flush with the back of the white ones, and stand where a piano's do.
//   S88Keybed.lay(low, high)   {whites: how many, keys: [{n, black, x, w}]}   X and W as parts of the whole width
//   S88Keybed.lean(n)          how far a black key's middle is from the gap it stands on, in white keys: C sharp a little
//                              to the left, D sharp to the right, F sharp left, G sharp on it, A sharp right
//   S88Keybed.WIDE, LONG       a black key's width in white keys, and its length in white keys' lengths
//                              (a style sheet that has to say it: 58% and 64%)
(function (root) {
'use strict';
const WIDE = 0.58, LONG = 0.64, BLACK = [1, 3, 6, 8, 10];
const pitch = (/** @type {number} */ n) => ((n % 12) + 12) % 12;
const black = (/** @type {number} */ n) => BLACK.includes(pitch(n));
/** Between C and E, and again between F and B, what shows of the white keys behind the black ones is all as wide:
 * that alone puts the black ones where they are. First is C or F, WHITES how many in the group, I the black one in it */
const leaning = (/** @type {number} */ whites, /** @type {number} */ i) => {
  const tail = (whites - (whites - 1) * WIDE) / whites;
  return (i + 1) * tail + (i + 0.5) * WIDE - (i + 1);
};
const LEAN = { 1: leaning(3, 0), 3: leaning(3, 1), 6: leaning(4, 0), 8: leaning(4, 1), 10: leaning(4, 2) };
const lean = (/** @type {number} */ n) => /** @type {Record<number, number>} */ (LEAN)[pitch(n)] || 0;

function lay(/** @type {number} */ low, /** @type {number} */ high) {
  const keys = []; let whites = 0;
  for (let n = low; n <= high; ++n) {
    if (black(n)) keys.push({ n, black: true, x: whites + lean(n) - WIDE / 2, w: WIDE });
    else keys.push({ n, black: false, x: whites++, w: 1 });
  }
  for (const k of keys) { k.x /= whites; k.w /= whites; }
  return { whites, keys };
}
root.S88Keybed = { WIDE, LONG, black, lean, lay };
})(/** @type {any} */ (typeof window !== 'undefined' ? window : globalThis));
