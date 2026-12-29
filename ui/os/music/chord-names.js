// Chord names for the song and the editor. chord-why.js adds the reasons for a move.
(function (root) {
'use strict';
const M = window.S88,
  H = window.S88Chords;
const mod = (/** @type {number} */ n) => ((n % 12) + 12) % 12;
const NOTE = /** @type {Record<string, number>} */ ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }),
  LETTERS = 'CDEFGAB';
/** Use the plain name when spelling a pitch would require two signs.
 * @param {string} letter @param {number} pc */
const spelled = (letter, pc) => {
  const d = mod(pc - NOTE[letter] + 6) - 6;
  return Math.abs(d) > 1 ? M.NOTE_NAMES[pc] : letter + (d < 0 ? 'b' : d > 0 ? '#' : '');
};
/** Spell the root by degree. In C, bII is Db and #I is C#.
 * @param {any} ch @param {any} s */
const rootName = (ch, s) => {
  const pcs = M.chordPcs(ch, s.key || 0, s.scale || 'MAJOR');
  if (!pcs) return '';
  if (ch.root && !pcs.lift) return ch.root;
  const m = /^[b#]*([ivIV]+)/.exec(ch.deg || ''),
    step = m && !pcs.lift ? H.DEGREES.indexOf(m[1].toUpperCase()) : -1;
  const home = H.rootNames(s)[s.key || 0];
  return step < 0
    ? H.rootNames(s)[pcs.root]
    : spelled(LETTERS[(LETTERS.indexOf(home[0]) + step) % 7], pcs.root);
};
/** a chord's members, each spelled by its letter over the root @param {any} ch @param {any} s */
const members = (ch, s) => {
  const pcs = M.chordPcs(ch, s.key || 0, s.scale || 'MAJOR');
  if (!pcs) return [];
  return M.chordKeys({ root: rootName(ch, s), q: pcs.q }, s);
};
/** Include a different bass note, as in Am7/E.
 * @param {any} ch @param {any} s */
const name = (ch, s) => {
  const keys = members(ch, s),
    pcs = M.chordPcs(ch, s.key || 0, s.scale || 'MAJOR');
  if (!pcs || !keys.length) return ch.deg || ch.root || '';
  const far = /[\^v]/.test(ch.bass || '');
  let under = '';
  if (pcs.bass !== pcs.root || far) {
    const bass = far ? H.rootShown(ch.bass, s)
      : keys.find(k => k.pc === pcs.bass)?.name ?? ch.bass ?? M.NOTE_NAMES[pcs.bass];
    under = '/' + bass;
  }
  return keys[0].name + (M.CHORD_QUALITY_NAMES[pcs.q] ?? H.suffix(pcs.q)) + under;
};

root.S88ChordWhy = /** @type {S88ChordWhyApi} */ ({ name, members });
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88ChordWhy;
})(typeof window !== 'undefined' ? window : globalThis);
